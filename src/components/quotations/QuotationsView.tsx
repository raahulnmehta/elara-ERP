import React, { useState } from 'react';
import {
  FileSpreadsheet,
  Plus,
  Search,
  CheckCircle,
  Clock,
  Printer,
  Trash2,
  Edit,
  ArrowRight,
  ShieldAlert,
  Percent,
  Download,
  Share2,
  Send,
  MessageSquare,
  Mail,
  Copy,
  GitCompare,
  GitBranch,
  Check,
  X,
  FileCheck2,
  FileX2,
  Sparkles,
  Building2,
  User,
  ShieldCheck,
} from 'lucide-react';
import { Quotation, Store, BOQItem, Booking, Lead, Customer, Employee } from '../../types/erp';
import { AppUser } from '../../types/auth';
import { formatINR, formatCompactINR, formatDate, rupeesToPaise } from '../../utils/formatters';
import { StatusBadge, Modal } from '../common/UIComponents';
import {
  saveQuotation,
  convertQuotationToBooking,
  createQuotationRevision,
  processDiscountApproval,
  deleteRecord,
  logIntegrationEvent,
} from '../../services/erpDataService';
import { auth } from '../../firebase/config';
import { downloadQuotationPDF } from '../../utils/quotationPdfGenerator';

interface QuotationsViewProps {
  quotations: Quotation[];
  stores: Store[];
  leads: Lead[];
  customers?: Customer[];
  employees?: Employee[];
  currentUser?: AppUser | null;
  selectedStoreId: string;
  onNavigateToBooking?: () => void;
}

