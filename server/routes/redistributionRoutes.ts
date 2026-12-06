import { Router } from 'express';
import { z } from 'zod';
import { dataStore } from '../store/dataStore';
import { requireAuth, requireRole } from '../middleware/auth';
import { AuthenticatedRequest } from '../types/api';

const router = Router();

const approveSchema = z.object({
  quantity: z.coerce.number().int().min(1).optional(),
  idempotencyKey: z.string().min(4).max(128).optional(),
});

router.get('/', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.user!;
  const items =
    user.role === 'NETWORK_ADMIN'
      ? dataStore.redistributions
      : dataStore.redistributions.filter(
          (r) =>
            r.sourceFacilityId === user.facilityId ||
            r.destinationFacilityId === user.facilityId
        );
  res.json({ items, total: items.length });
});

/**
 * STEP 9 & 10: Authorised Human Approval + Atomic Stock Reservation
 * Uses batch-level mutex locking + idempotency key to prevent concurrent over-reservation
 * and duplicate transfers.
 */
router.post(
  '/:id/approve',
  requireAuth,
  requireRole('NETWORK_ADMIN', 'HOSPITAL_ADMIN', 'FACILITY_MANAGER'),
  async (req: AuthenticatedRequest, res) => {
    const id = String(req.params.id);
    const parsed = approveSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid approval payload' });
      return;
    }

    const idempotencyKey =
      (req.headers['idempotency-key'] as string | undefined) ??
      parsed.data.idempotencyKey;

    if (idempotencyKey && dataStore.idempotencyCache.has(idempotencyKey)) {
      const cached = dataStore.idempotencyCache.get(idempotencyKey)!;
      res.status(cached.status).json(cached.body);
      return;
    }

    const proposal = dataStore.redistributions.find((r) => r.id === id);
    if (!proposal) {
      res.status(404).json({ error: 'Redistribution proposal not found' });
      return;
    }

    const user = req.user!;
    if (
      user.role !== 'NETWORK_ADMIN' &&
      proposal.sourceFacilityId !== user.facilityId &&
      proposal.destinationFacilityId !== user.facilityId
    ) {
      res.status(403).json({ error: 'Forbidden: proposal does not involve your facility' });
      return;
    }

    const result = await dataStore.withLock(`batch:${proposal.batchId}`, () => {
      if (proposal.status !== 'proposed') {
        return {
          status: 409 as const,
          body: { error: `Transfer is already in state '${proposal.status}'` },
        };
      }

      const found = dataStore.findBatch(proposal.batchId);
      if (!found) {
        return { status: 404 as const, body: { error: 'Source batch no longer exists' } };
      }

      const today = new Date();
      if (new Date(found.batch.expiryDate) <= today) {
        return {
          status: 409 as const,
          body: { error: 'Safety guard: cannot reserve expired batch' },
        };
      }

      const requestedQty = parsed.data.quantity ?? proposal.suggestedQuantity;
      const alreadyReserved = dataStore.getBatchReserved(proposal.batchId);
      const totalUsableAtSource = found.record.batches.reduce(
        (s, b) => (new Date(b.expiryDate) > today ? s + b.quantity : s),
        0
      );
      const maxAboveFloor = Math.max(
        0,
        totalUsableAtSource - found.record.minStockLevel - alreadyReserved
      );
      const batchFree = Math.max(0, found.batch.quantity - alreadyReserved);
      const safeAvailable = Math.min(maxAboveFloor, batchFree);

      if (requestedQty > safeAvailable) {
        return {
          status: 409 as const,
          body: {
            error: `Insufficient unreserved donor stock above minimum threshold (requested ${requestedQty}, safe available ${safeAvailable})`,
          },
        };
      }

      // Atomic stock reservation
      dataStore.reservedByBatch.set(proposal.batchId, alreadyReserved + requestedQty);
      proposal.approvedQuantity = requestedQty;
      proposal.status = 'approved';
      proposal.approvedBy = `${user.fullName} (${user.role})`;
      proposal.updatedAt = new Date().toISOString();

      dataStore.recordMovement({
        facilityId: proposal.sourceFacilityId,
        medicineId: proposal.sourceMedicineId,
        batchId: proposal.batchId,
        movementType: 'RESERVE',
        quantityDelta: -requestedQty,
        balanceAfter: found.batch.quantity - (alreadyReserved + requestedQty),
        referenceId: proposal.id,
        actorUserId: user.id,
        notes: `Reserved for transfer to ${proposal.destinationFacilityName}`,
      });

      dataStore.appendAudit(
        user,
        'Redistribution',
        'Transfer Approved & Stock Reserved',
        `Reserved ${requestedQty} ${proposal.unit} of ${proposal.medicineName} (${proposal.sourceFacilityName} → ${proposal.destinationFacilityName}).`
      );

      return { status: 200 as const, body: { redistribution: proposal } };
    });

    if (idempotencyKey) {
      dataStore.idempotencyCache.set(idempotencyKey, result);
    }
    res.status(result.status).json(result.body);
  }
);

