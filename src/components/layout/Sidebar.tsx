import React from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeftRight,
  Bell,
  BrainCircuit,
  Building2,
  Clock,
  FileBarChart2,
  LayoutDashboard,
  Package,
  Settings,
  ShoppingCart,
  ShieldCheck,
  X,
} from 'lucide-react';
import { PageId } from '../../types';
import { useMediSync } from '../../context/MediSyncContext';

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onReplayIntro?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  mobileOpen,
  onCloseMobile,
  onReplayIntro,
}) => {
  const {
    activePage,
    setActivePage,
    predictions,
    expiryItems,
    redistributions,
    procurements,
    alerts,
  } = useMediSync();

  const criticalCount = predictions.filter((p) => p.riskLevel === 'Critical').length;
  const expiringCount = expiryItems.filter(
    (e) => e.status === 'Expired' || e.status === 'Expiring <= 7d' || e.status === 'Expiring <= 30d'
  ).length;
  const pendingRedistCount = redistributions.filter((r) => r.status === 'proposed').length;
  const pendingProcCount = procurements.filter((p) => p.status === 'recommended').length;
  const unreadAlerts = alerts.filter((a) => !a.read).length;

  const navItems: {
    id: PageId;
    label: string;
    icon: React.ReactNode;
    badge?: number;
    badgeColor?: string;
  }[] = [
    { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'facilities', label: 'Facilities', icon: <Building2 className="w-4 h-4" /> },
    { id: 'inventory', label: 'Medicine Inventory', icon: <Package className="w-4 h-4" /> },
    {
      id: 'predictions',
      label: 'Shortage Predictions',
      icon: <AlertTriangle className="w-4 h-4" />,
      badge: criticalCount > 0 ? criticalCount : undefined,
      badgeColor: 'bg-red-500 text-white',
    },
    {
      id: 'expiry',
      label: 'Expiry Intelligence',
      icon: <Clock className="w-4 h-4" />,
      badge: expiringCount > 0 ? expiringCount : undefined,
      badgeColor: 'bg-orange-500 text-white',
    },
    {
      id: 'redistribution',
      label: 'Smart Redistribution',
      icon: <ArrowLeftRight className="w-4 h-4" />,
      badge: pendingRedistCount > 0 ? pendingRedistCount : undefined,
      badgeColor: 'bg-teal-500 text-white',
    },
    {
      id: 'procurement',
      label: 'Procurement Planning',
      icon: <ShoppingCart className="w-4 h-4" />,
      badge: pendingProcCount > 0 ? pendingProcCount : undefined,
      badgeColor: 'bg-cyan-500 text-white',
    },
    { id: 'ai-centre', label: 'AI Decision Centre', icon: <BrainCircuit className="w-4 h-4" /> },
    {
      id: 'alerts',
      label: 'Alerts',
      icon: <Bell className="w-4 h-4" />,
      badge: unreadAlerts > 0 ? unreadAlerts : undefined,
      badgeColor: 'bg-red-500 text-white',
    },
    { id: 'reports', label: 'Reports', icon: <FileBarChart2 className="w-4 h-4" /> },
    { id: 'settings', label: 'Settings', icon: <Settings className="w-4 h-4" /> },
  ];

  const handleNav = (id: PageId) => {
    setActivePage(id);
    onCloseMobile();
  };

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 lg:hidden"
          onClick={onCloseMobile}
        />
      )}
      <aside
        className={`no-print fixed lg:static inset-y-0 left-0 z-50 w-64 lg:my-3 lg:ml-3 lg:rounded-3xl bg-white/95 backdrop-blur-xl border border-sky-100/90 text-slate-700 flex flex-col shrink-0 transition-transform duration-200 shadow-sm overflow-hidden ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        {/* Brand Header */}
        <div className="px-5 py-5 border-b border-sky-100 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-sky-500 to-blue-600 flex items-center justify-center shadow-md shadow-sky-500/20">
              <Activity className="w-5 h-5 text-white stroke-[2.5]" />
            </div>
            <div>
              <h1 className="text-base font-extrabold tracking-tight text-slate-900 leading-none">
                Medi<span className="text-sky-600">Vora</span>
              </h1>
              <p className="text-[11px] text-slate-500 mt-1 leading-tight">
                Supply Intelligence Network
              </p>
            </div>
          </div>
          <button
            onClick={onCloseMobile}
            className="lg:hidden text-slate-400 hover:text-slate-700 p-1"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav aria-label="Primary navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleNav(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                  isActive
                    ? 'bg-sky-50 text-sky-700 border border-sky-200 shadow-xs font-semibold'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 border border-transparent'
                }`}
              >
                <span className="flex items-center gap-3 truncate">
                  <span className={isActive ? 'text-sky-600' : 'text-slate-400'}>
                    {item.icon}
                  </span>
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge !== undefined && (
                  <span
                    className={`ml-2 px-1.5 py-0.5 text-[10px] font-bold rounded-full tabular-nums ${item.badgeColor}`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Footer Tagline with Subtle Sky-Blue Wave */}
        <div className="relative p-4 border-t border-sky-100 bg-gradient-to-b from-white to-sky-50/90 space-y-2.5 overflow-hidden">
          <svg
            aria-hidden="true"
            className="absolute bottom-0 left-0 right-0 w-full h-10 text-sky-200/45 pointer-events-none"
            viewBox="0 0 240 40"
            preserveAspectRatio="none"
          >
            <path
              d="M0,22 C60,8 140,36 240,14 L240,40 L0,40 Z"
              fill="currentColor"
            />
          </svg>
          {onReplayIntro && (
            <button
              onClick={onReplayIntro}
              className="relative z-10 w-full py-2 px-3 rounded-xl bg-white hover:bg-sky-50 border border-sky-200 text-xs font-semibold text-sky-700 transition-all text-center shadow-2xs"
            >
              ✦ Replay Cinematic Intro
            </button>
          )}
          <div className="relative z-10 flex items-center gap-2 text-xs font-medium text-sky-700">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>Human-in-the-Loop Active</span>
          </div>
          <p className="relative z-10 text-[11px] text-slate-500 leading-relaxed">
            Predict Shortages. Prevent Waste. Connect Healthcare.
          </p>
        </div>
      </aside>
    </>
  );
};
