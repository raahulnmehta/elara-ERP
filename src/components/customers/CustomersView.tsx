import React, { useState } from 'react';
import {
  Search,
  Plus,
  UserCheck,
  Phone,
  Mail,
  MapPin,
  Building2,
  Edit2,
  Trash2,
  Heart,
  MessageSquare,
  FileSpreadsheet,
  CheckCircle,
  Clock,
  Briefcase,
  Home,
  Sliders,
  Calendar,
  Send,
  ExternalLink,
  Sparkles,
} from 'lucide-react';
import {
  Customer,
  Store,
  Booking,
  Lead,
  SiteVisit,
  Quotation,
  Project,
  CustomerInteraction,
} from '../../types/erp';
import { AppUser } from '../../types/auth';
import { formatDate, formatINR } from '../../utils/formatters';
import { Modal, StatusBadge } from '../common/UIComponents';
import {
  saveCustomer,
  deleteRecord,
  addCustomerInteraction,
} from '../../services/erpDataService';
import { auth } from '../../firebase/config';

interface CustomersViewProps {
  customers: Customer[];
  stores: Store[];
  bookings: Booking[];
  leads?: Lead[];
  siteVisits?: SiteVisit[];
  quotations?: Quotation[];
  projects?: Project[];
  currentUser?: AppUser | null;
  selectedStoreId: string;
}

