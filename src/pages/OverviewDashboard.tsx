import React, { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowRight,
  BrainCircuit,
  Building2,
  Clock,
  HeartPulse,
  Package,
  PackageCheck,
  ShieldAlert,
  ShoppingCart,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useMediSync } from '../context/MediSyncContext';
import { StatCard, RiskBadge, SeverityBadge } from '../components/ui/Badges';
import { KineticText, ScrollReveal } from '../components/ui/ScrollEffects';
import { getUsableStock } from '../engines/forecastingEngine';
import { formatDateTime } from '../utils/exportUtils';

const CATEGORY_COLORS = [
  '#0B1F3A',
  '#0D9488',
  '#0891B2',
  '#2563EB',
  '#4F46E5',
  '#D97706',
  '#059669',
  '#64748B',
];

export const OverviewDashboard: React.FC = () => {
  const {
    facilities,
    inventory,
    predictions,
    expiryItems,
    redistributions,
    procurements,
    insights,
    alerts,
    auditLogs,
    healthScore,
    setActivePage,
    runAIAnalysis,
  } = useMediSync();

  const totalUnits = useMemo(
    () => inventory.reduce((sum, m) => sum + getUsableStock(m), 0),
    [inventory]
  );
  const criticalShortages = predictions.filter((p) => p.riskLevel === 'Critical').length;
  const approachingExpiry = expiryItems.filter(
    (e) => e.status === 'Expiring <= 7d' || e.status === 'Expiring <= 30d' || e.status === 'Expired'
  ).length;
  const pendingRedistributions = redistributions.filter((r) => r.status === 'proposed').length;
  const pendingProcurements = procurements.filter((p) => p.status === 'recommended').length;

  // 1. 30-day consumption trend across network
  const consumptionTrendData = useMemo(() => {
    if (inventory.length === 0) return [];
    const dayMap = new Map<string, number>();
    for (const med of inventory) {
      const last30 = med.history90d.slice(-30);
      for (const rec of last30) {
        dayMap.set(rec.date, (dayMap.get(rec.date) ?? 0) + rec.units);
      }
    }
    return Array.from(dayMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, units]) => ({
        date: date.slice(5),
        units: Math.round(units),
      }));
  }, [inventory]);

  // 2. Shortage prediction risk breakdown
  const riskChartData = useMemo(() => {
    const counts = { Critical: 0, High: 0, Medium: 0, Low: 0, Healthy: 0 };
    for (const p of predictions) counts[p.riskLevel]++;
    return [
      { name: 'Critical', count: counts.Critical, fill: '#DC2626' },
      { name: 'High', count: counts.High, fill: '#EA580C' },
      { name: 'Medium', count: counts.Medium, fill: '#D97706' },
      { name: 'Low', count: counts.Low, fill: '#0891B2' },
      { name: 'Healthy', count: counts.Healthy, fill: '#059669' },
    ];
  }, [predictions]);

  // 3. Inventory distribution by category
  const categoryData = useMemo(() => {
    const map = new Map<string, number>();
    for (const m of inventory) {
      map.set(m.category, (map.get(m.category) ?? 0) + getUsableStock(m));
    }
    return Array.from(map.entries())
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [inventory]);

  // 4. Expiry risk breakdown
  const expiryChartData = useMemo(() => {
    const counts = {
      Expired: 0,
      '<= 7d': 0,
      '<= 30d': 0,
      '<= 60d': 0,
      Healthy: 0,
    };
    for (const item of expiryItems) {
      if (item.status === 'Expired') counts.Expired += item.quantity;
      else if (item.status === 'Expiring <= 7d') counts['<= 7d'] += item.quantity;
      else if (item.status === 'Expiring <= 30d') counts['<= 30d'] += item.quantity;
      else if (item.status === 'Expiring <= 60d') counts['<= 60d'] += item.quantity;
      else counts.Healthy += item.quantity;
    }
    return [
      { bucket: 'Expired', units: counts.Expired, fill: '#991B1B' },
      { bucket: '<= 7d', units: counts['<= 7d'], fill: '#DC2626' },
      { bucket: '<= 30d', units: counts['<= 30d'], fill: '#EA580C' },
      { bucket: '<= 60d', units: counts['<= 60d'], fill: '#D97706' },
      { bucket: 'Healthy', units: counts.Healthy, fill: '#0D9488' },
    ];
  }, [expiryItems]);

  // 5. Facility-wise stock comparison
  const facilityStockData = useMemo(() => {
    return facilities.map((f) => {
      const meds = inventory.filter((m) => m.facilityId === f.id);
      const stock = meds.reduce((s, m) => s + getUsableStock(m), 0);
      const critical = predictions.filter(
        (p) => p.facilityId === f.id && p.riskLevel === 'Critical'
      ).length;
      return {
        name: f.name.split(' ').slice(0, 2).join(' '),
        stock,
        critical,
      };
    });
  }, [facilities, inventory, predictions]);

  const topRedistribution = redistributions.find((r) => r.status === 'proposed');

  return (
    <div className="space-y-6">
      {/* Hero Banner + Live Redistribution Card (2-column reference layout) */}
      <ScrollReveal variant="fade-up">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left 8 cols: Bright Sky-Blue & White Capsule + Hospital Illustration Banner */}
          <div
            className="lg:col-span-8 rounded-3xl p-6 shadow-sm border border-sky-100 relative overflow-hidden flex flex-col sm:flex-row items-center justify-between gap-6"
            style={{
              background:
                'linear-gradient(125deg, #DCEEFF 0%, #F4F9FF 48%, #E1F0FF 100%)',
            }}
          >
            <div className="flex items-center gap-5 relative z-10">
              {/* Blue & White 3D Capsule Card */}
              <div className="hidden sm:flex items-center justify-center w-24 h-24 rounded-2xl bg-white/90 border border-sky-100 shadow-sm shrink-0">
                <div className="flex items-center -rotate-[35deg] scale-75">
                  <div
                    className="w-11 h-8 rounded-l-full"
                    style={{
                      background:
                        'linear-gradient(160deg, #7DD3FC 0%, #0EA5E9 55%, #1D4ED8 100%)',
                      boxShadow: 'inset 0 3px 6px rgba(255,255,255,0.65)',
                    }}
                  />
                  <div
                    className="w-11 h-8 rounded-r-full border border-sky-200"
                    style={{
                      background:
                        'linear-gradient(160deg, #FFFFFF 0%, #E0F2FE 100%)',
                    }}
                  />
                </div>
              </div>

              <div>
                <h3 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
                  Medi<span className="text-sky-600">Vora</span>
                </h3>
                <KineticText
                  as="p"
                  text="Smarter Supply. Healthier Tomorrow."
                  highlightWords={['Smarter', 'Healthier']}
                  wordDelayMs={75}
                  className="mt-1 text-sm sm:text-base font-medium text-slate-600"
                />
                <div className="flex flex-wrap gap-3 mt-3 text-[11px] font-semibold text-slate-600">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-sky-500" />
                    Prevent Shortages
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                    Prevent Waste
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-blue-600" />
                    Connect Healthcare
                  </span>
                </div>
              </div>
            </div>

            {/* Clean Clinical Hospital SVG Illustration */}
            <svg
              aria-hidden="true"
              className="hidden md:block w-44 h-28 shrink-0 relative z-10 opacity-90"
              viewBox="0 0 180 110"
            >
              <rect x="20" y="38" width="44" height="62" rx="4" fill="#DBEAFE" />
              <rect x="64" y="18" width="56" height="82" rx="5" fill="#EFF6FF" stroke="#BAE6FD" strokeWidth="1.5" />
              <rect x="120" y="42" width="40" height="58" rx="4" fill="#DBEAFE" />
              <rect x="82" y="8" width="20" height="16" rx="3" fill="#0EA5E9" />
              <path d="M92,11 v10 M87,16 h10" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" />
              <rect x="74" y="34" width="12" height="10" rx="2" fill="#93C5FD" />
              <rect x="98" y="34" width="12" height="10" rx="2" fill="#93C5FD" />
              <rect x="74" y="52" width="12" height="10" rx="2" fill="#93C5FD" />
              <rect x="98" y="52" width="12" height="10" rx="2" fill="#93C5FD" />
              <rect x="84" y="74" width="16" height="26" rx="2" fill="#38BDF8" />
              <circle cx="15" cy="92" r="10" fill="#A7F3D0" />
              <circle cx="164" cy="92" r="9" fill="#A7F3D0" />
            </svg>
          </div>

          {/* Right 4 cols: Live Redistribution Opportunity Card */}
          <div className="lg:col-span-4 bg-white/95 backdrop-blur-md border border-sky-100 rounded-3xl p-5 shadow-sm flex flex-col justify-between gap-3">
            {topRedistribution ? (
              <>
                <div>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    Live Redistribution Opportunity
                  </span>
                  <p className="mt-3 text-base font-extrabold text-slate-900">
                    {topRedistribution.medicineName} ({topRedistribution.suggestedQuantity}{' '}
                    {topRedistribution.unit})
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {topRedistribution.sourceFacilityName} →{' '}
                    {topRedistribution.destinationFacilityName}
                  </p>
                </div>
                <button
                  onClick={() => setActivePage('redistribution')}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-600 hover:to-blue-700 text-white text-xs font-bold shadow-sm shadow-sky-500/25 transition-all"
                >
                  Resolve Shortage Now <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </>
            ) : (
              <div className="text-xs text-slate-500 my-auto text-center">
                All immediate redistribution opportunities have been resolved.
              </div>
            )}
          </div>
        </div>
      </ScrollReveal>

      {/* 8 Core KPI Cards */}
      <ScrollReveal variant="fade-up" delayMs={80}>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Healthcare Facilities"
          value={facilities.length}
          subtitle="Connected across regional zones"
          icon={<Building2 className="w-5 h-5" />}
          accent="navy"
          onClick={() => setActivePage('facilities')}
        />
        <StatCard
          title="Monitored Medicines"
          value={inventory.length}
          subtitle="Active facility-medicine SKUs"
          icon={<Package className="w-5 h-5" />}
          accent="cyan"
          onClick={() => setActivePage('inventory')}
        />
        <StatCard
          title="Total Usable Units"
          value={totalUnits.toLocaleString()}
          subtitle="Excludes expired batches"
          icon={<PackageCheck className="w-5 h-5" />}
          accent="teal"
          onClick={() => setActivePage('inventory')}
        />
        <StatCard
          title="Critical Shortage Risk"
          value={criticalShortages}
          subtitle="Immediate intervention needed"
          icon={<AlertTriangle className="w-5 h-5" />}
          accent="red"
          onClick={() => setActivePage('predictions')}
        />
        <StatCard
          title="Approaching Expiry"
          value={approachingExpiry}
          subtitle="Expired or <= 30 days shelf life"
          icon={<Clock className="w-5 h-5" />}
          accent="orange"
          onClick={() => setActivePage('expiry')}
        />
        <StatCard
          title="Pending Redistributions"
          value={pendingRedistributions}
          subtitle="Surplus-to-shortage proposals"
          icon={<ArrowLeftRight className="w-5 h-5" />}
          accent="teal"
          onClick={() => setActivePage('redistribution')}
        />
        <StatCard
          title="Procurement Plans"
          value={pendingProcurements}
          subtitle="Net external orders needed"
          icon={<ShoppingCart className="w-5 h-5" />}
          accent="navy"
          onClick={() => setActivePage('procurement')}
        />
        <StatCard
          title="Inventory Health Score"
          value={`${healthScore}/100`}
          subtitle={healthScore >= 75 ? 'Stable network' : 'Attention required'}
          icon={<HeartPulse className="w-5 h-5" />}
          accent={healthScore >= 75 ? 'green' : healthScore >= 55 ? 'orange' : 'red'}
          onClick={runAIAnalysis}
        />
        </div>
      </ScrollReveal>

      {/* Prominent AI INSIGHTS Section */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-teal-600 text-white">
              <BrainCircuit className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-navy-900">
                AI INSIGHTS — Top Supply Chain Risks & Opportunities
              </h3>
              <p className="text-xs text-slate-500">
                Explainable intelligence generated from 90-day consumption, batch expiry, and network surplus
              </p>
            </div>
          </div>
          <button
            onClick={() => setActivePage('ai-centre')}
            className="text-xs font-semibold text-teal-700 hover:text-teal-800 inline-flex items-center gap-1"
          >
            Open AI Decision Centre <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-100">
          {insights.slice(0, 3).map((ins) => (
            <div key={ins.id} className="p-5 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                      ins.priority === 'Critical'
                        ? 'bg-red-50 text-red-700 border border-red-200'
                        : 'bg-orange-50 text-orange-700 border border-orange-200'
                    }`}
                  >
                    {ins.priority}
                  </span>
                  <span className="text-[11px] font-medium text-slate-400">
                    {ins.confidence}% confidence
                  </span>
                </div>
                <h4 className="text-sm font-bold text-slate-900 leading-snug">{ins.title}</h4>
                <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                  {ins.riskExplanation}
                </p>
              </div>
              <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                <span className="text-[11px] font-semibold text-teal-700 truncate max-w-[70%]">
                  {ins.actionType.toUpperCase()}
                </span>
                <button
                  onClick={() => setActivePage(ins.targetPage)}
                  className="text-xs font-semibold text-navy-800 hover:text-teal-700 inline-flex items-center gap-1"
                >
                  Review <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Charts Row 1: Consumption Trends + Shortage Risk */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-navy-900">
                Network Medicine Consumption Trend (Last 30 Days)
              </h3>
              <p className="text-xs text-slate-500">
                Aggregated daily units dispensed across all facilities
              </p>
            </div>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={consumptionTrendData}>
                <defs>
                  <linearGradient id="tealGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0D9488" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#0D9488" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid #E2E8F0',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="units"
                  stroke="#0D9488"
                  strokeWidth={2.5}
                  fill="url(#tealGrad)"
                  name="Units Consumed"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="mb-4">
            <h3 className="text-sm font-bold text-navy-900">Shortage Risk Distribution</h3>
            <p className="text-xs text-slate-500">Monitored SKUs by AI risk classification</p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={riskChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid #E2E8F0',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" name="Medicine Records" radius={[6, 6, 0, 0]}>
                  {riskChartData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Charts Row 2: Category Distribution + Expiry Risk + Facility Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <h3 className="text-sm font-bold text-navy-900 mb-1">
            Inventory by Therapeutic Category
          </h3>
          <p className="text-xs text-slate-500 mb-3">Usable stock units distribution</p>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={categoryData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={45}
                  outerRadius={78}
                  paddingAngle={2}
                >
                  {categoryData.map((_, idx) => (
                    <Cell
                      key={idx}
                      fill={CATEGORY_COLORS[idx % CATEGORY_COLORS.length]}
                    />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid #E2E8F0',
                    fontSize: '12px',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-2 gap-1.5 mt-2">
            {categoryData.slice(0, 6).map((c, idx) => (
              <div key={c.name} className="flex items-center gap-1.5 text-[11px] text-slate-600 truncate">
                <span
                  className="w-2.5 h-2.5 rounded-xs shrink-0"
                  style={{ backgroundColor: CATEGORY_COLORS[idx % CATEGORY_COLORS.length] }}
                />
                <span className="truncate">{c.name}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <h3 className="text-sm font-bold text-navy-900 mb-1">Expiry Risk Profile</h3>
          <p className="text-xs text-slate-500 mb-3">Units grouped by remaining shelf life</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={expiryChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="bucket" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid #E2E8F0',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="units" name="Units" radius={[6, 6, 0, 0]}>
                  {expiryChartData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <h3 className="text-sm font-bold text-navy-900 mb-1">Facility-wise Stock Comparison</h3>
          <p className="text-xs text-slate-500 mb-3">Total usable units per facility</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={facilityStockData} layout="vertical" margin={{ left: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis type="number" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis
                  dataKey="name"
                  type="category"
                  width={95}
                  tick={{ fontSize: 11, fill: '#334155' }}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid #E2E8F0',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="stock" fill="#0B1F3A" name="Usable Units" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom Row: Critical Watchlist + Recent Alerts & Activities */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-navy-900 flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-red-600" />
              Immediate Shortage Watchlist
            </h3>
            <button
              onClick={() => setActivePage('predictions')}
              className="text-xs font-semibold text-teal-700 hover:underline"
            >
              View All
            </button>
          </div>
          <div className="space-y-2.5">
            {predictions.slice(0, 5).map((p) => (
              <div
                key={p.medicineId}
                className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 border border-slate-100"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 truncate">{p.medicineName}</p>
                  <p className="text-[11px] text-slate-500 truncate">{p.facilityName}</p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <div className="text-right">
                    <p className="text-xs font-bold text-slate-800">{p.usableStock} units</p>
                    <p className="text-[11px] text-slate-500">{p.daysUntilStockout}d left</p>
                  </div>
                  <RiskBadge level={p.riskLevel} />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-navy-900">Recent Alerts & Audit Activity</h3>
            <button
              onClick={() => setActivePage('alerts')}
              className="text-xs font-semibold text-teal-700 hover:underline"
            >
              Open Alert Centre
            </button>
          </div>
          <div className="space-y-2.5">
            {alerts.slice(0, 3).map((a) => (
              <div
                key={a.id}
                className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-start justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <SeverityBadge severity={a.severity} />
                    <span className="text-xs font-bold text-slate-800 truncate">{a.title}</span>
                  </div>
                  <p className="text-[11px] text-slate-600 line-clamp-1">{a.message}</p>
                </div>
              </div>
            ))}
            {auditLogs.slice(0, 2).map((log) => (
              <div
                key={log.id}
                className="p-3 rounded-xl bg-white border border-slate-200/70 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-navy-900 truncate">{log.action}</p>
                  <p className="text-[11px] text-slate-500 truncate">{log.details}</p>
                </div>
                <span className="text-[10px] text-slate-400 shrink-0">
                  {formatDateTime(log.timestamp)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
