import {
  AuditLogEntry,
  DailyConsumption,
  Facility,
  MedicineCategory,
  MedicineRecord,
} from '../types';

function addDaysISO(baseDate: Date, offsetDays: number): string {
  const d = new Date(baseDate);
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().split('T')[0];
}

// Deterministic pseudo-random generator for reproducible 90-day consumption history
function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function generate90DayHistory(
  baseAvg: number,
  seed: number,
  trendMultiplier = 1.0
): DailyConsumption[] {
  const rand = seededRandom(seed);
  const today = new Date();
  const records: DailyConsumption[] = [];
  for (let i = 89; i >= 0; i--) {
    const date = addDaysISO(today, -i);
    // Slight recent trend in the last 14 days
    const recencyFactor = i < 14 ? trendMultiplier : 1.0;
    const weekdayWave = 1 + 0.12 * Math.sin((90 - i) * 0.9);
    const noise = 0.72 + rand() * 0.56;
    const raw = baseAvg * recencyFactor * weekdayWave * noise;
    const units = Math.max(0, Math.round(raw * 10) / 10);
    records.push({ date, units });
  }
  return records;
}

export function createInitialFacilities(): Facility[] {
  return [
    {
      id: 'FAC-01',
      name: 'Metro General Hospital',
      location: 'Downtown Metro',
      region: 'Central Zone',
      type: 'Tertiary Referral Hospital',
      contactPerson: 'Dr. Elena Rostova',
      contactEmail: 'e.rostova@metrogeneral.org',
      contactPhone: '+1 (555) 234-8910',
      bedCapacity: 650,
      distanceMatrixHours: {
        'FAC-01': 0,
        'FAC-02': 1.5,
        'FAC-03': 2.5,
        'FAC-04': 1.2,
        'FAC-05': 2.0,
        'FAC-06': 4.0,
      },
    },
    {
      id: 'FAC-02',
      name: 'St. Jude Regional Medical Center',
      location: 'North District',
      region: 'North Zone',
      type: 'Regional Medical Center',
      contactPerson: 'Marcus Vance, PharmD',
      contactEmail: 'mvance@stjudermc.org',
      contactPhone: '+1 (555) 391-4420',
      bedCapacity: 420,
      distanceMatrixHours: {
        'FAC-01': 1.5,
        'FAC-02': 0,
        'FAC-03': 2.8,
        'FAC-04': 2.4,
        'FAC-05': 2.2,
        'FAC-06': 3.5,
      },
    },
    {
      id: 'FAC-03',
      name: 'Sunrise District Hospital',
      location: 'East Valley',
      region: 'East Zone',
      type: 'District General Hospital',
      contactPerson: 'Dr. Priya Nair',
      contactEmail: 'pnair@sunrisehealth.org',
      contactPhone: '+1 (555) 482-1190',
      bedCapacity: 280,
      distanceMatrixHours: {
        'FAC-01': 2.5,
        'FAC-02': 2.8,
        'FAC-03': 0,
        'FAC-04': 2.0,
        'FAC-05': 3.4,
        'FAC-06': 4.8,
      },
    },
    {
      id: 'FAC-04',
      name: 'Valley Community Clinic',
      location: 'South Suburbs',
      region: 'South Zone',
      type: 'Community Health Clinic',
      contactPerson: 'Sarah Jenkins, RPh',
      contactEmail: 'sjenkins@valleyclinic.org',
      contactPhone: '+1 (555) 619-7732',
      bedCapacity: 95,
      distanceMatrixHours: {
        'FAC-01': 1.2,
        'FAC-02': 2.4,
        'FAC-03': 2.0,
        'FAC-04': 0,
        'FAC-05': 2.6,
        'FAC-06': 3.8,
      },
    },
    {
      id: 'FAC-05',
      name: 'Lakeside Trauma & Critical Care',
      location: 'West Harbor',
      region: 'West Zone',
      type: 'Specialty Trauma Center',
      contactPerson: 'Dr. David Chen',
      contactEmail: 'dchen@lakesidetrauma.org',
      contactPhone: '+1 (555) 774-5501',
      bedCapacity: 310,
      distanceMatrixHours: {
        'FAC-01': 2.0,
        'FAC-02': 2.2,
        'FAC-03': 3.4,
        'FAC-04': 2.6,
        'FAC-05': 0,
        'FAC-06': 5.0,
      },
    },
    {
      id: 'FAC-06',
      name: 'Highland Rural Health Center',
      location: 'Highland Ridge',
      region: 'Highland Zone',
      type: 'Community Health Clinic',
      contactPerson: 'Samuel Okafor, PharmD',
      contactEmail: 'sokafor@highlandhealth.org',
      contactPhone: '+1 (555) 890-3318',
      bedCapacity: 75,
      distanceMatrixHours: {
        'FAC-01': 4.0,
        'FAC-02': 3.5,
        'FAC-03': 4.8,
        'FAC-04': 3.8,
        'FAC-05': 5.0,
        'FAC-06': 0,
      },
    },
  ];
}

