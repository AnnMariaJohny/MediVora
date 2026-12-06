import { Router } from 'express';
import { z } from 'zod';
import { dataStore } from '../store/dataStore';
import {
  requireAuth,
  requireRole,
  resolveScopedFacilityId,
} from '../middleware/auth';
import { AuthenticatedRequest } from '../types/api';
import { getUsableStock } from '../../src/engines/forecastingEngine';

const router = Router();

router.get('/shortages', requireAuth, (req: AuthenticatedRequest, res) => {
  const scope = resolveScopedFacilityId(req.user!, req.query.facilityId as string | undefined);
  if (!scope.allowed) {
    res.status(403).json({ error: 'Facility scope required' });
    return;
  }
  const items = dataStore.predictions.filter(
    (p) => !scope.facilityId || p.facilityId === scope.facilityId
  );
  res.json({ items, total: items.length, computedAt: dataStore.lastSnapshotAt });
});

router.get('/expiry', requireAuth, (req: AuthenticatedRequest, res) => {
  const scope = resolveScopedFacilityId(req.user!, req.query.facilityId as string | undefined);
  if (!scope.allowed) {
    res.status(403).json({ error: 'Facility scope required' });
    return;
  }
  const items = dataStore.expiryItems.filter(
    (e) => !scope.facilityId || e.facilityId === scope.facilityId
  );
  res.json({ items, total: items.length, computedAt: dataStore.lastSnapshotAt });
});

router.get('/procurement', requireAuth, (req: AuthenticatedRequest, res) => {
  const scope = resolveScopedFacilityId(req.user!, req.query.facilityId as string | undefined);
  if (!scope.allowed) {
    res.status(403).json({ error: 'Facility scope required' });
    return;
  }
  const items = dataStore.procurements.filter(
    (p) => !scope.facilityId || p.facilityId === scope.facilityId
  );
  res.json({ items, total: items.length });
});

router.post(
  '/procurement/:id/approve',
  requireAuth,
  requireRole('NETWORK_ADMIN', 'HOSPITAL_ADMIN', 'FACILITY_MANAGER'),
  (req: AuthenticatedRequest, res) => {
    const id = String(req.params.id);
    const prop = dataStore.procurements.find((p) => p.id === id);
    if (!prop) {
      res.status(404).json({ error: 'Procurement proposal not found' });
      return;
    }
    const user = req.user!;
    if (user.role !== 'NETWORK_ADMIN' && prop.facilityId !== user.facilityId) {
      res.status(403).json({ error: 'Forbidden: cannot approve another facility PO' });
      return;
    }

    const qty = Math.max(1, Number(req.body?.quantity ?? prop.recommendedQuantity));
    prop.approvedQuantity = qty;
    prop.estimatedTotalCost = Number((qty * prop.estimatedUnitCost).toFixed(2));
    prop.status = 'approved';
    prop.approvedBy = `${user.fullName} (${user.role})`;
    prop.updatedAt = new Date().toISOString();

    dataStore.appendAudit(
      user,
      'Procurement',
      'Procurement Approved',
      `Approved ${qty} ${prop.unit} of ${prop.medicineName} for ${prop.facilityName}.`
    );
    res.json({ procurement: prop });
  }
);

router.post(
  '/procurement/:id/order',
  requireAuth,
  requireRole('NETWORK_ADMIN', 'HOSPITAL_ADMIN', 'INVENTORY_MANAGER'),
  (req: AuthenticatedRequest, res) => {
    const id = String(req.params.id);
    const prop = dataStore.procurements.find((p) => p.id === id);
    if (!prop) {
      res.status(404).json({ error: 'Procurement proposal not found' });
      return;
    }
    if (req.user!.role !== 'NETWORK_ADMIN' && prop.facilityId !== req.user!.facilityId) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }
    prop.status = 'ordered';
    prop.updatedAt = new Date().toISOString();
    dataStore.appendAudit(
      req.user!,
      'Procurement',
      'Purchase Order Placed',
      `Placed PO for ${prop.approvedQuantity} ${prop.unit} of ${prop.medicineName}.`
    );
    res.json({ procurement: prop });
  }
);

