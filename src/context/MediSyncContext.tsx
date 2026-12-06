import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  AIDecisionInsight,
  AlertItem,
  AppSettings,
  AuditLogEntry,
  DemoAnalysisReport,
  ExpiryAnalysisItem,
  Facility,
  MedicineBatch,
  MedicineRecord,
  PageId,
  ProcurementProposal,
  RedistributionProposal,
  ShortagePrediction,
  UserRole,
} from '../types';
import {
  createInitialAuditLogs,
  createInitialFacilities,
  createInitialInventory,
} from '../data/mockData';
import { predictShortages } from '../engines/forecastingEngine';
import { analyzeExpiry } from '../engines/expiryEngine';
import { generateRedistributionProposals } from '../engines/redistributionEngine';
import { generateProcurementProposals } from '../engines/procurementEngine';
import {
  computeOverallHealthScore,
  generateAIDecisionInsights,
  generateAlerts,
  runFullAIAnalysis,
} from '../engines/decisionEngine';
import {
  apiClient,
  BackendUser,
  getStoredToken,
  setStoredToken,
} from '../services/apiClient';

const STORAGE_KEY = 'medisync_ai_state_v1';

interface PersistedState {
  facilities: Facility[];
  inventory: MedicineRecord[];
  redistributions: RedistributionProposal[];
  procurements: ProcurementProposal[];
  auditLogs: AuditLogEntry[];
  alertReadMap: Record<string, boolean>;
  settings: AppSettings;
}

const DEFAULT_SETTINGS: AppSettings = {
  activeRole: 'Admin',
  activeFacilityFilter: 'ALL',
  userName: 'Dr. Elena Rostova',
  autoRefreshPredictions: true,
  expiryWarningDays: 60,
  safetyStockMultiplier: 1.0,
  demoModeBannerVisible: true,
};

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PersistedState;
      if (parsed && Array.isArray(parsed.facilities) && Array.isArray(parsed.inventory)) {
        return {
          ...parsed,
          settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
          alertReadMap: parsed.alertReadMap ?? {},
          auditLogs: parsed.auditLogs ?? createInitialAuditLogs(),
          redistributions: parsed.redistributions ?? [],
          procurements: parsed.procurements ?? [],
        };
      }
    }
  } catch {
    // Ignore storage read errors and fall back to default demo dataset
  }
  return {
    facilities: createInitialFacilities(),
    inventory: createInitialInventory(),
    redistributions: [],
    procurements: [],
    auditLogs: createInitialAuditLogs(),
    alertReadMap: {},
    settings: DEFAULT_SETTINGS,
  };
}

interface MediSyncContextValue {
  activePage: PageId;
  setActivePage: (page: PageId) => void;
  selectedFacilityId: string | null;
  setSelectedFacilityId: (id: string | null) => void;
  facilities: Facility[];
  inventory: MedicineRecord[];
  predictions: ShortagePrediction[];
  expiryItems: ExpiryAnalysisItem[];
  redistributions: RedistributionProposal[];
  procurements: ProcurementProposal[];
  insights: AIDecisionInsight[];
  alerts: AlertItem[];
  auditLogs: AuditLogEntry[];
  healthScore: number;
  settings: AppSettings;
  analysisReport: DemoAnalysisReport | null;
  isAnalyzing: boolean;
  toastMessage: { text: string; type: 'success' | 'info' | 'warning' } | null;
  clearToast: () => void;

  // Multi-Hospital Backend Connection State
  authUser: BackendUser | null;
  isBackendConnected: boolean;
  apiLoading: boolean;
  apiError: string | null;
  loginModalOpen: boolean;
  openLoginModal: () => void;
  closeLoginModal: () => void;
  loginToBackend: (email: string, password: string) => Promise<void>;
  logoutBackend: () => Promise<void>;
  retryBackendSync: () => Promise<void>;
  simulateNetworkScale: (targetFacilities: 6 | 100 | 300 | 600) => Promise<void>;

  // Actions
  runAIAnalysis: () => void;
  closeAnalysisReport: () => void;
  resetDemoData: () => void;
  simulateConsumptionBurst: (multiplier?: number) => void;

