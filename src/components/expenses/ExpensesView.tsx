import React, { useState } from 'react';
import { CircleDollarSign, Plus, Search, CheckCircle, AlertTriangle, Building2 } from 'lucide-react';
import { Expense, Store } from '../../types/erp';
import { formatINR, formatDate, rupeesToPaise } from '../../utils/formatters';
import { StatusBadge, Modal } from '../common/UIComponents';
import { saveExpense } from '../../services/erpDataService';
import { auth } from '../../firebase/config';

interface ExpensesViewProps {
  expenses: Expense[];
  stores: Store[];
  selectedStoreId: string;
}

export function ExpensesView({ expenses, stores, selectedStoreId }: ExpensesViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [isModalOpen, setIsModalOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [storeId, setStoreId] = useState(selectedStoreId !== 'all' ? selectedStoreId : stores[0]?.id || '');
  const [category, setCategory] = useState<Expense['category']>('Showroom Rent');
  const [amountRupees, setAmountRupees] = useState('45000');
  const [expenseDate, setExpenseDate] = useState(new Date().toISOString().split('T')[0]);
  const [paidTo, setPaidTo] = useState('');
  const [paymentMode, setPaymentMode] = useState('Bank Transfer');
  const [invoiceRef, setInvoiceRef] = useState('');
  const [notes, setNotes] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const filtered = expenses.filter((e) => {
    if (selectedStoreId !== 'all' && e.storeId !== selectedStoreId) return false;
    if (categoryFilter !== 'all' && e.category !== categoryFilter) return false;
    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      const matchTitle = e.title.toLowerCase().includes(q);
      const matchPaid = e.paidTo.toLowerCase().includes(q);
      if (!matchTitle && !matchPaid) return false;
    }
    return true;
  });

  const totalExpensePaise = filtered.reduce((sum, e) => sum + (e.amountPaise || 0), 0);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !paidTo.trim() || !storeId) {
      alert('Title, Beneficiary and Experience Centre are required.');
      return;
    }
    const amtPaise = rupeesToPaise(amountRupees);
    if (amtPaise <= 0) {
      alert('Expense amount must be positive.');
      return;
    }

    setIsSaving(true);
    try {
      const now = new Date().toISOString();
      const userEmail = auth.currentUser?.email || 'accounts@elaraliving.in';

      const newExp: Expense = {
        id: `exp_${Date.now()}`,
        title: title.trim(),
        storeId,
        category,
        amountPaise: amtPaise,
        expenseDate,
        paidTo: paidTo.trim(),
        paymentMode,
        invoiceRef: invoiceRef.trim() || undefined,
        status: 'approved',
        notes: notes.trim() || undefined,
        createdAt: now,
        updatedAt: now,
        createdBy: userEmail,
      };

      await saveExpense(newExp, true);
      setIsModalOpen(false);
      setTitle('');
      setPaidTo('');
    } catch (err: any) {
      alert(err.message);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
          <div className="relative min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search expenses by title or beneficiary..."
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
            <option value="all">All Expense Categories</option>
            <option value="Showroom Rent">Showroom Rent</option>
            <option value="Display Mockup">Display Mockup Upgrades</option>
            <option value="Marketing & Ads">Marketing &amp; Digital Ads</option>
            <option value="Travel & Site Survey">Travel &amp; Site Allowance</option>
            <option value="Utilities">Utilities &amp; Power</option>
            <option value="Staff Welfare">Staff Welfare</option>
            <option value="Sample Kits">Material Sample Kits</option>
          </select>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right hidden sm:block">
            <span className="text-[10px] text-slate-400 uppercase tracking-wider block">Filtered Total Burn</span>
            <span className="font-mono font-bold text-slate-900 text-sm">{formatINR(totalExpensePaise)}</span>
          </div>

          <button
            onClick={() => setIsModalOpen(true)}
            className="flex items-center gap-1.5 px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-lg transition-colors shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span>Record Expense</span>
          </button>
        </div>
      </div>

      {/* Expenses Table */}
      <div className="bg-white rounded-xl border border-slate-200/90 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700 border-collapse">
            <thead className="bg-slate-50/90 text-slate-500 border-b border-slate-200 text-[11px] uppercase tracking-wider font-semibold">
              <tr>
                <th className="py-3 px-4">Expense Title</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Experience Centre</th>
                <th className="py-3 px-4">Beneficiary / Paid To</th>
                <th className="py-3 px-4">Amount (INR)</th>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    No operating expenses logged for this view.
                  </td>
                </tr>
              ) : (
                filtered.map((e) => {
                  const store = stores.find((s) => s.id === e.storeId);
                  return (
                    <tr key={e.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{e.title}</div>
                        {e.invoiceRef && <div className="text-[11px] text-slate-400 font-mono">Inv: {e.invoiceRef}</div>}
                      </td>
                      <td className="py-3 px-4 text-slate-700 font-medium">
                        {e.category}
                      </td>
                      <td className="py-3 px-4 text-slate-600">
                        {store?.name || 'Head Office'}
                      </td>
                      <td className="py-3 px-4 text-slate-800">
                        {e.paidTo}
                        <div className="text-[10px] text-slate-400">{e.paymentMode}</div>
                      </td>
                      <td className="py-3 px-4 font-mono font-bold text-slate-950">
                        {formatINR(e.amountPaise)}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600 text-[11px]">
                        {e.expenseDate}
                      </td>
                      <td className="py-3 px-4">
                        <StatusBadge status={e.status} />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Record Operational Expense"
        subtitle="Tag expenses to experience centres for accurate net margin reporting."
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Expense Title *</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Indiranagar Showroom Monthly Electricity Bill"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Expense Category *</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as any)}
                aria-label="Expense category selection"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
              >
                <option value="Showroom Rent">Showroom Rent</option>
                <option value="Display Mockup">Display Mockup</option>
                <option value="Marketing & Ads">Marketing &amp; Ads</option>
                <option value="Travel & Site Survey">Travel &amp; Site Allowance</option>
                <option value="Utilities">Utilities &amp; Power</option>
                <option value="Staff Welfare">Staff Welfare</option>
                <option value="Tools & Software">Tools &amp; Software Licenses</option>
                <option value="Sample Kits">Sample Kits</option>
                <option value="Miscellaneous">Miscellaneous</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Experience Centre *</label>
              <select
                value={storeId}
                onChange={(e) => setStoreId(e.target.value)}
                aria-label="Experience centre selection for expense"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
              >
                {stores.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.city})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Amount (INR ₹) *</label>
              <input
                type="number"
                required
                value={amountRupees}
                onChange={(e) => setAmountRupees(e.target.value)}
                placeholder="45000"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
              />
              <span className="text-[10px] text-slate-500 font-mono mt-0.5 block">
                {formatINR(rupeesToPaise(amountRupees))}
              </span>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Paid To / Vendor *</label>
              <input
                type="text"
                required
                value={paidTo}
                onChange={(e) => setPaidTo(e.target.value)}
                placeholder="e.g. BESCOM / Landlord Name"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Payment Mode</label>
              <input
                type="text"
                value={paymentMode}
                onChange={(e) => setPaymentMode(e.target.value)}
                placeholder="e.g. Net Banking / Corporate Card"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Expense Date</label>
              <input
                type="date"
                value={expenseDate}
                onChange={(e) => setExpenseDate(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="px-4 py-2 border border-slate-300 text-slate-700 text-xs rounded-lg hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-lg transition-colors"
            >
              {isSaving ? 'Logging...' : 'Record Expense'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