router.post(
  '/:id/reject',
  requireAuth,
  requireRole('NETWORK_ADMIN', 'HOSPITAL_ADMIN', 'FACILITY_MANAGER'),
  async (req: AuthenticatedRequest, res) => {
    const id = String(req.params.id);
    const proposal = dataStore.redistributions.find((r) => r.id === id);
    if (!proposal) {
      res.status(404).json({ error: 'Redistribution proposal not found' });
      return;
    }
    const user = req.user!;
    if (
      user.role !== 'NETWORK_ADMIN' &&
      proposal.sourceFacilityId !== user.facilityId &&
      proposal.destinationFacilityId !== user.facilityId
    ) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }

    await dataStore.withLock(`batch:${proposal.batchId}`, () => {
      if (proposal.status === 'approved') {
        const curRes = dataStore.getBatchReserved(proposal.batchId);
        dataStore.reservedByBatch.set(
          proposal.batchId,
          Math.max(0, curRes - proposal.approvedQuantity)
        );
      }
      proposal.status = 'rejected';
      proposal.rejectionReason = String(
        req.body?.reason ?? 'Declined by authorised reviewer'
      );
      proposal.updatedAt = new Date().toISOString();
    });

    dataStore.appendAudit(
      user,
      'Redistribution',
      'Transfer Rejected',
      `Rejected transfer ${proposal.id} (${proposal.medicineName}).`
    );
    res.json({ redistribution: proposal });
  }
);

router.post(
  '/:id/dispatch',
  requireAuth,
  requireRole('NETWORK_ADMIN', 'HOSPITAL_ADMIN', 'INVENTORY_MANAGER', 'FACILITY_MANAGER'),
  async (req: AuthenticatedRequest, res) => {
    const id = String(req.params.id);
    const proposal = dataStore.redistributions.find((r) => r.id === id);
    if (!proposal) {
      res.status(404).json({ error: 'Redistribution proposal not found' });
      return;
    }
    const user = req.user!;
    if (user.role !== 'NETWORK_ADMIN' && proposal.sourceFacilityId !== user.facilityId) {
      res.status(403).json({ error: 'Forbidden: only source facility can dispatch' });
      return;
    }

    const result = await dataStore.withLock(`batch:${proposal.batchId}`, () => {
      if (proposal.status !== 'approved') {
        return {
          status: 409 as const,
          body: { error: `Cannot dispatch transfer in state '${proposal.status}'` },
        };
      }
      const found = dataStore.findBatch(proposal.batchId);
      if (!found || found.batch.quantity < proposal.approvedQuantity) {
        return { status: 409 as const, body: { error: 'Donor batch stock insufficient' } };
      }

      found.batch.quantity -= proposal.approvedQuantity;
      const curRes = dataStore.getBatchReserved(proposal.batchId);
      dataStore.reservedByBatch.set(
        proposal.batchId,
        Math.max(0, curRes - proposal.approvedQuantity)
      );
      proposal.status = 'in_transit';
      proposal.updatedAt = new Date().toISOString();

      dataStore.recordMovement({
        facilityId: proposal.sourceFacilityId,
        medicineId: proposal.sourceMedicineId,
        batchId: proposal.batchId,
        movementType: 'TRANSFER_OUT',
        quantityDelta: -proposal.approvedQuantity,
        balanceAfter: found.batch.quantity,
        referenceId: proposal.id,
        actorUserId: user.id,
        notes: `Dispatched to ${proposal.destinationFacilityName}`,
      });

      dataStore.appendAudit(
        user,
        'Redistribution',
        'Transfer Dispatched',
        `Dispatched ${proposal.approvedQuantity} ${proposal.unit} of ${proposal.medicineName}.`
      );
      return { status: 200 as const, body: { redistribution: proposal } };
    });

    res.status(result.status).json(result.body);
  }
);

