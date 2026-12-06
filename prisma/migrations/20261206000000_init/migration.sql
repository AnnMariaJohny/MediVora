-- MediVora AI — Initial PostgreSQL Migration (17 Relational Entities + Constraints + RLS)
-- Generated for PostgreSQL 15+ supporting 600+ healthcare facilities

CREATE TYPE "RoleName" AS ENUM (
  'NETWORK_ADMIN',
  'HOSPITAL_ADMIN',
  'INVENTORY_MANAGER',
  'FACILITY_MANAGER',
  'READ_ONLY_AUDITOR'
);

CREATE TYPE "RiskLevel" AS ENUM ('Critical', 'High', 'Medium', 'Low', 'Healthy');
CREATE TYPE "TransferStatus" AS ENUM ('proposed', 'approved', 'in_transit', 'completed', 'rejected');
CREATE TYPE "ProcurementStatus" AS ENUM ('recommended', 'approved', 'ordered', 'received', 'dismissed');

CREATE TABLE "Facility" (
  "id" TEXT PRIMARY KEY,
  "facilityCode" TEXT NOT NULL UNIQUE,
  "name" TEXT NOT NULL,
  "location" TEXT NOT NULL,
  "region" TEXT NOT NULL,
  "type" TEXT NOT NULL,
  "contactPerson" TEXT NOT NULL,
  "contactEmail" TEXT NOT NULL,
  "contactPhone" TEXT NOT NULL,
  "bedCapacity" INTEGER NOT NULL DEFAULT 100 CHECK ("bedCapacity" > 0),
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "isDemo" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "Facility_region_isActive_idx" ON "Facility"("region", "isActive");
CREATE INDEX "Facility_isDemo_idx" ON "Facility"("isDemo");

CREATE TABLE "Role" (
  "id" TEXT PRIMARY KEY,
  "name" "RoleName" NOT NULL UNIQUE,
  "description" TEXT NOT NULL
);

CREATE TABLE "Permission" (
  "id" TEXT PRIMARY KEY,
  "code" TEXT NOT NULL UNIQUE,
  "description" TEXT NOT NULL
);

CREATE TABLE "RolePermission" (
  "roleId" TEXT NOT NULL REFERENCES "Role"("id") ON DELETE CASCADE,
  "permissionId" TEXT NOT NULL REFERENCES "Permission"("id") ON DELETE CASCADE,
  PRIMARY KEY ("roleId", "permissionId")
);

CREATE TABLE "User" (
  "id" TEXT PRIMARY KEY,
  "email" TEXT NOT NULL UNIQUE,
  "passwordHash" TEXT NOT NULL,
  "fullName" TEXT NOT NULL,
  "roleId" TEXT NOT NULL REFERENCES "Role"("id"),
  "facilityId" TEXT REFERENCES "Facility"("id") ON DELETE SET NULL,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "lastLoginAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "User_facilityId_idx" ON "User"("facilityId");
CREATE INDEX "User_roleId_idx" ON "User"("roleId");

CREATE TABLE "Medicine" (
  "id" TEXT PRIMARY KEY,
  "medicineCode" TEXT NOT NULL UNIQUE,
  "name" TEXT NOT NULL,
  "genericName" TEXT NOT NULL,
  "category" TEXT NOT NULL,
  "unit" TEXT NOT NULL,
  "unitCost" DECIMAL(10, 2) NOT NULL CHECK ("unitCost" >= 0),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "Medicine_category_idx" ON "Medicine"("category");
CREATE INDEX "Medicine_name_genericName_idx" ON "Medicine"("name", "genericName");

CREATE TABLE "Supplier" (
  "id" TEXT PRIMARY KEY,
  "name" TEXT NOT NULL UNIQUE,
  "contactEmail" TEXT,
  "contactPhone" TEXT,
  "defaultLeadDays" INTEGER NOT NULL DEFAULT 4 CHECK ("defaultLeadDays" > 0),
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Critical Inventory Integrity: Prevent negative quantity and over-reservation at DB level
CREATE TABLE "InventoryBatch" (
  "id" TEXT PRIMARY KEY,
  "facilityId" TEXT NOT NULL REFERENCES "Facility"("id") ON DELETE CASCADE,
  "medicineId" TEXT NOT NULL REFERENCES "Medicine"("id") ON DELETE CASCADE,
  "supplierId" TEXT REFERENCES "Supplier"("id") ON DELETE SET NULL,
  "batchNumber" TEXT NOT NULL,
  "quantity" INTEGER NOT NULL CHECK ("quantity" >= 0),
  "reservedQty" INTEGER NOT NULL DEFAULT 0 CHECK ("reservedQty" >= 0 AND "reservedQty" <= "quantity"),
  "minStockLevel" INTEGER NOT NULL DEFAULT 20 CHECK ("minStockLevel" >= 0),
  "leadTimeDays" INTEGER NOT NULL DEFAULT 4 CHECK ("leadTimeDays" > 0),
  "expiryDate" TIMESTAMP(3) NOT NULL,
  "receivedDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "unitCost" DECIMAL(10, 2) NOT NULL CHECK ("unitCost" >= 0),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE ("facilityId", "medicineId", "batchNumber")
);
CREATE INDEX "InventoryBatch_facilityId_medicineId_idx" ON "InventoryBatch"("facilityId", "medicineId");
CREATE INDEX "InventoryBatch_expiryDate_idx" ON "InventoryBatch"("expiryDate");

CREATE TABLE "ConsumptionHistory" (
  "id" TEXT PRIMARY KEY,
  "facilityId" TEXT NOT NULL REFERENCES "Facility"("id") ON DELETE CASCADE,
  "medicineId" TEXT NOT NULL REFERENCES "Medicine"("id") ON DELETE CASCADE,
  "date" DATE NOT NULL,
  "units" DECIMAL(10, 2) NOT NULL CHECK ("units" >= 0),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE ("facilityId", "medicineId", "date")
);
CREATE INDEX "ConsumptionHistory_fac_med_date_idx" ON "ConsumptionHistory"("facilityId", "medicineId", "date");

CREATE TABLE "InventoryMovement" (
  "id" TEXT PRIMARY KEY,
  "facilityId" TEXT NOT NULL REFERENCES "Facility"("id") ON DELETE CASCADE,
  "medicineId" TEXT NOT NULL REFERENCES "Medicine"("id") ON DELETE CASCADE,
  "batchId" TEXT REFERENCES "InventoryBatch"("id") ON DELETE SET NULL,
  "movementType" TEXT NOT NULL,
  "quantityDelta" INTEGER NOT NULL,
  "balanceAfter" INTEGER NOT NULL CHECK ("balanceAfter" >= 0),
  "referenceId" TEXT,
  "actorUserId" TEXT,
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "InventoryMovement_facilityId_createdAt_idx" ON "InventoryMovement"("facilityId", "createdAt");

CREATE TABLE "RedistributionTransfer" (
  "id" TEXT PRIMARY KEY,
  "idempotencyKey" TEXT NOT NULL UNIQUE,
  "sourceFacilityId" TEXT NOT NULL REFERENCES "Facility"("id"),
  "destinationFacilityId" TEXT NOT NULL REFERENCES "Facility"("id"),
  "status" "TransferStatus" NOT NULL DEFAULT 'proposed',
  "shortageUrgency" "RiskLevel" NOT NULL,
  "transportDurationHours" DECIMAL(5, 2) NOT NULL,
  "expirySuitability" TEXT NOT NULL,
  "reason" TEXT NOT NULL,
  "expectedImpact" TEXT NOT NULL,
  "approvedBy" TEXT,
  "rejectionReason" TEXT,
  "dispatchedAt" TIMESTAMP(3),
  "receivedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "RedistributionTransfer_src_status_idx" ON "RedistributionTransfer"("sourceFacilityId", "status");
CREATE INDEX "RedistributionTransfer_dst_status_idx" ON "RedistributionTransfer"("destinationFacilityId", "status");

CREATE TABLE "TransferItem" (
  "id" TEXT PRIMARY KEY,
  "transferId" TEXT NOT NULL REFERENCES "RedistributionTransfer"("id") ON DELETE CASCADE,
  "medicineId" TEXT NOT NULL REFERENCES "Medicine"("id"),
  "sourceBatchId" TEXT NOT NULL REFERENCES "InventoryBatch"("id"),
  "suggestedQty" INTEGER NOT NULL CHECK ("suggestedQty" > 0),
  "approvedQty" INTEGER NOT NULL CHECK ("approvedQty" > 0),
  "dispatchedQty" INTEGER NOT NULL DEFAULT 0,
  "receivedQty" INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE "ProcurementOrder" (
  "id" TEXT PRIMARY KEY,
  "facilityId" TEXT NOT NULL REFERENCES "Facility"("id") ON DELETE CASCADE,
  "supplierId" TEXT NOT NULL REFERENCES "Supplier"("id"),
  "status" "ProcurementStatus" NOT NULL DEFAULT 'recommended',
  "urgency" "RiskLevel" NOT NULL,
  "estimatedTotalCost" DECIMAL(12, 2) NOT NULL,
  "reason" TEXT NOT NULL,
  "approvedBy" TEXT,
  "orderedAt" TIMESTAMP(3),
  "receivedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "ProcurementOrder_facilityId_status_idx" ON "ProcurementOrder"("facilityId", "status");

CREATE TABLE "ProcurementItem" (
  "id" TEXT PRIMARY KEY,
  "procurementId" TEXT NOT NULL REFERENCES "ProcurementOrder"("id") ON DELETE CASCADE,
  "medicineId" TEXT NOT NULL REFERENCES "Medicine"("id"),
  "recommendedQty" INTEGER NOT NULL CHECK ("recommendedQty" > 0),
  "approvedQty" INTEGER NOT NULL CHECK ("approvedQty" > 0),
  "unitCost" DECIMAL(10, 2) NOT NULL
);

CREATE TABLE "ForecastSnapshot" (
  "id" TEXT PRIMARY KEY,
  "facilityId" TEXT NOT NULL REFERENCES "Facility"("id") ON DELETE CASCADE,
  "medicineId" TEXT NOT NULL REFERENCES "Medicine"("id") ON DELETE CASCADE,
  "currentStock" INTEGER NOT NULL,
  "usableStock" INTEGER NOT NULL,
  "minStockLevel" INTEGER NOT NULL,
  "weightedDailyConsumption" DECIMAL(10, 2) NOT NULL,
  "baselineDailyConsumption" DECIMAL(10, 2) NOT NULL,
  "daysUntilStockout" DECIMAL(10, 1) NOT NULL,
  "predictedStockoutDate" TIMESTAMP(3) NOT NULL,
  "leadTimeDays" INTEGER NOT NULL,
  "replenishmentArrivesBeforeStockout" BOOLEAN NOT NULL,
  "riskLevel" "RiskLevel" NOT NULL,
  "riskScore" INTEGER NOT NULL,
  "forecast7d" INTEGER NOT NULL,
  "forecast14d" INTEGER NOT NULL,
  "forecast30d" INTEGER NOT NULL,
  "confidence" INTEGER NOT NULL,
  "reason" TEXT NOT NULL,
  "recommendedAction" TEXT NOT NULL,
  "computedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE ("facilityId", "medicineId")
);
CREATE INDEX "ForecastSnapshot_riskLevel_riskScore_idx" ON "ForecastSnapshot"("riskLevel", "riskScore");

CREATE TABLE "Alert" (
  "id" TEXT PRIMARY KEY,
  "facilityId" TEXT REFERENCES "Facility"("id") ON DELETE CASCADE,
  "medicineId" TEXT,
  "severity" TEXT NOT NULL,
  "category" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "message" TEXT NOT NULL,
  "isRead" BOOLEAN NOT NULL DEFAULT false,
  "targetPage" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "Alert_facilityId_isRead_idx" ON "Alert"("facilityId", "isRead");

CREATE TABLE "AIDecisionRecord" (
  "id" TEXT PRIMARY KEY,
  "title" TEXT NOT NULL,
  "priority" TEXT NOT NULL,
  "actionType" TEXT NOT NULL,
  "medicineName" TEXT NOT NULL,
  "affectedFacilities" JSONB NOT NULL,
  "supportingData" JSONB NOT NULL,
  "riskExplanation" TEXT NOT NULL,
  "recommendedAction" TEXT NOT NULL,
  "expectedImpact" TEXT NOT NULL,
  "confidence" INTEGER NOT NULL,
  "uncertaintyNote" TEXT NOT NULL,
  "targetPage" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE "AuditLog" (
  "id" TEXT PRIMARY KEY,
  "actorUserId" TEXT REFERENCES "User"("id") ON DELETE SET NULL,
  "actorRole" TEXT NOT NULL,
  "actorName" TEXT NOT NULL,
  "facilityId" TEXT,
  "category" TEXT NOT NULL,
  "action" TEXT NOT NULL,
  "details" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "AuditLog_facilityId_createdAt_idx" ON "AuditLog"("facilityId", "createdAt");

CREATE TABLE "FacilityTransit" (
  "id" TEXT PRIMARY KEY,
  "fromFacilityId" TEXT NOT NULL REFERENCES "Facility"("id") ON DELETE CASCADE,
  "toFacilityId" TEXT NOT NULL REFERENCES "Facility"("id") ON DELETE CASCADE,
  "durationHours" DECIMAL(5, 2) NOT NULL,
  "distanceKm" DECIMAL(7, 2) NOT NULL,
  UNIQUE ("fromFacilityId", "toFacilityId")
);

-- PostgreSQL Row-Level Security (RLS) for Hospital-Level Data Isolation
-- Set `SET LOCAL app.current_facility_id = 'FAC-01'` and `app.current_role = 'HOSPITAL_ADMIN'` per request transaction
ALTER TABLE "InventoryBatch" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ConsumptionHistory" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "InventoryMovement" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "facility_isolation_batches" ON "InventoryBatch"
  USING (
    current_setting('app.current_role', true) = 'NETWORK_ADMIN'
    OR "facilityId" = current_setting('app.current_facility_id', true)
  );

CREATE POLICY "facility_isolation_consumption" ON "ConsumptionHistory"
  USING (
    current_setting('app.current_role', true) = 'NETWORK_ADMIN'
    OR "facilityId" = current_setting('app.current_facility_id', true)
  );

CREATE POLICY "facility_isolation_movements" ON "InventoryMovement"
  USING (
    current_setting('app.current_role', true) = 'NETWORK_ADMIN'
    OR "facilityId" = current_setting('app.current_facility_id', true)
  );
