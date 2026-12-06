import React, { useMemo, useState } from 'react';
import { ArrowRight, Bell, Check, CheckCheck } from 'lucide-react';
import { useMediSync } from '../context/MediSyncContext';
import { SeverityBadge } from '../components/ui/Badges';
import { ScrollReveal } from '../components/ui/ScrollEffects';
import { AlertSeverity } from '../types';
import { formatDateTime } from '../utils/exportUtils';

export const AlertsPage: React.FC = () => {
  const { alerts, markAlertRead, markAllAlertsRead, setActivePage } = useMediSync();
  const [severityFilter, setSeverityFilter] = useState<string>('ALL');
  const [showUnreadOnly, setShowUnreadOnly] = useState(false);

  const filtered = useMemo(() => {
    return alerts.filter((a) => {
      const matchSev =
        severityFilter === 'ALL' || a.severity === (severityFilter as AlertSeverity);
      const matchRead = !showUnreadOnly || !a.read;
      return matchSev && matchRead;
    });
  }, [alerts, severityFilter, showUnreadOnly]);

  const unreadCount = alerts.filter((a) => !a.read).length;

  return (
    <div className="space-y-5">
      {/* Header Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            aria-label="Filter alerts by severity"
            className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
          >
            <option value="ALL">All Severities ({alerts.length})</option>
            <option value="critical">Critical</option>
            <option value="warning">Warning</option>
            <option value="opportunity">Surplus Opportunity</option>
            <option value="info">Procurement Info</option>
          </select>
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={showUnreadOnly}
              onChange={(e) => setShowUnreadOnly(e.target.checked)}
              className="rounded text-teal-600"
            />
            Unread Only ({unreadCount})
          </label>
        </div>

        <button
          onClick={markAllAlertsRead}
          disabled={unreadCount === 0}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-navy-900 hover:bg-navy-800 text-white disabled:opacity-50"
        >
          <CheckCheck className="w-4 h-4" />
          Mark All as Read
        </button>
      </div>

      {/* Alert List */}
      <ScrollReveal variant="fade-up" delayMs={80}>
        <div className="space-y-2.5">
        {filtered.map((a) => (
          <div
            key={a.id}
            className={`rounded-2xl border p-4 shadow-xs transition-colors flex flex-wrap items-center justify-between gap-3 ${
              a.read
                ? 'bg-white border-slate-200 opacity-80'
                : 'bg-white border-l-4 border-l-teal-600 border-slate-200'
            }`}
          >
            <div className="space-y-1 min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <SeverityBadge severity={a.severity} />
                <span className="text-[11px] font-semibold text-slate-500">
                  {a.category}
                </span>
                <span className="text-[11px] text-slate-400">
                  • {formatDateTime(a.timestamp)}
                </span>
              </div>
              <h4 className="text-sm font-bold text-slate-900">{a.title}</h4>
              <p className="text-xs text-slate-600">{a.message}</p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {!a.read && (
                <button
                  onClick={() => markAlertRead(a.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100 border border-slate-200"
                >
                  <Check className="w-3.5 h-3.5" /> Mark Read
                </button>
              )}
              <button
                onClick={() => {
                  markAlertRead(a.id);
                  setActivePage(a.targetPage);
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200"
              >
                Inspect <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}

        {filtered.length === 0 && (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
            <Bell className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            No alerts match your current filter.
          </div>
        )}
        </div>
      </ScrollReveal>
    </div>
  );
};
