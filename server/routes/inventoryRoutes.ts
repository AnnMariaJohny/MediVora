import { Router } from 'express';
import { z } from 'zod';
import { dataStore } from '../store/dataStore';
import {
  requireAuth,
  requireRole,
  resolveScopedFacilityId,
} from '../middleware/auth';
import { AuthenticatedRequest } from '../types/api';

const router = Router();

const addBatchSchema = z.object({
  medicineId: z.string().min(1),
  batchNumber: z.string().min(2).max(64),
  quantity: z.coerce.number().int().min(1).max(100000),
  expiryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  unitCost: z.coerce.number().min(0).max(50000).default(20),
});

const updateBatchSchema = z.object({
  quantity: z.coerce.number().int().min(0).max(100000),
});

const adjustmentSchema = z.object({
  batchId: z.string().min(1),
  quantityDelta: z.coerce.number().int().min(-50000).max(50000),
  reason: z.string().min(2).max(200),
});

const consumptionSchema = z.object({
  medicineId: z.string().min(1),
  units: z.coerce.number().int().min(1).max(10000),
});

router.get('/', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.user!;
  const requestedFac = req.query.facilityId as string | undefined;

  // Strict facility isolation: non-NETWORK_ADMIN cannot query another facility
  if (
    user.role !== 'NETWORK_ADMIN' &&
    requestedFac &&
    requestedFac !== 'ALL' &&
    requestedFac !== user.facilityId
  ) {
    res.status(403).json({ error: 'Forbidden: cross-hospital inventory access denied' });
    return;
  }

  const scope = resolveScopedFacilityId(user, requestedFac);
  if (!scope.allowed) {
    res.status(403).json({ error: 'Facility scope required' });
    return;
  }

  const page = Math.max(1, Number(req.query.page ?? 1));
  const pageSize = Math.min(200, Math.max(1, Number(req.query.pageSize ?? 50)));
  const search = String(req.query.search ?? '').toLowerCase();
  const category = String(req.query.category ?? 'ALL');

  let list = dataStore.inventory;
  if (scope.facilityId) {
    list = list.filter((m) => m.facilityId === scope.facilityId);
  }
  if (category !== 'ALL') {
    list = list.filter((m) => m.category === category);
  }
  if (search) {
    list = list.filter(
      (m) =>
        m.name.toLowerCase().includes(search) ||
        m.genericName.toLowerCase().includes(search) ||
        m.medicineCode.toLowerCase().includes(search)
    );
  }

  const total = list.length;
  const start = (page - 1) * pageSize;
  const items = list.slice(start, start + pageSize);

  res.json({
    items,
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  });
});

router.post(
  '/batches',
  requireAuth,
  requireRole('NETWORK_ADMIN', 'HOSPITAL_ADMIN', 'INVENTORY_MANAGER'),
  async (req: AuthenticatedRequest, res) => {
    const parsed = addBatchSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid batch payload', details: parsed.error.flatten() });
      return;
    }

    const user = req.user!;
    const med = dataStore.inventory.find((m) => m.id === parsed.data.medicineId);
    if (!med) {
      res.status(404).json({ error: 'Medicine inventory record not found' });
      return;
    }
    if (user.role !== 'NETWORK_ADMIN' && med.facilityId !== user.facilityId) {
      res.status(403).json({ error: 'Forbidden: cannot add batch to another facility' });
      return;
    }

    const result = await dataStore.withLock(`med:${med.id}`, () => {
      const duplicate = med.batches.some(
        (b) => b.batchNumber.toLowerCase() === parsed.data.batchNumber.toLowerCase()
      );
      if (duplicate) {
        return { error: 'Duplicate batch number for this medicine and facility', status: 409 as const };
      }

      const newBatch = {
        id: `${med.id}-B${Date.now()}`,
        batchNumber: parsed.data.batchNumber,
        quantity: parsed.data.quantity,
        expiryDate: parsed.data.expiryDate,
        receivedDate: new Date().toISOString().split('T')[0],
        unitCost: parsed.data.unitCost,
      };
      med.batches.push(newBatch);
      med.lastUpdated = new Date().toISOString().split('T')[0];

      dataStore.recordMovement({
        facilityId: med.facilityId,
        medicineId: med.id,
        batchId: newBatch.id,
        movementType: 'RECEIPT',
        quantityDelta: newBatch.quantity,
        balanceAfter: newBatch.quantity,
        actorUserId: user.id,
        notes: `Received batch ${newBatch.batchNumber}`,
      });

      dataStore.appendAudit(
        user,
        'Inventory',
        'Batch Received',
        `Added batch ${newBatch.batchNumber} (+${newBatch.quantity}) to ${med.name} at ${med.facilityId}.`
      );
      dataStore.recomputeIntelligenceSnapshots();
      return { batch: newBatch, status: 201 as const };
    });

    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.status(201).json({ batch: result.batch });
  }
);

