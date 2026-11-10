import React, { useState, useEffect } from 'react';
import {
  X,
  Plus,
  Trash2,
  Copy,
  ChevronDown,
  ChevronRight,
  Calculator,
  Database,
  Eye,
  FileText,
  DollarSign,
  Percent,
  ShieldAlert,
  ShieldCheck,
  Building2,
  Calendar,
  CreditCard,
  Download,
  Share2,
  Sparkles,
  Info,
  Check,
  Layers,
  Palette,
  Image as ImageIcon,
} from 'lucide-react';
import {
  QuotationItem,
  QuotationPaymentMilestone,
  ServiceChargeItem,
  ItemMaster,
  DEFAULT_PAYMENT_MILESTONES,
  DEFAULT_SERVICE_CHARGES,
  DEFAULT_BANK_DETAILS,
  DEFAULT_TEMPLATES,
  AREA_OPTIONS,
  CATEGORY_OPTIONS,
  UOM_OPTIONS,
  TERMS_PRESETS,
} from '../../types/quotation';
import { Quotation, Store, Employee, Lead, Customer } from '../../types/erp';
import { AppUser } from '../../types/auth';
import { formatINR, formatDate, rupeesToPaise, paiseToRupees } from '../../utils/formatters';
import { downloadQuotationPDF } from '../../utils/quotationPdfGenerator';
import { ItemMasterModal } from './ItemMasterModal';
import { ModularCalculatorModal } from './ModularCalculatorModal';

interface QuotationBuilderModalProps {
  isOpen: boolean;
  onClose: () => void;
  quotation: Quotation | null;
  onSave: (quotation: Quotation, action?: 'save' | 'request_approval' | 'approve') => Promise<void>;
  currentUser?: AppUser | null;
  stores: Store[];
  employees?: Employee[];
}

