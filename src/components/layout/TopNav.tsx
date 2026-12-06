import React from 'react';
import {
  Bell,
  Menu,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  TrendingUp,
  UserCheck,
} from 'lucide-react';
import { useMediSync } from '../../context/MediSyncContext';
import { PageId, UserRole } from '../../types';

const PAGE_TITLES: Record<PageId, { title: string; subtitle: string }> = {
  overview: {
    title: 'Network Supply Intelligence Overview',
    subtitle: 'Real-time visibility across connected healthcare facilities',
  },
  facilities: {
    title: 'Healthcare Facility Management',
    subtitle: 'Monitor facility capacities, health scores, and local stock status',
  },
  inventory: {
    title: 'Medicine Inventory & Batch Control',
    subtitle: 'Track batches, minimum thresholds, and daily consumption',
  },
  predictions: {
    title: 'AI Shortage Prediction Engine',
    subtitle: 'Weighted moving average forecasting & stockout timeline detection',
  },
  expiry: {
    title: 'Medicine Expiry Intelligence',
    subtitle: 'FEFO batch monitoring, wastage prevention, and shelf-life risk',
  },
  redistribution: {
    title: 'Smart Medicine Redistribution Engine',
    subtitle: 'Connect surplus inventory to facilities facing predicted shortages',
  },
  procurement: {
    title: 'Intelligent Procurement Planning',
    subtitle: 'Net-demand purchase recommendations accounting for internal transfers',
  },
  'ai-centre': {
    title: 'AI Decision Intelligence Centre',
    subtitle: 'Explainable recommendations with supporting data and impact analysis',
  },
  alerts: {
    title: 'Alert & Notification Centre',
    subtitle: 'Prioritized clinical supply risks, expiry warnings, and approvals',
  },
  reports: {
    title: 'Reports & Exportable Analytics',
    subtitle: 'CSV exports and print-ready operational intelligence summaries',
  },
  settings: {
    title: 'Platform Settings & Audit Trail',
    subtitle: 'Role-based access simulation, model parameters, and governance logs',
  },
};

export const TopNav: React.FC<{ onOpenMobileMenu: () => void }> = ({
  onOpenMobileMenu,
}) => {
  const {
    activePage,
    setActivePage,
    settings,
    switchRole,
    runAIAnalysis,
    isAnalyzing,
    simulateConsumptionBurst,
    resetDemoData,
    alerts,
    healthScore,
    authUser,
    isBackendConnected,
    openLoginModal,
    logoutBackend,
  } = useMediSync();

  const unreadCount = alerts.filter((a) => !a.read).length;
  const pageInfo = PAGE_TITLES[activePage];
  const [quickSearch, setQuickSearch] = React.useState('');

  const handleQuickSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickSearch.trim()) return;
    setActivePage('inventory');
  };

  return (
    <header className="no-print bg-white/80 backdrop-blur-xl border-b border-sky-100 px-4 lg:px-6 py-3 sticky top-0 z-30">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Left: Hamburger + Title + Search Pill */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={onOpenMobileMenu}
            className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-sky-50"
            aria-label="Open menu"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-bold text-slate-900 truncate">
              {pageInfo.title}
            </h2>
            <p className="text-xs text-slate-500 hidden sm:block truncate">
              {pageInfo.subtitle}
            </p>
          </div>
          <form onSubmit={handleQuickSearch} className="hidden xl:block ml-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={quickSearch}
                onChange={(e) => setQuickSearch(e.target.value)}
                placeholder="Search medicines, facilities..."
                aria-label="Quick search"
                className="pl-8 pr-4 py-1.5 w-56 rounded-full bg-white border border-sky-100 text-xs text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-400/40 shadow-2xs"
              />
            </div>
          </form>
        </div>

        {/* Right: Demo Mode Controls + Role + Alerts */}
        <div className="flex items-center flex-wrap gap-2">
          {/* Health Pill */}
          <div
            className="hidden xl:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700"
            title="Overall Network Inventory Health Score"
          >
            <span
              className={`w-2 h-2 rounded-full ${
                healthScore >= 80
                  ? 'bg-emerald-500'
                  : healthScore >= 60
                  ? 'bg-orange-500'
                  : 'bg-red-500'
              }`}
            />
            Health: {healthScore}/100
          </div>

          {/* Simulate Consumption */}
          <button
            onClick={() => simulateConsumptionBurst(1)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 transition-colors"
            title="Simulate 1 day of medicine consumption across all facilities"
          >
            <TrendingUp className="w-3.5 h-3.5 text-orange-600" />
            <span className="hidden md:inline">Simulate Consumption</span>
            <span className="md:hidden">+1d Usage</span>
          </button>

          {/* Run AI Analysis */}
          <button
            onClick={runAIAnalysis}
            disabled={isAnalyzing}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-bold bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-600 hover:to-blue-700 text-white shadow-sm shadow-sky-500/25 transition-all disabled:opacity-60"
          >
            {isAnalyzing ? (
              <>
                <Sparkles className="w-3.5 h-3.5 animate-spin" />
                Analyzing...
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-current" />
                Run AI Analysis
              </>
            )}
          </button>

          {/* Reset Demo Data */}
          <button
            onClick={resetDemoData}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-slate-200 transition-colors"
            title="Reset Demo Data to baseline"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Reset</span>
          </button>

          {/* Role Switcher */}
          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-2 py-1">
            <UserCheck className="w-3.5 h-3.5 text-navy-700 shrink-0" />
            <select
              value={settings.activeRole}
              onChange={(e) => switchRole(e.target.value as UserRole)}
              className="bg-transparent text-xs font-semibold text-navy-900 focus:outline-none cursor-pointer"
              aria-label="Switch demo role"
            >
              <option value="Admin">Role: Admin</option>
              <option value="Inventory Manager">Role: Inventory Mgr</option>
              <option value="Facility Manager">Role: Facility Mgr</option>
            </select>
          </div>

          {/* Alerts Bell */}
          <button
            onClick={() => setActivePage('alerts')}
            className="relative p-2 rounded-full bg-white text-slate-600 hover:bg-sky-50 border border-sky-100 transition-colors shadow-2xs"
            aria-label="View alerts"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 px-1.5 min-w-[18px] h-[18px] flex items-center justify-center rounded-full bg-red-600 text-white text-[10px] font-bold">
                {unreadCount}
              </span>
            )}
          </button>

          {/* Backend Auth / Demo Mode Pill */}
          {isBackendConnected && authUser ? (
            <button
              onClick={logoutBackend}
              title={`Connected to Backend API as ${authUser.email}. Click to sign out.`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100"
            >
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              {authUser.facilityId ?? 'Network Admin'}
            </button>
          ) : (
            <button
              onClick={openLoginModal}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-sky-50 text-sky-700 border border-sky-200 hover:bg-sky-100"
            >
              Hospital Sign In
            </button>
          )}

          {/* User Avatar Pill */}
          <button
            onClick={() => setActivePage('settings')}
            title={`Signed in as ${settings.userName} (${settings.activeRole})`}
            className="w-8 h-8 rounded-full bg-gradient-to-br from-sky-500 to-blue-600 text-white text-xs font-extrabold flex items-center justify-center shadow-xs"
          >
            {settings.activeRole.charAt(0)}
          </button>
        </div>
      </div>
    </header>
  );
};
