import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  PackageCheck,
  ShoppingCart,
  Truck,
  XCircle,
} from 'lucide-react';
import { useMediSync } from '../context/MediSyncContext';
import {
  ConfirmModal,
  ProcurementStatusBadge,
  RiskBadge,
} from '../components/ui/Badges';
import { ScrollReveal } from '../components/ui/ScrollEffects';
import { ProcurementProposal } from '../types';
import { formatCurrency } from '../utils/exportUtils';

export const ProcurementPage: React.FC = () => {
  const {
    procurements,
    approveProcurement,
    markProcurementOrdered,
    markProcurementReceived,
    dismissProcurement,
  } = useMediSync();

  const [tab, setTab] = useState<'recommended' | 'active' | 'history'>('recommended');
  const [qtyEdits, setQtyEdits] = useState<Record<string, number>>({});
  const [confirmProp, setConfirmProp] = useState<{
    action: 'approve' | 'order' | 'receive' | 'dismiss';
    item: ProcurementProposal;
  } | null>(null);

  const recommended = useMemo(
    () => procurements.filter((p) => p.status === 'recommended'),
    [procurements]
  );
  const active = useMemo(
    () => procurements.filter((p) => p.status === 'approved' || p.status === 'ordered'),
    [procurements]
  );
  const history = useMemo(
    () => procurements.filter((p) => p.status === 'received' || p.status === 'dismissed'),
    [procurements]
  );

  const list =
    tab === 'recommended' ? recommended : tab === 'active' ? active : history;

  const totalRecommendedCost = recommended.reduce(
    (s, p) => s + (qtyEdits[p.id] ?? p.recommendedQuantity) * p.estimatedUnitCost,
    0
  );

  const handleConfirm = () => {
    if (!confirmProp) return;
    const { action, item } = confirmProp;
    if (action === 'approve') {
      approveProcurement(item.id, qtyEdits[item.id] ?? item.recommendedQuantity);
    } else if (action === 'order') {
      markProcurementOrdered(item.id);
    } else if (action === 'receive') {
      markProcurementReceived(item.id);
    } else {
      dismissProcurement(item.id);
    }
    setConfirmProp(null);
  };

  return (
    <div className="space-y-5">
      {/* Info Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-navy-900">
            Net-Demand Procurement Engine
          </h3>
          <p className="text-xs text-slate-600 mt-0.5">
            Automatically subtracts incoming internal redistributions and pending POs so facilities never over-order when surplus exists in the network.
          </p>
        </div>
        <div className="px-4 py-2 rounded-xl bg-navy-900 text-white text-xs font-bold">
          Est. Pending Plan Total: {formatCurrency(totalRecommendedCost)}
        </div>
      </div>

      {/* Tabs */}
      <div className="inline-flex bg-white border border-slate-200 rounded-xl p-1 shadow-xs">
        <button
          onClick={() => setTab('recommended')}
          className={`px-4 py-2 rounded-lg text-xs font-bold ${
            tab === 'recommended' ? 'bg-navy-900 text-white' : 'text-slate-600'
          }`}
        >
          AI Recommendations ({recommended.length})
        </button>
        <button
          onClick={() => setTab('active')}
          className={`px-4 py-2 rounded-lg text-xs font-bold ${
            tab === 'active' ? 'bg-navy-900 text-white' : 'text-slate-600'
          }`}
        >
          Approved & Ordered ({active.length})
        </button>
        <button
          onClick={() => setTab('history')}
          className={`px-4 py-2 rounded-lg text-xs font-bold ${
            tab === 'history' ? 'bg-navy-900 text-white' : 'text-slate-600'
          }`}
        >
          Completed / Dismissed ({history.length})
        </button>
      </div>

      {/* Cards */}
      <ScrollReveal variant="fade-up" delayMs={80}>
        <div className="space-y-3">
        {list.map((p) => {
          const editedQty = qtyEdits[p.id] ?? p.recommendedQuantity;
          return (
            <div
              key={p.id}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <RiskBadge level={p.urgency} />
                    <ProcurementStatusBadge status={p.status} />
                    <span className="text-xs font-medium text-slate-500">
                      Supplier: <strong>{p.supplier}</strong> ({p.leadTimeDays}d lead)
                    </span>
                  </div>
                  <h4 className="mt-1.5 text-base font-bold text-navy-900">
                    {p.medicineName} — {p.facilityName}
                  </h4>
                </div>
                <div className="text-right">
                  <p className="text-xs text-slate-500">Estimated PO Value</p>
                  <p className="text-base font-bold text-navy-900">
                    {formatCurrency(
                      (p.status === 'recommended' ? editedQty : p.approvedQuantity) *
                        p.estimatedUnitCost
                    )}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                  <p className="text-slate-500">Current Stock</p>
                  <p className="font-bold text-slate-900">
                    {p.currentStock} {p.unit}
                  </p>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                  <p className="text-slate-500">30d Forecast Demand</p>
                  <p className="font-bold text-slate-900">
                    {p.expectedDemand30d} {p.unit}
                  </p>
                </div>
                <div className="p-2.5 rounded-lg bg-teal-50/70 border border-teal-100">
                  <p className="text-teal-800">Incoming Transfers</p>
                  <p className="font-bold text-teal-900">
                    +{p.incomingTransferUnits} {p.unit}
                  </p>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                  <p className="text-slate-500">Safety Stock</p>
                  <p className="font-bold text-slate-900">
                    {p.safetyStock} {p.unit}
                  </p>
                </div>
              </div>

              <p className="text-xs text-slate-600 bg-slate-50 p-3 rounded-xl border border-slate-100">
                <strong>Rationale:</strong> {p.reason}
              </p>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                {p.status === 'recommended' && (
                  <>
                    <div className="flex items-center gap-2 text-xs">
                      <label className="font-semibold text-slate-700">
                        Order Qty ({p.unit}):
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={editedQty}
                        onChange={(e) =>
                          setQtyEdits({
                            ...qtyEdits,
                            [p.id]: Math.max(1, Number(e.target.value)),
                          })
                        }
                        className="w-24 px-2.5 py-1.5 border border-slate-200 rounded-lg font-bold text-right"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setConfirmProp({ action: 'dismiss', item: p })}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700"
                      >
                        <XCircle className="w-3.5 h-3.5 text-slate-500" />
                        Dismiss
                      </button>
                      <button
                        onClick={() => setConfirmProp({ action: 'approve', item: p })}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-navy-900 hover:bg-navy-800 text-white"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Approve Proposal
                      </button>
                    </div>
                  </>
                )}

                {p.status === 'approved' && (
                  <div className="w-full flex items-center justify-between">
                    <span className="text-xs text-slate-500">
                      Approved: {p.approvedQuantity} {p.unit} by {p.approvedBy}
                    </span>
                    <button
                      onClick={() => setConfirmProp({ action: 'order', item: p })}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-teal-600 hover:bg-teal-700 text-white"
                    >
                      <ShoppingCart className="w-3.5 h-3.5" />
                      Mark Order as Placed
                    </button>
                  </div>
                )}

                {p.status === 'ordered' && (
                  <div className="w-full flex items-center justify-between">
                    <span className="text-xs text-indigo-700 font-semibold flex items-center gap-1">
                      <Truck className="w-3.5 h-3.5" /> PO Placed with {p.supplier} (
                      {p.approvedQuantity} {p.unit})
                    </span>
                    <button
                      onClick={() => setConfirmProp({ action: 'receive', item: p })}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white"
                    >
                      <PackageCheck className="w-3.5 h-3.5" />
                      Mark Received into Stock
                    </button>
                  </div>
                )}

                {(p.status === 'received' || p.status === 'dismissed') && (
                  <span className="text-xs text-slate-500">
                    Status: <strong className="uppercase">{p.status}</strong> ({p.approvedQuantity}{' '}
                    {p.unit})
                  </span>
                )}
              </div>
            </div>
          );
        })}

        {list.length === 0 && (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
            No procurement items in this view.
          </div>
        )}
        </div>
      </ScrollReveal>

      <ConfirmModal
        open={Boolean(confirmProp)}
        title="Confirm Procurement Action"
        message={
          confirmProp
            ? `Proceed with "${confirmProp.action.toUpperCase()}" for ${
                confirmProp.item.medicineName
              } at ${confirmProp.item.facilityName}?`
            : ''
        }
        confirmLabel="Confirm"
        variant={confirmProp?.action === 'dismiss' ? 'danger' : 'primary'}
        onConfirm={handleConfirm}
        onCancel={() => setConfirmProp(null)}
      />
    </div>
  );
};
