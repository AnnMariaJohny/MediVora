import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  PackageCheck,
  ShieldCheck,
  Truck,
  XCircle,
} from 'lucide-react';
import { useMediSync } from '../context/MediSyncContext';
import { ConfirmModal, RiskBadge, TransferStatusBadge } from '../components/ui/Badges';
import { ScrollReveal } from '../components/ui/ScrollEffects';
import { RedistributionProposal } from '../types';
import { formatDateTime } from '../utils/exportUtils';

const WORKFLOW_STEPS = [
  'SHORTAGE DETECTED',
  'SURPLUS IDENTIFIED',
  'COMPATIBILITY CHECK',
  'TRANSFER PROPOSAL',
  'AUTHORISED APPROVAL',
  'TRANSFER STATUS UPDATED',
];

export const RedistributionPage: React.FC = () => {
  const {
    redistributions,
    approveRedistribution,
    rejectRedistribution,
    completeRedistribution,
  } = useMediSync();

  const [tab, setTab] = useState<'proposed' | 'active' | 'history'>('proposed');
  const [qtyEdits, setQtyEdits] = useState<Record<string, number>>({});
  const [confirmAction, setConfirmAction] = useState<{
    type: 'approve' | 'reject' | 'complete';
    proposal: RedistributionProposal;
  } | null>(null);

  const proposedList = useMemo(
    () => redistributions.filter((r) => r.status === 'proposed'),
    [redistributions]
  );
  const activeList = useMemo(
    () =>
      redistributions.filter(
        (r) => r.status === 'approved' || r.status === 'in_transit'
      ),
    [redistributions]
  );
  const historyList = useMemo(
    () =>
      redistributions.filter(
        (r) => r.status === 'completed' || r.status === 'rejected'
      ),
    [redistributions]
  );

  const displayedList =
    tab === 'proposed' ? proposedList : tab === 'active' ? activeList : historyList;

  const handleConfirm = () => {
    if (!confirmAction) return;
    const { type, proposal } = confirmAction;
    if (type === 'approve') {
      approveRedistribution(
        proposal.id,
        qtyEdits[proposal.id] ?? proposal.suggestedQuantity
      );
    } else if (type === 'reject') {
      rejectRedistribution(proposal.id);
    } else if (type === 'complete') {
      completeRedistribution(proposal.id);
    }
    setConfirmAction(null);
  };

  return (
    <div className="space-y-5">
      {/* Visual 6-Step Redistribution Workflow */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-bold text-navy-900 uppercase tracking-wider">
            Autonomous Redistribution & Governance Workflow
          </h3>
          <span className="text-xs text-teal-700 font-semibold flex items-center gap-1">
            <ShieldCheck className="w-4 h-4" /> Inventory updates only after authorised completion
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
          {WORKFLOW_STEPS.map((step, idx) => (
            <div
              key={step}
              className="relative flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200"
            >
              <span className="w-5 h-5 rounded-full bg-navy-900 text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                {idx + 1}
              </span>
              <span className="text-[10px] font-bold text-slate-700 leading-tight">
                {step}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex bg-white border border-slate-200 rounded-xl p-1 shadow-xs">
          <button
            onClick={() => setTab('proposed')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-colors ${
              tab === 'proposed'
                ? 'bg-navy-900 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            AI Proposals ({proposedList.length})
          </button>
          <button
            onClick={() => setTab('active')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-colors ${
              tab === 'active'
                ? 'bg-navy-900 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Approved & In-Transit ({activeList.length})
          </button>
          <button
            onClick={() => setTab('history')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-colors ${
              tab === 'history'
                ? 'bg-navy-900 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Transfer History ({historyList.length})
          </button>
        </div>
      </div>

      {/* Proposal Cards */}
      <ScrollReveal variant="fade-up" delayMs={80}>
        <div className="space-y-4">
        {displayedList.map((p) => {
          const editedQty = qtyEdits[p.id] ?? p.suggestedQuantity;
          return (
            <div
              key={p.id}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-slate-400">{p.id}</span>
                    <RiskBadge level={p.shortageUrgency} />
                    <TransferStatusBadge status={p.status} />
                    <span className="px-2 py-0.5 rounded bg-teal-50 text-teal-700 text-[11px] font-semibold border border-teal-200">
                      Expiry Suitability: {p.expirySuitability} ({p.daysUntilExpiry}d)
                    </span>
                  </div>
                  <h4 className="mt-1.5 text-base font-bold text-navy-900">
                    {p.medicineName}{' '}
                    <span className="text-xs font-normal text-slate-500">
                      ({p.genericName})
                    </span>
                  </h4>
                </div>
                <div className="text-right text-xs text-slate-500">
                  <p className="flex items-center justify-end gap-1 font-semibold text-slate-700">
                    <Clock className="w-3.5 h-3.5 text-teal-600" />
                    Est. Transit: {p.transportDurationHours} hrs
                  </p>
                  <p>Batch: {p.batchNumber} • Exp: {p.expiryDate}</p>
                </div>
              </div>

              {/* Source -> Destination Visual */}
              <div className="grid grid-cols-1 md:grid-cols-11 gap-3 items-center bg-slate-50 rounded-xl p-3.5 border border-slate-200/70">
                <div className="md:col-span-4">
                  <p className="text-[10px] font-bold uppercase text-teal-700">
                    Donor Facility (Surplus)
                  </p>
                  <p className="text-sm font-bold text-slate-900">{p.sourceFacilityName}</p>
                  <p className="text-xs text-slate-600">
                    Available: <strong>{p.sourceAvailableStock}</strong> {p.unit} (Min:{' '}
                    {p.sourceMinStock}) • Safe Surplus: <strong>{p.sourceSafeSurplus}</strong>
                  </p>
                </div>

                <div className="md:col-span-3 flex flex-col items-center justify-center text-center">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-600 text-white text-xs font-bold shadow-xs">
                    {p.status === 'proposed' ? editedQty : p.approvedQuantity} {p.unit}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                  <span className="text-[10px] text-slate-500 mt-1">
                    Compatible • Non-Expired
                  </span>
                </div>

                <div className="md:col-span-4 md:text-right">
                  <p className="text-[10px] font-bold uppercase text-red-600">
                    Receiver Facility (Shortage)
                  </p>
                  <p className="text-sm font-bold text-slate-900">
                    {p.destinationFacilityName}
                  </p>
                  <p className="text-xs text-slate-600">
                    Current: <strong>{p.destCurrentStock}</strong> {p.unit} • Est. Stockout:{' '}
                    <strong className="text-red-600">{p.destDaysUntilStockout} days</strong>
                  </p>
                </div>
              </div>

              {/* Explanation & Impact */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <p className="font-bold text-slate-800 mb-0.5">Why Recommended</p>
                  <p className="text-slate-600 leading-relaxed">{p.reason}</p>
                </div>
                <div className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-200/70">
                  <p className="font-bold text-emerald-900 mb-0.5">Expected Impact</p>
                  <p className="text-emerald-800 leading-relaxed">{p.expectedImpact}</p>
                </div>
              </div>

              {/* Action Footer */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                {p.status === 'proposed' ? (
                  <>
                    <div className="flex items-center gap-2 text-xs">
                      <label className="font-semibold text-slate-700">
                        Transfer Quantity ({p.unit}):
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={p.sourceSafeSurplus}
                        value={editedQty}
                        onChange={(e) =>
                          setQtyEdits({
                            ...qtyEdits,
                            [p.id]: Math.max(
                              1,
                              Math.min(p.sourceSafeSurplus, Number(e.target.value))
                            ),
                          })
                        }
                        className="w-20 px-2.5 py-1.5 border border-slate-200 rounded-lg font-bold text-navy-900 text-right"
                      />
                      <span className="text-slate-400">
                        (max safe: {p.sourceSafeSurplus})
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setConfirmAction({ type: 'reject', proposal: p })}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200"
                      >
                        <XCircle className="w-3.5 h-3.5 text-red-500" />
                        Reject
                      </button>
                      <button
                        onClick={() => setConfirmAction({ type: 'approve', proposal: p })}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Approve Transfer
                      </button>
                    </div>
                  </>
                ) : p.status === 'approved' || p.status === 'in_transit' ? (
                  <>
                    <p className="text-xs text-slate-500">
                      Authorised by <strong>{p.approvedBy ?? 'Admin'}</strong> •{' '}
                      {formatDateTime(p.updatedAt)}
                    </p>
                    <button
                      onClick={() => setConfirmAction({ type: 'complete', proposal: p })}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-navy-900 hover:bg-navy-800"
                    >
                      <Truck className="w-3.5 h-3.5" />
                      Confirm Delivery & Update Inventory
                    </button>
                  </>
                ) : (
                  <p className="text-xs text-slate-500">
                    {p.status === 'completed' ? (
                      <span className="text-emerald-700 font-semibold flex items-center gap-1">
                        <PackageCheck className="w-3.5 h-3.5" />
                        Delivered {p.approvedQuantity} {p.unit} on {formatDateTime(p.updatedAt)}
                      </span>
                    ) : (
                      <span>Rejected on {formatDateTime(p.updatedAt)}</span>
                    )}
                  </p>
                )}
              </div>
            </div>
          );
        })}

        {displayedList.length === 0 && (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
            No redistribution records in this category.
          </div>
        )}
        </div>
      </ScrollReveal>

      <ConfirmModal
        open={Boolean(confirmAction)}
        title={
          confirmAction?.type === 'approve'
            ? 'Authorise Medicine Redistribution?'
            : confirmAction?.type === 'complete'
            ? 'Confirm Delivery & Update Stock?'
            : 'Reject Transfer Proposal?'
        }
        message={
          confirmAction
            ? confirmAction.type === 'approve'
              ? `Authorise transferring ${
                  qtyEdits[confirmAction.proposal.id] ??
                  confirmAction.proposal.suggestedQuantity
                } ${confirmAction.proposal.unit} of ${
                  confirmAction.proposal.medicineName
                } from ${confirmAction.proposal.sourceFacilityName} to ${
                  confirmAction.proposal.destinationFacilityName
                }?`
              : confirmAction.type === 'complete'
              ? `Confirming delivery will deduct ${confirmAction.proposal.approvedQuantity} ${confirmAction.proposal.unit} from ${confirmAction.proposal.sourceFacilityName} and add them to ${confirmAction.proposal.destinationFacilityName}.`
              : `Reject this transfer proposal for ${confirmAction.proposal.medicineName}?`
            : ''
        }
        confirmLabel={
          confirmAction?.type === 'approve'
            ? 'Authorise Transfer'
            : confirmAction?.type === 'complete'
            ? 'Confirm & Update Inventory'
            : 'Reject Proposal'
        }
        variant={confirmAction?.type === 'reject' ? 'danger' : 'primary'}
        onConfirm={handleConfirm}
        onCancel={() => setConfirmAction(null)}
      />
    </div>
  );
};
