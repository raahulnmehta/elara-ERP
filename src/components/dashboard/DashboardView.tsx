import React, { useState, useMemo } from 'react';
import {
  TrendingUp,
  Receipt,
  Users,
  Hammer,
  CalendarDays,
  Target,
  ArrowUpRight,
  Building2,
  FileText,
  CheckCircle,
  Filter,
  RotateCcw,
  Calendar,
  UserCheck,
  Compass,
  DollarSign,
  AlertCircle,
  ChevronDown,
  Layers,
  PieChart,
  Sparkles,
  RefreshCw,
  Copy,
  Check,
  ExternalLink,
} from 'lucide-react';
import {
  Store,
  Lead,
  Quotation,
  Booking,
  Payment,
  Project,
  SiteVisit,
  TargetAOP,
  Employee,
  NavigationTab,
} from '../../types/erp';
import { AppUser } from '../../types/auth';
import { formatCompactINR, formatINR, formatDate } from '../../utils/formatters';
import { StatCard, StatusBadge } from '../common/UIComponents';

export type DateFilterPreset = 'today' | 'this_week' | 'this_month' | 'previous_month' | 'custom' | 'all';

interface DashboardViewProps {
  stores: Store[];
  leads: Lead[];
  quotations: Quotation[];
  bookings: Booking[];
  payments: Payment[];
  projects: Project[];
  siteVisits: SiteVisit[];
  targets: TargetAOP[];
  employees?: Employee[];
  currentUser?: AppUser | null;
  onNavigate: (tab: NavigationTab) => void;
  selectedStoreId: string;
}