export function QuotationBuilderModal({
  isOpen,
  onClose,
  quotation,
  onSave,
  currentUser,
  stores,
  employees = [],
}: QuotationBuilderModalProps) {
  if (!isOpen || !quotation) return null;

  // View switch: 'workspace' | 'preview'
  const [activeView, setActiveView] = useState<'workspace' | 'preview'>('workspace');

  // Form State
  const [quoteNumber] = useState(quotation.quoteNumber);
  const [clientName, setClientName] = useState(quotation.clientName || '');
  const [clientPhone, setClientPhone] = useState(quotation.clientPhone || '');
  const [clientEmail, setClientEmail] = useState(quotation.clientEmail || '');
  const [propertyAddress, setPropertyAddress] = useState(quotation.propertyAddress || '');
  const [projectScope, setProjectScope] = useState(quotation.projectScope || 'Turnkey Modular Interior');
  const [storeId, setStoreId] = useState(quotation.storeId || stores[0]?.id || '');
  const [salesOwnerName, setSalesOwnerName] = useState(
    quotation.salesOwnerName || currentUser?.displayName || 'Sales Consultant'
  );
  const [designerName, setDesignerName] = useState(quotation.designerName || '');
  const [validDays, setValidDays] = useState(30);

  // Parse or initialize items
  const [items, setItems] = useState<QuotationItem[]>(() => {
    if (quotation.items && Array.isArray(quotation.items) && quotation.items.length > 0) {
      return quotation.items;
    }
    if (quotation.itemsJson) {
      try {
        const parsed = JSON.parse(quotation.itemsJson);
        if (Array.isArray(parsed)) {
          return parsed.map((it: any, idx: number) => ({
            id: it.id || `item_${idx}_${Date.now()}`,
            sNo: idx + 1,
            area: it.area || 'Kitchen',
            category: it.category || 'Modular Kitchen',
            itemCode: it.itemCode,
            description: it.description || 'Cabinetry Specification',
            specifications: it.materialSpec || it.specifications,
            notes: it.notes,
            imageUrl: it.imageUrl,
            quantity: Number(it.quantity) || 1,
            uom: it.unit || it.uom || 'Sq.Ft',
            sellingPricePaise: it.ratePaise || 150000,
            internalCostPaise: it.internalCostPaise || Math.round((it.ratePaise || 150000) * 0.65),
            grossPricePaise: (Number(it.quantity) || 1) * (it.ratePaise || 150000),
            discountPercentage: it.lineDiscountPct || 0,
            discountPaise: Math.round(((Number(it.quantity) || 1) * (it.ratePaise || 150000) * (it.lineDiscountPct || 0)) / 100),
            taxablePaise: it.taxablePaise || (Number(it.quantity) || 1) * (it.ratePaise || 150000),
            gstRate: it.gstRate || 18,
            gstPaise: it.gstPaise || Math.round(((it.taxablePaise || 0) * 18) / 100),
            finalPricePaise: it.lineTotalPaise || it.taxablePaise || 0,
            sortOrder: idx,
          }));
        }
      } catch (e) {
        console.warn('Failed to parse itemsJson:', e);
      }
    }
    return [];
  });

  // Collapsible areas
  const [collapsedAreas, setCollapsedAreas] = useState<Record<string, boolean>>({});

  // Discounts
  const [overallDiscountPercentage, setOverallDiscountPercentage] = useState(
    quotation.overallDiscountPercentage || quotation.discountPercentage || 0
  );

  // Service Charges
  const [serviceCharges, setServiceCharges] = useState<ServiceChargeItem[]>(() => {
    return quotation.serviceCharges && quotation.serviceCharges.length > 0
      ? quotation.serviceCharges
      : DEFAULT_SERVICE_CHARGES;
  });

  // Payment Milestones
  const [paymentMilestones, setPaymentMilestones] = useState<QuotationPaymentMilestone[]>(() => {
    return quotation.paymentMilestones && quotation.paymentMilestones.length > 0
      ? quotation.paymentMilestones
      : DEFAULT_PAYMENT_MILESTONES;
  });

  // Bank & Terms
  const [bankDetails, setBankDetails] = useState(quotation.bankDetails || DEFAULT_BANK_DETAILS[0]);
  const [termsAndConditions, setTermsAndConditions] = useState(
    quotation.termsAndConditions || TERMS_PRESETS[0].terms
  );
  const [scopeOfWork, setScopeOfWork] = useState(
    quotation.scopeOfWork || 'Turnkey interior execution including design, fabrication, supply, and installation.'
  );

  // Template / PDF Options
  const [templateId, setTemplateId] = useState(quotation.templateId || 'detailed');
  const [showImages, setShowImages] = useState(true);
  const [showSpecs, setShowSpecs] = useState(true);
  const [showPaymentPlan, setShowPaymentPlan] = useState(true);

  // Modals
  const [isItemMasterOpen, setIsItemMasterOpen] = useState(false);
  const [isModularCalcOpen, setIsModularCalcOpen] = useState(false);

  // Roles & Permissions for internal profitability
  const userRole = currentUser?.role || 'sales_executive';
  const canViewInternalMargins = ['super_admin', 'general_manager', 'finance_manager', 'store_manager'].includes(userRole);
  const isSuperAdminOrGM = ['super_admin', 'general_manager'].includes(userRole);

  // Dynamic calculations
  const calculateTotals = () => {
    let grossItemsPaise = 0;
    let lineDiscountPaise = 0;
    let totalInternalCostPaise = 0;

    items.forEach((it) => {
      const gross = (Number(it.quantity) || 0) * (Number(it.sellingPricePaise) || 0);
      const disc = Math.round((gross * (Number(it.discountPercentage) || 0)) / 100);
      grossItemsPaise += gross;
      lineDiscountPaise += disc;
      totalInternalCostPaise += (Number(it.quantity) || 0) * (Number(it.internalCostPaise) || 0);
    });

    const itemsSubtotalAfterLineDisc = Math.max(0, grossItemsPaise - lineDiscountPaise);
    const overallDiscPaise = Math.round((itemsSubtotalAfterLineDisc * (Number(overallDiscountPercentage) || 0)) / 100);
    const netItemsTaxablePaise = Math.max(0, itemsSubtotalAfterLineDisc - overallDiscPaise);

    // Service Charges
    let serviceChargesTaxablePaise = 0;
    let serviceChargesNonTaxablePaise = 0;

    serviceCharges.forEach((sc) => {
      let chargePaise = 0;
      if (sc.chargeType === 'percentage') {
        chargePaise = Math.round((netItemsTaxablePaise * (Number(sc.percentage) || 0)) / 100);
      } else {
        chargePaise = Number(sc.amountPaise) || 0;
      }
      if (sc.isTaxable) {
        serviceChargesTaxablePaise += chargePaise;
      } else {
        serviceChargesNonTaxablePaise += chargePaise;
      }
    });

    const totalTaxableSubtotalPaise = netItemsTaxablePaise + serviceChargesTaxablePaise;
    const gstPaise = Math.round((totalTaxableSubtotalPaise * 18) / 100);
    const finalTotalPaise = totalTaxableSubtotalPaise + gstPaise + serviceChargesNonTaxablePaise;

    // Profitability
    const totalRevenueExclGst = totalTaxableSubtotalPaise + serviceChargesNonTaxablePaise;
    const grossProfitPaise = totalRevenueExclGst - totalInternalCostPaise;
    const grossMarginPct = totalRevenueExclGst > 0 ? (grossProfitPaise / totalRevenueExclGst) * 100 : 0;

    // Total discount
    const totalDiscountPaise = lineDiscountPaise + overallDiscPaise;
    const effectiveDiscountPct = grossItemsPaise > 0 ? (totalDiscountPaise / grossItemsPaise) * 100 : 0;

    return {
      grossItemsPaise,
      lineDiscountPaise,
      overallDiscPaise,
      totalDiscountPaise,
      effectiveDiscountPct,
      netItemsTaxablePaise,
      serviceChargesTaxablePaise,
      serviceChargesNonTaxablePaise,
      totalTaxableSubtotalPaise,
      gstPaise,
      finalTotalPaise,
      totalInternalCostPaise,
      grossProfitPaise,
      grossMarginPct,
    };
  };

  const totals = calculateTotals();

  // Milestone validation
  const milestoneTotalPct = paymentMilestones.reduce((acc, m) => acc + (Number(m.percentage) || 0), 0);
  const isMilestoneValid = Math.abs(milestoneTotalPct - 100) < 0.01;

  // Item modification helpers
  const handleUpdateItem = (index: number, updates: Partial<QuotationItem>) => {
    const updated = [...items];
    const curr = { ...updated[index], ...updates };

    const qty = Math.max(0, Number(curr.quantity) || 0);
    const usp = Math.max(0, Number(curr.sellingPricePaise) || 0);
    const gross = qty * usp;
    const discPct = Math.min(100, Math.max(0, Number(curr.discountPercentage) || 0));
    const discPaise = Math.round((gross * discPct) / 100);
    const taxable = Math.max(0, gross - discPaise);
    const gstRate = curr.gstRate || 18;
    const gst = Math.round((taxable * gstRate) / 100);

    curr.quantity = qty;
    curr.sellingPricePaise = usp;
    curr.grossPricePaise = gross;
    curr.discountPercentage = discPct;
    curr.discountPaise = discPaise;
    curr.taxablePaise = taxable;
    curr.gstRate = gstRate;
    curr.gstPaise = gst;
    curr.finalPricePaise = taxable + gst;

    updated[index] = curr;
    setItems(updated);
  };

  const handleAddItemFromMaster = (masterItem: ItemMaster) => {
    const sellingPrice = masterItem.standardRatePaise || masterItem.defaultSellingRatePaise || 150000;
    const internalCost = masterItem.internalCostPaise || masterItem.internalCostRatePaise || Math.round(sellingPrice * 0.65);
    const gstRate = masterItem.gstRate || 18;
    const gst = Math.round((sellingPrice * gstRate) / 100);

    const newItem: QuotationItem = {
      id: `item_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      sNo: items.length + 1,
      area: masterItem.category.includes('Kitchen') ? 'Kitchen' : masterItem.category.includes('Wardrobe') ? 'Master Bedroom' : 'Living Room',
      category: masterItem.category,
      itemCode: masterItem.itemCode,
      description: masterItem.name || masterItem.itemName,
      specifications: masterItem.specifications || masterItem.materialSpec || '',
      imageUrl: masterItem.imageUrl,
      quantity: 1,
      uom: masterItem.uom || masterItem.defaultUom || 'Sq. Ft.',
      sellingPricePaise: sellingPrice,
      internalCostPaise: internalCost,
      grossPricePaise: sellingPrice,
      discountPercentage: 0,
      discountPaise: 0,
      taxablePaise: sellingPrice,
      gstRate,
      gstPaise: gst,
      finalPricePaise: sellingPrice + gst,
      sortOrder: items.length,
    };
    setItems([...items, newItem]);
  };

  const handleAddCustomItem = (area = 'Kitchen', category = 'Modular Kitchen') => {
    const newItem: QuotationItem = {
      id: `item_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      sNo: items.length + 1,
      area,
      category,
      description: 'Custom Luxury Woodwork Specification',
      specifications: 'Action TESA HDHMR / Merino 1mm High-Pressure Laminate / Soft-close fittings',
      quantity: 1,
      uom: 'Sq.Ft',
      sellingPricePaise: 185000,
      internalCostPaise: 110000,
      grossPricePaise: 185000,
      discountPercentage: 0,
      discountPaise: 0,
      taxablePaise: 185000,
      gstRate: 18,
      gstPaise: 33300,
      finalPricePaise: 218300,
      sortOrder: items.length,
    };
    setItems([...items, newItem]);
  };

  const handleDuplicateItem = (index: number) => {
    const source = items[index];
    const dup: QuotationItem = {
      ...source,
      id: `item_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      description: `${source.description} (Copy)`,
      sNo: items.length + 1,
    };
    const updated = [...items];
    updated.splice(index + 1, 0, dup);
    setItems(updated);
  };

  const handleDeleteItem = (index: number) => {
    if (items.length <= 1) {
      alert('Quotation must contain at least one line item.');
      return;
    }
    const updated = items.filter((_, i) => i !== index);
    setItems(updated);
  };

  const handleToggleArea = (area: string) => {
    setCollapsedAreas((prev) => ({ ...prev, [area]: !prev[area] }));
  };

  // Group items by Area
  const uniqueAreas = Array.from(new Set(items.map((i) => i.area || 'General')));

  // Save handler
  const handlePerformSave = async (action: 'save' | 'request_approval' | 'approve' = 'save') => {
    if (!clientName.trim()) {
      alert('Client Name is required.');
      return;
    }
    if (items.length === 0) {
      alert('Add at least one line item before saving.');
      return;
    }
    if (!isMilestoneValid) {
      alert(`Payment Plan milestones must total exactly 100%. Current total: ${milestoneTotalPct}%`);
      return;
    }

    const now = new Date().toISOString();
    const validUntil = new Date(Date.now() + validDays * 24 * 60 * 60 * 1000).toISOString();

    // Determine status based on discount and action
    let newStatus = quotation.status;
    let discountApproved = quotation.discountApproved;
    let discountApprover = quotation.discountApprover;
    let discountApproverRole = quotation.discountApproverRole;
    let discountApprovalDate = quotation.discountApprovalDate;

    if (action === 'request_approval') {
      newStatus = 'pending_approval';
      discountApproved = false;
    } else if (action === 'approve') {
      newStatus = 'approved';
      discountApproved = true;
      discountApprover = currentUser?.displayName || currentUser?.email;
      discountApproverRole = userRole;
      discountApprovalDate = now;
    } else {
      // Normal save
      if (overallDiscountPercentage <= 5 && !discountApproved) {
        discountApproved = true;
        discountApprover = currentUser?.displayName || 'Self-Approved';
        discountApproverRole = userRole;
        discountApprovalDate = now;
      }
    }

    const updatedQuotation: Quotation = {
      ...quotation,
      clientName: clientName.trim(),
      clientPhone: clientPhone.trim() || undefined,
      clientEmail: clientEmail.trim() || undefined,
      propertyAddress: propertyAddress.trim() || undefined,
      projectScope: projectScope.trim(),
      storeId,
      salesOwnerName: salesOwnerName.trim(),
      designerName: designerName.trim() || undefined,
      validUntil,
      // 2.0 Items array
      items,
      // Backward compatibility JSON serialization
      itemsJson: JSON.stringify(
        items.map((it) => ({
          id: it.id,
          category: it.category,
          description: it.description,
          materialSpec: it.specifications,
          dimensions: it.notes,
          unit: it.uom,
          quantity: it.quantity,
          ratePaise: it.sellingPricePaise,
          lineDiscountPct: it.discountPercentage,
          taxablePaise: it.taxablePaise,
          gstRate: it.gstRate,
          gstPaise: it.gstPaise,
          lineTotalPaise: it.finalPricePaise,
        }))
      ),
      subtotalPaise: totals.grossItemsPaise,
      lineDiscountPaise: totals.lineDiscountPaise,
      overallDiscountPercentage,
      overallDiscountPaise: totals.overallDiscPaise,
      discountPercentage: Math.round(totals.effectiveDiscountPct),
      discountPaise: totals.totalDiscountPaise,
      discountApproved,
      discountApprover,
      discountApproverRole,
      discountApprovalDate,
      taxableSubtotalPaise: totals.totalTaxableSubtotalPaise,
      gstPaise: totals.gstPaise,
      totalPaise: totals.finalTotalPaise,
      serviceCharges,
      paymentMilestones,
      bankDetails,
      termsAndConditions,
      scopeOfWork,
      templateId,
      status: newStatus,
      updatedAt: now,
      // Internal profitability
      internalCostPaise: totals.totalInternalCostPaise,
      grossProfitPaise: totals.grossProfitPaise,
      grossMarginPercentage: Math.round(totals.grossMarginPct * 10) / 10,
    };

    await onSave(updatedQuotation, action);
  };

  // PDF Export
  const handleExportPDF = () => {
    try {
      const quoteStore = stores.find((s) => s.id === storeId);
      const designer = employees.find((e) => e.fullName === designerName || (e as any).name === designerName || e.email === quotation.createdBy);
      downloadQuotationPDF({
        quotation: {
          ...quotation,
          clientName,
          clientPhone,
          clientEmail,
          propertyAddress,
          projectScope,
          storeId,
          salesOwnerName,
          designerName,
          items,
          subtotalPaise: totals.grossItemsPaise,
          taxableSubtotalPaise: totals.totalTaxableSubtotalPaise,
          discountPercentage: Math.round(totals.effectiveDiscountPct),
          discountPaise: totals.totalDiscountPaise,
          gstPaise: totals.gstPaise,
          totalPaise: totals.finalTotalPaise,
          serviceCharges,
          paymentMilestones,
          bankDetails,
          termsAndConditions,
          scopeOfWork,
          templateId,
        },
        store: quoteStore,
        designer,
      });
    } catch (err: any) {
      alert(`PDF Error: ${err.message}`);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/80 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white w-full max-w-7xl rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[96vh]">
        {/* Top Header Bar */}
        <div className="px-5 py-3.5 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-3 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 font-bold">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono font-bold text-amber-400 text-sm tracking-wide">{quoteNumber}</span>
                <span className="px-2 py-0.5 rounded-full bg-slate-800 border border-slate-700 text-[10px] font-mono text-slate-300">
                  v{quotation.version || 1}.0
                </span>
                <span className="px-2 py-0.5 rounded-full bg-amber-400/10 text-amber-300 border border-amber-400/20 text-[10px] uppercase font-bold tracking-wider">
                  {quotation.status}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Client: <strong className="text-white">{clientName || 'Untitled Project'}</strong> • {projectScope}
              </p>
            </div>
          </div>

          {/* View Mode Toggle + Action Buttons */}
          <div className="flex items-center gap-2">
            <div className="flex bg-slate-800 p-0.5 rounded-lg border border-slate-700 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setActiveView('workspace')}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-md transition-colors cursor-pointer ${
                  activeView === 'workspace' ? 'bg-amber-500 text-slate-950 font-bold' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Calculator className="w-3.5 h-3.5" />
                <span>Items Workspace</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveView('preview')}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-md transition-colors cursor-pointer ${
                  activeView === 'preview' ? 'bg-amber-500 text-slate-950 font-bold' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Live Preview &amp; PDF</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleExportPDF}
              className="flex items-center gap-1 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-400 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
              title="Download Vector PDF"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">PDF</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Main Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-slate-50 space-y-6">
          {activeView === 'workspace' ? (
            <>
              {/* Client & Project Overview Card */}
              <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Client Name *</label>
                    <input
                      type="text"
                      value={clientName}
                      onChange={(e) => setClientName(e.target.value)}
                      placeholder="e.g. Ananya &amp; Vikram Iyer"
                      className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg font-medium"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Mobile Contact</label>
                    <input
                      type="text"
                      value={clientPhone}
                      onChange={(e) => setClientPhone(e.target.value)}
                      placeholder="+91 98450 12345"
                      className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Experience Centre</label>
                    <select
                      value={storeId}
                      onChange={(e) => setStoreId(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg font-medium"
                    >
                      {stores.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.city})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Lead Designer</label>
                    <input
                      type="text"
                      value={designerName}
                      onChange={(e) => setDesignerName(e.target.value)}
                      placeholder="e.g. Ar. Rohit Verma"
                      className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Project Scope</label>
                    <input
                      type="text"
                      value={projectScope}
                      onChange={(e) => setProjectScope(e.target.value)}
                      placeholder="e.g. Master Modular Kitchen, 2 Sliding Wardrobes, TV Console &amp; Foyer"
                      className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg font-medium"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Site Property Address</label>
                    <input
                      type="text"
                      value={propertyAddress}
                      onChange={(e) => setPropertyAddress(e.target.value)}
                      placeholder="e.g. Tower 3, Flat 1402, Prestige Golfshire, Bengaluru"
                      className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>
              </div>

              {/* Items Workspace & Controls Bar */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                      <span>Line Items &amp; Specifications</span>
                      <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 text-xs font-mono">
                        {items.length} items
                      </span>
                    </h3>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {/* Item Master Button */}
                    <button
                      type="button"
                      onClick={() => setIsItemMasterOpen(true)}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 rounded-lg text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
                    >
                      <Database className="w-3.5 h-3.5 text-amber-600" />
                      <span>Item Master</span>
                    </button>

                    {/* Modular Calculator Button */}
                    <button
                      type="button"
                      onClick={() => setIsModularCalcOpen(true)}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 rounded-lg text-xs font-bold transition-colors cursor-pointer"
                    >
                      <Calculator className="w-3.5 h-3.5 text-amber-700" />
                      <span>Modular Calculator</span>
                    </button>

                    {/* Add Custom Item Button */}
                    <button
                      type="button"
                      onClick={() => handleAddCustomItem()}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-bold transition-colors shadow-2xs cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5 text-amber-400" />
                      <span>Add Custom Line</span>
                    </button>
                  </div>
                </div>

                {/* Grouped Items by Area */}
                {uniqueAreas.map((area) => {
                  const areaItems = items.filter((it) => (it.area || 'General') === area);
                  const isCollapsed = collapsedAreas[area];
                  const areaGrossPaise = areaItems.reduce((acc, it) => acc + (it.grossPricePaise || 0), 0);
                  const areaDiscountPaise = areaItems.reduce((acc, it) => acc + (it.discountPaise || 0), 0);
                  const areaTaxablePaise = areaGrossPaise - areaDiscountPaise;

                  return (
                    <div
                      key={area}
                      className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden transition-all"
                    >
                      {/* Area Section Header */}
                      <div
                        onClick={() => handleToggleArea(area)}
                        className="px-4 py-2.5 bg-slate-100/80 hover:bg-slate-100 flex items-center justify-between border-b border-slate-200 cursor-pointer select-none"
                      >
                        <div className="flex items-center gap-2">
                          {isCollapsed ? (
                            <ChevronRight className="w-4 h-4 text-slate-500" />
                          ) : (
                            <ChevronDown className="w-4 h-4 text-slate-500" />
                          )}
                          <span className="font-bold text-xs text-slate-900 uppercase tracking-wide">
                            {area}
                          </span>
                          <span className="text-[11px] text-slate-500">
                            ({areaItems.length} {areaItems.length === 1 ? 'item' : 'items'})
                          </span>
                        </div>

                        <div className="flex items-center gap-4 text-xs font-mono">
                          <span className="text-slate-500 hidden sm:inline">
                            Gross: {formatINR(areaGrossPaise)}
                          </span>
                          <span className="font-bold text-slate-900">
                            Taxable: {formatINR(areaTaxablePaise)}
                          </span>
                        </div>
                      </div>

                      {/* Area Table */}
                      {!isCollapsed && (
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs border-collapse">
                            <thead className="bg-slate-50 text-slate-500 border-b border-slate-200 text-[11px] uppercase font-semibold">
                              <tr>
                                <th className="py-2.5 px-3 w-10 text-center">#</th>
                                <th className="py-2.5 px-3 min-w-[220px]">Item &amp; Specifications</th>
                                <th className="py-2.5 px-2 w-28">Category</th>
                                <th className="py-2.5 px-2 w-16 text-center">UOM</th>
                                <th className="py-2.5 px-2 w-16 text-center">Qty</th>
                                <th className="py-2.5 px-2 w-24 text-right">USP (₹)</th>
                                {canViewInternalMargins && (
                                  <th className="py-2.5 px-2 w-24 text-right text-indigo-700 bg-indigo-50/50">
                                    Internal Cost
                                  </th>
                                )}
                                <th className="py-2.5 px-2 w-16 text-center">Disc %</th>
                                <th className="py-2.5 px-3 w-28 text-right">Taxable (₹)</th>
                                <th className="py-2.5 px-2 w-20 text-center">Actions</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {areaItems.map((item) => {
                                const globalIndex = items.findIndex((it) => it.id === item.id);
                                return (
                                  <tr key={item.id} className="hover:bg-slate-50/60 align-top group">
                                    <td className="py-2 px-3 text-center text-slate-400 font-mono text-[11px] pt-3">
                                      {item.sNo || globalIndex + 1}
                                    </td>
                                    <td className="py-2 px-3 space-y-1">
                                      <input
                                        type="text"
                                        value={item.description}
                                        onChange={(e) =>
                                          handleUpdateItem(globalIndex, { description: e.target.value })
                                        }
                                        placeholder="Item description..."
                                        className="w-full px-2 py-1 text-xs font-semibold text-slate-900 bg-slate-50/50 border border-slate-200 rounded-md focus:bg-white focus:border-amber-500"
                                      />
                                      <textarea
                                        rows={2}
                                        value={item.specifications || ''}
                                        onChange={(e) =>
                                          handleUpdateItem(globalIndex, { specifications: e.target.value })
                                        }
                                        placeholder="Material specifications, core board, hardware brands..."
                                        className="w-full px-2 py-1 text-[11px] text-slate-600 bg-slate-50/50 border border-slate-200 rounded-md focus:bg-white focus:border-amber-500"
                                      />
                                    </td>
                                    <td className="py-2 px-2">
                                      <select
                                        value={item.category}
                                        onChange={(e) =>
                                          handleUpdateItem(globalIndex, { category: e.target.value })
                                        }
                                        className="w-full px-2 py-1 text-xs bg-slate-50 border border-slate-200 rounded-md"
                                      >
                                        {CATEGORY_OPTIONS.map((c) => (
                                          <option key={c} value={c}>
                                            {c}
                                          </option>
                                        ))}
                                      </select>
                                    </td>
                                    <td className="py-2 px-2">
                                      <select
                                        value={item.uom}
                                        onChange={(e) =>
                                          handleUpdateItem(globalIndex, { uom: e.target.value })
                                        }
                                        className="w-full px-1 py-1 text-xs bg-slate-50 border border-slate-200 rounded-md text-center font-mono"
                                      >
                                        {UOM_OPTIONS.map((u) => (
                                          <option key={u} value={u}>
                                            {u}
                                          </option>
                                        ))}
                                      </select>
                                    </td>
                                    <td className="py-2 px-2">
                                      <input
                                        type="number"
                                        min="0.1"
                                        step="0.1"
                                        value={item.quantity}
                                        onChange={(e) =>
                                          handleUpdateItem(globalIndex, {
                                            quantity: parseFloat(e.target.value) || 0,
                                          })
                                        }
                                        className="w-full px-1 py-1 text-xs text-center font-mono bg-slate-50 border border-slate-200 rounded-md font-bold text-slate-900"
                                      />
                                    </td>
                                    <td className="py-2 px-2">
                                      <input
                                        type="number"
                                        min="0"
                                        value={paiseToRupees(item.sellingPricePaise || 0)}
                                        onChange={(e) =>
                                          handleUpdateItem(globalIndex, {
                                            sellingPricePaise: rupeesToPaise(e.target.value),
                                          })
                                        }
                                        className="w-full px-1.5 py-1 text-xs text-right font-mono bg-slate-50 border border-slate-200 rounded-md font-bold text-slate-900"
                                      />
                                    </td>

                                    {/* Internal Cost (Restricted) */}
                                    {canViewInternalMargins && (
                                      <td className="py-2 px-2 bg-indigo-50/30">
                                        <input
                                          type="number"
                                          min="0"
                                          value={paiseToRupees(item.internalCostPaise || 0)}
                                          onChange={(e) =>
                                            handleUpdateItem(globalIndex, {
                                              internalCostPaise: rupeesToPaise(e.target.value),
                                            })
                                          }
                                          className="w-full px-1.5 py-1 text-xs text-right font-mono bg-indigo-50/70 border border-indigo-200 rounded-md font-semibold text-indigo-900"
                                          title="Internal procurement/fabrication cost. Never exposed to customer."
                                        />
                                      </td>
                                    )}

                                    <td className="py-2 px-2">
                                      <input
                                        type="number"
                                        min="0"
                                        max="25"
                                        value={item.discountPercentage || 0}
                                        onChange={(e) =>
                                          handleUpdateItem(globalIndex, {
                                            discountPercentage: parseFloat(e.target.value) || 0,
                                          })
                                        }
                                        className="w-full px-1 py-1 text-xs text-center font-mono bg-slate-50 border border-slate-200 rounded-md text-emerald-700 font-bold"
                                      />
                                    </td>
                                    <td className="py-2 px-3 text-right font-mono font-bold text-slate-900 pt-3">
                                      {formatINR(item.taxablePaise || 0)}
                                    </td>
                                    <td className="py-2 px-2 pt-2.5">
                                      <div className="flex items-center justify-center gap-1">
                                        <button
                                          type="button"
                                          onClick={() => handleDuplicateItem(globalIndex)}
                                          className="p-1 text-slate-400 hover:text-slate-700 rounded transition-colors cursor-pointer"
                                          title="Duplicate item"
                                        >
                                          <Copy className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => handleDeleteItem(globalIndex)}
                                          className="p-1 text-slate-400 hover:text-rose-600 rounded transition-colors cursor-pointer"
                                          title="Delete item"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      </div>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Commercial Discounts & Profitability Drawer */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Overall Commercial Discount & Governance */}
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Percent className="w-4 h-4 text-amber-600" />
                      <span className="font-bold text-xs text-slate-900 uppercase tracking-wide">
                        Commercial Overall Discount
                      </span>
                    </div>
                    <span className="font-mono font-bold text-sm text-amber-800 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200">
                      {overallDiscountPercentage}%
                    </span>
                  </div>

                  <input
                    type="range"
                    min="0"
                    max="25"
                    step="1"
                    value={overallDiscountPercentage}
                    onChange={(e) => setOverallDiscountPercentage(Number(e.target.value))}
                    className="w-full accent-amber-600 cursor-pointer"
                  />

                  <div className="flex justify-between text-[10px] text-slate-500 font-mono">
                    <span>0% (List)</span>
                    <span>5% (Rep limit)</span>
                    <span>12% (Store Mgr)</span>
                    <span>18% (GM)</span>
                    <span>25% (Super Admin)</span>
                  </div>

                  {overallDiscountPercentage > 5 && (
                    <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-lg text-[11px] text-amber-900 flex items-start gap-2">
                      <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                      <div>
                        <strong>Approval Gate Triggered:</strong> Discount of {overallDiscountPercentage}% requires{' '}
                        {overallDiscountPercentage <= 12
                          ? 'Store Manager'
                          : overallDiscountPercentage <= 18
                          ? 'General Manager'
                          : 'Super Admin'}{' '}
                        authorization prior to client issuance.
                      </div>
                    </div>
                  )}
                </div>

                {/* Role-Restricted Internal Profitability View */}
                {canViewInternalMargins && (
                  <div className="bg-slate-900 text-white p-4 rounded-xl border border-slate-800 shadow-xs space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-indigo-400 font-bold uppercase tracking-wider flex items-center gap-1.5">
                        <DollarSign className="w-3.5 h-3.5" />
                        <span>Internal Profitability Analysis</span>
                      </span>
                      <span className="text-[10px] bg-indigo-950 text-indigo-300 border border-indigo-800 px-2 py-0.5 rounded-md">
                        Restricted / Confidential
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 pt-1 font-mono text-xs">
                      <div className="p-2 bg-slate-800/80 rounded-lg border border-slate-700">
                        <span className="text-[10px] text-slate-400 block">Total Internal Cost</span>
                        <span className="font-bold text-slate-200 text-sm">
                          {formatINR(totals.totalInternalCostPaise)}
                        </span>
                      </div>
                      <div className="p-2 bg-slate-800/80 rounded-lg border border-slate-700">
                        <span className="text-[10px] text-slate-400 block">Gross Profit</span>
                        <span className="font-bold text-emerald-400 text-sm">
                          {formatINR(totals.grossProfitPaise)}
                        </span>
                      </div>
                      <div className="p-2 bg-slate-800/80 rounded-lg border border-slate-700">
                        <span className="text-[10px] text-slate-400 block">Gross Margin</span>
                        <span className="font-bold text-amber-400 text-sm">
                          {totals.grossMarginPct.toFixed(1)}%
                        </span>
                      </div>
                    </div>

                    <p className="text-[10px] text-slate-400 pt-1">
                      Target margin for turnkey modular projects is &ge; 35%. Internal costs are never included in
                      generated PDFs or client share links.
                    </p>
                  </div>
                )}
              </div>

              {/* Service Charges & Additional Logistics Drawer */}
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-slate-600" />
                    <span className="font-bold text-xs text-slate-900 uppercase tracking-wide">
                      Service Charges &amp; Additional Scope
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const newCharge: ServiceChargeItem = {
                        id: `sc_${Date.now()}`,
                        title: 'Custom Logistics & Site Handover',
                        chargeType: 'fixed',
                        amountPaise: 1500000,
                        isTaxable: true,
                      };
                      setServiceCharges([...serviceCharges, newCharge]);
                    }}
                    className="flex items-center gap-1 text-xs font-semibold text-amber-700 hover:text-amber-800 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Service Charge</span>
                  </button>
                </div>

                <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
                  {serviceCharges.map((sc, scIdx) => (
                    <div key={sc.id} className="p-2.5 bg-slate-50/60 flex flex-wrap items-center justify-between gap-3 text-xs">
                      <div className="flex-1 min-w-[200px]">
                        <input
                          type="text"
                          value={sc.title}
                          onChange={(e) => {
                            const updated = [...serviceCharges];
                            updated[scIdx].title = e.target.value;
                            setServiceCharges(updated);
                          }}
                          className="w-full px-2 py-1 bg-white border border-slate-200 rounded-md font-medium text-slate-900 text-xs"
                        />
                      </div>

                      <div className="flex items-center gap-2">
                        <select
                          value={sc.chargeType}
                          onChange={(e) => {
                            const updated = [...serviceCharges];
                            updated[scIdx].chargeType = e.target.value as 'fixed' | 'percentage';
                            setServiceCharges(updated);
                          }}
                          className="px-2 py-1 bg-white border border-slate-200 rounded-md text-xs font-mono"
                        >
                          <option value="fixed">Fixed (₹)</option>
                          <option value="percentage">% of Subtotal</option>
                        </select>

                        {sc.chargeType === 'fixed' ? (
                          <input
                            type="number"
                            value={paiseToRupees(sc.amountPaise || 0)}
                            onChange={(e) => {
                              const updated = [...serviceCharges];
                              updated[scIdx].amountPaise = rupeesToPaise(e.target.value);
                              setServiceCharges(updated);
                            }}
                            className="w-24 px-2 py-1 bg-white border border-slate-200 rounded-md font-mono text-right text-xs"
                          />
                        ) : (
                          <input
                            type="number"
                            value={sc.percentage || 0}
                            onChange={(e) => {
                              const updated = [...serviceCharges];
                              updated[scIdx].percentage = parseFloat(e.target.value) || 0;
                              setServiceCharges(updated);
                            }}
                            className="w-16 px-2 py-1 bg-white border border-slate-200 rounded-md font-mono text-center text-xs"
                          />
                        )}

                        <label className="flex items-center gap-1 text-[11px] text-slate-600 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={sc.isTaxable}
                            onChange={(e) => {
                              const updated = [...serviceCharges];
                              updated[scIdx].isTaxable = e.target.checked;
                              setServiceCharges(updated);
                            }}
                            className="rounded-sm text-amber-600"
                          />
                          <span>18% GST</span>
                        </label>

                        <button
                          type="button"
                          onClick={() => {
                            setServiceCharges(serviceCharges.filter((_, i) => i !== scIdx));
                          }}
                          className="p-1 text-slate-400 hover:text-rose-600 rounded transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Payment Plan Milestones (100% Validation) */}
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CreditCard className="w-4 h-4 text-emerald-600" />
                    <span className="font-bold text-xs text-slate-900 uppercase tracking-wide">
                      Structured Payment Plan Milestones
                    </span>
                  </div>
                  <span
                    className={`font-mono font-bold text-xs px-2.5 py-0.5 rounded-md ${
                      isMilestoneValid
                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-300'
                        : 'bg-rose-50 text-rose-800 border border-rose-300'
                    }`}
                  >
                    Total: {milestoneTotalPct}% {isMilestoneValid ? '✓ Valid' : '⚠️ Must equal 100%'}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {paymentMilestones.map((m, mIdx) => {
                    const milestonePaise = Math.round((totals.finalTotalPaise * (m.percentage || 0)) / 100);
                    return (
                      <div
                        key={m.id}
                        className="p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-2 text-xs"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-900">{m.title}</span>
                          <div className="flex items-center gap-1 font-mono">
                            <input
                              type="number"
                              min="0"
                              max="100"
                              value={m.percentage}
                              onChange={(e) => {
                                const updated = [...paymentMilestones];
                                updated[mIdx].percentage = parseFloat(e.target.value) || 0;
                                setPaymentMilestones(updated);
                              }}
                              className="w-14 px-1.5 py-0.5 bg-white border border-slate-300 rounded-sm text-center font-bold text-slate-900"
                            />
                            <span className="text-slate-500">%</span>
                          </div>
                        </div>
                        <input
                          type="text"
                          value={m.triggerEvent}
                          onChange={(e) => {
                            const updated = [...paymentMilestones];
                            updated[mIdx].triggerEvent = e.target.value;
                            setPaymentMilestones(updated);
                          }}
                          placeholder="Trigger description..."
                          className="w-full px-2 py-1 bg-white border border-slate-200 rounded-md text-[11px] text-slate-600"
                        />
                        <div className="flex justify-between items-center text-[11px] font-mono pt-1 border-t border-slate-200/60">
                          <span className="text-slate-500">Scheduled Amount:</span>
                          <span className="font-bold text-slate-900">{formatINR(milestonePaise)}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Terms, Conditions & Official Bank Details */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 uppercase tracking-wide">
                      Terms &amp; Warranty Conditions
                    </span>
                    <select
                      onChange={(e) => {
                        const preset = TERMS_PRESETS.find((p) => p.name === e.target.value);
                        if (preset) setTermsAndConditions(preset.terms);
                      }}
                      className="px-2 py-1 bg-slate-50 border border-slate-200 rounded-md text-[11px]"
                    >
                      <option value="">Load Preset...</option>
                      {TERMS_PRESETS.map((p) => (
                        <option key={p.name} value={p.name}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <textarea
                    rows={4}
                    value={termsAndConditions}
                    onChange={(e) => setTermsAndConditions(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-[11px] text-slate-700"
                  />
                </div>

                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 uppercase tracking-wide">
                      Official Remittance Bank Details
                    </span>
                    <select
                      value={bankDetails.accountNumber}
                      onChange={(e) => {
                        const bank = DEFAULT_BANK_DETAILS.find((b) => b.accountNumber === e.target.value);
                        if (bank) setBankDetails(bank);
                      }}
                      className="px-2 py-1 bg-slate-50 border border-slate-200 rounded-md text-[11px]"
                    >
                      {DEFAULT_BANK_DETAILS.map((b) => (
                        <option key={b.accountNumber} value={b.accountNumber}>
                          {b.bankName} ({b.accountType})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 font-mono text-[11px] space-y-1 text-slate-700">
                    <div>
                      Beneficiary: <strong>{bankDetails.accountName}</strong>
                    </div>
                    <div>
                      Bank &amp; Branch: {bankDetails.bankName}, {bankDetails.branch}
                    </div>
                    <div>
                      A/C: <strong>{bankDetails.accountNumber}</strong> | IFSC: {bankDetails.ifscCode}
                    </div>
                    <div>UPI ID: {bankDetails.upiId}</div>
                  </div>
                </div>
              </div>
            </>
          ) : (
            /* Live Preview Workspace */
            <div className="space-y-4">
              {/* Template Customizer Toolbar */}
              <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-bold text-slate-900 uppercase tracking-wide flex items-center gap-1.5">
                    <Palette className="w-3.5 h-3.5 text-amber-600" />
                    <span>Proposal Template:</span>
                  </span>
                  <div className="flex gap-1.5">
                    {DEFAULT_TEMPLATES.map((tmpl) => (
                      <button
                        key={tmpl.id}
                        type="button"
                        onClick={() => setTemplateId(tmpl.id)}
                        className={`px-3 py-1 rounded-lg border font-semibold transition-colors cursor-pointer ${
                          templateId === tmpl.id
                            ? 'bg-amber-500 border-amber-600 text-slate-950 shadow-2xs'
                            : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        {tmpl.name}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <label className="flex items-center gap-1.5 text-slate-700 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={showSpecs}
                      onChange={(e) => setShowSpecs(e.target.checked)}
                      className="rounded-sm text-amber-600"
                    />
                    <span>Specifications</span>
                  </label>
                  <label className="flex items-center gap-1.5 text-slate-700 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={showPaymentPlan}
                      onChange={(e) => setShowPaymentPlan(e.target.checked)}
                      className="rounded-sm text-amber-600"
                    />
                    <span>Payment Milestones</span>
                  </label>
                </div>
              </div>

              {/* Luxury Proposal Preview Paper Document */}
              <div className="bg-white rounded-2xl border border-slate-300 shadow-xl max-w-4xl mx-auto p-8 sm:p-12 space-y-8 font-sans text-slate-800">
                {/* Header Letterhead */}
                <div className="flex flex-col sm:flex-row justify-between items-start gap-4 border-b-2 border-slate-900 pb-6">
                  <div>
                    <h1 className="text-2xl font-serif font-black tracking-widest text-slate-900">
                      ELARA LIVING
                    </h1>
                    <p className="text-[11px] font-semibold text-amber-700 uppercase tracking-widest mt-0.5">
                      Bespoke Architectural Millwork &amp; Luxury Interiors
                    </p>
                    <div className="text-xs text-slate-500 mt-2 space-y-0.5">
                      <p>100 Feet Road, Indiranagar, Bengaluru 560038</p>
                      <p>GSTIN: 29AABCE1234F1Z5 • contact@elaraliving.in</p>
                    </div>
                  </div>

                  <div className="text-left sm:text-right font-mono text-xs">
                    <div className="inline-block px-3 py-1 bg-amber-50 border border-amber-300 rounded-md font-bold text-amber-900 text-sm">
                      {quoteNumber}
                    </div>
                    <div className="text-slate-500 mt-2">Rev v{quotation.version || 1}.0</div>
                    <div className="text-slate-500">Date: {formatDate(quotation.createdAt)}</div>
                    <div className="text-slate-500">Valid Until: {formatDate(quotation.validUntil)}</div>
                  </div>
                </div>

                {/* Bill To & Project Info */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs">
                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                      Client Details:
                    </span>
                    <h3 className="font-bold text-slate-900 text-sm">{clientName || 'Valued Client'}</h3>
                    {clientPhone && <p className="text-slate-600 mt-0.5 font-mono">{clientPhone}</p>}
                    {clientEmail && <p className="text-slate-600 font-mono">{clientEmail}</p>}
                    {propertyAddress && <p className="text-slate-700 mt-2 text-[11px]">{propertyAddress}</p>}
                  </div>

                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                      Project Information:
                    </span>
                    <p className="font-bold text-slate-900 text-sm">{projectScope}</p>
                    <p className="text-slate-600 mt-1">Lead Designer: {designerName || 'Elara Design Studio'}</p>
                    <p className="text-slate-600">Sales Consultant: {salesOwnerName}</p>
                  </div>
                </div>

                {/* Items Grouped by Area */}
                <div className="space-y-6">
                  {uniqueAreas.map((area) => {
                    const areaItems = items.filter((it) => (it.area || 'General') === area);
                    return (
                      <div key={area} className="space-y-2">
                        <div className="flex items-center justify-between border-b border-slate-200 pb-1">
                          <h4 className="font-serif font-bold text-sm text-slate-900 uppercase tracking-wide">
                            {area}
                          </h4>
                          <span className="text-[11px] font-mono text-slate-500">
                            {areaItems.length} items
                          </span>
                        </div>

                        <table className="w-full text-left text-xs border-collapse">
                          <thead>
                            <tr className="bg-slate-100/70 text-slate-600 text-[10px] font-bold uppercase tracking-wider">
                              <th className="py-2 px-2 w-8">#</th>
                              <th className="py-2 px-3">Description &amp; Specifications</th>
                              <th className="py-2 px-2 w-16 text-center">Qty</th>
                              <th className="py-2 px-3 w-24 text-right">USP (₹)</th>
                              <th className="py-2 px-3 w-28 text-right">Amount (₹)</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {areaItems.map((item, idx) => (
                              <tr key={item.id} className="align-top">
                                <td className="py-2 px-2 text-slate-400 font-mono text-[11px]">{idx + 1}</td>
                                <td className="py-2 px-3">
                                  <div className="font-semibold text-slate-900">{item.description}</div>
                                  {showSpecs && item.specifications && (
                                    <div className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                                      {item.specifications}
                                    </div>
                                  )}
                                </td>
                                <td className="py-2 px-2 text-center font-mono">
                                  {item.quantity} {item.uom}
                                </td>
                                <td className="py-2 px-3 text-right font-mono text-slate-600">
                                  {formatINR(item.sellingPricePaise || 0)}
                                </td>
                                <td className="py-2 px-3 text-right font-mono font-bold text-slate-900">
                                  {formatINR(item.taxablePaise || 0)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    );
                  })}
                </div>

                {/* Financial Summary */}
                <div className="flex justify-end pt-4 border-t-2 border-slate-900">
                  <div className="w-80 space-y-1.5 font-mono text-xs">
                    <div className="flex justify-between text-slate-600">
                      <span>Gross Line Subtotal:</span>
                      <span>{formatINR(totals.grossItemsPaise)}</span>
                    </div>
                    {totals.totalDiscountPaise > 0 && (
                      <div className="flex justify-between text-emerald-700 font-bold">
                        <span>Commercial Discount:</span>
                        <span>-{formatINR(totals.totalDiscountPaise)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-slate-600">
                      <span>Taxable Value:</span>
                      <span>{formatINR(totals.totalTaxableSubtotalPaise)}</span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>GST @ 18%:</span>
                      <span>+{formatINR(totals.gstPaise)}</span>
                    </div>
                    <div className="flex justify-between text-slate-950 font-bold text-base pt-2 border-t-2 border-slate-900">
                      <span>Total Proposal Value:</span>
                      <span>{formatINR(totals.finalTotalPaise)}</span>
                    </div>
                  </div>
                </div>

                {/* Payment Plan Milestones */}
                {showPaymentPlan && (
                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2 text-xs">
                    <h5 className="font-bold text-slate-900 uppercase tracking-wider text-[11px]">
                      Structured Payment Schedule
                    </h5>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                      {paymentMilestones.map((m) => (
                        <div key={m.id} className="p-2.5 bg-white rounded-lg border border-slate-200">
                          <div className="font-bold text-slate-900">{m.title}</div>
                          <div className="text-[10px] text-slate-500">{m.percentage}% of Contract Value</div>
                          <div className="text-xs font-mono font-bold text-amber-800 mt-1">
                            {formatINR(Math.round((totals.finalTotalPaise * (m.percentage || 0)) / 100))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Remittance Bank Info */}
                <div className="p-4 bg-slate-900 text-white rounded-xl text-xs space-y-1 font-mono">
                  <span className="font-bold text-amber-400 uppercase tracking-wider text-[11px] block">
                    Elara Living Banking Remittance
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-slate-300">
                    <div>
                      Account: <strong className="text-white">{bankDetails.accountName}</strong>
                    </div>
                    <div>
                      Bank: {bankDetails.bankName}, {bankDetails.branch}
                    </div>
                    <div>
                      A/C No: <strong className="text-white">{bankDetails.accountNumber}</strong>
                    </div>
                    <div>
                      IFSC: <strong className="text-white">{bankDetails.ifscCode}</strong>
                    </div>
                  </div>
                </div>

                {/* Terms and Signatures */}
                <div className="text-[10px] text-slate-500 space-y-1 border-t border-slate-200 pt-3">
                  <p className="font-bold text-slate-700 uppercase tracking-wider text-[11px]">
                    Contract Terms &amp; Conditions
                  </p>
                  <p className="leading-relaxed">{termsAndConditions}</p>
                </div>

                <div className="grid grid-cols-2 gap-8 pt-8">
                  <div className="border-t border-slate-400 pt-2 text-center text-xs">
                    <p className="font-bold text-slate-900">Authorized Elara Living Representative</p>
                    <p className="text-[10px] text-slate-500">{salesOwnerName}</p>
                  </div>
                  <div className="border-t border-slate-400 pt-2 text-center text-xs">
                    <p className="font-bold text-slate-900">Client Signature of Acceptance</p>
                    <p className="text-[10px] text-slate-500">{clientName}</p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Sticky Action Bar */}
        <div className="px-5 py-3.5 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
          {/* Quick Stats on bottom */}
          <div className="flex items-center gap-4 text-xs font-mono">
            <span className="text-slate-500">
              Taxable: <strong className="text-slate-900">{formatINR(totals.totalTaxableSubtotalPaise)}</strong>
            </span>
            <span className="text-slate-500">
              GST (18%): <strong className="text-slate-900">{formatINR(totals.gstPaise)}</strong>
            </span>
            <span className="text-slate-950 text-sm font-bold bg-amber-50 border border-amber-200 px-3 py-1 rounded-lg">
              Total Contract: {formatINR(totals.finalTotalPaise)}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              Cancel
            </button>

            {overallDiscountPercentage > 5 && quotation.status !== 'approved' ? (
              <button
                type="button"
                onClick={() => handlePerformSave('request_approval')}
                className="flex items-center gap-1.5 px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-lg transition-colors shadow-xs cursor-pointer"
              >
                <ShieldAlert className="w-4 h-4" />
                <span>Request Discount Approval</span>
              </button>
            ) : null}

            {isSuperAdminOrGM && quotation.status === 'pending_approval' ? (
              <button
                type="button"
                onClick={() => handlePerformSave('approve')}
                className="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-lg transition-colors shadow-xs cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Authorize &amp; Approve</span>
              </button>
            ) : null}

            <button
              type="button"
              onClick={() => handlePerformSave('save')}
              className="flex items-center gap-1.5 px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-lg transition-colors shadow-xs cursor-pointer"
            >
              <Check className="w-4 h-4 text-amber-400" />
              <span>Save Quotation Draft</span>
            </button>
          </div>
        </div>
      </div>

      {/* Item Master Modal Picker */}
      <ItemMasterModal
        isOpen={isItemMasterOpen}
        onClose={() => setIsItemMasterOpen(false)}
        onSelectItem={(item) => {
          handleAddItemFromMaster(item);
        }}
      />

      {/* Modular Calculator Modal */}
      <ModularCalculatorModal
        isOpen={isModularCalcOpen}
        onClose={() => setIsModularCalcOpen(false)}
        onInsertItem={(calcItem: Partial<QuotationItem>) => {
          const sellingPrice = calcItem.sellingPricePaise || calcItem.uspPaise || 150000;
          const gross = (calcItem.quantity || 1) * sellingPrice;
          const gstRate = calcItem.gstRate || 18;
          const gst = Math.round((gross * gstRate) / 100);
          const newItem: QuotationItem = {
            id: `item_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
            sNo: items.length + 1,
            area: calcItem.area || 'Kitchen',
            category: calcItem.category || 'Modular Kitchen',
            description: calcItem.description || 'Modular Unit',
            specifications: calcItem.specifications || '',
            notes: calcItem.notes,
            quantity: calcItem.quantity || 1,
            uom: calcItem.uom || 'Sq. Ft.',
            sellingPricePaise: sellingPrice,
            internalCostPaise: calcItem.internalCostPaise || Math.round(sellingPrice * 0.65),
            grossPricePaise: gross,
            discountPercentage: calcItem.discountPercentage || 0,
            discountPaise: calcItem.discountPaise || 0,
            taxablePaise: calcItem.taxablePaise || gross,
            gstRate,
            gstPaise: calcItem.gstPaise || gst,
            finalPricePaise: calcItem.finalPricePaise || gross + gst,
            sortOrder: items.length,
          };
          setItems([...items, newItem]);
        }}
      />
    </div>
  );
}
