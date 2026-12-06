import React from 'react';
import { History, RotateCcw, Shield, Sliders, UserCheck } from 'lucide-react';
import { useMediSync } from '../context/MediSyncContext';
import { ScrollReveal } from '../components/ui/ScrollEffects';
import { UserRole } from '../types';
import { formatDateTime } from '../utils/exportUtils';

export const SettingsPage: React.FC = () => {
  const {
    settings,
    switchRole,
    updateSettings,
    auditLogs,
    resetDemoData,
    authUser,
    isBackendConnected,
    openLoginModal,
    simulateNetworkScale,
    facilities,
  } = useMediSync();

  const roles: { role: UserRole; desc: string }[] = [
    {
      role: 'Admin',
      desc: 'Full network visibility, facility management, transfer authorisation, and procurement approval.',
    },
    {
      role: 'Inventory Manager',
      desc: 'Manage batches, log consumption, review expiry risks, and prepare redistribution/procurement plans.',
    },
    {
      role: 'Facility Manager',
      desc: 'Monitor local facility stock, view shortage predictions, and request network transfers.',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Role Simulation & Responsible Operation */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex items-center gap-2.5">
            <UserCheck className="w-5 h-5 text-teal-600" />
            <div>
              <h3 className="text-sm font-bold text-navy-900">
                Role-Based Demonstration Access
              </h3>
              <p className="text-xs text-slate-500">
                Switch active persona for audit logging and governance demonstration
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            {roles.map((r) => {
              const active = settings.activeRole === r.role;
              return (
                <button
                  key={r.role}
                  onClick={() => switchRole(r.role)}
                  className={`w-full text-left p-3.5 rounded-xl border transition-all ${
                    active
                      ? 'bg-teal-50/70 border-teal-500 ring-1 ring-teal-500/30'
                      : 'bg-slate-50 border-slate-200 hover:bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-navy-900">{r.role}</span>
                    {active && (
                      <span className="text-[11px] font-bold text-teal-700 uppercase">
                        Active
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-600 mt-1">{r.desc}</p>
                </button>
              );
            })}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex items-center gap-2.5">
            <Sliders className="w-5 h-5 text-navy-800" />
            <div>
              <h3 className="text-sm font-bold text-navy-900">
                Engine Parameters & Demo Controls
              </h3>
              <p className="text-xs text-slate-500">
                Configure expiry monitoring window and reset LocalStorage state
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Expiry Warning Window (Days): <strong>{settings.expiryWarningDays}d</strong>
              </label>
              <input
                type="range"
                min={30}
                max={90}
                step={5}
                value={settings.expiryWarningDays}
                onChange={(e) =>
                  updateSettings({ expiryWarningDays: Number(e.target.value) })
                }
                className="w-full accent-teal-600"
              />
            </div>

            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1">
              <p className="font-bold flex items-center gap-1.5">
                <Shield className="w-4 h-4" /> Responsible Operation Notice
              </p>
              <p>
                MediVora is a demonstration intelligence platform. It never executes
                real-world medicine transfers or purchase orders automatically—every
                proposal requires explicit human-in-the-loop approval.
              </p>
            </div>

            <button
              onClick={resetDemoData}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold border border-slate-200"
            >
              <RotateCcw className="w-4 h-4" />
              Reset All Demo Data to Baseline
            </button>

            <div className="pt-3 border-t border-slate-200 space-y-2">
              <p className="text-xs font-bold text-slate-800">
                Multi-Hospital Scale Simulation (Current: {facilities.length} facilities)
              </p>
              <p className="text-[11px] text-slate-500">
                {isBackendConnected && authUser?.role === 'NETWORK_ADMIN'
                  ? 'Connected as Network Admin — benchmark 100, 300, or 600 facilities on the live backend:'
                  : 'Sign in as Network Admin (admin@medivora.health) to run live 100/300/600-hospital backend benchmarks.'}
              </p>
              <div className="flex flex-wrap gap-2">
                {([6, 100, 300, 600] as const).map((count) => (
                  <button
                    key={count}
                    onClick={() =>
                      isBackendConnected ? simulateNetworkScale(count) : openLoginModal()
                    }
                    className="px-3 py-1.5 rounded-lg text-xs font-bold bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200"
                  >
                    {count} Facilities
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Audit Trail */}
      <ScrollReveal variant="fade-up" delayMs={80}>
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2">
          <History className="w-4 h-4 text-navy-800" />
          <h3 className="text-sm font-bold text-navy-900">
            System Governance & Audit Trail ({auditLogs.length} entries)
          </h3>
        </div>
        <div className="overflow-x-auto max-h-96 overflow-y-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase">
                <th className="py-2.5 px-4">Timestamp</th>
                <th className="py-2.5 px-4">Actor & Role</th>
                <th className="py-2.5 px-4">Category</th>
                <th className="py-2.5 px-4">Action</th>
                <th className="py-2.5 px-4">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {auditLogs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50">
                  <td className="py-2.5 px-4 text-slate-500 whitespace-nowrap">
                    {formatDateTime(log.timestamp)}
                  </td>
                  <td className="py-2.5 px-4 font-semibold text-slate-800">
                    {log.actorName}{' '}
                    <span className="text-slate-400 font-normal">({log.actorRole})</span>
                  </td>
                  <td className="py-2.5 px-4">
                    <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium">
                      {log.category}
                    </span>
                  </td>
                  <td className="py-2.5 px-4 font-bold text-navy-900">{log.action}</td>
                  <td className="py-2.5 px-4 text-slate-600">{log.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </div>
      </ScrollReveal>
    </div>
  );
};
