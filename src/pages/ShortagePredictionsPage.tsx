import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BrainCircuit,
  Calendar,
  Search,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useMediSync } from '../context/MediSyncContext';
import { buildProjectionSeries } from '../engines/forecastingEngine';
import { RiskBadge } from '../components/ui/Badges';
import { ScrollReveal } from '../components/ui/ScrollEffects';
import { RiskLevel } from '../types';

export const ShortagePredictionsPage: React.FC = () => {
  const { predictions, facilities, setActivePage } = useMediSync();

  const [horizon, setHorizon] = useState<7 | 14 | 30>(14);
  const [riskFilter, setRiskFilter] = useState<string>('ALL');
  const [facilityFilter, setFacilityFilter] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [selectedMedId, setSelectedMedId] = useState<string>(
    predictions[0]?.medicineId ?? ''
  );

  const filtered = useMemo(() => {
    return predictions.filter((p) => {
      const q = search.toLowerCase();
      const matchSearch =
        p.medicineName.toLowerCase().includes(q) ||
        p.facilityName.toLowerCase().includes(q);
      const matchRisk = riskFilter === 'ALL' || p.riskLevel === (riskFilter as RiskLevel);
      const matchFac = facilityFilter === 'ALL' || p.facilityId === facilityFilter;
      return matchSearch && matchRisk && matchFac;
    });
  }, [predictions, search, riskFilter, facilityFilter]);

  const activePrediction = useMemo(() => {
    return (
      predictions.find((p) => p.medicineId === selectedMedId) ??
      filtered[0] ??
      predictions[0]
    );
  }, [predictions, filtered, selectedMedId]);

  const projectionData = useMemo(() => {
    if (!activePrediction) return [];
    return buildProjectionSeries(activePrediction, horizon);
  }, [activePrediction, horizon]);

  return (
    <div className="space-y-5">
      {/* Transparent Model Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-teal-50 text-teal-700 shrink-0">
            <BrainCircuit className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-navy-900">
              Weighted Moving Average (WMA) Stockout Forecasting Model
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Forecasted Daily Consumption = <strong>45%</strong> (Last 7d) +{' '}
              <strong>35%</strong> (Days 8–30) + <strong>20%</strong> (Days 31–90). Days
              Until Stockout = Usable Stock / Forecasted Daily Consumption.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-lg">
          {([7, 14, 30] as const).map((d) => (
            <button
              key={d}
              onClick={() => setHorizon(d)}
              className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors ${
                horizon === d
                  ? 'bg-navy-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {d} Days
            </button>
          ))}
        </div>
      </div>

      {/* Interactive Forecasting Chart + Selected Detail */}
      {activePrediction && (
        <ScrollReveal variant="fade-up" delayMs={60}>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-2 mb-4">
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="text-base font-bold text-navy-900">
                    {activePrediction.medicineName}
                  </h4>
                  <RiskBadge level={activePrediction.riskLevel} />
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  {activePrediction.facilityName} • Projected stock trajectory over next{' '}
                  {horizon} days
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-slate-500">Predicted Stockout</p>
                <p className="text-sm font-bold text-red-600 flex items-center justify-end gap-1">
                  <Calendar className="w-3.5 h-3.5" />
                  {activePrediction.predictedStockoutDate} ({activePrediction.daysUntilStockout}d)
                </p>
              </div>
            </div>

            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={projectionData}>
                  <defs>
                    <linearGradient id="projGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0891B2" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#0891B2" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#64748B' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '10px',
                      border: '1px solid #E2E8F0',
                      fontSize: '12px',
                    }}
                  />
                  <ReferenceLine
                    y={activePrediction.minStockLevel}
                    stroke="#DC2626"
                    strokeDasharray="4 4"
                    label={{
                      value: `Min Threshold (${activePrediction.minStockLevel})`,
                      fill: '#DC2626',
                      fontSize: 11,
                      position: 'insideTopRight',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="projectedStock"
                    stroke="#0891B2"
                    strokeWidth={2.5}
                    fill="url(#projGrad)"
                    name="Projected Stock"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Risk Telemetry
                </span>
                <span className="text-xs font-bold text-navy-900 bg-slate-100 px-2.5 py-1 rounded-full">
                  Risk Score: {activePrediction.riskScore}/100
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <p className="text-[11px] text-slate-500">Usable Stock</p>
                  <p className="text-lg font-bold text-slate-900">
                    {activePrediction.usableStock}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <p className="text-[11px] text-slate-500">WMA Daily Usage</p>
                  <p className="text-lg font-bold text-teal-700">
                    {activePrediction.weightedDailyConsumption}/day
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <p className="text-[11px] text-slate-500">Supplier Lead Time</p>
                  <p className="text-sm font-bold text-slate-800">
                    {activePrediction.leadTimeDays} days
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <p className="text-[11px] text-slate-500">Lead-Time Safe?</p>
                  <p
                    className={`text-sm font-bold ${
                      activePrediction.replenishmentArrivesBeforeStockout
                        ? 'text-emerald-600'
                        : 'text-red-600'
                    }`}
                  >
                    {activePrediction.replenishmentArrivesBeforeStockout ? 'Yes' : 'No (Too Late)'}
                  </p>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200/80 text-xs text-slate-700">
                <p className="font-bold text-amber-900 mb-1">AI Prediction Rationale</p>
                <p>{activePrediction.reason}</p>
              </div>

              <div className="p-3 rounded-xl bg-teal-50/70 border border-teal-200/80 text-xs text-slate-700">
                <p className="font-bold text-teal-900 mb-1">Recommended Action</p>
                <p>{activePrediction.recommendedAction}</p>
              </div>
            </div>

            <button
              onClick={() => setActivePage('redistribution')}
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-navy-900 hover:bg-navy-800 text-white text-xs font-bold transition-colors"
            >
              Check Redistribution Options <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          </div>
        </ScrollReveal>
      )}

      {/* Filter Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by medicine or facility..."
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
          value={riskFilter}
          onChange={(e) => setRiskFilter(e.target.value)}
          className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
        >
          <option value="ALL">All Risk Levels</option>
          <option value="Critical">Critical</option>
          <option value="High">High</option>
          <option value="Medium">Medium</option>
          <option value="Low">Low</option>
          <option value="Healthy">Healthy</option>
        </select>
      </div>

      {/* Predictions Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                <th className="py-3 px-4">Medicine & Facility</th>
                <th className="py-3 px-4 text-right">Stock</th>
                <th className="py-3 px-4 text-right">WMA / Day</th>
                <th className="py-3 px-4 text-right">Days Left</th>
                <th className="py-3 px-4">Stockout Date</th>
                <th className="py-3 px-4 text-right">Forecast ({horizon}d)</th>
                <th className="py-3 px-4 text-right">Risk Score</th>
                <th className="py-3 px-4">Risk Level</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filtered.map((p) => {
                const isSelected = activePrediction?.medicineId === p.medicineId;
                const horizonDemand =
                  horizon === 7 ? p.forecast7d : horizon === 14 ? p.forecast14d : p.forecast30d;
                return (
                  <tr
                    key={p.medicineId}
                    onClick={() => setSelectedMedId(p.medicineId)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-teal-50/60' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="py-3 px-4">
                      <p className="font-bold text-slate-900">{p.medicineName}</p>
                      <p className="text-xs text-slate-500">{p.facilityName}</p>
                    </td>
                    <td className="py-3 px-4 text-right font-semibold tabular-nums">
                      {p.usableStock}
                    </td>
                    <td className="py-3 px-4 text-right text-slate-600 tabular-nums">
                      {p.weightedDailyConsumption}
                    </td>
                    <td className="py-3 px-4 text-right font-bold tabular-nums">
                      <span
                        className={
                          p.daysUntilStockout <= p.leadTimeDays
                            ? 'text-red-600'
                            : 'text-slate-800'
                        }
                      >
                        {p.daysUntilStockout}d
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      {p.predictedStockoutDate}
                    </td>
                    <td className="py-3 px-4 text-right text-slate-700 tabular-nums">
                      {horizonDemand}
                    </td>
                    <td className="py-3 px-4 text-right font-bold text-navy-900 tabular-nums">
                      {p.riskScore}
                    </td>
                    <td className="py-3 px-4">
                      <RiskBadge level={p.riskLevel} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
