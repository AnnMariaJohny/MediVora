import {
  AIDecisionInsight,
  AlertItem,
  DemoAnalysisReport,
  ExpiryAnalysisItem,
  Facility,
  MedicineRecord,
  ProcurementProposal,
  RedistributionProposal,
  ShortagePrediction,
} from '../types';

export function computeOverallHealthScore(
  predictions: ShortagePrediction[],
  expiryItems: ExpiryAnalysisItem[]
): number {
  if (predictions.length === 0) return 100;
  const criticalCount = predictions.filter((p) => p.riskLevel === 'Critical').length;
  const highCount = predictions.filter((p) => p.riskLevel === 'High').length;
  const mediumCount = predictions.filter((p) => p.riskLevel === 'Medium').length;
  const expiredCount = expiryItems.filter((e) => e.status === 'Expired').length;
  const expiringSoonCount = expiryItems.filter(
    (e) => e.status === 'Expiring <= 7d' || e.status === 'Expiring <= 30d'
  ).length;

  const penalty =
    criticalCount * 6.5 +
    highCount * 3.5 +
    mediumCount * 1.5 +
    expiredCount * 4 +
    expiringSoonCount * 2;

  return Math.max(18, Math.min(99, Math.round(100 - penalty)));
}

export function generateAIDecisionInsights(
  _predictions: ShortagePrediction[],
  expiryItems: ExpiryAnalysisItem[],
  redistributions: RedistributionProposal[],
  procurements: ProcurementProposal[]
): AIDecisionInsight[] {
  const insights: AIDecisionInsight[] = [];

  // 1. Redistribution-resolvable shortages
  const activeProposals = redistributions.filter(
    (r) => r.status === 'proposed' || r.status === 'approved'
  );
  for (const r of activeProposals.slice(0, 4)) {
    insights.push({
      id: `INS-RED-${r.id}`,
      title: `Resolve ${r.medicineName} Shortage at ${r.destinationFacilityName} via Internal Surplus`,
      priority: r.shortageUrgency === 'Critical' ? 'Critical' : 'High',
      affectedFacilities: [r.destinationFacilityName, r.sourceFacilityName],
      medicineName: r.medicineName,
      riskExplanation: `${r.destinationFacilityName} holds ${r.destCurrentStock} ${r.unit} and is projected to stock out in ${r.destDaysUntilStockout} days. Meanwhile, ${r.sourceFacilityName} holds ${r.sourceAvailableStock} ${r.unit} with ${r.sourceSafeSurplus} ${r.unit} safely above its ${r.sourceMinStock}-unit minimum threshold.`,
      supportingData: [
        { label: 'Receiver Stock', value: `${r.destCurrentStock} ${r.unit}` },
        { label: 'Est. Stockout', value: `${r.destDaysUntilStockout} days` },
        { label: 'Donor Surplus', value: `${r.sourceSafeSurplus} ${r.unit}` },
        { label: 'Transit Time', value: `~${r.transportDurationHours} hrs` },
      ],
      recommendedAction: `Transfer ${r.suggestedQuantity} ${r.unit} (Batch ${r.batchNumber}, expires ${r.expiryDate}) from ${r.sourceFacilityName} to ${r.destinationFacilityName}, subject to authorised approval.`,
      expectedImpact: r.expectedImpact,
      confidence: 91,
      uncertaintyNote:
        'Assumes recent 7-day consumption velocity persists and cold-chain/transport window remains within estimated hours.',
      actionType: 'redistribution',
      targetPage: 'redistribution',
    });
  }

  // 2. Expiry risk insights
  const highExpiry = expiryItems.filter(
    (e) => e.likelyToExpireUnused && e.daysRemaining > 0 && e.daysRemaining <= 35
  );
  for (const exp of highExpiry.slice(0, 3)) {
    insights.push({
      id: `INS-EXP-${exp.id}`,
      title: `Prevent Waste: ${exp.quantity} ${exp.unit} of ${exp.medicineName} Expiring in ${exp.daysRemaining} Days`,
      priority: exp.daysRemaining <= 10 ? 'Critical' : 'High',
      affectedFacilities: [exp.facilityName],
      medicineName: exp.medicineName,
      riskExplanation: `Batch ${exp.batchNumber} at ${exp.facilityName} expires on ${exp.expiryDate} (${exp.daysRemaining} days). At the local consumption rate of ${exp.dailyConsumption}/day, only ~${exp.projectedConsumableBeforeExpiry} ${exp.unit} will be used locally, leaving ~${exp.projectedUnconsumedUnits} ${exp.unit} ($${exp.totalValueAtRisk.toLocaleString()}) at risk of wastage.`,
      supportingData: [
        { label: 'Batch Qty', value: `${exp.quantity} ${exp.unit}` },
        { label: 'Days Left', value: `${exp.daysRemaining} days` },
        { label: 'Local Usage', value: `${exp.dailyConsumption}/day` },
        { label: 'Unconsumed Est.', value: `${exp.projectedUnconsumedUnits} ${exp.unit}` },
      ],
      recommendedAction: exp.eligibleForRedistribution
        ? 'Prioritise local FEFO dispensing and evaluate redistribution to higher-demand facilities in the network.'
        : 'Prioritise immediate local clinical consumption where appropriate; do not transfer near-expiry stock.',
      expectedImpact: `Could save up to ${exp.projectedUnconsumedUnits} ${exp.unit} (~$${Math.round(
        exp.projectedUnconsumedUnits * exp.unitCost
      ).toLocaleString()}) from wastage.`,
      confidence: 88,
      uncertaintyNote:
        'Consumption projection based on 90-day weighted average; actual clinical demand may fluctuate.',
      actionType: 'expiry',
      targetPage: 'expiry',
    });
  }

  // 3. Procurement-required insights (no internal surplus)
  const urgentProc = procurements.filter(
    (p) => p.status === 'recommended' && p.incomingTransferUnits === 0
  );
  for (const proc of urgentProc.slice(0, 3)) {
    insights.push({
      id: `INS-PROC-${proc.id}`,
      title: `Urgent Procurement Required: ${proc.medicineName} at ${proc.facilityName}`,
      priority: proc.urgency === 'Critical' ? 'Critical' : 'High',
      affectedFacilities: [proc.facilityName],
      medicineName: proc.medicineName,
      riskExplanation: proc.reason,
      supportingData: [
        { label: 'Current Stock', value: `${proc.currentStock} ${proc.unit}` },
        { label: '30d Forecast', value: `${proc.expectedDemand30d} ${proc.unit}` },
        { label: 'Lead Time', value: `${proc.leadTimeDays} days` },
        { label: 'Est. Cost', value: `$${proc.estimatedTotalCost.toLocaleString()}` },
      ],
      recommendedAction: `Approve purchase order for ${proc.recommendedQuantity} ${proc.unit} from ${proc.supplier} immediately.`,
      expectedImpact: `Restores safety buffer and covers 30-day projected demand (${proc.expectedDemand30d} ${proc.unit}) after ${proc.leadTimeDays}-day delivery.`,
      confidence: 86,
      uncertaintyNote:
        'Supplier lead time is based on historical contract averages and may vary with carrier delays.',
      actionType: 'procurement',
      targetPage: 'procurement',
    });
  }

  return insights;
}