  addFacility: (facility: Omit<Facility, 'id' | 'distanceMatrixHours'>) => void;
  updateFacility: (facility: Facility) => void;

  addMedicine: (
    med: Omit<MedicineRecord, 'id' | 'history90d' | 'lastUpdated'>
  ) => void;
  updateMedicine: (med: MedicineRecord) => void;
  addBatchToMedicine: (medicineId: string, batch: Omit<MedicineBatch, 'id'>) => void;
  recordConsumption: (medicineId: string, units: number) => void;
  adjustBatchQuantity: (medicineId: string, batchId: string, newQuantity: number) => void;

  approveRedistribution: (proposalId: string, modifiedQty?: number) => void;
  rejectRedistribution: (proposalId: string, reason?: string) => void;
  completeRedistribution: (proposalId: string) => void;

  approveProcurement: (proposalId: string, modifiedQty?: number) => void;
  markProcurementOrdered: (proposalId: string) => void;
  markProcurementReceived: (proposalId: string) => void;
  dismissProcurement: (proposalId: string) => void;

  markAlertRead: (alertId: string) => void;
  markAllAlertsRead: () => void;
  updateSettings: (partial: Partial<AppSettings>) => void;
  switchRole: (role: UserRole) => void;
}

const MediSyncContext = createContext<MediSyncContextValue | undefined>(undefined);

