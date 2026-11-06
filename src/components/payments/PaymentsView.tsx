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
} from 'lucide-react';
import { Payment, Booking, Store, PaymentMode } from '../../types/erp';
import { formatINR, formatCompactINR, formatDate, formatDateTime, rupeesToPaise } from '../../utils/formatters';
import { StatusBadge, Modal } from '../common/UIComponents';
import { recordPayment } from '../../services/erpDataService';
import { auth } from '../../firebase/config';

interface PaymentsViewProps {
  payments: Payment[];
  bookings: Booking[];
  stores: Store[];
  selectedStoreId: string;
  defaultSelectedBooking?: Booking | null;
  onClearDefaultBooking?: () => void;
}

export function PaymentsView({
  payments,
  bookings,
  stores,
  selectedStoreId,
  defaultSelectedBooking,
  onClearDefaultBooking,
}: PaymentsViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [modeFilter, setModeFilter] = useState('all');
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(Boolean(defaultSelectedBooking));
  const [isAdjustmentModalOpen, setIsAdjustmentModalOpen] = useState(false);
  const [activeReceiptPreview, setActiveReceiptPreview] = useState<Payment | null>(null);

  // New Payment state
  const [selectedBookingId, setSelectedBookingId] = useState(defaultSelectedBooking?.id || '');
  const [amountRupees, setAmountRupees] = useState('');
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('NEFT_RTGS');
  const [transactionRef, setTransactionRef] = useState('');
  const [milestone, setMilestone] = useState<'10_booking_advance' | '40_design_freeze' | '40_factory_dispatch' | '10_handover' | 'custom'>('10_booking_advance');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().split('T')[0]);
  const [notes, setNotes] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Adjustment state
  const [adjustmentBookingId, setAdjustmentBookingId] = useState('');
  const [adjustmentAmountRupees, setAdjustmentAmountRupees] = useState('');
  const [adjustmentReason, setAdjustmentReason] = useState('');

  const filtered = payments.filter((p) => {
    if (selectedStoreId !== 'all' && p.storeId !== selectedStoreId) return false;
    if (modeFilter !== 'all' && p.paymentMode !== modeFilter) return false;
    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      const matchClient = p.clientName.toLowerCase().includes(q);
      const matchReceipt = p.receiptNumber.toLowerCase().includes(q);
      const matchRef = p.transactionRef?.toLowerCase().includes(q);
      if (!matchClient && !matchReceipt && !matchRef) return false;
    }
    return true;
  });

  const totalCollectedPaise = filtered
    .filter((p) => p.status === 'received' || p.status === 'cleared')
    .reduce((sum, p) => sum + (p.isAdjustment ? -p.amountPaise : p.amountPaise), 0);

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
      const receiptNumber = `EL-RCP-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
      const userEmail = auth.currentUser?.email || 'accounts@elaraliving.in';
      const now = new Date().toISOString();

      const newPayment: Payment = {
        id: `pay_${Date.now()}`,
        receiptNumber,
        bookingId: targetBooking.id,
        clientName: targetBooking.clientName,
        storeId: targetBooking.storeId,
        amountPaise: amtPaise,
        paymentMode,
        transactionRef: transactionRef.trim() || `TXN-${Date.now()}`,
        milestone,
        invoiceNumber: invoiceNumber.trim() || undefined,
        paymentDate,
        status: 'received',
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

  const handleSaveAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetBooking = bookings.find((b) => b.id === adjustmentBookingId);
    if (!targetBooking) {
      alert('Select booking to apply adjustment.');
      return;
    }
    const amtPaise = rupeesToPaise(adjustmentAmountRupees);
    if (amtPaise <= 0 || !adjustmentReason.trim()) {
      alert('Specify valid adjustment amount and detailed audit reason.');
      return;
    }

    setIsSaving(true);
    try {
      const receiptNumber = `EL-ADJ-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
      const userEmail = auth.currentUser?.email || 'accounts@elaraliving.in';
      const now = new Date().toISOString();

      const adjustmentPayment: Payment = {
        id: `adj_${Date.now()}`,
        receiptNumber,
        bookingId: targetBooking.id,
        clientName: targetBooking.clientName,
        storeId: targetBooking.storeId,
        amountPaise: amtPaise,
        paymentMode: 'ADJUSTMENT',
        transactionRef: `AUDIT-ADJ-${Date.now().toString().slice(-4)}`,
        milestone: 'custom',
        paymentDate: now.split('T')[0],
        status: 'adjusted',
        isAdjustment: true,
        adjustmentReason: adjustmentReason.trim(),
        notes: `Audited financial adjustment: ${adjustmentReason}`,
        createdAt: now,
        updatedAt: now,
        createdBy: userEmail,
      };

      await recordPayment(adjustmentPayment);
      setIsAdjustmentModalOpen(false);
      alert('Adjustment recorded in immutable ledger.');
    } catch (err: any) {
      alert(`Error recording adjustment: ${err.message}`);
    } finally {
      setIsSaving(false);
    }
  };

  const exportCSV = () => {
    if (filtered.length === 0) return;
    const headers = ['Receipt #', 'Client Name', 'Booking ID', 'Amount (INR)', 'Payment Mode', 'Transaction Ref', 'Milestone', 'Status', 'Payment Date'];
    const rows = filtered.map((p) => [
      p.receiptNumber,
      `"${p.clientName}"`,
      p.bookingId,
      (p.amountPaise / 100).toFixed(2),
      p.paymentMode,
      p.transactionRef,
      p.milestone,
      p.status,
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
      {/* Immutability Banner */}
      <div className="p-3 bg-slate-900 text-slate-300 rounded-xl border border-slate-800 flex items-center justify-between text-xs">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>
            <strong className="text-white">Immutable Financial Ledger:</strong> Every transaction is permanent. Corrections must be booked as audited adjustments.
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsAdjustmentModalOpen(true)}
            className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-amber-300 rounded-md font-semibold text-[11px] border border-amber-500/30"
          >
            + File Financial Adjustment
          </button>
          <button
            onClick={exportCSV}
            className="flex items-center gap-1 px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-md text-[11px]"
          >
            <Download className="w-3 h-3" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Top Filter Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
          <div className="relative min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by receipt #, client, UTR..."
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
            <option value="NEFT_RTGS">NEFT / RTGS / IMPS</option>
            <option value="UPI">UPI</option>
            <option value="CREDIT_CARD">Credit Card</option>
            <option value="CHEQUE">Cheque</option>
            <option value="ADJUSTMENT">Adjustment Ledger</option>
          </select>
        </div>

        <button
          onClick={() => openPaymentModal()}
          className="w-full sm:w-auto flex items-center justify-center gap-1.5 px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-lg transition-colors shadow-xs"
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
                <th className="py-3 px-4">Receipt #</th>
                <th className="py-3 px-4">Client Name</th>
                <th className="py-3 px-4">Milestone</th>
                <th className="py-3 px-4">Mode &amp; Ref</th>
                <th className="py-3 px-4">Amount (INR)</th>
                <th className="py-3 px-4">Payment Date</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Receipt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    No payment receipts logged yet. Click &quot;Record Client Payment&quot; to issue an official receipt.
                  </td>
                </tr>
              ) : (
                filtered.map((p) => (
                  <tr key={p.id} className={`hover:bg-slate-50/80 transition-colors ${p.isAdjustment ? 'bg-amber-50/30' : ''}`}>
                    <td className="py-3 px-4 font-mono font-bold text-slate-900">
                      {p.receiptNumber}
                      {p.isAdjustment && (
                        <span className="block text-[10px] text-amber-700 font-sans font-semibold">Adjustment</span>
                      )}
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-900">
                      {p.clientName}
                    </td>
                    <td className="py-3 px-4 text-slate-600 capitalize">
                      {p.milestone.replace(/_/g, ' ')}
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-medium text-slate-800">{p.paymentMode}</span>
                      <div className="text-[10px] font-mono text-slate-400 truncate max-w-[150px]">
                        {p.transactionRef}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono font-bold text-slate-950 text-sm">
                      {p.isAdjustment ? '-' : '+'}{formatINR(p.amountPaise)}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-600 text-[11px]">
                      {p.paymentDate}
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge status={p.status} />
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => setActiveReceiptPreview(p)}
                        title="Print / View Receipt"
                        aria-label={`Print or view receipt for ${p.receiptNumber}`}
                        className="p-1.5 text-slate-600 hover:bg-slate-100 rounded-md transition-colors"
                      >
                        <Printer className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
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
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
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
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Payment Milestone *
              </label>
              <select
                value={milestone}
                onChange={(e) => setMilestone(e.target.value as any)}
                aria-label="Payment milestone selection"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
              >
                <option value="10_booking_advance">10% Booking Advance</option>
                <option value="40_design_freeze">40% 3D Design Freeze</option>
                <option value="40_factory_dispatch">40% Factory Production Dispatch</option>
                <option value="10_handover">10% Post-installation Handover</option>
                <option value="custom">Custom Milestone</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Tax Invoice Reference
              </label>
              <input
                type="text"
                value={invoiceNumber}
                onChange={(e) => setInvoiceNumber(e.target.value)}
                placeholder="e.g. EL-INV-2026-089"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Date of Receipt *
              </label>
              <input
                type="date"
                required
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Internal Accounts Note
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Bank statement verified on HDFC Current Account..."
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsReceiptModalOpen(false)}
              className="px-4 py-2 border border-slate-300 text-slate-700 font-medium text-xs rounded-lg hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-lg transition-colors"
            >
              {isSaving ? 'Logging Permanent Receipt...' : 'Generate Official Receipt'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Financial Adjustment Modal */}
      <Modal
        isOpen={isAdjustmentModalOpen}
        onClose={() => setIsAdjustmentModalOpen(false)}
        title="File Audited Financial Adjustment"
        subtitle="Used for bank reconciliations, refund adjustments, or commercial write-offs."
      >
        <form onSubmit={handleSaveAdjustment} className="space-y-4">
          <div className="p-3 bg-amber-50 text-amber-900 border border-amber-200 rounded-lg text-xs flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
            <span>This adjustment will be recorded under your name in the immutable audit trail.</span>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Target Order *
            </label>
            <select
              value={adjustmentBookingId}
              onChange={(e) => setAdjustmentBookingId(e.target.value)}
              aria-label="Target order for adjustment"
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
            >
              <option value="">Select project order</option>
              {bookings.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.orderNumber} - {b.clientName} (Collected: {formatINR(b.totalCollectedPaise)})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Adjustment Amount (INR ₹) *
            </label>
            <input
              type="number"
              required
              value={adjustmentAmountRupees}
              onChange={(e) => setAdjustmentAmountRupees(e.target.value)}
              placeholder="e.g. 15000"
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Audit Reason &amp; Authorization Justification *
            </label>
            <textarea
              required
              rows={3}
              value={adjustmentReason}
              onChange={(e) => setAdjustmentReason(e.target.value)}
              placeholder="e.g. Approved adjustment for client-supplied built-in oven, authorized by Director."
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsAdjustmentModalOpen(false)}
              className="px-4 py-2 border border-slate-300 text-slate-700 text-xs rounded-lg hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2 bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs rounded-lg transition-colors"
            >
              {isSaving ? 'Filing...' : 'Record Adjustment'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Official Receipt Printable Preview */}
      {activeReceiptPreview && (
        <Modal
          isOpen={Boolean(activeReceiptPreview)}
          onClose={() => setActiveReceiptPreview(null)}
          title={`Official Payment Receipt - ${activeReceiptPreview.receiptNumber}`}
          subtitle="Signed payment voucher for client accounts."
        >
          <div className="space-y-6">
            <div className="border-b-2 border-slate-900 pb-4 flex justify-between items-start">
              <div>
                <h3 className="font-serif font-black text-lg text-slate-900">ELARA LIVING</h3>
                <p className="text-[10px] text-amber-700 uppercase font-semibold">Payment Voucher &amp; Receipt</p>
                <p className="text-[11px] text-slate-500 mt-1">GSTIN: 29AABCE1234F1Z5</p>
              </div>
              <div className="text-right">
                <span className="font-mono font-bold text-xs bg-slate-100 px-2.5 py-1 rounded-sm">
                  {activeReceiptPreview.receiptNumber}
                </span>
                <p className="text-xs text-slate-500 mt-1 font-mono">Date: {activeReceiptPreview.paymentDate}</p>
              </div>
            </div>

            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs space-y-2">
              <div className="flex justify-between">
                <span className="text-slate-500">Received From:</span>
                <span className="font-bold text-slate-900">{activeReceiptPreview.clientName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Amount Received:</span>
                <span className="font-mono font-bold text-slate-950 text-base">
                  {formatINR(activeReceiptPreview.amountPaise)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Payment Mode:</span>
                <span className="font-semibold text-slate-800">{activeReceiptPreview.paymentMode}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Transaction / UTR:</span>
                <span className="font-mono text-slate-700">{activeReceiptPreview.transactionRef}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Milestone Credited:</span>
                <span className="capitalize text-slate-800">{activeReceiptPreview.milestone.replace(/_/g, ' ')}</span>
              </div>
              {activeReceiptPreview.invoiceNumber && (
                <div className="flex justify-between">
                  <span className="text-slate-500">Tax Invoice #:</span>
                  <span className="font-mono text-slate-800">{activeReceiptPreview.invoiceNumber}</span>
                </div>
              )}
            </div>

            <div className="text-[11px] text-slate-500 border-t border-slate-200 pt-3">
              <p>This is a computer-generated voucher issued by Elara Living ERP. All payments are subject to bank clearance.</p>
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                onClick={() => window.print()}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs rounded-lg flex items-center gap-1.5"
              >
                <Printer className="w-4 h-4 text-amber-400" />
                <span>Print Voucher</span>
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
