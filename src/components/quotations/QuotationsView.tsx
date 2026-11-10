import React, { useState, useMemo } from 'react';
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
  Database,
  TrendingUp,
  PieChart,
  BarChart3,
  Calendar,
  Layers,
  Archive,
  Eye,
  Calculator,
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
} from '../../services/erpDataService';
import { auth } from '../../firebase/config';
import { downloadQuotationPDF } from '../../utils/quotationPdfGenerator';

// 2.0 Components
import { CreateQuotationModal } from './CreateQuotationModal';
import { QuotationBuilderModal } from './QuotationBuilderModal';
import { ItemMasterModal } from './ItemMasterModal';
import { AIQuotationModal } from './AIQuotationModal';
import { ClientShareModal } from './ClientShareModal';
import { RevisionCompareModal } from './RevisionCompareModal';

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
  // Navigation Tabs: 'my' | 'all' | 'approvals' | 'summary'
  const [activeTab, setActiveTab] = useState<'my' | 'all' | 'approvals' | 'summary'>('all');

  // Search & Filter state
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [scopeFilter, setScopeFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState<'all' | '7d' | '30d' | 'month'>('all');
  const [selectedCreator, setSelectedCreator] = useState('all');

  // Modal Visibility State
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isBuilderOpen, setIsBuilderOpen] = useState(false);
  const [isItemMasterOpen, setIsItemMasterOpen] = useState(false);
  const [isAIModalOpen, setIsAIModalOpen] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [isCompareModalOpen, setIsCompareModalOpen] = useState(false);

  // Selected Quotations for Actions
  const [activeQuotation, setActiveQuotation] = useState<Quotation | null>(null);
  const [previewQuote, setPreviewQuote] = useState<Quotation | null>(null);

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

  // User role check
  const userRole = currentUser?.role || 'sales_executive';
  const isManager = ['store_manager', 'general_manager', 'super_admin', 'finance_manager'].includes(userRole);

  // Counts
  const pendingApprovalsCount = useMemo(() => {
    return quotations.filter((q) => q.status === 'pending_approval').length;
  }, [quotations]);

  const myQuotationsCount = useMemo(() => {
    if (!currentUser) return 0;
    return quotations.filter(
      (q) =>
        q.salesOwnerId === currentUser.uid ||
        q.createdBy === currentUser.email ||
        q.salesOwnerName?.toLowerCase().includes(currentUser.displayName?.toLowerCase() || '___')
    ).length;
  }, [quotations, currentUser]);

  // Filtered Quotations
  const filteredQuotations = useMemo(() => {
    return quotations.filter((q) => {
      // Store filter
      if (selectedStoreId !== 'all' && q.storeId !== selectedStoreId) return false;

      // Tab filter
      if (activeTab === 'my') {
        const isMine =
          q.salesOwnerId === currentUser?.uid ||
          q.createdBy === currentUser?.email ||
          (currentUser?.displayName && q.salesOwnerName?.toLowerCase().includes(currentUser.displayName.toLowerCase()));
        if (!isMine) return false;
      } else if (activeTab === 'approvals') {
        if (q.status !== 'pending_approval') return false;
      }

      // Status filter
      if (statusFilter !== 'all' && q.status !== statusFilter) return false;

      // Scope filter
      if (scopeFilter !== 'all') {
        const scope = (q.projectScope || '').toLowerCase();
        if (!scope.includes(scopeFilter.toLowerCase())) return false;
      }

      // Creator filter
      if (selectedCreator !== 'all' && q.salesOwnerName !== selectedCreator) return false;

      // Date filter
      if (dateFilter !== 'all' && q.createdAt) {
        const qDate = new Date(q.createdAt).getTime();
        const now = Date.now();
        if (dateFilter === '7d' && now - qDate > 7 * 24 * 60 * 60 * 1000) return false;
        if (dateFilter === '30d' && now - qDate > 30 * 24 * 60 * 60 * 1000) return false;
        if (dateFilter === 'month') {
          const qM = new Date(q.createdAt).getMonth();
          const curM = new Date().getMonth();
          if (qM !== curM) return false;
        }
      }

      // Search term
      if (searchTerm) {
        const term = searchTerm.toLowerCase();
        const matchClient = (q.clientName || '').toLowerCase().includes(term);
        const matchNum = (q.quoteNumber || '').toLowerCase().includes(term);
        const matchPhone = (q.clientPhone || '').toLowerCase().includes(term);
        if (!matchClient && !matchNum && !matchPhone) return false;
      }

      return true;
    });
  }, [
    quotations,
    selectedStoreId,
    activeTab,
    currentUser,
    statusFilter,
    scopeFilter,
    selectedCreator,
    dateFilter,
    searchTerm,
  ]);

  // Summary Metrics
  const summaryMetrics = useMemo(() => {
    const totalQuotes = quotations.length;
    const totalPipelinePaise = quotations.reduce((acc, q) => acc + (q.totalPaise || 0), 0);
    const approvedQuotes = quotations.filter((q) => ['approved', 'shared', 'accepted', 'converted'].includes(q.status));
    const approvedValuePaise = approvedQuotes.reduce((acc, q) => acc + (q.totalPaise || 0), 0);
    const convertedQuotes = quotations.filter((q) => q.status === 'converted');
    const convertedValuePaise = convertedQuotes.reduce((acc, q) => acc + (q.totalPaise || 0), 0);
    const conversionRate = totalQuotes > 0 ? (convertedQuotes.length / totalQuotes) * 100 : 0;
    const avgTicketPaise = totalQuotes > 0 ? Math.round(totalPipelinePaise / totalQuotes) : 0;

    // Scope breakdown
    const scopeCounts: Record<string, number> = {};
    quotations.forEach((q) => {
      const sc = q.projectScope || 'Turnkey';
      scopeCounts[sc] = (scopeCounts[sc] || 0) + 1;
    });

    return {
      totalQuotes,
      totalPipelinePaise,
      approvedValuePaise,
      convertedValuePaise,
      conversionRate,
      avgTicketPaise,
      scopeCounts,
    };
  }, [quotations]);

  // Unique creators
  const creators = useMemo(() => {
    const list = Array.from(new Set(quotations.map((q) => q.salesOwnerName).filter(Boolean)));
    return list;
  }, [quotations]);

  // Actions
  const handleOpenBuilder = (quote: Quotation) => {
    setActiveQuotation(quote);
    setIsBuilderOpen(true);
  };

  const handleCreateNew = () => {
    setIsCreateModalOpen(true);
  };

  const handleCreatedQuotation = async (newQuote: Quotation) => {
    const quoteId = newQuote.id || `quote_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const now = new Date().toISOString();
    const fullQuote: Quotation = {
      ...newQuote,
      id: quoteId,
      quoteNumber: newQuote.quoteNumber || newQuote.quotationNumber || `EL/QTN/2026-27/${Math.floor(1000 + Math.random() * 9000)}`,
      createdAt: newQuote.createdAt || now,
      updatedAt: now,
      createdBy: newQuote.createdBy || currentUser?.email || 'admin@elaraliving.in',
      discountApproved: newQuote.discountApproved ?? false,
      items: newQuote.items || [],
      itemsJson: newQuote.itemsJson || '[]',
      validUntil: newQuote.validUntil || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
    };
    await saveQuotation(fullQuote, true);
    setActiveQuotation(fullQuote);
    setIsBuilderOpen(true);
  };

  const handleDuplicateQuotation = async (quote: Quotation) => {
    if (!confirm(`Duplicate quotation ${quote.quoteNumber}? A new draft proposal will be created.`)) return;
    try {
      const now = new Date();
      const quoteNumber = `EL/QTN/2026-27/${Math.floor(1000 + Math.random() * 9000)}`;
      const duplicated: Quotation = {
        ...quote,
        id: `quote_${Date.now()}`,
        quoteNumber,
        version: 1,
        revisionNumber: 1,
        status: 'draft',
        discountApproved: false,
        discountApprover: undefined,
        discountApprovalDate: undefined,
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
        createdBy: currentUser?.email || 'admin@elaraliving.in',
      };
      await saveQuotation(duplicated, true);
      alert(`Duplicated successfully as ${quoteNumber}!`);
    } catch (err: any) {
      alert(`Error duplicating: ${err.message}`);
    }
  };

  const handleCreateRevision = async (quote: Quotation) => {
    if (confirm(`Create revision for quotation ${quote.quoteNumber}? This will preserve v${quote.version || 1}.0 and initialize a new revision.`)) {
      try {
        const userEmail = currentUser?.email || auth.currentUser?.email || 'sales@elaraliving.in';
        const revision = await createQuotationRevision(quote, userEmail);
        alert(`Success! Created revision ${revision.quoteNumber}. You can now customize line items.`);
      } catch (err: any) {
        alert(err.message);
      }
    }
  };

  const handleSaveQuotationFromBuilder = async (
    updatedQuote: Quotation,
    action: 'save' | 'request_approval' | 'approve' = 'save'
  ) => {
    try {
      await saveQuotation(updatedQuote, false);
      setIsBuilderOpen(false);
      setActiveQuotation(null);
      if (action === 'request_approval') {
        alert('Quotation saved and routed to the manager queue for discount authorization.');
      } else if (action === 'approve') {
        alert('Quotation authorized and approved for client delivery!');
      } else {
        alert('Quotation draft saved successfully.');
      }
    } catch (err: any) {
      alert(`Error saving quotation: ${err.message}`);
    }
  };

  // Discount Approval / Rejection
  const handleProcessApproval = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!approvingQuote || !approvalReason.trim()) return;

    if (!isManager) {
      alert('Access Denied: Only managers and admins can approve commercial discounts.');
      return;
    }

    setIsProcessingApproval(true);
    try {
      const approverEmail = currentUser?.email || auth.currentUser?.email || 'manager@elaraliving.in';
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
          ? `Discount authorized! Quotation ${approvingQuote.quoteNumber} is now approved.`
          : `Quotation discount request has been rejected.`
      );
    } catch (err: any) {
      alert(`Approval error: ${err.message}`);
    } finally {
      setIsProcessingApproval(false);
    }
  };

  // Convert Quote to Confirmed Booking
  const handleConfirmBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!convertingQuote) return;

    setIsConverting(true);
    try {
      const advancePaise = rupeesToPaise(advanceRupees);
      const userEmail = currentUser?.email || auth.currentUser?.email || 'admin@elaraliving.in';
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

  // Customer Decision (Accept / Reject)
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
        alert(`Quotation ${decisionQuote.quoteNumber} marked as accepted by client! Ready for booking conversion.`);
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
      alert(`PDF Error: ${err.message}`);
    }
  };

  // Archive quotation
  const handleArchive = async (quote: Quotation) => {
    if (!confirm(`Archive quotation ${quote.quoteNumber}? It will be marked as archived.`)) return;
    try {
      const updated: Quotation = {
        ...quote,
        status: 'archived',
        updatedAt: new Date().toISOString(),
      };
      await saveQuotation(updated, false);
      alert(`Quotation ${quote.quoteNumber} archived.`);
    } catch (err: any) {
      alert(err.message);
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Banner & Main Action Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
        {/* Navigation Tabs */}
        <div className="flex bg-slate-100 p-0.5 rounded-lg border border-slate-200 text-xs font-semibold w-full sm:w-auto">
          <button
            onClick={() => setActiveTab('my')}
            className={`px-3 py-1.5 rounded-md transition-colors cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'my' ? 'bg-white text-slate-900 shadow-xs font-bold' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span>My Quotations</span>
            {myQuotationsCount > 0 && (
              <span className="px-1.5 py-0.2 bg-slate-200 text-slate-800 rounded-full text-[10px]">
                {myQuotationsCount}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('all')}
            className={`px-3 py-1.5 rounded-md transition-colors cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'all' ? 'bg-white text-slate-900 shadow-xs font-bold' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span>All Quotations</span>
            <span className="px-1.5 py-0.2 bg-slate-200 text-slate-800 rounded-full text-[10px]">
              {quotations.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('approvals')}
            className={`px-3 py-1.5 rounded-md transition-colors flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'approvals' ? 'bg-white text-slate-900 shadow-xs font-bold' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span>Approvals</span>
            {pendingApprovalsCount > 0 && (
              <span className="px-1.5 py-0.2 bg-amber-500 text-slate-950 rounded-full text-[10px] font-bold">
                {pendingApprovalsCount}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('summary')}
            className={`px-3 py-1.5 rounded-md transition-colors flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'summary' ? 'bg-white text-slate-900 shadow-xs font-bold' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5 text-slate-500" />
            <span>Summary &amp; Pipeline</span>
          </button>
        </div>

        {/* Global Action Buttons */}
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end">
          {/* Item Master Manager */}
          <button
            onClick={() => setIsItemMasterOpen(true)}
            className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs rounded-lg transition-colors cursor-pointer"
          >
            <Database className="w-3.5 h-3.5 text-slate-600" />
            <span className="hidden sm:inline">Item Master</span>
          </button>

          {/* AI Quotation Generator */}
          <button
            onClick={() => setIsAIModalOpen(true)}
            className="flex items-center gap-1.5 px-3 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-bold text-xs rounded-lg transition-all shadow-2xs cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            <span>AI Quotation</span>
          </button>

          {/* New Quotation Button */}
          <button
            onClick={handleCreateNew}
            className="flex items-center gap-1.5 px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-lg transition-colors shadow-2xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Create Quotation</span>
          </button>
        </div>
      </div>

      {/* Summary Tab View */}
      {activeTab === 'summary' ? (
        <div className="space-y-4">
          {/* Metric Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                Total Pipeline Proposals
              </span>
              <div className="text-xl font-bold font-mono text-slate-900 mt-1">
                {formatINR(summaryMetrics.totalPipelinePaise)}
              </div>
              <span className="text-[10px] text-slate-400 block mt-0.5">
                {summaryMetrics.totalQuotes} active proposals created
              </span>
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                Approved &amp; Shared Value
              </span>
              <div className="text-xl font-bold font-mono text-emerald-700 mt-1">
                {formatINR(summaryMetrics.approvedValuePaise)}
              </div>
              <span className="text-[10px] text-slate-400 block mt-0.5">Ready for client contract</span>
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                Converted Bookings
              </span>
              <div className="text-xl font-bold font-mono text-indigo-700 mt-1">
                {formatINR(summaryMetrics.convertedValuePaise)}
              </div>
              <span className="text-[10px] text-emerald-600 font-semibold block mt-0.5">
                {summaryMetrics.conversionRate.toFixed(1)}% conversion rate
              </span>
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                Average Quotation Size
              </span>
              <div className="text-xl font-bold font-mono text-amber-800 mt-1">
                {formatINR(summaryMetrics.avgTicketPaise)}
              </div>
              <span className="text-[10px] text-slate-400 block mt-0.5">Avg deal contract ticket</span>
            </div>
          </div>

          {/* Scope and Status Distribution */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-3">
              <h4 className="font-bold text-xs uppercase tracking-wider text-slate-900 flex items-center gap-2">
                <PieChart className="w-4 h-4 text-amber-600" />
                <span>Scope Distribution</span>
              </h4>
              <div className="space-y-2 text-xs">
                {Object.entries(summaryMetrics.scopeCounts).map(([scope, count]) => {
                  const pct = Math.round((count / summaryMetrics.totalQuotes) * 100);
                  return (
                    <div key={scope} className="space-y-1">
                      <div className="flex justify-between text-slate-700">
                        <span>{scope}</span>
                        <span className="font-mono font-bold">
                          {count} ({pct}%)
                        </span>
                      </div>
                      <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                        <div className="bg-amber-500 h-1.5 rounded-full" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-3">
              <h4 className="font-bold text-xs uppercase tracking-wider text-slate-900 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-emerald-600" />
                <span>Commercial Discount Governance</span>
              </h4>
              <div className="p-3 bg-amber-50/60 rounded-xl border border-amber-200/80 text-xs text-amber-900 space-y-1">
                <p className="font-bold">Approval Limit Tiers:</p>
                <p>• 0% - 5%: Sales Executive Self-Approval</p>
                <p>• 5% - 12%: Store Manager Authorization</p>
                <p>• 12% - 18%: General Manager Authorization</p>
                <p>• &gt; 18%: Super Admin / Director Authorization</p>
              </div>
              <p className="text-[11px] text-slate-500">
                All discount approvals create an immutable audit record with timestamps, approver role, and rationale.
              </p>
            </div>
          </div>
        </div>
      ) : (
        /* Quotation List & Filter Controls */
        <div className="space-y-3">
          {/* Filter Bar */}
          <div className="bg-white p-3 rounded-xl border border-slate-200/90 shadow-2xs flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto flex-1">
              {/* Search */}
              <div className="relative min-w-[220px] flex-1 sm:flex-initial">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search quote #, client, phone..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden focus:border-amber-500"
                />
              </div>

              {/* Status */}
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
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
                <option value="archived">Archived</option>
              </select>

              {/* Scope */}
              <select
                value={scopeFilter}
                onChange={(e) => setScopeFilter(e.target.value)}
                className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-hidden text-slate-700"
              >
                <option value="all">All Project Types</option>
                <option value="Kitchen">Modular Kitchen</option>
                <option value="Wardrobe">Wardrobes</option>
                <option value="Full Home">Full Home</option>
                <option value="Turnkey">Turnkey Interior</option>
              </select>

              {/* Date */}
              <select
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value as any)}
                className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-hidden text-slate-700"
              >
                <option value="all">All Dates</option>
                <option value="7d">Last 7 Days</option>
                <option value="30d">Last 30 Days</option>
                <option value="month">This Month</option>
              </select>

              {/* Creator Filter */}
              {creators.length > 1 && (
                <select
                  value={selectedCreator}
                  onChange={(e) => setSelectedCreator(e.target.value)}
                  className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-hidden text-slate-700"
                >
                  <option value="all">All Consultants</option>
                  {creators.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* Compare Revisions Button */}
            <button
              onClick={() => {
                if (quotations.length < 2) {
                  alert('At least two quotations are required for comparison.');
                  return;
                }
                setIsCompareModalOpen(true);
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs rounded-lg transition-colors cursor-pointer"
            >
              <GitCompare className="w-3.5 h-3.5 text-slate-600" />
              <span>Compare Versions</span>
            </button>
          </div>

          {/* Quotations Table */}
          <div className="bg-white rounded-xl border border-slate-200/90 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-700 border-collapse">
                <thead className="bg-slate-50/90 text-slate-500 border-b border-slate-200 text-[11px] uppercase tracking-wider font-semibold">
                  <tr>
                    <th className="py-3 px-4">Quote # &amp; Rev</th>
                    <th className="py-3 px-4">Customer &amp; Scope</th>
                    <th className="py-3 px-3">Centre &amp; Consultant</th>
                    <th className="py-3 px-3 text-right">Gross Subtotal</th>
                    <th className="py-3 px-3 text-center">Discount</th>
                    <th className="py-3 px-3 text-right">GST (18%)</th>
                    <th className="py-3 px-4 text-right">Contract Total</th>
                    <th className="py-3 px-3 text-center">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredQuotations.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-12 text-center text-slate-400">
                        No quotations matching the current filters. Click &quot;Create Quotation&quot; or &quot;AI Quotation&quot; to begin.
                      </td>
                    </tr>
                  ) : (
                    filteredQuotations.map((quote) => {
                      const quoteStore = stores.find((s) => s.id === quote.storeId);
                      return (
                        <tr key={quote.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3 px-4 font-mono">
                            <div className="font-bold text-slate-900">{quote.quoteNumber}</div>
                            <div className="text-[10px] text-slate-500">Rev v{quote.version || 1}.0</div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-semibold text-slate-900">{quote.clientName}</div>
                            <div className="text-[11px] text-slate-500 truncate max-w-[200px]">
                              {quote.projectScope || 'Modular Interior'}
                            </div>
                          </td>
                          <td className="py-3 px-3">
                            <div className="font-medium text-slate-800 truncate max-w-[140px]">
                              {quoteStore?.name || 'Experience Centre'}
                            </div>
                            <div className="text-[10px] text-slate-500 truncate max-w-[140px]">
                              {quote.salesOwnerName || 'Consultant'}
                            </div>
                          </td>
                          <td className="py-3 px-3 font-mono text-slate-700 text-right">
                            {formatINR(quote.subtotalPaise)}
                          </td>
                          <td className="py-3 px-3 font-mono text-center">
                            {quote.discountPercentage > 0 ? (
                              <div>
                                <span className="text-emerald-700 font-bold">-{quote.discountPercentage}%</span>
                                <span className="text-[10px] text-slate-400 block">
                                  ({formatINR(quote.discountPaise)})
                                </span>
                              </div>
                            ) : (
                              <span className="text-slate-400">0%</span>
                            )}
                          </td>
                          <td className="py-3 px-3 font-mono text-slate-500 text-right">
                            {formatINR(quote.gstPaise)}
                          </td>
                          <td className="py-3 px-4 font-mono font-bold text-slate-950 text-sm text-right">
                            {formatINR(quote.totalPaise)}
                          </td>
                          <td className="py-3 px-3 text-center">
                            <StatusBadge status={quote.status} />
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end gap-1">
                              {/* Manager Authorize Button */}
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

                              {/* Edit / Build in Workspace */}
                              <button
                                onClick={() => handleOpenBuilder(quote)}
                                title="Open Quotation Builder Workspace"
                                className="p-1.5 text-slate-600 hover:bg-slate-100 rounded transition-colors cursor-pointer"
                              >
                                <Edit className="w-3.5 h-3.5 text-blue-600" />
                              </button>

                              {/* Share with Customer */}
                              <button
                                onClick={() => {
                                  setActiveQuotation(quote);
                                  setIsShareModalOpen(true);
                                }}
                                title="Share with Customer (WhatsApp / Email / Online Portal)"
                                className="p-1.5 text-slate-600 hover:bg-slate-100 rounded transition-colors cursor-pointer"
                              >
                                <Share2 className="w-3.5 h-3.5 text-emerald-600" />
                              </button>

                              {/* Download Official Vector PDF */}
                              <button
                                onClick={() => handleDownloadPDF(quote)}
                                title="Download Quotation PDF"
                                className="p-1.5 text-amber-600 hover:bg-amber-50 rounded transition-colors cursor-pointer"
                              >
                                <Download className="w-3.5 h-3.5" />
                              </button>

                              {/* Branch Revision */}
                              <button
                                onClick={() => handleCreateRevision(quote)}
                                title="Create New Revision (v2, v3...)"
                                className="p-1.5 text-slate-600 hover:bg-slate-100 rounded transition-colors cursor-pointer"
                              >
                                <GitBranch className="w-3.5 h-3.5 text-purple-600" />
                              </button>

                              {/* Duplicate */}
                              <button
                                onClick={() => handleDuplicateQuotation(quote)}
                                title="Duplicate Quotation"
                                className="p-1.5 text-slate-600 hover:bg-slate-100 rounded transition-colors cursor-pointer"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>

                              {/* Customer Decision (Accept / Reject) */}
                              {quote.status !== 'converted' && quote.status !== 'rejected' && (
                                <button
                                  onClick={() => {
                                    setDecisionQuote(quote);
                                    setCustomerDecision('accept');
                                    setRejectionReasonInput('');
                                  }}
                                  title="Record Customer Acceptance"
                                  className="p-1.5 text-slate-600 hover:bg-slate-100 rounded transition-colors cursor-pointer"
                                >
                                  <FileCheck2 className="w-3.5 h-3.5 text-teal-600" />
                                </button>
                              )}

                              {/* Convert to Booking */}
                              {quote.status !== 'converted' && quote.status !== 'rejected' && (
                                <button
                                  onClick={() => {
                                    setConvertingQuote(quote);
                                    setAdvanceRupees(String(Math.round((quote.totalPaise * 0.1) / 100)));
                                    setHandoverDate(
                                      new Date(Date.now() + 45 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
                                    );
                                  }}
                                  title="Convert to Confirmed Order"
                                  className="flex items-center gap-1 px-2 py-1 bg-emerald-600 hover:bg-emerald-500 text-white font-medium rounded text-[11px] transition-colors cursor-pointer"
                                >
                                  <span>Convert</span>
                                  <ArrowRight className="w-3 h-3" />
                                </button>
                              )}

                              {/* Archive */}
                              {quote.status !== 'converted' && (
                                <button
                                  onClick={() => handleArchive(quote)}
                                  title="Archive Quotation"
                                  className="p-1.5 text-slate-400 hover:text-slate-600 rounded transition-colors cursor-pointer"
                                >
                                  <Archive className="w-3.5 h-3.5" />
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
        </div>
      )}

      {/* CREATE QUOTATION MODAL */}
      <CreateQuotationModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onCreated={handleCreatedQuotation}
        leads={leads}
        customers={customers}
        stores={stores}
        employees={employees}
        currentUser={currentUser}
        selectedStoreId={selectedStoreId}
      />

      {/* QUOTATION BUILDER WORKSPACE MODAL */}
      <QuotationBuilderModal
        isOpen={isBuilderOpen}
        onClose={() => {
          setIsBuilderOpen(false);
          setActiveQuotation(null);
        }}
        quotation={activeQuotation}
        onSave={handleSaveQuotationFromBuilder}
        currentUser={currentUser}
        stores={stores}
        employees={employees}
      />

      {/* ITEM MASTER MODAL */}
      <ItemMasterModal
        isOpen={isItemMasterOpen}
        onClose={() => setIsItemMasterOpen(false)}
      />

      {/* AI QUOTATION GENERATOR MODAL */}
      <AIQuotationModal
        isOpen={isAIModalOpen}
        onClose={() => setIsAIModalOpen(false)}
        onApplyQuotation={(draft) => {
          setIsAIModalOpen(false);
          // Convert draft into a new quotation object
          const now = new Date();
          const quoteNumber = `EL/QTN/2026-27/${Math.floor(1000 + Math.random() * 9000)}`;
          const newQuote: Quotation = {
            id: `quote_${Date.now()}`,
            quoteNumber,
            version: 1,
            revisionNumber: 1,
            clientName: draft.clientName || 'AI Generated Client',
            projectScope: draft.projectScope || 'Modular Interior',
            propertyAddress: draft.propertyAddress,
            storeId: selectedStoreId !== 'all' ? selectedStoreId : stores[0]?.id || '',
            salesOwnerName: currentUser?.displayName || 'Sales Consultant',
            items: draft.items || [],
            itemsJson: JSON.stringify(draft.items || []),
            discountApproved: false,
            validUntil: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
            subtotalPaise: draft.subtotalPaise || 0,
            taxableSubtotalPaise: draft.taxableSubtotalPaise || 0,
            discountPercentage: 0,
            discountPaise: 0,
            gstPaise: draft.gstPaise || 0,
            totalPaise: draft.totalPaise || 0,
            status: 'draft',
            createdAt: now.toISOString(),
            updatedAt: now.toISOString(),
            createdBy: currentUser?.email || 'admin@elaraliving.in',
          };
          saveQuotation(newQuote, true);
          setActiveQuotation(newQuote);
          setIsBuilderOpen(true);
        }}
        stores={stores}
        selectedStoreId={selectedStoreId}
      />

      {/* CLIENT SHARING & DECISION MODAL */}
      {activeQuotation && (
        <ClientShareModal
          isOpen={isShareModalOpen}
          onClose={() => {
            setIsShareModalOpen(false);
            setActiveQuotation(null);
          }}
          quotation={activeQuotation}
          onQuotationUpdated={(updated: Quotation) => {
            saveQuotation(updated, false);
            setActiveQuotation(updated);
          }}
        />
      )}

      {/* REVISION COMPARISON MODAL */}
      <RevisionCompareModal
        isOpen={isCompareModalOpen}
        onClose={() => setIsCompareModalOpen(false)}
        quotations={quotations}
      />

      {/* DISCOUNT AUTHORIZATION MODAL */}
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
                <span>
                  {approvingQuote.discountPercentage}% ({formatINR(approvingQuote.discountPaise)})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Effective Contract Value:</span>
                <span className="font-bold text-slate-950">{formatINR(approvingQuote.totalPaise)}</span>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Authorization Decision *</label>
              <div className="grid grid-cols-2 gap-3">
                <label
                  className={`p-2.5 rounded-lg border text-center font-bold cursor-pointer ${
                    approvalDecision === 'approve'
                      ? 'bg-emerald-50 border-emerald-500 text-emerald-800'
                      : 'bg-slate-50 border-slate-200 text-slate-600'
                  }`}
                >
                  <input
                    type="radio"
                    name="decision"
                    className="sr-only"
                    checked={approvalDecision === 'approve'}
                    onChange={() => setApprovalDecision('approve')}
                  />
                  <span>Authorize Discount</span>
                </label>
                <label
                  className={`p-2.5 rounded-lg border text-center font-bold cursor-pointer ${
                    approvalDecision === 'reject'
                      ? 'bg-rose-50 border-rose-500 text-rose-800'
                      : 'bg-slate-50 border-slate-200 text-slate-600'
                  }`}
                >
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
                className={`px-5 py-2 text-white font-bold text-xs rounded-lg transition-colors cursor-pointer ${
                  approvalDecision === 'approve' ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-rose-600 hover:bg-rose-500'
                }`}
              >
                {isProcessingApproval
                  ? 'Recording Decision...'
                  : approvalDecision === 'approve'
                  ? 'Sign & Authorize'
                  : 'Confirm Rejection'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* CONVERT TO BOOKING MODAL */}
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
                <span className="font-mono font-bold text-slate-950 text-sm">
                  {formatINR(convertingQuote.totalPaise)}
                </span>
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
              <label className="block text-xs font-semibold text-slate-700 mb-1">Target Handover Date *</label>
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

      {/* CUSTOMER DECISION (ACCEPT / REJECT) MODAL */}
      {decisionQuote && (
        <Modal
          isOpen={Boolean(decisionQuote)}
          onClose={() => setDecisionQuote(null)}
          title={`Client Proposal Decision - ${decisionQuote.quoteNumber}`}
          subtitle="Record customer sign-off or documented reason for rejection."
        >
          <form onSubmit={handleRecordCustomerDecision} className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setCustomerDecision('accept')}
                className={`p-3 rounded-xl border flex flex-col items-center gap-1.5 cursor-pointer ${
                  customerDecision === 'accept'
                    ? 'bg-emerald-50 border-emerald-500 text-emerald-900 font-bold'
                    : 'bg-slate-50 border-slate-200 text-slate-600'
                }`}
              >
                <CheckCircle className="w-5 h-5 text-emerald-600" />
                <span>Client Accepted</span>
              </button>
              <button
                type="button"
                onClick={() => setCustomerDecision('reject')}
                className={`p-3 rounded-xl border flex flex-col items-center gap-1.5 cursor-pointer ${
                  customerDecision === 'reject'
                    ? 'bg-rose-50 border-rose-500 text-rose-900 font-bold'
                    : 'bg-slate-50 border-slate-200 text-slate-600'
                }`}
              >
                <FileX2 className="w-5 h-5 text-rose-600" />
                <span>Client Rejected</span>
              </button>
            </div>

            {customerDecision === 'reject' && (
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Documented Lost Reason *</label>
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
    </div>
  );
}
