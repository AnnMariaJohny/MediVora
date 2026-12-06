import {
  Facility,
  MedicineRecord,
  ProcurementProposal,
  RedistributionProposal,
  ShortagePrediction,
} from '../types';

export function generateProcurementProposals(
  inventory: MedicineRecord[],
  facilities: Facility[],
  predictions: ShortagePrediction[],
  redistributions: RedistributionProposal[],
  existingProcurements: ProcurementProposal[]
): ProcurementProposal[] {
  const facilityMap = new Map(facilities.map((f) => [f.id, f]));
  const invMap = new Map(inventory.map((r) => [r.id, r]));
  const nowISO = new Date().toISOString();

  // Preserve user-acted procurement proposals
  const preserved = existingProcurements.filter((p) => p.status !== 'recommended');
  const activeMedIds = new Set(
    preserved
      .filter((p) => p.status === 'approved' || p.status === 'ordered')
      .map((p) => p.medicineId)
  );
  const dismissedMedIds = new Set(
    preserved.filter((p) => p.status === 'dismissed').map((p) => p.medicineId)
  );

  // Sum incoming transfers (proposed, approved, or in_transit) so we never recommend
  // unnecessary external purchases when internal redistribution resolves the shortage.
  const incomingTransfersMap = new Map<string, number>();
  for (const r of redistributions) {
    if (r.status === 'proposed' || r.status === 'approved' || r.status === 'in_transit') {
      const qty = r.status === 'proposed' ? r.suggestedQuantity : r.approvedQuantity;
      incomingTransfersMap.set(
        r.destinationMedicineId,
        (incomingTransfersMap.get(r.destinationMedicineId) ?? 0) + qty
      );
    }
  }

  const pendingOrderUnitsMap = new Map<string, number>();
  for (const p of preserved) {
    if (p.status === 'approved' || p.status === 'ordered') {
      pendingOrderUnitsMap.set(
        p.medicineId,
        (pendingOrderUnitsMap.get(p.medicineId) ?? 0) + p.approvedQuantity
      );
    }
  }

  const newRecommendations: ProcurementProposal[] = [];

  for (const pred of predictions) {
    if (activeMedIds.has(pred.medicineId) || dismissedMedIds.has(pred.medicineId)) {
      continue;
    }

    const record = invMap.get(pred.medicineId);
    if (!record) continue;

    const incomingTransferUnits = incomingTransfersMap.get(pred.medicineId) ?? 0;
    const pendingOrderUnits = pendingOrderUnitsMap.get(pred.medicineId) ?? 0;
    const effectiveStock = pred.usableStock + incomingTransferUnits + pendingOrderUnits;

    // 30-day forecasted demand + safety stock (minStockLevel)
    const expectedDemand30d = pred.forecast30d;
    const safetyStock = record.minStockLevel;
    const targetLevel = expectedDemand30d + safetyStock;

    // Only recommend purchase if effective stock (after feasible internal redistribution)
    // is still insufficient for lead-time + safety horizon or risk remains Critical/High/Medium
    const effectiveDaysCoverage =
      effectiveStock / Math.max(0.1, pred.weightedDailyConsumption);

    const needsPurchase =
      effectiveDaysCoverage < record.leadTimeDays + 14 ||
      effectiveStock < safetyStock;

    if (!needsPurchase) continue;

    const recommendedQuantity = Math.max(10, Math.ceil(targetLevel - effectiveStock));
    const avgUnitCost =
      record.batches.length > 0 ? record.batches[0].unitCost : 20;
    const estimatedTotalCost = Number((recommendedQuantity * avgUnitCost).toFixed(2));
    const facilityName = facilityMap.get(pred.facilityId)?.name ?? pred.facilityId;

    const reason =
      incomingTransferUnits > 0
        ? `Even after ${incomingTransferUnits} ${record.unit} from internal redistribution, projected 30-day demand (${expectedDemand30d}) + safety stock (${safetyStock}) exceeds effective supply (${effectiveStock}).`
        : `No feasible internal surplus available across network. Current stock (${pred.usableStock} ${record.unit}) covers only ${pred.daysUntilStockout} days against a ${record.leadTimeDays}-day supplier lead time.`;

    newRecommendations.push({
      id: `PROC-${pred.facilityId}-${record.medicineCode}`,
      facilityId: pred.facilityId,
      facilityName,
      medicineId: pred.medicineId,
      medicineName: pred.medicineName,
      genericName: pred.genericName,
      unit: record.unit,
      currentStock: pred.usableStock,
      incomingTransferUnits,
      pendingOrderUnits,
      expectedDemand30d,
      safetyStock,
      recommendedQuantity,
      approvedQuantity: recommendedQuantity,
      supplier: record.supplier,
      leadTimeDays: record.leadTimeDays,
      urgency: pred.riskLevel,
      estimatedUnitCost: avgUnitCost,
      estimatedTotalCost,
      reason,
      status: 'recommended',
      createdAt: nowISO,
      updatedAt: nowISO,
    });
  }

  return [...newRecommendations, ...preserved].sort((a, b) => {
    const order: Record<string, number> = {
      recommended: 0,
      approved: 1,
      ordered: 2,
      received: 3,
      dismissed: 4,
    };
    return (order[a.status] ?? 5) - (order[b.status] ?? 5);
  });
}