router.put(
  '/batches/:id',
  requireAuth,
  requireRole('NETWORK_ADMIN', 'HOSPITAL_ADMIN', 'INVENTORY_MANAGER'),
  async (req: AuthenticatedRequest, res) => {
    const parsed = updateBatchSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Quantity must be a non-negative integer' });
      return;
    }

    const batchId = String(req.params.id);
    const found = dataStore.findBatch(batchId);
    if (!found) {
      res.status(404).json({ error: 'Batch not found' });
      return;
    }

    const user = req.user!;
    if (user.role !== 'NETWORK_ADMIN' && found.record.facilityId !== user.facilityId) {
      res.status(403).json({ error: 'Forbidden: cannot modify another facility batch' });
      return;
    }

    const result = await dataStore.withLock(`batch:${batchId}`, () => {
      const reserved = dataStore.getBatchReserved(batchId);
      if (parsed.data.quantity < reserved) {
        return {
          error: `Cannot reduce quantity below active reserved units (${reserved})`,
          status: 409 as const,
        };
      }
      const delta = parsed.data.quantity - found.batch.quantity;
      found.batch.quantity = parsed.data.quantity;
      found.record.lastUpdated = new Date().toISOString().split('T')[0];

      dataStore.recordMovement({
        facilityId: found.record.facilityId,
        medicineId: found.record.id,
        batchId,
        movementType: 'ADJUSTMENT',
        quantityDelta: delta,
        balanceAfter: found.batch.quantity,
        actorUserId: user.id,
        notes: `Updated batch ${found.batch.batchNumber} quantity`,
      });
      dataStore.appendAudit(
        user,
        'Inventory',
        'Batch Quantity Updated',
        `Set ${found.batch.batchNumber} (${found.record.name}) to ${found.batch.quantity}.`
      );
      dataStore.recomputeIntelligenceSnapshots();
      return { batch: found.batch, status: 200 as const };
    });

    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ batch: result.batch });
  }
);

router.post(
  '/adjustments',
  requireAuth,
  requireRole('NETWORK_ADMIN', 'HOSPITAL_ADMIN', 'INVENTORY_MANAGER'),
  async (req: AuthenticatedRequest, res) => {
    const parsed = adjustmentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid adjustment payload' });
      return;
    }

    const found = dataStore.findBatch(parsed.data.batchId);
    if (!found) {
      res.status(404).json({ error: 'Batch not found' });
      return;
    }

    const user = req.user!;
    if (user.role !== 'NETWORK_ADMIN' && found.record.facilityId !== user.facilityId) {
      res.status(403).json({ error: 'Forbidden: cross-hospital adjustment denied' });
      return;
    }

    const result = await dataStore.withLock(`batch:${parsed.data.batchId}`, () => {
      const nextQty = found.batch.quantity + parsed.data.quantityDelta;
      const reserved = dataStore.getBatchReserved(parsed.data.batchId);
      if (nextQty < 0 || nextQty < reserved) {
        return {
          error: `Negative or over-reserved stock prevented (available after reserve: ${found.batch.quantity - reserved})`,
          status: 409 as const,
        };
      }
      found.batch.quantity = nextQty;
      dataStore.recordMovement({
        facilityId: found.record.facilityId,
        medicineId: found.record.id,
        batchId: found.batch.id,
        movementType: 'ADJUSTMENT',
        quantityDelta: parsed.data.quantityDelta,
        balanceAfter: nextQty,
        actorUserId: user.id,
        notes: parsed.data.reason,
      });
      dataStore.recomputeIntelligenceSnapshots();
      return { batch: found.batch, status: 200 as const };
    });

    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ batch: result.batch });
  }
);