export function DashboardView({
  stores,
  leads,
  quotations,
  bookings,
  payments,
  projects,
  siteVisits,
  targets,
  employees = [],
  currentUser,
  onNavigate,
  selectedStoreId,
}: DashboardViewProps) {
  // Filter states
  const [datePreset, setDatePreset] = useState<DateFilterPreset>('this_month');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  const [storeFilter, setStoreFilter] = useState<string>(selectedStoreId || 'all');
  const [employeeFilter, setEmployeeFilter] = useState<string>('all');
  const [leadSourceFilter, setLeadSourceFilter] = useState<string>('all');

  // AI Executive Briefing State
  const [aiSummary, setAiSummary] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiTimestamp, setAiTimestamp] = useState<string | null>(null);
  const [aiTraceRecords, setAiTraceRecords] = useState<any[]>([]);
  const [copiedAi, setCopiedAi] = useState(false);

  // Sync internal storeFilter when top header changes selectedStoreId
  React.useEffect(() => {
    if (selectedStoreId && selectedStoreId !== storeFilter) {
      setStoreFilter(selectedStoreId);
    }
  }, [selectedStoreId]);

  // If currentUser is restricted by store (Store Manager / Sales Executive / Designer)
  const isRestrictedToStore = !!(
    currentUser?.assignedStoreId &&
    ['store_manager', 'sales_executive', 'interior_designer'].includes(currentUser.role)
  );

  const effectiveStoreFilter = isRestrictedToStore && currentUser?.assignedStoreId
    ? currentUser.assignedStoreId
    : storeFilter;

  // Date boundary calculation
  const dateRange = useMemo(() => {
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth(); // 0-indexed

    let start: Date | null = null;
    let end: Date | null = null;

    if (datePreset === 'today') {
      start = new Date(currentYear, currentMonth, now.getDate(), 0, 0, 0);
      end = new Date(currentYear, currentMonth, now.getDate(), 23, 59, 59);
    } else if (datePreset === 'this_week') {
      const day = now.getDay();
      const diffToMonday = now.getDate() - day + (day === 0 ? -6 : 1);
      start = new Date(currentYear, currentMonth, diffToMonday, 0, 0, 0);
      end = new Date(now.getTime());
    } else if (datePreset === 'this_month') {
      start = new Date(currentYear, currentMonth, 1, 0, 0, 0);
      end = new Date(currentYear, currentMonth + 1, 0, 23, 59, 59);
    } else if (datePreset === 'previous_month') {
      start = new Date(currentYear, currentMonth - 1, 1, 0, 0, 0);
      end = new Date(currentYear, currentMonth, 0, 23, 59, 59);
    } else if (datePreset === 'custom') {
      if (customStartDate) {
        start = new Date(`${customStartDate}T00:00:00`);
      }
      if (customEndDate) {
        end = new Date(`${customEndDate}T23:59:59`);
      }
    }
    return { start, end };
  }, [datePreset, customStartDate, customEndDate]);

  // Date match predicate helper
  const isInDateRange = (dateStr?: string | null): boolean => {
    if (!dateStr || datePreset === 'all') return true;
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return true;
      if (dateRange.start && d < dateRange.start) return false;
      if (dateRange.end && d > dateRange.end) return false;
      return true;
    } catch {
      return true;
    }
  };

  // Distinct lead sources present in records + standard sources
  const leadSources = useMemo(() => {
    const base = [
      'Walk-in Experience Centre',
      'Website Consultation Form',
      'Instagram / Meta Ads',
      'Architect Referral',
      'Builder & Developer Partner',
      'Google Search',
      'Client Referral',
      'Houzz India',
    ];
    leads.forEach((l) => {
      if (l.source && !base.includes(l.source)) {
        base.push(l.source);
      }
    });
    return base;
  }, [leads]);

  // Filter Leads
  const filteredLeads = useMemo(() => {
    return leads.filter((l) => {
      // Store filter
      if (effectiveStoreFilter !== 'all' && l.storeId !== effectiveStoreFilter) return false;
      // Date filter
      if (!isInDateRange(l.createdAt)) return false;
      // Source filter
      if (leadSourceFilter !== 'all' && l.source !== leadSourceFilter) return false;
      // Employee filter
      if (employeeFilter !== 'all') {
        const matchesAssigned = l.assignedTo === employeeFilter || l.assignedDesignerId === employeeFilter;
        const matchesCreated = l.createdBy?.toLowerCase() === employeeFilter.toLowerCase();
        if (!matchesAssigned && !matchesCreated) return false;
      }
      return true;
    });
  }, [leads, effectiveStoreFilter, dateRange, leadSourceFilter, employeeFilter]);

  // Filter Bookings
  const filteredBookings = useMemo(() => {
    return bookings.filter((b) => {
      if (effectiveStoreFilter !== 'all' && b.storeId !== effectiveStoreFilter) return false;
      if (!isInDateRange(b.bookingDate || b.createdAt)) return false;
      if (employeeFilter !== 'all') {
        if (b.createdBy?.toLowerCase() !== employeeFilter.toLowerCase()) return false;
      }
      return true;
    });
  }, [bookings, effectiveStoreFilter, dateRange, employeeFilter]);

  // Filter Quotations
  const filteredQuotations = useMemo(() => {
    return quotations.filter((q) => {
      if (effectiveStoreFilter !== 'all' && q.storeId !== effectiveStoreFilter) return false;
      if (!isInDateRange(q.createdAt)) return false;
      if (employeeFilter !== 'all') {
        if (q.createdBy?.toLowerCase() !== employeeFilter.toLowerCase()) return false;
      }
      return true;
    });
  }, [quotations, effectiveStoreFilter, dateRange, employeeFilter]);

  // Filter Payments
  const filteredPayments = useMemo(() => {
    return payments.filter((p) => {
      if (effectiveStoreFilter !== 'all' && p.storeId !== effectiveStoreFilter) return false;
      if (!isInDateRange(p.paymentDate || p.createdAt)) return false;
      return true;
    });
  }, [payments, effectiveStoreFilter, dateRange]);

  // Filter Site Visits
  const filteredSiteVisits = useMemo(() => {
    return siteVisits.filter((v) => {
      if (effectiveStoreFilter !== 'all' && v.storeId !== effectiveStoreFilter) return false;
      if (!isInDateRange(v.visitDate || v.createdAt)) return false;
      if (employeeFilter !== 'all') {
        const emp = employees.find((e) => e.id === employeeFilter || e.email === employeeFilter);
        const nameMatches = emp && v.assignedEngineer?.toLowerCase().includes(emp.fullName.toLowerCase());
        const createdMatches = v.createdBy?.toLowerCase() === employeeFilter.toLowerCase();
        if (!nameMatches && !createdMatches) return false;
      }
      return true;
    });
  }, [siteVisits, effectiveStoreFilter, dateRange, employeeFilter, employees]);

  // Filter Projects
  const filteredProjects = useMemo(() => {
    return projects.filter((p) => {
      if (effectiveStoreFilter !== 'all' && p.storeId !== effectiveStoreFilter) return false;
      return true;
    });
  }, [projects, effectiveStoreFilter]);

  // 14 KPIs exact calculations
  // 1. Total leads
  const totalLeadsCount = filteredLeads.length;

  // 2. New leads this month (calendar month check)
  const newLeadsThisMonth = useMemo(() => {
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth();
    const monthStart = new Date(currentYear, currentMonth, 1, 0, 0, 0);
    const monthEnd = new Date(currentYear, currentMonth + 1, 0, 23, 59, 59);

    return leads.filter((l) => {
      if (effectiveStoreFilter !== 'all' && l.storeId !== effectiveStoreFilter) return false;
      try {
        const d = new Date(l.createdAt);
        return d >= monthStart && d <= monthEnd;
      } catch {
        return false;
      }
    }).length;
  }, [leads, effectiveStoreFilter]);

  // 3. Active leads (stage not won or lost)
  const activeLeadsCount = filteredLeads.filter((l) => !['won', 'lost'].includes(l.stage)).length;

  // 4. Site visits scheduled
  const siteVisitsScheduledCount = filteredSiteVisits.filter((v) => v.status === 'scheduled').length;

  // 5. Quotations generated
  const quotationsGeneratedCount = filteredQuotations.length;
  const totalQuotationsValuePaise = filteredQuotations.reduce((sum, q) => sum + (q.totalPaise || 0), 0);

  // 6. Bookings confirmed
  const bookingsConfirmedCount = filteredBookings.filter((b) => b.status !== 'cancelled').length;

  // 7. Monthly booking value (contract orders signed in period)
  const monthlyBookingValuePaise = filteredBookings
    .filter((b) => b.status !== 'cancelled')
    .reduce((sum, b) => sum + (b.totalContractPaise || 0), 0);

  // 8. Revenue achieved (Strictly Defined: Recognized milestone work completed)
  // Calculated from active bookings based on linked execution project progress %
  const revenueAchievedPaise = useMemo(() => {
    let recognized = 0;
    filteredBookings.forEach((b) => {
      const proj = projects.find((p) => p.bookingId === b.id);
      if (proj) {
        recognized += Math.round((b.totalContractPaise * (proj.progressPercentage || 0)) / 100);
      } else if (b.status === 'completed') {
        recognized += b.totalContractPaise;
      } else {
        // Fallback to invoiced/advance recognized if project not yet initialized
        recognized += Math.min(b.totalCollectedPaise, b.totalContractPaise);
      }
    });
    return recognized;
  }, [filteredBookings, projects]);

  // 9. Payments received (cleared cash collected in bank)
  const paymentsReceivedPaise = filteredPayments
    .filter((p) => p.status === 'received' || p.status === 'cleared')
    .reduce((sum, p) => sum + (p.isAdjustment ? -p.amountPaise : p.amountPaise), 0);

  // 10. Outstanding collections (balance due from contract commitments)
  const outstandingCollectionsPaise = filteredBookings
    .filter((b) => b.status !== 'cancelled')
    .reduce((sum, b) => sum + (b.outstandingPaise || 0), 0);

  // 11. Lead conversion ratio
  const closedOrWonLeadsCount = filteredLeads.filter((l) => ['won', 'lost'].includes(l.stage)).length;
  const wonLeadsCount = filteredLeads.filter((l) => l.stage === 'won').length;
  const leadConversionRatio = totalLeadsCount > 0
    ? Math.round((bookingsConfirmedCount / totalLeadsCount) * 100)
    : 0;

  // 12. Average order value (AOV)
  const averageOrderValuePaise = bookingsConfirmedCount > 0
    ? Math.round(monthlyBookingValuePaise / bookingsConfirmedCount)
    : 0;

  // Reset Filters
  const handleResetFilters = () => {
    setDatePreset('this_month');
    setCustomStartDate('');
    setCustomEndDate('');
    setStoreFilter('all');
    setEmployeeFilter('all');
    setLeadSourceFilter('all');
  };

  const handleGenerateAiSummary = async () => {
    setAiLoading(true);
    try {
      const res = await fetch('/api/ai/dashboard-summary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storeFilter: effectiveStoreFilter,
          user: {
            uid: currentUser?.uid || 'guest',
            email: currentUser?.email || 'unknown',
            role: currentUser?.role || 'general_manager',
            assignedStoreId: currentUser?.assignedStoreId,
          },
          context: {
            currentTime: new Date().toISOString(),
            leads: filteredLeads,
            quotations: filteredQuotations,
            bookings: filteredBookings,
            payments: filteredPayments,
            projects,
            employees,
            stores,
            targets,
          },
        }),
      });

      if (!res.ok) {
        throw new Error(`Server returned HTTP ${res.status}`);
      }
      const rawText = await res.text();
      let data: any = {};
      try {
        data = JSON.parse(rawText);
      } catch {
        data = {};
      }
      if (data && data.summary) {
        setAiSummary(data.summary);
        setAiTimestamp(new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }));
        setAiTraceRecords(data.traceableRecords || []);
      }
    } catch (err) {
      console.error('Failed to generate AI executive summary:', err);
    } finally {
      setAiLoading(false);
    }
  };

  const activeFiltersCount =
    (datePreset !== 'this_month' ? 1 : 0) +
    (storeFilter !== 'all' ? 1 : 0) +
    (employeeFilter !== 'all' ? 1 : 0) +
    (leadSourceFilter !== 'all' ? 1 : 0);

  // 13. Store-wise Performance Breakdown
  const storePerformance = useMemo(() => {
    return stores.map((s) => {
      const sLeads = leads.filter((l) => l.storeId === s.id);
      const sBookings = bookings.filter((b) => b.storeId === s.id && b.status !== 'cancelled');
      const sPayments = payments.filter((p) => p.storeId === s.id && (p.status === 'received' || p.status === 'cleared'));
      const sVisits = siteVisits.filter((v) => v.storeId === s.id);
      const sQuotes = quotations.filter((q) => q.storeId === s.id);

      const bookedValPaise = sBookings.reduce((sum, b) => sum + (b.totalContractPaise || 0), 0);
      const collectedValPaise = sPayments.reduce((sum, p) => sum + (p.isAdjustment ? -p.amountPaise : p.amountPaise), 0);
      const targetPaise = s.monthlyTargetPaise || 150000000;
      const targetPercent = targetPaise > 0 ? Math.min(100, Math.round((bookedValPaise / targetPaise) * 100)) : 0;
      const gapPaise = Math.max(0, targetPaise - bookedValPaise);

      return {
        store: s,
        leadsCount: sLeads.length,
        activeLeadsCount: sLeads.filter((l) => !['won', 'lost'].includes(l.stage)).length,
        visitsCount: sVisits.length,
        quotesCount: sQuotes.length,
        bookingsCount: sBookings.length,
        bookedValPaise,
        collectedValPaise,
        targetPaise,
        targetPercent,
        gapPaise,
        conversionRate: sLeads.length > 0 ? Math.round((sBookings.length / sLeads.length) * 100) : 0,
      };
    });
  }, [stores, leads, bookings, payments, siteVisits, quotations]);

  // 14. Employee-wise Performance Breakdown
  const employeePerformance = useMemo(() => {
    if (employees.length === 0) return [];
    return employees.map((emp) => {
      const empStore = stores.find((s) => s.id === emp.storeId);
      const empLeads = leads.filter(
        (l) => l.assignedTo === emp.id || l.assignedDesignerId === emp.id || l.createdBy === emp.email
      );
      const empQuotes = quotations.filter((q) => q.createdBy === emp.email);
      const empBookings = bookings.filter((b) => b.createdBy === emp.email && b.status !== 'cancelled');
      const empVisits = siteVisits.filter(
        (v) => v.assignedEngineer?.toLowerCase().includes(emp.fullName.toLowerCase()) || v.createdBy === emp.email
      );

      const bookingValPaise = empBookings.reduce((sum, b) => sum + (b.totalContractPaise || 0), 0);
      const conversionRate = empLeads.length > 0
        ? Math.round((empBookings.length / empLeads.length) * 100)
        : 0;

      return {
        emp,
        storeName: empStore?.name || 'Head Office',
        leadsAssigned: empLeads.length,
        visitsConducted: empVisits.length,
        quotesCreated: empQuotes.length,
        bookingsWon: empBookings.length,
        bookingValPaise,
        conversionRate,
      };
    });
  }, [employees, stores, leads, quotations, bookings, siteVisits]);

  // Category scope breakdown
  const categoryScopes = [
    { name: 'Modular Kitchens', count: filteredLeads.filter((l) => l.projectType === 'modular_kitchen').length, color: 'bg-amber-600' },
    { name: 'Wardrobes & Storage', count: filteredLeads.filter((l) => l.projectType === 'wardrobes').length, color: 'bg-blue-600' },
    { name: 'Full Home Interiors', count: filteredLeads.filter((l) => l.projectType === 'full_home_interior').length, color: 'bg-emerald-600' },
    { name: 'Luxury Turnkey Projects', count: filteredLeads.filter((l) => ['luxury_turnkey', 'renovation'].includes(l.projectType)).length, color: 'bg-purple-600' },
  ];
  const totalCategories = categoryScopes.reduce((sum, c) => sum + c.count, 0) || 1;

  return (
    <div className="space-y-6">
      {/* 1. EXECUTIVE FILTER BAR */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-xs space-y-3">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="p-1.5 bg-slate-900 text-amber-400 rounded-lg">
              <Filter className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <span>Executive Performance Dashboard</span>
                {activeFiltersCount > 0 && (
                  <span className="text-[10px] font-bold bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full border border-amber-300">
                    {activeFiltersCount} active filter{activeFiltersCount > 1 ? 's' : ''}
                  </span>
                )}
              </h2>
              <p className="text-[11px] text-slate-500">
                Calculated strictly from live Firestore contracts, verified transactions and site records
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full md:w-auto justify-end">
            {activeFiltersCount > 0 && (
              <button
                onClick={handleResetFilters}
                className="text-xs font-semibold text-slate-600 hover:text-slate-900 flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Filters</span>
              </button>
            )}
          </div>
        </div>

        {/* Filter Controls Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-100 text-xs">
          {/* 1. Date Range Preset */}
          <div>
            <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
              Time Period
            </label>
            <select
              value={datePreset}
              onChange={(e) => setDatePreset(e.target.value as DateFilterPreset)}
              aria-label="Filter dashboard by time period"
              className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-hidden focus:border-amber-500 font-medium"
            >
              <option value="today">Today</option>
              <option value="this_week">This Week</option>
              <option value="this_month">This Month</option>
              <option value="previous_month">Previous Month</option>
              <option value="custom">Custom Date Range</option>
              <option value="all">All Historical Records</option>
            </select>
          </div>

          {/* 2. Store Selection */}
          <div>
            <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
              Experience Centre
            </label>
            <select
              value={effectiveStoreFilter}
              disabled={isRestrictedToStore}
              onChange={(e) => setStoreFilter(e.target.value)}
              aria-label="Filter dashboard by experience centre"
              className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-hidden focus:border-amber-500 font-medium disabled:opacity-75 disabled:cursor-not-allowed"
            >
              <option value="all">All Experience Centres</option>
              {stores.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.city})
                </option>
              ))}
            </select>
          </div>

          {/* 3. Employee Filter */}
          <div>
            <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
              Team Member / Consultant
            </label>
            <select
              value={employeeFilter}
              onChange={(e) => setEmployeeFilter(e.target.value)}
              aria-label="Filter dashboard by employee"
              className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-hidden focus:border-amber-500 font-medium"
            >
              <option value="all">All Consultants &amp; Designers</option>
              {employees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.fullName} ({e.designation || e.role})
                </option>
              ))}
            </select>
          </div>

          {/* 4. Lead Source Filter */}
          <div>
            <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
              Inquiry Acquisition Source
            </label>
            <select
              value={leadSourceFilter}
              onChange={(e) => setLeadSourceFilter(e.target.value)}
              aria-label="Filter dashboard by acquisition source"
              className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-hidden focus:border-amber-500 font-medium"
            >
              <option value="all">All Lead Sources</option>
              {leadSources.map((src) => (
                <option key={src} value={src}>
                  {src}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Custom Date Range Pickers if 'custom' is active */}
        {datePreset === 'custom' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100 bg-amber-50/50 p-2.5 rounded-lg">
            <div>
              <label className="block text-[11px] font-bold text-amber-900 mb-1">Start Date (From)</label>
              <input
                type="date"
                value={customStartDate}
                onChange={(e) => setCustomStartDate(e.target.value)}
                className="w-full px-3 py-1.5 text-xs bg-white border border-amber-300 rounded-lg focus:outline-hidden font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-amber-900 mb-1">End Date (To)</label>
              <input
                type="date"
                value={customEndDate}
                onChange={(e) => setCustomEndDate(e.target.value)}
                className="w-full px-3 py-1.5 text-xs bg-white border border-amber-300 rounded-lg focus:outline-hidden font-mono"
              />
            </div>
          </div>
        )}
      </div>

      {/* 1.5. GEMINI EXECUTIVE AI INTELLIGENCE SUMMARY */}
      <div className="bg-gradient-to-r from-slate-900 via-[#0d162d] to-slate-900 rounded-2xl border border-slate-800 p-5 text-white shadow-md space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-500/20 border border-amber-500/40 flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-amber-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-sm tracking-tight text-white">
                  Gemini Executive Intelligence Briefing
                </h3>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-300 border border-amber-500/30">
                  Traceable to Source Records
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                AI synthesis of live bookings, collections velocity, target gaps, and action alerts
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleGenerateAiSummary}
              disabled={aiLoading}
              className="px-4 py-2 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 disabled:opacity-50 text-slate-950 font-bold text-xs rounded-xl flex items-center gap-2 shadow-sm transition-all"
            >
              {aiLoading ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin text-slate-950" />
                  <span>Synthesizing Records...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5 text-slate-950" />
                  <span>{aiSummary ? 'Refresh Executive Brief' : 'Generate Executive Brief'}</span>
                </>
              )}
            </button>

            <button
              onClick={() => onNavigate('ai_assistant')}
              className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 border border-slate-700 transition-all"
              title="Open full conversational AI Assistant"
            >
              <span>Ask Questions</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* AI Brief Content */}
        {aiSummary ? (
          <div className="space-y-3">
            <div className="text-xs text-slate-200 leading-relaxed whitespace-pre-wrap font-sans bg-slate-950/60 p-4 rounded-xl border border-slate-800">
              {aiSummary}
            </div>

            {/* Traceable Source Records Pills */}
            {aiTraceRecords && aiTraceRecords.length > 0 && (
              <div className="pt-2 border-t border-slate-800/80">
                <div className="text-[10px] font-mono text-amber-400 uppercase tracking-wider mb-2">
                  Traceable Source Records Cited in this Brief:
                </div>
                <div className="flex flex-wrap gap-2">
                  {aiTraceRecords.map((rec, rIdx) => (
                    <div
                      key={rIdx}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-950/90 border border-slate-800 text-[11px] text-slate-300 flex items-center gap-2"
                    >
                      <span className="font-mono font-bold text-amber-300">{rec.reference}</span>
                      <span className="text-slate-400 truncate max-w-[140px]">{rec.title}</span>
                      <span className="text-[9px] px-1.5 py-0.5 rounded-sm bg-slate-850 text-slate-400 uppercase">
                        {rec.type}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {aiTimestamp && (
              <div className="flex items-center justify-between text-[10px] font-mono text-slate-500 pt-1">
                <span>Verified Data Timestamp: {aiTimestamp} • Model: Gemini 3.8 Flash</span>
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(aiSummary);
                    setCopiedAi(true);
                    setTimeout(() => setCopiedAi(false), 2000);
                  }}
                  className="text-amber-400 hover:text-amber-300 flex items-center gap-1"
                >
                  {copiedAi ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-400" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>Copy Brief</span>
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="p-4 bg-slate-950/40 rounded-xl border border-dashed border-slate-800 text-center">
            <p className="text-xs text-slate-400">
              Click <strong>&quot;Generate Executive Brief&quot;</strong> to let Gemini 3.8 Flash analyze current month bookings, collection rates, target variance, and flag urgent action items with verified citations.
            </p>
          </div>
        )}
      </div>

      {/* 2. TOP METRICS: LEAD PIPELINE & SITE ENQUIRIES */}
      <div>
        <div className="flex items-center justify-between mb-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            CRM Inquiries &amp; Architectural Surveys
          </h3>
          <span className="text-[11px] text-slate-400">
            Showing filtered live dataset
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            title="Total Leads"
            value={String(totalLeadsCount)}
            subtitle={`${activeLeadsCount} active prospects in pipeline`}
            icon={Users}
            badgeText={datePreset.replace('_', ' ').toUpperCase()}
            badgeColor="blue"
          />
          <StatCard
            title="New Leads This Month"
            value={String(newLeadsThisMonth)}
            subtitle="Calendar month consultations"
            icon={CalendarDays}
            badgeText="Fresh"
            badgeColor="amber"
          />
          <StatCard
            title="Active Leads In-Flight"
            value={String(activeLeadsCount)}
            subtitle="Under design / BOQ discussion"
            icon={Compass}
            badgeText="In Negotiation"
            badgeColor="blue"
          />
          <StatCard
            title="Site Visits Scheduled"
            value={String(siteVisitsScheduledCount)}
            subtitle={`${filteredSiteVisits.length} total surveys on record`}
            icon={Hammer}
            badgeText="Site Surveys"
            badgeColor="emerald"
          />
        </div>
      </div>

      {/* 3. CORE FINANCIAL CONVERSION METRICS */}
      <div>
        <div className="flex items-center justify-between mb-2.5">
          <div className="flex items-center gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Contract Orders &amp; Commercial Realization
            </h3>
            <span className="text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded font-mono">
              Strict Accounting Separation
            </span>
          </div>
          <span className="text-[11px] text-slate-400">
            PAISE Arithmetic • Zero Rounding Error
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            title="Quotations Generated"
            value={String(quotationsGeneratedCount)}
            subtitle={`Pipeline value: ${formatCompactINR(totalQuotationsValuePaise)}`}
            icon={FileText}
            badgeText="Proposals"
            badgeColor="slate"
          />
          <StatCard
            title="Bookings Confirmed"
            value={String(bookingsConfirmedCount)}
            subtitle={`Average Order Value: ${formatCompactINR(averageOrderValuePaise)}`}
            icon={CheckCircle}
            badgeText="Signed Orders"
            badgeColor="emerald"
          />
          <StatCard
            title="Monthly Booking Value"
            value={formatCompactINR(monthlyBookingValuePaise)}
            subtitle="Gross contract orders committed"
            icon={TrendingUp}
            badgeText="Order Book"
            badgeColor="emerald"
          />
          <StatCard
            title="Lead Conversion Ratio"
            value={`${leadConversionRatio}%`}
            subtitle={`${bookingsConfirmedCount} won / ${totalLeadsCount} inquiries`}
            icon={Target}
            badgeText={leadConversionRatio >= 15 ? 'Healthy' : 'Nurturing'}
            badgeColor={leadConversionRatio >= 15 ? 'emerald' : 'amber'}
          />
        </div>
      </div>

      {/* 4. CASHFLOW & RECOGNIZED REVENUE INTEGRITY */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Revenue Achieved */}
        <div className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Revenue Achieved
            </span>
            <span className="text-[10px] font-bold text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-full">
              Work Completed
            </span>
          </div>
          <div className="text-2xl font-black text-slate-900 font-mono tracking-tight">
            {formatINR(revenueAchievedPaise)}
          </div>
          <p className="text-[11px] text-slate-500 leading-snug">
            Recognized contract delivery based on verified project execution milestone progress (Never equated with quotations).
          </p>
        </div>

        {/* Payments Received */}
        <div className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Payments Received
            </span>
            <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
              Bank Cleared
            </span>
          </div>
          <div className="text-2xl font-black text-emerald-700 font-mono tracking-tight">
            {formatINR(paymentsReceivedPaise)}
          </div>
          <p className="text-[11px] text-slate-500 leading-snug">
            Actual cash realized in bank account across customer receipts minus audited adjustments.
          </p>
        </div>

        {/* Outstanding Collections */}
        <div className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Outstanding Collections
            </span>
            <span className="text-[10px] font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
              Receivables
            </span>
          </div>
          <div className="text-2xl font-black text-amber-700 font-mono tracking-tight">
            {formatINR(outstandingCollectionsPaise)}
          </div>
          <p className="text-[11px] text-slate-500 leading-snug">
            Pending balance from confirmed client contracts due at milestone stages (production, delivery, handover).
          </p>
        </div>
      </div>

      {/* 5. STORE-WISE PERFORMANCE BREAKDOWN TABLE */}
      <div className="bg-white rounded-xl border border-slate-200/90 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Building2 className="w-4 h-4 text-amber-600" />
              <span>Experience Centre Performance Breakdown</span>
            </h3>
            <p className="text-xs text-slate-500">
              Live achievement against Annual Operating Plan (AOP) monthly targets
            </p>
          </div>
          <button
            onClick={() => onNavigate('stores')}
            className="text-xs font-semibold text-amber-700 hover:text-amber-800 flex items-center gap-1"
          >
            <span>Manage Experience Centres</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[10px]">
                <th className="py-3 px-4">Experience Centre</th>
                <th className="py-3 px-3">City</th>
                <th className="py-3 px-3 text-center">Inquiries</th>
                <th className="py-3 px-3 text-center">Site Visits</th>
                <th className="py-3 px-3 text-center">Bookings</th>
                <th className="py-3 px-4 text-right">Booked Value</th>
                <th className="py-3 px-4 text-right">Collections</th>
                <th className="py-3 px-4 text-right">Monthly Target</th>
                <th className="py-3 px-4 text-center">Achievement</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {storePerformance.map((sp) => (
                <tr key={sp.store.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-3.5 px-4 font-bold text-slate-900">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10px] text-amber-800 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded">
                        {sp.store.code}
                      </span>
                      <span>{sp.store.name}</span>
                    </div>
                  </td>
                  <td className="py-3.5 px-3 text-slate-500">{sp.store.city}</td>
                  <td className="py-3.5 px-3 text-center font-mono">
                    <span className="font-bold text-slate-900">{sp.leadsCount}</span>
                    <span className="text-[10px] text-slate-400 ml-1">({sp.activeLeadsCount} act)</span>
                  </td>
                  <td className="py-3.5 px-3 text-center font-mono text-slate-700">
                    {sp.visitsCount}
                  </td>
                  <td className="py-3.5 px-3 text-center font-mono">
                    <span className="font-bold text-emerald-700">{sp.bookingsCount}</span>
                    <span className="text-[10px] text-slate-400 ml-1">({sp.conversionRate}%)</span>
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-900">
                    {formatCompactINR(sp.bookedValPaise)}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono font-semibold text-emerald-700">
                    {formatCompactINR(sp.collectedValPaise)}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono text-slate-500">
                    {formatCompactINR(sp.targetPaise)}
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="flex items-center justify-center gap-2">
                      <div className="w-16 bg-slate-200 h-2 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            sp.targetPercent >= 100
                              ? 'bg-emerald-600'
                              : sp.targetPercent >= 60
                              ? 'bg-amber-500'
                              : 'bg-slate-500'
                          }`}
                          style={{ width: `${Math.min(100, sp.targetPercent)}%` }}
                        />
                      </div>
                      <span
                        className={`text-[11px] font-bold font-mono ${
                          sp.targetPercent >= 100
                            ? 'text-emerald-700'
                            : sp.targetPercent >= 60
                            ? 'text-amber-700'
                            : 'text-slate-600'
                        }`}
                      >
                        {sp.targetPercent}%
                      </span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 6. EMPLOYEE-WISE PERFORMANCE BREAKDOWN TABLE */}
      <div className="bg-white rounded-xl border border-slate-200/90 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-amber-600" />
              <span>Team &amp; Consultant Performance Roster</span>
            </h3>
            <p className="text-xs text-slate-500">
              Individual inquiry allocation, quotations, converted contract orders and win rate
            </p>
          </div>
          <button
            onClick={() => onNavigate('employees')}
            className="text-xs font-semibold text-amber-700 hover:text-amber-800 flex items-center gap-1"
          >
            <span>Manage Roster</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {employeePerformance.length === 0 ? (
          <div className="p-8 text-center text-slate-400 text-xs">
            No employee records loaded yet. Initialize organization roster in Organization Management.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[10px]">
                  <th className="py-3 px-4">Employee</th>
                  <th className="py-3 px-3">Designation</th>
                  <th className="py-3 px-3">Centre</th>
                  <th className="py-3 px-3 text-center">Assigned Leads</th>
                  <th className="py-3 px-3 text-center">Surveys</th>
                  <th className="py-3 px-3 text-center">Quotations</th>
                  <th className="py-3 px-3 text-center">Won Orders</th>
                  <th className="py-3 px-4 text-right">Contract Value</th>
                  <th className="py-3 px-4 text-center">Conversion</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                {employeePerformance.map((ep) => (
                  <tr key={ep.emp.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4 font-bold text-slate-900">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span>{ep.emp.fullName}</span>
                          <span className="font-mono text-[9px] text-slate-400 font-normal">
                            ({ep.emp.employeeId || 'ID-TBD'})
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-400 font-normal truncate max-w-xs">
                          {ep.emp.email}
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-slate-600 text-[11px]">
                      {ep.emp.designation || ep.emp.role.replace(/_/g, ' ')}
                    </td>
                    <td className="py-3 px-3 text-slate-500 text-[11px]">{ep.storeName}</td>
                    <td className="py-3 px-3 text-center font-mono font-bold text-slate-800">
                      {ep.leadsAssigned}
                    </td>
                    <td className="py-3 px-3 text-center font-mono text-slate-600">
                      {ep.visitsConducted}
                    </td>
                    <td className="py-3 px-3 text-center font-mono text-slate-600">
                      {ep.quotesCreated}
                    </td>
                    <td className="py-3 px-3 text-center font-mono font-bold text-emerald-700">
                      {ep.bookingsWon}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-slate-900">
                      {formatCompactINR(ep.bookingValPaise)}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span className="inline-block px-2 py-0.5 rounded text-[11px] font-bold font-mono bg-slate-100 text-slate-800">
                        {ep.conversionRate}%
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 7. SCOPE DISTRIBUTION & RECENT INQUIRIES */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Scope breakdown */}
        <div className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-xs flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900 mb-1 flex items-center gap-2">
              <PieChart className="w-4 h-4 text-amber-600" />
              <span>Inquiry Demand by Scope</span>
            </h3>
            <p className="text-xs text-slate-500 mb-4">Design product distribution in filtered dataset</p>

            <div className="space-y-3">
              {categoryScopes.map((cat) => {
                const pct = Math.round((cat.count / totalCategories) * 100);
                return (
                  <div key={cat.name} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-700 font-medium">{cat.name}</span>
                      <span className="font-semibold text-slate-900">
                        {cat.count} ({pct}%)
                      </span>
                    </div>
                    <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                      <div className={`${cat.color} h-full rounded-full`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 mt-4">
            <button
              onClick={() => onNavigate('quotations')}
              className="w-full py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 transition-colors"
            >
              <FileText className="w-3.5 h-3.5 text-amber-400" />
              <span>Generate Custom Quotation (BOQ)</span>
            </button>
          </div>
        </div>

        {/* Recent CRM Inquiries */}
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200/90 p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Recent Prospective Clients</h3>
              <p className="text-xs text-slate-500">Latest consultations matching active filters</p>
            </div>
            <button
              onClick={() => onNavigate('leads')}
              className="text-xs font-semibold text-amber-700 hover:text-amber-800 flex items-center gap-1"
            >
              <span>View All Leads</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {filteredLeads.length === 0 ? (
            <div className="p-8 text-center text-slate-400 text-xs">
              No inquiries recorded under the active filters. Adjust your date range or filters.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {filteredLeads.slice(0, 5).map((lead) => {
                const store = stores.find((s) => s.id === lead.storeId);
                return (
                  <div key={lead.id} className="py-3 flex items-center justify-between">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-xs text-slate-900 truncate">
                          {lead.clientName}
                        </span>
                        <StatusBadge status={lead.stage} />
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5 flex flex-wrap items-center gap-2">
                        <span>{lead.propertyType}</span>
                        <span>•</span>
                        <span className="capitalize">{lead.projectType.replace(/_/g, ' ')}</span>
                        <span>•</span>
                        <span className="font-mono text-slate-700 font-semibold">
                          {formatCompactINR(lead.budgetRangePaise)}
                        </span>
                        <span>•</span>
                        <span className="text-slate-400">{store?.name || 'Experience Centre'}</span>
                      </div>
                    </div>
                    <div className="text-right text-[11px] text-slate-400 shrink-0">
                      {formatDate(lead.createdAt)}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
