import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BrainCircuit,
  CheckCircle2,
  Info,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { useMediSync } from '../context/MediSyncContext';
import { ScrollReveal } from '../components/ui/ScrollEffects';

export const AIDecisionCentrePage: React.FC = () => {
  const { insights, setActivePage, runAIAnalysis } = useMediSync();
  const [filterType, setFilterType] = useState<string>('ALL');

  const filtered = useMemo(() => {
    if (filterType === 'ALL') return insights;
    return insights.filter((i) => i.actionType === filterType);
  }, [insights, filterType]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-gradient-to-r from-navy-900 to-navy-800 rounded-2xl p-5 text-white flex flex-wrap items-center justify-between gap-4 shadow-sm">
        <div className="flex items-start gap-3 max-w-2xl">
          <div className="p-2.5 rounded-xl bg-teal-500/20 text-teal-300 shrink-0">
            <BrainCircuit className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-base font-bold">
              Explainable AI Decision Intelligence Centre
            </h3>
            <p className="text-xs text-slate-300 mt-1 leading-relaxed">
              Every recommendation is generated locally using transparent weighted moving
              average forecasting, FEFO expiry analysis, and network surplus matching—with
              explicit uncertainty notes and supporting evidence.
            </p>
          </div>
        </div>
        <button
          onClick={runAIAnalysis}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-500 hover:bg-teal-400 text-navy-950 text-xs font-bold transition-colors"
        >
          <Sparkles className="w-4 h-4" />
          Refresh Full Analysis
        </button>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { id: 'ALL', label: `All Decisions (${insights.length})` },
          { id: 'redistribution', label: 'Redistribution' },
          { id: 'expiry', label: 'Expiry Prevention' },
          { id: 'procurement', label: 'Procurement' },
        ].map((f) => (
          <button
            key={f.id}
            onClick={() => setFilterType(f.id)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
              filterType === f.id
                ? 'bg-navy-900 text-white border-navy-900'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Decision Cards */}
      <ScrollReveal variant="fade-up" delayMs={80}>
        <div className="space-y-4">
        {filtered.map((ins) => (
          <div
            key={ins.id}
            className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase ${
                      ins.priority === 'Critical'
                        ? 'bg-red-50 text-red-700 border border-red-200'
                        : 'bg-orange-50 text-orange-700 border border-orange-200'
                    }`}
                  >
                    {ins.priority}
                  </span>
                  <span className="text-xs font-semibold text-teal-700 uppercase">
                    {ins.actionType}
                  </span>
                  <span className="text-xs text-slate-400">
                    • Confidence: {ins.confidence}%
                  </span>
                </div>
                <h4 className="text-base font-bold text-navy-900">{ins.title}</h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  Affected: {ins.affectedFacilities.join(' • ')}
                </p>
              </div>
              <button
                onClick={() => setActivePage(ins.targetPage)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold"
              >
                Open Action Workspace <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Supporting Data */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {ins.supportingData.map((d) => (
                <div
                  key={d.label}
                  className="p-2.5 rounded-xl bg-slate-50 border border-slate-100"
                >
                  <p className="text-[11px] text-slate-500">{d.label}</p>
                  <p className="text-sm font-bold text-slate-900">{d.value}</p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
                <p className="font-bold text-slate-800 flex items-center gap-1.5 mb-1">
                  <ShieldAlert className="w-3.5 h-3.5 text-orange-600" />
                  Risk Explanation
                </p>
                <p className="text-slate-600 leading-relaxed">{ins.riskExplanation}</p>
              </div>
              <div className="p-3.5 rounded-xl bg-teal-50/60 border border-teal-200/70">
                <p className="font-bold text-teal-900 flex items-center gap-1.5 mb-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-teal-600" />
                  Recommended Action & Expected Impact
                </p>
                <p className="text-slate-700 leading-relaxed">{ins.recommendedAction}</p>
                <p className="text-teal-800 font-medium mt-1">{ins.expectedImpact}</p>
              </div>
            </div>

            <div className="flex items-center gap-2 text-[11px] text-slate-500 pt-1">
              <Info className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span>
                <strong>Model Uncertainty Note:</strong> {ins.uncertaintyNote}
              </span>
            </div>
          </div>
        ))}
        </div>
      </ScrollReveal>
    </div>
  );
};