router.post(
  '/:id/receive',
  requireAuth,
  requireRole('NETWORK_ADMIN', 'HOSPITAL_ADMIN', 'INVENTORY_MANAGER', 'FACILITY_MANAGER'),
  async (req: AuthenticatedRequest, res) => {
    const id = String(req.params.id);
    const proposal = dataStore.redistributions.find((r) => r.id === id);
    if (!proposal) {
      res.status(404).json({ error: 'Redistribution proposal not found' });
      return;
    }
    const user = req.user!;
    if (
      user.role !== 'NETWORK_ADMIN' &&
      proposal.destinationFacilityId !== user.facilityId
    ) {
      res.status(403).json({ error: 'Forbidden: only destination facility can confirm receipt' });
      return;
    }

    const result = await dataStore.withLock(`batch:${proposal.batchId}`, () => {
      // Support both approved -> receive (1-step confirm) and in_transit -> receive
      if (proposal.status !== 'in_transit' && proposal.status !== 'approved') {
        return {
          status: 409 as const,
          body: { error: `Cannot receive transfer in state '${proposal.status}'` },
        };
      }

      if (proposal.status === 'approved') {
        const found = dataStore.findBatch(proposal.batchId);
        if (!found || found.batch.quantity < proposal.approvedQuantity) {
          return { status: 409 as const, body: { error: 'Donor batch stock insufficient' } };
        }
        found.batch.quantity -= proposal.approvedQuantity;
        const curRes = dataStore.getBatchReserved(proposal.batchId);
        dataStore.reservedByBatch.set(
          proposal.batchId,
          Math.max(0, curRes - proposal.approvedQuantity)
        );
      }

      const destMed = dataStore.inventory.find(
        (m) => m.id === proposal.destinationMedicineId
      );
      if (destMed) {
        const todayISO = new Date().toISOString().split('T')[0];
        const newBatch = {
          id: `${destMed.id}-TRF-${Date.now()}`,
          batchNumber: `${proposal.batchNumber}-TRF`,
          quantity: proposal.approvedQuantity,
          expiryDate: proposal.expiryDate,
          receivedDate: todayISO,
          unitCost: destMed.batches[0]?.unitCost ?? 20,
        };
        destMed.batches.push(newBatch);
        destMed.lastUpdated = todayISO;

        dataStore.recordMovement({
          facilityId: destMed.facilityId,
          medicineId: destMed.id,
          batchId: newBatch.id,
          movementType: 'TRANSFER_IN',
          quantityDelta: proposal.approvedQuantity,
          balanceAfter: proposal.approvedQuantity,
          referenceId: proposal.id,
          actorUserId: user.id,
          notes: `Received from ${proposal.sourceFacilityName}`,
        });
      }

      proposal.status = 'completed';
      proposal.updatedAt = new Date().toISOString();
      dataStore.appendAudit(
        user,
        'Redistribution',
        'Transfer Received & Inventory Updated',
        `Completed delivery of ${proposal.approvedQuantity} ${proposal.unit} of ${proposal.medicineName} to ${proposal.destinationFacilityName}.`
      );
      dataStore.recomputeIntelligenceSnapshots();

      return { status: 200 as const, body: { redistribution: proposal } };
    });

    res.status(result.status).json(result.body);
  }
);

export default router;