export function generateAlerts(
  predictions: ShortagePrediction[],
  expiryItems: ExpiryAnalysisItem[],
  redistributions: RedistributionProposal[],
  procurements: ProcurementProposal[],
  readMap: Record<string, boolean>
): AlertItem[] {
  const alerts: AlertItem[] = [];
  const nowISO = new Date().toISOString();

  for (const pred of predictions) {
    if (pred.riskLevel === 'Critical') {
      const id = `ALT-CRIT-${pred.medicineId}`;
      alerts.push({
        id,
        severity: 'critical',
        category: 'Critical Shortage',
        title: `Critical Shortage: ${pred.medicineName}`,
        message: `${pred.facilityName} has ${pred.usableStock} units left (~${pred.daysUntilStockout} days). Replenishment lead time is ${pred.leadTimeDays} days.`,
        facilityId: pred.facilityId,
        facilityName: pred.facilityName,
        medicineId: pred.medicineId,
        medicineName: pred.medicineName,
        timestamp: nowISO,
        read: Boolean(readMap[id]),
        targetPage: 'predictions',
      });
    } else if (pred.riskLevel === 'High') {
      const id = `ALT-HIGH-${pred.medicineId}`;
      alerts.push({
        id,
        severity: 'warning',
        category: 'Upcoming Stockout',
        title: `Upcoming Stockout Warning: ${pred.medicineName}`,
        message: `${pred.facilityName} is below minimum threshold (${pred.usableStock}/${pred.minStockLevel}). Est. ${pred.daysUntilStockout} days remaining.`,
        facilityId: pred.facilityId,
        facilityName: pred.facilityName,
        medicineId: pred.medicineId,
        medicineName: pred.medicineName,
        timestamp: nowISO,
        read: Boolean(readMap[id]),
        targetPage: 'predictions',
      });
    }
  }

  for (const exp of expiryItems) {
    if (exp.status === 'Expired') {
      const id = `ALT-EXPIRED-${exp.id}`;
      alerts.push({
        id,
        severity: 'critical',
        category: 'Expiry Warning',
        title: `Expired Batch Detected: ${exp.medicineName}`,
        message: `Batch ${exp.batchNumber} (${exp.quantity} ${exp.unit}) at ${exp.facilityName} expired ${Math.abs(exp.daysRemaining)} days ago. Quarantine immediately.`,
        facilityId: exp.facilityId,
        facilityName: exp.facilityName,
        medicineId: exp.medicineId,
        medicineName: exp.medicineName,
        timestamp: nowISO,
        read: Boolean(readMap[id]),
        targetPage: 'expiry',
      });
    } else if (exp.status === 'Expiring <= 7d' || exp.status === 'Expiring <= 30d') {
      const id = `ALT-EXP-${exp.id}`;
      alerts.push({
        id,
        severity: 'warning',
        category: 'Expiry Warning',
        title: `Expiring Within ${exp.daysRemaining}d: ${exp.medicineName}`,
        message: `Batch ${exp.batchNumber} at ${exp.facilityName} has ${exp.quantity} ${exp.unit} expiring on ${exp.expiryDate}.`,
        facilityId: exp.facilityId,
        facilityName: exp.facilityName,
        medicineId: exp.medicineId,
        medicineName: exp.medicineName,
        timestamp: nowISO,
        read: Boolean(readMap[id]),
        targetPage: 'expiry',
      });
    }
  }

  for (const r of redistributions.filter((x) => x.status === 'proposed')) {
    const id = `ALT-RED-${r.id}`;
    alerts.push({
      id,
      severity: 'opportunity',
      category: 'Surplus Opportunity',
      title: `Transfer Proposal: ${r.suggestedQuantity} ${r.unit} ${r.medicineName}`,
      message: `${r.sourceFacilityName} → ${r.destinationFacilityName}. Awaiting authorised approval.`,
      facilityId: r.destinationFacilityId,
      facilityName: r.destinationFacilityName,
      medicineId: r.destinationMedicineId,
      medicineName: r.medicineName,
      timestamp: nowISO,
      read: Boolean(readMap[id]),
      targetPage: 'redistribution',
    });
  }

  for (const p of procurements.filter((x) => x.status === 'recommended')) {
    const id = `ALT-PROC-${p.id}`;
    alerts.push({
      id,
      severity: 'info',
      category: 'Procurement Reminder',
      title: `Procurement Recommended: ${p.medicineName}`,
      message: `Order ${p.recommendedQuantity} ${p.unit} for ${p.facilityName} from ${p.supplier} ($${p.estimatedTotalCost.toLocaleString()}).`,
      facilityId: p.facilityId,
      facilityName: p.facilityName,
      medicineId: p.medicineId,
      medicineName: p.medicineName,
      timestamp: nowISO,
      read: Boolean(readMap[id]),
      targetPage: 'procurement',
    });
  }

  const sevOrder: Record<string, number> = {
    critical: 0,
    warning: 1,
    opportunity: 2,
    info: 3,
  };
  return alerts.sort((a, b) => (sevOrder[a.severity] ?? 4) - (sevOrder[b.severity] ?? 4));
}

