import React, { useState } from 'react';
import { CalendarDays, Plus, Search, CheckCircle, Clock, MapPin, User, CheckSquare } from 'lucide-react';
import { SiteVisit, Store, Lead } from '../../types/erp';
import { formatDate } from '../../utils/formatters';
import { StatusBadge, Modal } from '../common/UIComponents';
import { saveSiteVisit, deleteRecord } from '../../services/erpDataService';
import { auth } from '../../firebase/config';

interface SiteVisitsViewProps {
  siteVisits: SiteVisit[];
  stores: Store[];
  leads: Lead[];
  selectedStoreId: string;
  defaultLeadForVisit?: Lead | null;
  onClearDefaultLead?: () => void;
}

export function SiteVisitsView({
  siteVisits,
  stores,
  leads,
  selectedStoreId,
  defaultLeadForVisit,
  onClearDefaultLead,
}: SiteVisitsViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [isModalOpen, setIsModalOpen] = useState(Boolean(defaultLeadForVisit));
  const [editingVisit, setEditingVisit] = useState<SiteVisit | null>(null);

  const [clientName, setClientName] = useState(defaultLeadForVisit?.clientName || '');
  const [clientPhone, setClientPhone] = useState(defaultLeadForVisit?.phone || '');
  const [siteAddress, setSiteAddress] = useState(defaultLeadForVisit?.propertyLocation || '');
  const [visitDate, setVisitDate] = useState(new Date().toISOString().split('T')[0]);
  const [visitSlot, setVisitSlot] = useState('11:00 AM - 01:00 PM');
  const [assignedEngineer, setAssignedEngineer] = useState('Kishore Kumar (Senior Site Engineer)');
  const [storeId, setStoreId] = useState(defaultLeadForVisit?.storeId || (selectedStoreId !== 'all' ? selectedStoreId : stores[0]?.id || ''));
  const [status, setStatus] = useState<'scheduled' | 'completed' | 'rescheduled' | 'cancelled'>('scheduled');
  const [checklistNotes, setChecklistNotes] = useState('Plumbing shaft verified, plumb-line checked, wall dampness scanned (OK), slab ceiling level checked.');
  const [measurementsTaken, setMeasurementsTaken] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const filtered = siteVisits.filter((v) => {
    if (selectedStoreId !== 'all' && v.storeId !== selectedStoreId) return false;
    if (statusFilter !== 'all' && v.status !== statusFilter) return false;
    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      const matchClient = v.clientName.toLowerCase().includes(q);
      const matchAddr = v.siteAddress.toLowerCase().includes(q);
      const matchEng = v.assignedEngineer.toLowerCase().includes(q);
      if (!matchClient && !matchAddr && !matchEng) return false;
    }
    return true;
  });

  const openCreateModal = () => {
    setEditingVisit(null);
    setClientName('');
    setClientPhone('');
    setSiteAddress('');
    setVisitDate(new Date().toISOString().split('T')[0]);
    setVisitSlot('11:00 AM - 01:00 PM');
    setAssignedEngineer('Kishore Kumar (Senior Site Engineer)');
    setStoreId(selectedStoreId !== 'all' ? selectedStoreId : stores[0]?.id || '');
    setStatus('scheduled');
    setChecklistNotes('Plumbing shaft verified, plumb-line checked, wall dampness scanned (OK), slab ceiling level checked.');
    setMeasurementsTaken(false);
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientName.trim() || !siteAddress.trim() || !visitDate) {
      alert('Client Name, Site Address and Visit Date are required.');
      return;
    }

    setIsSaving(true);
    try {
      const now = new Date().toISOString();
      const userEmail = auth.currentUser?.email || 'admin@elaraliving.in';

      if (editingVisit) {
        const updated: SiteVisit = {
          ...editingVisit,
          clientName: clientName.trim(),
          clientPhone: clientPhone.trim() || undefined,
          siteAddress: siteAddress.trim(),
          visitDate,
          visitSlot,
          assignedEngineer: assignedEngineer.trim(),
          storeId,
          status,
          checklistNotes: checklistNotes.trim() || undefined,
          measurementsTaken,
          updatedAt: now,
        };
        await saveSiteVisit(updated, false);
      } else {
        const newVisit: SiteVisit = {
          id: `visit_${Date.now()}`,
          clientName: clientName.trim(),
          clientPhone: clientPhone.trim() || undefined,
          siteAddress: siteAddress.trim(),
          visitDate,
          visitSlot,
          assignedEngineer: assignedEngineer.trim(),
          storeId,
          status,
          checklistNotes: checklistNotes.trim() || undefined,
          measurementsTaken,
          createdAt: now,
          updatedAt: now,
          createdBy: userEmail,
        };
        await saveSiteVisit(newVisit, true);
      }
      setIsModalOpen(false);
      if (onClearDefaultLead) onClearDefaultLead();
    } catch (err: any) {
      alert(`Error saving site visit: ${err.message}`);
    } finally {
      setIsSaving(false);
    }
  };

  const markCompleted = async (v: SiteVisit) => {
    try {
      const updated: SiteVisit = {
        ...v,
        status: 'completed',
        measurementsTaken: true,
        updatedAt: new Date().toISOString(),
      };
      await saveSiteVisit(updated, false);
    } catch (err: any) {
      alert(err.message);
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
          <div className="relative min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by client, address, engineer..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden focus:border-amber-500"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter site visits by status"
            className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-hidden text-slate-700"
          >
            <option value="all">All Visits</option>
            <option value="scheduled">Scheduled</option>
            <option value="completed">Completed</option>
            <option value="rescheduled">Rescheduled</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>

        <button
          onClick={openCreateModal}
          className="w-full sm:w-auto flex items-center justify-center gap-1.5 px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-lg transition-colors shadow-xs"
        >
          <Plus className="w-4 h-4" />
          <span>Schedule Site Survey</span>
        </button>
      </div>

      {/* Visits Table */}
      <div className="bg-white rounded-xl border border-slate-200/90 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700 border-collapse">
            <thead className="bg-slate-50/90 text-slate-500 border-b border-slate-200 text-[11px] uppercase tracking-wider font-semibold">
              <tr>
                <th className="py-3 px-4">Client &amp; Contact</th>
                <th className="py-3 px-4">Site Location</th>
                <th className="py-3 px-4">Visit Date &amp; Slot</th>
                <th className="py-3 px-4">Assigned Engineer</th>
                <th className="py-3 px-4">Measurements</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    No site visits scheduled. Click &quot;Schedule Site Survey&quot; to assign a site engineer.
                  </td>
                </tr>
              ) : (
                filtered.map((v) => (
                  <tr key={v.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900">{v.clientName}</div>
                      {v.clientPhone && <div className="text-[11px] text-slate-500">{v.clientPhone}</div>}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-start gap-1 max-w-[220px]">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                        <span className="truncate text-slate-700">{v.siteAddress}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono">
                      <div className="font-semibold text-slate-900">{v.visitDate}</div>
                      <div className="text-[11px] text-slate-500">{v.visitSlot}</div>
                    </td>
                    <td className="py-3 px-4 text-slate-800">
                      {v.assignedEngineer}
                    </td>
                    <td className="py-3 px-4">
                      {v.measurementsTaken ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                          <CheckCircle className="w-3 h-3" />
                          <span>Captured</span>
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-400">Pending</span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge status={v.status} />
                    </td>
                    <td className="py-3 px-4 text-right">
                      {v.status !== 'completed' && (
                        <button
                          onClick={() => markCompleted(v)}
                          className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-md text-[11px] font-semibold transition-colors"
                        >
                          Mark Completed
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingVisit ? 'Edit Site Survey' : 'Schedule Architectural Site Visit'}
        subtitle="Coordinates laser measurements, plumbing & electrical shaft surveys."
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Client Full Name *</label>
              <input
                type="text"
                required
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="e.g. Alok Singhania"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Client Phone</label>
              <input
                type="tel"
                value={clientPhone}
                onChange={(e) => setClientPhone(e.target.value)}
                placeholder="+91 98860 11223"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Site Address &amp; Access Details *</label>
              <input
                type="text"
                required
                value={siteAddress}
                onChange={(e) => setSiteAddress(e.target.value)}
                placeholder="Sobha HRC Pristine, Flat 1204, Tower B, Jakkur, Bengaluru"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Visit Date *</label>
              <input
                type="date"
                required
                value={visitDate}
                onChange={(e) => setVisitDate(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Time Slot *</label>
              <select
                value={visitSlot}
                onChange={(e) => setVisitSlot(e.target.value)}
                aria-label="Time slot selection"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
              >
                <option value="10:00 AM - 12:00 PM">10:00 AM - 12:00 PM (Morning Slot)</option>
                <option value="12:00 PM - 02:00 PM">12:00 PM - 02:00 PM (Midday Slot)</option>
                <option value="03:00 PM - 05:00 PM">03:00 PM - 05:00 PM (Afternoon Slot)</option>
                <option value="05:00 PM - 07:00 PM">05:00 PM - 07:00 PM (Evening Slot)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Assigned Site Engineer *</label>
              <input
                type="text"
                required
                value={assignedEngineer}
                onChange={(e) => setAssignedEngineer(e.target.value)}
                placeholder="Kishore Kumar (Senior Site Engineer)"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Experience Centre *</label>
              <select
                value={storeId}
                onChange={(e) => setStoreId(e.target.value)}
                aria-label="Experience centre selection for site visit"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
              >
                {stores.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.city})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Architectural Measurement Survey Notes</label>
            <textarea
              rows={3}
              value={checklistNotes}
              onChange={(e) => setChecklistNotes(e.target.value)}
              placeholder="Check plumbing offset, beam offsets, wall dampness and laser ceiling height..."
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="px-4 py-2 border border-slate-300 text-slate-700 text-xs rounded-lg hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-lg transition-colors"
            >
              {isSaving ? 'Scheduling...' : 'Save Site Survey'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
