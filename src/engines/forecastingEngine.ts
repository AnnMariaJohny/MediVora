import {
  DailyConsumption,
  Facility,
  MedicineRecord,
  RiskLevel,
  ShortagePrediction,
} from '../types';

export function daysBetweenISO(fromDate: Date, targetISO: string): number {
  const start = new Date(fromDate.getFullYear(), fromDate.getMonth(), fromDate.getDate());
  const [y, m, d] = targetISO.split('-').map(Number);
  const end = new Date(y, m - 1, d);
  return Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
}

export function addDaysFormatted(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + Math.max(0, Math.round(days)));
  return d.toISOString().split('T')[0];
}

export function getTotalStock(record: MedicineRecord): number {
  return record.batches.reduce((sum, b) => sum + Math.max(0, b.quantity), 0);
}

export function getUsableStock(record: MedicineRecord, today = new Date()): number {
  return record.batches.reduce((sum, b) => {
    const daysLeft = daysBetweenISO(today, b.expiryDate);
    return daysLeft > 0 ? sum + Math.max(0, b.quantity) : sum;
  }, 0);
}

/**
 * Transparent Weighted Moving Average (WMA) Forecasting Model:
 * - Last 7 days: 45% weight (captures immediate clinical demand shifts)
 * - Days 8-30: 35% weight (captures medium-term consumption baseline)
 * - Days 31-90: 20% weight (captures long-term seasonal stability)
 */
export function computeWeightedDailyConsumption(
  history90d: DailyConsumption[],
  fallbackAvg: number
): { weighted: number; baseline: number; confidence: number } {
  if (!history90d || history90d.length === 0) {
    return {
      weighted: Math.max(0.1, fallbackAvg),
      baseline: Math.max(0.1, fallbackAvg),
      confidence: 65,
    };
  }

  const len = history90d.length;
  const last7 = history90d.slice(Math.max(0, len - 7));
  const mid23 = history90d.slice(Math.max(0, len - 30), Math.max(0, len - 7));
  const older60 = history90d.slice(0, Math.max(0, len - 30));

  const avg = (arr: DailyConsumption[]) =>
    arr.length > 0 ? arr.reduce((s, r) => s + r.units, 0) / arr.length : fallbackAvg;

  const avg7 = avg(last7);
  const avgMid = mid23.length > 0 ? avg(mid23) : avg7;
  const avgOld = older60.length > 0 ? avg(older60) : avgMid;
  const baseline = avg(history90d);

  const weighted = Math.max(0.1, Number((avg7 * 0.45 + avgMid * 0.35 + avgOld * 0.2).toFixed(2)));

  // Confidence based on variance stability in recent 30 days
  const recent30 = history90d.slice(Math.max(0, len - 30));
  const mean30 = avg(recent30);
  const variance =
    recent30.reduce((s, r) => s + Math.pow(r.units - mean30, 2), 0) /
    Math.max(1, recent30.length);
  const cv = mean30 > 0 ? Math.sqrt(variance) / mean30 : 0.5;
  const confidence = Math.round(Math.max(68, Math.min(96, 95 - cv * 35)));

  return {
    weighted,
    baseline: Math.max(0.1, Number(baseline.toFixed(2))),
    confidence,
  };
}

export function classifyShortageRisk(
  usableStock: number,
  minStockLevel: number,
  daysUntilStockout: number,
  leadTimeDays: number
): { riskLevel: RiskLevel; riskScore: number } {
  if (usableStock <= 0) {
    return { riskLevel: 'Critical', riskScore: 99 };
  }
  if (daysUntilStockout <= leadTimeDays || daysUntilStockout <= 4) {
    const urgencyBoost = Math.max(0, Math.min(20, (leadTimeDays + 2 - daysUntilStockout) * 4));
    return {
      riskLevel: 'Critical',
      riskScore: Math.min(98, Math.round(78 + urgencyBoost)),
    };
  }
  if (daysUntilStockout <= leadTimeDays + 4 || usableStock < minStockLevel * 0.75) {
    return {
      riskLevel: 'High',
      riskScore: Math.round(62 + Math.max(0, 14 - daysUntilStockout)),
    };
  }
  if (daysUntilStockout <= leadTimeDays + 10 || usableStock < minStockLevel) {
    return {
      riskLevel: 'Medium',
      riskScore: Math.round(40 + Math.max(0, 20 - daysUntilStockout)),
    };
  }
  if (daysUntilStockout <= 25) {
    return {
      riskLevel: 'Low',
      riskScore: Math.round(20 + Math.max(0, 25 - daysUntilStockout) * 0.8),
    };
  }
  return {
    riskLevel: 'Healthy',
    riskScore: Math.max(5, Math.round(18 - Math.min(13, daysUntilStockout / 10))),
  };
}

