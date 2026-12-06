import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowDown,
  ArrowLeftRight,
  ArrowRight,
  BrainCircuit,
  Clock,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useMediSync } from '../context/MediSyncContext';
import {
  KineticText,
  ScrollProgressBar,
  ScrollReveal,
} from '../components/ui/ScrollEffects';

interface MedivoraShowcaseProps {
  onEnterDashboard: (targetPage?: 'overview' | 'redistribution' | 'predictions') => void;
}

const PARTICLES = [
  { top: '12%', left: '14%', size: 6, color: 'bg-amber-400', delay: '0s' },
  { top: '22%', left: '82%', size: 5, color: 'bg-teal-400', delay: '1.2s' },
  { top: '38%', left: '25%', size: 4, color: 'bg-amber-300', delay: '2.1s' },
  { top: '55%', left: '78%', size: 7, color: 'bg-amber-400', delay: '0.7s' },
  { top: '68%', left: '18%', size: 5, color: 'bg-teal-400', delay: '1.8s' },
  { top: '80%', left: '66%', size: 4, color: 'bg-amber-200', delay: '2.6s' },
  { top: '18%', left: '54%', size: 4, color: 'bg-teal-300', delay: '0.4s' },
  { top: '72%', left: '42%', size: 6, color: 'bg-amber-400', delay: '1.5s' },
];