interface MedicineTemplate {
  code: string;
  name: string;
  genericName: string;
  category: MedicineCategory;
  supplier: string;
  leadTimeDays: number;
  unit: string;
  unitCost: number;
}

export const MEDICINE_CATALOG: MedicineTemplate[] = [
  {
    code: 'MED-001',
    name: 'Amoxicillin 500mg',
    genericName: 'Amoxicillin Trihydrate',
    category: 'Antibiotics',
    supplier: 'MedCore Pharma',
    leadTimeDays: 5,
    unit: 'packs',
    unitCost: 14.5,
  },
  {
    code: 'MED-002',
    name: 'Epinephrine 1mg/mL',
    genericName: 'Adrenaline Injection USP',
    category: 'Critical Care',
    supplier: 'Apex BioLabs',
    leadTimeDays: 4,
    unit: 'ampoules',
    unitCost: 22.0,
  },
  {
    code: 'MED-003',
    name: 'Insulin Glargine 100U/mL',
    genericName: 'Insulin Glargine rDNA',
    category: 'Endocrinology',
    supplier: 'NovaCare Therapeutics',
    leadTimeDays: 6,
    unit: 'pens',
    unitCost: 48.0,
  },
  {
    code: 'MED-004',
    name: 'Remdesivir 100mg',
    genericName: 'Remdesivir Lyophilized Vial',
    category: 'Antivirals',
    supplier: 'Gilead Supply Direct',
    leadTimeDays: 7,
    unit: 'vials',
    unitCost: 135.0,
  },
  {
    code: 'MED-005',
    name: 'Ceftriaxone 1g IV',
    genericName: 'Ceftriaxone Sodium',
    category: 'Antibiotics',
    supplier: 'MedCore Pharma',
    leadTimeDays: 4,
    unit: 'vials',
    unitCost: 18.0,
  },
  {
    code: 'MED-006',
    name: 'Atorvastatin 20mg',
    genericName: 'Atorvastatin Calcium',
    category: 'Cardiovascular',
    supplier: 'CardioPlus Generics',
    leadTimeDays: 5,
    unit: 'boxes',
    unitCost: 12.0,
  },
  {
    code: 'MED-007',
    name: 'Heparin 5000U/mL',
    genericName: 'Heparin Sodium Injection',
    category: 'Cardiovascular',
    supplier: 'Apex BioLabs',
    leadTimeDays: 3,
    unit: 'vials',
    unitCost: 26.5,
  },
  {
    code: 'MED-008',
    name: 'Albuterol 2.5mg/3mL',
    genericName: 'Salbutamol Nebulizer Solution',
    category: 'Respiratory',
    supplier: 'RespiraMed Inc.',
    leadTimeDays: 4,
    unit: 'vials',
    unitCost: 9.5,
  },
  {
    code: 'MED-009',
    name: 'Morphine Sulfate 10mg/mL',
    genericName: 'Morphine Sulfate Injection',
    category: 'Analgesics',
    supplier: 'VitalCare Controlled',
    leadTimeDays: 5,
    unit: 'ampoules',
    unitCost: 31.0,
  },
  {
    code: 'MED-010',
    name: 'Normal Saline 0.9% 1000mL',
    genericName: 'Sodium Chloride IV',
    category: 'IV Fluids & Electrolytes',
    supplier: 'HydroMed Solutions',
    leadTimeDays: 3,
    unit: 'bags',
    unitCost: 4.5,
  },
  {
    code: 'MED-011',
    name: 'Meropenem 1g IV',
    genericName: 'Meropenem Trihydrate',
    category: 'Antibiotics',
    supplier: 'MedCore Pharma',
    leadTimeDays: 6,
    unit: 'vials',
    unitCost: 42.0,
  },
  {
    code: 'MED-012',
    name: 'Metformin 850mg',
    genericName: 'Metformin Hydrochloride',
    category: 'Endocrinology',
    supplier: 'NovaCare Therapeutics',
    leadTimeDays: 4,
    unit: 'boxes',
    unitCost: 8.5,
  },
  {
    code: 'MED-013',
    name: 'Norepinephrine 4mg/4mL',
    genericName: 'Noradrenaline Bitartrate',
    category: 'Critical Care',
    supplier: 'Apex BioLabs',
    leadTimeDays: 4,
    unit: 'ampoules',
    unitCost: 29.0,
  },
  {
    code: 'MED-014',
    name: 'Azithromycin 250mg',
    genericName: 'Azithromycin Dihydrate',
    category: 'Antibiotics',
    supplier: 'MedCore Pharma',
    leadTimeDays: 4,
    unit: 'packs',
    unitCost: 16.0,
  },
  {
    code: 'MED-015',
    name: 'Paracetamol 1g IV',
    genericName: 'Acetaminophen Infusion',
    category: 'Analgesics',
    supplier: 'VitalCare Controlled',
    leadTimeDays: 3,
    unit: 'bottles',
    unitCost: 7.2,
  },
  {
    code: 'MED-016',
    name: 'Budesonide 0.5mg/2mL',
    genericName: 'Budesonide Inhalation',
    category: 'Respiratory',
    supplier: 'RespiraMed Inc.',
    leadTimeDays: 5,
    unit: 'ampoules',
    unitCost: 15.0,
  },
];

