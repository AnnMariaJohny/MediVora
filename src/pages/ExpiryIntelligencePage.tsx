import React, { useMemo, useState } from 'react';
import {
  AlertOctagon,
  ArrowRight,
  Clock,
  DollarSign,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { useMediSync } from '../context/MediSyncContext';
import { ExpiryBadge, StatCard } from '../components/ui/Badges';
import { ScrollReveal } from '../components/ui/ScrollEffects';
import { ExpiryStatus } from '../types';
import { formatCurrency } from '../utils/exportUtils';

export const ExpiryIntelligencePage: React.FC = () => {
  const { expiryItems, facilities, setActivePage } = useMediSync();
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [facilityFilter, setFacilityFilter] = useState<string>('ALL');
  const [search, setSearch] = useState('');

  const summary = useMemo(() => {
    const expired = expiryItems.filter((i) => i.status === 'Expired');
    const exp7 = expiryItems.filter((i) => i.status === 'Expiring <= 7d');
    const exp30 = expiryItems.filter((i) => i.status === 'Expiring <= 30d');
    const wasteRiskValue = expiryItems
      .filter((i) => i.likelyToExpireUnused)
      .reduce((s, i) => s + i.projectedUnconsumedUnits * i.unitCost, 0);
    return {
      expiredCount: expired.length,
      exp7Count: exp7.length,
      exp30Count: exp30.length,
      wasteRiskValue: Math.round(wasteRiskValue),
    };
  }, [expiryItems]);

  const filtered = useMemo(() => {
    return expiryItems.filter((item) => {
      const q = search.toLowerCase();
      const matchSearch =
        item.medicineName.toLowerCase().includes(q) ||
        item.batchNumber.toLowerCase().includes(q) ||
        item.facilityName.toLowerCase().includes(q);
      const matchStatus =
        statusFilter === 'ALL' || item.status === (statusFilter as ExpiryStatus);
      const matchFac = facilityFilter === 'ALL' || item.facilityId === facilityFilter;
      return matchSearch && matchStatus && matchFac;
    });
  }, [expiryItems, search, statusFilter, facilityFilter]);

  return (
    <div className="space-y-5">
      {/* KPI Row */}
      <ScrollReveal variant="fade-up">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Expired Batches"
          value={summary.expiredCount}
          subtitle="Quarantined — never transfer"
          icon={<AlertOctagon className="w-5 h-5" />}
          accent="red"
        />
        <StatCard
          title="Expiring <= 7 Days"
          value={summary.exp7Count}
          subtitle="Local FEFO priority only"
          icon={<Clock className="w-5 h-5" />}
          accent="orange"
        />
        <StatCard
          title="Expiring <= 30 Days"
          value={summary.exp30Count}
          subtitle="Evaluate redistribution"
          icon={<Clock className="w-5 h-5" />}
          accent="cyan"
        />
        <StatCard
          title="Projected Waste Value"
          value={formatCurrency(summary.wasteRiskValue)}
          subtitle="Unconsumed units before expiry"
          icon={<DollarSign className="w-5 h-5" />}
          accent="navy"
        />
        </div>
      </ScrollReveal>

      {/* Safety Policy Note */}
      <div className="bg-teal-50/70 border border-teal-200 rounded-xl px-4 py-3 flex items-center gap-3 text-xs text-teal-900">
        <ShieldCheck className="w-5 h-5 text-teal-700 shrink-0" />
        <span>
          <strong>Clinical Safety Guardrail:</strong> Expired batches and batches with 7 days or
          less remaining shelf life are automatically blocked from inter-facility redistribution
          recommendations.
        </span>
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search medicine, batch #, facility..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg"
          />
        </div>
        <select
          value={facilityFilter}
          onChange={(e) => setFacilityFilter(e.target.value)}
          className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
        >
          <option value="ALL">All Facilities</option>
          {facilities.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
        >
          <option value="ALL">All Expiry Buckets</option>
          <option value="Expired">Expired</option>
          <option value="Expiring <= 7d">Expiring &lt;= 7d</option>
          <option value="Expiring <= 30d">Expiring &lt;= 30d</option>
          <option value="Expiring <= 60d">Expiring &lt;= 60d</option>
          <option value="Healthy Shelf Life">Healthy Shelf Life</option>
        </select>
      </div>

      {/* Expiry Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                <th className="py-3 px-4">Medicine & Batch</th>
                <th className="py-3 px-4">Facility</th>
                <th className="py-3 px-4 text-right">Qty</th>
                <th className="py-3 px-4">Expiry Date</th>
                <th className="py-3 px-4 text-right">Days Left</th>
                <th className="py-3 px-4">Expiry Status</th>
                <th className="py-3 px-4">Recommended Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filtered.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4">
                    <p className="font-bold text-slate-900">{item.medicineName}</p>
                    <p className="text-xs text-slate-500">
                      Batch {item.batchNumber} • {formatCurrency(item.totalValueAtRisk)}
                    </p>
                  </td>
                  <td className="py-3 px-4 text-xs font-medium text-slate-700">
                    {item.facilityName}
                  </td>
                  <td className="py-3 px-4 text-right font-bold tabular-nums">
                    {item.quantity}{' '}
                    <span className="text-xs font-normal text-slate-500">{item.unit}</span>
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-700">{item.expiryDate}</td>
                  <td className="py-3 px-4 text-right font-bold tabular-nums">
                    <span
                      className={
                        item.daysRemaining <= 0
                          ? 'text-red-700'
                          : item.daysRemaining <= 30
                          ? 'text-orange-600'
                          : 'text-slate-700'
                      }
                    >
                      {item.daysRemaining <= 0
                        ? `${Math.abs(item.daysRemaining)}d ago`
                        : `${item.daysRemaining}d`}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <ExpiryBadge status={item.status} />
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-600 max-w-xs">
                    <p>{item.recommendedAction}</p>
                    {item.eligibleForRedistribution && (
                      <button
                        onClick={() => setActivePage('redistribution')}
                        className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-teal-700 hover:underline"
                      >
                        Check Redistribution <ArrowRight className="w-3 h-3" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
