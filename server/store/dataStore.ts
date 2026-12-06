import {
  AIDecisionInsight,
  AlertItem,
  AuditLogEntry,
  ExpiryAnalysisItem,
  Facility,
  MedicineBatch,
  MedicineRecord,
  ProcurementProposal,
  RedistributionProposal,
  ShortagePrediction,
} from '../../src/types';
import { createInitialAuditLogs } from '../../src/data/mockData';
import { predictShortages } from '../../src/engines/forecastingEngine';
import { analyzeExpiry } from '../../src/engines/expiryEngine';
import { generateRedistributionProposals } from '../../src/engines/redistributionEngine';
import { generateProcurementProposals } from '../../src/engines/procurementEngine';
import {
  computeOverallHealthScore,
  generateAIDecisionInsights,
  generateAlerts,
} from '../../src/engines/decisionEngine';
import { generateNetworkDataset } from '../data/networkGenerator';
import { hashPassword } from '../middleware/auth';
import { AuthUser, BackendRole, InventoryMovementRecord } from '../types/api';

export interface StoredUser extends AuthUser {
  passwordHash: string;
  isActive: boolean;
}

class MediVoraDataStore {
  facilities: Facility[] = [];
  inventory: MedicineRecord[] = [];
  users: StoredUser[] = [];
  movements: InventoryMovementRecord[] = [];
  auditLogs: AuditLogEntry[] = [];

  // Cached intelligence snapshots (updated by background/event-triggered jobs)
  predictions: ShortagePrediction[] = [];
  expiryItems: ExpiryAnalysisItem[] = [];
  redistributions: RedistributionProposal[] = [];
  procurements: ProcurementProposal[] = [];
  insights: AIDecisionInsight[] = [];
  alerts: AlertItem[] = [];
  healthScore = 100;
  lastSnapshotAt = new Date().toISOString();

  // Concurrency-safe batch reservations & idempotency registry
  reservedByBatch: Map<string, number> = new Map();
  idempotencyCache: Map<string, { status: number; body: unknown }> = new Map();
  private batchLocks: Map<string, Promise<void>> = new Map();
  private initialized = false;

  async init(targetFacilities = 6): Promise<void> {
    if (this.initialized) return;
    await this.resetWithScale(targetFacilities);
    this.initialized = true;
  }

  async resetWithScale(targetFacilities = 6): Promise<void> {
    const { facilities, inventory } = generateNetworkDataset(targetFacilities);
    this.facilities = facilities;
    this.inventory = inventory;
    this.movements = [];
    this.reservedByBatch.clear();
    this.idempotencyCache.clear();
    this.auditLogs = createInitialAuditLogs();
    this.redistributions = [];
    this.procurements = [];

    const demoPasswordHash = await hashPassword('MediVora@2026!');
    this.users = [
      {
        id: 'USR-NET-01',
        email: 'admin@medivora.health',
        fullName: 'Dr. Elena Rostova (Network Admin)',
        role: 'NETWORK_ADMIN',
        facilityId: null,
        passwordHash: demoPasswordHash,
        isActive: true,
      },
      {
        id: 'USR-HOSP-01',
        email: 'hosp.fac01@medivora.health',
        fullName: 'Dr. Elena Rostova',
        role: 'HOSPITAL_ADMIN',
        facilityId: 'FAC-01',
        passwordHash: demoPasswordHash,
        isActive: true,
      },
      {
        id: 'USR-INV-01',
        email: 'inv.fac01@medivora.health',
        fullName: 'Alex Rivera, PharmD',
        role: 'INVENTORY_MANAGER',
        facilityId: 'FAC-01',
        passwordHash: demoPasswordHash,
        isActive: true,
      },
      {
        id: 'USR-MGR-02',
        email: 'mgr.fac02@medivora.health',
        fullName: 'Marcus Vance, PharmD',
        role: 'FACILITY_MANAGER',
        facilityId: 'FAC-02',
        passwordHash: demoPasswordHash,
        isActive: true,
      },
      {
        id: 'USR-AUD-01',
        email: 'auditor@medivora.health',
        fullName: 'Compliance Auditor',
        role: 'READ_ONLY_AUDITOR',
        facilityId: 'FAC-01',
        passwordHash: demoPasswordHash,
        isActive: true,
      },
    ];

    this.recomputeIntelligenceSnapshots();
  }

  /**
   * Runs all 5 AI intelligence engines and stores snapshots so dashboard
   * endpoints serve precomputed analytics without recomputing on every GET.
   */
  recomputeIntelligenceSnapshots(): void {
    this.predictions = predictShortages(this.inventory, this.facilities);
    this.expiryItems = analyzeExpiry(this.inventory, this.facilities, 60);
    this.redistributions = generateRedistributionProposals(
      this.inventory,
      this.facilities,
      this.predictions,
      this.redistributions
    );
    this.procurements = generateProcurementProposals(
      this.inventory,
      this.facilities,
      this.predictions,
      this.redistributions,
      this.procurements
    );
    this.insights = generateAIDecisionInsights(
      this.predictions,
      this.expiryItems,
      this.redistributions,
      this.procurements
    );
    this.alerts = generateAlerts(
      this.predictions,
      this.expiryItems,
      this.redistributions,
      this.procurements,
      {}
    );
    this.healthScore = computeOverallHealthScore(this.predictions, this.expiryItems);
    this.lastSnapshotAt = new Date().toISOString();
  }

  /**
   * Serializes concurrent mutations on the same batch/resource key
   * (equivalent to PostgreSQL `SELECT ... FOR UPDATE` row locking).
   */
  async withLock<T>(lockKey: string, fn: () => Promise<T> | T): Promise<T> {
    const prev = this.batchLocks.get(lockKey) ?? Promise.resolve();
    let release!: () => void;
    const next = new Promise<void>((resolve) => {
      release = resolve;
    });
    this.batchLocks.set(lockKey, prev.then(() => next));

    await prev;
    try {
      return await fn();
    } finally {
      release();
    }
  }

  appendAudit(
    actor: Pick<AuthUser, 'id' | 'fullName' | 'role' | 'facilityId'>,
    category: AuditLogEntry['category'],
    action: string,
    details: string
  ): void {
    const roleLabelMap: Record<BackendRole, AuditLogEntry['actorRole']> = {
      NETWORK_ADMIN: 'Admin',
      HOSPITAL_ADMIN: 'Admin',
      INVENTORY_MANAGER: 'Inventory Manager',
      FACILITY_MANAGER: 'Facility Manager',
      READ_ONLY_AUDITOR: 'Facility Manager',
    };
    this.auditLogs.unshift({
      id: `AUD-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
      timestamp: new Date().toISOString(),
      actorRole: roleLabelMap[actor.role],
      actorName: `${actor.fullName} [${actor.role}]`,
      action,
      details,
      category,
    });
    if (this.auditLogs.length > 500) {
      this.auditLogs.length = 500;
    }
  }

  recordMovement(movement: Omit<InventoryMovementRecord, 'id' | 'createdAt'>): void {
    this.movements.unshift({
      ...movement,
      id: `MOV-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
      createdAt: new Date().toISOString(),
    });
  }

  getBatchReserved(batchId: string): number {
    return this.reservedByBatch.get(batchId) ?? 0;
  }

  findBatch(batchId: string): { record: MedicineRecord; batch: MedicineBatch } | null {
    for (const rec of this.inventory) {
      const b = rec.batches.find((x) => x.id === batchId);
      if (b) return { record: rec, batch: b };
    }
    return null;
  }
}

export const dataStore = new MediVoraDataStore();
