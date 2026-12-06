import { PrismaClient, RoleName } from '@prisma/client';
import argon2 from 'argon2';
import { generateNetworkDataset } from '../server/data/networkGenerator';
import { MEDICINE_CATALOG } from '../src/data/mockData';

const prisma = new PrismaClient();

async function main() {
  const scaleArg = process.argv.find((a) => a.startsWith('--scale='));
  const targetFacilities = scaleArg ? Number(scaleArg.split('=')[1]) : 6;

  console.log(`Seeding MediVora PostgreSQL database (${targetFacilities} facilities)...`);

  // 1. Seed Roles & Permissions
  const rolesData: { name: RoleName; description: string; perms: string[] }[] = [
    {
      name: 'NETWORK_ADMIN',
      description: 'Network-wide analytics, facility registration, and redistribution oversight',
      perms: ['network:read', 'facilities:write', 'inventory:read', 'transfer:monitor', 'reports:read', 'admin:scale'],
    },
    {
      name: 'HOSPITAL_ADMIN',
      description: 'Manage own facility, local users, and operations',
      perms: ['facility:manage', 'users:manage', 'inventory:read', 'inventory:write', 'transfer:approve', 'procurement:approve', 'reports:read'],
    },
    {
      name: 'INVENTORY_MANAGER',
      description: 'Update own facility inventory, record consumption, manage batches',
      perms: ['inventory:read', 'inventory:write', 'consumption:write', 'reports:read'],
    },
    {
      name: 'FACILITY_MANAGER',
      description: 'Review transfer proposals and approve authorised operations',
      perms: ['inventory:read', 'transfer:approve', 'procurement:approve', 'reports:read'],
    },
    {
      name: 'READ_ONLY_AUDITOR',
      description: 'View permitted records and review audit history',
      perms: ['inventory:read', 'audit:read', 'reports:read'],
    },
  ];

  const allPerms = Array.from(new Set(rolesData.flatMap((r) => r.perms)));
  for (const code of allPerms) {
    await prisma.permission.upsert({
      where: { code },
      update: {},
      create: { code, description: `Permission for ${code}` },
    });
  }

  const roleMap = new Map<RoleName, string>();
  for (const r of rolesData) {
    const role = await prisma.role.upsert({
      where: { name: r.name },
      update: { description: r.description },
      create: { name: r.name, description: r.description },
    });
    roleMap.set(r.name, role.id);
  }

  // 2. Seed Suppliers & Common Medicine Catalogue
  const supplierNames = Array.from(new Set(MEDICINE_CATALOG.map((m) => m.supplier)));
  const supplierMap = new Map<string, string>();
  for (const name of supplierNames) {
    const s = await prisma.supplier.upsert({
      where: { name },
      update: {},
      create: { name, defaultLeadDays: 4 },
    });
    supplierMap.set(name, s.id);
  }

  const medicineMap = new Map<string, string>();
  for (const m of MEDICINE_CATALOG) {
    const med = await prisma.medicine.upsert({
      where: { medicineCode: m.code },
      update: {},
      create: {
        medicineCode: m.code,
        name: m.name,
        genericName: m.genericName,
        category: m.category,
        unit: m.unit,
        unitCost: m.unitCost,
      },
    });
    medicineMap.set(m.code, med.id);
  }

  // 3. Seed Facilities, Batches, and Consumption History
  const { facilities, inventory } = generateNetworkDataset(targetFacilities);
  const facIdMap = new Map<string, string>();

  for (const f of facilities) {
    const fac = await prisma.facility.upsert({
      where: { facilityCode: f.id },
      update: {},
      create: {
        facilityCode: f.id,
        name: f.name,
        location: f.location,
        region: f.region,
        type: f.type,
        contactPerson: f.contactPerson,
        contactEmail: f.contactEmail,
        contactPhone: f.contactPhone,
        bedCapacity: f.bedCapacity,
        isDemo: true,
      },
    });
    facIdMap.set(f.id, fac.id);
  }

  // 4. Seed Demo Users (Argon2 hashed)
  const demoPasswordHash = await argon2.hash('MediVora@2026!');
  const demoUsers: {
    email: string;
    fullName: string;
    role: RoleName;
    facilityCode: string | null;
  }[] = [
    { email: 'admin@medivora.health', fullName: 'Dr. Elena Rostova (Network Admin)', role: 'NETWORK_ADMIN', facilityCode: null },
    { email: 'hosp.fac01@medivora.health', fullName: 'Dr. Elena Rostova', role: 'HOSPITAL_ADMIN', facilityCode: 'FAC-01' },
    { email: 'inv.fac01@medivora.health', fullName: 'Alex Rivera, PharmD', role: 'INVENTORY_MANAGER', facilityCode: 'FAC-01' },
    { email: 'mgr.fac02@medivora.health', fullName: 'Marcus Vance, PharmD', role: 'FACILITY_MANAGER', facilityCode: 'FAC-02' },
    { email: 'auditor@medivora.health', fullName: 'Compliance Auditor', role: 'READ_ONLY_AUDITOR', facilityCode: 'FAC-01' },
  ];

  for (const u of demoUsers) {
    await prisma.user.upsert({
      where: { email: u.email },
      update: {},
      create: {
        email: u.email,
        fullName: u.fullName,
        passwordHash: demoPasswordHash,
        roleId: roleMap.get(u.role)!,
        facilityId: u.facilityCode ? facIdMap.get(u.facilityCode) ?? null : null,
      },
    });
  }

  // 5. Seed Batches & Consumption History
  for (const rec of inventory) {
    const dbFacId = facIdMap.get(rec.facilityId);
    const dbMedId = medicineMap.get(rec.medicineCode);
    const dbSupId = supplierMap.get(rec.supplier);
    if (!dbFacId || !dbMedId) continue;

    for (const b of rec.batches) {
      await prisma.inventoryBatch.upsert({
        where: {
          facilityId_medicineId_batchNumber: {
            facilityId: dbFacId,
            medicineId: dbMedId,
            batchNumber: b.batchNumber,
          },
        },
        update: {},
        create: {
          facilityId: dbFacId,
          medicineId: dbMedId,
          supplierId: dbSupId,
          batchNumber: b.batchNumber,
          quantity: b.quantity,
          minStockLevel: rec.minStockLevel,
          leadTimeDays: rec.leadTimeDays,
          expiryDate: new Date(b.expiryDate),
          receivedDate: new Date(b.receivedDate),
          unitCost: b.unitCost,
        },
      });
    }
  }

  console.log(`Seeded ${facilities.length} facilities and ${inventory.length} inventory records.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