export function createInitialInventory(): MedicineRecord[] {
  const today = new Date();
  const records: MedicineRecord[] = [];
  let seedCounter = 101;

  const makeRecord = (
    id: string,
    templateIndex: number,
    facilityId: string,
    minStockLevel: number,
    dailyAvg: number,
    batches: { batchNumber: string; quantity: number; expiryOffsetDays: number; receivedOffsetDays?: number }[],
    trendMultiplier = 1.0
  ): MedicineRecord => {
    const t = MEDICINE_CATALOG[templateIndex];
    seedCounter += 17;
    return {
      id,
      medicineCode: t.code,
      name: t.name,
      genericName: t.genericName,
      category: t.category,
      facilityId,
      minStockLevel,
      dailyAvgConsumption: dailyAvg,
      supplier: t.supplier,
      leadTimeDays: t.leadTimeDays,
      unit: t.unit,
      lastUpdated: addDaysISO(today, 0),
      history90d: generate90DayHistory(dailyAvg, seedCounter, trendMultiplier),
      batches: batches.map((b, idx) => ({
        id: `${id}-B${idx + 1}`,
        batchNumber: b.batchNumber,
        quantity: b.quantity,
        expiryDate: addDaysISO(today, b.expiryOffsetDays),
        receivedDate: addDaysISO(today, b.receivedOffsetDays ?? -60),
        unitCost: t.unitCost,
      })),
    };
  };

  // SCENARIO 1 & 2: Amoxicillin 500mg
  // FAC-01 has 5 units, consumes 2/day -> 2.5 days left (CRITICAL SHORTAGE)
  records.push(
    makeRecord('INV-001', 0, 'FAC-01', 25, 2.0, [
      { batchNumber: 'AMX-2601A', quantity: 5, expiryOffsetDays: 140 },
    ], 1.1)
  );
  // FAC-02 has 100 units, low demand 1.2/day -> SURPLUS
  records.push(
    makeRecord('INV-002', 0, 'FAC-02', 20, 1.2, [
      { batchNumber: 'AMX-2604B', quantity: 60, expiryOffsetDays: 210 },
      { batchNumber: 'AMX-2607C', quantity: 40, expiryOffsetDays: 320 },
    ])
  );
  records.push(
    makeRecord('INV-003', 0, 'FAC-03', 18, 1.4, [
      { batchNumber: 'AMX-2602D', quantity: 44, expiryOffsetDays: 190 },
    ])
  );

  // SCENARIO 4: Epinephrine 1mg/mL (Multiple Facility Shortage + Single Surplus)
  // FAC-01 shortage (8 units, 3.0/day)
  records.push(
    makeRecord('INV-004', 1, 'FAC-01', 25, 3.0, [
      { batchNumber: 'EPI-8812A', quantity: 8, expiryOffsetDays: 160 },
    ], 1.15)
  );
  // FAC-05 shortage (10 units, 3.4/day)
  records.push(
    makeRecord('INV-005', 1, 'FAC-05', 28, 3.4, [
      { batchNumber: 'EPI-8819B', quantity: 10, expiryOffsetDays: 150 },
    ], 1.1)
  );
  // FAC-02 surplus (140 units, low demand 1.4/day)
  records.push(
    makeRecord('INV-006', 1, 'FAC-02', 22, 1.4, [
      { batchNumber: 'EPI-8830C', quantity: 85, expiryOffsetDays: 240 },
      { batchNumber: 'EPI-8841D', quantity: 55, expiryOffsetDays: 340 },
    ])
  );

  // SCENARIO 3: Insulin Glargine 100U/mL (Expiry Risk at FAC-03: 40 units expiring in 18 days)
  records.push(
    makeRecord('INV-007', 2, 'FAC-03', 15, 0.8, [
      { batchNumber: 'INS-2409E', quantity: 40, expiryOffsetDays: 18 },
      { batchNumber: 'INS-2412F', quantity: 22, expiryOffsetDays: 210 },
    ])
  );
  records.push(
    makeRecord('INV-008', 2, 'FAC-01', 20, 2.5, [
      { batchNumber: 'INS-2410A', quantity: 14, expiryOffsetDays: 130 },
    ], 1.1)
  );
  records.push(
    makeRecord('INV-009', 2, 'FAC-04', 12, 1.1, [
      { batchNumber: 'INS-2411B', quantity: 36, expiryOffsetDays: 185 },
    ])
  );

  // SCENARIO 5: Remdesivir 100mg (Procurement Only — no feasible redistribution source)
  records.push(
    makeRecord('INV-010', 3, 'FAC-05', 20, 2.5, [
      { batchNumber: 'RMD-9012A', quantity: 6, expiryOffsetDays: 190 },
    ], 1.15)
  );
  records.push(
    makeRecord('INV-011', 3, 'FAC-01', 18, 1.8, [
      { batchNumber: 'RMD-9015B', quantity: 19, expiryOffsetDays: 220 },
    ])
  );
  records.push(
    makeRecord('INV-012', 3, 'FAC-02', 15, 1.4, [
      { batchNumber: 'RMD-9018C', quantity: 16, expiryOffsetDays: 205 },
    ])
  );

  // Ceftriaxone 1g IV
  records.push(
    makeRecord('INV-013', 4, 'FAC-01', 40, 4.2, [
      { batchNumber: 'CEF-5101A', quantity: 92, expiryOffsetDays: 210 },
      { batchNumber: 'CEF-5109B', quantity: 55, expiryOffsetDays: 310 },
    ])
  );
  records.push(
    makeRecord('INV-014', 4, 'FAC-06', 15, 1.9, [
      { batchNumber: 'CEF-5104C', quantity: 7, expiryOffsetDays: 160 },
    ], 1.05)
  );
  records.push(
    makeRecord('INV-015', 4, 'FAC-03', 25, 2.1, [
      { batchNumber: 'CEF-5107D', quantity: 64, expiryOffsetDays: 250 },
    ])
  );

  // Atorvastatin 20mg
  records.push(
    makeRecord('INV-016', 5, 'FAC-04', 30, 2.2, [
      { batchNumber: 'ATR-3101A', quantity: 84, expiryOffsetDays: 290 },
    ])
  );
  records.push(
    makeRecord('INV-017', 5, 'FAC-02', 35, 2.6, [
      { batchNumber: 'ATR-3102B', quantity: 95, expiryOffsetDays: 310 },
    ])
  );

  // Heparin 5000U/mL
  records.push(
    makeRecord('INV-018', 6, 'FAC-05', 30, 3.1, [
      { batchNumber: 'HEP-7011A', quantity: 18, expiryOffsetDays: 45 },
      { batchNumber: 'HEP-7019B', quantity: 42, expiryOffsetDays: 195 },
    ])
  );
  records.push(
    makeRecord('INV-019', 6, 'FAC-01', 40, 3.8, [
      { batchNumber: 'HEP-7014C', quantity: 112, expiryOffsetDays: 220 },
    ])
  );

  // Albuterol 2.5mg/3mL
  records.push(
    makeRecord('INV-020', 7, 'FAC-03', 30, 2.8, [
      { batchNumber: 'ALB-2011A', quantity: 72, expiryOffsetDays: 200 },
    ])
  );
  records.push(
    makeRecord('INV-021', 7, 'FAC-06', 20, 2.4, [
      { batchNumber: 'ALB-2015B', quantity: 12, expiryOffsetDays: 6 },
      { batchNumber: 'ALB-2020C', quantity: 26, expiryOffsetDays: 180 },
    ])
  );

  // Morphine Sulfate 10mg/mL
  records.push(
    makeRecord('INV-022', 8, 'FAC-05', 25, 2.0, [
      { batchNumber: 'MOR-4401A', quantity: 58, expiryOffsetDays: 260 },
    ])
  );
  records.push(
    makeRecord('INV-023', 8, 'FAC-01', 30, 2.4, [
      { batchNumber: 'MOR-4403B', quantity: 68, expiryOffsetDays: 240 },
    ])
  );

  // Normal Saline 0.9% 1000mL
  records.push(
    makeRecord('INV-024', 9, 'FAC-01', 120, 14.0, [
      { batchNumber: 'NSL-1001A', quantity: 310, expiryOffsetDays: 320 },
    ])
  );
  records.push(
    makeRecord('INV-025', 9, 'FAC-02', 100, 11.0, [
      { batchNumber: 'NSL-1002B', quantity: 275, expiryOffsetDays: 300 },
    ])
  );
  records.push(
    makeRecord('INV-026', 9, 'FAC-05', 90, 12.5, [
      { batchNumber: 'NSL-1005C', quantity: 215, expiryOffsetDays: 280 },
    ])
  );

  // Meropenem 1g IV
  records.push(
    makeRecord('INV-027', 10, 'FAC-01', 25, 2.8, [
      { batchNumber: 'MER-6101A', quantity: 62, expiryOffsetDays: 230 },
    ])
  );
  records.push(
    makeRecord('INV-028', 10, 'FAC-05', 20, 2.2, [
      { batchNumber: 'MER-6104B', quantity: 14, expiryOffsetDays: 50 },
    ])
  );

  // Metformin 850mg
  records.push(
    makeRecord('INV-029', 11, 'FAC-04', 40, 3.0, [
      { batchNumber: 'MET-3301A', quantity: 110, expiryOffsetDays: 340 },
    ])
  );
  records.push(
    makeRecord('INV-030', 11, 'FAC-06', 25, 1.8, [
      { batchNumber: 'MET-3304B', quantity: 56, expiryOffsetDays: 290 },
    ])
  );

  // Norepinephrine 4mg/4mL
  records.push(
    makeRecord('INV-031', 12, 'FAC-05', 24, 2.6, [
      { batchNumber: 'NOR-9101A', quantity: 78, expiryOffsetDays: 215 },
    ])
  );
  records.push(
    makeRecord('INV-032', 12, 'FAC-02', 20, 1.6, [
      { batchNumber: 'NOR-9103B', quantity: 64, expiryOffsetDays: 250 },
    ])
  );

  // Azithromycin 250mg (includes an expired batch at FAC-04 to verify safety guard)
  records.push(
    makeRecord('INV-033', 13, 'FAC-04', 20, 1.5, [
      { batchNumber: 'AZT-1102X', quantity: 8, expiryOffsetDays: -4 },
      { batchNumber: 'AZT-1108A', quantity: 42, expiryOffsetDays: 195 },
    ])
  );
  records.push(
    makeRecord('INV-034', 13, 'FAC-03', 20, 1.8, [
      { batchNumber: 'AZT-1110B', quantity: 54, expiryOffsetDays: 220 },
    ])
  );

  // Paracetamol 1g IV
  records.push(
    makeRecord('INV-035', 14, 'FAC-01', 60, 6.5, [
      { batchNumber: 'PCM-5501A', quantity: 185, expiryOffsetDays: 270 },
    ])
  );
  records.push(
    makeRecord('INV-036', 14, 'FAC-03', 45, 4.2, [
      { batchNumber: 'PCM-5504B', quantity: 130, expiryOffsetDays: 260 },
    ])
  );

  // Budesonide 0.5mg/2mL
  records.push(
    makeRecord('INV-037', 15, 'FAC-02', 25, 1.9, [
      { batchNumber: 'BUD-7701A', quantity: 68, expiryOffsetDays: 245 },
    ])
  );
  records.push(
    makeRecord('INV-038', 15, 'FAC-06', 15, 1.3, [
      { batchNumber: 'BUD-7703B', quantity: 24, expiryOffsetDays: 28 },
    ])
  );

  return records;
}

