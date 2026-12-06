export type UserRole = 'Admin' | 'Inventory Manager' | 'Facility Manager';

export type PageId =
  | 'overview'
  | 'facilities'
  | 'inventory'
  | 'predictions'
  | 'expiry'
  | 'redistribution'
  | 'procurement'
  | 'ai-centre'
  | 'alerts'
  | 'reports'
  | 'settings';

export type FacilityType =
  | 'Tertiary Referral Hospital'
  | 'District General Hospital'
  | 'Regional Medical Center'
  | 'Community Health Clinic'
  | 'Specialty Trauma Center';

export type MedicineCategory =
  | 'Antibiotics'
  | 'Cardiovascular'
  | 'Endocrinology'
  | 'Critical Care'
  | 'Analgesics'
  | 'Respiratory'
  | 'Antivirals'
  | 'IV Fluids & Electrolytes';

export type RiskLevel = 'Critical' | 'High' | 'Medium' | 'Low' | 'Healthy';

export type ExpiryStatus =
  | 'Expired'
  | 'Expiring <= 7d'
  | 'Expiring <= 30d'
  | 'Expiring <= 60d'
  | 'Healthy Shelf Life';

export interface Facility {
  id: string;
  name: string;
  location: string;
  region: string;
  type: FacilityType;
  contactPerson: string;
  contactEmail: string;
  contactPhone: string;
  bedCapacity: number;
  distanceMatrixHours: Record<string, number>;
}

export interface MedicineBatch {
  id: string;
  batchNumber: string;
  quantity: number;
  expiryDate: string; // YYYY-MM-DD
  receivedDate: string; // YYYY-MM-DD
  unitCost: number;
}

export interface DailyConsumption {
  date: string; // YYYY-MM-DD
  units: number;
}

export interface MedicineRecord {
  id: string;
  medicineCode: string;
  name: string;
  genericName: string;
  category: MedicineCategory;
  facilityId: string;
  batches: MedicineBatch[];
  minStockLevel: number;
  dailyAvgConsumption: number;
  supplier: string;
  leadTimeDays: number;
  unit: string;
  history90d: DailyConsumption[];
  lastUpdated: string;
}

export interface ShortagePrediction {
  medicineId: string;
  medicineName: string;
  genericName: string;
  category: MedicineCategory;
  facilityId: string;
  facilityName: string;
  currentStock: number;
  usableStock: number;
  minStockLevel: number;
  weightedDailyConsumption: number;
  baselineDailyConsumption: number;
  daysUntilStockout: number;
  predictedStockoutDate: string;
  leadTimeDays: number;
  replenishmentArrivesBeforeStockout: boolean;
  riskLevel: RiskLevel;
  riskScore: number; // 0-100
  forecast7d: number;
  forecast14d: number;
  forecast30d: number;
  reason: string;
  recommendedAction: string;
  confidence: number; // 0-100
}

export interface ExpiryAnalysisItem {
  id: string;
  medicineId: string;
  medicineName: string;
  genericName: string;
  category: MedicineCategory;
  facilityId: string;
  facilityName: string;
  batchId: string;
  batchNumber: string;
  quantity: number;
  unit: string;
  unitCost: number;
  totalValueAtRisk: number;
  expiryDate: string;
  daysRemaining: number;
  status: ExpiryStatus;
  dailyConsumption: number;
  projectedConsumableBeforeExpiry: number;
  projectedUnconsumedUnits: number;
  likelyToExpireUnused: boolean;
  recommendedAction: string;
  eligibleForRedistribution: boolean;
}

export type TransferStatus =
  | 'proposed'
  | 'approved'
  | 'in_transit'
  | 'completed'
  | 'rejected';

export interface RedistributionProposal {
  id: string;
  sourceFacilityId: string;
  sourceFacilityName: string;
  destinationFacilityId: string;
  destinationFacilityName: string;
  sourceMedicineId: string;
  destinationMedicineId: string;
  medicineName: string;
  genericName: string;
  unit: string;
  batchNumber: string;
  batchId: string;
  expiryDate: string;
  daysUntilExpiry: number;
  sourceAvailableStock: number;
  sourceMinStock: number;
  sourceSafeSurplus: number;
  destCurrentStock: number;
  destDaysUntilStockout: number;
  suggestedQuantity: number;
  approvedQuantity: number;
  shortageUrgency: RiskLevel;
  transportDurationHours: number;
  expirySuitability: 'Optimal' | 'Good' | 'Monitor';
  reason: string;
  expectedImpact: string;
  status: TransferStatus;
  createdAt: string;
  updatedAt: string;
  approvedBy?: string;
  rejectionReason?: string;
}

export type ProcurementStatus =
  | 'recommended'
  | 'approved'
  | 'ordered'
  | 'received'
  | 'dismissed';

export interface ProcurementProposal {
  id: string;
  facilityId: string;
  facilityName: string;
  medicineId: string;
  medicineName: string;
  genericName: string;
  unit: string;
  currentStock: number;
  incomingTransferUnits: number;
  pendingOrderUnits: number;
  expectedDemand30d: number;
  safetyStock: number;
  recommendedQuantity: number;
  approvedQuantity: number;
  supplier: string;
  leadTimeDays: number;
  urgency: RiskLevel;
  estimatedUnitCost: number;
  estimatedTotalCost: number;
  reason: string;
  status: ProcurementStatus;
  createdAt: string;
  updatedAt: string;
  approvedBy?: string;
}

export interface AIDecisionInsight {
  id: string;
  title: string;
  priority: 'Critical' | 'High' | 'Medium' | 'Optimization';
  affectedFacilities: string[];
  medicineName: string;
  riskExplanation: string;
  supportingData: {
    label: string;
    value: string;
  }[];
  recommendedAction: string;
  expectedImpact: string;
  confidence: number;
  uncertaintyNote: string;
  actionType: 'redistribution' | 'procurement' | 'expiry' | 'monitoring';
  targetPage: PageId;
}

export type AlertSeverity = 'critical' | 'warning' | 'opportunity' | 'info';

export interface AlertItem {
  id: string;
  severity: AlertSeverity;
  category:
    | 'Critical Shortage'
    | 'Upcoming Stockout'
    | 'Expiry Warning'
    | 'Surplus Opportunity'
    | 'Pending Approval'
    | 'Procurement Reminder';
  title: string;
  message: string;
  facilityId?: string;
  facilityName?: string;
  medicineId?: string;
  medicineName?: string;
  timestamp: string;
  read: boolean;
  targetPage: PageId;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorRole: UserRole;
  actorName: string;
  action: string;
  details: string;
  category: 'Inventory' | 'Redistribution' | 'Procurement' | 'Facility' | 'System';
}

export interface DemoAnalysisReport {
  runAt: string;
  facilitiesAnalyzed: number;
  medicinesAnalyzed: number;
  totalBatchesAnalyzed: number;
  criticalShortages: number;
  highRiskShortages: number;
  expiringSoonBatches: number;
  expiredBatches: number;
  redistributionProposalsGenerated: number;
  unitsRedistributable: number;
  procurementRecommendations: number;
  estimatedCostSavedByRedistribution: number;
  topInsights: AIDecisionInsight[];
}

export interface AppSettings {
  activeRole: UserRole;
  activeFacilityFilter: string; // 'ALL' or facilityId
  userName: string;
  autoRefreshPredictions: boolean;
  expiryWarningDays: number;
  safetyStockMultiplier: number;
  demoModeBannerVisible: boolean;
}
