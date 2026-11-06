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
} from 'lucide-react';
import { Quotation, Store, BOQItem, Booking, Lead } from '../../types/erp';
import { formatINR, formatCompactINR, formatDate, rupeesToPaise } from '../../utils/formatters';
import { StatusBadge, Modal } from '../common/UIComponents';
import { saveQuotation, convertQuotationToBooking, deleteRecord } from '../../services/erpDataService';
import { auth } from '../../firebase/config';

interface QuotationsViewProps {
  quotations: Quotation[];
  stores: Store[];
  leads: Lead[];
  selectedStoreId: string;
  onNavigateToBooking?: () => void;
}

export function QuotationsView({
  quotations,
  stores,
  leads,
  selectedStoreId,
  onNavigateToBooking,
}: QuotationsViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [isBuilderOpen, setIsBuilderOpen] = useState(false);
  const [previewQuote, setPreviewQuote] = useState<Quotation | null>(null);

  // Convert to Booking Modal state
  const [convertingQuote, setConvertingQuote] = useState<Quotation | null>(null);
  const [advanceRupees, setAdvanceRupees] = useState('');
  const [handoverDate, setHandoverDate] = useState('');
  const [isConverting, setIsConverting] = useState(false);

  // BOQ Form state
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [propertyAddress, setPropertyAddress] = useState('');
  const [storeId, setStoreId] = useState(selectedStoreId !== 'all' ? selectedStoreId : stores[0]?.id || '');
  const [leadId, setLeadId] = useState('');
  const [discountPercentage, setDiscountPercentage] = useState(5);
  const [discountApprover, setDiscountApprover] = useState('');
  const [validDays, setValidDays] = useState(30);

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
      ratePaise: 240000, // ₹2,400 / R.Ft in paise
      lineTotalPaise: 3360000, // ₹33,600
      gstRate: 18,
    },
    {
      id: 'item_2',
      category: 'Hardware & Fittings',
      description: 'Blum Tandembox Antaro Soft-Close Drawer Systems (3 sets)',
      materialSpec: '30kg load capacity, Silk White finish, lifetime Blum motion guarantee',
      dimensions: 'Standard 600mm / 900mm width',
      unit: 'Sets',
      quantity: 3,
      ratePaise: 950000, // ₹9,500 / set
      lineTotalPaise: 2850000, // ₹28,500
      gstRate: 18,
    },
    {
      id: 'item_3',
      category: 'Wardrobes',
      description: 'Master Bedroom Floor-to-Ceiling Sliding Wardrobe with Bronze Tinted Glass',
      materialSpec: 'BWR Plywood carcase, Merino anti-fingerprint laminate internals, Hafele Slido mechanism',
      dimensions: '9 Ft Width x 9.5 Ft Height',
      unit: 'Sq.Ft',
      quantity: 85,
      ratePaise: 185000, // ₹1,850 / Sq.Ft
      lineTotalPaise: 15725000, // ₹1,57,250
      gstRate: 18,
    },
  ]);

  const [serverCalculation, setServerCalculation] = useState<{
    subtotalPaise: number;
    discountPaise: number;
    discountedSubtotalPaise: number;
    gstPaise: number;
    totalPaise: number;
    discountAudit: any;
  } | null>(null);

  const [isValidating, setIsValidating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Recalculate line totals
  const updateItem = (index: number, field: keyof BOQItem, val: any) => {
    const updated = [...items];
    const item = { ...updated[index], [field]: val };
    if (field === 'quantity' || field === 'ratePaise') {
      item.lineTotalPaise = Math.round((item.quantity || 0) * (item.ratePaise || 0));
    }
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
      ratePaise: 150000, // ₹1,500
      lineTotalPaise: 150000,
      gstRate: 18,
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
      const res = await fetch('/api/validate-calculation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items,
          discountPercentage,
          defaultGstRate: 18,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setServerCalculation(data);
      } else {
        alert(data.error || 'Server validation failed');
      }
    } catch (err: any) {
      alert(`Calculation API Error: ${err.message}`);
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
    } else {
      setClientName('');
      setClientPhone('');
      setClientEmail('');
      setPropertyAddress('');
      setStoreId(selectedStoreId !== 'all' ? selectedStoreId : stores[0]?.id || '');
      setLeadId('');
    }
    setDiscountPercentage(5);
    setDiscountApprover('');
    setIsBuilderOpen(true);
    setTimeout(validateWithServer, 100);
  };

  const handleSaveQuotation = async () => {
    if (!clientName.trim() || !storeId) {
      alert('Client Name and Experience Centre are required.');
      return;
    }
    if (discountPercentage > 8 && !discountApprover.trim()) {
      alert('Discounts exceeding 8% require Store Manager / Director Authorization Name.');
      return;
    }

    setIsSaving(true);
    try {
      // Run validation once more to ensure accurate paise
      const res = await fetch('/api/validate-calculation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items, discountPercentage, defaultGstRate: 18 }),
      });
      const calcData = await res.json();

      const now = new Date();
      const validUntil = new Date(now.getTime() + validDays * 24 * 60 * 60 * 1000).toISOString();
      const userEmail = auth.currentUser?.email || 'admin@elaraliving.in';
      const quoteNumber = `EL-QT-${now.getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

      const quotation: Quotation = {
        id: `quote_${Date.now()}`,
        quoteNumber,
        leadId: leadId || undefined,
        clientName: clientName.trim(),
        clientPhone: clientPhone.trim() || undefined,
        clientEmail: clientEmail.trim() || undefined,
        propertyAddress: propertyAddress.trim() || undefined,
        storeId,
        version: 1,
        subtotalPaise: calcData.subtotalPaise,
        discountPaise: calcData.discountPaise,
        discountPercentage,
        discountApproved: discountPercentage <= 8 || Boolean(discountApprover),
        discountApprover: discountApprover.trim() || undefined,
        gstPaise: calcData.gstPaise,
        totalPaise: calcData.totalPaise,
        status: 'shared',
        itemsJson: JSON.stringify(items),
        validUntil,
        notes: `Prepared with standard 18% GST. Valid for ${validDays} days from generation date.`,
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
        createdBy: userEmail,
      };

      await saveQuotation(quotation, true);
      setIsBuilderOpen(false);
      setPreviewQuote(quotation);
    } catch (err: any) {
      alert(`Error saving quotation: ${err.message}`);
    } finally {
      setIsSaving(false);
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

  const filtered = quotations.filter((q) => {
    if (selectedStoreId !== 'all' && q.storeId !== selectedStoreId) return false;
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
      {/* Top Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
          <div className="relative min-w-[220px]">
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
            <option value="all">All Quotations</option>
            <option value="draft">Draft</option>
            <option value="shared">Shared with Client</option>
            <option value="accepted">Client Accepted</option>
            <option value="converted">Converted to Booking</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>

        <button
          onClick={() => openBuilder()}
          className="w-full sm:w-auto flex items-center justify-center gap-1.5 px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-lg transition-colors shadow-xs"
        >
          <Plus className="w-4 h-4" />
          <span>New Quotation & BOQ</span>
        </button>
      </div>

      {/* Quotations List */}
      <div className="bg-white rounded-xl border border-slate-200/90 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700 border-collapse">
            <thead className="bg-slate-50/90 text-slate-500 border-b border-slate-200 text-[11px] uppercase tracking-wider font-semibold">
              <tr>
                <th className="py-3 px-4">Quote #</th>
                <th className="py-3 px-4">Client</th>
                <th className="py-3 px-4">Subtotal (INR)</th>
                <th className="py-3 px-4">GST (18%)</th>
                <th className="py-3 px-4">Total Value</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Valid Until</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    No quotations generated yet. Click &quot;New Quotation &amp; BOQ&quot; to build an architectural estimate.
                  </td>
                </tr>
              ) : (
                filtered.map((quote) => (
                  <tr key={quote.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 font-mono font-bold text-slate-900">
                      {quote.quoteNumber}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900">{quote.clientName}</div>
                      {quote.clientPhone && <div className="text-[11px] text-slate-400">{quote.clientPhone}</div>}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-700">
                      {formatINR(quote.subtotalPaise)}
                      {quote.discountPercentage > 0 && (
                        <span className="block text-[10px] text-emerald-600 font-sans">
                          -{quote.discountPercentage}% disc
                        </span>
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
                    <td className="py-3 px-4 text-slate-500 font-mono text-[11px]">
                      {formatDate(quote.validUntil)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {/* Preview / Print */}
                        <button
                          onClick={() => setPreviewQuote(quote)}
                          title="Print / View PDF Proposal"
                          aria-label={`Print or view PDF proposal for ${quote.quoteNumber}`}
                          className="p-1.5 text-slate-600 hover:bg-slate-100 rounded-md transition-colors"
                        >
                          <Printer className="w-3.5 h-3.5" />
                        </button>

                        {/* Convert to Booking */}
                        {quote.status !== 'converted' && (
                          <button
                            onClick={() => {
                              setConvertingQuote(quote);
                              setAdvanceRupees(String(Math.round(quote.totalPaise * 0.1 / 100))); // 10% default
                              setHandoverDate(new Date(Date.now() + 45 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]);
                            }}
                            title="Convert to Confirmed Order"
                            aria-label={`Convert quotation ${quote.quoteNumber} to confirmed order`}
                            className="flex items-center gap-1 px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white font-medium rounded-md text-[11px] transition-colors"
                          >
                            <span>Convert</span>
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* BOQ Builder Modal */}
      <Modal
        isOpen={isBuilderOpen}
        onClose={() => setIsBuilderOpen(false)}
        title="Elara Living BOQ & Quotation Builder"
        subtitle="Itemized modular kitchen, wardrobe and interior line items with real-time tax & discount calculation."
        maxWidth="max-w-4xl"
      >
        <div className="space-y-6">
          {/* Client Details Section */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 bg-slate-50 rounded-xl border border-slate-200/80">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Client Full Name *</label>
              <input
                type="text"
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="e.g. Rahul Sharma"
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-hidden"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Phone Number</label>
              <input
                type="text"
                value={clientPhone}
                onChange={(e) => setClientPhone(e.target.value)}
                placeholder="+91 98860 11223"
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-hidden"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Experience Centre *</label>
              <select
                value={storeId}
                onChange={(e) => setStoreId(e.target.value)}
                aria-label="Experience centre selection for quote"
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-hidden"
              >
                {stores.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.city})
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Site Property Address</label>
              <input
                type="text"
                value={propertyAddress}
                onChange={(e) => setPropertyAddress(e.target.value)}
                placeholder="Apartment 1402, Tower B, Sobha HRC Pristine, Jakkur"
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-hidden"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Quote Validity (Days)</label>
              <input
                type="number"
                value={validDays}
                onChange={(e) => setValidDays(Number(e.target.value) || 30)}
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-hidden"
              />
            </div>
          </div>

          {/* Line Items Table */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                Itemized Bill of Quantities (BOQ)
              </h4>
              <button
                type="button"
                onClick={addItem}
                className="flex items-center gap-1 text-xs font-semibold text-amber-700 hover:text-amber-800"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add BOQ Item</span>
              </button>
            </div>

            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100 text-slate-600 text-[11px] font-semibold">
                  <tr>
                    <th className="py-2 px-3">Category & Scope</th>
                    <th className="py-2 px-3">Description & Material Spec</th>
                    <th className="py-2 px-3">Unit</th>
                    <th className="py-2 px-3 w-16">Qty</th>
                    <th className="py-2 px-3">Rate (INR)</th>
                    <th className="py-2 px-3">Line Total</th>
                    <th className="py-2 px-2 text-right"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {items.map((item, idx) => (
                    <tr key={item.id} className="align-top">
                      <td className="py-2 px-3 w-40">
                        <select
                          value={item.category}
                          onChange={(e) => updateItem(idx, 'category', e.target.value)}
                          aria-label={`Category for item ${idx + 1}`}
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
                      <td className="py-2 px-3 w-20">
                        <select
                          value={item.unit}
                          onChange={(e) => updateItem(idx, 'unit', e.target.value)}
                          aria-label={`Unit of measurement for item ${idx + 1}`}
                          className="w-full px-1.5 py-1 text-xs bg-slate-50 border border-slate-200 rounded-md"
                        >
                          <option value="Sq.Ft">Sq.Ft</option>
                          <option value="R.Ft">R.Ft</option>
                          <option value="Units">Units</option>
                          <option value="Sets">Sets</option>
                          <option value="L.S">L.S</option>
                        </select>
                      </td>
                      <td className="py-2 px-3">
                        <input
                          type="number"
                          min="1"
                          value={item.quantity}
                          onChange={(e) => updateItem(idx, 'quantity', Number(e.target.value) || 1)}
                          className="w-16 px-1.5 py-1 text-xs bg-slate-50 border border-slate-200 rounded-md"
                        />
                      </td>
                      <td className="py-2 px-3 w-28">
                        <input
                          type="number"
                          value={(item.ratePaise || 0) / 100}
                          onChange={(e) => updateItem(idx, 'ratePaise', rupeesToPaise(e.target.value))}
                          className="w-24 px-1.5 py-1 text-xs bg-slate-50 border border-slate-200 rounded-md font-mono"
                        />
                      </td>
                      <td className="py-2 px-3 font-mono font-bold text-slate-900 whitespace-nowrap">
                        {formatINR(item.lineTotalPaise)}
                      </td>
                      <td className="py-2 px-2 text-right">
                        <button
                          type="button"
                          onClick={() => removeItem(idx)}
                          aria-label={`Remove item ${idx + 1}`}
                          className="text-slate-400 hover:text-rose-500 p-1"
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

          {/* Discount & Commercial Approval Section */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 bg-amber-50/50 rounded-xl border border-amber-200/60">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-slate-800">
                  Client Commercial Discount (%)
                </label>
                <span className="text-xs font-bold text-amber-800">{discountPercentage}%</span>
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
              <div className="flex justify-between text-[10px] text-slate-500 mt-1 font-mono">
                <span>0% (Standard)</span>
                <span>8% (Sales Limit)</span>
                <span>15% (Store Mgr)</span>
                <span>25% (Director)</span>
              </div>
            </div>

            <div>
              {discountPercentage > 8 && (
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 text-xs text-amber-800 font-semibold">
                    <ShieldAlert className="w-4 h-4 text-amber-600" />
                    <span>
                      {discountPercentage > 15
                        ? 'Requires Director Approval'
                        : 'Requires Store Manager Approval'}
                    </span>
                  </div>
                  <input
                    type="text"
                    required
                    value={discountApprover}
                    onChange={(e) => setDiscountApprover(e.target.value)}
                    placeholder="Approver Full Name / Designation"
                    className="w-full px-3 py-1.5 text-xs bg-white border border-amber-300 rounded-lg focus:outline-hidden"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Real-time Calculation Summary (Paise Accuracy) */}
          <div className="bg-slate-900 text-white rounded-xl p-4 flex flex-col sm:flex-row items-center justify-between gap-4 font-mono">
            <div className="space-y-1 text-xs">
              <div className="text-slate-400">
                Gross Subtotal: <span className="text-slate-200 font-bold">{formatINR(serverCalculation?.subtotalPaise || items.reduce((s, i) => s + i.lineTotalPaise, 0))}</span>
              </div>
              <div className="text-emerald-400">
                Discount ({discountPercentage}%): -{formatINR(serverCalculation?.discountPaise || 0)}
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
              className="px-4 py-2 border border-slate-300 text-slate-700 font-medium text-xs rounded-lg hover:bg-slate-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSaveQuotation}
              disabled={isSaving}
              className="px-6 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-lg transition-colors flex items-center gap-1.5 shadow-sm"
            >
              {isSaving ? 'Validating & Generating...' : 'Save & Issue Quotation'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Convert to Booking Modal */}
      <Modal
        isOpen={Boolean(convertingQuote)}
        onClose={() => setConvertingQuote(null)}
        title="Convert Quotation to Confirmed Order"
        subtitle="Executes legally binding contract, assigns execution project, and records initial booking advance."
      >
        {convertingQuote && (
          <form onSubmit={handleConfirmBooking} className="space-y-4">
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
                className="px-4 py-2 border border-slate-300 text-slate-700 font-medium text-xs rounded-lg hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isConverting}
                className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-lg transition-colors flex items-center gap-1.5"
              >
                {isConverting ? 'Processing Contract...' : 'Confirm Order & Lock Project'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Printable / Preview Proposal Modal */}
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
                  {previewQuote.quoteNumber}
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
                    <th className="py-2 px-3 text-right">Amount</th>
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
                          <td className="py-2 px-3 font-mono font-bold text-slate-900 text-right">{formatINR(item.lineTotalPaise)}</td>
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
                  <div className="flex justify-between text-emerald-700">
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
              <p className="font-semibold text-slate-700">Standard Elara Living Terms:</p>
              <p>1. Payment Milestones: 10% Advance on Booking, 40% on 3D Design Freeze, 40% prior to Factory Production Dispatch, 10% post-installation handover.</p>
              <p>2. Modular Warranty: 10-Year Comprehensive Warranty on Action TESA HDHMR Carcase and Lifetime Warranty on Blum/Häfele Hardware.</p>
              <p>3. Handover Timeline: 45 working days guaranteed from technical drawings freeze date.</p>
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-slate-200">
              <button
                onClick={() => window.print()}
                className="flex items-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs rounded-lg transition-colors"
              >
                <Printer className="w-4 h-4 text-amber-400" />
                <span>Print Official PDF</span>
              </button>
              <button
                onClick={() => setPreviewQuote(null)}
                className="px-4 py-2 border border-slate-300 text-slate-700 text-xs font-medium rounded-lg hover:bg-slate-50"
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