export function predictShortages(
  inventory: MedicineRecord[],
  facilities: Facility[]
): ShortagePrediction[] {
  const facilityMap = new Map(facilities.map((f) => [f.id, f]));
  const today = new Date();

  return inventory
    .map((record) => {
      const facility = facilityMap.get(record.facilityId);
      const facilityName = facility ? facility.name : record.facilityId;
      const currentStock = getTotalStock(record);
      const usableStock = getUsableStock(record, today);

      const { weighted, baseline, confidence } = computeWeightedDailyConsumption(
        record.history90d,
        record.dailyAvgConsumption
      );

      const daysUntilStockout =
        usableStock <= 0 ? 0 : Number((usableStock / weighted).toFixed(1));
      const predictedStockoutDate = addDaysFormatted(daysUntilStockout);
      const replenishmentArrivesBeforeStockout = daysUntilStockout > record.leadTimeDays;

      const { riskLevel, riskScore } = classifyShortageRisk(
        usableStock,
        record.minStockLevel,
        daysUntilStockout,
        record.leadTimeDays
      );

      const forecast7d = Math.round(weighted * 7);
      const forecast14d = Math.round(weighted * 14);
      const forecast30d = Math.round(weighted * 30);

      let reason = '';
      let recommendedAction = '';

      if (usableStock <= 0) {
        reason = `Zero usable stock remaining (${currentStock > 0 ? `${currentStock} expired units excluded` : 'depleted'}).`;
        recommendedAction = 'Initiate emergency inter-facility redistribution or expedited procurement immediately.';
      } else if (riskLevel === 'Critical') {
        reason = `Usable stock (${usableStock} ${record.unit}) will deplete in ~${daysUntilStockout} days at ${weighted}/day, faster than the ${record.leadTimeDays}-day supplier lead time.`;
        recommendedAction = 'Check Smart Redistribution for immediate surplus transfer; trigger emergency procurement if no donor exists.';
      } else if (riskLevel === 'High') {
        reason = `Stock (${usableStock} ${record.unit}) is below minimum threshold (${record.minStockLevel}) with only ${daysUntilStockout} days of coverage.`;
        recommendedAction = 'Propose inter-facility transfer or schedule priority replenishment order.';
      } else if (riskLevel === 'Medium') {
        reason = `Projected coverage (${daysUntilStockout} days) leaves a narrow buffer above the ${record.leadTimeDays}-day supplier lead time.`;
        recommendedAction = 'Monitor daily consumption trend and prepare standard replenishment order.';
      } else {
        reason = `Healthy coverage of ${daysUntilStockout} days (${usableStock} ${record.unit} vs ${record.minStockLevel} min threshold).`;
        recommendedAction = 'No immediate action required; maintain routine monitoring.';
      }

      return {
        medicineId: record.id,
        medicineName: record.name,
        genericName: record.genericName,
        category: record.category,
        facilityId: record.facilityId,
        facilityName,
        currentStock,
        usableStock,
        minStockLevel: record.minStockLevel,
        weightedDailyConsumption: weighted,
        baselineDailyConsumption: baseline,
        daysUntilStockout,
        predictedStockoutDate,
        leadTimeDays: record.leadTimeDays,
        replenishmentArrivesBeforeStockout,
        riskLevel,
        riskScore,
        forecast7d,
        forecast14d,
        forecast30d,
        reason,
        recommendedAction,
        confidence,
      };
    })
    .sort((a, b) => b.riskScore - a.riskScore);
}

export interface ForecastPoint {
  day: string;
  dayIndex: number;
  projectedStock: number;
  minThreshold: number;
  cumulativeDemand: number;
}

export function buildProjectionSeries(
  prediction: ShortagePrediction,
  horizonDays: 7 | 14 | 30
): ForecastPoint[] {
  const points: ForecastPoint[] = [];
  for (let d = 0; d <= horizonDays; d++) {
    const remaining = Math.max(
      0,
      Number((prediction.usableStock - prediction.weightedDailyConsumption * d).toFixed(1))
    );
    points.push({
      day: d === 0 ? 'Today' : `Day ${d}`,
      dayIndex: d,
      projectedStock: remaining,
      minThreshold: prediction.minStockLevel,
      cumulativeDemand: Number((prediction.weightedDailyConsumption * d).toFixed(1)),
    });
  }
  return points;
}
