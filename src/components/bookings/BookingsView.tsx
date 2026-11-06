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
  Users,
  Eye,
  FileCheck,
  Building2,
  AlertCircle,
  Plus,
  Shield,
  Layers,
} from 'lucide-react';
import { Booking, Quotation, Employee, Store, BookingPaymentMilestone } from '../../types/erp';
import { formatINR, formatCompactINR, formatDate, rupeesToPaise } from '../../utils/formatters';
import { StatusBadge, Modal } from '../common/UIComponents';
import { convertQuotationToBooking } from '../../services/erpDataService';
import { auth } from '../../firebase/config';

interface BookingsViewProps {
  bookings: Booking[];
  quotations?: Quotation[];
  employees?: Employee[];
  stores: Store[];
  selectedStoreId: string;
  onRecordPaymentForBooking: (booking: Booking) => void;
  onNavigateToProjects: () => void;
}

export function BookingsView({
  bookings,
  quotations = [],
  employees = [],
  stores,
  selectedStoreId,
  onRecordPaymentForBooking,
  onNavigateToProjects,
}: BookingsViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [activeBookingDetails, setActiveBookingDetails] = useState<Booking | null>(null);

  // Convert Quote Modal
  const [isConvertModalOpen, setIsConvertModalOpen] = useState(false);
  const [selectedQuoteId, setSelectedQuoteId] = useState('');
  const [advanceRupees, setAdvanceRupees] = useState('');
  const [handoverDate, setHandoverDate] = useState('');
  const [assignedDesignerId, setAssignedDesignerId] = useState('');
  const [assignedPmId, setAssignedPmId] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [convertError, setConvertError] = useState<string | null>(null);

  const designers = employees.filter((e) =>
    e.role.includes('designer') || e.department === 'Design'
  );
  const projectManagers = employees.filter((e) =>
    e.role === 'project_manager' || e.role === 'site_engineer' || e.department.includes('Project')
  );

  // Filter accepted or approved quotations not yet converted
  const unconvertedQuotations = quotations.filter((q) => {
    const alreadyBooked = bookings.some((b) => b.quotationId === q.id);
    return !alreadyBooked && (q.status === 'accepted' || q.status === 'approved' || q.status === 'shared');
  });

  const filtered = bookings.filter((b) => {
    if (selectedStoreId !== 'all' && b.storeId !== selectedStoreId) return false;
    if (statusFilter !== 'all' && b.status !== statusFilter) return false;
    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      const matchClient = b.clientName.toLowerCase().includes(q);
      const matchOrder = b.orderNumber.toLowerCase().includes(q);
      const matchQuote = b.quoteNumber?.toLowerCase().includes(q);
      if (!matchClient && !matchOrder && !matchQuote) return false;
    }
    return true;
  });

  const totalContractPaise = filtered.reduce((sum, b) => sum + (b.totalContractPaise || 0), 0);
  const totalCollectedPaise = filtered.reduce((sum, b) => sum + (b.totalCollectedPaise || 0), 0);
  const totalOutstandingPaise = filtered.reduce((sum, b) => sum + (b.outstandingPaise || 0), 0);

  const openConvertModal = () => {
    setConvertError(null);
    if (unconvertedQuotations.length > 0) {
      const first = unconvertedQuotations[0];
      setSelectedQuoteId(first.id);
      setAdvanceRupees(String(Math.round(first.totalPaise * 0.1 / 100)));
    } else {
      setSelectedQuoteId('');
      setAdvanceRupees('');
    }
    setHandoverDate(new Date(Date.now() + 45 * 86400000).toISOString().split('T')[0]);
    if (designers.length > 0) setAssignedDesignerId(designers[0].id);
    if (projectManagers.length > 0) setAssignedPmId(projectManagers[0].id);
    setIsConvertModalOpen(true);
  };

  const handleQuoteSelectionChange = (quoteId: string) => {
    setSelectedQuoteId(quoteId);
    const target = quotations.find((q) => q.id === quoteId);
    if (target) {
      setAdvanceRupees(String(Math.round(target.totalPaise * 0.1 / 100)));
    }
  };

  const handleConvertQuotation = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetQuote = quotations.find((q) => q.id === selectedQuoteId);
    if (!targetQuote) {
      setConvertError('Please select a valid accepted quotation.');
      return;
    }

    // Check duplicate in current memory state as well
    const duplicate = bookings.find((b) => b.quotationId === targetQuote.id);
    if (duplicate) {
      setConvertError(`Duplicate booking blocked: Quotation ${targetQuote.quoteNumber} has already been converted to Order #${duplicate.orderNumber}.`);
      return;
    }

    setIsSubmitting(true);
    setConvertError(null);

    try {
      const advPaise = rupeesToPaise(advanceRupees);
      const userEmail = auth.currentUser?.email || 'admin@elaraliving.in';
      const designer = employees.find((e) => e.id === assignedDesignerId);
      const pm = employees.find((e) => e.id === assignedPmId);

      await convertQuotationToBooking(
        targetQuote,
        advPaise,
        handoverDate || new Date(Date.now() + 45 * 86400000).toISOString(),
        userEmail,
        {
          designerId: designer?.id,
          designerName: designer?.fullName,
          projectManagerId: pm?.id,
          projectManagerName: pm?.fullName,
          salesOwnerName: targetQuote.salesOwnerName,
        }
      );

      setIsConvertModalOpen(false);
      alert(`Success! Quotation ${targetQuote.quoteNumber} converted into an active Booking Order.`);
    } catch (err: any) {
      setConvertError(err.message || 'Error converting quotation.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Financial Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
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
          <span className="text-[11px] font-bold text-amber-600 uppercase tracking-wider block">Pending Receivables</span>
          <span className="text-xl font-bold font-mono text-amber-700 mt-1 block">{formatINR(totalOutstandingPaise)}</span>
          <span className="text-xs text-slate-400">Linked to production &amp; dispatch milestones</span>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs flex flex-col justify-between">
          <div>
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">Execution Alignment</span>
            <span className="text-sm font-bold text-slate-800 mt-1 block">11-Stage Milestone Flow</span>
          </div>
          <button
            onClick={onNavigateToProjects}
            className="mt-2 text-xs font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 py-1.5 px-3 rounded-lg flex items-center justify-between border border-amber-200 transition-colors"
          >
            <span>Open Execution Board</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Filter and Action Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
          <div className="relative min-w-[240px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by order #, quote # or client..."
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

        <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
          <button
            onClick={openConvertModal}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-lg shadow-xs transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Convert Accepted Quote</span>
          </button>
        </div>
      </div>

      {/* Orders Table */}
      <div className="bg-white rounded-xl border border-slate-200/90 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700 border-collapse">
            <thead className="bg-slate-50/90 text-slate-500 border-b border-slate-200 text-[11px] uppercase tracking-wider font-semibold">
              <tr>
                <th className="py-3 px-4">Order &amp; Quote #</th>
                <th className="py-3 px-4">Client &amp; Store</th>
                <th className="py-3 px-4">Assigned Team</th>
                <th className="py-3 px-4">Contract Value</th>
                <th className="py-3 px-4">Collected</th>
                <th className="py-3 px-4">Outstanding</th>
                <th className="py-3 px-4">Target Handover</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    No confirmed orders found. Convert an accepted quotation to initialize an order.
                  </td>
                </tr>
              ) : (
                filtered.map((b) => {
                  const percentCollected = b.totalContractPaise > 0
                    ? Math.round((b.totalCollectedPaise / b.totalContractPaise) * 100)
                    : 0;
                  const store = stores.find((s) => s.id === b.storeId);
                  return (
                    <tr key={b.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4">
                        <span className="font-mono font-bold text-slate-900 block">{b.orderNumber}</span>
                        {b.quoteNumber && (
                          <span className="text-[10px] text-slate-400 font-mono block">Quote: {b.quoteNumber}</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-semibold text-slate-900 block">{b.clientName}</span>
                        <span className="text-[10px] text-slate-500 flex items-center gap-1">
                          <Building2 className="w-3 h-3 text-slate-400" />
                          {store?.name || b.storeName || 'Experience Centre'}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="space-y-0.5">
                          <span className="text-[11px] text-slate-700 block font-medium">
                            <span className="text-slate-400 font-normal">Des: </span>
                            {b.assignedDesignerName || 'Lead Designer'}
                          </span>
                          <span className="text-[11px] text-slate-500 block">
                            <span className="text-slate-400 font-normal">PM: </span>
                            {b.assignedProjectManagerName || 'Rohit Kulkarni'}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono font-bold text-slate-950">
                        {formatINR(b.totalContractPaise)}
                      </td>
                      <td className="py-3 px-4 font-mono text-emerald-700">
                        {formatINR(b.totalCollectedPaise)}
                        <span className="block text-[10px] text-slate-500 font-sans">
                          {percentCollected}% realized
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
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => setActiveBookingDetails(b)}
                            title="View Full Booking Dossier & Milestones"
                            className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => onRecordPaymentForBooking(b)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[11px] rounded-md transition-colors"
                          >
                            <Receipt className="w-3.5 h-3.5" />
                            <span>Payment</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Booking Dossier Modal */}
      {activeBookingDetails && (
        <Modal
          isOpen={Boolean(activeBookingDetails)}
          onClose={() => setActiveBookingDetails(null)}
          title={`Booking Dossier: Order #${activeBookingDetails.orderNumber}`}
          maxWidth="max-w-4xl"
        >
          <div className="space-y-5">
            {/* Top overview banner */}
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="text-xs text-slate-400 uppercase font-semibold block">Client Name</span>
                <span className="text-base font-bold text-slate-900">{activeBookingDetails.clientName}</span>
                {activeBookingDetails.quoteNumber && (
                  <span className="text-xs text-slate-500 font-mono block">Linked Quotation: {activeBookingDetails.quoteNumber}</span>
                )}
              </div>
              <div>
                <span className="text-xs text-slate-400 uppercase font-semibold block">Booking Date</span>
                <span className="text-xs font-semibold text-slate-700">{formatDate(activeBookingDetails.bookingDate)}</span>
              </div>
              <div>
                <span className="text-xs text-slate-400 uppercase font-semibold block">Target Handover</span>
                <span className="text-xs font-semibold text-slate-700">{formatDate(activeBookingDetails.targetHandoverDate)}</span>
              </div>
              <div>
                <span className="text-xs text-slate-400 uppercase font-semibold block">Status</span>
                <StatusBadge status={activeBookingDetails.status} />
              </div>
            </div>

            {/* Financial Breakdown & Assigned Team Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Financial Breakdown */}
              <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
                <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5 border-b border-slate-100 pb-2">
                  <Receipt className="w-4 h-4 text-amber-600" />
                  <span>Contract Financial Breakdown</span>
                </h4>
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between py-1 border-b border-slate-50">
                    <span className="text-slate-500">Order Taxable Value:</span>
                    <span className="font-mono font-semibold text-slate-800">{formatINR(activeBookingDetails.orderValuePaise || activeBookingDetails.totalContractPaise)}</span>
                  </div>
                  {Boolean(activeBookingDetails.discountPaise) && (
                    <div className="flex justify-between py-1 border-b border-slate-50">
                      <span className="text-slate-500">Commercial Discount:</span>
                      <span className="font-mono text-emerald-600">- {formatINR(activeBookingDetails.discountPaise)}</span>
                    </div>
                  )}
                  <div className="flex justify-between py-1 border-b border-slate-50">
                    <span className="text-slate-500">GST (Goods &amp; Services Tax):</span>
                    <span className="font-mono text-slate-800">{formatINR(activeBookingDetails.taxPaise || 0)}</span>
                  </div>
                  <div className="flex justify-between py-1.5 bg-slate-50 px-2 rounded-lg font-bold">
                    <span className="text-slate-900">Total Contract Value:</span>
                    <span className="font-mono text-slate-950 text-sm">{formatINR(activeBookingDetails.totalContractPaise)}</span>
                  </div>
                  <div className="flex justify-between py-1 text-emerald-700 font-semibold">
                    <span>Total Realized / Collected:</span>
                    <span className="font-mono">{formatINR(activeBookingDetails.totalCollectedPaise)}</span>
                  </div>
                  <div className="flex justify-between py-1 text-amber-700 font-bold border-t border-slate-100 pt-2">
                    <span>Outstanding Receivables:</span>
                    <span className="font-mono">{formatINR(activeBookingDetails.outstandingPaise)}</span>
                  </div>
                </div>
              </div>

              {/* Assigned Team */}
              <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
                <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5 border-b border-slate-100 pb-2">
                  <Users className="w-4 h-4 text-amber-600" />
                  <span>Assigned Project Team</span>
                </h4>
                <div className="space-y-3 text-xs">
                  <div className="bg-slate-50 p-2.5 rounded-lg">
                    <span className="text-[10px] text-slate-400 font-semibold uppercase block">Interior Designer</span>
                    <span className="text-xs font-bold text-slate-900 block mt-0.5">
                      {activeBookingDetails.assignedDesignerName || 'Lead Interior Designer'}
                    </span>
                    <span className="text-[11px] text-slate-500">Responsible for design approvals, finishes and BOM specifications</span>
                  </div>

                  <div className="bg-slate-50 p-2.5 rounded-lg">
                    <span className="text-[10px] text-slate-400 font-semibold uppercase block">Execution Project Manager</span>
                    <span className="text-xs font-bold text-slate-900 block mt-0.5">
                      {activeBookingDetails.assignedProjectManagerName || 'Rohit Kulkarni (Execution PM)'}
                    </span>
                    <span className="text-[11px] text-slate-500">Responsible for factory dispatch, site civil readiness &amp; installation</span>
                  </div>

                  <div className="bg-slate-50 p-2.5 rounded-lg">
                    <span className="text-[10px] text-slate-400 font-semibold uppercase block">Sales Owner</span>
                    <span className="text-xs font-bold text-slate-900 block mt-0.5">
                      {activeBookingDetails.salesOwnerName || 'Senior Sales Consultant'}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Payment Milestones Schedule */}
            <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
              <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5 border-b border-slate-100 pb-2">
                <Clock className="w-4 h-4 text-amber-600" />
                <span>Payment Milestones Schedule</span>
              </h4>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-50 text-slate-500 text-[10px] uppercase font-semibold border-b border-slate-200">
                    <tr>
                      <th className="py-2 px-3">Milestone</th>
                      <th className="py-2 px-3">%</th>
                      <th className="py-2 px-3">Milestone Amount</th>
                      <th className="py-2 px-3">Due Date</th>
                      <th className="py-2 px-3">Paid Amount</th>
                      <th className="py-2 px-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {activeBookingDetails.milestoneSchedule && activeBookingDetails.milestoneSchedule.length > 0 ? (
                      activeBookingDetails.milestoneSchedule.map((ms) => (
                        <tr key={ms.id}>
                          <td className="py-2.5 px-3 font-semibold text-slate-900">{ms.name}</td>
                          <td className="py-2.5 px-3 font-mono">{ms.percentage}%</td>
                          <td className="py-2.5 px-3 font-mono font-bold text-slate-900">{formatINR(ms.amountPaise)}</td>
                          <td className="py-2.5 px-3 font-mono text-slate-600">{formatDate(ms.dueDate)}</td>
                          <td className="py-2.5 px-3 font-mono text-emerald-700">{formatINR(ms.paidAmountPaise)}</td>
                          <td className="py-2.5 px-3">
                            <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                              ms.status === 'paid'
                                ? 'bg-emerald-100 text-emerald-800'
                                : ms.status === 'partially_paid'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-slate-100 text-slate-600'
                            }`}>
                              {ms.status.replace('_', ' ')}
                            </span>
                          </td>
                        </tr>
                      ))
                    ) : (
                      // Default 4 milestones display
                      <>
                        <tr>
                          <td className="py-2.5 px-3 font-semibold text-slate-900">1. Booking Advance (10%)</td>
                          <td className="py-2.5 px-3 font-mono">10%</td>
                          <td className="py-2.5 px-3 font-mono font-bold">{formatINR(Math.round(activeBookingDetails.totalContractPaise * 0.1))}</td>
                          <td className="py-2.5 px-3 font-mono">{formatDate(activeBookingDetails.bookingDate)}</td>
                          <td className="py-2.5 px-3 font-mono text-emerald-700">{formatINR(activeBookingDetails.totalCollectedPaise)}</td>
                          <td className="py-2.5 px-3"><span className="bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded text-[10px] font-bold">PAID</span></td>
                        </tr>
                        <tr>
                          <td className="py-2.5 px-3 font-semibold text-slate-900">2. Design &amp; Production Freeze (40%)</td>
                          <td className="py-2.5 px-3 font-mono">40%</td>
                          <td className="py-2.5 px-3 font-mono font-bold">{formatINR(Math.round(activeBookingDetails.totalContractPaise * 0.4))}</td>
                          <td className="py-2.5 px-3 font-mono">Pending Freeze</td>
                          <td className="py-2.5 px-3 font-mono text-slate-400">₹0</td>
                          <td className="py-2.5 px-3"><span className="bg-slate-100 text-slate-600 px-2 py-0.5 rounded text-[10px] font-bold">PENDING</span></td>
                        </tr>
                        <tr>
                          <td className="py-2.5 px-3 font-semibold text-slate-900">3. Factory Dispatch Payment (40%)</td>
                          <td className="py-2.5 px-3 font-mono">40%</td>
                          <td className="py-2.5 px-3 font-mono font-bold">{formatINR(Math.round(activeBookingDetails.totalContractPaise * 0.4))}</td>
                          <td className="py-2.5 px-3 font-mono">Prior to Dispatch</td>
                          <td className="py-2.5 px-3 font-mono text-slate-400">₹0</td>
                          <td className="py-2.5 px-3"><span className="bg-slate-100 text-slate-600 px-2 py-0.5 rounded text-[10px] font-bold">PENDING</span></td>
                        </tr>
                        <tr>
                          <td className="py-2.5 px-3 font-semibold text-slate-900">4. Final Handover &amp; Snag Closure (10%)</td>
                          <td className="py-2.5 px-3 font-mono">10%</td>
                          <td className="py-2.5 px-3 font-mono font-bold">{formatINR(Math.round(activeBookingDetails.totalContractPaise * 0.1))}</td>
                          <td className="py-2.5 px-3 font-mono">{formatDate(activeBookingDetails.targetHandoverDate)}</td>
                          <td className="py-2.5 px-3 font-mono text-slate-400">₹0</td>
                          <td className="py-2.5 px-3"><span className="bg-slate-100 text-slate-600 px-2 py-0.5 rounded text-[10px] font-bold">PENDING</span></td>
                        </tr>
                      </>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Bottom Actions */}
            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => {
                  setActiveBookingDetails(null);
                  onNavigateToProjects();
                }}
                className="text-xs font-semibold text-slate-700 hover:text-slate-900 flex items-center gap-1.5"
              >
                <Layers className="w-4 h-4 text-slate-500" />
                <span>Jump to Execution Board</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const b = activeBookingDetails;
                  setActiveBookingDetails(null);
                  onRecordPaymentForBooking(b);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-lg shadow-xs"
              >
                <Receipt className="w-4 h-4" />
                <span>Record Milestone Payment</span>
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Convert Quotation Modal */}
      {isConvertModalOpen && (
        <Modal
          isOpen={isConvertModalOpen}
          onClose={() => setIsConvertModalOpen(false)}
          title="Convert Accepted Quotation into Confirmed Booking"
          maxWidth="max-w-xl"
        >
          <form onSubmit={handleConvertQuotation} className="space-y-4">
            {convertError && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                <span>{convertError}</span>
              </div>
            )}

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 uppercase">Select Accepted Quotation *</label>
              <select
                value={selectedQuoteId}
                onChange={(e) => handleQuoteSelectionChange(e.target.value)}
                required
                className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800"
              >
                <option value="">-- Choose Accepted Quotation --</option>
                {unconvertedQuotations.map((q) => (
                  <option key={q.id} value={q.id}>
                    {q.quoteNumber} — {q.clientName} (Total: {formatINR(q.totalPaise)}) [{q.status.toUpperCase()}]
                  </option>
                ))}
              </select>
              {unconvertedQuotations.length === 0 && (
                <span className="text-[11px] text-amber-600 block mt-1">
                  No pending unconverted quotations found. Ensure quotation status is set to &apos;accepted&apos; or &apos;approved&apos;.
                </span>
              )}
            </div>

            {selectedQuoteId && (
              <div className="bg-amber-50/60 p-3 rounded-lg border border-amber-200 text-xs space-y-1 text-slate-800">
                <div className="flex justify-between">
                  <span className="text-slate-500">Quotation Total:</span>
                  <span className="font-mono font-bold">
                    {formatINR(quotations.find((q) => q.id === selectedQuoteId)?.totalPaise || 0)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Recommended Booking Advance (10%):</span>
                  <span className="font-mono font-semibold text-emerald-700">
                    {formatINR(Math.round((quotations.find((q) => q.id === selectedQuoteId)?.totalPaise || 0) * 0.1))}
                  </span>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 uppercase">Advance Amount Received (₹) *</label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  required
                  value={advanceRupees}
                  onChange={(e) => setAdvanceRupees(e.target.value)}
                  placeholder="e.g. 50000"
                  className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800 font-mono font-semibold"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 uppercase">Target Handover Date *</label>
                <input
                  type="date"
                  required
                  value={handoverDate}
                  onChange={(e) => setHandoverDate(e.target.value)}
                  className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 uppercase">Assign Interior Designer</label>
                <select
                  value={assignedDesignerId}
                  onChange={(e) => setAssignedDesignerId(e.target.value)}
                  className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800"
                >
                  <option value="">-- Choose Designer --</option>
                  {designers.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.fullName} ({d.designation})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 uppercase">Assign Project Manager</label>
                <select
                  value={assignedPmId}
                  onChange={(e) => setAssignedPmId(e.target.value)}
                  className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800"
                >
                  <option value="">-- Choose Project Manager --</option>
                  {projectManagers.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.fullName} ({p.designation})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-[11px] text-slate-500 flex items-start gap-2">
              <Shield className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>
                <strong>Idempotent Transaction Guarantee:</strong> Duplicate bookings are strictly prevented. This will atomically initialize Order Booking and the 11-stage Execution Board in Cloud Firestore.
              </span>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsConvertModalOpen(false)}
                className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting || !selectedQuoteId}
                className="px-4 py-2 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-bold text-xs rounded-lg shadow-xs"
              >
                {isSubmitting ? 'Converting...' : 'Confirm & Initialize Order'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
