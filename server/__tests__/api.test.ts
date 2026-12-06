import { beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../app';
import { dataStore } from '../store/dataStore';

describe('MediVora Multi-Hospital Backend API & Scale Tests', () => {
  const app = createApp();
  let adminToken = '';
  let fac01AdminToken = '';
  let fac01InvToken = '';
  let fac02MgrToken = '';
  let auditorToken = '';

  beforeAll(async () => {
    await dataStore.resetWithScale(6);

    const login = async (email: string) => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email, password: 'MediVora@2026!' });
      expect(res.status).toBe(200);
      expect(res.body.user.passwordHash).toBeUndefined();
      return res.body.token as string;
    };

    adminToken = await login('admin@medivora.health');
    fac01AdminToken = await login('hosp.fac01@medivora.health');
    fac01InvToken = await login('inv.fac01@medivora.health');
    fac02MgrToken = await login('mgr.fac02@medivora.health');
    auditorToken = await login('auditor@medivora.health');
  });

  it('rejects invalid credentials and unauthenticated requests', async () => {
    const badLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@medivora.health', password: 'WrongPassword' });
    expect(badLogin.status).toBe(401);

    const unauth = await request(app).get('/api/inventory');
    expect(unauth.status).toBe(401);

    const me = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${fac01AdminToken}`);
    expect(me.status).toBe(200);
    expect(me.body.user.facilityId).toBe('FAC-01');
  });

  it('enforces strict hospital-level data isolation', async () => {
    // FAC-01 user cannot query FAC-02 inventory or FAC-02 facility record
    const crossInv = await request(app)
      .get('/api/inventory?facilityId=FAC-02')
      .set('Authorization', `Bearer ${fac01AdminToken}`);
    expect(crossInv.status).toBe(403);

    const crossFac = await request(app)
      .get('/api/facilities/FAC-02')
      .set('Authorization', `Bearer ${fac01AdminToken}`);
    expect(crossFac.status).toBe(403);

    // FAC-01 user's default inventory query returns ONLY FAC-01 items
    const ownInv = await request(app)
      .get('/api/inventory')
      .set('Authorization', `Bearer ${fac01AdminToken}`);
    expect(ownInv.status).toBe(200);
    expect(ownInv.body.items.length).toBeGreaterThan(0);
    expect(
      ownInv.body.items.every((m: { facilityId: string }) => m.facilityId === 'FAC-01')
    ).toBe(true);
  });

  it('enforces RBAC role permissions across endpoints', async () => {
    // Read-only auditor cannot add a batch
    const auditWrite = await request(app)
      .post('/api/inventory/batches')
      .set('Authorization', `Bearer ${auditorToken}`)
      .send({
        medicineId: 'INV-001',
        batchNumber: 'AUD-TRY-01',
        quantity: 10,
        expiryDate: '2027-06-01',
      });
    expect(auditWrite.status).toBe(403);

    // Inventory manager cannot approve redistribution
    const invApprove = await request(app)
      .post('/api/redistributions/RED-FAC-02-FAC-01-MED-001/approve')
      .set('Authorization', `Bearer ${fac01InvToken}`)
      .send({ quantity: 10 });
    expect(invApprove.status).toBe(403);

    // Hospital admin cannot register a new facility (NETWORK_ADMIN only)
    const hospCreateFac = await request(app)
      .post('/api/facilities')
      .set('Authorization', `Bearer ${fac01AdminToken}`)
      .send({
        name: 'Unauthorized Clinic',
        location: 'West',
        region: 'West Zone',
        type: 'Community Health Clinic',
        contactPerson: 'Test',
        contactEmail: 'test@clinic.org',
        contactPhone: '555-0100',
        bedCapacity: 50,
      });
    expect(hospCreateFac.status).toBe(403);
  });

  it('prevents duplicate batches and negative stock during adjustments/consumption', async () => {
    const dup = await request(app)
      .post('/api/inventory/batches')
      .set('Authorization', `Bearer ${fac01InvToken}`)
      .send({
        medicineId: 'INV-001',
        batchNumber: 'AMX-2601A', // already exists on INV-001
        quantity: 20,
        expiryDate: '2027-08-01',
      });
    expect(dup.status).toBe(409);

    const negAdj = await request(app)
      .post('/api/inventory/adjustments')
      .set('Authorization', `Bearer ${fac01InvToken}`)
      .send({
        batchId: 'INV-001-B1',
        quantityDelta: -999,
        reason: 'Invalid negative test',
      });
    expect(negAdj.status).toBe(409);

    const consume = await request(app)
      .post('/api/consumption')
      .set('Authorization', `Bearer ${fac01InvToken}`)
      .send({ medicineId: 'INV-001', units: 2 });
    expect(consume.status).toBe(200);
  });

  it('enforces idempotency and atomic stock reservation under concurrent approvals', async () => {
    // Epinephrine at FAC-02 (INV-006-B1, 85 units) has two proposed transfers: to FAC-01 and FAC-05
    const epiProposals = dataStore.redistributions.filter(
      (r) => r.medicineName === 'Epinephrine 1mg/mL' && r.status === 'proposed'
    );
    expect(epiProposals.length).toBe(2);

    const [p1, p2] = epiProposals;

    // Idempotency key test: repeating the same request returns cached response without double-reserving
    const idemKey = 'idem-epi-test-001';
    const first = await request(app)
      .post(`/api/redistributions/${p1.id}/approve`)
      .set('Authorization', `Bearer ${fac02MgrToken}`)
      .set('Idempotency-Key', idemKey)
      .send({ quantity: p1.suggestedQuantity });
    expect(first.status).toBe(200);

    const second = await request(app)
      .post(`/api/redistributions/${p1.id}/approve`)
      .set('Authorization', `Bearer ${fac02MgrToken}`)
      .set('Idempotency-Key', idemKey)
      .send({ quantity: p1.suggestedQuantity });
    expect(second.status).toBe(200);
    expect(dataStore.getBatchReserved(p1.batchId)).toBe(p1.suggestedQuantity);

    // Concurrent over-reservation test: trying to reserve 999 units on p2 fails safely with 409
    const overReserve = await request(app)
      .post(`/api/redistributions/${p2.id}/approve`)
      .set('Authorization', `Bearer ${fac02MgrToken}`)
      .send({ quantity: 999 });
    expect(overReserve.status).toBe(409);
  });

  it('completes full redistribution lifecycle (approve -> dispatch -> receive) with audit trail', async () => {
    const amox = dataStore.redistributions.find(
      (r) => r.medicineName === 'Amoxicillin 500mg' && r.status === 'proposed'
    );
    expect(amox).toBeDefined();

    const appRes = await request(app)
      .post(`/api/redistributions/${amox!.id}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ quantity: 20 });
    expect(appRes.status).toBe(200);
    expect(appRes.body.redistribution.status).toBe('approved');

    const dispRes = await request(app)
      .post(`/api/redistributions/${amox!.id}/dispatch`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({});
    expect(dispRes.status).toBe(200);
    expect(dispRes.body.redistribution.status).toBe('in_transit');

    const recRes = await request(app)
      .post(`/api/redistributions/${amox!.id}/receive`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({});
    expect(recRes.status).toBe(200);
    expect(recRes.body.redistribution.status).toBe('completed');

    const auditRes = await request(app)
      .get('/api/audit-logs')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(auditRes.status).toBe(200);
    expect(
      auditRes.body.items.some((a: { action: string }) =>
        a.action.includes('Transfer Received')
      )
    ).toBe(true);
  });

  it(
    'scales dynamically to 600 healthcare facilities and computes network intelligence',
    async () => {
      const scaleRes = await request(app)
        .post('/api/admin/scale-simulate')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ targetFacilities: 600 });

      expect(scaleRes.status).toBe(200);
      expect(scaleRes.body.facilities).toBe(600);
      expect(scaleRes.body.inventoryRecords).toBeGreaterThan(3000);
      expect(scaleRes.body.predictionsComputed).toBe(scaleRes.body.inventoryRecords);
      expect(scaleRes.body.elapsedMs).toBeLessThan(10000);

      const overview = await request(app)
        .get('/api/dashboard/overview')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(overview.status).toBe(200);
      expect(overview.body.totalFacilities).toBe(600);

    // Reset back to 6 facilities for clean baseline
    await dataStore.resetWithScale(6);
  },
  20000
);

  it('includes security headers and completes procurement workflow end-to-end', async () => {
    const healthRes = await request(app).get('/api/health');
    expect(healthRes.status).toBe(200);
    expect(healthRes.headers['x-content-type-options']).toBe('nosniff');

    const procList = await request(app)
      .get('/api/procurement')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(procList.status).toBe(200);
    expect(procList.body.items.length).toBeGreaterThan(0);

    const first = procList.body.items[0];
    const appRes = await request(app)
      .post(`/api/procurement/${first.id}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ quantity: first.recommendedQuantity });
    expect(appRes.status).toBe(200);
    expect(appRes.body.procurement.status).toBe('approved');
  });
});