export function CustomersView({
  customers,
  stores,
  bookings,
  leads = [],
  siteVisits = [],
  quotations = [],
  projects = [],
  currentUser,
  selectedStoreId,
}: CustomersViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [activeProfileCustomer, setActiveProfileCustomer] = useState<Customer | null>(null);

  // Interaction Note modal
  const [isInteractionModalOpen, setIsInteractionModalOpen] = useState(false);
  const [interactionType, setInteractionType] = useState<CustomerInteraction['type']>('call');
  const [interactionSummary, setInteractionSummary] = useState('');
  const [isLoggingInteraction, setIsLoggingInteraction] = useState(false);

  // Form states
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [alternatePhone, setAlternatePhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [projectLocation, setProjectLocation] = useState('');
  const [city, setCity] = useState('Bengaluru');
  const [pinCode, setPinCode] = useState('');
  const [propertyType, setPropertyType] = useState<any>('3BHK');
  const [storeId, setStoreId] = useState(selectedStoreId !== 'all' ? selectedStoreId : stores[0]?.id || '');
  const [notes, setNotes] = useState('');

  // Preference states
  const [designStyle, setDesignStyle] = useState('Minimalist Modern Italian');
  const [materialPreferences, setMaterialPreferences] = useState('Action TESA HDHMR, 1mm Acrylic, Blum Hardware, Caesarstone Quartz');
  const [colorPalette, setColorPalette] = useState('Champagne & Dark Charcoal');
  const [appliancesBrand, setAppliancesBrand] = useState('Bosch & Häfele');
  const [budgetRupees, setBudgetRupees] = useState('1800000');

  // Consent states
  const [consentWhatsApp, setConsentWhatsApp] = useState(true);
  const [consentEmail, setConsentEmail] = useState(true);
  const [consentPhone, setConsentPhone] = useState(true);
  const [consentSms, setConsentSms] = useState(true);

  const [isSaving, setIsSaving] = useState(false);

  const filtered = customers.filter((c) => {
    if (selectedStoreId !== 'all' && c.storeId !== selectedStoreId) return false;
    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      const matchName = c.name.toLowerCase().includes(q);
      const matchPhone = c.phone.toLowerCase().includes(q);
      const matchAddr = (c.address || '').toLowerCase().includes(q);
      const matchLoc = (c.projectLocation || '').toLowerCase().includes(q);
      if (!matchName && !matchPhone && !matchAddr && !matchLoc) return false;
    }
    return true;
  });

  const openCreateModal = () => {
    setEditingCustomer(null);
    setName('');
    setPhone('');
    setAlternatePhone('');
    setEmail('');
    setAddress('');
    setProjectLocation('');
    setCity('Bengaluru');
    setPinCode('');
    setPropertyType('3BHK');
    setStoreId(selectedStoreId !== 'all' ? selectedStoreId : stores[0]?.id || '');
    setNotes('');
    setDesignStyle('Minimalist Modern Italian');
    setMaterialPreferences('Action TESA HDHMR, 1mm Acrylic, Blum Hardware, Caesarstone Quartz');
    setColorPalette('Champagne & Dark Charcoal');
    setAppliancesBrand('Bosch & Häfele');
    setBudgetRupees('1800000');
    setConsentWhatsApp(true);
    setConsentEmail(true);
    setConsentPhone(true);
    setConsentSms(true);
    setIsModalOpen(true);
  };

  const openEditModal = (c: Customer) => {
    setEditingCustomer(c);
    setName(c.name);
    setPhone(c.phone);
    setAlternatePhone(c.alternatePhone || '');
    setEmail(c.email || '');
    setAddress(c.address || '');
    setProjectLocation(c.projectLocation || '');
    setCity(c.city);
    setPinCode(c.pinCode || '');
    setPropertyType(c.propertyType || '3BHK');
    setStoreId(c.storeId);
    setNotes(c.notes || '');

    setDesignStyle(c.preferences?.designStyle || 'Minimalist Modern Italian');
    setMaterialPreferences((c.preferences?.materialPreferences || []).join(', ') || 'HDHMR, Acrylic');
    setColorPalette(c.preferences?.colorPalette || 'Warm Walnut & Cream');
    setAppliancesBrand(c.preferences?.appliancesBrand || 'Bosch');
    setBudgetRupees(c.preferences?.budgetEstimatePaise ? String(c.preferences.budgetEstimatePaise / 100) : '1800000');

    setConsentWhatsApp(c.communicationConsent ? c.communicationConsent.whatsapp : true);
    setConsentEmail(c.communicationConsent ? c.communicationConsent.email : true);
    setConsentPhone(c.communicationConsent ? c.communicationConsent.phoneCall : true);
    setConsentSms(c.communicationConsent ? c.communicationConsent.sms : true);

    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim() || !storeId) {
      alert('Client Name, Phone number and Experience Centre are required.');
      return;
    }

    setIsSaving(true);
    try {
      const now = new Date().toISOString();
      const userEmail = auth.currentUser?.email || 'admin@elaraliving.in';
      const parsedBudgetPaise = Math.round((Number(budgetRupees) || 0) * 100);

      const customerPreferences = {
        designStyle: designStyle.trim(),
        materialPreferences: materialPreferences.split(',').map((s) => s.trim()).filter(Boolean),
        colorPalette: colorPalette.trim(),
        appliancesBrand: appliancesBrand.trim(),
        budgetEstimatePaise: parsedBudgetPaise,
      };

      const communicationConsent = {
        whatsapp: consentWhatsApp,
        email: consentEmail,
        phoneCall: consentPhone,
        sms: consentSms,
      };

      if (editingCustomer) {
        const updated: Customer = {
          ...editingCustomer,
          name: name.trim(),
          phone: phone.trim(),
          alternatePhone: alternatePhone.trim() || undefined,
          email: email.trim() || undefined,
          address: address.trim(),
          projectLocation: projectLocation.trim() || undefined,
          city: city.trim(),
          pinCode: pinCode.trim() || undefined,
          propertyType,
          storeId,
          preferences: customerPreferences,
          communicationConsent,
          notes: notes.trim() || undefined,
          updatedAt: now,
        };
        await saveCustomer(updated, false);
      } else {
        const custNum = Math.floor(1000 + Math.random() * 9000);
        const newCust: Customer = {
          id: `cust_${Date.now()}`,
          customerId: `EL-CUST-${new Date().getFullYear()}-${custNum}`,
          name: name.trim(),
          phone: phone.trim(),
          alternatePhone: alternatePhone.trim() || undefined,
          email: email.trim() || undefined,
          address: address.trim(),
          projectLocation: projectLocation.trim() || undefined,
          city: city.trim(),
          pinCode: pinCode.trim() || undefined,
          propertyType,
          storeId,
          preferences: customerPreferences,
          communicationConsent,
          notes: notes.trim() || undefined,
          interactionHistory: [
            {
              id: `int_${Date.now()}`,
              date: now,
              type: 'note',
              summary: 'Client profile initialized in Elara Living CRM.',
              performedBy: userEmail,
            },
          ],
          createdAt: now,
          updatedAt: now,
          createdBy: userEmail,
        };
        await saveCustomer(newCust, true);
      }
      setIsModalOpen(false);
    } catch (err: any) {
      alert(`Error saving customer: ${err.message}`);
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddInteraction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProfileCustomer || !interactionSummary.trim()) return;

    setIsLoggingInteraction(true);
    try {
      const userEmail = auth.currentUser?.email || 'admin@elaraliving.in';
      await addCustomerInteraction(
        activeProfileCustomer.id,
        {
          type: interactionType,
          summary: interactionSummary.trim(),
        },
        userEmail
      );
      setInteractionSummary('');
      setIsInteractionModalOpen(false);
      // Refresh active profile
      const updatedCust = customers.find((c) => c.id === activeProfileCustomer.id);
      if (updatedCust) setActiveProfileCustomer(updatedCust);
    } catch (err: any) {
      alert(`Error recording interaction: ${err.message}`);
    } finally {
      setIsLoggingInteraction(false);
    }
  };

  const handleDelete = async (c: Customer) => {
    if (confirm(`Delete customer ${c.name}? This action is audited.`)) {
      try {
        await deleteRecord('customers', c.id, c.name, c.storeId);
      } catch (err: any) {
        alert(err.message);
      }
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative min-w-[260px] w-full sm:w-auto">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search clients by name, phone, project location..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden focus:border-amber-500"
          />
        </div>

        <button
          onClick={openCreateModal}
          className="w-full sm:w-auto flex items-center justify-center gap-1.5 px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-lg transition-colors shadow-xs cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Onboard Client Profile</span>
        </button>
      </div>

      {/* Grid of Client Master Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.length === 0 ? (
          <div className="col-span-full bg-white p-12 text-center text-slate-400 rounded-xl border border-slate-200 text-xs">
            No customer accounts found. Click &quot;Onboard Client Profile&quot; to initialize client records.
          </div>
        ) : (
          filtered.map((c) => {
            const store = stores.find((s) => s.id === c.storeId);
            const clientBookings = bookings.filter(
              (b) => b.customerId === c.id || b.clientName.toLowerCase() === c.name.toLowerCase()
            );
            const clientQuotes = quotations.filter(
              (q) => q.customerId === c.id || q.clientName.toLowerCase() === c.name.toLowerCase()
            );
            const totalSpendPaise = clientBookings.reduce((sum, b) => sum + (b.totalContractPaise || 0), 0);

            return (
              <div
                key={c.id}
                className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-xs hover:border-slate-300 transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between">
                    <div>
                      {c.customerId && (
                        <span className="text-[10px] font-mono text-amber-800 font-bold bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                          {c.customerId}
                        </span>
                      )}
                      <h4 className="font-bold text-sm text-slate-900 mt-1">{c.name}</h4>
                      <div className="text-[11px] text-slate-500 font-medium mt-0.5 flex items-center gap-1">
                        <Building2 className="w-3 h-3 text-slate-400" />
                        <span>{store?.name || 'Experience Centre'}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => openEditModal(c)}
                        title="Edit Customer"
                        aria-label={`Edit customer ${c.name}`}
                        className="p-1 text-slate-400 hover:text-slate-700 rounded-md cursor-pointer"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDelete(c)}
                        title="Delete Customer"
                        aria-label={`Delete customer ${c.name}`}
                        className="p-1 text-slate-400 hover:text-rose-600 rounded-md cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-3 space-y-1.5 text-xs text-slate-600">
                    <div className="flex items-center gap-2">
                      <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>{c.phone}</span>
                      {c.alternatePhone && (
                        <span className="text-slate-400 text-[10px]">({c.alternatePhone})</span>
                      )}
                    </div>
                    {c.email && (
                      <div className="flex items-center gap-2">
                        <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate">{c.email}</span>
                      </div>
                    )}
                    <div className="flex items-start gap-2">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                      <span className="text-[11px] text-slate-500 leading-tight">
                        {c.projectLocation || c.address ? `${c.projectLocation || c.address}, ${c.city}` : `${c.city}`}
                      </span>
                    </div>
                  </div>

                  {/* Aesthetic Preference Tag */}
                  {c.preferences?.designStyle && (
                    <div className="mt-2.5 flex items-center gap-1.5 text-[10px] text-amber-900 bg-amber-50/70 border border-amber-200/60 rounded px-2 py-0.5 w-fit">
                      <Sparkles className="w-2.5 h-2.5 text-amber-600" />
                      <span className="font-semibold">{c.preferences.designStyle}</span>
                    </div>
                  )}
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                  <div>
                    <span className="text-[10px] text-slate-400 uppercase tracking-wider block">Total Spend</span>
                    <span className="font-mono font-bold text-slate-900">{formatINR(totalSpendPaise)}</span>
                  </div>

                  <button
                    onClick={() => setActiveProfileCustomer(c)}
                    className="px-3 py-1 bg-slate-900 hover:bg-slate-800 text-white rounded-md text-[11px] font-semibold transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    <span>View Profile</span>
                    <ExternalLink className="w-2.5 h-2.5 text-amber-400" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Comprehensive Customer Profile Drawer Modal */}
      {activeProfileCustomer && (
        <Modal
          isOpen={Boolean(activeProfileCustomer)}
          onClose={() => setActiveProfileCustomer(null)}
          title={`Client Master Dossier - ${activeProfileCustomer.name}`}
          subtitle={`${activeProfileCustomer.customerId || 'Customer Record'} | ${stores.find((s) => s.id === activeProfileCustomer.storeId)?.name || 'Experience Centre'}`}
          maxWidth="max-w-4xl"
        >
          <div className="space-y-6 text-xs text-slate-700">
            {/* Header Bio Card */}
            <div className="bg-slate-900 text-white p-5 rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <span className="text-[10px] font-mono tracking-widest uppercase text-amber-400 font-bold">
                  {activeProfileCustomer.propertyType || 'Residential Residence'}
                </span>
                <h3 className="text-xl font-serif font-bold text-white mt-0.5">{activeProfileCustomer.name}</h3>
                <div className="flex flex-wrap items-center gap-4 text-xs text-slate-300 mt-2 font-mono">
                  <span className="flex items-center gap-1">
                    <Phone className="w-3 h-3 text-amber-400" />
                    {activeProfileCustomer.phone}
                  </span>
                  {activeProfileCustomer.email && (
                    <span className="flex items-center gap-1">
                      <Mail className="w-3 h-3 text-amber-400" />
                      {activeProfileCustomer.email}
                    </span>
                  )}
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-amber-400" />
                    {activeProfileCustomer.projectLocation || activeProfileCustomer.city}
                  </span>
                </div>
              </div>

              <div className="text-right flex flex-col items-end">
                <span className="text-[10px] text-slate-400 uppercase tracking-widest">Active Orders</span>
                <span className="text-xl font-bold font-mono text-emerald-400">
                  {bookings.filter((b) => b.customerId === activeProfileCustomer.id || b.clientName.toLowerCase() === activeProfileCustomer.name.toLowerCase()).length}
                </span>
                <button
                  onClick={() => setIsInteractionModalOpen(true)}
                  className="mt-2 px-3 py-1 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[11px] rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <MessageSquare className="w-3 h-3" />
                  <span>Log Interaction</span>
                </button>
              </div>
            </div>

            {/* Architectural Preferences & Consent */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200/80 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 uppercase tracking-wider">
                  <Sliders className="w-3.5 h-3.5 text-amber-600" />
                  <span>Design &amp; Material Preferences</span>
                </div>
                <div className="space-y-1.5 text-[11px]">
                  <div>
                    <span className="text-slate-500">Design Aesthetic:</span>{' '}
                    <strong className="text-slate-800">{activeProfileCustomer.preferences?.designStyle || 'Contemporary Italian'}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Materials:</span>{' '}
                    <span className="text-slate-800">
                      {(activeProfileCustomer.preferences?.materialPreferences || []).join(', ') || 'HDHMR, Acrylic'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Palette:</span>{' '}
                    <span className="text-slate-800">{activeProfileCustomer.preferences?.colorPalette || 'Warm Walnut'}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Appliances:</span>{' '}
                    <span className="text-slate-800">{activeProfileCustomer.preferences?.appliancesBrand || 'Bosch / Häfele'}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Target Budget:</span>{' '}
                    <strong className="font-mono text-slate-900">
                      {formatINR(activeProfileCustomer.preferences?.budgetEstimatePaise || 0)}
                    </strong>
                  </div>
                </div>
              </div>

              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200/80 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 uppercase tracking-wider">
                  <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Communication Consents &amp; Site Address</span>
                </div>
                <div className="space-y-1.5 text-[11px]">
                  <div>
                    <span className="text-slate-500">Permanent Address:</span>{' '}
                    <span className="text-slate-800">{activeProfileCustomer.address || 'Not specified'}</span>
                  </div>
                  <div className="pt-1">
                    <span className="text-slate-500 block mb-1">Approved Channels:</span>
                    <div className="flex flex-wrap gap-1.5">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${activeProfileCustomer.communicationConsent?.whatsapp ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-100 text-slate-400 border-slate-200'}`}>
                        WhatsApp
                      </span>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${activeProfileCustomer.communicationConsent?.email ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-100 text-slate-400 border-slate-200'}`}>
                        Email
                      </span>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${activeProfileCustomer.communicationConsent?.phoneCall ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-100 text-slate-400 border-slate-200'}`}>
                        Phone Call
                      </span>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${activeProfileCustomer.communicationConsent?.sms ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-100 text-slate-400 border-slate-200'}`}>
                        SMS
                      </span>
                    </div>
                  </div>
                  {activeProfileCustomer.notes && (
                    <div className="pt-1.5 text-[11px] text-slate-600 italic">
                      &quot;{activeProfileCustomer.notes}&quot;
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Linked Quotations & Bookings */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 flex items-center gap-1.5">
                <FileSpreadsheet className="w-3.5 h-3.5 text-amber-600" />
                <span>Quotations &amp; Contracts History</span>
              </h4>

              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100 text-slate-600 text-[11px] font-semibold">
                    <tr>
                      <th className="py-2 px-3">Quote #</th>
                      <th className="py-2 px-3">Subtotal</th>
                      <th className="py-2 px-3">Discount</th>
                      <th className="py-2 px-3">Total Payable</th>
                      <th className="py-2 px-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {quotations.filter((q) => q.customerId === activeProfileCustomer.id || q.clientName.toLowerCase() === activeProfileCustomer.name.toLowerCase()).length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-4 text-center text-slate-400">
                          No quotations issued yet for this customer.
                        </td>
                      </tr>
                    ) : (
                      quotations
                        .filter((q) => q.customerId === activeProfileCustomer.id || q.clientName.toLowerCase() === activeProfileCustomer.name.toLowerCase())
                        .map((q) => (
                          <tr key={q.id}>
                            <td className="py-2 px-3 font-mono font-bold text-slate-900">{q.quoteNumber}</td>
                            <td className="py-2 px-3 font-mono">{formatINR(q.subtotalPaise)}</td>
                            <td className="py-2 px-3 text-emerald-600 font-mono">
                              {q.discountPercentage > 0 ? `-${q.discountPercentage}%` : '0%'}
                            </td>
                            <td className="py-2 px-3 font-mono font-bold text-slate-950">{formatINR(q.totalPaise)}</td>
                            <td className="py-2 px-3">
                              <StatusBadge status={q.status} />
                            </td>
                          </tr>
                        ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Linked Site Visits & Projects */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 bg-white border border-slate-200 rounded-xl space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-amber-600" />
                  <span>Site Visits &amp; Surveys</span>
                </h4>
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {siteVisits.filter((v) => v.customerId === activeProfileCustomer.id || v.clientName.toLowerCase() === activeProfileCustomer.name.toLowerCase()).length === 0 ? (
                    <p className="text-[11px] text-slate-400 py-2">No site visits scheduled.</p>
                  ) : (
                    siteVisits
                      .filter((v) => v.customerId === activeProfileCustomer.id || v.clientName.toLowerCase() === activeProfileCustomer.name.toLowerCase())
                      .map((v) => (
                        <div key={v.id} className="p-2.5 bg-slate-50 rounded-lg text-[11px] border border-slate-200/60">
                          <div className="flex justify-between font-semibold text-slate-900">
                            <span>{v.visitDate}</span>
                            <span className="capitalize text-slate-600">{v.status}</span>
                          </div>
                          <div className="text-slate-500 mt-0.5">{v.siteAddress}</div>
                          <div className="text-[10px] text-slate-400 mt-1">Engineer: {v.assignedEngineer}</div>
                        </div>
                      ))
                  )}
                </div>
              </div>

              <div className="p-4 bg-white border border-slate-200 rounded-xl space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 flex items-center gap-1.5">
                  <Briefcase className="w-3.5 h-3.5 text-amber-600" />
                  <span>Execution Projects</span>
                </h4>
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {projects.filter((p) => p.clientName.toLowerCase() === activeProfileCustomer.name.toLowerCase()).length === 0 ? (
                    <p className="text-[11px] text-slate-400 py-2">No active projects currently under execution.</p>
                  ) : (
                    projects
                      .filter((p) => p.clientName.toLowerCase() === activeProfileCustomer.name.toLowerCase())
                      .map((p) => (
                        <div key={p.id} className="p-2.5 bg-slate-50 rounded-lg text-[11px] border border-slate-200/60">
                          <div className="flex justify-between font-semibold text-slate-900">
                            <span>{p.projectCode}</span>
                            <span className="font-bold text-amber-700">{p.progressPercentage}%</span>
                          </div>
                          <div className="text-slate-600 mt-0.5 font-medium">{p.title}</div>
                          <div className="text-[10px] text-slate-500 mt-1 capitalize">Stage: {p.currentStage.replace(/_/g, ' ')}</div>
                        </div>
                      ))
                  )}
                </div>
              </div>
            </div>

            {/* Complete Interaction History Timeline */}
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200/80 space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-amber-600" />
                <span>Complete Customer Interaction Timeline</span>
              </h4>

              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {(activeProfileCustomer.interactionHistory || []).length === 0 ? (
                  <p className="text-[11px] text-slate-400">No interaction records found. Click &quot;Log Interaction&quot; to record notes.</p>
                ) : (
                  (activeProfileCustomer.interactionHistory || []).map((item) => (
                    <div key={item.id} className="p-3 bg-white rounded-lg border border-slate-200/70 text-xs flex items-start gap-3">
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono uppercase font-bold bg-amber-50 text-amber-800 border border-amber-200 shrink-0">
                        {item.type}
                      </span>
                      <div className="flex-1">
                        <p className="text-slate-800 leading-relaxed">{item.summary}</p>
                        <div className="text-[10px] text-slate-400 mt-1 flex items-center justify-between">
                          <span>By: {item.performedBy}</span>
                          <span>{formatDate(item.date)}</span>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-slate-200">
              <button
                onClick={() => setActiveProfileCustomer(null)}
                className="px-5 py-2 bg-slate-900 text-white font-bold text-xs rounded-lg hover:bg-slate-800 cursor-pointer"
              >
                Close Dossier
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Log Interaction Modal */}
      {isInteractionModalOpen && activeProfileCustomer && (
        <Modal
          isOpen={isInteractionModalOpen}
          onClose={() => setIsInteractionModalOpen(false)}
          title={`Log Interaction Note - ${activeProfileCustomer.name}`}
          subtitle="Records showroom visits, client design briefings, phone updates and WhatsApp notes."
        >
          <form onSubmit={handleAddInteraction} className="space-y-4 text-xs">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Interaction Type *</label>
              <select
                value={interactionType}
                onChange={(e) => setInteractionType(e.target.value as any)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs"
              >
                <option value="call">Phone Call Follow-up</option>
                <option value="visit">Showroom / Experience Centre Visit</option>
                <option value="design_meeting">3D Design Review Meeting</option>
                <option value="whatsapp">WhatsApp Communication</option>
                <option value="email">Email Proposal / Dispatch</option>
                <option value="note">Internal Staff Note</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Interaction Summary / Decisions *</label>
              <textarea
                required
                rows={4}
                value={interactionSummary}
                onChange={(e) => setInteractionSummary(e.target.value)}
                placeholder="Discussed Italian matte acrylic finish for kitchen island. Client requested quartz countertop waterfall profile..."
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setIsInteractionModalOpen(false)}
                className="px-4 py-2 border border-slate-300 rounded-lg text-slate-700 text-xs hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isLoggingInteraction}
                className="px-5 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-lg transition-colors cursor-pointer"
              >
                {isLoggingInteraction ? 'Recording...' : 'Add to Client History'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Onboard / Edit Customer Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingCustomer ? 'Edit Client Profile' : 'Onboard New Luxury Client'}
        subtitle="Manage client property details, architectural preferences, and authorized communication consent."
        maxWidth="max-w-3xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Client Full Name *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Vikramaditya Singhania"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Primary Phone Number *</label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98860 12345"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Alternate Phone</label>
              <input
                type="tel"
                value={alternatePhone}
                onChange={(e) => setAlternatePhone(e.target.value)}
                placeholder="+91 80 4120 4400"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Email Address</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="client@elara-residence.in"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Experience Centre *</label>
              <select
                value={storeId}
                onChange={(e) => setStoreId(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
              >
                {stores.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.city})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Property Type</label>
              <select
                value={propertyType}
                onChange={(e) => setPropertyType(e.target.value as any)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
              >
                <option value="2BHK">2BHK Luxury Apartment</option>
                <option value="3BHK">3BHK Premium Apartment</option>
                <option value="4BHK">4BHK Executive Flat</option>
                <option value="Villa">Independent Villa / Bungalow</option>
                <option value="Penthouse">Sky Penthouse</option>
                <option value="Commercial">Commercial / Executive Studio</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">Site / Project Location *</label>
              <input
                type="text"
                required
                value={projectLocation}
                onChange={(e) => setProjectLocation(e.target.value)}
                placeholder="Sobha HRC Pristine, Flat 1402, Tower B, Jakkur, Bengaluru"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">Permanent Billing Address</label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Permanent residence or registered corporate address"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          {/* Luxury Design Preferences */}
          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80 space-y-3">
            <h5 className="text-xs font-bold uppercase tracking-wider text-amber-800 flex items-center gap-1.5">
              <Heart className="w-3.5 h-3.5 text-amber-600" />
              <span>Client Design Preferences</span>
            </h5>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Design Style</label>
                <input
                  type="text"
                  value={designStyle}
                  onChange={(e) => setDesignStyle(e.target.value)}
                  placeholder="e.g. Minimalist Italian, Modern Luxury"
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Preferred Materials</label>
                <input
                  type="text"
                  value={materialPreferences}
                  onChange={(e) => setMaterialPreferences(e.target.value)}
                  placeholder="e.g. HDHMR, 1mm Acrylic, Blum, Caesarstone"
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Color Palette</label>
                <input
                  type="text"
                  value={colorPalette}
                  onChange={(e) => setColorPalette(e.target.value)}
                  placeholder="e.g. Champagne & Charcoal, Warm Walnut"
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Target Project Budget (INR ₹)</label>
                <input
                  type="number"
                  value={budgetRupees}
                  onChange={(e) => setBudgetRupees(e.target.value)}
                  placeholder="1800000"
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-md font-mono"
                />
              </div>
            </div>
          </div>

          {/* Communication Consents */}
          <div className="p-3 bg-amber-50/50 rounded-xl border border-amber-200/60 space-y-2">
            <span className="text-xs font-bold text-slate-800 block">Communication Consents</span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={consentWhatsApp}
                  onChange={(e) => setConsentWhatsApp(e.target.checked)}
                  className="accent-amber-600"
                />
                <span>WhatsApp</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={consentEmail}
                  onChange={(e) => setConsentEmail(e.target.checked)}
                  className="accent-amber-600"
                />
                <span>Email</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={consentPhone}
                  onChange={(e) => setConsentPhone(e.target.checked)}
                  className="accent-amber-600"
                />
                <span>Phone Call</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={consentSms}
                  onChange={(e) => setConsentSms(e.target.checked)}
                  className="accent-amber-600"
                />
                <span>SMS</span>
              </label>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Customer Internal Notes</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Prefers contemporary Italian aesthetics, Hafele mechanisms and quartz countertops..."
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="px-4 py-2 border border-slate-300 text-slate-700 text-xs rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-lg transition-colors cursor-pointer"
            >
              {isSaving ? 'Saving...' : editingCustomer ? 'Update Profile' : 'Save Customer Profile'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
