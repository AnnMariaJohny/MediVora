import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Edit3,
  History,
  Layers,
  MinusCircle,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { useMediSync } from '../context/MediSyncContext';
import { MedicineCategory, MedicineRecord, RiskLevel } from '../types';
import { RiskBadge } from '../components/ui/Badges';
import { ScrollReveal } from '../components/ui/ScrollEffects';
import { getUsableStock } from '../engines/forecastingEngine';
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

const CATEGORIES: MedicineCategory[] = [
  'Antibiotics',
  'Cardiovascular',
  'Endocrinology',
  'Critical Care',
  'Analgesics',
  'Respiratory',
  'Antivirals',
  'IV Fluids & Electrolytes',
];

export const InventoryPage: React.FC = () => {
  const {
    facilities,
    inventory,
    predictions,
    selectedFacilityId,
    setSelectedFacilityId,
    addMedicine,
    updateMedicine,
    addBatchToMedicine,
    recordConsumption,
    adjustBatchQuantity,
  } = useMediSync();

  const [search, setSearch] = useState('');
  const [facilityFilter, setFacilityFilter] = useState(selectedFacilityId ?? 'ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  const [showAddMed, setShowAddMed] = useState(false);
  const [editingMed, setEditingMed] = useState<MedicineRecord | null>(null);
  const [batchModalMed, setBatchModalMed] = useState<MedicineRecord | null>(null);
  const [consumeModalMed, setConsumeModalMed] = useState<MedicineRecord | null>(null);
  const [historyModalMed, setHistoryModalMed] = useState<MedicineRecord | null>(null);

  const [consumeUnits, setConsumeUnits] = useState(5);
  const [newBatch, setNewBatch] = useState({
    batchNumber: '',
    quantity: 50,
    expiryDate: '',
    unitCost: 20,
  });

  const [medForm, setMedForm] = useState({
    medicineCode: 'MED-099',
    name: '',
    genericName: '',
    category: 'Antibiotics' as MedicineCategory,
    facilityId: facilities[0]?.id ?? 'FAC-01',
    minStockLevel: 25,
    dailyAvgConsumption: 2.0,
    supplier: 'MedCore Pharma',
    leadTimeDays: 4,
    unit: 'units',
    initialBatchNumber: 'B-NEW-01',
    initialQty: 40,
    initialExpiry: '',
    unitCost: 18,
  });

  useEffect(() => {
    if (selectedFacilityId) {
      setFacilityFilter(selectedFacilityId);
      setSelectedFacilityId(null);
    }
  }, [selectedFacilityId, setSelectedFacilityId]);

  const predMap = useMemo(
    () => new Map(predictions.map((p) => [p.medicineId, p])),
    [predictions]
  );
  const facilityMap = useMemo(
    () => new Map(facilities.map((f) => [f.id, f.name])),
    [facilities]
  );

  const filtered = useMemo(() => {
    return inventory.filter((m) => {
      const q = search.toLowerCase();
      const pred = predMap.get(m.id);
      const matchesSearch =
        m.name.toLowerCase().includes(q) ||
        m.genericName.toLowerCase().includes(q) ||
        m.medicineCode.toLowerCase().includes(q) ||
        m.batches.some((b) => b.batchNumber.toLowerCase().includes(q));
      const matchesFac = facilityFilter === 'ALL' || m.facilityId === facilityFilter;
      const matchesCat = categoryFilter === 'ALL' || m.category === categoryFilter;
      const matchesStatus =
        statusFilter === 'ALL' || (pred && pred.riskLevel === (statusFilter as RiskLevel));
      return matchesSearch && matchesFac && matchesCat && matchesStatus;
    });
  }, [inventory, search, facilityFilter, categoryFilter, statusFilter, predMap]);

  const handleCreateMedicine = (e: React.FormEvent) => {
    e.preventDefault();
    if (!medForm.name.trim()) return;
    const defaultExp = new Date();
    defaultExp.setDate(defaultExp.getDate() + 180);
    addMedicine({
      medicineCode: medForm.medicineCode,
      name: medForm.name,
      genericName: medForm.genericName || medForm.name,
      category: medForm.category,
      facilityId: medForm.facilityId,
      minStockLevel: medForm.minStockLevel,
      dailyAvgConsumption: medForm.dailyAvgConsumption,
      supplier: medForm.supplier,
      leadTimeDays: medForm.leadTimeDays,
      unit: medForm.unit,
      batches: [
        {
          id: `B-${Date.now()}`,
          batchNumber: medForm.initialBatchNumber,
          quantity: medForm.initialQty,
          expiryDate: medForm.initialExpiry || defaultExp.toISOString().split('T')[0],
          receivedDate: new Date().toISOString().split('T')[0],
          unitCost: medForm.unitCost,
        },
      ],
    });
    setShowAddMed(false);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMed) return;
    updateMedicine(editingMed);
    setEditingMed(null);
  };

  const handleAddBatch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!batchModalMed || !newBatch.batchNumber.trim()) return;
    const defaultExp = new Date();
    defaultExp.setDate(defaultExp.getDate() + 180);
    addBatchToMedicine(batchModalMed.id, {
      batchNumber: newBatch.batchNumber,
      quantity: newBatch.quantity,
      expiryDate: newBatch.expiryDate || defaultExp.toISOString().split('T')[0],
      receivedDate: new Date().toISOString().split('T')[0],
      unitCost: newBatch.unitCost,
    });
    setBatchModalMed(null);
  };

  const handleConsume = (e: React.FormEvent) => {
    e.preventDefault();
    if (!consumeModalMed || consumeUnits <= 0) return;
    recordConsumption(consumeModalMed.id, consumeUnits);
    setConsumeModalMed(null);
  };

  return (
    <div className="space-y-5">
      {/* Filters & Actions */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative min-w-[200px] flex-1 max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search medicine, generic, batch..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/30"
            />
          </div>
          <select
            value={facilityFilter}
            onChange={(e) => setFacilityFilter(e.target.value)}
            aria-label="Filter inventory by facility"
            className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-700"
          >
            <option value="ALL">All Facilities</option>
            {facilities.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter inventory by category"
            className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-700"
          >
            <option value="ALL">All Categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter inventory by stock status"
            className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-700"
          >
            <option value="ALL">All Stock Statuses</option>
            <option value="Critical">Critical</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
            <option value="Healthy">Healthy</option>
          </select>
        </div>

        <button
          onClick={() => setShowAddMed(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold bg-navy-900 hover:bg-navy-800 text-white"
        >
          <Plus className="w-4 h-4" />
          Add Medicine
        </button>
      </div>

      {/* Inventory Table */}
      <ScrollReveal variant="fade-up" delayMs={80}>
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                <th className="py-3 px-4">Medicine</th>
                <th className="py-3 px-4">Facility</th>
                <th className="py-3 px-4">Batches & Next Expiry</th>
                <th className="py-3 px-4 text-right">Usable Stock</th>
                <th className="py-3 px-4 text-right">Min Level</th>
                <th className="py-3 px-4 text-right">Avg / Day</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filtered.map((m) => {
                const usable = getUsableStock(m);
                const pred = predMap.get(m.id);
                const nextExpiry = [...m.batches]
                  .filter((b) => b.quantity > 0)
                  .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate))[0];

                return (
                  <tr key={m.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4">
                      <p className="font-bold text-slate-900">{m.name}</p>
                      <p className="text-xs text-slate-500">
                        {m.genericName} • {m.category}
                      </p>
                    </td>
                    <td className="py-3 px-4">
                      <p className="text-xs font-semibold text-slate-800">
                        {facilityMap.get(m.facilityId) ?? m.facilityId}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {m.supplier} ({m.leadTimeDays}d lead)
                      </p>
                    </td>
                    <td className="py-3 px-4">
                      <p className="text-xs font-medium text-slate-800">
                        {m.batches.length} batch(es)
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {nextExpiry
                          ? `${nextExpiry.batchNumber} • Exp ${nextExpiry.expiryDate}`
                          : 'No active batch'}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-right font-bold text-slate-900 tabular-nums">
                      {usable}{' '}
                      <span className="text-xs font-normal text-slate-500">{m.unit}</span>
                    </td>
                    <td className="py-3 px-4 text-right text-slate-600 tabular-nums">
                      {m.minStockLevel}
                    </td>
                    <td className="py-3 px-4 text-right text-slate-700 tabular-nums">
                      {pred?.weightedDailyConsumption ?? m.dailyAvgConsumption}
                    </td>
                    <td className="py-3 px-4">
                      {pred && <RiskBadge level={pred.riskLevel} />}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => {
                            setConsumeModalMed(m);
                            setConsumeUnits(Math.max(1, Math.round(m.dailyAvgConsumption)));
                          }}
                          title="Record Consumption"
                          className="p-1.5 rounded-lg text-orange-600 hover:bg-orange-50"
                        >
                          <MinusCircle className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => {
                            setBatchModalMed(m);
                            setNewBatch({
                              batchNumber: `B-${Math.floor(1000 + Math.random() * 9000)}`,
                              quantity: 40,
                              expiryDate: '',
                              unitCost: m.batches[0]?.unitCost ?? 20,
                            });
                          }}
                          title="Add / Manage Batches"
                          className="p-1.5 rounded-lg text-teal-700 hover:bg-teal-50"
                        >
                          <Layers className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setHistoryModalMed(m)}
                          title="View 90-day History"
                          className="p-1.5 rounded-lg text-navy-700 hover:bg-slate-100"
                        >
                          <History className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setEditingMed(m)}
                          title="Edit Medicine"
                          className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-sm text-slate-500">
                    No medicines match the current filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        </div>
      </ScrollReveal>

      {/* Record Consumption Modal */}
      {consumeModalMed && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleConsume}
            className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-md w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-navy-900 flex items-center gap-2">
                <Activity className="w-4 h-4 text-orange-600" />
                Record Stock Consumption
              </h3>
              <button
                type="button"
                onClick={() => setConsumeModalMed(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-600">
              Logging usage for <strong>{consumeModalMed.name}</strong> at{' '}
              <strong>{facilityMap.get(consumeModalMed.facilityId)}</strong>. Usable stock:{' '}
              {getUsableStock(consumeModalMed)} {consumeModalMed.unit}.
            </p>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Units Consumed ({consumeModalMed.unit})
              </label>
              <input
                type="number"
                min={1}
                max={getUsableStock(consumeModalMed) || 999}
                value={consumeUnits}
                onChange={(e) => setConsumeUnits(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConsumeModalMed(null)}
                className="px-4 py-2 text-xs font-semibold bg-slate-100 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold bg-orange-600 hover:bg-orange-700 text-white rounded-lg"
              >
                Record & Recalculate AI
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Batch Management Modal */}
      {batchModalMed && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-navy-900">
                Batches — {batchModalMed.name}
              </h3>
              <button
                onClick={() => setBatchModalMed(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {batchModalMed.batches.map((b) => (
                <div
                  key={b.id}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs"
                >
                  <div>
                    <p className="font-bold text-slate-800">{b.batchNumber}</p>
                    <p className="text-slate-500">Expires: {b.expiryDate}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={0}
                      defaultValue={b.quantity}
                      onBlur={(e) =>
                        adjustBatchQuantity(batchModalMed.id, b.id, Number(e.target.value))
                      }
                      className="w-20 px-2 py-1 border border-slate-200 rounded bg-white text-right font-semibold"
                    />
                    <span className="text-slate-500">{batchModalMed.unit}</span>
                  </div>
                </div>
              ))}
            </div>
            <form onSubmit={handleAddBatch} className="pt-3 border-t border-slate-200 space-y-3">
              <p className="text-xs font-bold text-slate-700 uppercase">Add New Batch</p>
              <div className="grid grid-cols-3 gap-2">
                <input
                  required
                  placeholder="Batch #"
                  value={newBatch.batchNumber}
                  onChange={(e) =>
                    setNewBatch({ ...newBatch, batchNumber: e.target.value })
                  }
                  className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg"
                />
                <input
                  type="number"
                  min={1}
                  placeholder="Qty"
                  value={newBatch.quantity}
                  onChange={(e) =>
                    setNewBatch({ ...newBatch, quantity: Number(e.target.value) })
                  }
                  className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg"
                />
                <input
                  type="date"
                  value={newBatch.expiryDate}
                  onChange={(e) =>
                    setNewBatch({ ...newBatch, expiryDate: e.target.value })
                  }
                  className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setBatchModalMed(null)}
                  className="px-3 py-1.5 text-xs font-semibold bg-slate-100 rounded-lg"
                >
                  Close
                </button>
                <button
                  type="submit"
                  className="px-3 py-1.5 text-xs font-semibold bg-teal-600 hover:bg-teal-700 text-white rounded-lg"
                >
                  Add Batch
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* History Modal */}
      {historyModalMed && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-2xl w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-navy-900">
                  90-Day Consumption History — {historyModalMed.name}
                </h3>
                <p className="text-xs text-slate-500">
                  {facilityMap.get(historyModalMed.facilityId)}
                </p>
              </div>
              <button
                onClick={() => setHistoryModalMed(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={historyModalMed.history90d.slice(-30)}>
                  <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="units"
                    stroke="#0B1F3A"
                    fill="#0D9488"
                    fillOpacity={0.18}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* Add Medicine Modal */}
      {showAddMed && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleCreateMedicine}
            className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-lg w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-navy-900">Add Medicine Record</h3>
              <button
                type="button"
                onClick={() => setShowAddMed(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input
                required
                placeholder="Medicine Name *"
                value={medForm.name}
                onChange={(e) => setMedForm({ ...medForm, name: e.target.value })}
                className="col-span-2 px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
              <input
                placeholder="Generic Name"
                value={medForm.genericName}
                onChange={(e) => setMedForm({ ...medForm, genericName: e.target.value })}
                className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
              <select
                value={medForm.category}
                onChange={(e) =>
                  setMedForm({ ...medForm, category: e.target.value as MedicineCategory })
                }
                className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <select
                value={medForm.facilityId}
                onChange={(e) => setMedForm({ ...medForm, facilityId: e.target.value })}
                className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                {facilities.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
              <input
                placeholder="Supplier"
                value={medForm.supplier}
                onChange={(e) => setMedForm({ ...medForm, supplier: e.target.value })}
                className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
              <div>
                <label className="text-[11px] text-slate-500">Min Stock Level</label>
                <input
                  type="number"
                  min={1}
                  value={medForm.minStockLevel}
                  onChange={(e) =>
                    setMedForm({ ...medForm, minStockLevel: Number(e.target.value) })
                  }
                  className="w-full px-3 py-1.5 text-sm border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-500">Daily Avg Usage</label>
                <input
                  type="number"
                  step="0.1"
                  min={0.1}
                  value={medForm.dailyAvgConsumption}
                  onChange={(e) =>
                    setMedForm({ ...medForm, dailyAvgConsumption: Number(e.target.value) })
                  }
                  className="w-full px-3 py-1.5 text-sm border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-500">Initial Batch Qty</label>
                <input
                  type="number"
                  min={0}
                  value={medForm.initialQty}
                  onChange={(e) =>
                    setMedForm({ ...medForm, initialQty: Number(e.target.value) })
                  }
                  className="w-full px-3 py-1.5 text-sm border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-500">Lead Time (Days)</label>
                <input
                  type="number"
                  min={1}
                  value={medForm.leadTimeDays}
                  onChange={(e) =>
                    setMedForm({ ...medForm, leadTimeDays: Number(e.target.value) })
                  }
                  className="w-full px-3 py-1.5 text-sm border border-slate-200 rounded-lg"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddMed(false)}
                className="px-4 py-2 text-xs font-semibold bg-slate-100 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold bg-navy-900 text-white rounded-lg"
              >
                Add Medicine
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Medicine Modal */}
      {editingMed && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleSaveEdit}
            className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-md w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-navy-900">
                Edit {editingMed.name}
              </h3>
              <button
                type="button"
                onClick={() => setEditingMed(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Minimum Stock Threshold
                </label>
                <input
                  type="number"
                  min={1}
                  value={editingMed.minStockLevel}
                  onChange={(e) =>
                    setEditingMed({ ...editingMed, minStockLevel: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Supplier Lead Time (Days)
                </label>
                <input
                  type="number"
                  min={1}
                  value={editingMed.leadTimeDays}
                  onChange={(e) =>
                    setEditingMed({ ...editingMed, leadTimeDays: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Supplier
                </label>
                <input
                  value={editingMed.supplier}
                  onChange={(e) =>
                    setEditingMed({ ...editingMed, supplier: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingMed(null)}
                className="px-4 py-2 text-xs font-semibold bg-slate-100 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold bg-navy-900 text-white rounded-lg"
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
