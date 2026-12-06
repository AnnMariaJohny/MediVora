import {
  Facility,
  MedicineRecord,
  RedistributionProposal,
  ShortagePrediction,
} from '../types';
import {
  computeWeightedDailyConsumption,
  daysBetweenISO,
  getUsableStock,
} from './forecastingEngine';

export function generateRedistributionProposals(
  inventory: MedicineRecord[],
  facilities: Facility[],
  predictions: ShortagePrediction[],
  existingProposals: RedistributionProposal[]
): RedistributionProposal[] {
  const facilityMap = new Map(facilities.map((f) => [f.id, f]));
  const predMap = new Map(predictions.map((p) => [p.medicineId, p]));
  const today = new Date();
  const nowISO = today.toISOString();

  // Keep user-acted proposals (approved, in_transit, completed, rejected)
  const preserved = existingProposals.filter((p) => p.status !== 'proposed');
  const rejectedPairs = new Set(
    existingProposals
      .filter((p) => p.status === 'rejected')
      .map((p) => `${p.sourceMedicineId}->${p.destinationMedicineId}`)
  );
  const activePairs = new Set(
    existingProposals
      .filter((p) => p.status === 'approved' || p.status === 'in_transit')
      .map((p) => `${p.sourceMedicineId}->${p.destinationMedicineId}`)
  );

  // Track reserved surplus per source medicine from already approved/in_transit transfers
  const reservedFromSource = new Map<string, number>();
  const incomingToDest = new Map<string, number>();
  for (const p of existingProposals) {
    if (p.status === 'approved' || p.status === 'in_transit') {
      reservedFromSource.set(
        p.sourceMedicineId,
        (reservedFromSource.get(p.sourceMedicineId) ?? 0) + p.approvedQuantity
      );
      incomingToDest.set(
        p.destinationMedicineId,
        (incomingToDest.get(p.destinationMedicineId) ?? 0) + p.approvedQuantity
      );
    }
  }

  // Build mutable surplus pool per medicine record
  interface DonorPool {
    record: MedicineRecord;
    usableStock: number;
    safeSurplus: number;
    bestBatch: {
      id: string;
      batchNumber: string;
      quantity: number;
      expiryDate: string;
      daysUntilExpiry: number;
    } | null;
  }

  const donorPools: DonorPool[] = inventory.map((rec) => {
    const usableStock = getUsableStock(rec, today);
    const { weighted } = computeWeightedDailyConsumption(
      rec.history90d,
      rec.dailyAvgConsumption
    );
    // Keep at least minStockLevel + 7 days of consumption at donor
    const safetyFloor = Math.max(rec.minStockLevel, Math.ceil(weighted * 7));
    const alreadyReserved = reservedFromSource.get(rec.id) ?? 0;

    // Only non-expired batches with > 10 days shelf life are eligible for transfer
    const eligibleBatches = rec.batches
      .map((b) => ({
        ...b,
        daysUntilExpiry: daysBetweenISO(today, b.expiryDate),
      }))
      .filter((b) => b.quantity > 0 && b.daysUntilExpiry > 10)
      .sort((a, b) => a.daysUntilExpiry - b.daysUntilExpiry); // FEFO: prefer shorter-dated eligible batch first

    const bestBatch = eligibleBatches[0] ?? null;
    const rawSurplus = Math.max(0, usableStock - safetyFloor - alreadyReserved);
    const safeSurplus = bestBatch ? Math.min(rawSurplus, bestBatch.quantity) : 0;

    return {
      record: rec,
      usableStock,
      safeSurplus,
      bestBatch,
    };
  });

  // Receivers: facilities with Critical, High, or Medium risk where stock is below minStockLevel
  const needyPredictions = predictions
    .filter(
      (p) =>
        p.riskLevel === 'Critical' ||
        p.riskLevel === 'High' ||
        (p.riskLevel === 'Medium' && p.usableStock < p.minStockLevel)
    )
    .sort((a, b) => b.riskScore - a.riskScore);

  const newProposals: RedistributionProposal[] = [];

  for (const receiver of needyPredictions) {
    const destFacility = facilityMap.get(receiver.facilityId);
    if (!destFacility) continue;

    const alreadyIncoming = incomingToDest.get(receiver.medicineId) ?? 0;
    // Target enough to cover 14 days + reach minStockLevel
    const targetNeeded = Math.max(
      receiver.minStockLevel - receiver.usableStock,
      Math.ceil(receiver.weightedDailyConsumption * 14) - receiver.usableStock
    );
    let remainingNeed = Math.max(0, targetNeeded - alreadyIncoming);
    if (remainingNeed <= 0) continue;

    // Find compatible donors of same medicineName & genericName
    const compatibleDonors = donorPools
      .filter(
        (d) =>
          d.record.facilityId !== receiver.facilityId &&
          d.record.name === receiver.medicineName &&
          d.record.genericName === receiver.genericName &&
          d.safeSurplus >= 5 &&
          d.bestBatch !== null
      )
      .sort((a, b) => {
        const distA =
          facilityMap.get(a.record.facilityId)?.distanceMatrixHours[receiver.facilityId] ?? 4;
        const distB =
          facilityMap.get(b.record.facilityId)?.distanceMatrixHours[receiver.facilityId] ?? 4;
        // Prioritize larger surplus and closer distance
        return b.safeSurplus - distB * 3 - (a.safeSurplus - distA * 3);
      });

    for (const donor of compatibleDonors) {
      if (remainingNeed <= 0) break;
      if (!donor.bestBatch || donor.safeSurplus < 5) continue;

      const pairKey = `${donor.record.id}->${receiver.medicineId}`;
      if (rejectedPairs.has(pairKey) || activePairs.has(pairKey)) continue;

      const transferQty = Math.min(remainingNeed, donor.safeSurplus);
      if (transferQty < 3) continue;

      const sourceFacility = facilityMap.get(donor.record.facilityId);
      const transportHours =
        sourceFacility?.distanceMatrixHours[receiver.facilityId] ?? 2.5;
      const daysUntilExpiry = donor.bestBatch.daysUntilExpiry;

      const expirySuitability: 'Optimal' | 'Good' | 'Monitor' =
        daysUntilExpiry >= 90 ? 'Optimal' : daysUntilExpiry >= 25 ? 'Good' : 'Monitor';

      const addedDaysCoverage = Number(
        (transferQty / Math.max(0.1, receiver.weightedDailyConsumption)).toFixed(1)
      );

      const donorPred = predMap.get(donor.record.id);
      const donorCoverage = donorPred ? donorPred.daysUntilStockout : 30;

      const reason = `${destFacility.name} has ${receiver.usableStock} ${
        donor.record.unit
      } remaining (~${receiver.daysUntilStockout} days until stockout). ${
        sourceFacility?.name ?? donor.record.facilityId
      } holds ${donor.usableStock} ${
        donor.record.unit
      } (${donorCoverage} days coverage) with ${
        donor.safeSurplus
      } units safely transferable above its ${donor.record.minStockLevel}-unit minimum threshold.`;

      const expectedImpact = `Extends ${destFacility.name} coverage by +${addedDaysCoverage} days (to ~${Number(
        (receiver.daysUntilStockout + addedDaysCoverage).toFixed(1)
      )} days) while keeping ${sourceFacility?.name ?? 'donor'} above minimum stock.`;

      newProposals.push({
        id: `RED-${donor.record.facilityId}-${receiver.facilityId}-${donor.record.medicineCode}`,
        sourceFacilityId: donor.record.facilityId,
        sourceFacilityName: sourceFacility?.name ?? donor.record.facilityId,
        destinationFacilityId: receiver.facilityId,
        destinationFacilityName: destFacility.name,
        sourceMedicineId: donor.record.id,
        destinationMedicineId: receiver.medicineId,
        medicineName: receiver.medicineName,
        genericName: receiver.genericName,
        unit: donor.record.unit,
        batchNumber: donor.bestBatch.batchNumber,
        batchId: donor.bestBatch.id,
        expiryDate: donor.bestBatch.expiryDate,
        daysUntilExpiry,
        sourceAvailableStock: donor.usableStock,
        sourceMinStock: donor.record.minStockLevel,
        sourceSafeSurplus: donor.safeSurplus,
        destCurrentStock: receiver.usableStock,
        destDaysUntilStockout: receiver.daysUntilStockout,
        suggestedQuantity: transferQty,
        approvedQuantity: transferQty,
        shortageUrgency: receiver.riskLevel,
        transportDurationHours: transportHours,
        expirySuitability,
        reason,
        expectedImpact,
        status: 'proposed',
        createdAt: nowISO,
        updatedAt: nowISO,
      });

      donor.safeSurplus -= transferQty;
      remainingNeed -= transferQty;
    }
  }

  return [...newProposals, ...preserved].sort((a, b) => {
    const order: Record<string, number> = {
      proposed: 0,
      approved: 1,
      in_transit: 2,
      completed: 3,
      rejected: 4,
    };
    return (order[a.status] ?? 5) - (order[b.status] ?? 5);
  });
}
