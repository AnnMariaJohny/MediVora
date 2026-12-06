import React, { useMemo, useState } from 'react';
import { Download, FileBarChart2, Printer } from 'lucide-react';
import { useMediSync } from '../context/MediSyncContext';
import { ScrollReveal } from '../components/ui/ScrollEffects';
import { exportToCSV, formatCurrency } from '../utils/exportUtils';
import { getUsableStock } from '../engines/forecastingEngine';

type ReportType =
  | 'facility'
  | 'shortage'
  | 'expiry'
  | 'redistribution'
  | 'procurement'
  | 'consumption';

export const ReportsPage: React.FC = () => {
  const {
    facilities,
    inventory,
    predictions,
    expiryItems,
    redistributions,
    procurements,
  } = useMediSync();

  const [reportType, setReportType] = useState<ReportType>('facility');
  const [facilityFilter, setFacilityFilter] = useState('ALL');
  const [daysWindow, setDaysWindow] = useState<7 | 30 | 90>(30);

  const facilityMap = useMemo(
    () => new Map(facilities.map((f) => [f.id, f.name])),
    [facilities]
  );

  const reportData = useMemo(() => {
    const matchFac = (fid: string) => facilityFilter === 'ALL' || fid === facilityFilter;

    if (reportType === 'facility') {
      const headers = ['Facility ID', 'Facility Name', 'Location', 'Type', 'Monitored SKUs', 'Usable Units', 'Critical Shortages'];
      const rows = facilities
        .filter((f) => matchFac(f.id))
        .map((f) => {
          const meds = inventory.filter((m) => m.facilityId === f.id);
          const units = meds.reduce((s, m) => s + getUsableStock(m), 0);
          const crits = predictions.filter(
            (p) => p.facilityId === f.id && p.riskLevel === 'Critical'
          ).length;
          return [f.id, f.name, f.location, f.type, meds.length, units, crits];
        });
      return { title: 'Facility-Wise Inventory Report', headers, rows };
    }

    if (reportType === 'shortage') {
      const headers = ['Medicine', 'Facility', 'Usable Stock', 'WMA Daily Usage', 'Days Left', 'Stockout Date', 'Risk Level'];
      const rows = predictions
        .filter((p) => matchFac(p.facilityId))
        .map((p) => [
          p.medicineName,
          p.facilityName,
          p.usableStock,
          p.weightedDailyConsumption,
          p.daysUntilStockout,
          p.predictedStockoutDate,
          p.riskLevel,
        ]);
      return { title: 'Medicine Shortage Prediction Report', headers, rows };
    }

    if (reportType === 'expiry') {
      const headers = ['Medicine', 'Batch #', 'Facility', 'Quantity', 'Expiry Date', 'Days Left', 'Status', 'Value at Risk'];
      const rows = expiryItems
        .filter((e) => matchFac(e.facilityId))
        .map((e) => [
          e.medicineName,
          e.batchNumber,
          e.facilityName,
          e.quantity,
          e.expiryDate,
          e.daysRemaining,
          e.status,
          formatCurrency(e.totalValueAtRisk),
        ]);
      return { title: 'Medicine Expiry Risk Report', headers, rows };
    }

    if (reportType === 'redistribution') {
      const headers = ['Proposal ID', 'Medicine', 'From', 'To', 'Quantity', 'Transit (hrs)', 'Status'];
      const rows = redistributions
        .filter(
          (r) =>
            facilityFilter === 'ALL' ||
            r.sourceFacilityId === facilityFilter ||
            r.destinationFacilityId === facilityFilter
        )
        .map((r) => [
          r.id,
          r.medicineName,
          r.sourceFacilityName,
          r.destinationFacilityName,
          `${r.approvedQuantity} ${r.unit}`,
          r.transportDurationHours,
          r.status.toUpperCase(),
        ]);
      return { title: 'Smart Medicine Redistribution Report', headers, rows };
    }

    if (reportType === 'procurement') {
      const headers = ['Medicine', 'Facility', 'Current Stock', '30d Demand', 'Recommended Qty', 'Supplier', 'Est. Cost', 'Status'];
      const rows = procurements
        .filter((p) => matchFac(p.facilityId))
        .map((p) => [
          p.medicineName,
          p.facilityName,
          p.currentStock,
          p.expectedDemand30d,
          p.approvedQuantity,
          p.supplier,
          formatCurrency(p.estimatedTotalCost),
          p.status.toUpperCase(),
        ]);
      return { title: 'Intelligent Procurement Report', headers, rows };
    }

    // Historical consumption
    const headers = ['Medicine', 'Facility', `Total (${daysWindow}d)`, 'Daily Avg', 'Unit'];
    const rows = inventory
      .filter((m) => matchFac(m.facilityId))
      .map((m) => {
        const slice = m.history90d.slice(-daysWindow);
        const total = Math.round(slice.reduce((s, r) => s + r.units, 0));
        const avg = (total / Math.max(1, slice.length)).toFixed(1);
        return [m.name, facilityMap.get(m.facilityId) ?? m.facilityId, total, avg, m.unit];
      });
    return { title: `Historical Consumption Report (${daysWindow} Days)`, headers, rows };
  }, [
    reportType,
    facilityFilter,
    daysWindow,
    facilities,
    inventory,
    predictions,
    expiryItems,
    redistributions,
    procurements,
    facilityMap,
  ]);

  const handleExportCSV = () => {
    exportToCSV(
      `medisync-${reportType}-report.csv`,
      reportData.headers,
      reportData.rows
    );
  };

  return (
    <div className="space-y-5">
      {/* Controls */}
      <div className="no-print bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={reportType}
            onChange={(e) => setReportType(e.target.value as ReportType)}
            aria-label="Select report type"
            className="px-3 py-2 text-sm font-semibold border border-slate-200 rounded-lg bg-white text-navy-900"
          >
            <option value="facility">Facility-Wise Inventory Report</option>
            <option value="shortage">Medicine Shortage Report</option>
            <option value="expiry">Expiry Risk Report</option>
            <option value="redistribution">Redistribution Report</option>
            <option value="procurement">Procurement Report</option>
            <option value="consumption">Historical Consumption Report</option>
          </select>

          <select
            value={facilityFilter}
            onChange={(e) => setFacilityFilter(e.target.value)}
            aria-label="Filter report by facility"
            className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
          >
            <option value="ALL">All Facilities</option>
            {facilities.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>

          {reportType === 'consumption' && (
            <select
              value={daysWindow}
              onChange={(e) => setDaysWindow(Number(e.target.value) as 7 | 30 | 90)}
              className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              <option value={7}>Last 7 Days</option>
              <option value={30}>Last 30 Days</option>
              <option value={90}>Last 90 Days</option>
            </select>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200"
          >
            <Printer className="w-4 h-4" />
            Print Report
          </button>
          <button
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-teal-600 hover:bg-teal-700 text-white"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Printable Report Table */}
      <ScrollReveal variant="fade-up" delayMs={80}>
        <div className="print-container bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <FileBarChart2 className="w-5 h-5 text-teal-600" />
            <div>
              <h3 className="text-base font-bold text-navy-900">{reportData.title}</h3>
              <p className="text-xs text-slate-500">
                Generated on {new Date().toLocaleDateString()} • {reportData.rows.length} rows
              </p>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                {reportData.headers.map((h) => (
                  <th key={h} className="py-3 px-4">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {reportData.rows.map((row, rIdx) => (
                <tr key={rIdx} className="hover:bg-slate-50/70">
                  {row.map((cell, cIdx) => (
                    <td key={cIdx} className="py-2.5 px-4 text-xs text-slate-700">
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
              {reportData.rows.length === 0 && (
                <tr>
                  <td
                    colSpan={reportData.headers.length}
                    className="py-8 text-center text-sm text-slate-500"
                  >
                    No records available for this report selection.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        </div>
      </ScrollReveal>
    </div>
  );
};
