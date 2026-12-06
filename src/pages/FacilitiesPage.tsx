import React, { useMemo, useState } from 'react';
import {
  Building2,
  Edit3,
  ExternalLink,
  MapPin,
  Phone,
  Plus,
  Search,
  User,
  X,
} from 'lucide-react';
import { useMediSync } from '../context/MediSyncContext';
import { ScrollReveal } from '../components/ui/ScrollEffects';
import { Facility, FacilityType } from '../types';
import { getUsableStock } from '../engines/forecastingEngine';

const FACILITY_TYPES: FacilityType[] = [
  'Tertiary Referral Hospital',
  'District General Hospital',
  'Regional Medical Center',
  'Community Health Clinic',
  'Specialty Trauma Center',
];

export const FacilitiesPage: React.FC = () => {
  const {
    facilities,
    inventory,
    predictions,
    addFacility,
    updateFacility,
    setSelectedFacilityId,
    setActivePage,
  } = useMediSync();

  const [search, setSearch] = useState('');
  const [regionFilter, setRegionFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [detailFacility, setDetailFacility] = useState<Facility | null>(null);
  const [editingFacility, setEditingFacility] = useState<Facility | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);

  const [formState, setFormState] = useState({
    name: '',
    location: '',
    region: 'Central Zone',
    type: 'District General Hospital' as FacilityType,
    contactPerson: '',
    contactEmail: '',
    contactPhone: '',
    bedCapacity: 150,
  });

  const regions = useMemo(
    () => Array.from(new Set(facilities.map((f) => f.region))),
    [facilities]
  );

  const facilityStats = useMemo(() => {
    return facilities.map((f) => {
      const meds = inventory.filter((m) => m.facilityId === f.id);
      const totalStock = meds.reduce((s, m) => s + getUsableStock(m), 0);
      const facPreds = predictions.filter((p) => p.facilityId === f.id);
      const criticalCount = facPreds.filter((p) => p.riskLevel === 'Critical').length;
      const highCount = facPreds.filter((p) => p.riskLevel === 'High').length;
      const healthStatus: 'Critical' | 'Warning' | 'Healthy' =
        criticalCount > 0 ? 'Critical' : highCount > 0 ? 'Warning' : 'Healthy';
      return {
        facility: f,
        totalMedicines: meds.length,
        totalStock,
        criticalCount,
        highCount,
        healthStatus,
      };
    });
  }, [facilities, inventory, predictions]);

  const filtered = useMemo(() => {
    return facilityStats.filter((item) => {
      const q = search.toLowerCase();
      const matchesSearch =
        item.facility.name.toLowerCase().includes(q) ||
        item.facility.id.toLowerCase().includes(q) ||
        item.facility.location.toLowerCase().includes(q) ||
        item.facility.contactPerson.toLowerCase().includes(q);
      const matchesRegion =
        regionFilter === 'ALL' || item.facility.region === regionFilter;
      const matchesStatus =
        statusFilter === 'ALL' || item.healthStatus === statusFilter;
      return matchesSearch && matchesRegion && matchesStatus;
    });
  }, [facilityStats, search, regionFilter, statusFilter]);

  const openFacilityInventory = (facilityId: string) => {
    setSelectedFacilityId(facilityId);
    setActivePage('inventory');
  };

  const handleOpenAdd = () => {
    setFormState({
      name: '',
      location: '',
      region: 'Central Zone',
      type: 'District General Hospital',
      contactPerson: '',
      contactEmail: '',
      contactPhone: '',
      bedCapacity: 150,
    });
    setShowAddModal(true);
  };

  const handleOpenEdit = (f: Facility) => {
    setEditingFacility(f);
    setFormState({
      name: f.name,
      location: f.location,
      region: f.region,
      type: f.type,
      contactPerson: f.contactPerson,
      contactEmail: f.contactEmail,
      contactPhone: f.contactPhone,
      bedCapacity: f.bedCapacity,
    });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState.name.trim() || !formState.location.trim()) return;
    if (editingFacility) {
      updateFacility({
        ...editingFacility,
        ...formState,
      });
      setEditingFacility(null);
    } else {
      addFacility(formState);
      setShowAddModal(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Filter & Action Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[260px]">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search facility name, ID, location..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500"
            />
          </div>
          <select
            value={regionFilter}
            onChange={(e) => setRegionFilter(e.target.value)}
            aria-label="Filter facilities by zone"
            className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-700"
          >
            <option value="ALL">All Zones</option>
            {regions.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter facilities by health status"
            className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-700"
          >
            <option value="ALL">All Health Statuses</option>
            <option value="Critical">Critical</option>
            <option value="Warning">Warning</option>
            <option value="Healthy">Healthy</option>
          </select>
        </div>

        <button
          onClick={handleOpenAdd}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold bg-navy-900 hover:bg-navy-800 text-white transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add Facility
        </button>
      </div>

      {/* Facilities Grid */}
      <ScrollReveal variant="fade-up" delayMs={80}>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filtered.map(({ facility, totalMedicines, totalStock, criticalCount, healthStatus }) => (
          <div
            key={facility.id}
            className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between gap-4"
          >
            <div>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="p-2.5 rounded-xl bg-navy-900/5 text-navy-900 shrink-0">
                    <Building2 className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-[11px] font-bold text-teal-700 uppercase tracking-wider">
                      {facility.id} • {facility.type}
                    </span>
                    <h3 className="text-base font-bold text-slate-900 truncate">
                      {facility.name}
                    </h3>
                  </div>
                </div>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border shrink-0 ${
                    healthStatus === 'Critical'
                      ? 'bg-red-50 text-red-700 border-red-200'
                      : healthStatus === 'Warning'
                      ? 'bg-orange-50 text-orange-700 border-orange-200'
                      : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  }`}
                >
                  {healthStatus}
                </span>
              </div>

              <div className="mt-4 space-y-1.5 text-xs text-slate-600">
                <p className="flex items-center gap-2">
                  <MapPin className="w-3.5 h-3.5 text-slate-400" />
                  {facility.location} ({facility.region}) • {facility.bedCapacity} beds
                </p>
                <p className="flex items-center gap-2">
                  <User className="w-3.5 h-3.5 text-slate-400" />
                  {facility.contactPerson}
                </p>
                <p className="flex items-center gap-2">
                  <Phone className="w-3.5 h-3.5 text-slate-400" />
                  {facility.contactPhone}
                </p>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 pt-3 border-t border-slate-100">
                <div className="bg-slate-50 rounded-lg p-2.5 text-center">
                  <p className="text-[11px] text-slate-500">Medicines</p>
                  <p className="text-base font-bold text-slate-900">{totalMedicines}</p>
                </div>
                <div className="bg-slate-50 rounded-lg p-2.5 text-center">
                  <p className="text-[11px] text-slate-500">Usable Stock</p>
                  <p className="text-base font-bold text-teal-700">
                    {totalStock.toLocaleString()}
                  </p>
                </div>
                <div className="bg-slate-50 rounded-lg p-2.5 text-center">
                  <p className="text-[11px] text-slate-500">Critical</p>
                  <p
                    className={`text-base font-bold ${
                      criticalCount > 0 ? 'text-red-600' : 'text-emerald-600'
                    }`}
                  >
                    {criticalCount}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => setDetailFacility(facility)}
                className="text-xs font-semibold text-slate-600 hover:text-navy-900 px-2.5 py-1.5 rounded-lg hover:bg-slate-100"
              >
                Details
              </button>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => handleOpenEdit(facility)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-navy-900 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50"
                >
                  <Edit3 className="w-3.5 h-3.5" /> Edit
                </button>
                <button
                  onClick={() => openFacilityInventory(facility.id)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 px-3 py-1.5 rounded-lg"
                >
                  Inventory <ExternalLink className="w-3 h-3" />
                </button>
              </div>
            </div>
          </div>
        ))}
        </div>
      </ScrollReveal>

      {/* Facility Detail Modal */}
      {detailFacility && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-lg w-full p-6">
            <div className="flex items-start justify-between">
              <div>
                <span className="text-xs font-bold text-teal-700">{detailFacility.id}</span>
                <h3 className="text-lg font-bold text-slate-900">{detailFacility.name}</h3>
                <p className="text-xs text-slate-500">{detailFacility.type}</p>
              </div>
              <button
                onClick={() => setDetailFacility(null)}
                className="p-1 text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="mt-4 space-y-2 text-sm text-slate-700">
              <p>
                <strong>Location:</strong> {detailFacility.location} ({detailFacility.region})
              </p>
              <p>
                <strong>Bed Capacity:</strong> {detailFacility.bedCapacity} beds
              </p>
              <p>
                <strong>Primary Contact:</strong> {detailFacility.contactPerson}
              </p>
              <p>
                <strong>Email:</strong> {detailFacility.contactEmail}
              </p>
              <p>
                <strong>Phone:</strong> {detailFacility.contactPhone}
              </p>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <button
                onClick={() => setDetailFacility(null)}
                className="px-4 py-2 text-xs font-semibold bg-slate-100 hover:bg-slate-200 rounded-lg"
              >
                Close
              </button>
              <button
                onClick={() => {
                  const id = detailFacility.id;
                  setDetailFacility(null);
                  openFacilityInventory(id);
                }}
                className="px-4 py-2 text-xs font-semibold bg-teal-600 hover:bg-teal-700 text-white rounded-lg"
              >
                Open Facility Inventory
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Facility Modal */}
      {(showAddModal || editingFacility) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleSave}
            className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-lg w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-navy-900">
                {editingFacility ? 'Edit Facility Information' : 'Add Healthcare Facility'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setShowAddModal(false);
                  setEditingFacility(null);
                }}
                className="p-1 text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Facility Name *
                </label>
                <input
                  required
                  value={formState.name}
                  onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Location *
                </label>
                <input
                  required
                  value={formState.location}
                  onChange={(e) => setFormState({ ...formState, location: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Zone / Region
                </label>
                <input
                  value={formState.region}
                  onChange={(e) => setFormState({ ...formState, region: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Facility Type
                </label>
                <select
                  value={formState.type}
                  onChange={(e) =>
                    setFormState({ ...formState, type: e.target.value as FacilityType })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                >
                  {FACILITY_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Bed Capacity
                </label>
                <input
                  type="number"
                  min={1}
                  value={formState.bedCapacity}
                  onChange={(e) =>
                    setFormState({ ...formState, bedCapacity: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Contact Person *
                </label>
                <input
                  required
                  value={formState.contactPerson}
                  onChange={(e) =>
                    setFormState({ ...formState, contactPerson: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Contact Phone
                </label>
                <input
                  value={formState.contactPhone}
                  onChange={(e) =>
                    setFormState({ ...formState, contactPhone: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Contact Email
                </label>
                <input
                  type="email"
                  value={formState.contactEmail}
                  onChange={(e) =>
                    setFormState({ ...formState, contactEmail: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowAddModal(false);
                  setEditingFacility(null);
                }}
                className="px-4 py-2 text-sm font-medium bg-slate-100 hover:bg-slate-200 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-sm font-semibold bg-navy-900 hover:bg-navy-800 text-white rounded-lg"
              >
                {editingFacility ? 'Save Changes' : 'Create Facility'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
