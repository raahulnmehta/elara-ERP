import React, { useState } from 'react';
import {
  BarChart3,
  Download,
  TrendingUp,
  Receipt,
  Users,
  Hammer,
  CircleDollarSign,
  Calendar,
  Filter,
  FileSpreadsheet,
  AlertTriangle,
  Clock,
  Layers,
  Building,
  Target,
  Percent,
  Truck,
  CheckCircle2,
  Lock,
} from 'lucide-react';
import {
  Store,
  Lead,
  Booking,
  Payment,
  Project,
  Expense,
  Quotation,
  Employee,
  TargetAOP,
  PurchaseOrder,
  Vendor,
} from '../../types/erp';
import { AppUser } from '../../types/auth';
import { formatCompactINR, formatINR, formatDate } from '../../utils/formatters';

interface ReportsViewProps {
  stores: Store[];
  leads: Lead[];
  bookings: Booking[];
  payments: Payment[];
  projects: Project[];
  expenses: Expense[];
  quotations?: Quotation[];
  employees?: Employee[];
  targets?: TargetAOP[];
  purchaseOrders?: PurchaseOrder[];
  vendors?: Vendor[];
  currentUser?: AppUser | null;
  selectedStoreId: string;
}

export type ReportType =
  | 'lead_source'
  | 'lead_ageing'
  | 'lead_conversion'
  | 'employee_performance'
  | 'store_performance'
  | 'monthly_sales'
  | 'quotation_conversion'
  | 'discount_analysis'
  | 'payment_collections'
  | 'outstanding_payments'
  | 'project_status'
  | 'procurement'
  | 'expenses'
  | 'target_vs_achievement';