export function runFullAIAnalysis(
  facilities: Facility[],
  inventory: MedicineRecord[],
  predictions: ShortagePrediction[],
  expiryItems: ExpiryAnalysisItem[],
  redistributions: RedistributionProposal[],
  procurements: ProcurementProposal[],
  insights: AIDecisionInsight[]
): DemoAnalysisReport {
  const proposedRedist = redistributions.filter((r) => r.status === 'proposed');
  const unitsRedistributable = proposedRedist.reduce((s, r) => s + r.suggestedQuantity, 0);
  const invMap = new Map(inventory.map((i) => [i.id, i]));
  const estimatedCostSaved = proposedRedist.reduce((sum, r) => {
    const rec = invMap.get(r.sourceMedicineId);
    const unitCost = rec?.batches[0]?.unitCost ?? 20;
    return sum + r.suggestedQuantity * unitCost;
  }, 0);

  return {
    runAt: new Date().toISOString(),
    facilitiesAnalyzed: facilities.length,
    medicinesAnalyzed: inventory.length,
    totalBatchesAnalyzed: inventory.reduce((s, m) => s + m.batches.length, 0),
    criticalShortages: predictions.filter((p) => p.riskLevel === 'Critical').length,
    highRiskShortages: predictions.filter((p) => p.riskLevel === 'High').length,
    expiringSoonBatches: expiryItems.filter(
      (e) =>
        e.status === 'Expiring <= 7d' ||
        e.status === 'Expiring <= 30d' ||
        e.status === 'Expiring <= 60d'
    ).length,
    expiredBatches: expiryItems.filter((e) => e.status === 'Expired').length,
    redistributionProposalsGenerated: proposedRedist.length,
    unitsRedistributable,
    procurementRecommendations: procurements.filter((p) => p.status === 'recommended').length,
    estimatedCostSavedByRedistribution: Math.round(estimatedCostSaved),
    topInsights: insights.slice(0, 5),
  };
}