router.post(
  '/procurement/:id/receive',
  requireAuth,
  requireRole('NETWORK_ADMIN', 'HOSPITAL_ADMIN', 'INVENTORY_MANAGER'),
  (req: AuthenticatedRequest, res) => {
    const id = String(req.params.id);
    const prop = dataStore.procurements.find((p) => p.id === id);
    if (!prop) {
      res.status(404).json({ error: 'Procurement proposal not found' });
      return;
    }
    if (req.user!.role !== 'NETWORK_ADMIN' && prop.facilityId !== req.user!.facilityId) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }
    const med = dataStore.inventory.find((m) => m.id === prop.medicineId);
    if (med) {
      const today = new Date();
      const exp = new Date(today);
      exp.setDate(exp.getDate() + 365);
      const newBatch = {
        id: `${med.id}-PO-${Date.now()}`,
        batchNumber: `PO-${Math.floor(1000 + Math.random() * 9000)}`,
        quantity: prop.approvedQuantity,
        expiryDate: exp.toISOString().split('T')[0],
        receivedDate: today.toISOString().split('T')[0],
        unitCost: prop.estimatedUnitCost,
      };
      med.batches.push(newBatch);
      dataStore.recordMovement({
        facilityId: med.facilityId,
        medicineId: med.id,
        batchId: newBatch.id,
        movementType: 'RECEIPT',
        quantityDelta: prop.approvedQuantity,
        balanceAfter: prop.approvedQuantity,
        referenceId: prop.id,
        actorUserId: req.user!.id,
        notes: 'Procurement order received',
      });
    }
    prop.status = 'received';
    prop.updatedAt = new Date().toISOString();
    dataStore.recomputeIntelligenceSnapshots();
    res.json({ procurement: prop });
  }
);

router.post(
  '/procurement/:id/dismiss',
  requireAuth,
  requireRole('NETWORK_ADMIN', 'HOSPITAL_ADMIN', 'FACILITY_MANAGER'),
  (req: AuthenticatedRequest, res) => {
    const id = String(req.params.id);
    const prop = dataStore.procurements.find((p) => p.id === id);
    if (!prop) {
      res.status(404).json({ error: 'Procurement proposal not found' });
      return;
    }
    if (req.user!.role !== 'NETWORK_ADMIN' && prop.facilityId !== req.user!.facilityId) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }
    prop.status = 'dismissed';
    prop.updatedAt = new Date().toISOString();
    res.json({ procurement: prop });
  }
);

router.get('/decisions', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.user!;
  if (user.role === 'NETWORK_ADMIN') {
    res.json({ items: dataStore.insights });
    return;
  }
  const facName = dataStore.facilities.find((f) => f.id === user.facilityId)?.name;
  const items = dataStore.insights.filter(
    (ins) => !facName || ins.affectedFacilities.includes(facName)
  );
  res.json({ items });
});

router.get('/alerts', requireAuth, (req: AuthenticatedRequest, res) => {
  const scope = resolveScopedFacilityId(req.user!, req.query.facilityId as string | undefined);
  const items = dataStore.alerts.filter(
    (a) => !scope.facilityId || !a.facilityId || a.facilityId === scope.facilityId
  );
  res.json({ items });
});

router.get('/dashboard/overview', requireAuth, (req: AuthenticatedRequest, res) => {
  const scope = resolveScopedFacilityId(req.user!, req.query.facilityId as string | undefined);
  const scopedFacilities = scope.facilityId
    ? dataStore.facilities.filter((f) => f.id === scope.facilityId)
    : dataStore.facilities;
  const scopedInventory = scope.facilityId
    ? dataStore.inventory.filter((m) => m.facilityId === scope.facilityId)
    : dataStore.inventory;
  const scopedPredictions = scope.facilityId
    ? dataStore.predictions.filter((p) => p.facilityId === scope.facilityId)
    : dataStore.predictions;
  const scopedExpiry = scope.facilityId
    ? dataStore.expiryItems.filter((e) => e.facilityId === scope.facilityId)
    : dataStore.expiryItems;

  res.json({
    totalFacilities: scopedFacilities.length,
    totalMonitoredMedicines: scopedInventory.length,
    totalUsableUnits: scopedInventory.reduce((s, m) => s + getUsableStock(m), 0),
    criticalShortages: scopedPredictions.filter((p) => p.riskLevel === 'Critical').length,
    approachingExpiry: scopedExpiry.filter(
      (e) =>
        e.status === 'Expired' ||
        e.status === 'Expiring <= 7d' ||
        e.status === 'Expiring <= 30d'
    ).length,
    pendingRedistributions: dataStore.redistributions.filter(
      (r) =>
        r.status === 'proposed' &&
        (!scope.facilityId ||
          r.sourceFacilityId === scope.facilityId ||
          r.destinationFacilityId === scope.facilityId)
    ).length,
    procurementPlans: dataStore.procurements.filter(
      (p) =>
        p.status === 'recommended' &&
        (!scope.facilityId || p.facilityId === scope.facilityId)
    ).length,
    healthScore: dataStore.healthScore,
    lastSnapshotAt: dataStore.lastSnapshotAt,
  });
});

