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

const createFacilitySchema = z.object({
  name: z.string().min(2).max(150),
  location: z.string().min(2).max(120),
  region: z.string().min(2).max(80),
  type: z.enum([
    'Tertiary Referral Hospital',
    'District General Hospital',
    'Regional Medical Center',
    'Community Health Clinic',
    'Specialty Trauma Center',
  ]),
  contactPerson: z.string().min(2).max(120),
  contactEmail: z.string().email(),
  contactPhone: z.string().min(5).max(40),
  bedCapacity: z.coerce.number().int().min(1).max(10000),
});

router.get('/', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.user!;
  const scope = resolveScopedFacilityId(user, req.query.facilityId as string | undefined);
  if (!scope.allowed) {
    res.status(403).json({ error: 'Facility scope required' });
    return;
  }

  const page = Math.max(1, Number(req.query.page ?? 1));
  const pageSize = Math.min(100, Math.max(1, Number(req.query.pageSize ?? 50)));
  const search = String(req.query.search ?? '').toLowerCase();
  const region = String(req.query.region ?? 'ALL');

  let list = dataStore.facilities;
  if (scope.facilityId) {
    list = list.filter((f) => f.id === scope.facilityId);
  }
  if (region !== 'ALL') {
    list = list.filter((f) => f.region === region);
  }
  if (search) {
    list = list.filter(
      (f) =>
        f.name.toLowerCase().includes(search) ||
        f.id.toLowerCase().includes(search) ||
        f.location.toLowerCase().includes(search)
    );
  }

  const total = list.length;
  const start = (page - 1) * pageSize;
  const items = list.slice(start, start + pageSize).map((f) => {
    const meds = dataStore.inventory.filter((m) => m.facilityId === f.id);
    const totalStock = meds.reduce((s, m) => s + getUsableStock(m), 0);
    const criticalCount = dataStore.predictions.filter(
      (p) => p.facilityId === f.id && p.riskLevel === 'Critical'
    ).length;
    return {
      ...f,
      totalMedicines: meds.length,
      totalStock,
      criticalCount,
    };
  });

  res.json({
    items,
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  });
});

router.post(
  '/',
  requireAuth,
  requireRole('NETWORK_ADMIN'),
  (req: AuthenticatedRequest, res) => {
    const parsed = createFacilitySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid facility payload', details: parsed.error.flatten() });
      return;
    }

    const newId = `FAC-${String(dataStore.facilities.length + 1).padStart(3, '0')}`;
    const newFacility = {
      id: newId,
      ...parsed.data,
      distanceMatrixHours: { [newId]: 0 },
    };
    dataStore.facilities.push(newFacility);
    dataStore.appendAudit(
      req.user!,
      'Facility',
      'Facility Registered',
      `Registered ${newFacility.name} (${newFacility.id}) in ${newFacility.region}.`
    );
    res.status(201).json({ facility: newFacility });
  }
);

router.get('/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.user!;
  const targetId = String(req.params.id);
  if (user.role !== 'NETWORK_ADMIN' && user.facilityId !== targetId) {
    res.status(403).json({ error: 'Forbidden: cross-hospital access denied' });
    return;
  }

  const facility = dataStore.facilities.find((f) => f.id === targetId);
  if (!facility) {
    res.status(404).json({ error: 'Facility not found' });
    return;
  }
  res.json({ facility });
});

router.put(
  '/:id',
  requireAuth,
  requireRole('NETWORK_ADMIN', 'HOSPITAL_ADMIN'),
  (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    const targetId = String(req.params.id);
    if (user.role !== 'NETWORK_ADMIN' && user.facilityId !== targetId) {
      res.status(403).json({ error: 'Forbidden: cannot modify another hospital' });
      return;
    }

    const idx = dataStore.facilities.findIndex((f) => f.id === targetId);
    if (idx === -1) {
      res.status(404).json({ error: 'Facility not found' });
      return;
    }

    const parsed = createFacilitySchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid update payload' });
      return;
    }

    dataStore.facilities[idx] = {
      ...dataStore.facilities[idx],
      ...parsed.data,
    };
    dataStore.appendAudit(
      user,
      'Facility',
      'Facility Updated',
      `Updated ${dataStore.facilities[idx].name} (${targetId}).`
    );
    res.json({ facility: dataStore.facilities[idx] });
  }
);

export default router;
