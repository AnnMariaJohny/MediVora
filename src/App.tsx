import React, { Suspense, lazy, useState } from 'react';
import { MediSyncProvider, useMediSync } from './context/MediSyncContext';
import { Sidebar } from './components/layout/Sidebar';
import { TopNav } from './components/layout/TopNav';
import { AIAnalysisReportModal } from './components/modals/AIAnalysisReportModal';
import { LoginModal } from './components/auth/LoginModal';
import { ScrollProgressBar } from './components/ui/ScrollEffects';
import { CheckCircle2, Info, AlertTriangle, X } from 'lucide-react';

const CinematicIntro = lazy(() =>
  import('./components/intro/CinematicIntro').then((m) => ({
    default: m.CinematicIntro,
  }))
);

const OverviewDashboard = lazy(() =>
  import('./pages/OverviewDashboard').then((m) => ({ default: m.OverviewDashboard }))
);
const FacilitiesPage = lazy(() =>
  import('./pages/FacilitiesPage').then((m) => ({ default: m.FacilitiesPage }))
);
const InventoryPage = lazy(() =>
  import('./pages/InventoryPage').then((m) => ({ default: m.InventoryPage }))
);
const ShortagePredictionsPage = lazy(() =>
  import('./pages/ShortagePredictionsPage').then((m) => ({
    default: m.ShortagePredictionsPage,
  }))
);
const ExpiryIntelligencePage = lazy(() =>
  import('./pages/ExpiryIntelligencePage').then((m) => ({
    default: m.ExpiryIntelligencePage,
  }))
);
const RedistributionPage = lazy(() =>
  import('./pages/RedistributionPage').then((m) => ({ default: m.RedistributionPage }))
);
const ProcurementPage = lazy(() =>
  import('./pages/ProcurementPage').then((m) => ({ default: m.ProcurementPage }))
);
const AIDecisionCentrePage = lazy(() =>
  import('./pages/AIDecisionCentrePage').then((m) => ({
    default: m.AIDecisionCentrePage,
  }))
);
const AlertsPage = lazy(() =>
  import('./pages/AlertsPage').then((m) => ({ default: m.AlertsPage }))
);
const ReportsPage = lazy(() =>
  import('./pages/ReportsPage').then((m) => ({ default: m.ReportsPage }))
);
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);

const PageLoader: React.FC = () => (
  <div className="flex items-center justify-center py-20 text-sm text-slate-500" role="status">
    Loading workspace...
  </div>
);

const AppShell: React.FC = () => {
  const {
    activePage,
    toastMessage,
    clearToast,
    apiLoading,
    apiError,
    retryBackendSync,
  } = useMediSync();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showIntro, setShowIntro] = useState<boolean>(true);

  const handleCompleteIntro = () => {
    setShowIntro(false);
  };

  const renderPage = () => {
    switch (activePage) {
      case 'overview':
        return <OverviewDashboard />;
      case 'facilities':
        return <FacilitiesPage />;
      case 'inventory':
        return <InventoryPage />;
      case 'predictions':
        return <ShortagePredictionsPage />;
      case 'expiry':
        return <ExpiryIntelligencePage />;
      case 'redistribution':
        return <RedistributionPage />;
      case 'procurement':
        return <ProcurementPage />;
      case 'ai-centre':
        return <AIDecisionCentrePage />;
      case 'alerts':
        return <AlertsPage />;
      case 'reports':
        return <ReportsPage />;
      case 'settings':
        return <SettingsPage />;
      default:
        return <OverviewDashboard />;
    }
  };

  if (showIntro) {
    return (
      <Suspense fallback={<div className="h-screen w-screen bg-sky-50" />}>
        <CinematicIntro onComplete={handleCompleteIntro} />
      </Suspense>
    );
  }

  return (
    <div
      className="min-h-screen flex text-slate-900 relative"
      style={{
        background:
          'linear-gradient(135deg, #EEF6FF 0%, #F8FAFC 45%, #E2F1FD 100%)',
      }}
    >
      <ScrollProgressBar />
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:bg-teal-600 focus:text-white focus:rounded-lg focus:text-xs focus:font-bold"
      >
        Skip to main content
      </a>

      <Sidebar
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onReplayIntro={() => {
          setMobileMenuOpen(false);
          setShowIntro(true);
        }}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <TopNav onOpenMobileMenu={() => setMobileMenuOpen(true)} />
        <main
          id="main-content"
          tabIndex={-1}
          key={activePage}
          className="flex-1 p-4 sm:p-6 max-w-[1600px] w-full mx-auto focus:outline-none animate-page-in"
        >
          {apiError && (
            <div className="mb-4 p-3 rounded-2xl bg-red-50 border border-red-200 flex items-center justify-between gap-3 text-xs text-red-700">
              <span>{apiError}</span>
              <button
                onClick={retryBackendSync}
                className="px-3 py-1 rounded-full bg-red-600 text-white font-semibold hover:bg-red-700"
              >
                Retry Sync
              </button>
            </div>
          )}
          {apiLoading && (
            <div className="mb-4 px-4 py-2 rounded-xl bg-sky-50 border border-sky-200 text-xs font-semibold text-sky-700">
              Syncing with MediVora Multi-Hospital Backend API...
            </div>
          )}
          <Suspense fallback={<PageLoader />}>{renderPage()}</Suspense>
        </main>
      </div>

      <AIAnalysisReportModal />
      <LoginModal />

      {/* Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed bottom-5 right-5 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-lg border bg-white border-slate-200 max-w-sm"
        >
          {toastMessage.type === 'success' && (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          )}
          {toastMessage.type === 'info' && (
            <Info className="w-4 h-4 text-teal-600 shrink-0" />
          )}
          {toastMessage.type === 'warning' && (
            <AlertTriangle className="w-4 h-4 text-orange-600 shrink-0" />
          )}
          <span className="text-xs font-semibold text-slate-800">
            {toastMessage.text}
          </span>
          <button
            onClick={clearToast}
            aria-label="Dismiss notification"
            className="text-slate-400 hover:text-slate-600 ml-1"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};

export function App() {
  return (
    <MediSyncProvider>
      <AppShell />
    </MediSyncProvider>
  );
}

export default App;
