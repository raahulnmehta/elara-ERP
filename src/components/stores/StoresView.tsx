import React, { useState } from 'react';
import {
  Store as StoreIcon,
  Plus,
  Building2,
  MapPin,
  Phone,
  Mail,
  UserCheck,
  Target,
  Edit2,
  Search,
  CheckCircle,
  XCircle,
  TrendingUp,
  Receipt,
  Users,
} from 'lucide-react';
import { Store, Booking, Employee, Lead } from '../../types/erp';
import { formatCompactINR, formatINR, rupeesToPaise } from '../../utils/formatters';
import { Modal, StatCard } from '../common/UIComponents';
import { saveStore } from '../../services/erpDataService';
import { auth } from '../../firebase/config';

interface StoresViewProps {
  stores: Store[];
  bookings: Booking[];
  employees?: Employee[];
  leads?: Lead[];
}

export function StoresView({ stores, bookings, employees = [], leads = [] }: StoresViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingStore, setEditingStore] = useState<Store | null>(null);

  // Form Fields
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [managerName, setManagerName] = useState('');
  const [monthlyTargetRupees, setMonthlyTargetRupees] = useState('15000000');
  const [active, setActive] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const openCreateModal = () => {
    setEditingStore(null);
    const nextNum = stores.length + 1;
    setCode(`EL-EXP-${String(nextNum).padStart(2, '0')}`);
    setName('');
    setCity('Bengaluru');
    setAddress('');
    setPhone('+91 80 ');
    setEmail('experience@elaraliving.in');
    setManagerName(employees.find((e) => e.role === 'store_manager')?.fullName || '');
    setMonthlyTargetRupees('15000000'); // ₹1.5 Cr
    setActive(true);
    setIsModalOpen(true);
  };

  const openEditModal = (s: Store) => {
    setEditingStore(s);
    setCode(s.code);
    setName(s.name);
    setCity(s.city);
    setAddress(s.address);
    setPhone(s.phone);
    setEmail(s.email);
    setManagerName(s.managerName || '');
    setMonthlyTargetRupees(String((s.monthlyTargetPaise || 0) / 100));
    setActive(s.active !== false);
    setIsModalOpen(true);
  };

  const handleToggleActive = async (s: Store) => {
    try {
      const updated: Store = {
        ...s,
        active: !s.active,
        updatedAt: new Date().toISOString(),
      };
      await saveStore(updated, false);
    } catch (err: any) {
      alert(`Failed to update status: ${err.message}`);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !code.trim() || !city.trim() || !address.trim()) {
      alert('Store Code, Store Name, City and Full Address are required.');
      return;
    }

    setIsSaving(true);
    try {
      const now = new Date().toISOString();
      const userEmail = auth.currentUser?.email || 'admin@elaraliving.in';
      const targetPaise = rupeesToPaise(monthlyTargetRupees);

      if (editingStore) {
        const updated: Store = {
          ...editingStore,
          code: code.trim(),
          name: name.trim(),
          city: city.trim(),
          address: address.trim(),
          phone: phone.trim(),
          email: email.trim().toLowerCase(),
          managerName: managerName.trim(),
          monthlyTargetPaise: targetPaise,
          active,
          updatedAt: now,
        };
        await saveStore(updated, false);
      } else {
        const newStoreId = `store_${Date.now()}`;
        const newStore: Store = {
          id: newStoreId,
          code: code.trim(),
          name: name.trim(),
          city: city.trim(),
          address: address.trim(),
          phone: phone.trim(),
          email: email.trim().toLowerCase(),
          managerName: managerName.trim(),
          active,
          monthlyTargetPaise: targetPaise,
          createdAt: now,
          updatedAt: now,
          createdBy: userEmail,
        };
        await saveStore(newStore, true);
      }
      setIsModalOpen(false);
    } catch (err: any) {
      alert(err.message);
    } finally {
      setIsSaving(false);
    }
  };

  // Filtered stores
  const filtered = stores.filter((s) => {
    if (statusFilter === 'active' && s.active === false) return false;
    if (statusFilter === 'inactive' && s.active !== false) return false;

    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      const matchName = s.name.toLowerCase().includes(q);
      const matchCode = s.code.toLowerCase().includes(q);
      const matchCity = s.city.toLowerCase().includes(q);
      const matchManager = s.managerName?.toLowerCase().includes(q);
      if (!matchName && !matchCode && !matchCity && !matchManager) return false;
    }
    return true;
  });

  const totalStores = stores.length;
  const activeStores = stores.filter((s) => s.active !== false).length;
  const totalNetworkTargetPaise = stores.reduce((sum, s) => sum + (s.monthlyTargetPaise || 0), 0);

  return (
    <div className="space-y-6">
      {/* Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          title="Experience Centres Network"
          value={String(totalStores)}
          subtitle={`${activeStores} actively welcoming clients`}
          icon={Building2}
          badgeText="Pan India"
          badgeColor="blue"
        />
        <StatCard
          title="Network Monthly Target"
          value={formatCompactINR(totalNetworkTargetPaise)}
          subtitle="Combined sales target across centres"
          icon={Target}
          badgeText="AOP Target"
          badgeColor="amber"
        />
        <StatCard
          title="Active Cities"
          value={String(new Set(stores.map((s) => s.city)).size)}
          subtitle={Array.from(new Set(stores.map((s) => s.city))).join(', ')}
          icon={MapPin}
          badgeText="Presence"
          badgeColor="emerald"
        />
      </div>

      {/* Top Filter and Actions Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative min-w-[240px] flex-1 sm:flex-initial">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search experience centres by name, code, city..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden focus:border-amber-500 font-medium"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            aria-label="Filter stores by active status"
            className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-hidden text-slate-700 font-medium"
          >
            <option value="all">All Centres ({stores.length})</option>
            <option value="active">Active Only ({activeStores})</option>
            <option value="inactive">Inactive Only ({totalStores - activeStores})</option>
          </select>
        </div>

        <button
          onClick={openCreateModal}
          className="flex items-center justify-center gap-1.5 px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-lg transition-colors shadow-xs shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Add Experience Centre</span>
        </button>
      </div>

      {/* Grid of Store Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.map((s) => {
          const storeBookings = bookings.filter((b) => b.storeId === s.id && b.status !== 'cancelled');
          const storeBookingsPaise = storeBookings.reduce((sum, b) => sum + (b.totalContractPaise || 0), 0);
          const storeLeadsCount = leads.filter((l) => l.storeId === s.id).length;
          const storeStaffCount = employees.filter((e) => e.storeId === s.id).length;

          const targetPaise = s.monthlyTargetPaise || 150000000;
          const percent = targetPaise > 0
            ? Math.min(100, Math.round((storeBookingsPaise / targetPaise) * 100))
            : 0;
          const gapPaise = Math.max(0, targetPaise - storeBookingsPaise);
          const isActive = s.active !== false;

          return (
            <div
              key={s.id}
              className={`bg-white rounded-xl border p-5 shadow-xs space-y-4 flex flex-col justify-between transition-all ${
                isActive ? 'border-slate-200/90' : 'border-slate-300 opacity-70 bg-slate-50/50'
              }`}
            >
              <div>
                {/* Header row */}
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-[11px] text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded">
                        {s.code}
                      </span>
                      <button
                        onClick={() => handleToggleActive(s)}
                        title="Click to toggle status"
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          isActive
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-rose-50 text-rose-700 border border-rose-200'
                        }`}
                      >
                        {isActive ? (
                          <>
                            <CheckCircle className="w-3 h-3" />
                            <span>Active Centre</span>
                          </>
                        ) : (
                          <>
                            <XCircle className="w-3 h-3" />
                            <span>Inactive</span>
                          </>
                        )}
                      </button>
                    </div>
                    <h4 className="font-bold text-base text-slate-900 mt-2">{s.name}</h4>
                    <p className="text-xs text-slate-500 font-medium">{s.city} Experience Studio</p>
                  </div>

                  <button
                    onClick={() => openEditModal(s)}
                    title="Edit Centre"
                    className="p-1.5 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                </div>

                {/* Details */}
                <div className="mt-3.5 space-y-1.5 text-xs text-slate-600">
                  <div className="flex items-start gap-2">
                    <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                    <span className="leading-tight text-slate-700">{s.address}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <UserCheck className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>
                      Showroom Manager: <strong>{s.managerName || 'Unassigned'}</strong>
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="font-mono">{s.phone}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="font-mono">{s.email}</span>
                  </div>
                </div>

                {/* Micro Stats */}
                <div className="grid grid-cols-2 gap-2 pt-3 border-t border-slate-100 mt-3 text-xs">
                  <div className="p-2 rounded bg-slate-50">
                    <span className="text-[10px] text-slate-400 uppercase font-bold block">Assigned Staff</span>
                    <span className="font-bold text-slate-900">{storeStaffCount} team members</span>
                  </div>
                  <div className="p-2 rounded bg-slate-50">
                    <span className="text-[10px] text-slate-400 uppercase font-bold block">Inquiries In-Flight</span>
                    <span className="font-bold text-slate-900">{storeLeadsCount} active prospects</span>
                  </div>
                </div>
              </div>

              {/* Target & Achievement Bar */}
              <div className="pt-3 border-t border-slate-100 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500 font-medium">Monthly Sales Target:</span>
                  <span className="font-mono font-bold text-slate-900">{formatCompactINR(targetPaise)}</span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500 font-medium">Booked Contracts:</span>
                  <div className="flex items-center gap-1.5 font-mono">
                    <span className="font-bold text-emerald-700">{formatCompactINR(storeBookingsPaise)}</span>
                    <span className="text-slate-400">({percent}%)</span>
                  </div>
                </div>
                <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      percent >= 100 ? 'bg-emerald-600' : percent >= 60 ? 'bg-amber-500' : 'bg-slate-500'
                    }`}
                    style={{ width: `${percent}%` }}
                  />
                </div>
                {gapPaise > 0 ? (
                  <div className="text-[10px] text-slate-400 flex items-center justify-between pt-0.5">
                    <span>Remaining to Target:</span>
                    <span className="font-mono font-semibold text-slate-600">{formatCompactINR(gapPaise)}</span>
                  </div>
                ) : (
                  <div className="text-[10px] text-emerald-700 font-bold flex items-center justify-end pt-0.5">
                    Target Exceeded!
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* CREATE / EDIT STORE MODAL */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingStore ? `Edit Experience Centre — ${editingStore.name}` : 'Create Experience Centre'}
        subtitle="Provision a new Elara Living showroom without touching application code. Changes take effect instantly in Cloud Firestore."
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Store Code */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Store ID / Code *
              </label>
              <input
                type="text"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="e.g. EL-BLR-03"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden font-mono font-bold"
              />
            </div>

            {/* Store Name */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Store Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Lavelle Road Experience Centre"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
              />
            </div>

            {/* City */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                City *
              </label>
              <input
                type="text"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="e.g. Bengaluru, Hyderabad, Mumbai, Delhi"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
              />
            </div>

            {/* Store Manager */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Store Manager
              </label>
              <input
                type="text"
                value={managerName}
                onChange={(e) => setManagerName(e.target.value)}
                placeholder="e.g. Arjun Nambiar"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
              />
            </div>

            {/* Address */}
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Full Address &amp; Landmarks *
              </label>
              <textarea
                rows={2}
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="e.g. Ground Floor, Prestige Towers, Lavelle Road, Bengaluru 560001"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
              />
            </div>

            {/* Phone */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Contact Phone
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 80 4120 4400"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden font-mono"
              />
            </div>

            {/* Email */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Official Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="lavelle@elaraliving.in"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden font-mono"
              />
            </div>

            {/* Monthly Target */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Monthly Sales Target (INR ₹) *
              </label>
              <input
                type="number"
                required
                value={monthlyTargetRupees}
                onChange={(e) => setMonthlyTargetRupees(e.target.value)}
                placeholder="15000000"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden font-mono"
              />
              <span className="text-[10px] text-slate-500 font-mono mt-0.5 block">
                Formatted: {formatINR(rupeesToPaise(monthlyTargetRupees))}
              </span>
            </div>

            {/* Active Status */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Operating Status
              </label>
              <div className="flex items-center gap-3 pt-2">
                <label className="flex items-center gap-2 cursor-pointer text-xs">
                  <input
                    type="radio"
                    name="storeActive"
                    checked={active === true}
                    onChange={() => setActive(true)}
                    className="accent-emerald-600"
                  />
                  <span className="font-semibold text-emerald-800">Active</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer text-xs">
                  <input
                    type="radio"
                    name="storeActive"
                    checked={active === false}
                    onChange={() => setActive(false)}
                    className="accent-rose-600"
                  />
                  <span className="font-semibold text-rose-800">Inactive</span>
                </label>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="px-4 py-2 border border-slate-300 text-slate-700 text-xs rounded-lg hover:bg-slate-50 font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-lg transition-colors shadow-xs"
            >
              {isSaving ? 'Provisioning Store...' : editingStore ? 'Update Centre' : 'Create Experience Centre'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