router.post(
  '/consumption',
  requireAuth,
  requireRole('NETWORK_ADMIN', 'HOSPITAL_ADMIN', 'INVENTORY_MANAGER'),
  async (req: AuthenticatedRequest, res) => {
    const parsed = consumptionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid consumption payload' });
      return;
    }

    const med = dataStore.inventory.find((m) => m.id === parsed.data.medicineId);
    if (!med) {
      res.status(404).json({ error: 'Medicine record not found' });
      return;
    }

    const user = req.user!;
    if (user.role !== 'NETWORK_ADMIN' && med.facilityId !== user.facilityId) {
      res.status(403).json({ error: 'Forbidden: cannot log consumption for another facility' });
      return;
    }

    const today = new Date();
    const todayISO = today.toISOString().split('T')[0];

    const result = await dataStore.withLock(`med:${med.id}`, () => {
      const usableAvailable = med.batches.reduce((sum, b) => {
        if (new Date(b.expiryDate) <= today) return sum;
        const reserved = dataStore.getBatchReserved(b.id);
        return sum + Math.max(0, b.quantity - reserved);
      }, 0);

      if (usableAvailable < parsed.data.units) {
        return {
          error: `Insufficient unreserved usable stock (${usableAvailable} available)`,
          status: 409 as const,
        };
      }

      let rem = parsed.data.units;
      const sorted = [...med.batches].sort((a, b) =>
        a.expiryDate.localeCompare(b.expiryDate)
      );
      for (const b of sorted) {
        if (rem <= 0) break;
        if (new Date(b.expiryDate) <= today) continue;
        const free = Math.max(0, b.quantity - dataStore.getBatchReserved(b.id));
        const take = Math.min(free, rem);
        if (take > 0) {
          b.quantity -= take;
          rem -= take;
          dataStore.recordMovement({
            facilityId: med.facilityId,
            medicineId: med.id,
            batchId: b.id,
            movementType: 'CONSUMPTION',
            quantityDelta: -take,
            balanceAfter: b.quantity,
            actorUserId: user.id,
            notes: 'FEFO clinical consumption',
          });
        }
      }

      const last = med.history90d[med.history90d.length - 1];
      if (last && last.date === todayISO) {
        last.units = Number((last.units + parsed.data.units).toFixed(1));
      } else {
        med.history90d.push({ date: todayISO, units: parsed.data.units });
      }
      med.lastUpdated = todayISO;

      dataStore.appendAudit(
        user,
        'Inventory',
        'Consumption Recorded',
        `Logged ${parsed.data.units} ${med.unit} consumed for ${med.name} at ${med.facilityId}.`
      );
      dataStore.recomputeIntelligenceSnapshots();
      return { medicine: med, status: 200 as const };
    });

    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ medicine: result.medicine });
  }
);

router.get('/consumption/history', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.user!;
  const scope = resolveScopedFacilityId(user, req.query.facilityId as string | undefined);
  if (!scope.allowed) {
    res.status(403).json({ error: 'Facility scope required' });
    return;
  }
  const items = dataStore.inventory
    .filter((m) => !scope.facilityId || m.facilityId === scope.facilityId)
    .map((m) => ({
      medicineId: m.id,
      medicineName: m.name,
      facilityId: m.facilityId,
      history90d: m.history90d,
    }));
  res.json({ items });
});

export default router;
