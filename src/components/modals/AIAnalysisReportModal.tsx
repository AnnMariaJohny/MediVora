import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BrainCircuit,
  CheckCircle2,
  Clock,
  DollarSign,
  PackageCheck,
  ShoppingCart,
  X,
} from 'lucide-react';
import { useMediSync } from '../../context/MediSyncContext';
import { formatCurrency } from '../../utils/exportUtils';

export const AIAnalysisReportModal: React.FC = () => {
  const { analysisReport, closeAnalysisReport, setActivePage } = useMediSync();
  if (!analysisReport) return null;

  const navigate = (page: Parameters<typeof setActivePage>[0]) => {
    closeAnalysisReport();
    setActivePage(page);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="bg-navy-900 text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-teal-500/20 text-teal-300">
              <BrainCircuit className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-lg font-bold">MediVora — Full Network Analysis Report</h3>
              <p className="text-xs text-slate-300">
                Analyzed {analysisReport.facilitiesAnalyzed} facilities •{' '}
                {analysisReport.medicinesAnalyzed} medicine records •{' '}
                {analysisReport.totalBatchesAnalyzed} active batches
              </p>
            </div>
          </div>
          <button
            onClick={closeAnalysisReport}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-6">
          {/* Summary Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-red-700">
                <AlertTriangle className="w-3.5 h-3.5" /> Critical Shortages
              </div>
              <p className="mt-1 text-2xl font-bold text-red-800">
                {analysisReport.criticalShortages}
              </p>
              <p className="text-[11px] text-red-600">
                +{analysisReport.highRiskShortages} High Risk
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-orange-50 border border-orange-200">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-orange-700">
                <Clock className="w-3.5 h-3.5" /> Expiry Risks
              </div>
              <p className="mt-1 text-2xl font-bold text-orange-800">
                {analysisReport.expiringSoonBatches}
              </p>
              <p className="text-[11px] text-orange-600">
                {analysisReport.expiredBatches} already expired
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-teal-50 border border-teal-200">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-teal-700">
                <PackageCheck className="w-3.5 h-3.5" /> Smart Transfers
              </div>
              <p className="mt-1 text-2xl font-bold text-teal-800">
                {analysisReport.redistributionProposalsGenerated}
              </p>
              <p className="text-[11px] text-teal-600">
                {analysisReport.unitsRedistributable} units reallocatable
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-cyan-50 border border-cyan-200">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-cyan-800">
                <DollarSign className="w-3.5 h-3.5" /> Est. Savings
              </div>
              <p className="mt-1 text-2xl font-bold text-cyan-900">
                {formatCurrency(analysisReport.estimatedCostSavedByRedistribution)}
              </p>
              <p className="text-[11px] text-cyan-700">
                {analysisReport.procurementRecommendations} POs still needed
              </p>
            </div>
          </div>

          {/* Top AI Decisions */}
          <div>
            <h4 className="text-sm font-bold text-slate-900 uppercase tracking-wider mb-3">
              Priority AI Decision Summary
            </h4>
            <div className="space-y-3">
              {analysisReport.topInsights.map((ins) => (
                <div
                  key={ins.id}
                  className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-white transition-colors"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase mb-1 ${
                          ins.priority === 'Critical'
                            ? 'bg-red-100 text-red-700'
                            : 'bg-orange-100 text-orange-700'
                        }`}
                      >
                        {ins.priority} • {ins.actionType}
                      </span>
                      <h5 className="text-sm font-bold text-slate-900">{ins.title}</h5>
                    </div>
                    <button
                      onClick={() => navigate(ins.targetPage)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800 bg-teal-50 px-2.5 py-1 rounded-lg border border-teal-200"
                    >
                      Take Action <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                    {ins.riskExplanation}
                  </p>
                  <p className="mt-1.5 text-xs font-medium text-navy-800">
                    <CheckCircle2 className="w-3.5 h-3.5 inline mr-1 text-teal-600" />
                    {ins.recommendedAction}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-500">
            All recommendations require authorised human approval before execution.
          </p>
          <div className="flex items-center gap-2">
            <button
              onClick={() => navigate('redistribution')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-teal-600 hover:bg-teal-700 text-white"
            >
              Review Redistributions
            </button>
            <button
              onClick={() => navigate('procurement')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-navy-900 hover:bg-navy-800 text-white"
            >
              <ShoppingCart className="w-3.5 h-3.5" />
              Procurement Plan
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