router.get('/dashboard/network-health', requireAuth, (_req, res) => {
  const byRegion = new Map<
    string,
    { region: string; facilities: number; criticalShortages: number; usableUnits: number }
  >();
  for (const f of dataStore.facilities) {
    const entry = byRegion.get(f.region) ?? {
      region: f.region,
      facilities: 0,
      criticalShortages: 0,
      usableUnits: 0,
    };
    entry.facilities += 1;
    byRegion.set(f.region, entry);
  }
  for (const m of dataStore.inventory) {
    const fac = dataStore.facilities.find((f) => f.id === m.facilityId);
    if (!fac) continue;
    const entry = byRegion.get(fac.region);
    if (entry) entry.usableUnits += getUsableStock(m);
  }
  for (const p of dataStore.predictions) {
    if (p.riskLevel !== 'Critical') continue;
    const fac = dataStore.facilities.find((f) => f.id === p.facilityId);
    if (!fac) continue;
    const entry = byRegion.get(fac.region);
    if (entry) entry.criticalShortages += 1;
  }

  res.json({
    healthScore: dataStore.healthScore,
    totalFacilities: dataStore.facilities.length,
    regions: Array.from(byRegion.values()),
    computedAt: dataStore.lastSnapshotAt,
  });
});

router.get('/reports/inventory', requireAuth, (req: AuthenticatedRequest, res) => {
  const scope = resolveScopedFacilityId(req.user!, req.query.facilityId as string | undefined);
  const rows = dataStore.facilities
    .filter((f) => !scope.facilityId || f.id === scope.facilityId)
    .map((f) => {
      const meds = dataStore.inventory.filter((m) => m.facilityId === f.id);
      return {
        facilityId: f.id,
        facilityName: f.name,
        location: f.location,
        region: f.region,
        monitoredSKUs: meds.length,
        usableUnits: meds.reduce((s, m) => s + getUsableStock(m), 0),
        criticalShortages: dataStore.predictions.filter(
          (p) => p.facilityId === f.id && p.riskLevel === 'Critical'
        ).length,
      };
    });
  res.json({ rows });
});

router.get('/reports/shortages', requireAuth, (req: AuthenticatedRequest, res) => {
  const scope = resolveScopedFacilityId(req.user!, req.query.facilityId as string | undefined);
  const rows = dataStore.predictions.filter(
    (p) => !scope.facilityId || p.facilityId === scope.facilityId
  );
  res.json({ rows });
});

router.get('/reports/expiry', requireAuth, (req: AuthenticatedRequest, res) => {
  const scope = resolveScopedFacilityId(req.user!, req.query.facilityId as string | undefined);
  const rows = dataStore.expiryItems.filter(
    (e) => !scope.facilityId || e.facilityId === scope.facilityId
  );
  res.json({ rows });
});

router.get('/audit-logs', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.user!;
  const items =
    user.role === 'NETWORK_ADMIN'
      ? dataStore.auditLogs
      : dataStore.auditLogs.slice(0, 100);
  res.json({ items });
});

const scaleSchema = z.object({
  targetFacilities: z.coerce.number().int().refine((n) => [6, 100, 300, 600].includes(n), {
    message: 'targetFacilities must be 6, 100, 300, or 600',
  }),
});

router.post(
  '/admin/scale-simulate',
  requireAuth,
  requireRole('NETWORK_ADMIN'),
  async (req: AuthenticatedRequest, res) => {
    const parsed = scaleSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'targetFacilities must be 6, 100, 300, or 600' });
      return;
    }
    const start = Date.now();
    await dataStore.resetWithScale(parsed.data.targetFacilities);
    const elapsedMs = Date.now() - start;

    dataStore.appendAudit(
      req.user!,
      'System',
      'Network Scale Simulation Executed',
      `Generated ${dataStore.facilities.length} facilities and ${dataStore.inventory.length} SKUs in ${elapsedMs}ms.`
    );

    res.json({
      facilities: dataStore.facilities.length,
      inventoryRecords: dataStore.inventory.length,
      predictionsComputed: dataStore.predictions.length,
      elapsedMs,
      healthScore: dataStore.healthScore,
    });
  }
);

export default router;
