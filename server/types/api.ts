import { Request } from 'express';

export type BackendRole =
  | 'NETWORK_ADMIN'
  | 'HOSPITAL_ADMIN'
  | 'INVENTORY_MANAGER'
  | 'FACILITY_MANAGER'
  | 'READ_ONLY_AUDITOR';

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: BackendRole;
  facilityId: string | null; // null only for NETWORK_ADMIN
}

export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
}

export interface InventoryMovementRecord {
  id: string;
  facilityId: string;
  medicineId: string;
  batchId?: string;
  movementType:
    | 'RECEIPT'
    | 'CONSUMPTION'
    | 'ADJUSTMENT'
    | 'RESERVE'
    | 'RELEASE'
    | 'TRANSFER_OUT'
    | 'TRANSFER_IN';
  quantityDelta: number;
  balanceAfter: number;
  referenceId?: string;
  actorUserId?: string;
  notes?: string;
  createdAt: string;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}