export function QuotationsView({
  quotations,
  stores,
  leads,
  customers = [],
  employees = [],
  currentUser,
  selectedStoreId,
  onNavigateToBooking,
}: QuotationsViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [viewTab, setViewTab] = useState<'all' | 'approvals'>('all');
  const [isBuilderOpen, setIsBuilderOpen] = useState(false);
  const [previewQuote, setPreviewQuote] = useState<Quotation | null>(null);

  // Comparison State
  const [isCompareModalOpen, setIsCompareModalOpen] = useState(false);
  const [compareQuoteA, setCompareQuoteA] = useState<Quotation | null>(null);
  const [compareQuoteB, setCompareQuoteB] = useState<Quotation | null>(null);

  // Discount Approval Modal State
  const [approvingQuote, setApprovingQuote] = useState<Quotation | null>(null);
  const [approvalDecision, setApprovalDecision] = useState<'approve' | 'reject'>('approve');
  const [approvalReason, setApprovalReason] = useState('');
  const [isProcessingApproval, setIsProcessingApproval] = useState(false);

  // Customer Decision Modal (Accept / Reject)
  const [decisionQuote, setDecisionQuote] = useState<Quotation | null>(null);
  const [customerDecision, setCustomerDecision] = useState<'accept' | 'reject'>('accept');
  const [rejectionReasonInput, setRejectionReasonInput] = useState('');
  const [isRecordingDecision, setIsRecordingDecision] = useState(false);

  // Convert to Booking Modal state
  const [convertingQuote, setConvertingQuote] = useState<Quotation | null>(null);
  const [advanceRupees, setAdvanceRupees] = useState('');
  const [handoverDate, setHandoverDate] = useState('');
  const [isConverting, setIsConverting] = useState(false);

  // Sharing Notification State
  const [sharingQuote, setSharingQuote] = useState<Quotation | null>(null);
  const [shareChannel, setShareChannel] = useState<'whatsapp' | 'email'>('whatsapp');
  const [isSharingDispatch, setIsSharingDispatch] = useState(false);

  // BOQ Form state
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [propertyAddress, setPropertyAddress] = useState('');
  const [projectScope, setProjectScope] = useState('Modular Kitchen & Master Wardrobes');
  const [storeId, setStoreId] = useState(selectedStoreId !== 'all' ? selectedStoreId : stores[0]?.id || '');
  const [leadId, setLeadId] = useState('');
  const [customerId, setCustomerId] = useState('');
  const [salesOwnerName, setSalesOwnerName] = useState(
    currentUser?.displayName || 'Senior Sales Consultant'
  );
  const [discountPercentage, setDiscountPercentage] = useState(5);
  const [validDays, setValidDays] = useState(30);
  const [paymentTerms, setPaymentTerms] = useState(
    '10% Advance on Booking, 40% on 3D Design Freeze, 40% prior to Factory Production Dispatch, 10% post-installation handover.'
  );
  const [termsAndConditions, setTermsAndConditions] = useState(
    '10-Year Comprehensive Warranty on Action TESA HDHMR Carcase. Lifetime warranty on Blum & Häfele motion hardware. 45 working days guaranteed handover from technical sign-off.'
  );

  // BOQ Line items
  const [items, setItems] = useState<BOQItem[]>([
    {
      id: 'item_1',
      category: 'Modular Kitchen',
      description: 'L-Shape Base & Wall Modular Cabinets (Action TESA HDHMR, 1mm Acrylic Shutter)',
      materialSpec: 'HDHMR Moisture-resistant core, 1mm High-gloss Acrylic, Hettich soft-close hinges',
      dimensions: '14 R.Ft (Base) + 12 R.Ft (Wall)',
      unit: 'R.Ft',
      quantity: 14,
      ratePaise: 240000,
      lineDiscountPct: 0,
      taxablePaise: 3360000,
      gstRate: 18,
      gstPaise: 604800,
      lineTotalPaise: 3964800,
    },
    {
      id: 'item_2',
      category: 'Hardware & Fittings',
      description: 'Blum Tandembox Antaro Soft-Close Drawer Systems (3 sets)',
      materialSpec: '30kg load capacity, Silk White finish, lifetime Blum motion guarantee',
      dimensions: 'Standard 600mm / 900mm width',
      unit: 'Sets',
      quantity: 3,
      ratePaise: 950000,
      lineDiscountPct: 5,
      taxablePaise: 2707500,
      gstRate: 18,
      gstPaise: 487350,
      lineTotalPaise: 3194850,
    },
    {
      id: 'item_3',
      category: 'Wardrobes',
      description: 'Master Bedroom Floor-to-Ceiling Sliding Wardrobe with Bronze Tinted Glass',
      materialSpec: 'BWR Plywood carcase, Merino anti-fingerprint laminate internals, Hafele Slido mechanism',
      dimensions: '9 Ft Width x 9.5 Ft Height',
      unit: 'Sq.Ft',
      quantity: 85,
      ratePaise: 185000,
      lineDiscountPct: 0,
      taxablePaise: 15725000,
      gstRate: 18,
      gstPaise: 2830500,
      lineTotalPaise: 18555500,
    },
  ]);

  const [serverCalculation, setServerCalculation] = useState<{
    subtotalPaise: number;
    lineDiscountPaise: number;
    taxableSubtotalPaise: number;
    discountPaise: number;
    totalDiscountPaise: number;
    finalTaxablePaise: number;
    gstPaise: number;
    totalPaise: number;
    discountAudit: any;
  } | null>(null);

  const [isValidating, setIsValidating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Recalculate line totals locally then validate with server
  const updateItem = (index: number, field: keyof BOQItem, val: any) => {
    const updated = [...items];
    const item = { ...updated[index], [field]: val };

    const qty = Math.max(0, Number(item.quantity) || 1);
    const rate = Math.max(0, Number(item.ratePaise) || 0);
    const gross = qty * rate;
    const lineDisc = Math.min(100, Math.max(0, Number(item.lineDiscountPct) || 0));
    const discPaise = Math.round((gross * lineDisc) / 100);
    const taxable = gross - discPaise;
    const gstRate = item.gstRate !== undefined ? Number(item.gstRate) : 18;
    const gst = Math.round((taxable * gstRate) / 100);

    item.taxablePaise = taxable;
    item.gstPaise = gst;
    item.lineTotalPaise = taxable + gst;

    updated[index] = item;
    setItems(updated);
  };

  const addItem = () => {
    const newItem: BOQItem = {
      id: `item_${Date.now()}`,
      category: 'Modular Kitchen',
      description: 'Custom Modular Cabinetry Specification',
      materialSpec: 'Action TESA HDHMR / Merino Laminate finish',
      unit: 'Sq.Ft',
      quantity: 1,
      ratePaise: 150000,
      lineDiscountPct: 0,
      taxablePaise: 150000,
      gstRate: 18,
      gstPaise: 27000,
      lineTotalPaise: 177000,
    };
    setItems([...items, newItem]);
  };

  const removeItem = (index: number) => {
    if (items.length <= 1) {
      alert('At least one BOQ item is required.');
      return;
    }
    setItems(items.filter((_, i) => i !== index));
  };

  // Call Server-side Calculation Validation
  const validateWithServer = async () => {
    setIsValidating(true);
    try {
      const userRole = currentUser?.role || 'sales_executive';
      const res = await fetch('/api/validate-calculation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items,
          discountPercentage,
          defaultGstRate: 18,
          userRole,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setServerCalculation(data);
      }
    } catch (err: any) {
      console.warn('Calculation validation warning:', err.message);
    } finally {
      setIsValidating(false);
    }
  };

  const openBuilder = (existingLead?: Lead) => {
    if (existingLead) {
      setClientName(existingLead.clientName);
      setClientPhone(existingLead.phone);
      setClientEmail(existingLead.email || '');
      setPropertyAddress(existingLead.propertyLocation || '');
      setStoreId(existingLead.storeId);
      setLeadId(existingLead.id);
      setProjectScope(existingLead.projectType || 'Modular Kitchen & Wardrobes');
    } else {
      setClientName('');
      setClientPhone('');
      setClientEmail('');
      setPropertyAddress('');
      setStoreId(selectedStoreId !== 'all' ? selectedStoreId : stores[0]?.id || '');
      setLeadId('');
      setCustomerId('');
      setProjectScope('Modular Kitchen & Wardrobes');
    }
    setDiscountPercentage(5);
    setIsBuilderOpen(true);
    setTimeout(validateWithServer, 50);
  };

  // Save Quotation with Discount Role Verification
  const handleSaveQuotation = async () => {
    if (!clientName.trim() || !storeId) {
      alert('Client Name and Experience Centre are required.');
      return;
    }

    setIsSaving(true);
    try {
      const userRole = currentUser?.role || 'sales_executive';
      const res = await fetch('/api/validate-calculation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items,
          discountPercentage,
          defaultGstRate: 18,
          userRole,
        }),
      });
      const calcData = await res.json();

      const now = new Date();
      const validUntil = new Date(now.getTime() + validDays * 24 * 60 * 60 * 1000).toISOString();
      const userEmail = auth.currentUser?.email || 'admin@elaraliving.in';
      const quoteNumber = `EL-QT-${now.getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

      // Strict Rule Check: If user cannot self-approve, status MUST be 'pending_approval'
      const canSelfApprove = calcData.discountAudit?.canSelfApprove ?? (discountPercentage <= 5);
      const quoteStatus: Quotation['status'] = canSelfApprove ? 'shared' : 'pending_approval';

      const quotation: Quotation = {
        id: `quote_${Date.now()}`,
        quoteNumber,
        version: 1,
        revisionNumber: 1,
        leadId: leadId || undefined,
        customerId: customerId || undefined,
        clientName: clientName.trim(),
        clientPhone: clientPhone.trim() || undefined,
        clientEmail: clientEmail.trim() || undefined,
        propertyAddress: propertyAddress.trim() || undefined,
        projectScope,
        storeId,
        salesOwnerId: currentUser?.uid,
        salesOwnerName: salesOwnerName.trim(),
        subtotalPaise: calcData.subtotalPaise,
        taxableSubtotalPaise: calcData.finalTaxablePaise,
        discountPercentage,
        discountPaise: calcData.discountPaise,
        requestedDiscountPercentage: discountPercentage,
        discountApproved: canSelfApprove,
        discountApprover: canSelfApprove ? currentUser?.displayName || userEmail : undefined,
        discountApproverRole: canSelfApprove ? userRole : undefined,
        discountApprovalDate: canSelfApprove ? now.toISOString() : undefined,
        gstPaise: calcData.gstPaise,
        totalPaise: calcData.totalPaise,
        status: quoteStatus,
        itemsJson: JSON.stringify(items),
        validUntil,
        paymentTerms,
        termsAndConditions,
        notes: `Prepared with standard 18% GST. Valid for ${validDays} days from generation date.`,
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
        createdBy: userEmail,
      };

      await saveQuotation(quotation, true);
      setIsBuilderOpen(false);
      setPreviewQuote(quotation);

      if (!canSelfApprove) {
        alert(
          `Discount Policy Notice: The requested discount of ${discountPercentage}% exceeds your authorized limit (${calcData.discountAudit?.authorizedLimitPct || 5}%). This quotation has been routed to the Approval Queue for ${calcData.discountAudit?.requiredApproverRole || 'Manager'} authorization.`
        );
      }
    } catch (err: any) {
      alert(`Error saving quotation: ${err.message}`);
    } finally {
      setIsSaving(false);
    }
  };

  // Branch Quotation Revision (v1 -> v2)
  const handleCreateRevision = async (quote: Quotation) => {
    if (confirm(`Create revision for quotation ${quote.quoteNumber}? This will preserve ${quote.quoteNumber} and initialize a new revision.`)) {
      try {
        const userEmail = auth.currentUser?.email || 'sales@elaraliving.in';
        const revision = await createQuotationRevision(quote, userEmail);
        alert(`Success! Created revision ${revision.quoteNumber}. You can now customize line items.`);
      } catch (err: any) {
        alert(err.message);
      }
    }
  };

  // Process Manager Discount Approval / Rejection
  const handleProcessApproval = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!approvingQuote || !approvalReason.trim()) return;

    // Strict Enforcement: A sales employee cannot approve their own discount
    const userRole = currentUser?.role || 'sales_executive';
    if (userRole === 'sales_executive' || userRole === 'interior_designer') {
      alert('Access Denied: Sales executives cannot approve commercial discount requests.');
      return;
    }

    setIsProcessingApproval(true);
    try {
      const approverEmail = auth.currentUser?.email || 'manager@elaraliving.in';
      const approverName = currentUser?.displayName || 'Store Manager';

      await processDiscountApproval(
        approvingQuote.id,
        approvalDecision === 'approve',
        approverEmail,
        userRole,
        approverName,
        approvalReason.trim()
      );

      setApprovingQuote(null);
      alert(
        approvalDecision === 'approve'
          ? `Discount approved! Quotation ${approvingQuote.quoteNumber} is now approved and ready to share.`
          : `Quotation discount request has been rejected with documented reason.`
      );
    } catch (err: any) {
      alert(`Approval processing error: ${err.message}`);
    } finally {
      setIsProcessingApproval(false);
    }
  };

  // Record Customer Acceptance or Rejection
  const handleRecordCustomerDecision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!decisionQuote) return;

    setIsRecordingDecision(true);
    try {
      const now = new Date().toISOString();
      if (customerDecision === 'accept') {
        const updated: Quotation = {
          ...decisionQuote,
          status: 'accepted',
          updatedAt: now,
        };
        await saveQuotation(updated, false);
        setDecisionQuote(null);
        alert(`Quotation ${decisionQuote.quoteNumber} accepted by customer! Ready for contract & booking conversion.`);
      } else {
        if (!rejectionReasonInput.trim()) {
          alert('Please enter a rejection reason.');
          return;
        }
        const updated: Quotation = {
          ...decisionQuote,
          status: 'rejected',
          rejectionReason: rejectionReasonInput.trim(),
          updatedAt: now,
        };
        await saveQuotation(updated, false);
        setDecisionQuote(null);
        alert(`Quotation ${decisionQuote.quoteNumber} marked as rejected.`);
      }
    } catch (err: any) {
      alert(err.message);
    } finally {
      setIsRecordingDecision(false);
    }
  };

  // Dispatch Share Notification via WhatsApp or Email
  const handleDispatchShare = async () => {
    if (!sharingQuote) return;
    setIsSharingDispatch(true);
    try {
      const now = new Date().toISOString();
      if (shareChannel === 'whatsapp') {
        const phone = sharingQuote.clientPhone || '+919886011223';
        const msgText = encodeURIComponent(
          `Namaste ${sharingQuote.clientName}, your official Elara Living luxury interior quotation (${sharingQuote.quoteNumber}) of ${formatINR(sharingQuote.totalPaise)} is ready. View details: https://elaraliving-erp.vercel.app`
        );
        window.open(`https://wa.me/${phone.replace(/[^0-9]/g, '')}?text=${msgText}`, '_blank');

        await logIntegrationEvent(
          'whatsapp',
          'SENT',
          `Dispatched Quotation ${sharingQuote.quoteNumber} summary to ${sharingQuote.clientName}`,
          phone
        );

        const updated = { ...sharingQuote, status: sharingQuote.status === 'draft' ? 'shared' as const : sharingQuote.status, sharedViaWhatsAppAt: now };
        await saveQuotation(updated, false);
      } else {
        // Email Dispatch
        const res = await fetch('/api/integrations/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            service: 'gmail',
            payload: {
              recipientEmail: sharingQuote.clientEmail || 'client@elaraliving.in',
              subject: `Official Elara Living Architectural Proposal - ${sharingQuote.quoteNumber}`,
            },
          }),
        });
        const data = await res.json();
        if (data.success) {
          const updated = { ...sharingQuote, status: sharingQuote.status === 'draft' ? 'shared' as const : sharingQuote.status, sharedViaEmailAt: now };
          await saveQuotation(updated, false);
          alert(`Official email proposal dispatched via Google Workspace Mail Relay to ${sharingQuote.clientEmail}!`);
        }
      }
      setSharingQuote(null);
    } catch (err: any) {
      alert(`Dispatch error: ${err.message}`);
    } finally {
      setIsSharingDispatch(false);
    }
  };

  // Convert Quote to Confirmed Booking
  const handleConfirmBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!convertingQuote) return;

    setIsConverting(true);
    try {
      const advancePaise = rupeesToPaise(advanceRupees);
      const userEmail = auth.currentUser?.email || 'admin@elaraliving.in';
      const handover = handoverDate || new Date(Date.now() + 45 * 24 * 60 * 60 * 1000).toISOString();

      await convertQuotationToBooking(convertingQuote, advancePaise, handover, userEmail);
      setConvertingQuote(null);
      alert('Success! Quotation has been converted to Confirmed Booking & Order with an execution project initialized.');
      if (onNavigateToBooking) onNavigateToBooking();
    } catch (err: any) {
      alert(`Error converting quotation: ${err.message}`);
    } finally {
      setIsConverting(false);
    }
  };

  // Download official vector PDF
  const handleDownloadPDF = (quote: Quotation) => {
    try {
      const quoteStore = stores.find((s) => s.id === quote.storeId);
      const designer = employees.find((e) => e.email === quote.createdBy || e.id === quote.salesOwnerId);
      downloadQuotationPDF({
        quotation: quote,
        store: quoteStore,
        designer,
      });
    } catch (err: any) {
      console.error('Failed to generate PDF:', err);
      alert(`Error generating PDF: ${err.message}`);
    }
  };

  // Filter List
  const pendingApprovalsCount = quotations.filter((q) => q.status === 'pending_approval').length;

  const filtered = quotations.filter((q) => {
    if (selectedStoreId !== 'all' && q.storeId !== selectedStoreId) return false;
    if (viewTab === 'approvals' && q.status !== 'pending_approval') return false;
    if (statusFilter !== 'all' && q.status !== statusFilter) return false;
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      const matchClient = q.clientName.toLowerCase().includes(term);
      const matchNum = q.quoteNumber.toLowerCase().includes(term);
      if (!matchClient && !matchNum) return false;
    }
    return true;
  });

  return (
    <div className="space-y-4">
      {/* Top Bar with Approval Queue Tabs */}
      <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
          {/* View Mode Tabs */}
          <div className="flex bg-slate-100 p-0.5 rounded-lg border border-slate-200 text-xs font-semibold">
            <button
              onClick={() => setViewTab('all')}
              className={`px-3 py-1 rounded-md transition-colors cursor-pointer ${viewTab === 'all' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}
            >
              All Proposals
            </button>
            <button
              onClick={() => setViewTab('approvals')}
              className={`px-3 py-1 rounded-md transition-colors flex items-center gap-1.5 cursor-pointer ${viewTab === 'approvals' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}
            >
              <span>Discount Approvals</span>
              {pendingApprovalsCount > 0 && (
                <span className="px-1.5 py-0.2 bg-amber-500 text-slate-950 rounded-full text-[10px] font-bold">
                  {pendingApprovalsCount}
                </span>
              )}
            </button>
          </div>

          <div className="relative min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by quote # or client..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden focus:border-amber-500"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter quotations by status"
            className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-hidden text-slate-700"
          >
            <option value="all">All Statuses</option>
            <option value="draft">Draft</option>
            <option value="pending_approval">Pending Approval</option>
            <option value="approved">Discount Approved</option>
            <option value="shared">Shared with Client</option>
            <option value="accepted">Client Accepted</option>
            <option value="converted">Converted to Booking</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
          <button
            onClick={() => {
              if (quotations.length < 2) {
                alert('At least two quotations are required for comparison.');
                return;
              }
              setCompareQuoteA(quotations[0]);
              setCompareQuoteB(quotations[1]);
              setIsCompareModalOpen(true);
            }}
            className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs rounded-lg transition-colors cursor-pointer"
          >
            <GitCompare className="w-4 h-4 text-slate-600" />
            <span className="hidden sm:inline">Compare Revisions</span>
          </button>

          <button
            onClick={() => openBuilder()}
            className="flex items-center gap-1.5 px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-lg transition-colors shadow-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New Quotation &amp; BOQ</span>
          </button>
        </div>
      </div>

      {/* Quotations List */}
      <div className="bg-white rounded-xl border border-slate-200/90 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700 border-collapse">
            <thead className="bg-slate-50/90 text-slate-500 border-b border-slate-200 text-[11px] uppercase tracking-wider font-semibold">
              <tr>
                <th className="py-3 px-4">Quote # &amp; Rev</th>
                <th className="py-3 px-4">Client &amp; Scope</th>
                <th className="py-3 px-4">Gross Subtotal</th>
                <th className="py-3 px-4">Discount</th>
                <th className="py-3 px-4">GST (18%)</th>
                <th className="py-3 px-4">Total Contract</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    No quotations matching current filters. Click &quot;New Quotation &amp; BOQ&quot; to build an architectural estimate.
                  </td>
                </tr>
              ) : (
                filtered.map((quote) => {
                  const isManager = currentUser?.role === 'store_manager' || currentUser?.role === 'super_admin' || currentUser?.role === 'general_manager';

                  return (
                    <tr key={quote.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4 font-mono">
                        <div className="font-bold text-slate-900">{quote.quoteNumber}</div>
                        <div className="text-[10px] text-slate-500">Rev v{quote.version || 1}.0</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{quote.clientName}</div>
                        <div className="text-[11px] text-slate-500 truncate max-w-[180px]">
                          {quote.projectScope || 'Modular Interior'}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-700">
                        {formatINR(quote.subtotalPaise)}
                      </td>
                      <td className="py-3 px-4 font-mono">
                        {quote.discountPercentage > 0 ? (
                          <div>
                            <span className="text-emerald-700 font-bold">-{quote.discountPercentage}%</span>
                            <span className="text-[10px] text-slate-400 block">({formatINR(quote.discountPaise)})</span>
                          </div>
                        ) : (
                          <span className="text-slate-400">0%</span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-500">
                        {formatINR(quote.gstPaise)}
                      </td>
                      <td className="py-3 px-4 font-mono font-bold text-slate-950 text-sm">
                        {formatINR(quote.totalPaise)}
                      </td>
                      <td className="py-3 px-4">
                        <StatusBadge status={quote.status} />
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          {/* Manager Approval Button */}
                          {quote.status === 'pending_approval' && isManager && (
                            <button
                              onClick={() => {
                                setApprovingQuote(quote);
                                setApprovalDecision('approve');
                                setApprovalReason('Commercial feasibility approved per margin guidelines.');
                              }}
                              className="px-2 py-1 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[11px] rounded transition-colors cursor-pointer"
                              title="Review & Authorize Discount"
                            >
                              Authorize
                            </button>
                          )}

                          {/* Share via WhatsApp/Email */}
                          <button
                            onClick={() => {
                              setSharingQuote(quote);
                              setShareChannel('whatsapp');
                            }}
                            title="Share with Customer"
                            className="p-1.5 text-slate-600 hover:bg-slate-100 rounded transition-colors cursor-pointer"
                          >
                            <Share2 className="w-3.5 h-3.5 text-emerald-600" />
                          </button>

                          {/* Download Official PDF */}
                          <button
                            onClick={() => handleDownloadPDF(quote)}
                            title="Download Quotation PDF"
                            className="p-1.5 text-amber-600 hover:bg-amber-50 rounded transition-colors cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>

                          {/* Print / View Proposal */}
                          <button
                            onClick={() => setPreviewQuote(quote)}
                            title="Print / View Proposal"
                            className="p-1.5 text-slate-600 hover:bg-slate-100 rounded transition-colors cursor-pointer"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>

                          {/* Branch Revision */}
                          <button
                            onClick={() => handleCreateRevision(quote)}
                            title="Create New Revision (v2, v3...)"
                            className="p-1.5 text-slate-600 hover:bg-slate-100 rounded transition-colors cursor-pointer"
                          >
                            <GitBranch className="w-3.5 h-3.5" />
                          </button>

                          {/* Customer Decision (Accept / Reject) */}
                          {quote.status !== 'converted' && quote.status !== 'rejected' && (
                            <button
                              onClick={() => {
                                setDecisionQuote(quote);
                                setCustomerDecision('accept');
                                setRejectionReasonInput('');
                              }}
                              title="Customer Acceptance Status"
                              className="p-1.5 text-slate-600 hover:bg-slate-100 rounded transition-colors cursor-pointer"
                            >
                              <FileCheck2 className="w-3.5 h-3.5 text-blue-600" />
                            </button>
                          )}

                          {/* Convert to Booking */}
                          {quote.status !== 'converted' && quote.status !== 'rejected' && (
                            <button
                              onClick={() => {
                                setConvertingQuote(quote);
                                setAdvanceRupees(String(Math.round((quote.totalPaise * 0.1) / 100)));
                                setHandoverDate(new Date(Date.now() + 45 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]);
                              }}
                              title="Convert to Confirmed Order"
                              className="flex items-center gap-1 px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white font-medium rounded text-[11px] transition-colors cursor-pointer"
                            >
                              <span>Convert</span>
                              <ArrowRight className="w-3 h-3" />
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

      {/* Quotation Comparison Modal */}
      {isCompareModalOpen && compareQuoteA && compareQuoteB && (
        <Modal
          isOpen={isCompareModalOpen}
          onClose={() => setIsCompareModalOpen(false)}
          title="Architectural Quotation & Revision Comparison"
          subtitle="Side-by-side diff of line items, discounts, taxable value and final contract total."
          maxWidth="max-w-4xl"
        >
          <div className="space-y-4 text-xs text-slate-700">
            {/* Selector Headers */}
            <div className="grid grid-cols-2 gap-4">
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Proposal A:</label>
                <select
                  value={compareQuoteA.id}
                  onChange={(e) => {
                    const match = quotations.find((q) => q.id === e.target.value);
                    if (match) setCompareQuoteA(match);
                  }}
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-mono text-xs"
                >
                  {quotations.map((q) => (
                    <option key={q.id} value={q.id}>
                      {q.quoteNumber} - {q.clientName} (v{q.version})
                    </option>
                  ))}
                </select>
                <div className="mt-2 text-xs space-y-1 font-mono">
                  <div>Subtotal: {formatINR(compareQuoteA.subtotalPaise)}</div>
                  <div className="text-emerald-700">Discount: -{compareQuoteA.discountPercentage}%</div>
                  <div>GST: {formatINR(compareQuoteA.gstPaise)}</div>
                  <div className="font-bold text-slate-900 text-sm pt-1 border-t border-slate-200">
                    Total: {formatINR(compareQuoteA.totalPaise)}
                  </div>
                </div>
              </div>

              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Proposal B:</label>
                <select
                  value={compareQuoteB.id}
                  onChange={(e) => {
                    const match = quotations.find((q) => q.id === e.target.value);
                    if (match) setCompareQuoteB(match);
                  }}
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-mono text-xs"
                >
                  {quotations.map((q) => (
                    <option key={q.id} value={q.id}>
                      {q.quoteNumber} - {q.clientName} (v{q.version})
                    </option>
                  ))}
                </select>
                <div className="mt-2 text-xs space-y-1 font-mono">
                  <div>Subtotal: {formatINR(compareQuoteB.subtotalPaise)}</div>
                  <div className="text-emerald-700">Discount: -{compareQuoteB.discountPercentage}%</div>
                  <div>GST: {formatINR(compareQuoteB.gstPaise)}</div>
                  <div className="font-bold text-slate-900 text-sm pt-1 border-t border-slate-200">
                    Total: {formatINR(compareQuoteB.totalPaise)}
                  </div>
                </div>
              </div>
            </div>

            {/* Delta Analysis Card */}
            <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 flex items-center justify-between font-mono text-xs">
              <div>
                <span className="font-bold text-amber-900 block">Variance (B vs A):</span>
                <span className="text-slate-600">Contract Difference:</span>
              </div>
              <div className="text-right">
                <span className={`text-base font-bold ${compareQuoteB.totalPaise - compareQuoteA.totalPaise >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                  {compareQuoteB.totalPaise - compareQuoteA.totalPaise >= 0 ? '+' : ''}
                  {formatINR(compareQuoteB.totalPaise - compareQuoteA.totalPaise)}
                </span>
                <span className="text-[10px] text-slate-500 block">
                  Discount Delta: {compareQuoteB.discountPercentage - compareQuoteA.discountPercentage}%
                </span>
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-slate-200">
              <button
                onClick={() => setIsCompareModalOpen(false)}
                className="px-4 py-2 bg-slate-900 text-white rounded-lg text-xs font-bold hover:bg-slate-800 cursor-pointer"
              >
                Close Comparison
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Discount Authorization Modal */}
      {approvingQuote && (
        <Modal
          isOpen={Boolean(approvingQuote)}
          onClose={() => setApprovingQuote(null)}
          title={`Commercial Discount Authorization - ${approvingQuote.quoteNumber}`}
          subtitle={`Requested by sales consultant for ${approvingQuote.clientName}`}
        >
          <form onSubmit={handleProcessApproval} className="space-y-4 text-xs">
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-1 font-mono text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Gross Subtotal:</span>
                <span className="font-bold text-slate-900">{formatINR(approvingQuote.subtotalPaise)}</span>
              </div>
              <div className="flex justify-between text-amber-800 font-bold">
                <span>Requested Discount:</span>
                <span>{approvingQuote.discountPercentage}% ({formatINR(approvingQuote.discountPaise)})</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Effective Contract Value:</span>
                <span className="font-bold text-slate-950">{formatINR(approvingQuote.totalPaise)}</span>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Authorization Decision *</label>
              <div className="grid grid-cols-2 gap-3">
                <label className={`p-2.5 rounded-lg border text-center font-bold cursor-pointer ${approvalDecision === 'approve' ? 'bg-emerald-50 border-emerald-500 text-emerald-800' : 'bg-slate-50 border-slate-200 text-slate-600'}`}>
                  <input
                    type="radio"
                    name="decision"
                    className="sr-only"
                    checked={approvalDecision === 'approve'}
                    onChange={() => setApprovalDecision('approve')}
                  />
                  <span>Authorize Discount</span>
                </label>
                <label className={`p-2.5 rounded-lg border text-center font-bold cursor-pointer ${approvalDecision === 'reject' ? 'bg-rose-50 border-rose-500 text-rose-800' : 'bg-slate-50 border-slate-200 text-slate-600'}`}>
                  <input
                    type="radio"
                    name="decision"
                    className="sr-only"
                    checked={approvalDecision === 'reject'}
                    onChange={() => setApprovalDecision('reject')}
                  />
                  <span>Reject Discount</span>
                </label>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Approver Documented Rationale / Commercial Notes *
              </label>
              <textarea
                required
                rows={3}
                value={approvalReason}
                onChange={(e) => setApprovalReason(e.target.value)}
                placeholder="Approved per luxury turnkey project margin threshold..."
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setApprovingQuote(null)}
                className="px-4 py-2 border border-slate-300 rounded-lg text-slate-700 text-xs hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isProcessingApproval}
                className={`px-5 py-2 text-white font-bold text-xs rounded-lg transition-colors cursor-pointer ${approvalDecision === 'approve' ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-rose-600 hover:bg-rose-500'}`}
              >
                {isProcessingApproval ? 'Recording Decision...' : approvalDecision === 'approve' ? 'Sign & Authorize' : 'Confirm Rejection'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Share Proposal Modal (WhatsApp / Email) */}
      {sharingQuote && (
        <Modal
          isOpen={Boolean(sharingQuote)}
          onClose={() => setSharingQuote(null)}
          title={`Share Proposal - ${sharingQuote.quoteNumber}`}
          subtitle={`Deliver official architectural quotation to ${sharingQuote.clientName}`}
        >
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => setShareChannel('whatsapp')}
                className={`p-3 rounded-xl border flex flex-col items-center gap-1.5 transition-colors cursor-pointer ${shareChannel === 'whatsapp' ? 'bg-emerald-50 border-emerald-500 text-emerald-900 font-bold' : 'bg-slate-50 border-slate-200 text-slate-600'}`}
              >
                <MessageSquare className="w-5 h-5 text-emerald-600" />
                <span>WhatsApp Dispatch</span>
              </button>
              <button
                onClick={() => setShareChannel('email')}
                className={`p-3 rounded-xl border flex flex-col items-center gap-1.5 transition-colors cursor-pointer ${shareChannel === 'email' ? 'bg-blue-50 border-blue-500 text-blue-900 font-bold' : 'bg-slate-50 border-slate-200 text-slate-600'}`}
              >
                <Mail className="w-5 h-5 text-blue-600" />
                <span>Official Email Proposal</span>
              </button>
            </div>

            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-[11px] space-y-1">
              <div>
                <span className="text-slate-500">Recipient:</span>{' '}
                <strong className="text-slate-900">{sharingQuote.clientName}</strong>
              </div>
              <div>
                <span className="text-slate-500">Contact:</span>{' '}
                <span className="font-mono">{shareChannel === 'whatsapp' ? sharingQuote.clientPhone || '+91 98860 11223' : sharingQuote.clientEmail || 'client@elaraliving.in'}</span>
              </div>
              <div>
                <span className="text-slate-500">Total Contract Value:</span>{' '}
                <strong className="font-mono text-slate-900">{formatINR(sharingQuote.totalPaise)}</strong>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                onClick={() => setSharingQuote(null)}
                className="px-4 py-2 border border-slate-300 rounded-lg text-slate-700 text-xs hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleDispatchShare}
                disabled={isSharingDispatch}
                className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5 text-amber-400" />
                <span>{isSharingDispatch ? 'Dispatching...' : 'Send Proposal Now'}</span>
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Customer Decision (Accept / Reject) Modal */}
      {decisionQuote && (
        <Modal
          isOpen={Boolean(decisionQuote)}
          onClose={() => setDecisionQuote(null)}
          title={`Client Proposal Decision - ${decisionQuote.quoteNumber}`}
          subtitle={`Record customer sign-off or documented reason for rejection.`}
        >
          <form onSubmit={handleRecordCustomerDecision} className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setCustomerDecision('accept')}
                className={`p-3 rounded-xl border flex flex-col items-center gap-1.5 cursor-pointer ${customerDecision === 'accept' ? 'bg-emerald-50 border-emerald-500 text-emerald-900 font-bold' : 'bg-slate-50 border-slate-200 text-slate-600'}`}
              >
                <CheckCircle className="w-5 h-5 text-emerald-600" />
                <span>Client Accepted</span>
              </button>
              <button
                type="button"
                onClick={() => setCustomerDecision('reject')}
                className={`p-3 rounded-xl border flex flex-col items-center gap-1.5 cursor-pointer ${customerDecision === 'reject' ? 'bg-rose-50 border-rose-500 text-rose-900 font-bold' : 'bg-slate-50 border-slate-200 text-slate-600'}`}
              >
                <FileX2 className="w-5 h-5 text-rose-600" />
                <span>Client Rejected</span>
              </button>
            </div>

            {customerDecision === 'reject' && (
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Documented Lost Reason *
                </label>
                <textarea
                  required
                  rows={3}
                  value={rejectionReasonInput}
                  onChange={(e) => setRejectionReasonInput(e.target.value)}
                  placeholder="Client opted for local carpenter / budget mismatch / timeline postponement..."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs"
                />
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setDecisionQuote(null)}
                className="px-4 py-2 border border-slate-300 rounded-lg text-slate-700 text-xs hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isRecordingDecision}
                className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-lg transition-colors cursor-pointer"
              >
                {isRecordingDecision ? 'Saving...' : 'Save Client Status'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* BOQ Builder Modal */}
      <Modal
        isOpen={isBuilderOpen}
        onClose={() => setIsBuilderOpen(false)}
        title="Elara Living BOQ & Quotation Builder"
        subtitle="Itemized modular kitchen, wardrobe and interior line items with real-time tax & discount calculation."
        maxWidth="max-w-4xl"
      >
        <div className="space-y-5">
          {/* Client Details Section */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 bg-slate-50 rounded-xl border border-slate-200/80 text-xs">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Client Full Name *</label>
              <input
                type="text"
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="e.g. Rahul Sharma"
                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Phone Number</label>
              <input
                type="text"
                value={clientPhone}
                onChange={(e) => setClientPhone(e.target.value)}
                placeholder="+91 98860 11223"
                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Experience Centre *</label>
              <select
                value={storeId}
                onChange={(e) => setStoreId(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg"
              >
                {stores.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.city})
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Project Scope &amp; Area</label>
              <input
                type="text"
                value={projectScope}
                onChange={(e) => setProjectScope(e.target.value)}
                placeholder="e.g. Master Kitchen, 2 Sliding Wardrobes, TV Unit"
                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Quote Validity (Days)</label>
              <input
                type="number"
                value={validDays}
                onChange={(e) => setValidDays(Number(e.target.value) || 30)}
                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          {/* Line Items Table */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                Itemized Bill of Quantities (BOQ) with Line Discounts
              </h4>
              <button
                type="button"
                onClick={addItem}
                className="flex items-center gap-1 text-xs font-semibold text-amber-700 hover:text-amber-800 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add BOQ Item</span>
              </button>
            </div>

            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100 text-slate-600 text-[11px] font-semibold">
                  <tr>
                    <th className="py-2 px-3">Category</th>
                    <th className="py-2 px-3">Description &amp; Material Spec</th>
                    <th className="py-2 px-2 w-16">Unit</th>
                    <th className="py-2 px-2 w-14">Qty</th>
                    <th className="py-2 px-2 w-24">Rate (₹)</th>
                    <th className="py-2 px-2 w-16">Disc %</th>
                    <th className="py-2 px-3">Line Total</th>
                    <th className="py-2 px-2 text-right"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {items.map((item, idx) => (
                    <tr key={item.id} className="align-top">
                      <td className="py-2 px-3 w-36">
                        <select
                          value={item.category}
                          onChange={(e) => updateItem(idx, 'category', e.target.value)}
                          className="w-full px-2 py-1 text-xs bg-slate-50 border border-slate-200 rounded-md"
                        >
                          <option value="Modular Kitchen">Modular Kitchen</option>
                          <option value="Wardrobes">Wardrobes</option>
                          <option value="Living & Dining">Living & Dining</option>
                          <option value="False Ceiling">False Ceiling</option>
                          <option value="Electrical & Lighting">Electrical</option>
                          <option value="Civil & Painting">Civil & Painting</option>
                          <option value="Luxury Appliances">Appliances</option>
                          <option value="Hardware & Fittings">Hardware</option>
                        </select>
                      </td>
                      <td className="py-2 px-3">
                        <input
                          type="text"
                          value={item.description}
                          onChange={(e) => updateItem(idx, 'description', e.target.value)}
                          placeholder="Cabinetry / item description"
                          className="w-full px-2 py-1 text-xs bg-slate-50 border border-slate-200 rounded-md mb-1"
                        />
                        <input
                          type="text"
                          value={item.materialSpec}
                          onChange={(e) => updateItem(idx, 'materialSpec', e.target.value)}
                          placeholder="Core material, laminate code, hardware brand"
                          className="w-full px-2 py-1 text-[11px] bg-slate-50 border border-slate-200 rounded-md text-slate-500"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <select
                          value={item.unit}
                          onChange={(e) => updateItem(idx, 'unit', e.target.value)}
                          className="w-full px-1.5 py-1 text-xs bg-slate-50 border border-slate-200 rounded-md"
                        >
                          <option value="Sq.Ft">Sq.Ft</option>
                          <option value="R.Ft">R.Ft</option>
                          <option value="Units">Units</option>
                          <option value="Sets">Sets</option>
                          <option value="L.S">L.S</option>
                        </select>
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="number"
                          min="1"
                          value={item.quantity}
                          onChange={(e) => updateItem(idx, 'quantity', Number(e.target.value) || 1)}
                          className="w-14 px-1.5 py-1 text-xs bg-slate-50 border border-slate-200 rounded-md font-mono"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="number"
                          value={(item.ratePaise || 0) / 100}
                          onChange={(e) => updateItem(idx, 'ratePaise', rupeesToPaise(e.target.value))}
                          className="w-20 px-1.5 py-1 text-xs bg-slate-50 border border-slate-200 rounded-md font-mono"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="number"
                          min="0"
                          max="25"
                          value={item.lineDiscountPct || 0}
                          onChange={(e) => updateItem(idx, 'lineDiscountPct', Number(e.target.value) || 0)}
                          className="w-14 px-1.5 py-1 text-xs bg-slate-50 border border-slate-200 rounded-md font-mono text-emerald-700"
                        />
                      </td>
                      <td className="py-2 px-3 font-mono font-bold text-slate-900 whitespace-nowrap">
                        {formatINR(item.lineTotalPaise)}
                      </td>
                      <td className="py-2 px-2 text-right">
                        <button
                          type="button"
                          onClick={() => removeItem(idx)}
                          className="text-slate-400 hover:text-rose-500 p-1 cursor-pointer"
                        >
                          ✕
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Commercial Overall Discount Slider & Rule Notice */}
          <div className="p-4 bg-amber-50/60 rounded-xl border border-amber-200/80 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-900">Commercial Overall Discount (%)</span>
              <span className="font-bold text-amber-800 text-sm font-mono">{discountPercentage}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="25"
              step="1"
              value={discountPercentage}
              onChange={(e) => {
                setDiscountPercentage(Number(e.target.value));
                setTimeout(validateWithServer, 50);
              }}
              className="w-full accent-amber-600"
            />
            <div className="flex justify-between text-[10px] text-slate-500 font-mono">
              <span>0% (Standard)</span>
              <span>5% (Sales Rep Self-Approval Limit)</span>
              <span>12% (Store Manager)</span>
              <span>18% (General Manager)</span>
              <span>25% (Super Admin / Director)</span>
            </div>

            {discountPercentage > 5 && (
              <div className="p-2.5 bg-amber-100/80 rounded-lg border border-amber-300 text-[11px] text-amber-900 flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <span>
                  <strong>Approval Gate Triggered:</strong> A sales employee cannot approve discounts exceeding 5%. This quotation will be saved in <code className="font-bold">pending_approval</code> status and sent to the manager approval queue.
                </span>
              </div>
            )}
          </div>

          {/* Real-time Calculation Summary (Paise Accuracy) */}
          <div className="bg-slate-900 text-white rounded-xl p-4 flex flex-col sm:flex-row items-center justify-between gap-4 font-mono">
            <div className="space-y-1 text-xs">
              <div className="text-slate-400">
                Gross Line Total: <span className="text-slate-200 font-bold">{formatINR(serverCalculation?.subtotalPaise || items.reduce((s, i) => s + (i.quantity * i.ratePaise), 0))}</span>
              </div>
              <div className="text-emerald-400">
                Total Discount: -{formatINR(serverCalculation?.totalDiscountPaise || 0)}
              </div>
              <div className="text-slate-400">
                Taxable Value: <span className="text-slate-200">{formatINR(serverCalculation?.finalTaxablePaise || 0)}</span>
              </div>
              <div className="text-slate-400">
                GST @ 18%: +{formatINR(serverCalculation?.gstPaise || 0)}
              </div>
            </div>

            <div className="text-right">
              <div className="text-xs text-amber-400 uppercase tracking-widest font-sans font-semibold">
                Net Final Contract Total
              </div>
              <div className="text-2xl font-bold text-white tracking-tight">
                {formatINR(serverCalculation?.totalPaise || 0)}
              </div>
            </div>
          </div>

          {/* Builder Action Buttons */}
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsBuilderOpen(false)}
              className="px-4 py-2 border border-slate-300 text-slate-700 font-medium text-xs rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSaveQuotation}
              disabled={isSaving}
              className="px-6 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-lg transition-colors flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              {isSaving ? 'Validating Calculations...' : 'Save & Issue Quotation'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Convert to Booking Modal */}
      {convertingQuote && (
        <Modal
          isOpen={Boolean(convertingQuote)}
          onClose={() => setConvertingQuote(null)}
          title="Convert Quotation to Confirmed Order"
          subtitle="Executes legally binding contract, assigns execution project, and records initial booking advance."
        >
          <form onSubmit={handleConfirmBooking} className="space-y-4 text-xs">
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-1 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Quotation #:</span>
                <span className="font-mono font-bold text-slate-900">{convertingQuote.quoteNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Client:</span>
                <span className="font-semibold text-slate-900">{convertingQuote.clientName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Total Contract Value:</span>
                <span className="font-mono font-bold text-slate-950 text-sm">{formatINR(convertingQuote.totalPaise)}</span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Booking Advance Collected (INR ₹) *
              </label>
              <input
                type="number"
                required
                value={advanceRupees}
                onChange={(e) => setAdvanceRupees(e.target.value)}
                placeholder="e.g. 50000"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
              />
              <span className="text-[10px] text-slate-500 mt-0.5 block">
                Standard 10% commitment: {formatINR(Math.round(convertingQuote.totalPaise * 0.1))}
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Target Handover Date *
              </label>
              <input
                type="date"
                required
                value={handoverDate}
                onChange={(e) => setHandoverDate(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setConvertingQuote(null)}
                className="px-4 py-2 border border-slate-300 text-slate-700 font-medium text-xs rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isConverting}
                className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                {isConverting ? 'Processing Contract...' : 'Confirm Order & Lock Project'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Printable / Preview Luxury Proposal Modal */}
      {previewQuote && (
        <Modal
          isOpen={Boolean(previewQuote)}
          onClose={() => setPreviewQuote(null)}
          title={`Quotation Preview - ${previewQuote.quoteNumber}`}
          subtitle="Official client letterhead proposal format."
          maxWidth="max-w-3xl"
        >
          <div className="space-y-6 print:p-0">
            {/* Letterhead Header */}
            <div className="flex items-start justify-between border-b-2 border-slate-900 pb-4">
              <div>
                <h2 className="text-xl font-serif font-black tracking-wider text-slate-900">ELARA LIVING</h2>
                <p className="text-[10px] text-amber-700 uppercase font-semibold tracking-widest">
                  Premium Interior Design &amp; Modular Living
                </p>
                <div className="text-[11px] text-slate-500 mt-2">
                  <p>100 Feet Road, Indiranagar, Bengaluru 560038</p>
                  <p>GSTIN: 29AABCE1234F1Z5 | contact@elaraliving.in</p>
                </div>
              </div>
              <div className="text-right">
                <span className="px-2.5 py-1 bg-amber-100 text-amber-900 font-mono font-bold text-xs rounded-sm">
                  {previewQuote.quoteNumber} (v{previewQuote.version || 1}.0)
                </span>
                <p className="text-xs text-slate-500 mt-2 font-mono">Date: {formatDate(previewQuote.createdAt)}</p>
                <p className="text-xs text-slate-500 font-mono">Valid Until: {formatDate(previewQuote.validUntil)}</p>
              </div>
            </div>

            {/* Bill To */}
            <div className="grid grid-cols-2 gap-4 text-xs">
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Proposal Prepared For:</span>
                <p className="font-bold text-slate-900 text-sm mt-0.5">{previewQuote.clientName}</p>
                {previewQuote.clientPhone && <p className="text-slate-600">{previewQuote.clientPhone}</p>}
                {previewQuote.clientEmail && <p className="text-slate-600">{previewQuote.clientEmail}</p>}
                {previewQuote.propertyAddress && <p className="text-slate-500 mt-1">{previewQuote.propertyAddress}</p>}
              </div>
              <div className="text-right">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Commercial Status:</span>
                <div className="mt-1"><StatusBadge status={previewQuote.status} /></div>
                {previewQuote.discountApprover && (
                  <p className="text-[10px] text-emerald-700 mt-1 font-mono">
                    Discount Authorized by: {previewQuote.discountApprover}
                  </p>
                )}
              </div>
            </div>

            {/* Items Table */}
            <div className="border border-slate-200 rounded-lg overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100 text-slate-700 text-[11px] font-bold">
                  <tr>
                    <th className="py-2 px-3">Scope</th>
                    <th className="py-2 px-3">Specification</th>
                    <th className="py-2 px-3">Qty</th>
                    <th className="py-2 px-3">Unit Rate</th>
                    <th className="py-2 px-3 text-right">Taxable</th>
                    <th className="py-2 px-3 text-right">Amount (Incl. GST)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(() => {
                    try {
                      const parsed: BOQItem[] = JSON.parse(previewQuote.itemsJson || '[]');
                      return parsed.map((item, i) => (
                        <tr key={i}>
                          <td className="py-2 px-3 font-semibold text-slate-800">{item.category}</td>
                          <td className="py-2 px-3">
                            <div>{item.description}</div>
                            <div className="text-[10px] text-slate-500">{item.materialSpec}</div>
                          </td>
                          <td className="py-2 px-3 font-mono">{item.quantity} {item.unit}</td>
                          <td className="py-2 px-3 font-mono">{formatINR(item.ratePaise)}</td>
                          <td className="py-2 px-3 font-mono text-right text-slate-600">
                            {formatINR(item.taxablePaise || item.lineTotalPaise)}
                          </td>
                          <td className="py-2 px-3 font-mono font-bold text-slate-900 text-right">
                            {formatINR(item.lineTotalPaise)}
                          </td>
                        </tr>
                      ));
                    } catch {
                      return null;
                    }
                  })()}
                </tbody>
              </table>
            </div>

            {/* Financial Breakup */}
            <div className="flex justify-end">
              <div className="w-72 space-y-1.5 text-xs font-mono">
                <div className="flex justify-between text-slate-600">
                  <span>Gross Subtotal:</span>
                  <span>{formatINR(previewQuote.subtotalPaise)}</span>
                </div>
                {previewQuote.discountPaise > 0 && (
                  <div className="flex justify-between text-emerald-700 font-semibold">
                    <span>Discount ({previewQuote.discountPercentage}%):</span>
                    <span>-{formatINR(previewQuote.discountPaise)}</span>
                  </div>
                )}
                <div className="flex justify-between text-slate-600">
                  <span>GST (18%):</span>
                  <span>+{formatINR(previewQuote.gstPaise)}</span>
                </div>
                <div className="flex justify-between text-slate-950 font-bold text-sm pt-2 border-t border-slate-300">
                  <span>Total Payable:</span>
                  <span>{formatINR(previewQuote.totalPaise)}</span>
                </div>
              </div>
            </div>

            {/* Standard Terms & Signatures */}
            <div className="text-[11px] text-slate-500 border-t border-slate-200 pt-3 space-y-1">
              <p className="font-semibold text-slate-700">Payment Terms &amp; Warranty Conditions:</p>
              <p>1. {previewQuote.paymentTerms || '10% Advance on Booking, 40% on 3D Design Freeze, 40% prior to Factory Production Dispatch, 10% post-installation handover.'}</p>
              <p>2. {previewQuote.termsAndConditions || '10-Year Comprehensive Warranty on Action TESA HDHMR Carcase. Lifetime warranty on Blum & Häfele motion hardware.'}</p>
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-slate-200">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleDownloadPDF(previewQuote)}
                  className="flex items-center gap-1.5 px-4 py-2 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-slate-950 font-bold text-xs rounded-lg transition-all shadow-sm cursor-pointer"
                >
                  <Download className="w-4 h-4 text-slate-950" />
                  <span>Download Quotation (PDF)</span>
                </button>
                <button
                  onClick={() => window.print()}
                  className="flex items-center gap-1.5 px-3 py-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs rounded-lg transition-colors cursor-pointer"
                >
                  <Printer className="w-4 h-4 text-amber-400" />
                  <span>Print</span>
                </button>
              </div>
              <button
                onClick={() => setPreviewQuote(null)}
                className="px-4 py-2 border border-slate-300 text-slate-700 text-xs font-medium rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                Close Preview
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
