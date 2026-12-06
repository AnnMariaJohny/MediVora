import React, { useState } from 'react';
import { Building2, Lock, Mail, ShieldCheck, X } from 'lucide-react';
import { useMediSync } from '../../context/MediSyncContext';

const DEMO_ACCOUNTS = [
  {
    label: 'Network Admin (All 600 Facilities)',
    email: 'admin@medivora.health',
  },
  {
    label: 'Hospital Admin (Metro General FAC-01)',
    email: 'hosp.fac01@medivora.health',
  },
  {
    label: 'Inventory Manager (FAC-01)',
    email: 'inv.fac01@medivora.health',
  },
  {
    label: 'Facility Manager (St. Jude FAC-02)',
    email: 'mgr.fac02@medivora.health',
  },
  {
    label: 'Read-Only Auditor (FAC-01)',
    email: 'auditor@medivora.health',
  },
];

export const LoginModal: React.FC = () => {
  const { loginModalOpen, closeLoginModal, loginToBackend } = useMediSync();
  const [email, setEmail] = useState('admin@medivora.health');
  const [password, setPassword] = useState('MediVora@2026!');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!loginModalOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await loginToBackend(email, password);
      closeLoginModal();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to reach MediVora API server. Ensure backend is running (npm run server:dev).'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="login-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4"
      onKeyDown={(e) => {
        if (e.key === 'Escape') closeLoginModal();
      }}
    >
      <div className="bg-white rounded-3xl border border-sky-100 shadow-2xl max-w-md w-full p-6 space-y-5">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-sky-50 text-sky-600 border border-sky-100">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h3 id="login-modal-title" className="text-lg font-extrabold text-slate-900">
                Hospital Account Sign In
              </h3>
              <p className="text-xs text-slate-500">
                Connect to MediVora Multi-Hospital Backend API
              </p>
            </div>
          </div>
          <button
            onClick={closeLoginModal}
            aria-label="Close sign in dialog"
            className="p-1 text-slate-400 hover:text-slate-600 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Quick-fill Demo Hospital Personas */}
        <div className="space-y-1.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Quick-Fill Hospital Personas (Demo)
          </p>
          <div className="flex flex-wrap gap-1.5">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                onClick={() => {
                  setEmail(acc.email);
                  setPassword('MediVora@2026!');
                }}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors ${
                  email === acc.email
                    ? 'bg-sky-50 text-sky-700 border-sky-300'
                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {acc.label}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Hospital Email
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-sm border border-sky-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-400/40"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-sm border border-sky-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-400/40"
              />
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          <div className="pt-2 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
              <ShieldCheck className="w-3.5 h-3.5 text-sky-600" />
              JWT + Facility Isolation
            </span>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-full bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-600 hover:to-blue-700 text-white text-xs font-bold shadow-sm disabled:opacity-60"
            >
              {submitting ? 'Signing In...' : 'Sign In to Backend'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
