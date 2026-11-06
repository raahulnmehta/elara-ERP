import React, { useState } from 'react';
import {
  CircleDollarSign,
  Plus,
  Search,
  CheckCircle,
  AlertTriangle,
  Building2,
  FileText,
  ExternalLink,
  ShieldCheck,
  Check,
  X,
  Clock,
  Layers,
  Receipt,
  Download,
  AlertCircle,
} from 'lucide-react';
import { Expense, Store, Project, Vendor } from '../../types/erp';
import { AppUser } from '../../types/auth';
import { formatINR, formatCompactINR, formatDate, rupeesToPaise } from '../../utils/formatters';
import { StatusBadge, Modal } from '../common/UIComponents';
import {
  saveExpense,
  approveExpense,
  STORE_MANAGER_EXPENSE_LIMIT_PAISE,
} from '../../services/erpDataService';
import { auth } from '../../firebase/config';

interface ExpensesViewProps {
  expenses: Expense[];
  stores: Store[];
  projects?: Project[];
  vendors?: Vendor[];
  currentUser?: AppUser | null;
  selectedStoreId: string;
}

export function ExpensesView({
  expenses,
  stores,
  projects = [],
  vendors = [],
  currentUser,
  selectedStoreId,
}: ExpensesViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusTab, setStatusTab] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [isModalOpen, setIsModalOpen] = useState(false);

  // New Expense State
  const [title, setTitle] = useState('');
  const [storeId, setStoreId] = useState(selectedStoreId !== 'all' ? selectedStoreId : stores[0]?.id || '');
  const [category, setCategory] = useState<Expense['category']>('Showroom Rent');
  const [projectId, setProjectId] = useState('');
  const [vendorId, setVendorId] = useState('');
  const [paidTo, setPaidTo] = useState('');
  const [expenseDate, setExpenseDate] = useState(new Date().toISOString().split('T')[0]);
  const [taxableRupees, setTaxableRupees] = useState('20000');
  const [taxRate, setTaxRate] = useState<number>(18);
  const [paymentMode, setPaymentMode] = useState<Expense['paymentMode']>('COMPANY_CARD');
  const [transactionRef, setTransactionRef] = useState('');
  const [invoiceRef, setInvoiceRef] = useState('');
  const [receiptAttachmentUrl, setReceiptAttachmentUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [activeReceiptView, setActiveReceiptView] = useState<Expense | null>(null);

  const userRole = currentUser?.role || 'store_manager';
  const userName = currentUser?.displayName || currentUser?.email || 'Store Staff';
  const userEmail = currentUser?.email || auth.currentUser?.email || 'accounts@elaraliving.in';

  // Calculate taxes on draft input
  const taxablePaise = rupeesToPaise(taxableRupees || '0');
  const calculatedTaxPaise = Math.round((taxablePaise * taxRate) / 100);
  const grossAmountPaise = taxablePaise + calculatedTaxPaise;

  const filtered = expenses.filter((e) => {
    if (selectedStoreId !== 'all' && e.storeId !== selectedStoreId) return false;
    if (categoryFilter !== 'all' && e.category !== categoryFilter) return false;
    if (statusTab !== 'all' && e.status !== statusTab) return false;

    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      const matchTitle = e.title.toLowerCase().includes(q);
      const matchPaid = e.paidTo.toLowerCase().includes(q);
      const matchExpId = e.expenseId?.toLowerCase().includes(q);
      const matchPrj = e.projectCode?.toLowerCase().includes(q);
      if (!matchTitle && !matchPaid && !matchExpId && !matchPrj) return false;
    }
    return true;
  });

  const totalExpensePaise = filtered.reduce((sum, e) => sum + (e.amountPaise || 0), 0);
  const totalApprovedPaise = filtered
    .filter((e) => e.status === 'approved')
    .reduce((sum, e) => sum + (e.amountPaise || 0), 0);
  const totalGstPaise = filtered
    .filter((e) => e.status === 'approved')
    .reduce((sum, e) => sum + (e.taxPaise || 0), 0);
  const pendingCount = expenses.filter((e) =>
    (selectedStoreId === 'all' || e.storeId === selectedStoreId) && e.status === 'pending'
  ).length;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !paidTo.trim() || !storeId) {
      alert('Title, Beneficiary and Store are required.');
      return;
    }
    if (taxablePaise <= 0) {
      alert('Expense amount must be greater than zero.');
      return;
    }

    setIsSaving(true);
    try {
      const now = new Date().toISOString();
      const expenseId = `EXP-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
      const targetStore = stores.find((s) => s.id === storeId);
      const targetProject = projects.find((p) => p.id === projectId);
      const targetVendor = vendors.find((v) => v.id === vendorId);

      // Determine initial status based on user role and approval limit
      const exceedsStoreManagerLimit = grossAmountPaise > STORE_MANAGER_EXPENSE_LIMIT_PAISE;
      const isAutoApproved =
        (userRole === 'super_admin' || userRole === 'general_manager' || userRole === 'finance_manager') ||
        (userRole === 'store_manager' && !exceedsStoreManagerLimit);

      const newExp: Expense = {
        id: `exp_${Date.now()}`,
        expenseId,
        title: title.trim(),
        storeId,
        storeName: targetStore?.name,
        category,
        projectId: targetProject?.id,
        projectCode: targetProject?.projectCode,
        clientName: targetProject?.clientName,
        vendorId: targetVendor?.id,
        vendorName: targetVendor?.companyName,
        paidTo: paidTo.trim(),
        expenseDate,
        taxableAmountPaise: taxablePaise,
        taxRate,
        taxPaise: calculatedTaxPaise,
        amountPaise: grossAmountPaise,
        paymentMode,
        transactionRef: transactionRef.trim() || undefined,
        invoiceRef: invoiceRef.trim() || undefined,
        receiptAttachmentUrl: receiptAttachmentUrl.trim() || undefined,
        submittedBy: userEmail,
        submittedByName: userName,
        status: isAutoApproved ? 'approved' : 'pending',
        approvedBy: isAutoApproved ? userEmail : undefined,
        approvedByName: isAutoApproved ? userName : undefined,
        approvedByRole: isAutoApproved ? userRole : undefined,
        approvalDate: isAutoApproved ? now : undefined,
        requiresHigherApproval: exceedsStoreManagerLimit,
        notes: notes.trim() || undefined,
        createdAt: now,
        updatedAt: now,
        createdBy: userEmail,
      };

      await saveExpense(newExp, true);
      setIsModalOpen(false);
      setTitle('');
      setPaidTo('');
      setReceiptAttachmentUrl('');
      setNotes('');
      alert(`Expense record ${expenseId} filed successfully. Status: ${newExp.status.toUpperCase()}`);
    } catch (err: any) {
      alert(err.message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleApprove = async (expense: Expense, approve: boolean) => {
    let rejectionReason: string | undefined = undefined;
    if (!approve) {
      const input = prompt('Please provide audit justification for rejecting this expense claim:');
      if (!input || !input.trim()) {
        alert('Rejection cancelled. Reason is required.');
        return;
      }
      rejectionReason = input.trim();
    }

    try {
      await approveExpense(
        expense.id,
        approve,
        userEmail,
        userName,
        userRole,
        rejectionReason
      );
      alert(approve ? `Expense ${expense.title} approved!` : `Expense ${expense.title} rejected.`);
    } catch (err: any) {
      alert(`Approval error: ${err.message}`);
    }
  };

  const exportCSV = () => {
    if (filtered.length === 0) return;
    const headers = ['Expense ID', 'Title', 'Category', 'Store', 'Paid To', 'Taxable (INR)', 'GST %', 'GST (INR)', 'Gross Total (INR)', 'Payment Mode', 'Status', 'Date', 'Submitted By'];
    const rows = filtered.map((e) => [
      e.expenseId || e.id,
      `"${e.title}"`,
      e.category,
      `"${e.storeName || e.storeId}"`,
      `"${e.paidTo}"`,
      (e.taxableAmountPaise / 100).toFixed(2),
      e.taxRate,
      (e.taxPaise / 100).toFixed(2),
      (e.amountPaise / 100).toFixed(2),
      e.paymentMode,
      e.status,
      e.expenseDate,
      e.submittedBy,
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Elara_Living_Expenses_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-4">
      {/* Financial Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs">
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">Total Booked Expenses</span>
          <span className="text-xl font-bold font-mono text-slate-900 mt-1 block">{formatINR(totalExpensePaise)}</span>
          <span className="text-xs text-slate-400">{filtered.length} total expense entries</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs">
          <span className="text-[11px] font-bold text-emerald-600 uppercase tracking-wider block">Approved &amp; Reimbursed</span>
          <span className="text-xl font-bold font-mono text-emerald-700 mt-1 block">{formatINR(totalApprovedPaise)}</span>
          <span className="text-xs text-slate-400">Within authorized limits</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs">
          <span className="text-[11px] font-bold text-blue-600 uppercase tracking-wider block">GST Input Tax Credit</span>
          <span className="text-xl font-bold font-mono text-blue-700 mt-1 block">{formatINR(totalGstPaise)}</span>
          <span className="text-xs text-slate-400">Claimable input tax</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-amber-200 bg-amber-50/20 shadow-xs">
          <span className="text-[11px] font-bold text-amber-700 uppercase tracking-wider block flex items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-amber-600" />
            <span>Pending Approvals</span>
          </span>
          <span className="text-xl font-bold font-mono text-amber-800 mt-1 block">{pendingCount} Claims</span>
          <span className="text-xs text-amber-600">Requires management audit</span>
        </div>
      </div>

      {/* Audit & Limit Banner */}
      <div className="p-3 bg-slate-900 text-slate-300 rounded-xl border border-slate-800 flex flex-wrap items-center justify-between text-xs gap-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>
            <strong className="text-white">Expense Approval Limits:</strong> Store Managers: up to ₹25,000 | General Manager / Finance / Super Admin: Unlimited. Every decision writes an auditable trail.
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="px-2 py-0.5 bg-slate-800 rounded text-[10px] text-amber-300 border border-amber-500/30">
            Role: {userRole.replace('_', ' ').toUpperCase()}
          </span>
          <button
            onClick={exportCSV}
            className="flex items-center gap-1 px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-md text-[11px]"
          >
            <Download className="w-3 h-3" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Top Filter and Tabs */}
      <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs flex flex-col md:flex-row items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
          {/* Status Tabs */}
          <div className="flex bg-slate-100 p-0.5 rounded-lg text-xs font-semibold">
            <button
              onClick={() => setStatusTab('all')}
              className={`px-3 py-1.5 rounded-md transition-colors ${statusTab === 'all' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}
            >
              All Expenses
            </button>
            <button
              onClick={() => setStatusTab('pending')}
              className={`px-3 py-1.5 rounded-md transition-colors flex items-center gap-1.5 ${statusTab === 'pending' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}
            >
              <span>Approval Queue</span>
              {pendingCount > 0 && (
                <span className="px-1.5 py-0.2 bg-amber-500 text-slate-950 rounded-full text-[10px] font-bold">
                  {pendingCount}
                </span>
              )}
            </button>
            <button
              onClick={() => setStatusTab('approved')}
              className={`px-3 py-1.5 rounded-md transition-colors ${statusTab === 'approved' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}
            >
              Approved
            </button>
            <button
              onClick={() => setStatusTab('rejected')}
              className={`px-3 py-1.5 rounded-md transition-colors ${statusTab === 'rejected' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}
            >
              Rejected
            </button>
          </div>

          <div className="relative min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by title, paid to, project..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden focus:border-amber-500"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter expenses by category"
            className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-hidden text-slate-700"
          >
            <option value="all">All Categories</option>
            <option value="Showroom Rent">Showroom Rent</option>
            <option value="Display Mockup">Display Mockup</option>
            <option value="Marketing & Ads">Marketing &amp; Ads</option>
            <option value="Travel & Site Survey">Travel &amp; Site Survey</option>
            <option value="Utilities">Utilities</option>
            <option value="Staff Welfare">Staff Welfare</option>
            <option value="Tools & Software">Tools &amp; Software</option>
            <option value="Sample Kits">Sample Kits</option>
            <option value="Site Consumables">Site Consumables</option>
            <option value="Miscellaneous">Miscellaneous</option>
          </select>
        </div>

        <button
          onClick={() => setIsModalOpen(true)}
          className="w-full md:w-auto flex items-center justify-center gap-1.5 px-3.5 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-lg transition-colors shadow-xs"
        >
          <Plus className="w-4 h-4" />
          <span>Submit Expense Record</span>
        </button>
      </div>

      {/* Expenses Table */}
      <div className="bg-white rounded-xl border border-slate-200/90 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700 border-collapse">
            <thead className="bg-slate-50/90 text-slate-500 border-b border-slate-200 text-[11px] uppercase tracking-wider font-semibold">
              <tr>
                <th className="py-3 px-4">Title &amp; ID</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Store &amp; Beneficiary</th>
                <th className="py-3 px-4">Project / Vendor</th>
                <th className="py-3 px-4">Gross Amount</th>
                <th className="py-3 px-4">Mode</th>
                <th className="py-3 px-4">Status &amp; Approver</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    No expense records found.
                  </td>
                </tr>
              ) : (
                filtered.map((e) => {
                  const store = stores.find((s) => s.id === e.storeId);
                  const canUserApproveThis =
                    ['super_admin', 'general_manager', 'business_manager', 'finance_manager'].includes(userRole) ||
                    (userRole === 'store_manager' && e.amountPaise <= STORE_MANAGER_EXPENSE_LIMIT_PAISE);

                  return (
                    <tr key={e.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4">
                        <span className="font-bold text-slate-900 block">{e.title}</span>
                        <span className="text-[10px] text-slate-400 font-mono block">
                          {e.expenseId || e.id} | {formatDate(e.expenseDate)}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 bg-slate-100 rounded text-[10px] font-semibold text-slate-700">
                          {e.category}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-medium text-slate-800 block">{e.paidTo}</span>
                        <span className="text-[10px] text-slate-400 block">{store?.name || e.storeName || 'Central'}</span>
                      </td>
                      <td className="py-3 px-4">
                        {e.projectCode ? (
                          <span className="font-mono text-slate-700 block font-medium">Prj: {e.projectCode}</span>
                        ) : e.vendorName ? (
                          <span className="text-slate-600 block">{e.vendorName}</span>
                        ) : (
                          <span className="text-slate-400 text-[10px]">General Operational</span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono">
                        <span className="font-bold text-slate-950 block">{formatINR(e.amountPaise)}</span>
                        {Boolean(e.taxPaise) && (
                          <span className="text-[10px] text-slate-400 block">
                            (Tax: {formatINR(e.taxPaise)} @ {e.taxRate}%)
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <span className="text-slate-700 capitalize">{e.paymentMode.replace(/_/g, ' ')}</span>
                        {e.receiptAttachmentUrl && (
                          <a
                            href={e.receiptAttachmentUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-amber-700 underline text-[10px] flex items-center gap-0.5 mt-0.5"
                          >
                            <span>Receipt</span>
                            <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {e.status === 'approved' ? (
                          <div>
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 uppercase">
                              <Check className="w-3 h-3" /> Approved
                            </span>
                            {e.approvedByName && (
                              <span className="block text-[9px] text-slate-400 mt-0.5">
                                By {e.approvedByName.split(' ')[0]} ({e.approvedByRole})
                              </span>
                            )}
                          </div>
                        ) : e.status === 'rejected' ? (
                          <div>
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-800 uppercase" title={e.rejectionReason}>
                              <X className="w-3 h-3" /> Rejected
                            </span>
                            {e.rejectionReason && (
                              <span className="block text-[9px] text-red-500 truncate max-w-[120px]" title={e.rejectionReason}>
                                {e.rejectionReason}
                              </span>
                            )}
                          </div>
                        ) : (
                          <div>
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 uppercase">
                              <Clock className="w-3 h-3" /> Pending
                            </span>
                            {e.requiresHigherApproval && (
                              <span className="block text-[9px] text-amber-700 mt-0.5 font-semibold">
                                &gt; ₹25k: Needs GM/Finance
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        {e.status === 'pending' && canUserApproveThis ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              onClick={() => handleApprove(e, true)}
                              title="Authorize and Approve Expense"
                              className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-md transition-colors"
                            >
                              <Check className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleApprove(e, false)}
                              title="Reject Expense"
                              className="p-1.5 text-red-600 hover:bg-red-50 rounded-md transition-colors"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        ) : e.status === 'pending' && !canUserApproveThis ? (
                          <span className="text-[10px] text-slate-400 italic">Exceeds limit</span>
                        ) : (
                          <span className="text-[10px] text-slate-400 font-mono">Logged</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Submit Expense Record Modal */}
      {isModalOpen && (
        <Modal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          title="Submit Expense Record"
          subtitle="File commercial or site expense with tax breakdown, payment mode, and receipt attachment."
          maxWidth="max-w-2xl"
        >
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Expense Title *</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Indiranagar Showroom Display Lighting"
                  className="w-full text-xs bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-slate-800"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Category *</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as any)}
                  className="w-full text-xs bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-slate-800"
                >
                  <option value="Showroom Rent">Showroom Rent</option>
                  <option value="Display Mockup">Display Mockup</option>
                  <option value="Marketing & Ads">Marketing &amp; Ads</option>
                  <option value="Travel & Site Survey">Travel &amp; Site Survey</option>
                  <option value="Utilities">Utilities</option>
                  <option value="Staff Welfare">Staff Welfare</option>
                  <option value="Tools & Software">Tools &amp; Software</option>
                  <option value="Sample Kits">Sample Kits</option>
                  <option value="Site Consumables">Site Consumables</option>
                  <option value="Miscellaneous">Miscellaneous</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Experience Centre *</label>
                <select
                  value={storeId}
                  onChange={(e) => setStoreId(e.target.value)}
                  required
                  className="w-full text-xs bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-slate-800"
                >
                  {stores.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Beneficiary (Paid To) *</label>
                <input
                  type="text"
                  required
                  value={paidTo}
                  onChange={(e) => setPaidTo(e.target.value)}
                  placeholder="e.g. Havells Lighting Partner"
                  className="w-full text-xs bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-slate-800"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Expense Date *</label>
                <input
                  type="date"
                  required
                  value={expenseDate}
                  onChange={(e) => setExpenseDate(e.target.value)}
                  className="w-full text-xs bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-slate-800"
                />
              </div>
            </div>

            {/* Financial Amounts with Tax Calculation */}
            <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-2">
              <span className="text-xs font-bold text-slate-800 uppercase tracking-wider block">
                Financial Amount &amp; Tax (GST)
              </span>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Taxable Amount (₹) *</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={taxableRupees}
                    onChange={(e) => setTaxableRupees(e.target.value)}
                    className="w-full text-xs bg-white border border-slate-300 rounded-lg px-3 py-2 text-slate-800 font-mono font-bold"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">GST Rate %</label>
                  <select
                    value={taxRate}
                    onChange={(e) => setTaxRate(Number(e.target.value))}
                    className="w-full text-xs bg-white border border-slate-300 rounded-lg px-3 py-2 text-slate-800"
                  >
                    <option value="18">18% GST (Standard)</option>
                    <option value="28">28% GST (Luxury appliances)</option>
                    <option value="12">12% GST</option>
                    <option value="5">5% GST</option>
                    <option value="0">0% (Nil / Exempt)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Gross Total (₹)</label>
                  <div className="w-full text-xs bg-slate-100 border border-slate-300 rounded-lg px-3 py-2 font-mono font-bold text-slate-900">
                    {formatINR(grossAmountPaise)}
                  </div>
                </div>
              </div>

              {grossAmountPaise > STORE_MANAGER_EXPENSE_LIMIT_PAISE && (
                <div className="p-2 bg-amber-50 rounded border border-amber-200 text-[11px] text-amber-800 flex items-start gap-1.5 mt-2">
                  <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                  <span>
                    <strong>Notice:</strong> This expense of {formatINR(grossAmountPaise)} exceeds the Store Manager limit (₹25,000) and will be routed to the General Manager / Finance authorization queue.
                  </span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Payment Mode *</label>
                <select
                  value={paymentMode}
                  onChange={(e) => setPaymentMode(e.target.value as any)}
                  className="w-full text-xs bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-slate-800"
                >
                  <option value="COMPANY_CARD">Company Credit Card</option>
                  <option value="NEFT_RTGS">NEFT / RTGS Bank Transfer</option>
                  <option value="UPI">UPI / GPay</option>
                  <option value="PETTY_CASH">Store Petty Cash</option>
                  <option value="CHEQUE">Cheque</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Linked Project (Optional)</label>
                <select
                  value={projectId}
                  onChange={(e) => setProjectId(e.target.value)}
                  className="w-full text-xs bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-slate-800"
                >
                  <option value="">No linked project</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.projectCode} - {p.clientName}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Linked Vendor (Optional)</label>
                <select
                  value={vendorId}
                  onChange={(e) => setVendorId(e.target.value)}
                  className="w-full text-xs bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-slate-800"
                >
                  <option value="">No linked vendor</option>
                  {vendors.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.companyName}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Receipt Attachment URL</label>
                <input
                  type="url"
                  value={receiptAttachmentUrl}
                  onChange={(e) => setReceiptAttachmentUrl(e.target.value)}
                  placeholder="https://drive.google.com/... or receipt link"
                  className="w-full text-xs bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-slate-800"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Invoice / Tax Bill #</label>
                <input
                  type="text"
                  value={invoiceRef}
                  onChange={(e) => setInvoiceRef(e.target.value)}
                  placeholder="e.g. TAX-INV-2026-991"
                  className="w-full text-xs bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-slate-800 font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Business Justification / Remarks</label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Purpose of expense, warranty details, or site supervisor notes..."
                className="w-full text-xs bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-slate-800"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-lg shadow-xs"
              >
                {isSaving ? 'Submitting...' : 'Submit Expense'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
