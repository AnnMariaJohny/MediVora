import {
  ExpiryAnalysisItem,
  ExpiryStatus,
  Facility,
  MedicineRecord,
} from '../types';
import { computeWeightedDailyConsumption, daysBetweenISO } from './forecastingEngine';

export function classifyExpiryStatus(daysRemaining: number): ExpiryStatus {
  if (daysRemaining <= 0) return 'Expired';
  if (daysRemaining <= 7) return 'Expiring <= 7d';
  if (daysRemaining <= 30) return 'Expiring <= 30d';
  if (daysRemaining <= 60) return 'Expiring <= 60d';
  return 'Healthy Shelf Life';
}

export function analyzeExpiry(
  inventory: MedicineRecord[],
  facilities: Facility[],
  warningDays = 60
): ExpiryAnalysisItem[] {
  const facilityMap = new Map(facilities.map((f) => [f.id, f]));
  const today = new Date();
  const items: ExpiryAnalysisItem[] = [];

  for (const record of inventory) {
    const facilityName = facilityMap.get(record.facilityId)?.name ?? record.facilityId;
    const { weighted } = computeWeightedDailyConsumption(
      record.history90d,
      record.dailyAvgConsumption
    );

    for (const batch of record.batches) {
      if (batch.quantity <= 0) continue;

      const daysRemaining = daysBetweenISO(today, batch.expiryDate);
      const status = classifyExpiryStatus(daysRemaining);
      const totalValueAtRisk = Number((batch.quantity * batch.unitCost).toFixed(2));
      const projectedConsumableBeforeExpiry =
        daysRemaining > 0 ? Math.floor(weighted * daysRemaining) : 0;
      const projectedUnconsumedUnits =
        daysRemaining > 0
          ? Math.max(0, batch.quantity - projectedConsumableBeforeExpiry)
          : batch.quantity;
      const likelyToExpireUnused =
        daysRemaining <= 0 ||
        (daysRemaining <= warningDays && projectedUnconsumedUnits > 0);

      // Never recommend transferring expired or critically near-expiry (<= 7d) stock
      const eligibleForRedistribution = daysRemaining > 7 && projectedUnconsumedUnits > 0;

      let recommendedAction = 'Normal FEFO (First-Expired, First-Out) dispensing.';
      if (daysRemaining <= 0) {
        recommendedAction =
          'QUARANTINE IMMEDIATELY: Batch is expired. Flag for authorised disposal; never transfer or dispense.';
      } else if (daysRemaining <= 7) {
        recommendedAction =
          'Prioritised local consumption only if clinically appropriate; flag for authorised pharmacy review. Do not transfer.';
      } else if (likelyToExpireUnused) {
        recommendedAction = `Projected ${projectedUnconsumedUnits} ${record.unit} may expire unused. Review redistribution to higher-demand facilities or prioritise local FEFO usage.`;
      } else if (daysRemaining <= 30) {
        recommendedAction =
          'Monitor closely under FEFO protocol; expected to be consumed before expiry at current usage rate.';
      }

      items.push({
        id: `${record.id}-${batch.id}`,
        medicineId: record.id,
        medicineName: record.name,
        genericName: record.genericName,
        category: record.category,
        facilityId: record.facilityId,
        facilityName,
        batchId: batch.id,
        batchNumber: batch.batchNumber,
        quantity: batch.quantity,
        unit: record.unit,
        unitCost: batch.unitCost,
        totalValueAtRisk,
        expiryDate: batch.expiryDate,
        daysRemaining,
        status,
        dailyConsumption: weighted,
        projectedConsumableBeforeExpiry,
        projectedUnconsumedUnits,
        likelyToExpireUnused,
        recommendedAction,
        eligibleForRedistribution,
      });
    }
  }

  return items.sort((a, b) => a.daysRemaining - b.daysRemaining);
}
