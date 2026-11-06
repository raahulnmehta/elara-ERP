import React, { useState } from 'react';
import { BarChart3, Download, TrendingUp, Receipt, Users, Hammer, CircleDollarSign } from 'lucide-react';
import { Store, Lead, Booking, Payment, Project, Expense } from '../../types/erp';
import { formatCompactINR, formatINR, formatDate } from '../../utils/formatters';

interface ReportsViewProps {
  stores: Store[];
  leads: Lead[];
  bookings: Booking[];
  payments: Payment[];
  projects: Project[];
  expenses: Expense[];
  selectedStoreId: string;
}

export function ReportsView({
  stores,
  leads,
  bookings,
  payments,
  projects,
  expenses,
  selectedStoreId,
}: ReportsViewProps) {
  const [reportType, setReportType] = useState<'sales_revenue' | 'collections' | 'lead_funnel' | 'pnl_burn'>('sales_revenue');

  const filterByStore = <T extends { storeId?: string }>(items: T[]): T[] => {
    if (selectedStoreId === 'all') return items;
    return items.filter((item) => item.storeId === selectedStoreId);
  };

  const filteredBookings = filterByStore(bookings);
  const filteredPayments = filterByStore(payments);
  const filteredLeads = filterByStore(leads);
  const filteredExpenses = filterByStore(expenses);

  const totalContractPaise = filteredBookings.reduce((sum, b) => sum + (b.totalContractPaise || 0), 0);
  const totalCollectionsPaise = filteredPayments
    .filter((p) => p.status === 'received' || p.status === 'cleared')
    .reduce((sum, p) => sum + (p.isAdjustment ? -p.amountPaise : p.amountPaise), 0);
  const totalExpensesPaise = filteredExpenses.reduce((sum, e) => sum + (e.amountPaise || 0), 0);
  const netOperatingMarginPaise = totalCollectionsPaise - totalExpensesPaise;

  const exportReportCSV = () => {
    let headers: string[] = [];
    let rows: (string | number)[][] = [];
    let filename = `Elara_Living_Report_${reportType}.csv`;

    if (reportType === 'sales_revenue') {
      headers = ['Order #', 'Client Name', 'Experience Centre', 'Total Contract (INR)', 'Collected (INR)', 'Outstanding (INR)', 'Handover Date', 'Status'];
      rows = filteredBookings.map((b) => {
        const store = stores.find((s) => s.id === b.storeId);
        return [
          b.orderNumber,
          `"${b.clientName}"`,
          `"${store?.name || 'General'}"`,
          (b.totalContractPaise / 100).toFixed(2),
          (b.totalCollectedPaise / 100).toFixed(2),
          (b.outstandingPaise / 100).toFixed(2),
          b.targetHandoverDate,
          b.status,
        ];
      });
    } else if (reportType === 'collections') {
      headers = ['Receipt #', 'Client Name', 'Mode', 'Transaction Ref', 'Milestone', 'Amount (INR)', 'Payment Date', 'Status'];
      rows = filteredPayments.map((p) => [
        p.receiptNumber,
        `"${p.clientName}"`,
        p.paymentMode,
        p.transactionRef,
        p.milestone,
        (p.amountPaise / 100).toFixed(2),
        p.paymentDate,
        p.status,
      ]);
    } else if (reportType === 'pnl_burn') {
      headers = ['Expense Title', 'Category', 'Store', 'Paid To', 'Amount (INR)', 'Date'];
      rows = filteredExpenses.map((e) => {
        const store = stores.find((s) => s.id === e.storeId);
        return [
          `"${e.title}"`,
          e.category,
          `"${store?.name || 'Central'}"`,
          `"${e.paidTo}"`,
          (e.amountPaise / 100).toFixed(2),
          e.expenseDate,
        ];
      });
    } else {
      headers = ['Client Name', 'Phone', 'Scope', 'Property Type', 'Budget (INR)', 'Stage', 'Source', 'Date'];
      rows = filteredLeads.map((l) => [
        `"${l.clientName}"`,
        l.phone,
        l.projectType,
        l.propertyType,
        (l.budgetRangePaise / 100).toFixed(2),
        l.stage,
        l.source,
        l.createdAt,
      ]);
    }

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-4">
      {/* Executive Financial P&L Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs">
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">Total Booked Sales</span>
          <span className="text-xl font-bold font-mono text-slate-900 mt-1 block">{formatINR(totalContractPaise)}</span>
          <span className="text-xs text-slate-400">{filteredBookings.length} signed orders</span>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs">
          <span className="text-[11px] font-bold text-emerald-600 uppercase tracking-wider block">Net Cash Realization</span>
          <span className="text-xl font-bold font-mono text-emerald-700 mt-1 block">{formatINR(totalCollectionsPaise)}</span>
          <span className="text-xs text-slate-400">{filteredPayments.length} receipts cleared</span>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs">
          <span className="text-[11px] font-bold text-rose-600 uppercase tracking-wider block">Operating Showroom Burn</span>
          <span className="text-xl font-bold font-mono text-rose-700 mt-1 block">{formatINR(totalExpensesPaise)}</span>
          <span className="text-xs text-slate-400">{filteredExpenses.length} expense vouchers</span>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs">
          <span className="text-[11px] font-bold text-amber-700 uppercase tracking-wider block">Cash Operating Margin</span>
          <span className={`text-xl font-bold font-mono mt-1 block ${netOperatingMarginPaise >= 0 ? 'text-slate-900' : 'text-rose-600'}`}>
            {formatINR(netOperatingMarginPaise)}
          </span>
          <span className="text-xs text-slate-400">Post showroom expenses</span>
        </div>
      </div>

      {/* Report Selector & Export Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setReportType('sales_revenue')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              reportType === 'sales_revenue' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Sales &amp; Orders Revenue
          </button>
          <button
            onClick={() => setReportType('collections')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              reportType === 'collections' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Collections Aging
          </button>
          <button
            onClick={() => setReportType('pnl_burn')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              reportType === 'pnl_burn' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Showroom P&amp;L Burn
          </button>
          <button
            onClick={() => setReportType('lead_funnel')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              reportType === 'lead_funnel' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Lead Conversion Funnel
          </button>
        </div>

        <button
          onClick={exportReportCSV}
          className="flex items-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-lg transition-colors shadow-xs"
        >
          <Download className="w-4 h-4 text-amber-400" />
          <span>Export {reportType.replace(/_/g, ' ').toUpperCase()} (CSV)</span>
        </button>
      </div>

      {/* Report Data Table Preview */}
      <div className="bg-white rounded-xl border border-slate-200/90 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between">
          <span className="font-semibold text-xs text-slate-800 uppercase tracking-wider">
            Live Records Ledger Preview
          </span>
          <span className="text-[11px] text-slate-500 font-mono">
            {reportType === 'sales_revenue' ? `${filteredBookings.length} records` : reportType === 'collections' ? `${filteredPayments.length} receipts` : `${filteredExpenses.length} entries`}
          </span>
        </div>

        <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
          {reportType === 'sales_revenue' && (
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="bg-slate-50 text-slate-500 text-[11px] font-semibold sticky top-0">
                <tr>
                  <th className="py-2.5 px-4">Order #</th>
                  <th className="py-2.5 px-4">Client Name</th>
                  <th className="py-2.5 px-4">Total Contract (INR)</th>
                  <th className="py-2.5 px-4">Collected Funds</th>
                  <th className="py-2.5 px-4">Outstanding</th>
                  <th className="py-2.5 px-4">Target Handover</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredBookings.map((b) => (
                  <tr key={b.id}>
                    <td className="py-2.5 px-4 font-mono font-bold text-slate-900">{b.orderNumber}</td>
                    <td className="py-2.5 px-4 font-semibold text-slate-900">{b.clientName}</td>
                    <td className="py-2.5 px-4 font-mono font-bold text-slate-950">{formatINR(b.totalContractPaise)}</td>
                    <td className="py-2.5 px-4 font-mono text-emerald-700">{formatINR(b.totalCollectedPaise)}</td>
                    <td className="py-2.5 px-4 font-mono text-amber-700 font-semibold">{formatINR(b.outstandingPaise)}</td>
                    <td className="py-2.5 px-4 font-mono text-slate-600">{b.targetHandoverDate}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {reportType === 'collections' && (
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="bg-slate-50 text-slate-500 text-[11px] font-semibold sticky top-0">
                <tr>
                  <th className="py-2.5 px-4">Receipt #</th>
                  <th className="py-2.5 px-4">Client</th>
                  <th className="py-2.5 px-4">Milestone</th>
                  <th className="py-2.5 px-4">Mode / Ref</th>
                  <th className="py-2.5 px-4">Amount (INR)</th>
                  <th className="py-2.5 px-4">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredPayments.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2.5 px-4 font-mono font-bold text-slate-900">{p.receiptNumber}</td>
                    <td className="py-2.5 px-4 font-semibold text-slate-900">{p.clientName}</td>
                    <td className="py-2.5 px-4 capitalize text-slate-700">{p.milestone.replace(/_/g, ' ')}</td>
                    <td className="py-2.5 px-4 text-slate-600 font-mono">{p.paymentMode} - {p.transactionRef}</td>
                    <td className="py-2.5 px-4 font-mono font-bold text-slate-950">{formatINR(p.amountPaise)}</td>
                    <td className="py-2.5 px-4 font-mono text-slate-600">{p.paymentDate}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {reportType === 'pnl_burn' && (
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="bg-slate-50 text-slate-500 text-[11px] font-semibold sticky top-0">
                <tr>
                  <th className="py-2.5 px-4">Expense Title</th>
                  <th className="py-2.5 px-4">Category</th>
                  <th className="py-2.5 px-4">Beneficiary</th>
                  <th className="py-2.5 px-4">Amount (INR)</th>
                  <th className="py-2.5 px-4">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredExpenses.map((e) => (
                  <tr key={e.id}>
                    <td className="py-2.5 px-4 font-semibold text-slate-900">{e.title}</td>
                    <td className="py-2.5 px-4 text-slate-700 font-medium">{e.category}</td>
                    <td className="py-2.5 px-4 text-slate-800">{e.paidTo}</td>
                    <td className="py-2.5 px-4 font-mono font-bold text-slate-950">{formatINR(e.amountPaise)}</td>
                    <td className="py-2.5 px-4 font-mono text-slate-600">{e.expenseDate}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {reportType === 'lead_funnel' && (
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="bg-slate-50 text-slate-500 text-[11px] font-semibold sticky top-0">
                <tr>
                  <th className="py-2.5 px-4">Client Name</th>
                  <th className="py-2.5 px-4">Scope</th>
                  <th className="py-2.5 px-4">Property</th>
                  <th className="py-2.5 px-4">Budget (INR)</th>
                  <th className="py-2.5 px-4">Stage</th>
                  <th className="py-2.5 px-4">Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredLeads.map((l) => (
                  <tr key={l.id}>
                    <td className="py-2.5 px-4 font-semibold text-slate-900">{l.clientName}</td>
                    <td className="py-2.5 px-4 capitalize text-slate-700">{l.projectType.replace(/_/g, ' ')}</td>
                    <td className="py-2.5 px-4 text-slate-600">{l.propertyType}</td>
                    <td className="py-2.5 px-4 font-mono font-bold text-slate-950">{formatINR(l.budgetRangePaise)}</td>
                    <td className="py-2.5 px-4 capitalize font-medium text-amber-700">{l.stage.replace(/_/g, ' ')}</td>
                    <td className="py-2.5 px-4 text-slate-500">{l.source}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