export const MedivoraShowcase: React.FC<MedivoraShowcaseProps> = ({
  onEnterDashboard,
}) => {
  const {
    facilities,
    predictions,
    expiryItems,
    redistributions,
    healthScore,
  } = useMediSync();

  const [scrollY, setScrollY] = useState(0);
  const [capsuleBurst, setCapsuleBurst] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setScrollY(y);
      if (y > 60) {
        setCapsuleBurst(true);
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const criticalCount = predictions.filter((p) => p.riskLevel === 'Critical').length;
  const expiringCount = expiryItems.filter(
    (e) => e.status === 'Expiring <= 7d' || e.status === 'Expiring <= 30d'
  ).length;
  const pendingRedist = redistributions.filter((r) => r.status === 'proposed');
  const topProposal = pendingRedist[0];

  // Parallax & capsule separation driven by scroll
  const splitOffset = Math.min(54, scrollY * 0.25);

  return (
    <div className="min-h-screen bg-obsidian-950 text-slate-100 relative overflow-x-hidden selection:bg-amber-500/30 selection:text-amber-200">
      <ScrollProgressBar />

      {/* Top Glass Header */}
      <header className="fixed top-0 left-0 right-0 z-40 backdrop-blur-md bg-obsidian-950/75 border-b border-white/10">
        <div className="max-w-7xl mx-auto px-5 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-400 via-amber-500 to-teal-500 flex items-center justify-center shadow-lg shadow-amber-500/20">
              <Activity className="w-5 h-5 text-obsidian-950 stroke-[2.5]" />
            </div>
            <div>
              <span className="text-lg font-extrabold tracking-tight text-white">
                Medi<span className="text-amber-400">vora</span>
              </span>
              <span className="hidden sm:inline-block ml-2 text-[11px] text-teal-400 font-semibold uppercase tracking-widest">
                Supply Intelligence
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden md:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-xs text-slate-300">
              <span className="w-2 h-2 rounded-full bg-teal-400 animate-pulse" />
              {facilities.length} Facilities Live
            </span>
            <button
              onClick={() => onEnterDashboard('overview')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-400 hover:from-amber-400 hover:to-yellow-300 text-obsidian-950 text-xs font-extrabold shadow-lg shadow-amber-500/20 transition-all"
            >
              Launch Command Dashboard
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Ambient Floating Particles & Flowing Gold/Teal Data Streams */}
      <div aria-hidden="true" className="fixed inset-0 pointer-events-none overflow-hidden">
        {PARTICLES.map((p, idx) => (
          <span
            key={idx}
            className={`absolute rounded-full ${p.color} blur-[1px] animate-particle`}
            style={{
              top: p.top,
              left: p.left,
              width: `${p.size}px`,
              height: `${p.size}px`,
              animationDelay: p.delay,
            }}
          />
        ))}

        {/* Curved Gold & Teal Energy Streams */}
        <svg
          className="absolute inset-0 w-full h-full opacity-35"
          viewBox="0 0 1440 900"
          preserveAspectRatio="none"
        >
          <path
            d="M-100,680 C320,520 680,760 1540,340"
            fill="none"
            stroke="url(#goldStream)"
            strokeWidth="2"
            className="animate-stream-dash"
          />
          <path
            d="M-100,740 C400,590 860,820 1540,420"
            fill="none"
            stroke="url(#tealStream)"
            strokeWidth="2"
            className="animate-stream-dash"
            style={{ animationDuration: '16s' }}
          />
          <defs>
            <linearGradient id="goldStream" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#F59E0B" stopOpacity="0" />
              <stop offset="50%" stopColor="#FBBF24" stopOpacity="0.9" />
              <stop offset="100%" stopColor="#2DD4BF" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="tealStream" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#14B8A6" stopOpacity="0" />
              <stop offset="50%" stopColor="#2DD4BF" stopOpacity="0.85" />
              <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
            </linearGradient>
          </defs>
        </svg>
      </div>

      {/* SECTION 1: HERO WITH 3D GOLD & GLASS CAPSULE + KINETIC WRITING */}
      <section className="relative min-h-screen flex flex-col items-center justify-center px-5 pt-24 pb-16 text-center">
        {/* Radial Glow */}
        <div
          aria-hidden="true"
          className="absolute w-[520px] h-[520px] rounded-full bg-amber-500/10 blur-[120px] pointer-events-none"
        />

        {/* Interactive 3D-Styled Capsule */}
        <button
          type="button"
          onClick={() => setCapsuleBurst((prev) => !prev)}
          aria-label="Toggle capsule energy burst"
          className="group relative mb-8 focus:outline-none cursor-pointer"
        >
          <div className="animate-capsule-float animate-gold-pulse relative flex items-center justify-center">
            {/* Left Gold Half */}
            <div
              className="w-24 h-16 rounded-l-full bg-gradient-to-b from-yellow-300 via-amber-500 to-amber-700 border border-amber-300/60 shadow-inner transition-transform duration-700 ease-out"
              style={{
                transform: capsuleBurst
                  ? `translateX(-${Math.max(22, splitOffset)}px) rotate(-10deg)`
                  : 'translateX(0px)',
              }}
            />
            {/* Energy Core Burst */}
            <div
              className={`absolute w-10 h-10 rounded-full bg-gradient-to-r from-amber-300 via-white to-teal-300 blur-md transition-all duration-700 ${
                capsuleBurst ? 'opacity-95 scale-150' : 'opacity-40 scale-75'
              }`}
            />
            {/* Right Glass Half */}
            <div
              className="w-24 h-16 rounded-r-full bg-gradient-to-b from-white/30 via-slate-300/10 to-teal-400/20 backdrop-blur-md border border-white/30 shadow-inner transition-transform duration-700 ease-out"
              style={{
                transform: capsuleBurst
                  ? `translateX(${Math.max(22, splitOffset)}px) rotate(10deg)`
                  : 'translateX(0px)',
              }}
            />
          </div>
          <span className="mt-3 block text-[11px] font-medium text-amber-300/80 tracking-wider uppercase">
            {capsuleBurst ? 'Intelligence Core Activated' : 'Click or Scroll to Activate Core'}
          </span>
        </button>

        {/* Brand Kinetic Reveal */}
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/5 border border-amber-400/30 text-amber-300 text-xs font-semibold mb-4">
          <Sparkles className="w-3.5 h-3.5" />
          AI-Powered Healthcare Supply Intelligence
        </div>

        <h1 className="text-5xl sm:text-7xl font-black tracking-tight animate-shimmer-gold">
          Medivora
        </h1>

        <KineticText
          as="p"
          text="Predict Shortages. Prevent Waste. Connect Healthcare."
          highlightWords={['Shortages.', 'Waste.', 'Healthcare.']}
          wordDelayMs={90}
          className="mt-4 text-lg sm:text-2xl font-semibold text-slate-200 max-w-2xl"
        />

        <p className="mt-4 text-sm text-slate-400 max-w-xl leading-relaxed">
          Real-time predictive stockout detection, batch-level expiry intelligence, and
          autonomous surplus redistribution across connected medical facilities.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
          <button
            onClick={() => onEnterDashboard('overview')}
            className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-400 hover:from-amber-400 hover:to-yellow-300 text-obsidian-950 text-sm font-extrabold shadow-xl shadow-amber-500/25 transition-all"
          >
            Enter Medivora Platform
            <ArrowRight className="w-4 h-4" />
          </button>
          <a
            href="#story-section"
            className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-slate-200 text-sm font-semibold transition-all"
          >
            Scroll to Explore
            <ArrowDown className="w-4 h-4 text-teal-400 animate-bounce" />
          </a>
        </div>
      </section>

      {/* SECTION 2: SCROLL-TRIGGERED KINETIC STORYTELLING */}
      <section
        id="story-section"
        className="relative py-24 px-5 border-t border-white/10 bg-obsidian-900/60"
      >
        <div className="max-w-4xl mx-auto text-center space-y-6">
          <ScrollReveal variant="fade-up">
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-teal-400">
              The Healthcare Supply Paradox
            </span>
          </ScrollReveal>

          <KineticText
            as="h2"
            text='"Medicines are not always unavailable. Sometimes, they are simply invisible to the facilities that need them."'
            highlightWords={['unavailable.', 'invisible', 'need']}
            wordDelayMs={75}
            className="text-2xl sm:text-4xl font-bold leading-snug text-white"
          />

          <ScrollReveal variant="fade-up" delayMs={250}>
            <p className="text-sm sm:text-base text-slate-400 max-w-2xl mx-auto leading-relaxed">
              While one hospital faces a critical 3-day stockout of life-saving antibiotics
              or epinephrine, a sister facility 2 hours away holds surplus units sitting on
              its shelves. Medivora bridges that visibility gap before a crisis occurs.
            </p>
          </ScrollReveal>
        </div>
      </section>

      {/* SECTION 3: SCROLL-TRIGGERED INTELLIGENCE PILLARS (LIVE DATA) */}
      <section className="relative py-24 px-5 border-t border-white/10">
        <div className="max-w-6xl mx-auto">
          <ScrollReveal variant="fade-up" className="text-center mb-14">
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-amber-400">
              Live Network Intelligence
            </span>
            <h2 className="mt-2 text-3xl sm:text-4xl font-extrabold text-white">
              Three Autonomous Engines. One Unified Network.
            </h2>
          </ScrollReveal>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <ScrollReveal variant="fade-up" delayMs={0}>
              <div className="h-full rounded-2xl bg-obsidian-800/90 border border-white/10 hover:border-amber-400/50 p-6 transition-all flex flex-col justify-between gap-5">
                <div>
                  <div className="w-11 h-11 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center mb-4">
                    <AlertTriangle className="w-5 h-5" />
                  </div>
                  <h3 className="text-lg font-bold text-white">
                    AI Shortage Prediction
                  </h3>
                  <p className="mt-2 text-xs text-slate-400 leading-relaxed">
                    Weighted moving average forecasting across 90 days of consumption
                    detects stockouts before supplier lead times are breached.
                  </p>
                </div>
                <div className="pt-4 border-t border-white/10 flex items-center justify-between">
                  <div>
                    <p className="text-2xl font-black text-amber-400">{criticalCount}</p>
                    <p className="text-[11px] text-slate-400">Critical risks detected</p>
                  </div>
                  <button
                    onClick={() => onEnterDashboard('predictions')}
                    className="text-xs font-bold text-teal-400 hover:text-teal-300 inline-flex items-center gap-1"
                  >
                    Inspect <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </ScrollReveal>

            <ScrollReveal variant="fade-up" delayMs={140}>
              <div className="h-full rounded-2xl bg-obsidian-800/90 border border-white/10 hover:border-teal-400/50 p-6 transition-all flex flex-col justify-between gap-5">
                <div>
                  <div className="w-11 h-11 rounded-xl bg-teal-500/15 text-teal-400 flex items-center justify-center mb-4">
                    <Clock className="w-5 h-5" />
                  </div>
                  <h3 className="text-lg font-bold text-white">
                    Expiry & Waste Prevention
                  </h3>
                  <p className="mt-2 text-xs text-slate-400 leading-relaxed">
                    FEFO batch intelligence identifies doses likely to expire before local
                    consumption and blocks unsafe or expired transfers.
                  </p>
                </div>
                <div className="pt-4 border-t border-white/10 flex items-center justify-between">
                  <div>
                    <p className="text-2xl font-black text-teal-400">{expiringCount}</p>
                    <p className="text-[11px] text-slate-400">Batches expiring &lt;= 30d</p>
                  </div>
                  <button
                    onClick={() => onEnterDashboard('overview')}
                    className="text-xs font-bold text-teal-400 hover:text-teal-300 inline-flex items-center gap-1"
                  >
                    Explore <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </ScrollReveal>

            <ScrollReveal variant="fade-up" delayMs={280}>
              <div className="h-full rounded-2xl bg-obsidian-800/90 border border-white/10 hover:border-amber-400/50 p-6 transition-all flex flex-col justify-between gap-5">
                <div>
                  <div className="w-11 h-11 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center mb-4">
                    <ArrowLeftRight className="w-5 h-5" />
                  </div>
                  <h3 className="text-lg font-bold text-white">
                    Smart Redistribution
                  </h3>
                  <p className="mt-2 text-xs text-slate-400 leading-relaxed">
                    Matches surplus donors to shortage facilities while respecting minimum
                    safety stock, transit hours, and human-in-the-loop approval.
                  </p>
                </div>
                <div className="pt-4 border-t border-white/10 flex items-center justify-between">
                  <div>
                    <p className="text-2xl font-black text-amber-400">
                      {pendingRedist.length}
                    </p>
                    <p className="text-[11px] text-slate-400">Active transfer proposals</p>
                  </div>
                  <button
                    onClick={() => onEnterDashboard('redistribution')}
                    className="text-xs font-bold text-teal-400 hover:text-teal-300 inline-flex items-center gap-1"
                  >
                    Resolve <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* SECTION 4: LIVE INTERACTIVE REDISTRIBUTION PREVIEW */}
      <section className="relative py-24 px-5 border-t border-white/10 bg-obsidian-900/70">
        <div className="max-w-5xl mx-auto">
          <ScrollReveal variant="scale-up">
            <div className="rounded-3xl bg-gradient-to-br from-obsidian-800 via-obsidian-900 to-obsidian-950 border border-amber-400/25 p-6 sm:p-10 shadow-2xl">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
                <div className="flex items-center gap-2.5">
                  <BrainCircuit className="w-5 h-5 text-amber-400" />
                  <span className="text-xs font-bold uppercase tracking-wider text-amber-300">
                    Live Medivora AI Matchmaking
                  </span>
                </div>
                <span className="px-3 py-1 rounded-full bg-teal-500/15 border border-teal-400/30 text-teal-300 text-xs font-bold">
                  Network Health: {healthScore}/100
                </span>
              </div>

              {topProposal ? (
                <div className="space-y-6">
                  <KineticText
                    as="h3"
                    text={`Resolving ${topProposal.medicineName} Shortage in Real Time`}
                    highlightWords={[topProposal.medicineName]}
                    wordDelayMs={60}
                    className="text-xl sm:text-2xl font-extrabold text-white"
                  />

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
                    <div className="p-4 rounded-2xl bg-white/5 border border-teal-400/30">
                      <p className="text-[11px] font-bold uppercase text-teal-400">
                        Surplus Donor
                      </p>
                      <p className="text-sm font-bold text-white mt-1">
                        {topProposal.sourceFacilityName}
                      </p>
                      <p className="text-xs text-slate-300 mt-1">
                        {topProposal.sourceAvailableStock} {topProposal.unit} available (
                        {topProposal.sourceSafeSurplus} safe surplus)
                      </p>
                    </div>

                    <div className="flex flex-col items-center justify-center text-center py-2">
                      <div className="px-4 py-2 rounded-full bg-gradient-to-r from-amber-500 to-teal-500 text-obsidian-950 text-xs font-black shadow-lg">
                        Transfer {topProposal.suggestedQuantity} {topProposal.unit} →
                      </div>
                      <span className="text-[11px] text-slate-400 mt-1.5">
                        Transit ~{topProposal.transportDurationHours} hrs • Batch{' '}
                        {topProposal.batchNumber}
                      </span>
                    </div>

                    <div className="p-4 rounded-2xl bg-white/5 border border-red-400/30">
                      <p className="text-[11px] font-bold uppercase text-red-400">
                        Shortage Receiver
                      </p>
                      <p className="text-sm font-bold text-white mt-1">
                        {topProposal.destinationFacilityName}
                      </p>
                      <p className="text-xs text-slate-300 mt-1">
                        Only {topProposal.destCurrentStock} {topProposal.unit} left (~
                        {topProposal.destDaysUntilStockout}d stockout)
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-slate-300">
                  All active redistribution proposals have been resolved!
                </p>
              )}

              <div className="mt-8 pt-6 border-t border-white/10 flex flex-wrap items-center justify-between gap-4">
                <p className="text-xs text-slate-400 flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-teal-400" />
                  Human-in-the-loop approval & full audit trail enabled
                </p>
                <button
                  onClick={() => onEnterDashboard('overview')}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-teal-500 hover:opacity-95 text-obsidian-950 text-sm font-extrabold shadow-lg transition-all"
                >
                  Open Full Medivora Command Centre
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </ScrollReveal>
        </div>
      </section>
    </div>
  );
};
