import React, { useState } from 'react';
import {
  PackageCheck,
  Search,
  Receipt,
  Calendar,
  CheckCircle2,
  Clock,
  ArrowRight,
  TrendingUp,
} from 'lucide-react';
import { Booking, Store } from '../../types/erp';
import { formatINR, formatCompactINR, formatDate } from '../../utils/formatters';
import { StatusBadge, Modal } from '../common/UIComponents';

interface BookingsViewProps {
  bookings: Booking[];
  stores: Store[];
  selectedStoreId: string;
  onRecordPaymentForBooking: (booking: Booking) => void;
  onNavigateToProjects: () => void;
}

export function BookingsView({
  bookings,
  stores,
  selectedStoreId,
  onRecordPaymentForBooking,
  onNavigateToProjects,
}: BookingsViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const filtered = bookings.filter((b) => {
    if (selectedStoreId !== 'all' && b.storeId !== selectedStoreId) return false;
    if (statusFilter !== 'all' && b.status !== statusFilter) return false;
    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      const matchClient = b.clientName.toLowerCase().includes(q);
      const matchOrder = b.orderNumber.toLowerCase().includes(q);
      if (!matchClient && !matchOrder) return false;
    }
    return true;
  });

  const totalContractPaise = filtered.reduce((sum, b) => sum + (b.totalContractPaise || 0), 0);
  const totalCollectedPaise = filtered.reduce((sum, b) => sum + (b.totalCollectedPaise || 0), 0);
  const totalOutstandingPaise = filtered.reduce((sum, b) => sum + (b.outstandingPaise || 0), 0);

  return (
    <div className="space-y-4">
      {/* Financial Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs">
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">Total Booked Value</span>
          <span className="text-xl font-bold font-mono text-slate-900 mt-1 block">{formatINR(totalContractPaise)}</span>
          <span className="text-xs text-slate-400">{filtered.length} active project contracts</span>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs">
          <span className="text-[11px] font-bold text-emerald-600 uppercase tracking-wider block">Total Collected Funds</span>
          <span className="text-xl font-bold font-mono text-emerald-700 mt-1 block">{formatINR(totalCollectedPaise)}</span>
          <span className="text-xs text-slate-400">
            {totalContractPaise > 0 ? `${Math.round((totalCollectedPaise / totalContractPaise) * 100)}% realization` : '0%'}
          </span>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs">
          <span className="text-[11px] font-bold text-amber-600 uppercase tracking-wider block">Pending Milestone Receivables</span>
          <span className="text-xl font-bold font-mono text-amber-700 mt-1 block">{formatINR(totalOutstandingPaise)}</span>
          <span className="text-xs text-slate-400">Linked to design freeze &amp; dispatch</span>
        </div>
      </div>

      {/* Top Filter Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
          <div className="relative min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by order # or client name..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden focus:border-amber-500"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter bookings by status"
            className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-hidden text-slate-700"
          >
            <option value="all">All Order Statuses</option>
            <option value="confirmed">Confirmed</option>
            <option value="design_in_progress">Design In Progress</option>
            <option value="production">Factory Production</option>
            <option value="installation">Site Installation</option>
            <option value="completed">Completed Handover</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>

        <button
          onClick={onNavigateToProjects}
          className="text-xs font-semibold text-slate-700 hover:text-slate-900 flex items-center gap-1.5 py-1.5 px-3 rounded-lg border border-slate-200 hover:bg-slate-50"
        >
          <span>View Execution Projects</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Orders Table */}
      <div className="bg-white rounded-xl border border-slate-200/90 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700 border-collapse">
            <thead className="bg-slate-50/90 text-slate-500 border-b border-slate-200 text-[11px] uppercase tracking-wider font-semibold">
              <tr>
                <th className="py-3 px-4">Order #</th>
                <th className="py-3 px-4">Client</th>
                <th className="py-3 px-4">Contract Value</th>
                <th className="py-3 px-4">Collected</th>
                <th className="py-3 px-4">Outstanding</th>
                <th className="py-3 px-4">Handover Date</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    No confirmed orders found. Convert an accepted quotation to initialize an order.
                  </td>
                </tr>
              ) : (
                filtered.map((b) => {
                  const percentCollected = b.totalContractPaise > 0
                    ? Math.round((b.totalCollectedPaise / b.totalContractPaise) * 100)
                    : 0;
                  return (
                    <tr key={b.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4 font-mono font-bold text-slate-900">
                        {b.orderNumber}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-900">
                        {b.clientName}
                      </td>
                      <td className="py-3 px-4 font-mono font-bold text-slate-950">
                        {formatINR(b.totalContractPaise)}
                      </td>
                      <td className="py-3 px-4 font-mono text-emerald-700">
                        {formatINR(b.totalCollectedPaise)}
                        <span className="block text-[10px] text-slate-500 font-sans">
                          {percentCollected}% paid
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono font-semibold text-amber-700">
                        {formatINR(b.outstandingPaise)}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600 text-[11px]">
                        {formatDate(b.targetHandoverDate)}
                      </td>
                      <td className="py-3 px-4">
                        <StatusBadge status={b.status} />
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={() => onRecordPaymentForBooking(b)}
                          className="inline-flex items-center gap-1 px-3 py-1 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[11px] rounded-md transition-colors"
                        >
                          <Receipt className="w-3.5 h-3.5" />
                          <span>Record Payment</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
