import { describe, expect, it } from 'vitest';
import {
  createInitialFacilities,
  createInitialInventory,
} from '../../data/mockData';
import {
  computeWeightedDailyConsumption,
  getUsableStock,
  predictShortages,
} from '../forecastingEngine';
import { analyzeExpiry } from '../expiryEngine';
import { generateRedistributionProposals } from '../redistributionEngine';
import { generateProcurementProposals } from '../procurementEngine';
import { computeOverallHealthScore } from '../decisionEngine';

describe('MediSync AI Core Intelligence Engines', () => {
  const facilities = createInitialFacilities();
  const inventory = createInitialInventory();

  it('excludes expired batches when computing usable stock', () => {
    // INV-033 (Azithromycin at FAC-04) has 8 expired units (-4d) and 42 valid units
    const azith = inventory.find((m) => m.id === 'INV-033');
    expect(azith).toBeDefined();
    expect(getUsableStock(azith!)).toBe(42);
  });

  it('computes weighted moving average consumption deterministically', () => {
    const history = Array.from({ length: 90 }, (_, i) => ({
      date: `2026-01-${String((i % 28) + 1).padStart(2, '0')}`,
      units: i >= 83 ? 4 : 2, // recent 7-day spike to 4, older 2
    }));
    const { weighted, baseline } = computeWeightedDailyConsumption(history, 2);
    // 4*0.45 + 2*0.35 + 2*0.20 = 1.8 + 0.7 + 0.4 = 2.9
    expect(weighted).toBeCloseTo(2.9, 1);
    expect(baseline).toBeLessThan(weighted);
  });

  it('detects Scenario 1 critical shortage (Amoxicillin at FAC-01)', () => {
    const predictions = predictShortages(inventory, facilities);
    const amoxFac1 = predictions.find((p) => p.medicineId === 'INV-001');
    expect(amoxFac1).toBeDefined();
    expect(amoxFac1!.usableStock).toBe(5);
    expect(amoxFac1!.riskLevel).toBe('Critical');
    expect(amoxFac1!.replenishmentArrivesBeforeStockout).toBe(false);
  });

  it('identifies Scenario 3 expiry risk and blocks expired transfers', () => {
    const expiry = analyzeExpiry(inventory, facilities, 60);
    const expiredAzith = expiry.find(
      (e) => e.medicineId === 'INV-033' && e.status === 'Expired'
    );
    expect(expiredAzith).toBeDefined();
    expect(expiredAzith!.eligibleForRedistribution).toBe(false);

    const insulinExpiring = expiry.find(
      (e) => e.medicineId === 'INV-007' && e.daysRemaining <= 20
    );
    expect(insulinExpiring).toBeDefined();
    expect(insulinExpiring!.likelyToExpireUnused).toBe(true);
    expect(insulinExpiring!.eligibleForRedistribution).toBe(true);
  });

  it('generates Scenario 2 & 4 smart redistributions without breaching donor minStockLevel', () => {
    const predictions = predictShortages(inventory, facilities);
    const proposals = generateRedistributionProposals(
      inventory,
      facilities,
      predictions,
      []
    );
    expect(proposals.length).toBeGreaterThan(0);

    // Amoxicillin transfer from FAC-02 to FAC-01
    const amoxTransfer = proposals.find(
      (p) => p.sourceFacilityId === 'FAC-02' && p.destinationFacilityId === 'FAC-01' && p.medicineName === 'Amoxicillin 500mg'
    );
    expect(amoxTransfer).toBeDefined();
    expect(amoxTransfer!.suggestedQuantity).toBeGreaterThan(0);
    expect(
      amoxTransfer!.sourceAvailableStock - amoxTransfer!.suggestedQuantity
    ).toBeGreaterThanOrEqual(amoxTransfer!.sourceMinStock);

    // Scenario 4: Epinephrine from FAC-02 to both FAC-01 and FAC-05
    const epiTransfers = proposals.filter((p) => p.medicineName === 'Epinephrine 1mg/mL');
    expect(epiTransfers.length).toBe(2);
  });

  it('recommends Scenario 5 procurement when no internal surplus exists', () => {
    const predictions = predictShortages(inventory, facilities);
    const redistributions = generateRedistributionProposals(
      inventory,
      facilities,
      predictions,
      []
    );
    const procurements = generateProcurementProposals(
      inventory,
      facilities,
      predictions,
      redistributions,
      []
    );
    const remdesivirPO = procurements.find(
      (p) => p.medicineId === 'INV-010' && p.facilityId === 'FAC-05'
    );
    expect(remdesivirPO).toBeDefined();
    expect(remdesivirPO!.incomingTransferUnits).toBe(0);
    expect(remdesivirPO!.recommendedQuantity).toBeGreaterThan(0);
  });

  it('computes a bounded network health score between 0 and 100', () => {
    const predictions = predictShortages(inventory, facilities);
    const expiry = analyzeExpiry(inventory, facilities);
    const score = computeOverallHealthScore(predictions, expiry);
    expect(score).toBeGreaterThanOrEqual(0);
    expect(score).toBeLessThanOrEqual(100);
  });
});
