import {
  createInitialFacilities,
  createInitialInventory,
  MEDICINE_CATALOG,
} from '../../src/data/mockData';
import {
  DailyConsumption,
  Facility,
  FacilityType,
  MedicineRecord,
} from '../../src/types';

const ZONES = [
  'Central Zone',
  'North Zone',
  'East Zone',
  'South Zone',
  'West Zone',
  'Highland Zone',
  'Coastal Zone',
  'Metro South',
];

const FACILITY_TYPES: FacilityType[] = [
  'Tertiary Referral Hospital',
  'Regional Medical Center',
  'District General Hospital',
  'Community Health Clinic',
  'Specialty Trauma Center',
];

function addDaysISO(base: Date, offset: number): string {
  const d = new Date(base);
  d.setDate(d.getDate() + offset);
  return d.toISOString().split('T')[0];
}

function deterministicRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function generate90DaySeries(avg: number, seed: number, dates90: string[]): DailyConsumption[] {
  const rand = deterministicRand(seed);
  const out: DailyConsumption[] = new Array(dates90.length);
  for (let i = 0; i < dates90.length; i++) {
    const wave = 1 + 0.1 * Math.sin((i + 1) * 0.7);
    const noise = 0.75 + rand() * 0.5;
    out[i] = {
      date: dates90[i],
      units: Math.max(0.2, Math.round(avg * wave * noise * 10) / 10),
    };
  }
  return out;
}

/**
 * Generates a realistic, inventory-consistent multi-hospital dataset.
 * Always preserves the 6 baseline facilities and 38 SKUs (Scenarios 1-5),
 * and scales smoothly up to 100, 300, or 600+ facilities.
 */
export function generateNetworkDataset(targetFacilities = 6): {
  facilities: Facility[];
  inventory: MedicineRecord[];
} {
  const baseFacilities = createInitialFacilities();
  const baseInventory = createInitialInventory();

  if (targetFacilities <= baseFacilities.length) {
    return { facilities: baseFacilities, inventory: baseInventory };
  }

  const facilities: Facility[] = [...baseFacilities];
  const inventory: MedicineRecord[] = [...baseInventory];
  const today = new Date();
  const dates90: string[] = [];
  for (let i = 89; i >= 0; i--) {
    dates90.push(addDaysISO(today, -i));
  }

  let invCounter = baseInventory.length + 1;

  for (let i = baseFacilities.length + 1; i <= targetFacilities; i++) {
    const id = `FAC-${String(i).padStart(3, '0')}`;
    const rand = deterministicRand(i * 97 + 13);
    const zone = ZONES[i % ZONES.length];
    const type = FACILITY_TYPES[i % FACILITY_TYPES.length];
    const bedCapacity =
      type === 'Tertiary Referral Hospital'
        ? 450 + Math.floor(rand() * 250)
        : type === 'Regional Medical Center'
        ? 250 + Math.floor(rand() * 200)
        : type === 'District General Hospital'
        ? 140 + Math.floor(rand() * 140)
        : 55 + Math.floor(rand() * 75);

    // Build sparse distance matrix to regional hubs for O(N) memory efficiency at 600+ scale
    const distanceMatrixHours: Record<string, number> = { [id]: 0 };
    for (const hub of baseFacilities) {
      distanceMatrixHours[hub.id] = Number((1.2 + rand() * 4.5).toFixed(1));
    }

    facilities.push({
      id,
      name: `${zone.split(' ')[0]} Medical Facility #${i}`,
      location: `${zone} Sector ${1 + (i % 12)}`,
      region: zone,
      type,
      contactPerson: `Dr. Coordinator ${i}`,
      contactEmail: `pharmacy.${id.toLowerCase()}@medivora.health`,
      contactPhone: `+1 (555) ${String(100 + (i % 899)).padStart(3, '0')}-${String(
        1000 + ((i * 37) % 8999)
      ).padStart(4, '0')}`,
      bedCapacity,
      distanceMatrixHours,
    });

    // Assign 6 medicines per additional facility (up to ~3,600 SKUs at 600 facilities)
    const medCount = 6;
    for (let m = 0; m < medCount; m++) {
      const tmpl = MEDICINE_CATALOG[(i + m * 3) % MEDICINE_CATALOG.length];
      const invId = `INV-${String(invCounter++).padStart(4, '0')}`;
      const dailyAvg = Number((0.8 + rand() * 3.5).toFixed(1));
      const minStockLevel = Math.max(12, Math.round(dailyAvg * 8));

      // Create realistic distribution: ~8% shortage, ~12% surplus, ~80% normal
      const roll = rand();
      const qty =
        roll < 0.08
          ? Math.max(2, Math.round(dailyAvg * (1.5 + rand() * 2)))
          : roll > 0.88
          ? Math.round(minStockLevel * (3.2 + rand() * 1.8))
          : Math.round(minStockLevel * (1.2 + rand() * 1.5));

      const expiryOffset =
        roll > 0.82 && roll <= 0.88
          ? 14 + Math.floor(rand() * 20)
          : 120 + Math.floor(rand() * 220);

      inventory.push({
        id: invId,
        medicineCode: tmpl.code,
        name: tmpl.name,
        genericName: tmpl.genericName,
        category: tmpl.category,
        facilityId: id,
        minStockLevel,
        dailyAvgConsumption: dailyAvg,
        supplier: tmpl.supplier,
        leadTimeDays: tmpl.leadTimeDays,
        unit: tmpl.unit,
        lastUpdated: addDaysISO(today, 0),
        history90d: generate90DaySeries(dailyAvg, i * 31 + m * 17, dates90),
        batches: [
          {
            id: `${invId}-B1`,
            batchNumber: `${tmpl.code.replace('MED-', 'B')}-${i}${m}`,
            quantity: qty,
            expiryDate: addDaysISO(today, expiryOffset),
            receivedDate: addDaysISO(today, -45),
            unitCost: tmpl.unitCost,
          },
        ],
      });
    }
  }

  return { facilities, inventory };
}
