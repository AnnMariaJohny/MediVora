import React from 'react';
import {
  AlertSeverity,
  ExpiryStatus,
  ProcurementStatus,
  RiskLevel,
  TransferStatus,
} from '../../types';
import { AlertTriangle, CheckCircle2, X } from 'lucide-react';

export const RiskBadge: React.FC<{ level: RiskLevel }> = ({ level }) => {
  const styles: Record<RiskLevel, string> = {
    Critical: 'bg-red-50 text-red-700 border-red-200 ring-red-500/20',
    High: 'bg-orange-50 text-orange-700 border-orange-200 ring-orange-500/20',
    Medium: 'bg-amber-50 text-amber-700 border-amber-200 ring-amber-500/20',
    Low: 'bg-cyan-50 text-cyan-700 border-cyan-200 ring-cyan-500/20',
    Healthy: 'bg-emerald-50 text-emerald-700 border-emerald-200 ring-emerald-500/20',
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${styles[level]}`}
    >
      <span
        className={`w-1.5 h-1.5 rounded-full ${
          level === 'Critical'
            ? 'bg-red-600 animate-pulse'
            : level === 'High'
            ? 'bg-orange-500'
            : level === 'Medium'
            ? 'bg-amber-500'
            : level === 'Low'
            ? 'bg-cyan-500'
            : 'bg-emerald-500'
        }`}
      />
      {level}
    </span>
  );
};

export const ExpiryBadge: React.FC<{ status: ExpiryStatus }> = ({ status }) => {
  const styles: Record<ExpiryStatus, string> = {
    Expired: 'bg-red-100 text-red-800 border-red-300',
    'Expiring <= 7d': 'bg-red-50 text-red-700 border-red-200',
    'Expiring <= 30d': 'bg-orange-50 text-orange-700 border-orange-200',
    'Expiring <= 60d': 'bg-amber-50 text-amber-700 border-amber-200',
    'Healthy Shelf Life': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${styles[status]}`}
    >
      {status}
    </span>
  );
};

export const TransferStatusBadge: React.FC<{ status: TransferStatus }> = ({ status }) => {
  const map: Record<TransferStatus, { label: string; cls: string }> = {
    proposed: { label: 'Proposal Pending', cls: 'bg-cyan-50 text-cyan-700 border-cyan-200' },
    approved: { label: 'Authorised', cls: 'bg-teal-50 text-teal-700 border-teal-200' },
    in_transit: { label: 'In Transit', cls: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
    completed: { label: 'Completed', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
    rejected: { label: 'Rejected', cls: 'bg-slate-100 text-slate-600 border-slate-200' },
  };
  const { label, cls } = map[status];
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${cls}`}>
      {label}
    </span>
  );
};

export const ProcurementStatusBadge: React.FC<{ status: ProcurementStatus }> = ({ status }) => {
  const map: Record<ProcurementStatus, { label: string; cls: string }> = {
    recommended: { label: 'AI Recommended', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
    approved: { label: 'Approved', cls: 'bg-teal-50 text-teal-700 border-teal-200' },
    ordered: { label: 'PO Placed', cls: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
    received: { label: 'Received', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
    dismissed: { label: 'Dismissed', cls: 'bg-slate-100 text-slate-500 border-slate-200' },
  };
  const { label, cls } = map[status];
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${cls}`}>
      {label}
    </span>
  );
};

export const SeverityBadge: React.FC<{ severity: AlertSeverity }> = ({ severity }) => {
  const map: Record<AlertSeverity, string> = {
    critical: 'bg-red-50 text-red-700 border-red-200',
    warning: 'bg-orange-50 text-orange-700 border-orange-200',
    opportunity: 'bg-teal-50 text-teal-700 border-teal-200',
    info: 'bg-sky-50 text-sky-700 border-sky-200',
  };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold border uppercase ${map[severity]}`}>
      {severity}
    </span>
  );
};

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: React.ReactNode;
  accent?: 'navy' | 'teal' | 'red' | 'orange' | 'green' | 'cyan';
  onClick?: () => void;
}

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  subtitle,
  icon,
  accent = 'navy',
  onClick,
}) => {
  const iconBg: Record<string, string> = {
    navy: 'bg-blue-50 text-blue-600 border border-blue-100',
    teal: 'bg-sky-50 text-sky-600 border border-sky-100',
    red: 'bg-rose-50 text-rose-500 border border-rose-100',
    orange: 'bg-sky-50 text-sky-600 border border-sky-100',
    green: 'bg-emerald-50 text-emerald-600 border border-emerald-100',
    cyan: 'bg-cyan-50 text-cyan-600 border border-cyan-100',
  };

  return (
    <div
      onClick={onClick}
      className={`bg-white/95 backdrop-blur-md rounded-2xl border border-sky-100/90 p-4 shadow-sm transition-all flex items-center gap-4 ${
        onClick ? 'cursor-pointer hover:border-sky-300 hover:shadow-md' : ''
      }`}
    >
      <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${iconBg[accent]}`}>
        {icon}
      </div>
      <div className="min-w-0">
        <p className="text-xs font-semibold text-slate-600 truncate">{title}</p>
        <p className="mt-0.5 text-2xl font-extrabold text-slate-900 tabular-nums leading-tight">
          {value}
        </p>
        {subtitle && <p className="mt-0.5 text-[11px] text-slate-500 truncate">{subtitle}</p>}
      </div>
    </div>
  );
};

interface ConfirmModalProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  variant?: 'primary' | 'danger';
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  variant = 'primary',
  onConfirm,
  onCancel,
}) => {
  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
      onKeyDown={(e) => {
        if (e.key === 'Escape') onCancel();
      }}
    >
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-md w-full p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={`p-2 rounded-lg ${
                variant === 'danger' ? 'bg-red-50 text-red-600' : 'bg-teal-50 text-teal-700'
              }`}
            >
              {variant === 'danger' ? (
                <AlertTriangle className="w-5 h-5" />
              ) : (
                <CheckCircle2 className="w-5 h-5" />
              )}
            </div>
            <h3 id="confirm-modal-title" className="text-lg font-semibold text-slate-900">
              {title}
            </h3>
          </div>
          <button
            onClick={onCancel}
            aria-label="Close confirmation dialog"
            className="text-slate-400 hover:text-slate-600 p-1 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <p className="mt-3 text-sm text-slate-600 leading-relaxed">{message}</p>
        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            onClick={onCancel}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            className={`px-4 py-2 text-sm font-semibold text-white rounded-lg transition-colors ${
              variant === 'danger'
                ? 'bg-red-600 hover:bg-red-700'
                : 'bg-navy-900 hover:bg-navy-800'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
