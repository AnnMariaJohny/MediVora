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
} from '../types';

export type BackendRole =
  | 'NETWORK_ADMIN'
  | 'HOSPITAL_ADMIN'
  | 'INVENTORY_MANAGER'
  | 'FACILITY_MANAGER'
  | 'READ_ONLY_AUDITOR';

export interface BackendUser {
  id: string;
  email: string;
  fullName: string;
  role: BackendRole;
  facilityId: string | null;
}

const TOKEN_STORAGE_KEY = 'medivora_jwt_token';
const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '');

class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export function getStoredToken(): string | null {
  try {
    return sessionStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
    else sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

async function requestJSON<T>(
  path: string,
  options: RequestInit = {},
  onUnauthorized?: () => void
): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));

  if (res.status === 401) {
    setStoredToken(null);
    onUnauthorized?.();
    throw new ApiError(data.error ?? 'Session expired. Please sign in again.', 401);
  }

  if (!res.ok) {
    throw new ApiError(data.error ?? `Request failed (${res.status})`, res.status);
  }

  return data as T;
}

export const apiClient = {
  async login(email: string, password: string): Promise<{ token: string; user: BackendUser }> {
    const res = await requestJSON<{ token: string; user: BackendUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setStoredToken(res.token);
    return res;
  },

  async logout(): Promise<void> {
    try {
      await requestJSON('/api/auth/logout', { method: 'POST' });
    } finally {
      setStoredToken(null);
    }
  },

  async getMe(onUnauth?: () => void): Promise<{ user: BackendUser }> {
    return requestJSON('/api/auth/me', {}, onUnauth);
  },

  async fetchAllSnapshot(onUnauth?: () => void): Promise<{
    facilities: Facility[];
    inventory: MedicineRecord[];
    shortages: ShortagePrediction[];
    expiry: ExpiryAnalysisItem[];
    redistributions: RedistributionProposal[];
    procurement: ProcurementProposal[];
    decisions: AIDecisionInsight[];
    alerts: AlertItem[];
    auditLogs: AuditLogEntry[];
  }> {
    const [fac, inv, sh, exp, red, proc, dec, alt, aud] = await Promise.all([
      requestJSON<{ items: Facility[] }>('/api/facilities?pageSize=100', {}, onUnauth),
      requestJSON<{ items: MedicineRecord[] }>('/api/inventory?pageSize=200', {}, onUnauth),
      requestJSON<{ items: ShortagePrediction[] }>('/api/shortages', {}, onUnauth),
      requestJSON<{ items: ExpiryAnalysisItem[] }>('/api/expiry', {}, onUnauth),
      requestJSON<{ items: RedistributionProposal[] }>('/api/redistributions', {}, onUnauth),
      requestJSON<{ items: ProcurementProposal[] }>('/api/procurement', {}, onUnauth),
      requestJSON<{ items: AIDecisionInsight[] }>('/api/decisions', {}, onUnauth),
      requestJSON<{ items: AlertItem[] }>('/api/alerts', {}, onUnauth),
      requestJSON<{ items: AuditLogEntry[] }>('/api/audit-logs', {}, onUnauth),
    ]);

    return {
      facilities: fac.items,
      inventory: inv.items,
      shortages: sh.items,
      expiry: exp.items,
      redistributions: red.items,
      procurement: proc.items,
      decisions: dec.items,
      alerts: alt.items,
      auditLogs: aud.items,
    };
  },

  async addBatch(
    medicineId: string,
    batch: Omit<MedicineBatch, 'id'>,
    onUnauth?: () => void
  ) {
    return requestJSON(
      '/api/inventory/batches',
      {
        method: 'POST',
        body: JSON.stringify({
          medicineId,
          batchNumber: batch.batchNumber,
          quantity: batch.quantity,
          expiryDate: batch.expiryDate,
          unitCost: batch.unitCost,
        }),
      },
      onUnauth
    );
  },

  async recordConsumption(medicineId: string, units: number, onUnauth?: () => void) {
    return requestJSON(
      '/api/consumption',
      {
        method: 'POST',
        body: JSON.stringify({ medicineId, units }),
      },
      onUnauth
    );
  },

  async approveRedistribution(
    id: string,
    quantity: number,
    idempotencyKey: string,
    onUnauth?: () => void
  ) {
    return requestJSON(
      `/api/redistributions/${id}/approve`,
      {
        method: 'POST',
        headers: { 'Idempotency-Key': idempotencyKey },
        body: JSON.stringify({ quantity, idempotencyKey }),
      },
      onUnauth
    );
  },

  async rejectRedistribution(id: string, reason: string, onUnauth?: () => void) {
    return requestJSON(
      `/api/redistributions/${id}/reject`,
      {
        method: 'POST',
        body: JSON.stringify({ reason }),
      },
      onUnauth
    );
  },

  async receiveRedistribution(id: string, onUnauth?: () => void) {
    return requestJSON(
      `/api/redistributions/${id}/receive`,
      { method: 'POST', body: JSON.stringify({}) },
      onUnauth
    );
  },

  async approveProcurement(id: string, quantity: number, onUnauth?: () => void) {
    return requestJSON(
      `/api/procurement/${id}/approve`,
      { method: 'POST', body: JSON.stringify({ quantity }) },
      onUnauth
    );
  },

  async orderProcurement(id: string, onUnauth?: () => void) {
    return requestJSON(
      `/api/procurement/${id}/order`,
      { method: 'POST', body: JSON.stringify({}) },
      onUnauth
    );
  },

  async receiveProcurement(id: string, onUnauth?: () => void) {
    return requestJSON(
      `/api/procurement/${id}/receive`,
      { method: 'POST', body: JSON.stringify({}) },
      onUnauth
    );
  },

  async dismissProcurement(id: string, onUnauth?: () => void) {
    return requestJSON(
      `/api/procurement/${id}/dismiss`,
      { method: 'POST', body: JSON.stringify({}) },
      onUnauth
    );
  },

  async simulateScale(
    targetFacilities: 6 | 100 | 300 | 600,
    onUnauth?: () => void
  ): Promise<{
    facilities: number;
    inventoryRecords: number;
    predictionsComputed: number;
    elapsedMs: number;
  }> {
    return requestJSON(
      '/api/admin/scale-simulate',
      {
        method: 'POST',
        body: JSON.stringify({ targetFacilities }),
      },
      onUnauth
    );
  },
};