export function ReportsView({
  stores,
  leads,
  bookings,
  payments,
  projects,
  expenses,
  quotations = [],
  employees = [],
  targets = [],
  purchaseOrders = [],
  vendors = [],
  currentUser,
  selectedStoreId,
}: ReportsViewProps) {
  const [reportType, setReportType] = useState<ReportType>('monthly_sales');

  // Filters
  const [dateFilter, setDateFilter] = useState<'all' | 'today' | 'this_week' | 'this_month' | 'last_month' | 'custom'>('this_month');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  const [storeFilter, setStoreFilter] = useState(selectedStoreId !== 'all' ? selectedStoreId : 'all');
  const [employeeFilter, setEmployeeFilter] = useState('all');
  const [sourceFilter, setSourceFilter] = useState('all');

  // Permission Check: Check if current user can export reports
  const userRole = currentUser?.role || 'store_manager';
  const canExport = ['super_admin', 'general_manager', 'business_manager', 'store_manager', 'finance_manager'].includes(userRole);

  const now = new Date();
  const todayStr = now.toISOString().split('T')[0];

  // Helper date checker
  const isDateInFilter = (dateStr?: string): boolean => {
    if (!dateStr || dateFilter === 'all') return true;
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return true;

    if (dateFilter === 'today') {
      return dateStr.startsWith(todayStr);
    }
    if (dateFilter === 'this_week') {
      const startOfWeek = new Date(now);
      startOfWeek.setDate(now.getDate() - now.getDay());
      return d >= startOfWeek;
    }
    if (dateFilter === 'this_month') {
      return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
    }
    if (dateFilter === 'last_month') {
      const lastMonth = now.getMonth() === 0 ? 11 : now.getMonth() - 1;
      const year = now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();
      return d.getFullYear() === year && d.getMonth() === lastMonth;
    }
    if (dateFilter === 'custom') {
      if (customStartDate && dateStr < customStartDate) return false;
      if (customEndDate && dateStr > customEndDate) return false;
      return true;
    }
    return true;
  };

  // Generic Filter function
  const applyFilters = <T extends { storeId?: string; createdAt?: string; bookingDate?: string; paymentDate?: string; expenseDate?: string; orderDate?: string }>(
    items: T[],
    dateField?: keyof T
  ): T[] => {
    return items.filter((item) => {
      // Store filter
      if (storeFilter !== 'all' && item.storeId !== storeFilter) return false;
      // Date filter
      const targetDate = (dateField ? item[dateField] : (item.createdAt || item.bookingDate || item.paymentDate || item.expenseDate)) as string | undefined;
      if (!isDateInFilter(targetDate)) return false;
      return true;
    });
  };

  const filteredBookings = applyFilters(bookings, 'bookingDate');
  const filteredPayments = applyFilters(payments, 'paymentDate');
  const filteredLeads = leads.filter((l) => {
    if (storeFilter !== 'all' && l.storeId !== storeFilter) return false;
    if (sourceFilter !== 'all' && l.source !== sourceFilter) return false;
    if (employeeFilter !== 'all' && l.assignedTo !== employeeFilter && l.assignedDesignerId !== employeeFilter) return false;
    return isDateInFilter(l.createdAt);
  });
  const filteredExpenses = applyFilters(expenses, 'expenseDate');
  const filteredQuotations = applyFilters(quotations, 'createdAt');
  const filteredProjects = applyFilters(projects, 'startDate');
  const filteredPOs = applyFilters(purchaseOrders, 'orderDate');

  // Top Aggregates
  const totalBookingsValuePaise = filteredBookings.reduce((sum, b) => sum + (b.totalContractPaise || 0), 0);
  const totalCollectionsPaise = filteredPayments
    .filter((p) => p.status === 'cleared' || p.status === 'received')
    .reduce((sum, p) => sum + (p.isAdjustment ? -p.amountPaise : p.amountPaise), 0);
  const totalExpensesPaise = filteredExpenses
    .filter((e) => e.status === 'approved')
    .reduce((sum, e) => sum + (e.amountPaise || 0), 0);
  const netMarginPaise = totalCollectionsPaise - totalExpensesPaise;

  // Report Generator Engine
  const generateReportData = () => {
    let title = '';
    let headers: string[] = [];
    let rows: (string | number)[][] = [];

    switch (reportType) {
      case 'lead_source': {
        title = 'Lead Source Performance Report';
        headers = ['Lead Source', 'Total Inquiries', 'Qualified Leads', 'Booked Orders', 'Conversion Rate %', 'Total Booked Value (INR)'];
        const sources = ['Online Leads', 'Walk-in', 'Architects', 'Distribution', 'Referral', 'Channel Partners', 'Instagram/Meta', 'Other'];
        rows = sources.map((src) => {
          const srcLeads = filteredLeads.filter((l) => l.source === src);
          const qualified = srcLeads.filter((l) => l.stage !== 'new' && l.stage !== 'lost' && l.stage !== 'not_interested' && l.stage !== 'duplicate');
          const booked = srcLeads.filter((l) => l.stage === 'booked' || l.stage === 'won');
          const convRate = srcLeads.length > 0 ? ((booked.length / srcLeads.length) * 100).toFixed(1) : '0.0';
          const bookedValuePaise = booked.reduce((sum, l) => sum + (l.budgetRangePaise || 0), 0);
          return [src, srcLeads.length, qualified.length, booked.length, `${convRate}%`, (bookedValuePaise / 100).toFixed(2)];
        });
        break;
      }

      case 'lead_ageing': {
        title = 'Lead Ageing & Pipeline Velocity Report';
        headers = ['Client Name', 'Mobile', 'Store', 'Lead Stage', 'Date Received', 'Days Open', 'Age Category', 'Estimated Value (INR)'];
        rows = filteredLeads.map((l) => {
          const store = stores.find((s) => s.id === l.storeId);
          const created = new Date(l.createdAt);
          const daysOpen = Math.max(0, Math.round((now.getTime() - created.getTime()) / 86400000));
          let ageCategory = '0-7 Days (Fresh)';
          if (daysOpen > 30) ageCategory = '> 30 Days (Stale)';
          else if (daysOpen > 14) ageCategory = '15-30 Days (Aging)';
          else if (daysOpen > 7) ageCategory = '8-14 Days (Warm)';

          return [
            `"${l.clientName}"`,
            l.phone,
            `"${store?.name || 'Central'}"`,
            l.stage,
            formatDate(l.createdAt),
            daysOpen,
            ageCategory,
            (l.budgetRangePaise / 100).toFixed(2),
          ];
        });
        break;
      }

      case 'lead_conversion': {
        title = 'Lead Stage Conversion Funnel Report';
        headers = ['Lead Stage', 'Count of Leads', 'Percentage of Total', 'Potential Value (INR)'];
        const stages: Lead['stage'][] = ['new', 'contacted', 'qualified', 'site_visit_scheduled', 'design_in_progress', 'quotation_sent', 'negotiation', 'booked', 'lost'];
        const total = filteredLeads.length;
        rows = stages.map((stg) => {
          const match = filteredLeads.filter((l) => l.stage === stg);
          const pct = total > 0 ? ((match.length / total) * 100).toFixed(1) : '0.0';
          const val = match.reduce((sum, l) => sum + (l.budgetRangePaise || 0), 0);
          return [stg, match.length, `${pct}%`, (val / 100).toFixed(2)];
        });
        break;
      }

      case 'employee_performance': {
        title = 'Employee Performance & Sales Contribution Report';
        headers = ['Employee Name', 'Role', 'Experience Centre', 'Leads Handled', 'Orders Closed', 'Booked Value (INR)', 'Collections (INR)'];
        rows = employees.map((emp) => {
          const empLeads = filteredLeads.filter((l) => l.assignedTo === emp.id || l.assignedToName === emp.fullName || l.assignedDesignerId === emp.id);
          const empBookings = filteredBookings.filter((b) => b.salesOwnerId === emp.id || b.assignedDesignerId === emp.id);
          const bookedVal = empBookings.reduce((sum, b) => sum + (b.totalContractPaise || 0), 0);
          const collections = empBookings.reduce((sum, b) => sum + (b.totalCollectedPaise || 0), 0);
          return [
            `"${emp.fullName}"`,
            emp.role,
            `"${emp.storeName || 'Indiranagar'}"`,
            empLeads.length,
            empBookings.length,
            (bookedVal / 100).toFixed(2),
            (collections / 100).toFixed(2),
          ];
        });
        break;
      }

      case 'store_performance': {
        title = 'Store & Experience Centre Performance Matrix';
        headers = ['Store Name', 'City', 'Store Manager', 'Target Sales (INR)', 'Achieved Sales (INR)', 'Achievement %', 'Collections (INR)'];
        rows = stores.map((st) => {
          const storeBookings = filteredBookings.filter((b) => b.storeId === st.id);
          const achievedSales = storeBookings.reduce((sum, b) => sum + (b.totalContractPaise || 0), 0);
          const collections = storeBookings.reduce((sum, b) => sum + (b.totalCollectedPaise || 0), 0);
          const target = st.monthlyTargetPaise || 150000000;
          const pct = target > 0 ? ((achievedSales / target) * 100).toFixed(1) : '0.0';
          return [
            `"${st.name}"`,
            st.city,
            `"${st.managerName}"`,
            (target / 100).toFixed(2),
            (achievedSales / 100).toFixed(2),
            `${pct}%`,
            (collections / 100).toFixed(2),
          ];
        });
        break;
      }

      case 'monthly_sales': {
        title = 'Monthly Sales & Confirmed Orders Report';
        headers = ['Order #', 'Client Name', 'Experience Centre', 'Designer', 'PM', 'Contract Value (INR)', 'Advance Collected (INR)', 'Handover Date', 'Status'];
        rows = filteredBookings.map((b) => {
          const store = stores.find((s) => s.id === b.storeId);
          return [
            b.orderNumber,
            `"${b.clientName}"`,
            `"${store?.name || 'Central'}"`,
            `"${b.assignedDesignerName || 'Lead Designer'}"`,
            `"${b.assignedProjectManagerName || 'Rohit Kulkarni'}"`,
            (b.totalContractPaise / 100).toFixed(2),
            (b.totalCollectedPaise / 100).toFixed(2),
            formatDate(b.targetHandoverDate),
            b.status,
          ];
        });
        break;
      }

      case 'quotation_conversion': {
        title = 'Quotation Conversion & Revisions Report';
        headers = ['Quote #', 'Revision', 'Client Name', 'Store', 'Subtotal (INR)', 'Discount %', 'Total (INR)', 'Status', 'Valid Until'];
        rows = filteredQuotations.map((q) => {
          const store = stores.find((s) => s.id === q.storeId);
          return [
            q.quoteNumber,
            q.revisionNumber || 1,
            `"${q.clientName}"`,
            `"${store?.name || 'Central'}"`,
            (q.subtotalPaise / 100).toFixed(2),
            `${q.discountPercentage}%`,
            (q.totalPaise / 100).toFixed(2),
            q.status,
            formatDate(q.validUntil),
          ];
        });
        break;
      }

      case 'discount_analysis': {
        title = 'Commercial Discount & Margin Audit Report';
        headers = ['Quote / Order #', 'Client Name', 'Subtotal (INR)', 'Discount %', 'Discount Amount (INR)', 'Approved By', 'Approver Role', 'Status'];
        rows = filteredQuotations.map((q) => [
          q.quoteNumber,
          `"${q.clientName}"`,
          (q.subtotalPaise / 100).toFixed(2),
          `${q.discountPercentage}%`,
          (q.discountPaise / 100).toFixed(2),
          `"${q.discountApprover || 'System Auto'}"`,
          q.discountApproverRole || (q.discountPercentage <= 5 ? 'Self (Sales)' : 'Pending'),
          q.discountApproved ? 'Approved' : 'Pending/Standard',
        ]);
        break;
      }

      case 'payment_collections': {
        title = 'Payment Collections & Realization Report';
        headers = ['Receipt #', 'Payment ID', 'Client Name', 'Order #', 'Amount (INR)', 'Mode', 'Transaction Ref', 'Milestone', 'Verification Status', 'Date'];
        rows = filteredPayments.map((p) => [
          p.receiptNumber,
          p.paymentId || p.id,
          `"${p.clientName}"`,
          p.orderNumber || p.bookingId,
          (p.amountPaise / 100).toFixed(2),
          p.paymentMode,
          p.transactionRef,
          p.milestoneName || p.milestone,
          p.verificationStatus || p.status,
          p.paymentDate,
        ]);
        break;
      }

      case 'outstanding_payments': {
        title = 'Outstanding Balances & Milestone Receivables Report';
        headers = ['Order #', 'Client Name', 'Store', 'Total Contract (INR)', 'Collected (INR)', 'Outstanding (INR)', 'Realization %', 'Target Handover'];
        rows = filteredBookings
          .filter((b) => b.outstandingPaise > 0)
          .map((b) => {
            const pct = b.totalContractPaise > 0 ? ((b.totalCollectedPaise / b.totalContractPaise) * 100).toFixed(1) : '0';
            const store = stores.find((s) => s.id === b.storeId);
            return [
              b.orderNumber,
              `"${b.clientName}"`,
              `"${store?.name || 'Central'}"`,
              (b.totalContractPaise / 100).toFixed(2),
              (b.totalCollectedPaise / 100).toFixed(2),
              (b.outstandingPaise / 100).toFixed(2),
              `${pct}%`,
              formatDate(b.targetHandoverDate),
            ];
          });
        break;
      }

      case 'project_status': {
        title = 'Project Execution Status & Delays Report';
        headers = ['Project Code', 'Client Name', 'Project Manager', 'Supervisor', 'Stage', 'Progress %', 'Snags', 'Target Completion', 'Status'];
        rows = filteredProjects.map((p) => [
          p.projectCode,
          `"${p.clientName}"`,
          `"${p.projectManager}"`,
          `"${p.siteSupervisor}"`,
          p.currentStage,
          `${p.progressPercentage}%`,
          p.openSnags,
          formatDate(p.targetCompletionDate),
          p.status,
        ]);
        break;
      }

      case 'procurement': {
        title = 'Procurement & Vendor PO Performance Report';
        headers = ['PO Number', 'Vendor Name', 'Linked Project', 'PO Value (INR)', 'Order Date', 'Expected Delivery', 'Status'];
        rows = filteredPOs.map((po) => [
          po.poNumber,
          `"${po.vendorName}"`,
          po.projectCode || 'General Warehouse',
          (po.amountPaise / 100).toFixed(2),
          po.orderDate,
          formatDate(po.expectedDeliveryDate),
          po.status,
        ]);
        break;
      }

      case 'expenses': {
        title = 'Operating Expenses & P&L Burn Report';
        headers = ['Expense ID', 'Title', 'Category', 'Store', 'Beneficiary', 'Taxable (INR)', 'GST (INR)', 'Gross Total (INR)', 'Status', 'Date'];
        rows = filteredExpenses.map((e) => {
          const store = stores.find((s) => s.id === e.storeId);
          return [
            e.expenseId || e.id,
            `"${e.title}"`,
            e.category,
            `"${store?.name || 'Central'}"`,
            `"${e.paidTo}"`,
            (e.taxableAmountPaise / 100).toFixed(2),
            (e.taxPaise / 100).toFixed(2),
            (e.amountPaise / 100).toFixed(2),
            e.status,
            formatDate(e.expenseDate),
          ];
        });
        break;
      }

      case 'target_vs_achievement': {
        title = 'Target vs Achievement (AOP) Master Report';
        headers = ['Target Scope', 'Entity Name', 'Month / FY', 'Target Sales (INR)', 'Achieved Sales (INR)', 'Sales Gap (INR)', 'Achievement %'];
        rows = targets.map((t) => {
          const gap = Math.max(0, t.targetSalesPaise - t.achievedSalesPaise);
          const pct = t.targetSalesPaise > 0 ? ((t.achievedSalesPaise / t.targetSalesPaise) * 100).toFixed(1) : '0';
          return [
            t.targetType.toUpperCase(),
            `"${t.storeName || t.employeeName || 'Company Central'}"`,
            `${t.month} ${t.financialYear}`,
            (t.targetSalesPaise / 100).toFixed(2),
            (t.achievedSalesPaise / 100).toFixed(2),
            (gap / 100).toFixed(2),
            `${pct}%`,
          ];
        });
        break;
      }

      default:
        break;
    }

    return { title, headers, rows };
  };

  const reportData = generateReportData();

  const exportCSV = (format: 'csv' | 'xlsx') => {
    if (!canExport) {
      alert('Access Denied: Your employee role does not have authorization to export confidential ERP reports.');
      return;
    }
    if (reportData.rows.length === 0) {
      alert('No data records available to export for the current filters.');
      return;
    }

    const { headers, rows } = reportData;
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    const extension = format === 'xlsx' ? 'xlsx' : 'csv';
    link.setAttribute('download', `Elara_Living_${reportType}_${new Date().toISOString().slice(0, 10)}.${extension}`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-4">
      {/* Financial Health Banner */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs">
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">Booked Contract Value</span>
          <span className="text-xl font-bold font-mono text-slate-900 mt-1 block">{formatINR(totalBookingsValuePaise)}</span>
          <span className="text-xs text-slate-400">{filteredBookings.length} confirmed orders</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs">
          <span className="text-[11px] font-bold text-emerald-600 uppercase tracking-wider block">Total Realized Collections</span>
          <span className="text-xl font-bold font-mono text-emerald-700 mt-1 block">{formatINR(totalCollectionsPaise)}</span>
          <span className="text-xs text-slate-400">Verified bank receipts</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs">
          <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider block">Operating Expenses</span>
          <span className="text-xl font-bold font-mono text-slate-900 mt-1 block">{formatINR(totalExpensesPaise)}</span>
          <span className="text-xs text-slate-400">{filteredExpenses.length} approved expenses</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-amber-200 bg-amber-50/20 shadow-xs">
          <span className="text-[11px] font-bold text-amber-700 uppercase tracking-wider block">Operating Net Margin</span>
          <span className="text-xl font-bold font-mono text-amber-800 mt-1 block">{formatINR(netMarginPaise)}</span>
          <span className="text-xs text-slate-400">Cash collections minus expenses</span>
        </div>
      </div>

      {/* Filter and Selector Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs space-y-3">
        <div className="flex flex-col md:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2 w-full md:w-auto">
            <BarChart3 className="w-5 h-5 text-amber-600 shrink-0" />
            <select
              value={reportType}
              onChange={(e) => setReportType(e.target.value as ReportType)}
              aria-label="Select report type"
              className="text-xs bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 font-bold text-slate-900 min-w-[260px] focus:outline-hidden"
            >
              <optgroup label="Sales & Lead Reports">
                <option value="lead_source">1. Lead Source Performance</option>
                <option value="lead_ageing">2. Lead Ageing & Velocity</option>
                <option value="lead_conversion">3. Lead Conversion Funnel</option>
                <option value="monthly_sales">4. Monthly Sales & Confirmed Orders</option>
                <option value="quotation_conversion">5. Quotation Conversion</option>
                <option value="discount_analysis">6. Commercial Discount Audit</option>
              </optgroup>
              <optgroup label="Financial & Performance Reports">
                <option value="payment_collections">7. Payment Collections</option>
                <option value="outstanding_payments">8. Outstanding Receivables</option>
                <option value="expenses">9. Operating Expenses & P&L</option>
                <option value="store_performance">10. Store Performance Matrix</option>
                <option value="employee_performance">11. Employee Performance</option>
                <option value="target_vs_achievement">12. Target vs Achievement (AOP)</option>
              </optgroup>
              <optgroup label="Execution & Procurement Reports">
                <option value="project_status">13. Project Status & Delays</option>
                <option value="procurement">14. Procurement & Vendor POs</option>
              </optgroup>
            </select>
          </div>

          {/* Export Buttons */}
          <div className="flex items-center gap-2 w-full md:w-auto justify-end">
            {!canExport ? (
              <span className="flex items-center gap-1 text-[11px] text-slate-400 bg-slate-100 px-3 py-1.5 rounded-lg border border-slate-200">
                <Lock className="w-3.5 h-3.5" />
                <span>Export Locked for {userRole.replace('_', ' ')}</span>
              </span>
            ) : (
              <>
                <button
                  onClick={() => exportCSV('csv')}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs rounded-lg transition-colors shadow-xs"
                >
                  <Download className="w-3.5 h-3.5 text-amber-400" />
                  <span>Export CSV</span>
                </button>
                <button
                  onClick={() => exportCSV('xlsx')}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-700 hover:bg-emerald-600 text-white font-semibold text-xs rounded-lg transition-colors shadow-xs"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Export Excel (XLSX)</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Granular Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5 pt-2 border-t border-slate-100 text-xs">
          <div>
            <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Time Horizon</label>
            <select
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value as any)}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-700"
            >
              <option value="this_month">This Month</option>
              <option value="last_month">Last Month</option>
              <option value="this_week">This Week</option>
              <option value="today">Today</option>
              <option value="all">All Historical</option>
              <option value="custom">Custom Date Range</option>
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Experience Centre</label>
            <select
              value={storeFilter}
              onChange={(e) => setStoreFilter(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-700"
            >
              <option value="all">All Stores (Company Central)</option>
              {stores.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Sales / Designer Owner</label>
            <select
              value={employeeFilter}
              onChange={(e) => setEmployeeFilter(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-700"
            >
              <option value="all">All Team Members</option>
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.fullName} ({emp.designation})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Lead Channel Source</label>
            <select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-700"
            >
              <option value="all">All Channel Sources</option>
              <option value="Online Leads">Online Leads</option>
              <option value="Walk-in">Walk-in</option>
              <option value="Architects">Architects</option>
              <option value="Distribution">Distribution</option>
              <option value="Referral">Referral</option>
              <option value="Channel Partners">Channel Partners</option>
            </select>
          </div>
        </div>

        {dateFilter === 'custom' && (
          <div className="flex items-center gap-3 pt-2 bg-slate-50 p-2.5 rounded-lg border border-slate-200 text-xs">
            <span className="font-semibold text-slate-600">Custom Date Span:</span>
            <input
              type="date"
              value={customStartDate}
              onChange={(e) => setCustomStartDate(e.target.value)}
              className="bg-white border border-slate-300 rounded px-2 py-1"
            />
            <span className="text-slate-400">to</span>
            <input
              type="date"
              value={customEndDate}
              onChange={(e) => setCustomEndDate(e.target.value)}
              className="bg-white border border-slate-300 rounded px-2 py-1"
            />
          </div>
        )}
      </div>

      {/* Report Table Display */}
      <div className="bg-white rounded-xl border border-slate-200/90 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50/60">
          <div>
            <h4 className="font-bold text-sm text-slate-900">{reportData.title}</h4>
            <span className="text-xs text-slate-400">{reportData.rows.length} rows matched</span>
          </div>
          <span className="text-xs font-mono font-semibold text-slate-600">
            Currency: INR (₹) | Real-time Cloud Firestore Data
          </span>
        </div>

        <div className="overflow-x-auto max-h-[500px]">
          <table className="w-full text-left text-xs text-slate-700 border-collapse">
            <thead className="bg-slate-50 text-slate-500 border-b border-slate-200 text-[11px] uppercase tracking-wider font-semibold sticky top-0">
              <tr>
                {reportData.headers.map((h, i) => (
                  <th key={i} className="py-2.5 px-4 whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {reportData.rows.length === 0 ? (
                <tr>
                  <td colSpan={reportData.headers.length} className="py-12 text-center text-slate-400">
                    No data records found for the selected reporting parameters.
                  </td>
                </tr>
              ) : (
                reportData.rows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/80 transition-colors">
                    {row.map((cell, cIdx) => (
                      <td key={cIdx} className="py-2.5 px-4 whitespace-nowrap">
                        {typeof cell === 'string' && cell.startsWith('"') && cell.endsWith('"')
                          ? cell.slice(1, -1)
                          : cell}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
