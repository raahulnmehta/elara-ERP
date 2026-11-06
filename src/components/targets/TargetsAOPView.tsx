import React, { useState, useMemo } from 'react';
import {
  Target,
  Plus,
  TrendingUp,
  Receipt,
  Building2,
  Calendar,
  UserCheck,
  CheckCircle,
  AlertCircle,
  Layers,
  ArrowUpRight,
  Filter,
  Users,
} from 'lucide-react';
import { TargetAOP, TargetType, Store, Booking, Payment, Employee, Lead } from '../../types/erp';
import { formatCompactINR, formatINR, rupeesToPaise } from '../../utils/formatters';
import { Modal, StatCard } from '../common/UIComponents';
import { saveTargetAOP } from '../../services/erpDataService';
import { auth } from '../../firebase/config';

interface TargetsAOPViewProps {
  targets: TargetAOP[];
  stores: Store[];
  bookings: Booking[];
  payments: Payment[];
  employees?: Employee[];
  leads?: Lead[];
  selectedStoreId: string;
}

export function TargetsAOPView({
  targets,
  stores,
  bookings,
  payments,
  employees = [],
  leads = [],
  selectedStoreId,
}: TargetsAOPViewProps) {
  const [levelFilter, setLevelFilter] = useState<'all' | 'company' | 'store' | 'employee'>('all');
  const [monthFilter, setMonthFilter] = useState('all');
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Form states
  const [targetType, setTargetType] = useState<TargetType>('store');
  const [storeId, setStoreId] = useState(selectedStoreId !== 'all' ? selectedStoreId : stores[0]?.id || '');
  const [employeeId, setEmployeeId] = useState(employees[0]?.id || '');
  const [financialYear, setFinancialYear] = useState('FY 2026-27');
  const [month, setMonth] = useState('November');
  const [targetSalesRupees, setTargetSalesRupees] = useState('15000000');
  const [targetCollectionRupees, setTargetCollectionRupees] = useState('12000000');
  const [leadsTarget, setLeadsTarget] = useState(40);
  const [isSaving, setIsSaving] = useState(false);

  const monthsList = [
    'April', 'May', 'June', 'July', 'August', 'September',
    'October', 'November', 'December', 'January', 'February', 'March'
  ];

  const openCreateModal = () => {
    setTargetType('store');
    setStoreId(selectedStoreId !== 'all' ? selectedStoreId : stores[0]?.id || '');
    setEmployeeId(employees[0]?.id || '');
    setFinancialYear('FY 2026-27');
    setMonth('November');
    setTargetSalesRupees('15000000');
    setTargetCollectionRupees('12000000');
    setLeadsTarget(45);
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const now = new Date().toISOString();
      const userEmail = auth.currentUser?.email || 'management@elaraliving.in';
      const targetSalesPaise = rupeesToPaise(targetSalesRupees);
      const targetCollectionPaise = rupeesToPaise(targetCollectionRupees);

      let targetId = '';
      let storeName = '';
      let empName = '';

      if (targetType === 'company') {
        targetId = `aop_company_${month}_${financialYear.replace(/\s+/g, '_')}`;
      } else if (targetType === 'store') {
        const selectedStore = stores.find((s) => s.id === storeId);
        storeName = selectedStore?.name || 'Experience Centre';
        targetId = `aop_store_${storeId}_${month}_${financialYear.replace(/\s+/g, '_')}`;
      } else {
        const selectedEmp = employees.find((emp) => emp.id === employeeId);
        const selectedStore = stores.find((s) => s.id === selectedEmp?.storeId);
        empName = selectedEmp?.fullName || 'Consultant';
        storeName = selectedStore?.name || '';
        targetId = `aop_emp_${employeeId}_${month}_${financialYear.replace(/\s+/g, '_')}`;
      }

      const newTarget: TargetAOP = {
        id: targetId,
        targetType,
        storeId: targetType !== 'company' ? storeId : undefined,
        storeName: targetType !== 'company' ? storeName : undefined,
        employeeId: targetType === 'employee' ? employeeId : undefined,
        employeeName: targetType === 'employee' ? empName : undefined,
        financialYear,
        month,
        targetSalesPaise,
        achievedSalesPaise: 0,
        targetCollectionPaise,
        achievedCollectionPaise: 0,
        leadsTarget,
        leadsAchieved: 0,
        createdAt: now,
        updatedAt: now,
        createdBy: userEmail,
      };

      await saveTargetAOP(newTarget, true);
      setIsModalOpen(false);
    } catch (err: any) {
      alert(err.message);
    } finally {
      setIsSaving(false);
    }
  };

  // Filtered targets
  const filteredTargets = useMemo(() => {
    return targets.filter((t) => {
      if (levelFilter !== 'all' && t.targetType !== levelFilter) return false;
      if (monthFilter !== 'all' && t.month !== monthFilter) return false;
      if (selectedStoreId !== 'all' && t.storeId && t.storeId !== selectedStoreId) return false;
      return true;
    });
  }, [targets, levelFilter, monthFilter, selectedStoreId]);

  // Aggregate metrics across active targets
  const companyTargets = targets.filter((t) => t.targetType === 'company');
  const storeTargets = targets.filter((t) => t.targetType === 'store');
  const employeeTargets = targets.filter((t) => t.targetType === 'employee');

  // Calculate live achievement for any target record
  const getAchievement = (t: TargetAOP) => {
    let relevantBookings: Booking[] = [];
    let relevantPayments: Payment[] = [];
    let relevantLeads: Lead[] = [];

    if (t.targetType === 'company') {
      relevantBookings = bookings.filter((b) => b.status !== 'cancelled');
      relevantPayments = payments.filter((p) => p.status === 'received' || p.status === 'cleared');
      relevantLeads = leads;
    } else if (t.targetType === 'store' && t.storeId) {
      relevantBookings = bookings.filter((b) => b.storeId === t.storeId && b.status !== 'cancelled');
      relevantPayments = payments.filter((p) => p.storeId === t.storeId && (p.status === 'received' || p.status === 'cleared'));
      relevantLeads = leads.filter((l) => l.storeId === t.storeId);
    } else if (t.targetType === 'employee' && t.employeeId) {
      const emp = employees.find((e) => e.id === t.employeeId);
      relevantBookings = bookings.filter((b) => b.createdBy?.toLowerCase() === emp?.email.toLowerCase() && b.status !== 'cancelled');
      relevantPayments = payments.filter((p) => {
        const matchingBooking = bookings.find((b) => b.id === p.bookingId);
        return matchingBooking?.createdBy?.toLowerCase() === emp?.email.toLowerCase() && (p.status === 'received' || p.status === 'cleared');
      });
      relevantLeads = leads.filter((l) => l.assignedTo === t.employeeId || l.assignedDesignerId === t.employeeId || l.createdBy?.toLowerCase() === emp?.email.toLowerCase());
    }

    const salesAchievedPaise = relevantBookings.reduce((sum, b) => sum + (b.totalContractPaise || 0), 0);
    const collectionsAchievedPaise = relevantPayments.reduce((sum, p) => sum + (p.isAdjustment ? -p.amountPaise : p.amountPaise), 0);
    const leadsAchieved = relevantLeads.length;

    const salesGapPaise = Math.max(0, t.targetSalesPaise - salesAchievedPaise);
    const salesPercent = t.targetSalesPaise > 0 ? Math.min(100, Math.round((salesAchievedPaise / t.targetSalesPaise) * 100)) : 0;

    const collectionsGapPaise = Math.max(0, t.targetCollectionPaise - collectionsAchievedPaise);
    const collectionsPercent = t.targetCollectionPaise > 0 ? Math.min(100, Math.round((collectionsAchievedPaise / t.targetCollectionPaise) * 100)) : 0;

    const leadsGap = Math.max(0, t.leadsTarget - leadsAchieved);
    const leadsPercent = t.leadsTarget > 0 ? Math.min(100, Math.round((leadsAchieved / t.leadsTarget) * 100)) : 0;

    return {
      salesAchievedPaise,
      salesGapPaise,
      salesPercent,
      collectionsAchievedPaise,
      collectionsGapPaise,
      collectionsPercent,
      leadsAchieved,
      leadsGap,
      leadsPercent,
    };
  };

  return (
    <div className="space-y-6">
      {/* Top Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          title="Company Level Targets"
          value={String(companyTargets.length)}
          subtitle="Enterprise-wide AOP goals"
          icon={Building2}
          badgeText="Executive"
          badgeColor="blue"
        />
        <StatCard
          title="Store Level Targets"
          value={String(storeTargets.length)}
          subtitle="Experience Centre monthly quotas"
          icon={Target}
          badgeText="Regional"
          badgeColor="amber"
        />
        <StatCard
          title="Employee Level Targets"
          value={String(employeeTargets.length)}
          subtitle="Individual consultant sales goals"
          icon={UserCheck}
          badgeText="Individual"
          badgeColor="emerald"
        />
      </div>

      {/* Top Filter and Actions Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Target Type Filter */}
          <div className="flex items-center rounded-lg border border-slate-200 p-0.5 bg-slate-50 text-xs">
            <button
              onClick={() => setLevelFilter('all')}
              className={`px-2.5 py-1.5 rounded-md font-medium transition-colors ${
                levelFilter === 'all' ? 'bg-white shadow-xs text-slate-900 font-bold' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All Levels ({targets.length})
            </button>
            <button
              onClick={() => setLevelFilter('company')}
              className={`px-2.5 py-1.5 rounded-md font-medium transition-colors ${
                levelFilter === 'company' ? 'bg-white shadow-xs text-slate-900 font-bold' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Company ({companyTargets.length})
            </button>
            <button
              onClick={() => setLevelFilter('store')}
              className={`px-2.5 py-1.5 rounded-md font-medium transition-colors ${
                levelFilter === 'store' ? 'bg-white shadow-xs text-slate-900 font-bold' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Centres ({storeTargets.length})
            </button>
            <button
              onClick={() => setLevelFilter('employee')}
              className={`px-2.5 py-1.5 rounded-md font-medium transition-colors ${
                levelFilter === 'employee' ? 'bg-white shadow-xs text-slate-900 font-bold' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Employees ({employeeTargets.length})
            </button>
          </div>

          {/* Month selector */}
          <select
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            aria-label="Filter targets by month"
            className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-hidden text-slate-700 font-medium"
          >
            <option value="all">All Months</option>
            {monthsList.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
        </div>

        <button
          onClick={openCreateModal}
          className="flex items-center justify-center gap-1.5 px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-lg transition-colors shadow-xs shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Set Monthly AOP Target</span>
        </button>
      </div>

      {/* Target Cards Grid */}
      {filteredTargets.length === 0 ? (
        <div className="bg-white p-12 text-center text-slate-400 rounded-xl border border-slate-200 text-xs">
          No AOP targets logged for the selected level or month. Click &quot;Set Monthly AOP Target&quot; to establish performance goals.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredTargets.map((t) => {
            const ach = getAchievement(t);
            const isCompany = t.targetType === 'company';
            const isEmployee = t.targetType === 'employee';

            return (
              <div
                key={t.id}
                className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-xs space-y-4 flex flex-col justify-between"
              >
                <div>
                  {/* Card Header */}
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${
                          isCompany
                            ? 'bg-blue-50 text-blue-800 border-blue-200'
                            : isEmployee
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}>
                          {t.targetType} Target
                        </span>
                        <span className="font-mono text-[11px] text-slate-500 font-semibold">
                          {t.month} • {t.financialYear}
                        </span>
                      </div>

                      <h4 className="font-bold text-base text-slate-900 mt-2 flex items-center gap-1.5">
                        {isCompany ? (
                          <>
                            <Building2 className="w-4 h-4 text-blue-600" />
                            <span>Elara Living Enterprise Target</span>
                          </>
                        ) : isEmployee ? (
                          <>
                            <UserCheck className="w-4 h-4 text-emerald-600" />
                            <span>{t.employeeName || 'Staff Consultant'}</span>
                          </>
                        ) : (
                          <>
                            <Building2 className="w-4 h-4 text-amber-600" />
                            <span>{t.storeName || 'Experience Centre'}</span>
                          </>
                        )}
                      </h4>
                      {isEmployee && t.storeName && (
                        <p className="text-[11px] text-slate-400 mt-0.5">{t.storeName}</p>
                      )}
                    </div>
                    <Target className={`w-5 h-5 ${isCompany ? 'text-blue-600' : isEmployee ? 'text-emerald-600' : 'text-amber-600'}`} />
                  </div>

                  {/* 1. SALES BOOKINGS TARGET vs ACHIEVEMENT */}
                  <div className="mt-4 p-3 rounded-lg bg-slate-50 border border-slate-200/70 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-800 flex items-center gap-1.5">
                        <TrendingUp className="w-3.5 h-3.5 text-amber-600" />
                        <span>Booked Contract Sales:</span>
                      </span>
                      <div className="font-mono text-right">
                        <span className="font-bold text-slate-900">{formatCompactINR(ach.salesAchievedPaise)}</span>
                        <span className="text-slate-400 mx-1">/</span>
                        <span className="text-slate-600 font-semibold">{formatCompactINR(t.targetSalesPaise)}</span>
                        <span className="ml-1.5 font-bold text-amber-800 bg-amber-100/80 px-1.5 py-0.5 rounded text-[10px]">
                          {ach.salesPercent}%
                        </span>
                      </div>
                    </div>

                    {/* Progress Bar */}
                    <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          ach.salesPercent >= 100 ? 'bg-emerald-600' : ach.salesPercent >= 60 ? 'bg-amber-500' : 'bg-slate-500'
                        }`}
                        style={{ width: `${Math.min(100, ach.salesPercent)}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-500 pt-0.5 font-mono">
                      <span>Remaining Gap:</span>
                      <span className={`font-bold ${ach.salesGapPaise > 0 ? 'text-rose-700' : 'text-emerald-700'}`}>
                        {ach.salesGapPaise > 0 ? formatINR(ach.salesGapPaise) : 'Target Achieved!'}
                      </span>
                    </div>
                  </div>

                  {/* 2. CASH COLLECTIONS TARGET vs ACHIEVEMENT */}
                  <div className="mt-2.5 p-3 rounded-lg bg-slate-50 border border-slate-200/70 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-800 flex items-center gap-1.5">
                        <Receipt className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Cashflow Realized:</span>
                      </span>
                      <div className="font-mono text-right">
                        <span className="font-bold text-emerald-700">{formatCompactINR(ach.collectionsAchievedPaise)}</span>
                        <span className="text-slate-400 mx-1">/</span>
                        <span className="text-slate-600 font-semibold">{formatCompactINR(t.targetCollectionPaise)}</span>
                        <span className="ml-1.5 font-bold text-emerald-800 bg-emerald-100/80 px-1.5 py-0.5 rounded text-[10px]">
                          {ach.collectionsPercent}%
                        </span>
                      </div>
                    </div>

                    {/* Progress Bar */}
                    <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          ach.collectionsPercent >= 100 ? 'bg-emerald-600' : ach.collectionsPercent >= 60 ? 'bg-teal-500' : 'bg-slate-500'
                        }`}
                        style={{ width: `${Math.min(100, ach.collectionsPercent)}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-500 pt-0.5 font-mono">
                      <span>Remaining Gap:</span>
                      <span className={`font-bold ${ach.collectionsGapPaise > 0 ? 'text-amber-700' : 'text-emerald-700'}`}>
                        {ach.collectionsGapPaise > 0 ? formatINR(ach.collectionsGapPaise) : 'Target Cleared!'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Footer with Leads Quota and Audit Reference */}
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
                  <div className="flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-slate-400" />
                    <span>Inquiry Quota:</span>
                    <strong className="text-slate-900 font-mono">
                      {ach.leadsAchieved} / {t.leadsTarget} ({ach.leadsPercent}%)
                    </strong>
                  </div>
                  <span className="font-mono text-[10px] text-slate-400">
                    ID: {t.id}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* CREATE AOP TARGET MODAL */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Establish Monthly AOP Target"
        subtitle="Set sales booking goals, collection milestones, and inquiry quotas at Company, Store or Employee level."
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Target Level */}
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Target Organizational Level *
              </label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setTargetType('company')}
                  className={`p-2.5 rounded-lg border text-xs font-semibold transition-all ${
                    targetType === 'company'
                      ? 'border-blue-600 bg-blue-50 text-blue-900 ring-2 ring-blue-500/20'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Building2 className="w-4 h-4 mx-auto mb-1 text-blue-600" />
                  <span>Company Level</span>
                </button>

                <button
                  type="button"
                  onClick={() => setTargetType('store')}
                  className={`p-2.5 rounded-lg border text-xs font-semibold transition-all ${
                    targetType === 'store'
                      ? 'border-amber-600 bg-amber-50 text-amber-900 ring-2 ring-amber-500/20'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Target className="w-4 h-4 mx-auto mb-1 text-amber-600" />
                  <span>Store Level</span>
                </button>

                <button
                  type="button"
                  onClick={() => setTargetType('employee')}
                  className={`p-2.5 rounded-lg border text-xs font-semibold transition-all ${
                    targetType === 'employee'
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-900 ring-2 ring-emerald-500/20'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <UserCheck className="w-4 h-4 mx-auto mb-1 text-emerald-600" />
                  <span>Employee Level</span>
                </button>
              </div>
            </div>

            {/* If Store Level */}
            {targetType === 'store' && (
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Select Experience Centre *
                </label>
                <select
                  value={storeId}
                  onChange={(e) => setStoreId(e.target.value)}
                  aria-label="Experience centre selection for store-level AOP"
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden font-medium"
                >
                  {stores.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.city})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* If Employee Level */}
            {targetType === 'employee' && (
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Select Team Member *
                </label>
                <select
                  value={employeeId}
                  onChange={(e) => setEmployeeId(e.target.value)}
                  aria-label="Employee selection for employee-level AOP"
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden font-medium"
                >
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.fullName} ({emp.designation || emp.role})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Financial Year */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Financial Year
              </label>
              <input
                type="text"
                value={financialYear}
                onChange={(e) => setFinancialYear(e.target.value)}
                placeholder="FY 2026-27"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden font-medium"
              />
            </div>

            {/* Month */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Target Month
              </label>
              <select
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                aria-label="Target month selection"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden font-medium"
              >
                {monthsList.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>

            {/* Sales Booking Target */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Sales Booking Target (INR ₹) *
              </label>
              <input
                type="number"
                required
                value={targetSalesRupees}
                onChange={(e) => setTargetSalesRupees(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden font-mono"
              />
              <span className="text-[10px] text-slate-500 font-mono mt-0.5 block">
                {formatINR(rupeesToPaise(targetSalesRupees))}
              </span>
            </div>

            {/* Collections Target */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Cash Collections Target (INR ₹) *
              </label>
              <input
                type="number"
                required
                value={targetCollectionRupees}
                onChange={(e) => setTargetCollectionRupees(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden font-mono"
              />
              <span className="text-[10px] text-slate-500 font-mono mt-0.5 block">
                {formatINR(rupeesToPaise(targetCollectionRupees))}
              </span>
            </div>

            {/* Inquiries Target */}
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Inquiry / Lead Generation Quota
              </label>
              <input
                type="number"
                value={leadsTarget}
                onChange={(e) => setLeadsTarget(Number(e.target.value) || 0)}
                placeholder="40"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden font-mono"
              />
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
              {isSaving ? 'Logging Target...' : 'Set AOP Target'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