export const MediSyncProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PersistedState>(loadInitialState);
  const [activePage, setActivePage] = useState<PageId>('overview');
  const [selectedFacilityId, setSelectedFacilityId] = useState<string | null>(null);
  const [analysisReport, setAnalysisReport] = useState<DemoAnalysisReport | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [authUser, setAuthUser] = useState<BackendUser | null>(null);
  const [apiLoading, setApiLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<{
    text: string;
    type: 'success' | 'info' | 'warning';
  } | null>(null);

  const showToast = (text: string, type: 'success' | 'info' | 'warning' = 'success') => {
    setToastMessage({ text, type });
  };

  const clearToast = () => setToastMessage(null);

  const handleSessionExpired = () => {
    setAuthUser(null);
    setApiError('Session expired. Switched to local demo mode or sign in again.');
    showToast('Session expired. Please sign in again.', 'warning');
  };

  const syncFromBackend = async () => {
    setApiLoading(true);
    setApiError(null);
    try {
      const snap = await apiClient.fetchAllSnapshot(handleSessionExpired);
      setState((prev) => ({
        ...prev,
        facilities: snap.facilities,
        inventory: snap.inventory,
        redistributions: snap.redistributions,
        procurements: snap.procurement,
        auditLogs: snap.auditLogs,
      }));
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Failed to sync from backend API');
    } finally {
      setApiLoading(false);
    }
  };

  // Restore active JWT session on mount if present
  useEffect(() => {
    const token = getStoredToken();
    if (!token) return;
    apiClient
      .getMe(handleSessionExpired)
      .then(({ user }) => {
        setAuthUser(user);
        return syncFromBackend();
      })
      .catch(() => {
        setStoredToken(null);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loginToBackend = async (email: string, password: string) => {
    const { user } = await apiClient.login(email, password);
    setAuthUser(user);
    await syncFromBackend();
    showToast(`Signed in as ${user.fullName} (${user.role}).`);
  };

  const logoutBackend = async () => {
    await apiClient.logout();
    setAuthUser(null);
    setApiError(null);
    showToast('Signed out of backend API. Local demo mode active.', 'info');
  };

  const simulateNetworkScale = async (targetFacilities: 6 | 100 | 300 | 600) => {
    if (authUser) {
      setApiLoading(true);
      try {
        const res = await apiClient.simulateScale(targetFacilities, handleSessionExpired);
        await syncFromBackend();
        showToast(
          `Scaled backend to ${res.facilities} facilities (${res.inventoryRecords} SKUs) in ${res.elapsedMs}ms.`
        );
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Scale simulation failed', 'warning');
      } finally {
        setApiLoading(false);
      }
      return;
    }
    showToast('Sign in as Network Admin to run 600-hospital backend scale simulation.', 'info');
  };

  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(() => setToastMessage(null), 4000);
    return () => clearTimeout(t);
  }, [toastMessage]);

  // Persist to LocalStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }, [state]);

  // Core computed intelligence engines
  const predictions = useMemo(
    () => predictShortages(state.inventory, state.facilities),
    [state.inventory, state.facilities]
  );

  const expiryItems = useMemo(
    () => analyzeExpiry(state.inventory, state.facilities, state.settings.expiryWarningDays),
    [state.inventory, state.facilities, state.settings.expiryWarningDays]
  );

  const redistributions = useMemo(
    () =>
      generateRedistributionProposals(
        state.inventory,
        state.facilities,
        predictions,
        state.redistributions
      ),
    [state.inventory, state.facilities, predictions, state.redistributions]
  );

  const procurements = useMemo(
    () =>
      generateProcurementProposals(
        state.inventory,
        state.facilities,
        predictions,
        redistributions,
        state.procurements
      ),
    [state.inventory, state.facilities, predictions, redistributions, state.procurements]
  );

  const insights = useMemo(
    () =>
      generateAIDecisionInsights(predictions, expiryItems, redistributions, procurements),
    [predictions, expiryItems, redistributions, procurements]
  );

  const alerts = useMemo(
    () =>
      generateAlerts(
        predictions,
        expiryItems,
        redistributions,
        procurements,
        state.alertReadMap
      ),
    [predictions, expiryItems, redistributions, procurements, state.alertReadMap]
  );

  const healthScore = useMemo(
    () => computeOverallHealthScore(predictions, expiryItems),
    [predictions, expiryItems]
  );

  const makeAudit = (
    action: string,
    details: string,
    category: AuditLogEntry['category'],
    roleOverride?: UserRole
  ): AuditLogEntry => ({
    id: `AUD-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    timestamp: new Date().toISOString(),
    actorRole: roleOverride ?? state.settings.activeRole,
    actorName: state.settings.userName,
    action,
    details,
    category,
  });

  // Actions
  const runAIAnalysis = () => {
    setIsAnalyzing(true);
    setTimeout(() => {
      const report = runFullAIAnalysis(
        state.facilities,
        state.inventory,
        predictions,
        expiryItems,
        redistributions,
        procurements,
        insights
      );
      setAnalysisReport(report);
      setIsAnalyzing(false);
      setState((prev) => ({
        ...prev,
        auditLogs: [
          makeAudit(
            'Full AI Supply Analysis Executed',
            `Analyzed ${report.facilitiesAnalyzed} facilities & ${report.medicinesAnalyzed} medicines. Found ${report.criticalShortages} critical shortages and ${report.redistributionProposalsGenerated} redistribution opportunities.`,
            'System'
          ),
          ...prev.auditLogs,
        ],
      }));
    }, 550);
  };

  const closeAnalysisReport = () => setAnalysisReport(null);

  const resetDemoData = () => {
    const fresh: PersistedState = {
      facilities: createInitialFacilities(),
      inventory: createInitialInventory(),
      redistributions: [],
      procurements: [],
      auditLogs: createInitialAuditLogs(),
      alertReadMap: {},
      settings: DEFAULT_SETTINGS,
    };
    setState(fresh);
    setAnalysisReport(null);
    showToast('Demo dataset restored to initial baseline.', 'info');
  };

  const simulateConsumptionBurst = (multiplier = 1) => {
    const todayISO = new Date().toISOString().split('T')[0];
    setState((prev) => {
      const updatedInv = prev.inventory.map((med) => {
        const usedUnits = Math.max(1, Math.round(med.dailyAvgConsumption * multiplier));
        let remainingToDeduct = usedUnits;
        const today = new Date();
        // FEFO deduction from non-expired batches
        const sortedIndices = med.batches
          .map((b, idx) => ({ idx, exp: b.expiryDate }))
          .sort((a, b) => a.exp.localeCompare(b.exp))
          .map((x) => x.idx);

        const newBatches = med.batches.map((b) => ({ ...b }));
        for (const idx of sortedIndices) {
          if (remainingToDeduct <= 0) break;
          const b = newBatches[idx];
          if (new Date(b.expiryDate) <= today || b.quantity <= 0) continue;
          const deduct = Math.min(b.quantity, remainingToDeduct);
          b.quantity -= deduct;
          remainingToDeduct -= deduct;
        }

        const updatedHistory = [...med.history90d];
        const last = updatedHistory[updatedHistory.length - 1];
        if (last && last.date === todayISO) {
          updatedHistory[updatedHistory.length - 1] = {
            ...last,
            units: Number((last.units + usedUnits).toFixed(1)),
          };
        } else {
          updatedHistory.push({ date: todayISO, units: usedUnits });
          if (updatedHistory.length > 90) updatedHistory.shift();
        }

        return {
          ...med,
          batches: newBatches,
          history90d: updatedHistory,
          lastUpdated: todayISO,
        };
      });

      return {
        ...prev,
        inventory: updatedInv,
        auditLogs: [
          makeAudit(
            'Simulated Network Consumption',
            `Simulated ${multiplier} day(s) of medicine consumption across all ${prev.facilities.length} facilities. Predictions recalculated.`,
            'Inventory'
          ),
          ...prev.auditLogs,
        ],
      };
    });
    showToast(`Simulated ${multiplier} day(s) of consumption across all facilities.`, 'info');
  };

  const addFacility = (facility: Omit<Facility, 'id' | 'distanceMatrixHours'>) => {
    const newId = `FAC-${String(state.facilities.length + 1).padStart(2, '0')}`;
    const distanceMatrixHours: Record<string, number> = { [newId]: 0 };
    for (const f of state.facilities) {
      distanceMatrixHours[f.id] = 2.5;
    }
    const newFacility: Facility = {
      ...facility,
      id: newId,
      distanceMatrixHours,
    };
    setState((prev) => ({
      ...prev,
      facilities: [...prev.facilities, newFacility],
      auditLogs: [
        makeAudit('Facility Added', `Added ${newFacility.name} (${newFacility.id}) in ${newFacility.location}.`, 'Facility'),
        ...prev.auditLogs,
      ],
    }));
    showToast(`Facility "${newFacility.name}" added.`);
  };

  const updateFacility = (facility: Facility) => {
    setState((prev) => ({
      ...prev,
      facilities: prev.facilities.map((f) => (f.id === facility.id ? facility : f)),
      auditLogs: [
        makeAudit('Facility Updated', `Updated details for ${facility.name} (${facility.id}).`, 'Facility'),
        ...prev.auditLogs,
      ],
    }));
    showToast(`Facility "${facility.name}" updated.`);
  };

  const addMedicine = (
    med: Omit<MedicineRecord, 'id' | 'history90d' | 'lastUpdated'>
  ) => {
    const newId = `INV-${String(state.inventory.length + 1).padStart(3, '0')}`;
    const today = new Date();
    const history90d = Array.from({ length: 90 }, (_, i) => {
      const d = new Date(today);
      d.setDate(d.getDate() - (89 - i));
      return {
        date: d.toISOString().split('T')[0],
        units: med.dailyAvgConsumption,
      };
    });
    const newRecord: MedicineRecord = {
      ...med,
      id: newId,
      history90d,
      lastUpdated: today.toISOString().split('T')[0],
    };
    setState((prev) => ({
      ...prev,
      inventory: [newRecord, ...prev.inventory],
      auditLogs: [
        makeAudit('Medicine Added', `Added ${med.name} to ${med.facilityId}.`, 'Inventory'),
        ...prev.auditLogs,
      ],
    }));
    showToast(`Added ${med.name} to inventory.`);
  };

  const updateMedicine = (med: MedicineRecord) => {
    setState((prev) => ({
      ...prev,
      inventory: prev.inventory.map((m) =>
        m.id === med.id
          ? { ...med, lastUpdated: new Date().toISOString().split('T')[0] }
          : m
      ),
      auditLogs: [
        makeAudit('Medicine Record Updated', `Updated ${med.name} (${med.id}).`, 'Inventory'),
        ...prev.auditLogs,
      ],
    }));
    showToast(`Updated ${med.name}.`);
  };

  const addBatchToMedicine = (medicineId: string, batch: Omit<MedicineBatch, 'id'>) => {
    if (authUser) {
      apiClient
        .addBatch(medicineId, batch, handleSessionExpired)
        .then(() => syncFromBackend())
        .then(() => showToast(`Batch ${batch.batchNumber} added via API.`))
        .catch((err) => showToast(err instanceof Error ? err.message : 'Batch error', 'warning'));
      return;
    }
    setState((prev) => {
      const target = prev.inventory.find((m) => m.id === medicineId);
      const newBatch: MedicineBatch = {
        ...batch,
        id: `${medicineId}-B${Date.now()}`,
      };
      return {
        ...prev,
        inventory: prev.inventory.map((m) =>
          m.id === medicineId
            ? {
                ...m,
                batches: [...m.batches, newBatch],
                lastUpdated: new Date().toISOString().split('T')[0],
              }
            : m
        ),
        auditLogs: [
          makeAudit(
            'New Batch Received',
            `Added batch ${batch.batchNumber} (+${batch.quantity} units) to ${target?.name ?? medicineId}.`,
            'Inventory'
          ),
          ...prev.auditLogs,
        ],
      };
    });
    showToast(`Batch ${batch.batchNumber} added.`);
  };

  const recordConsumption = (medicineId: string, units: number) => {
    if (units <= 0) return;
    if (authUser) {
      apiClient
        .recordConsumption(medicineId, units, handleSessionExpired)
        .then(() => syncFromBackend())
        .then(() => showToast(`Recorded ${units} units consumed via API.`))
        .catch((err) => showToast(err instanceof Error ? err.message : 'Consumption error', 'warning'));
      return;
    }
    const todayISO = new Date().toISOString().split('T')[0];
    setState((prev) => {
      const target = prev.inventory.find((m) => m.id === medicineId);
      const updated = prev.inventory.map((m) => {
        if (m.id !== medicineId) return m;
        let rem = units;
        const today = new Date();
        const sortedIndices = m.batches
          .map((b, idx) => ({ idx, exp: b.expiryDate }))
          .sort((a, b) => a.exp.localeCompare(b.exp))
          .map((x) => x.idx);

        const newBatches = m.batches.map((b) => ({ ...b }));
        for (const idx of sortedIndices) {
          if (rem <= 0) break;
          if (new Date(newBatches[idx].expiryDate) <= today) continue;
          const take = Math.min(newBatches[idx].quantity, rem);
          newBatches[idx].quantity -= take;
          rem -= take;
        }

        const hist = [...m.history90d];
        const last = hist[hist.length - 1];
        if (last && last.date === todayISO) {
          hist[hist.length - 1] = { ...last, units: Number((last.units + units).toFixed(1)) };
        } else {
          hist.push({ date: todayISO, units });
        }

        return {
          ...m,
          batches: newBatches,
          history90d: hist,
          lastUpdated: todayISO,
        };
      });

      return {
        ...prev,
        inventory: updated,
        auditLogs: [
          makeAudit(
            'Consumption Recorded',
            `Logged ${units} units consumed for ${target?.name ?? medicineId} at ${target?.facilityId ?? ''}.`,
            'Inventory'
          ),
          ...prev.auditLogs,
        ],
      };
    });
    showToast(`Recorded ${units} units consumed.`);
  };

  const adjustBatchQuantity = (medicineId: string, batchId: string, newQuantity: number) => {
    const safeQty = Math.max(0, Math.round(newQuantity));
    setState((prev) => {
      const target = prev.inventory.find((m) => m.id === medicineId);
      return {
        ...prev,
        inventory: prev.inventory.map((m) =>
          m.id === medicineId
            ? {
                ...m,
                batches: m.batches.map((b) =>
                  b.id === batchId ? { ...b, quantity: safeQty } : b
                ),
                lastUpdated: new Date().toISOString().split('T')[0],
              }
            : m
        ),
        auditLogs: [
          makeAudit(
            'Stock Quantity Adjusted',
            `Adjusted batch quantity to ${safeQty} for ${target?.name ?? medicineId}.`,
            'Inventory'
          ),
          ...prev.auditLogs,
        ],
      };
    });
    showToast('Batch quantity updated.');
  };

  const approveRedistribution = (proposalId: string, modifiedQty?: number) => {
    const proposal = redistributions.find((r) => r.id === proposalId);
    if (!proposal) return;
    const qty = Math.max(
      1,
      Math.min(proposal.sourceSafeSurplus, modifiedQty ?? proposal.suggestedQuantity)
    );
    if (authUser) {
      const idemKey = `idem-${proposalId}-${qty}`;
      apiClient
        .approveRedistribution(proposalId, qty, idemKey, handleSessionExpired)
        .then(() => syncFromBackend())
        .then(() => showToast(`Approved & reserved ${qty} ${proposal.unit} via API.`))
        .catch((err) => showToast(err instanceof Error ? err.message : 'Approval failed', 'warning'));
      return;
    }
    const updatedProposal: RedistributionProposal = {
      ...proposal,
      approvedQuantity: qty,
      status: 'approved',
      updatedAt: new Date().toISOString(),
      approvedBy: `${state.settings.userName} (${state.settings.activeRole})`,
    };

    setState((prev) => {
      const filtered = prev.redistributions.filter((r) => r.id !== proposalId);
      return {
        ...prev,
        redistributions: [updatedProposal, ...filtered],
        auditLogs: [
          makeAudit(
            'Redistribution Approved',
            `Approved transfer of ${qty} ${proposal.unit} of ${proposal.medicineName} from ${proposal.sourceFacilityName} to ${proposal.destinationFacilityName}.`,
            'Redistribution'
          ),
          ...prev.auditLogs,
        ],
      };
    });
    showToast(`Approved transfer of ${qty} ${proposal.unit} of ${proposal.medicineName}.`);
  };

  const rejectRedistribution = (proposalId: string, reason = 'Declined by authorised reviewer') => {
    const proposal = redistributions.find((r) => r.id === proposalId);
    if (!proposal) return;
    if (authUser) {
      apiClient
        .rejectRedistribution(proposalId, reason, handleSessionExpired)
        .then(() => syncFromBackend())
        .then(() => showToast('Redistribution proposal rejected via API.', 'warning'))
        .catch((err) => showToast(err instanceof Error ? err.message : 'Reject failed', 'warning'));
      return;
    }
    const updatedProposal: RedistributionProposal = {
      ...proposal,
      status: 'rejected',
      rejectionReason: reason,
      updatedAt: new Date().toISOString(),
    };
    setState((prev) => {
      const filtered = prev.redistributions.filter((r) => r.id !== proposalId);
      return {
        ...prev,
        redistributions: [updatedProposal, ...filtered],
        auditLogs: [
          makeAudit(
            'Redistribution Rejected',
            `Rejected transfer of ${proposal.medicineName} (${proposal.sourceFacilityName} → ${proposal.destinationFacilityName}).`,
            'Redistribution'
          ),
          ...prev.auditLogs,
        ],
      };
    });
    showToast('Redistribution proposal rejected.', 'warning');
  };

  const completeRedistribution = (proposalId: string) => {
    const proposal = redistributions.find((r) => r.id === proposalId);
    if (!proposal) return;
    if (authUser) {
      apiClient
        .receiveRedistribution(proposalId, handleSessionExpired)
        .then(() => syncFromBackend())
        .then(() =>
          showToast(
            `Transfer completed via API! ${proposal.approvedQuantity} ${proposal.unit} added.`
          )
        )
        .catch((err) => showToast(err instanceof Error ? err.message : 'Receive failed', 'warning'));
      return;
    }
    const qty = proposal.approvedQuantity;
    const todayISO = new Date().toISOString().split('T')[0];

    setState((prev) => {
      // Only update inventory AFTER authorised transfer is confirmed/completed
      const updatedInventory = prev.inventory.map((med) => {
        if (med.id === proposal.sourceMedicineId) {
          let rem = qty;
          const newBatches = med.batches.map((b) => {
            if (b.id === proposal.batchId && rem > 0) {
              const take = Math.min(b.quantity, rem);
              rem -= take;
              return { ...b, quantity: b.quantity - take };
            }
            return b;
          });
          // Fallback if batchId changed
          if (rem > 0) {
            for (let i = 0; i < newBatches.length && rem > 0; i++) {
              const take = Math.min(newBatches[i].quantity, rem);
              newBatches[i] = { ...newBatches[i], quantity: newBatches[i].quantity - take };
              rem -= take;
            }
          }
          return { ...med, batches: newBatches, lastUpdated: todayISO };
        }
        if (med.id === proposal.destinationMedicineId) {
          const transferredBatch: MedicineBatch = {
            id: `${med.id}-TRF-${Date.now()}`,
            batchNumber: `${proposal.batchNumber}-TRF`,
            quantity: qty,
            expiryDate: proposal.expiryDate,
            receivedDate: todayISO,
            unitCost: med.batches[0]?.unitCost ?? 20,
          };
          return {
            ...med,
            batches: [...med.batches, transferredBatch],
            lastUpdated: todayISO,
          };
        }
        return med;
      });

      const updatedProposal: RedistributionProposal = {
        ...proposal,
        status: 'completed',
        updatedAt: new Date().toISOString(),
      };
      const filtered = prev.redistributions.filter((r) => r.id !== proposalId);

      return {
        ...prev,
        inventory: updatedInventory,
        redistributions: [updatedProposal, ...filtered],
        auditLogs: [
          makeAudit(
            'Transfer Completed & Inventory Updated',
            `Completed delivery of ${qty} ${proposal.unit} of ${proposal.medicineName} (${proposal.sourceFacilityName} → ${proposal.destinationFacilityName}).`,
            'Redistribution'
          ),
          ...prev.auditLogs,
        ],
      };
    });
    showToast(`Transfer completed! ${qty} ${proposal.unit} added to ${proposal.destinationFacilityName}.`);
  };

  const approveProcurement = (proposalId: string, modifiedQty?: number) => {
    const prop = procurements.find((p) => p.id === proposalId);
    if (!prop) return;
    const qty = Math.max(1, modifiedQty ?? prop.recommendedQuantity);
    const updated: ProcurementProposal = {
      ...prop,
      approvedQuantity: qty,
      estimatedTotalCost: Number((qty * prop.estimatedUnitCost).toFixed(2)),
      status: 'approved',
      updatedAt: new Date().toISOString(),
      approvedBy: `${state.settings.userName} (${state.settings.activeRole})`,
    };
    setState((prev) => ({
      ...prev,
      procurements: [updated, ...prev.procurements.filter((p) => p.id !== proposalId)],
      auditLogs: [
        makeAudit(
          'Procurement Approved',
          `Approved purchase of ${qty} ${prop.unit} of ${prop.medicineName} for ${prop.facilityName}.`,
          'Procurement'
        ),
        ...prev.auditLogs,
      ],
    }));
    showToast(`Procurement approved for ${qty} ${prop.unit} of ${prop.medicineName}.`);
  };

  const markProcurementOrdered = (proposalId: string) => {
    const prop = procurements.find((p) => p.id === proposalId);
    if (!prop) return;
    const updated: ProcurementProposal = {
      ...prop,
      status: 'ordered',
      updatedAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      procurements: [updated, ...prev.procurements.filter((p) => p.id !== proposalId)],
      auditLogs: [
        makeAudit(
          'Purchase Order Placed',
          `Placed PO for ${prop.approvedQuantity} ${prop.unit} of ${prop.medicineName} with ${prop.supplier}.`,
          'Procurement'
        ),
        ...prev.auditLogs,
      ],
    }));
    showToast(`Order placed with ${prop.supplier}.`);
  };

  const markProcurementReceived = (proposalId: string) => {
    const prop = procurements.find((p) => p.id === proposalId);
    if (!prop) return;
    const today = new Date();
    const expDate = new Date(today);
    expDate.setDate(expDate.getDate() + 365);
    const todayISO = today.toISOString().split('T')[0];

    setState((prev) => {
      const updatedInv = prev.inventory.map((med) => {
        if (med.id !== prop.medicineId) return med;
        const newBatch: MedicineBatch = {
          id: `${med.id}-PO-${Date.now()}`,
          batchNumber: `PO-${Math.floor(1000 + Math.random() * 9000)}`,
          quantity: prop.approvedQuantity,
          expiryDate: expDate.toISOString().split('T')[0],
          receivedDate: todayISO,
          unitCost: prop.estimatedUnitCost,
        };
        return {
          ...med,
          batches: [...med.batches, newBatch],
          lastUpdated: todayISO,
        };
      });

      const updated: ProcurementProposal = {
        ...prop,
        status: 'received',
        updatedAt: new Date().toISOString(),
      };

      return {
        ...prev,
        inventory: updatedInv,
        procurements: [updated, ...prev.procurements.filter((p) => p.id !== proposalId)],
        auditLogs: [
          makeAudit(
            'Procurement Received',
            `Received ${prop.approvedQuantity} ${prop.unit} of ${prop.medicineName} into ${prop.facilityName} inventory.`,
            'Procurement'
          ),
          ...prev.auditLogs,
        ],
      };
    });
    showToast(`Received ${prop.approvedQuantity} ${prop.unit} into ${prop.facilityName}.`);
  };

  const dismissProcurement = (proposalId: string) => {
    const prop = procurements.find((p) => p.id === proposalId);
    if (!prop) return;
    const updated: ProcurementProposal = {
      ...prop,
      status: 'dismissed',
      updatedAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      procurements: [updated, ...prev.procurements.filter((p) => p.id !== proposalId)],
      auditLogs: [
        makeAudit(
          'Procurement Dismissed',
          `Dismissed procurement recommendation for ${prop.medicineName} at ${prop.facilityName}.`,
          'Procurement'
        ),
        ...prev.auditLogs,
      ],
    }));
    showToast('Procurement recommendation dismissed.', 'warning');
  };

  const markAlertRead = (alertId: string) => {
    setState((prev) => ({
      ...prev,
      alertReadMap: { ...prev.alertReadMap, [alertId]: true },
    }));
  };

  const markAllAlertsRead = () => {
    const nextMap: Record<string, boolean> = {};
    for (const a of alerts) nextMap[a.id] = true;
    setState((prev) => ({
      ...prev,
      alertReadMap: nextMap,
    }));
    showToast('All alerts marked as read.', 'info');
  };

  const updateSettings = (partial: Partial<AppSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...partial },
    }));
  };

  const switchRole = (role: UserRole) => {
    const roleNames: Record<UserRole, string> = {
      Admin: 'Dr. Elena Rostova',
      'Inventory Manager': 'Marcus Vance, PharmD',
      'Facility Manager': 'Dr. Priya Nair',
    };
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        activeRole: role,
        userName: roleNames[role],
      },
      auditLogs: [
        makeAudit('Role Switched', `Active demo role changed to ${role}.`, 'System', role),
        ...prev.auditLogs,
      ],
    }));
    showToast(`Switched active role to ${role}.`, 'info');
  };

  return (
    <MediSyncContext.Provider
      value={{
        activePage,
        setActivePage,
        selectedFacilityId,
        setSelectedFacilityId,
        facilities: state.facilities,
        inventory: state.inventory,
        predictions,
        expiryItems,
        redistributions,
        procurements,
        insights,
        alerts,
        auditLogs: state.auditLogs,
        healthScore,
        settings: state.settings,
        analysisReport,
        isAnalyzing,
        toastMessage,
        clearToast,
        authUser,
        isBackendConnected: Boolean(authUser),
        apiLoading,
        apiError,
        loginModalOpen,
        openLoginModal: () => setLoginModalOpen(true),
        closeLoginModal: () => setLoginModalOpen(false),
        loginToBackend,
        logoutBackend,
        retryBackendSync: syncFromBackend,
        simulateNetworkScale,
        runAIAnalysis,
        closeAnalysisReport,
        resetDemoData,
        simulateConsumptionBurst,
        addFacility,
        updateFacility,
        addMedicine,
        updateMedicine,
        addBatchToMedicine,
        recordConsumption,
        adjustBatchQuantity,
        approveRedistribution,
        rejectRedistribution,
        completeRedistribution,
        approveProcurement,
        markProcurementOrdered,
        markProcurementReceived,
        dismissProcurement,
        markAlertRead,
        markAllAlertsRead,
        updateSettings,
        switchRole,
      }}
    >
      {children}
    </MediSyncContext.Provider>
  );
};

export function useMediSync(): MediSyncContextValue {
  const ctx = useContext(MediSyncContext);
  if (!ctx) throw new Error('useMediSync must be used within MediSyncProvider');
  return ctx;
}
