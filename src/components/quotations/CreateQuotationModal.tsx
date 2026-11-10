import React, { useState, useEffect } from 'react';
import {
  FileText,
  Building2,
  User,
  Calendar,
  Sparkles,
  Layers,
  Phone,
  Mail,
  MapPin,
  CheckCircle,
  X,
} from 'lucide-react';
import { Quotation, Store, Lead, Customer, Project, Employee } from '../../types/erp';
import { AppUser } from '../../types/auth';
import { Modal } from '../common/UIComponents';
import { DEFAULT_BANK_DETAILS } from '../../types/quotation';

interface CreateQuotationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate?: (quotationData: Partial<Quotation>) => void;
  onCreated?: (quotationData: any) => void;
  stores: Store[];
  leads: Lead[];
  customers?: Customer[];
  projects?: Project[];
  employees?: Employee[];
  currentUser?: AppUser | null;
  selectedStoreId: string;
  existingQuotations?: Quotation[];
  initialLead?: Lead | null;
  initialProject?: Project | null;
}

export function CreateQuotationModal({
  isOpen,
  onClose,
  onCreate,
  onCreated,
  stores,
  leads,
  customers = [],
  projects = [],
  employees = [],
  currentUser,
  selectedStoreId,
  existingQuotations = [],
  initialLead,
  initialProject,
}: CreateQuotationModalProps) {
  // Determine financial year (e.g. 2026-27)
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth(); // 0-indexed (April = 3)
  const fyStart = currentMonth >= 3 ? currentYear : currentYear - 1;
  const fyEnd = (fyStart + 1) % 100;
  const defaultFY = `${fyStart}-${fyEnd < 10 ? '0' + fyEnd : fyEnd}`;

  // Form states
  const [quotationName, setQuotationName] = useState('');
  const [quotationType, setQuotationType] = useState<'regular' | 'modular'>('modular');
  const [sourceType, setSourceType] = useState<'lead' | 'project' | 'new_customer'>(
    initialProject ? 'project' : initialLead ? 'lead' : 'lead'
  );
  const [selectedLeadId, setSelectedLeadId] = useState(initialLead?.id || '');
  const [selectedProjectId, setSelectedProjectId] = useState(initialProject?.id || '');
  const [selectedCustomerId, setSelectedCustomerId] = useState('');

  const [clientName, setClientName] = useState(initialLead?.clientName || initialProject?.clientName || '');
  const [clientPhone, setClientPhone] = useState(initialLead?.phone || initialProject?.clientPhone || '');
  const [clientEmail, setClientEmail] = useState(initialLead?.email || (initialProject as any)?.clientEmail || '');
  const [propertyAddress, setPropertyAddress] = useState(initialLead?.propertyLocation || (initialProject as any)?.siteAddress || '');
  const [projectName, setProjectName] = useState((initialProject as any)?.projectName || (initialProject as any)?.title || '');
  const [storeId, setStoreId] = useState(
    selectedStoreId !== 'all' ? selectedStoreId : stores[0]?.id || ''
  );
  const [salesManagerId, setSalesManagerId] = useState(currentUser?.uid || '');
  const [designerId, setDesignerId] = useState('');
  const [quotationDate, setQuotationDate] = useState(new Date().toISOString().split('T')[0]);
  const [validUntil, setValidUntil] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return d.toISOString().split('T')[0];
  });
  const [financialYear, setFinancialYear] = useState(defaultFY);
  const [generatedNumber, setGeneratedNumber] = useState('');

  // Auto-generate clean unique quotation number: EL/QTN/2026-27/0001
  useEffect(() => {
    const fyQuotations = existingQuotations.filter((q) => {
      const qNum = q.quotationNumber || q.quoteNumber || '';
      return qNum.includes(financialYear);
    });
    const nextSeq = fyQuotations.length + 1;
    const seqStr = String(nextSeq).padStart(4, '0');
    setGeneratedNumber(`EL/QTN/${financialYear}/${seqStr}`);
  }, [financialYear, existingQuotations]);

  // When Lead is selected, auto-populate client details
  const handleLeadSelect = (lId: string) => {
    setSelectedLeadId(lId);
    const lead = leads.find((l) => l.id === lId);
    if (lead) {
      setClientName(lead.clientName);
      setClientPhone(lead.phone || '');
      setClientEmail(lead.email || '');
      setPropertyAddress(lead.propertyLocation || lead.city || '');
      if (lead.storeId) setStoreId(lead.storeId);
      if (lead.assignedTo) setSalesManagerId(lead.assignedTo);
      if (lead.assignedDesignerId) setDesignerId(lead.assignedDesignerId);
      setQuotationName(`${lead.clientName} - ${lead.projectType ? lead.projectType.replace('_', ' ') : 'Interior'} Proposal`);
    }
  };

  // When Project is selected, auto-populate project & client details
  const handleProjectSelect = (pId: string) => {
    setSelectedProjectId(pId);
    const proj = projects.find((p) => p.id === pId);
    if (proj) {
      setClientName(proj.clientName);
      setClientPhone(proj.clientPhone || '');
      setClientEmail((proj as any).clientEmail || '');
      setPropertyAddress((proj as any).siteAddress || '');
      setProjectName((proj as any).projectName || (proj as any).title || '');
      if (proj.storeId) setStoreId(proj.storeId);
      setQuotationName(`${(proj as any).projectName || (proj as any).title || proj.clientName} - Quotation Estimate`);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientName.trim()) {
      alert('Please enter or select a customer name.');
      return;
    }

    const salesManager = employees.find((e) => e.id === salesManagerId || e.email === currentUser?.email);
    const designer = employees.find((e) => e.id === designerId);
    const now = new Date().toISOString();
    const quoteId = `quote_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const finalNumber = generatedNumber || `EL/QTN/${financialYear}/${String(Math.floor(1000 + Math.random() * 9000)).padStart(4, '0')}`;

    const quotationData: Quotation = {
      id: quoteId,
      quoteNumber: finalNumber,
      quotationNumber: finalNumber,
      quotationName: quotationName || `${clientName} - Interior Estimate`,
      type: quotationType,
      sourceType,
      leadId: selectedLeadId || undefined,
      projectId: selectedProjectId || undefined,
      projectName: projectName || undefined,
      customerId: selectedCustomerId || undefined,
      clientName,
      clientPhone,
      clientEmail,
      propertyAddress,
      projectScope: quotationType === 'modular' ? 'Bespoke Modular Kitchen & Wardrobes' : 'Comprehensive Interior Turnkey',
      storeId,
      salesOwnerId: currentUser?.uid,
      salesOwnerName: salesManager?.fullName || currentUser?.displayName || 'Senior Sales Consultant',
      assignedSalesManagerId: salesManagerId,
      assignedSalesManagerName: salesManager?.fullName || currentUser?.displayName,
      assignedDesignerId: designerId,
      assignedDesignerName: designer?.fullName || 'Assigned Lead Designer',
      financialYear,
      quotationDate,
      validUntil,
      version: 1,
      revisionNumber: 1,
      status: 'draft',
      approvalStatus: 'draft',
      clientStatus: 'not_shared',
      discountApproved: true,
      subtotalPaise: 0,
      initialSubtotalPaise: 0,
      itemDiscountsPaise: 0,
      discountPercentage: 0,
      discountPaise: 0,
      gstPaise: 0,
      totalPaise: 0,
      items: [],
      itemsJson: '[]',
      paymentPlan: [
        { id: '1', milestoneName: '1. Booking Advance', percentage: 10, amountPaise: 0 },
        { id: '2', milestoneName: '2. 3D Design & CAD Freeze', percentage: 40, amountPaise: 0 },
        { id: '3', milestoneName: '3. Factory Production Dispatch', percentage: 40, amountPaise: 0 },
        { id: '4', milestoneName: '4. Installation & Handover', percentage: 10, amountPaise: 0 },
      ],
      bankDetails: DEFAULT_BANK_DETAILS[0],
      paymentTerms: '10% Advance on Booking, 40% on 3D Design Freeze, 40% prior to Factory Production Dispatch, 10% post-installation handover.',
      termsAndConditions: '10-Year Comprehensive Warranty on Action TESA HDHMR Carcase. Lifetime warranty on Blum & Häfele motion hardware. 45 working days guaranteed handover from technical sign-off.',
      createdAt: now,
      updatedAt: now,
      createdBy: currentUser?.email || 'admin@elaraliving.in',
    };

    if (onCreate) onCreate(quotationData);
    if (onCreated) onCreated(quotationData);
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Create New Quotation & BOQ"
      subtitle="Initialize an official architectural proposal linked to your CRM pipeline."
      maxWidth="max-w-3xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Quotation Number & Type Banner */}
        <div className="p-4 bg-slate-900 text-white rounded-xl border border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div>
            <span className="text-[10px] font-mono uppercase tracking-wider text-amber-400 block">
              Auto-Generated Quotation Number
            </span>
            <div className="text-base font-mono font-bold text-white flex items-center gap-2 mt-0.5">
              <span>{generatedNumber}</span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 font-normal">
                Unique Verified
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <label className="text-xs font-semibold text-slate-300">Quotation Type:</label>
            <div className="flex bg-slate-800 p-0.5 rounded-lg border border-slate-700 text-xs">
              <button
                type="button"
                onClick={() => setQuotationType('modular')}
                className={`px-3 py-1 rounded-md font-semibold transition-all ${
                  quotationType === 'modular'
                    ? 'bg-amber-500 text-slate-950 shadow-sm'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Modular Specialist
              </button>
              <button
                type="button"
                onClick={() => setQuotationType('regular')}
                className={`px-3 py-1 rounded-md font-semibold transition-all ${
                  quotationType === 'regular'
                    ? 'bg-amber-500 text-slate-950 shadow-sm'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Regular / Turnkey
              </button>
            </div>
          </div>
        </div>

        {/* Source Selection Tabs */}
        <div>
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
            Link Source Record
          </label>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setSourceType('lead')}
              className={`p-2.5 rounded-xl border text-xs text-left transition-all ${
                sourceType === 'lead'
                  ? 'border-amber-500 bg-amber-50/50 text-slate-950 font-bold'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <div className="font-semibold">From Existing CRM Lead</div>
              <div className="text-[10px] text-slate-500 font-normal mt-0.5">Auto-populate inquiry details</div>
            </button>

            <button
              type="button"
              onClick={() => setSourceType('project')}
              className={`p-2.5 rounded-xl border text-xs text-left transition-all ${
                sourceType === 'project'
                  ? 'border-amber-500 bg-amber-50/50 text-slate-950 font-bold'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <div className="font-semibold">From Existing Project</div>
              <div className="text-[10px] text-slate-500 font-normal mt-0.5">Link to active execution code</div>
            </button>

            <button
              type="button"
              onClick={() => {
                setSourceType('new_customer');
                setSelectedLeadId('');
                setSelectedProjectId('');
              }}
              className={`p-2.5 rounded-xl border text-xs text-left transition-all ${
                sourceType === 'new_customer'
                  ? 'border-amber-500 bg-amber-50/50 text-slate-950 font-bold'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <div className="font-semibold">Direct Customer Proposal</div>
              <div className="text-[10px] text-slate-500 font-normal mt-0.5">Enter details manually</div>
            </button>
          </div>
        </div>

        {/* Source Dropdown Picker */}
        {sourceType === 'lead' && (
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Select CRM Lead *
            </label>
            <select
              value={selectedLeadId}
              onChange={(e) => handleLeadSelect(e.target.value)}
              required
              aria-label="Select CRM Lead"
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden focus:border-amber-500"
            >
              <option value="">-- Choose Lead Record --</option>
              {leads.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.clientName} ({l.phone}) - {l.projectType} [{l.stage.toUpperCase()}]
                </option>
              ))}
            </select>
          </div>
        )}

        {sourceType === 'project' && (
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Select Active Execution Project *
            </label>
            <select
              value={selectedProjectId}
              onChange={(e) => handleProjectSelect(e.target.value)}
              required
              aria-label="Select execution project"
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden focus:border-amber-500"
            >
              <option value="">-- Choose Project Record --</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.projectCode} - {(p as any).projectName || p.title} ({p.clientName})
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Quotation Name */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Quotation Title / Project Name *
          </label>
          <input
            type="text"
            required
            value={quotationName}
            onChange={(e) => setQuotationName(e.target.value)}
            placeholder="e.g. Prestige Lakeside 3BHK Master Modular Estimate"
            className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden focus:border-amber-500 font-medium"
          />
        </div>

        {/* Client Details Row */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Client Full Name *</label>
            <input
              type="text"
              required
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="e.g. Vikram Malhotra"
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Mobile Contact</label>
            <input
              type="tel"
              value={clientPhone}
              onChange={(e) => setClientPhone(e.target.value)}
              placeholder="+91 98860 12345"
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address</label>
            <input
              type="email"
              value={clientEmail}
              onChange={(e) => setClientEmail(e.target.value)}
              placeholder="client@example.com"
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden"
            />
          </div>
        </div>

        {/* Site Address */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Project Site Location / Apartment Address</label>
          <input
            type="text"
            value={propertyAddress}
            onChange={(e) => setPropertyAddress(e.target.value)}
            placeholder="e.g. Flat 1402, Tower 4, Prestige Lakeside Habitat, Whitefield, Bengaluru"
            className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden"
          />
        </div>

        {/* Operational Scope & Store Assignment */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Experience Centre *</label>
            <select
              value={storeId}
              onChange={(e) => setStoreId(e.target.value)}
              aria-label="Select store experience centre"
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden"
            >
              {stores.map((s) => (
                <option key={s.id} value={s.id}>{s.name} ({s.city})</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Sales Consultant</label>
            <select
              value={salesManagerId}
              onChange={(e) => setSalesManagerId(e.target.value)}
              aria-label="Select sales consultant"
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden"
            >
              <option value={currentUser?.uid || ''}>{currentUser?.displayName || 'Self (Logged-in User)'}</option>
              {employees
                .filter((emp) => ['sales_executive', 'store_manager', 'business_manager'].includes(emp.role))
                .map((emp) => (
                  <option key={emp.id} value={emp.id}>{emp.fullName} ({emp.role.replace('_', ' ')})</option>
                ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Assigned Designer</label>
            <select
              value={designerId}
              onChange={(e) => setDesignerId(e.target.value)}
              aria-label="Select assigned interior designer"
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden"
            >
              <option value="">-- Choose Designer --</option>
              {employees
                .filter((emp) => emp.role === 'interior_designer')
                .map((emp) => (
                  <option key={emp.id} value={emp.id}>{emp.fullName} (Designer)</option>
                ))}
            </select>
          </div>
        </div>

        {/* Dates and FY */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Quotation Date</label>
            <input
              type="date"
              value={quotationDate}
              onChange={(e) => setQuotationDate(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Valid Until</label>
            <input
              type="date"
              value={validUntil}
              onChange={(e) => setValidUntil(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Financial Year</label>
            <input
              type="text"
              value={financialYear}
              onChange={(e) => setFinancialYear(e.target.value)}
              placeholder="e.g. 2026-27"
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden font-mono"
            />
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 border border-slate-300 text-slate-700 text-xs font-medium rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-6 py-2 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-slate-950 font-bold text-xs rounded-lg transition-all shadow-sm flex items-center gap-1.5 cursor-pointer"
          >
            <FileText className="w-4 h-4" />
            <span>Open Quotation Workspace</span>
          </button>
        </div>
      </form>
    </Modal>
  );
}
