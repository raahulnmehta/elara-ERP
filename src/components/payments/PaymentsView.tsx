import React, { useState } from 'react';
import {
  Receipt,
  Plus,
  Search,
  Download,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Printer,
  ShieldCheck,
  RotateCcw,
  ExternalLink,
  ShieldAlert,
  Check,
  X,
  FileText,
  BadgeAlert,
} from 'lucide-react';
import { Payment, Booking, Store, PaymentMode } from '../../types/erp';
import { AppUser } from '../../types/auth';
import { formatINR, formatCompactINR, formatDate, formatDateTime, rupeesToPaise } from '../../utils/formatters';
import { StatusBadge, Modal } from '../common/UIComponents';
import { recordPayment, verifyPayment, reversePayment, AUTHORIZED_FINANCE_ROLES } from '../../services/erpDataService';
import { auth } from '../../firebase/config';

interface PaymentsViewProps {
  payments: Payment[];
  bookings: Booking[];
  stores: Store[];
  currentUser?: AppUser | null;
  selectedStoreId: string;
  defaultSelectedBooking?: Booking | null;
  onClearDefaultBooking?: () => void;
}

export function PaymentsView({
  payments,
  bookings,
  stores,
  currentUser,
  selectedStoreId,
  defaultSelectedBooking,
  onClearDefaultBooking,
}: PaymentsViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [modeFilter, setModeFilter] = useState('all');
  const [statusTab, setStatusTab] = useState<'all' | 'pending' | 'verified' | 'reversed'>('all');
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(Boolean(defaultSelectedBooking));
  const [activeReceiptPreview, setActiveReceiptPreview] = useState<Payment | null>(null);

  // Reversal State
  const [reversingPayment, setReversingPayment] = useState<Payment | null>(null);
  const [reversalReason, setReversalReason] = useState('');
  const [isReversing, setIsReversing] = useState(false);
  const [reversalError, setReversalError] = useState<string | null>(null);

  // New Payment state
  const [selectedBookingId, setSelectedBookingId] = useState(defaultSelectedBooking?.id || (bookings[0]?.id || ''));
  const [amountRupees, setAmountRupees] = useState('');
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('NEFT_RTGS');
  const [transactionRef, setTransactionRef] = useState('');
  const [milestone, setMilestone] = useState<string>('10_booking_advance');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().split('T')[0]);
  const [receiptAttachmentUrl, setReceiptAttachmentUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const userRole = currentUser?.role || 'finance_manager';
  const isFinanceAuthorized = AUTHORIZED_FINANCE_ROLES.includes(userRole);

  // Filter bookings by store
  const relevantBookings = bookings.filter((b) =>
    selectedStoreId === 'all' || b.storeId === selectedStoreId
  );

  // KPI Calculations
  const totalOrderValuePaise = relevantBookings.reduce((sum, b) => sum + (b.totalContractPaise || 0), 0);
  const totalReceivedPaise = payments
    .filter((p) => (selectedStoreId === 'all' || p.storeId === selectedStoreId) && p.verificationStatus !== 'reversed')
    .reduce((sum, p) => sum + (p.isAdjustment ? -p.amountPaise : p.amountPaise), 0);
  const totalOutstandingPaise = Math.max(0, totalOrderValuePaise - totalReceivedPaise);

  // Calculate Overdue Amount across milestone schedules
  const todayStr = new Date().toISOString().split('T')[0];
  const overdueAmountPaise = relevantBookings.reduce((sum, b) => {
    if (b.status === 'completed' || b.status === 'cancelled') return sum;
    if (b.milestoneSchedule && b.milestoneSchedule.length > 0) {
      const overdueInBooking = b.milestoneSchedule
        .filter((ms) => ms.dueDate && ms.dueDate < todayStr && ms.status !== 'paid')
        .reduce((msSum, ms) => msSum + Math.max(0, ms.amountPaise - (ms.paidAmountPaise || 0)), 0);
      return sum + overdueInBooking;
    } else {
      // Fallback: If target handover passed and balance outstanding
      if (b.targetHandoverDate && b.targetHandoverDate < todayStr && b.outstandingPaise > 0) {
        return sum + b.outstandingPaise;
      }
      return sum;
    }
  }, 0);

  const filtered = payments.filter((p) => {
    if (selectedStoreId !== 'all' && p.storeId !== selectedStoreId) return false;
    if (modeFilter !== 'all' && p.paymentMode !== modeFilter) return false;

    if (statusTab === 'pending') {
      if (p.verificationStatus !== 'pending_verification') return false;
    } else if (statusTab === 'verified') {
      if (p.verificationStatus !== 'verified') return false;
    } else if (statusTab === 'reversed') {
      if (p.verificationStatus !== 'reversed' && !p.isAdjustment) return false;
    }

    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      const matchClient = p.clientName.toLowerCase().includes(q);
      const matchReceipt = p.receiptNumber.toLowerCase().includes(q);
      const matchPayId = p.paymentId?.toLowerCase().includes(q);
      const matchRef = p.transactionRef?.toLowerCase().includes(q);
      const matchOrder = p.orderNumber?.toLowerCase().includes(q);
      if (!matchClient && !matchReceipt && !matchPayId && !matchRef && !matchOrder) return false;
    }
    return true;
  });

  const pendingVerificationCount = payments.filter((p) =>
    (selectedStoreId === 'all' || p.storeId === selectedStoreId) &&
    p.verificationStatus === 'pending_verification'
  ).length;

  const openPaymentModal = (booking?: Booking) => {
    const targetBooking = booking || bookings[0];
    if (targetBooking) {
      setSelectedBookingId(targetBooking.id);
      setAmountRupees(String(Math.round((targetBooking.outstandingPaise || 0) / 100)));
    }
    setPaymentMode('NEFT_RTGS');
    setTransactionRef(`UTR-${Date.now().toString().slice(-6)}`);
    setMilestone('40_design_freeze');
    setInvoiceNumber(`INV-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`);
    setPaymentDate(new Date().toISOString().split('T')[0]);
    setReceiptAttachmentUrl('');
    setNotes('');
    setIsReceiptModalOpen(true);
  };

  const handleSavePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetBooking = bookings.find((b) => b.id === selectedBookingId);
    if (!targetBooking) {
      alert('Please select an active project booking.');
      return;
    }
    const amtPaise = rupeesToPaise(amountRupees);
    if (amtPaise <= 0) {
      alert('Payment amount must be greater than zero.');
      return;
    }

    setIsSaving(true);
    try {
      const paymentUniqueId = `PAY-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
      const receiptNumber = `EL-RCP-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
      const userEmail = auth.currentUser?.email || 'accounts@elaraliving.in';
      const now = new Date().toISOString();

      const milestoneLabels: Record<string, string> = {
        '10_booking_advance': 'Booking Advance (10%)',
        '40_design_freeze': 'Design & Production Milestone (40%)',
        '40_factory_dispatch': 'Dispatch Payment (40%)',
        '10_installation': 'Installation Payment (10%)',
        'final_payment': 'Final Handover Payment',
        'custom': 'Configurable Milestone',
      };

      const newPayment: Payment = {
        id: `pay_${Date.now()}`,
        paymentId: paymentUniqueId,
        receiptNumber,
        bookingId: targetBooking.id,
        orderNumber: targetBooking.orderNumber,
        customerId: targetBooking.customerId,
        clientName: targetBooking.clientName,
        storeId: targetBooking.storeId,
        amountPaise: amtPaise,
        paymentMode,
        transactionRef: transactionRef.trim() || `TXN-${Date.now()}`,
        milestone,
        milestoneName: milestoneLabels[milestone] || milestone,
        invoiceNumber: invoiceNumber.trim() || undefined,
        receiptAttachmentUrl: receiptAttachmentUrl.trim() || undefined,
        paymentDate,
        status: 'received',
        verificationStatus: 'pending_verification', // Requires finance verification
        enteredBy: userEmail,
        notes: notes.trim() || undefined,
        createdAt: now,
        updatedAt: now,
        createdBy: userEmail,
      };

      await recordPayment(newPayment);
      setIsReceiptModalOpen(false);
      if (onClearDefaultBooking) onClearDefaultBooking();
      setActiveReceiptPreview(newPayment);
    } catch (err: any) {
      alert(`Error recording payment: ${err.message}`);
    } finally {
      setIsSaving(false);
    }
  };

  const handleVerify = async (paymentId: string, approved: boolean) => {
    if (!isFinanceAuthorized) {
      alert('Unauthorized: Only Finance Managers or Super Admins can verify payments.');
      return;
    }

    let reason: string | undefined = undefined;
    if (!approved) {
      const input = prompt('Please provide audit reason for rejecting this payment voucher:');
      if (!input || !input.trim()) {
        alert('Rejection cancelled. Reason is required.');
        return;
      }
      reason = input.trim();
    }

    try {
      const userEmail = auth.currentUser?.email || 'finance@elaraliving.in';
      await verifyPayment(paymentId, approved, userEmail, userRole, reason);
      alert(approved ? 'Payment voucher verified & cleared!' : 'Payment voucher rejected.');
    } catch (err: any) {
      alert(`Verification failed: ${err.message}`);
    }
  };

  const handleOpenReverseModal = (p: Payment) => {
    if (!isFinanceAuthorized) {
      alert('Access Denied: Only authorized finance personnel can reverse payments.');
      return;
    }
    setReversingPayment(p);
    setReversalReason('');
    setReversalError(null);
  };

  const handleConfirmReversal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reversingPayment) return;
    if (!reversalReason.trim()) {
      setReversalError('Auditable justification is required.');
      return;
    }

    setIsReversing(true);
    setReversalError(null);
    try {
      const userEmail = auth.currentUser?.email || 'finance@elaraliving.in';
      await reversePayment(reversingPayment.id, reversalReason.trim(), userEmail, userRole);
      setReversingPayment(null);
      alert(`Payment ${reversingPayment.receiptNumber} successfully reversed with linked adjustment entry.`);
    } catch (err: any) {
      setReversalError(err.message || 'Error processing reversal.');
    } finally {
      setIsReversing(false);
    }
  };

  const exportCSV = () => {
    if (filtered.length === 0) return;
    const headers = ['Payment ID', 'Receipt #', 'Client Name', 'Order #', 'Amount (INR)', 'Payment Mode', 'Transaction Ref', 'Milestone', 'Verification Status', 'Payment Date'];
    const rows = filtered.map((p) => [
      p.paymentId || p.id,
      p.receiptNumber,
      `"${p.clientName}"`,
      p.orderNumber || p.bookingId,
      (p.amountPaise / 100).toFixed(2),
      p.paymentMode,
      p.transactionRef,
      p.milestone,
      p.verificationStatus || p.status,
      p.paymentDate,
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Elara_Living_Payments_Ledger_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-4">
      {/* Financial Overview KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs">
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">Total Order Value</span>
          <span className="text-xl font-bold font-mono text-slate-900 mt-1 block">{formatINR(totalOrderValuePaise)}</span>
          <span className="text-xs text-slate-400">{relevantBookings.length} project contracts</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs">
          <span className="text-[11px] font-bold text-emerald-600 uppercase tracking-wider block">Total Received Funds</span>
          <span className="text-xl font-bold font-mono text-emerald-700 mt-1 block">{formatINR(totalReceivedPaise)}</span>
          <span className="text-xs text-slate-400">
            {totalOrderValuePaise > 0 ? `${Math.round((totalReceivedPaise / totalOrderValuePaise) * 100)}% realization` : '0%'}
          </span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs">
          <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider block">Total Outstanding Balance</span>
          <span className="text-xl font-bold font-mono text-slate-900 mt-1 block">{formatINR(totalOutstandingPaise)}</span>
          <span className="text-xs text-slate-400">Total remaining balance on contracts</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-red-200 shadow-xs bg-red-50/20">
          <span className="text-[11px] font-bold text-red-600 uppercase tracking-wider block flex items-center gap-1">
            <BadgeAlert className="w-3.5 h-3.5 text-red-600" />
            <span>Overdue Amount</span>
          </span>
          <span className="text-xl font-bold font-mono text-red-700 mt-1 block">{formatINR(overdueAmountPaise)}</span>
          <span className="text-xs text-red-500">Past target milestone due dates</span>
        </div>
      </div>

      {/* Role authorization & Immutability Banner */}
      <div className="p-3 bg-slate-900 text-slate-300 rounded-xl border border-slate-800 flex flex-wrap items-center justify-between text-xs gap-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>
            <strong className="text-white">Finance Verification Protocol:</strong> Only authorized finance managers can verify or reverse payments. Reversals create auditable adjustment ledger entries.
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="px-2 py-0.5 bg-slate-800 rounded text-[10px] text-amber-300 border border-amber-500/30">
            Current Authority: {userRole.replace('_', ' ').toUpperCase()} {isFinanceAuthorized ? '(AUTHORIZED)' : '(READ ONLY)'}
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

      {/* Top Filter & Status Tabs */}
      <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs flex flex-col md:flex-row items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          {/* Status Tabs */}
          <div className="flex bg-slate-100 p-0.5 rounded-lg text-xs font-semibold">
            <button
              onClick={() => setStatusTab('all')}
              className={`px-3 py-1 rounded-md transition-colors ${statusTab === 'all' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}
            >
              All Payments
            </button>
            <button
              onClick={() => setStatusTab('pending')}
              className={`px-3 py-1 rounded-md transition-colors flex items-center gap-1.5 ${statusTab === 'pending' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}
            >
              <span>Verification Queue</span>
              {pendingVerificationCount > 0 && (
                <span className="px-1.5 py-0.2 bg-amber-500 text-slate-950 rounded-full text-[10px] font-bold">
                  {pendingVerificationCount}
                </span>
              )}
            </button>
            <button
              onClick={() => setStatusTab('verified')}
              className={`px-3 py-1 rounded-md transition-colors ${statusTab === 'verified' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}
            >
              Verified / Cleared
            </button>
            <button
              onClick={() => setStatusTab('reversed')}
              className={`px-3 py-1 rounded-md transition-colors ${statusTab === 'reversed' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}
            >
              Reversals &amp; Adjustments
            </button>
          </div>

          <div className="relative min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search receipt, UTR, order, client..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden focus:border-amber-500"
            />
          </div>

          <select
            value={modeFilter}
            onChange={(e) => setModeFilter(e.target.value)}
            aria-label="Filter payments by mode"
            className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-hidden text-slate-700"
          >
            <option value="all">All Payment Modes</option>
            <option value="NEFT_RTGS">NEFT / RTGS</option>
            <option value="UPI">UPI</option>
            <option value="CREDIT_CARD">Credit Card</option>
            <option value="CHEQUE">Cheque</option>
            <option value="ADJUSTMENT">Adjustment Ledger</option>
          </select>
        </div>

        <button
          onClick={() => openPaymentModal()}
          className="w-full md:w-auto flex items-center justify-center gap-1.5 px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-lg transition-colors shadow-xs"
        >
          <Plus className="w-4 h-4" />
          <span>Record Client Payment</span>
        </button>
      </div>

      {/* Payments Table */}
      <div className="bg-white rounded-xl border border-slate-200/90 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700 border-collapse">
            <thead className="bg-slate-50/90 text-slate-500 border-b border-slate-200 text-[11px] uppercase tracking-wider font-semibold">
              <tr>
                <th className="py-3 px-4">Payment &amp; Receipt #</th>
                <th className="py-3 px-4">Client &amp; Order</th>
                <th className="py-3 px-4">Milestone</th>
                <th className="py-3 px-4">Mode &amp; Ref</th>
                <th className="py-3 px-4">Amount (INR)</th>
                <th className="py-3 px-4">Date &amp; Entered By</th>
                <th className="py-3 px-4">Verification</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    No payment records found in this view.
                  </td>
                </tr>
              ) : (
                filtered.map((p) => {
                  const isReversed = p.verificationStatus === 'reversed';
                  return (
                    <tr key={p.id} className={`hover:bg-slate-50/80 transition-colors ${p.isAdjustment ? 'bg-amber-50/30' : ''} ${isReversed ? 'bg-slate-50 opacity-75' : ''}`}>
                      <td className="py-3 px-4 font-mono">
                        <span className="font-bold text-slate-900 block">{p.receiptNumber}</span>
                        {p.paymentId && (
                          <span className="text-[10px] text-slate-400 block">{p.paymentId}</span>
                        )}
                        {p.isAdjustment && (
                          <span className="inline-block px-1.5 py-0.2 bg-amber-100 text-amber-800 rounded text-[9px] font-bold uppercase mt-0.5">
                            Reversal Adjustment
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-semibold text-slate-900 block">{p.clientName}</span>
                        <span className="text-[10px] text-slate-500 font-mono">Order: {p.orderNumber || p.bookingId}</span>
                      </td>
                      <td className="py-3 px-4 text-slate-600">
                        <span className="capitalize">{p.milestoneName || p.milestone.replace(/_/g, ' ')}</span>
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-medium text-slate-800">{p.paymentMode}</span>
                        <div className="text-[10px] font-mono text-slate-400 truncate max-w-[140px]">
                          {p.transactionRef}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono font-bold text-slate-950 text-sm">
                        <span className={p.isAdjustment ? 'text-amber-800' : isReversed ? 'line-through text-slate-400' : 'text-slate-900'}>
                          {p.isAdjustment ? '-' : '+'}{formatINR(p.amountPaise)}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-600 text-[11px]">
                        <span className="font-mono block">{formatDate(p.paymentDate)}</span>
                        <span className="text-[10px] text-slate-400 block truncate max-w-[120px]">
                          By: {p.enteredBy || p.createdBy}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        {p.verificationStatus === 'verified' && (
                          <div>
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 uppercase">
                              <Check className="w-3 h-3" /> Verified
                            </span>
                            {p.verifiedBy && (
                              <span className="block text-[9px] text-slate-400 truncate max-w-[100px] mt-0.5">
                                {p.verifiedBy.split('@')[0]}
                              </span>
                            )}
                          </div>
                        )}
                        {p.verificationStatus === 'pending_verification' && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 uppercase">
                            <Clock className="w-3 h-3" /> Pending Finance
                          </span>
                        )}
                        {p.verificationStatus === 'rejected' && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-800 uppercase" title={p.rejectionReason}>
                            <X className="w-3 h-3" /> Rejected
                          </span>
                        )}
                        {p.verificationStatus === 'reversed' && (
                          <div>
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-purple-800 uppercase">
                              <RotateCcw className="w-3 h-3" /> Reversed
                            </span>
                            {p.reversalReason && (
                              <span className="block text-[9px] text-slate-500 truncate max-w-[120px]" title={p.reversalReason}>
                                {p.reversalReason}
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => setActiveReceiptPreview(p)}
                            title="Print / View Official Receipt"
                            className="p-1.5 text-slate-600 hover:bg-slate-100 rounded-md transition-colors"
                          >
                            <Printer className="w-4 h-4" />
                          </button>

                          {/* Finance Verification Controls */}
                          {p.verificationStatus === 'pending_verification' && isFinanceAuthorized && (
                            <>
                              <button
                                onClick={() => handleVerify(p.id, true)}
                                title="Authorize and Clear Voucher"
                                className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-md transition-colors"
                              >
                                <Check className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => handleVerify(p.id, false)}
                                title="Reject Voucher"
                                className="p-1.5 text-red-600 hover:bg-red-50 rounded-md transition-colors"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </>
                          )}

                          {/* Finance Reversal Control */}
                          {!isReversed && !p.isAdjustment && isFinanceAuthorized && (
                            <button
                              onClick={() => handleOpenReverseModal(p)}
                              title="Reverse Payment Voucher (Audited Adjustment)"
                              className="p-1.5 text-purple-600 hover:bg-purple-50 rounded-md transition-colors"
                            >
                              <RotateCcw className="w-4 h-4" />
                            </button>
                          )}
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

      {/* Record Payment Modal */}
      <Modal
        isOpen={isReceiptModalOpen}
        onClose={() => setIsReceiptModalOpen(false)}
        title="Record Client Payment Receipt"
        subtitle="Generates permanent financial receipt and credits against contract order milestones."
      >
        <form onSubmit={handleSavePayment} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Select Project Order *
            </label>
            <select
              value={selectedBookingId}
              onChange={(e) => {
                setSelectedBookingId(e.target.value);
                const b = bookings.find((bk) => bk.id === e.target.value);
                if (b) setAmountRupees(String(Math.round(b.outstandingPaise / 100)));
              }}
              aria-label="Select project order"
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
            >
              {bookings.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.orderNumber} - {b.clientName} (Outstanding: {formatINR(b.outstandingPaise)})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Amount Received (INR ₹) *
              </label>
              <input
                type="number"
                required
                value={amountRupees}
                onChange={(e) => setAmountRupees(e.target.value)}
                placeholder="e.g. 250000"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden font-mono font-bold"
              />
              <span className="text-[10px] text-slate-500 font-mono mt-0.5 block">
                {formatINR(rupeesToPaise(amountRupees))}
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Payment Mode *
              </label>
              <select
                value={paymentMode}
                onChange={(e) => setPaymentMode(e.target.value as PaymentMode)}
                aria-label="Payment mode selection"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
              >
                <option value="NEFT_RTGS">NEFT / RTGS Bank Transfer</option>
                <option value="UPI">UPI (Google Pay / PhonePe)</option>
                <option value="CREDIT_CARD">Credit Card Swipe</option>
                <option value="CHEQUE">Cheque / Demand Draft</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Transaction / UTR Reference *
              </label>
              <input
                type="text"
                required
                value={transactionRef}
                onChange={(e) => setTransactionRef(e.target.value)}
                placeholder="UTR / Bank Transfer Ref"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Payment Milestone *
              </label>
              <select
                value={milestone}
                onChange={(e) => setMilestone(e.target.value)}
                aria-label="Payment milestone selection"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
              >
                <option value="10_booking_advance">1. Booking Advance (10%)</option>
                <option value="40_design_freeze">2. Design &amp; Production Milestone (40%)</option>
                <option value="40_factory_dispatch">3. Dispatch Payment (40%)</option>
                <option value="10_installation">4. Installation Payment (10%)</option>
                <option value="final_payment">5. Final Handover Payment</option>
                <option value="custom">6. Custom Configured Milestone</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Payment Date *
              </label>
              <input
                type="date"
                required
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Tax Invoice Reference
              </label>
              <input
                type="text"
                value={invoiceNumber}
                onChange={(e) => setInvoiceNumber(e.target.value)}
                placeholder="e.g. INV-2026-089"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Receipt Attachment URL (Bank Slip / Counterfoil)
            </label>
            <input
              type="url"
              value={receiptAttachmentUrl}
              onChange={(e) => setReceiptAttachmentUrl(e.target.value)}
              placeholder="https://drive.google.com/... or storage link"
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Notes / Remarks
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Cheque clearing bank or special notes..."
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsReceiptModalOpen(false)}
              className="px-4 py-2 border border-slate-300 text-slate-700 text-xs rounded-lg hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-lg transition-colors"
            >
              {isSaving ? 'Recording...' : 'Generate Payment Voucher'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Payment Reversal Modal */}
      {reversingPayment && (
        <Modal
          isOpen={Boolean(reversingPayment)}
          onClose={() => setReversingPayment(null)}
          title={`Reverse Payment Voucher: ${reversingPayment.receiptNumber}`}
          subtitle="Non-destructive financial reversal. An audited adjustment record will be created."
        >
          <form onSubmit={handleConfirmReversal} className="space-y-4">
            {reversalError && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg">
                {reversalError}
              </div>
            )}

            <div className="p-3 bg-purple-50 text-purple-900 border border-purple-200 rounded-lg text-xs space-y-1">
              <div className="font-bold">Original Payment Details:</div>
              <div>Client: {reversingPayment.clientName}</div>
              <div>Amount: <span className="font-mono font-bold">{formatINR(reversingPayment.amountPaise)}</span></div>
              <div>Transaction Ref: <span className="font-mono">{reversingPayment.transactionRef}</span></div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1 uppercase">
                Auditable Reversal Justification Reason *
              </label>
              <textarea
                required
                rows={3}
                value={reversalReason}
                onChange={(e) => setReversalReason(e.target.value)}
                placeholder="e.g. Bank chargeback / Bounced cheque / Duplicate receipt entry authorized by Finance Controller"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
              />
              <span className="text-[11px] text-slate-500 mt-1 block">
                This will automatically restore the contract outstanding balance by {formatINR(reversingPayment.amountPaise)}.
              </span>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setReversingPayment(null)}
                className="px-3 py-1.5 border border-slate-300 text-slate-700 text-xs rounded-lg hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isReversing || !reversalReason.trim()}
                className="px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs rounded-lg transition-colors"
              >
                {isReversing ? 'Reversing...' : 'Confirm Reversal & Generate Adjustment'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Official Receipt Printable Preview */}
      {activeReceiptPreview && (
        <Modal
          isOpen={Boolean(activeReceiptPreview)}
          onClose={() => setActiveReceiptPreview(null)}
          title={`Official Payment Receipt: ${activeReceiptPreview.receiptNumber}`}
          subtitle="Signed payment voucher for client and audit records."
          maxWidth="max-w-2xl"
        >
          <div className="space-y-6">
            <div className="border-b-2 border-slate-900 pb-4 flex justify-between items-start">
              <div>
                <h3 className="font-serif font-black text-xl text-slate-900 tracking-wide">ELARA LIVING</h3>
                <p className="text-[10px] text-amber-700 uppercase font-semibold">Luxury Modular Living &amp; Interiors</p>
                <p className="text-[11px] text-slate-500 mt-1">GSTIN: 29AABCU9603R1ZM</p>
                <p className="text-[11px] text-slate-500">Bangalore Experience Centre, Indiranagar, Bengaluru 560038</p>
              </div>
              <div className="text-right">
                <span className="font-mono font-bold text-xs bg-slate-100 px-2.5 py-1 rounded-sm border border-slate-200">
                  {activeReceiptPreview.receiptNumber}
                </span>
                <p className="text-xs text-slate-600 mt-1 font-mono">Date: {formatDate(activeReceiptPreview.paymentDate)}</p>
                <span className={`inline-block mt-2 px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                  activeReceiptPreview.verificationStatus === 'verified'
                    ? 'bg-emerald-100 text-emerald-800'
                    : activeReceiptPreview.verificationStatus === 'reversed'
                    ? 'bg-purple-100 text-purple-800'
                    : 'bg-amber-100 text-amber-800'
                }`}>
                  {activeReceiptPreview.verificationStatus?.replace('_', ' ') || 'RECORDED'}
                </span>
              </div>
            </div>

            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs space-y-2.5">
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Customer Name:</span>
                <span className="font-bold text-slate-900">{activeReceiptPreview.clientName}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Project / Order Reference:</span>
                <span className="font-mono font-semibold text-slate-800">{activeReceiptPreview.orderNumber || activeReceiptPreview.bookingId}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Amount Received:</span>
                <span className="font-mono font-bold text-slate-950 text-base">
                  {formatINR(activeReceiptPreview.amountPaise)}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Payment Mode:</span>
                <span className="font-semibold text-slate-800">{activeReceiptPreview.paymentMode}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Transaction / UTR Reference:</span>
                <span className="font-mono font-semibold text-slate-800">{activeReceiptPreview.transactionRef}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Milestone Credited:</span>
                <span className="capitalize text-slate-800 font-semibold">{activeReceiptPreview.milestoneName || activeReceiptPreview.milestone.replace(/_/g, ' ')}</span>
              </div>
              {activeReceiptPreview.invoiceNumber && (
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-500">Tax Invoice #:</span>
                  <span className="font-mono text-slate-800">{activeReceiptPreview.invoiceNumber}</span>
                </div>
              )}
              {activeReceiptPreview.receiptAttachmentUrl && (
                <div className="flex justify-between py-1">
                  <span className="text-slate-500">Receipt Attachment:</span>
                  <a
                    href={activeReceiptPreview.receiptAttachmentUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-amber-700 underline font-semibold flex items-center gap-1"
                  >
                    <span>View Bank Slip</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              )}
            </div>

            <div className="text-[11px] text-slate-500 border-t border-slate-200 pt-3">
              <p>This is a computer-generated voucher issued by Elara Living ERP. All payments are subject to bank clearance. Terms and conditions of the Elara Living interior contract apply.</p>
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                onClick={() => window.print()}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs rounded-lg flex items-center gap-1.5"
              >
                <Printer className="w-4 h-4 text-amber-400" />
                <span>Print Official Voucher</span>
              </button>
              <button
                onClick={() => setActiveReceiptPreview(null)}
                className="px-4 py-2 border border-slate-300 text-slate-700 text-xs rounded-lg hover:bg-slate-50"
              >
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