export function createInitialAuditLogs(): AuditLogEntry[] {
  const now = new Date();
  return [
    {
      id: 'AUD-001',
      timestamp: new Date(now.getTime() - 1000 * 60 * 180).toISOString(),
      actorRole: 'Admin',
      actorName: 'Dr. Elena Rostova',
      action: 'System Baseline Initialized',
      details: 'Loaded 6 healthcare facilities and 38 monitored medicine inventory records with 90-day consumption history.',
      category: 'System',
    },
    {
      id: 'AUD-002',
      timestamp: new Date(now.getTime() - 1000 * 60 * 95).toISOString(),
      actorRole: 'Inventory Manager',
      actorName: 'Marcus Vance, PharmD',
      action: 'Batch Verification Completed',
      details: 'Verified cold-chain storage for Insulin Glargine 100U/mL at St. Jude Regional & Sunrise District.',
      category: 'Inventory',
    },
    {
      id: 'AUD-003',
      timestamp: new Date(now.getTime() - 1000 * 60 * 35).toISOString(),
      actorRole: 'Facility Manager',
      actorName: 'Dr. David Chen',
      action: 'Consumption Spike Logged',
      details: 'Trauma ICU logged elevated usage of Epinephrine 1mg/mL and Remdesivir 100mg over the past 7 days.',
      category: 'Inventory',
    },
  ];
}

export function createInitialAlertReadMap(): Record<string, boolean> {
  return {};
}
