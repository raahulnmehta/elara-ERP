import React, { useState } from 'react';
import {
  CalendarDays,
  Plus,
  Search,
  CheckCircle,
  Clock,
  MapPin,
  User,
  CheckSquare,
  Camera,
  Calendar,
  Layers,
  ArrowRight,
  ExternalLink,
  Sliders,
  Check,
  AlertCircle,
} from 'lucide-react';
import {
  SiteVisit,
  SiteVisitMeasurement,
  Store,
  Lead,
  Employee,
} from '../../types/erp';
import { AppUser } from '../../types/auth';
import { formatDate } from '../../utils/formatters';
import { StatusBadge, Modal } from '../common/UIComponents';
import { saveSiteVisit, deleteRecord } from '../../services/erpDataService';
import { auth } from '../../firebase/config';

interface SiteVisitsViewProps {
  siteVisits: SiteVisit[];
  stores: Store[];
  leads: Lead[];
  employees?: Employee[];
  currentUser?: AppUser | null;
  selectedStoreId: string;
  defaultLeadForVisit?: Lead | null;
  onClearDefaultLead?: () => void;
}

export function SiteVisitsView({
  siteVisits,
  stores,
  leads,
  employees = [],
  currentUser,
  selectedStoreId,
  defaultLeadForVisit,
  onClearDefaultLead,
}: SiteVisitsViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [isModalOpen, setIsModalOpen] = useState(Boolean(defaultLeadForVisit));
  const [editingVisit, setEditingVisit] = useState<SiteVisit | null>(null);
  const [inspectingVisit, setInspectingVisit] = useState<SiteVisit | null>(null);

  // Form states
  const [clientName, setClientName] = useState(defaultLeadForVisit?.clientName || '');
  const [clientPhone, setClientPhone] = useState(defaultLeadForVisit?.phone || '');
  const [siteAddress, setSiteAddress] = useState(defaultLeadForVisit?.propertyLocation || '');
  const [visitDate, setVisitDate] = useState(new Date().toISOString().split('T')[0]);
  const [visitSlot, setVisitSlot] = useState('11:00 AM - 01:00 PM');
  const [assignedStaffId, setAssignedStaffId] = useState('');
  const [assignedStaffName, setAssignedStaffName] = useState('Kishore Kumar (Senior Site Engineer)');
  const [assignedRole, setAssignedRole] = useState<'designer' | 'sales_executive' | 'site_engineer'>('site_engineer');
  const [storeId, setStoreId] = useState(
    defaultLeadForVisit?.storeId || (selectedStoreId !== 'all' ? selectedStoreId : stores[0]?.id || '')
  );
  const [status, setStatus] = useState<SiteVisit['status']>('scheduled');
  const [outcome, setOutcome] = useState('measurements_captured');
  const [checklistNotes, setChecklistNotes] = useState(
    'Plumbing shaft verified, plumb-line checked, wall dampness scanned (OK), slab ceiling level checked.'
  );
  const [visitNotes, setVisitNotes] = useState('');
  const [measurementsTaken, setMeasurementsTaken] = useState(false);
  const [photoUrlsInput, setPhotoUrlsInput] = useState('');
  const [nextAction, setNextAction] = useState('Prepare 2D Space Plan & Architectural BOQ');
  const [nextActionDueDate, setNextActionDueDate] = useState(
    new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
  );

  // Laser Measurements Matrix state
  const [measurements, setMeasurements] = useState<SiteVisitMeasurement[]>([
    {
      room: 'Modular Kitchen',
      lengthMm: 3800,
      widthMm: 2900,
      heightMm: 2850,
      plumbingShaftOffset: '750mm from left corner',
      electricalPointsVerified: true,
      wallPlumbOk: true,
      dampnessScanned: true,
      observations: 'Slab level true. Dedicated 16A chimney conduit available.',
    },
    {
      room: 'Master Bedroom Wardrobe Niche',
      lengthMm: 3100,
      widthMm: 650,
      heightMm: 2850,
      plumbingShaftOffset: 'N/A',
      electricalPointsVerified: true,
      wallPlumbOk: true,
      dampnessScanned: true,
      observations: 'Recessed niche ready for floor-to-ceiling sliding wardrobe carcase.',
    },
  ]);

  const [isSaving, setIsSaving] = useState(false);
  const [isSyncingCalendar, setIsSyncingCalendar] = useState<string | null>(null);

  const filtered = siteVisits.filter((v) => {
    if (selectedStoreId !== 'all' && v.storeId !== selectedStoreId) return false;
    if (statusFilter !== 'all' && v.status !== statusFilter) return false;
    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      const matchClient = v.clientName.toLowerCase().includes(q);
      const matchAddr = v.siteAddress.toLowerCase().includes(q);
      const matchStaff = (v.assignedStaffName || v.assignedEngineer || '').toLowerCase().includes(q);
      if (!matchClient && !matchAddr && !matchStaff) return false;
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
    setAssignedStaffName('Kishore Kumar (Senior Site Engineer)');
    setAssignedRole('site_engineer');
    setStoreId(selectedStoreId !== 'all' ? selectedStoreId : stores[0]?.id || '');
    setStatus('scheduled');
    setOutcome('measurements_captured');
    setChecklistNotes('Plumbing shaft verified, plumb-line checked, wall dampness scanned (OK), slab ceiling level checked.');
    setVisitNotes('');
    setMeasurementsTaken(false);
    setPhotoUrlsInput('');
    setNextAction('Prepare 2D Space Plan & Architectural BOQ');
    setNextActionDueDate(new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]);
    setMeasurements([
      {
        room: 'Modular Kitchen',
        lengthMm: 3600,
        widthMm: 2800,
        heightMm: 2800,
        plumbingShaftOffset: '600mm from corner',
        electricalPointsVerified: true,
        wallPlumbOk: true,
        dampnessScanned: true,
        observations: 'Clear ceiling height. Dedicated hob chimney duct located.',
      },
    ]);
    setIsModalOpen(true);
  };

  const openEditModal = (v: SiteVisit) => {
    setEditingVisit(v);
    setClientName(v.clientName);
    setClientPhone(v.clientPhone || '');
    setSiteAddress(v.siteAddress);
    setVisitDate(v.visitDate);
    setVisitSlot(v.visitSlot);
    setAssignedStaffId(v.assignedStaffId || '');
    setAssignedStaffName(v.assignedStaffName || v.assignedEngineer || '');
    setAssignedRole(v.assignedRole || 'site_engineer');
    setStoreId(v.storeId);
    setStatus(v.status);
    setOutcome(v.outcome || 'measurements_captured');
    setChecklistNotes(v.checklistNotes || '');
    setVisitNotes(v.visitNotes || '');
    setMeasurementsTaken(v.measurementsTaken);
    setPhotoUrlsInput((v.photoUrls || []).join('\n'));
    setNextAction(v.nextAction || 'Prepare 2D Space Plan & Architectural BOQ');
    setNextActionDueDate(v.nextActionDueDate || '');
    setMeasurements(v.measurements && v.measurements.length > 0 ? v.measurements : [
      {
        room: 'Modular Kitchen',
        lengthMm: 3800,
        widthMm: 2900,
        heightMm: 2850,
        plumbingShaftOffset: '750mm from left corner',
        electricalPointsVerified: true,
        wallPlumbOk: true,
        dampnessScanned: true,
        observations: 'Slab level true. Dedicated 16A chimney conduit available.',
      },
    ]);
    setIsModalOpen(true);
  };

  const addMeasurementRow = () => {
    setMeasurements([
      ...measurements,
      {
        room: 'Living Room TV Unit',
        lengthMm: 2800,
        widthMm: 450,
        heightMm: 2750,
        plumbingShaftOffset: 'N/A',
        electricalPointsVerified: true,
        wallPlumbOk: true,
        dampnessScanned: true,
        observations: 'Concealed wiring conduit inspected and cleared.',
      },
    ]);
  };

  const removeMeasurementRow = (index: number) => {
    setMeasurements(measurements.filter((_, i) => i !== index));
  };

  const updateMeasurement = (index: number, field: keyof SiteVisitMeasurement, value: any) => {
    const updated = [...measurements];
    updated[index] = { ...updated[index], [field]: value };
    setMeasurements(updated);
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
      const parsedPhotos = photoUrlsInput
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);

      const staffLabel = assignedStaffName.trim() || 'Assigned Staff';

      if (editingVisit) {
        const updated: SiteVisit = {
          ...editingVisit,
          clientName: clientName.trim(),
          clientPhone: clientPhone.trim() || undefined,
          siteAddress: siteAddress.trim(),
          visitDate,
          visitSlot,
          assignedStaffId: assignedStaffId || undefined,
          assignedStaffName: staffLabel,
          assignedRole,
          assignedEngineer: staffLabel,
          storeId,
          status,
          outcome,
          checklistNotes: checklistNotes.trim() || undefined,
          visitNotes: visitNotes.trim() || undefined,
          measurementsTaken: measurementsTaken || measurements.length > 0,
          measurements,
          photoUrls: parsedPhotos,
          nextAction: nextAction.trim() || undefined,
          nextActionDueDate: nextActionDueDate || undefined,
          updatedAt: now,
        };
        await saveSiteVisit(updated, false);
      } else {
        const visitNum = Math.floor(1000 + Math.random() * 9000);
        const newVisit: SiteVisit = {
          id: `visit_${Date.now()}`,
          visitCode: `SV-${new Date().getFullYear()}-${visitNum}`,
          clientName: clientName.trim(),
          clientPhone: clientPhone.trim() || undefined,
          siteAddress: siteAddress.trim(),
          visitDate,
          visitSlot,
          assignedStaffId: assignedStaffId || undefined,
          assignedStaffName: staffLabel,
          assignedRole,
          assignedEngineer: staffLabel,
          storeId,
          status,
          outcome,
          checklistNotes: checklistNotes.trim() || undefined,
          visitNotes: visitNotes.trim() || undefined,
          measurementsTaken: measurementsTaken || measurements.length > 0,
          measurements,
          photoUrls: parsedPhotos,
          nextAction: nextAction.trim() || undefined,
          nextActionDueDate: nextActionDueDate || undefined,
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
        outcome: 'measurements_captured',
        measurementsTaken: true,
        updatedAt: new Date().toISOString(),
      };
      await saveSiteVisit(updated, false);
    } catch (err: any) {
      alert(err.message);
    }
  };

  // Google Calendar Integration Dispatch
  const handleSyncGoogleCalendar = async (v: SiteVisit) => {
    setIsSyncingCalendar(v.id);
    try {
      const res = await fetch('/api/integrations/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          service: 'google_calendar',
          payload: {
            title: `Elara Living Site Survey - ${v.clientName}`,
            startIso: `${v.visitDate}T11:00:00+05:30`,
            attendee: v.clientPhone || 'client@elaraliving.in',
          },
        }),
      });
      const rawText = await res.text();
      let data: any = {};
      try {
        data = JSON.parse(rawText);
      } catch {
        data = { success: false, error: 'Invalid response from server' };
      }
      if (data && data.success) {
        const updated: SiteVisit = {
          ...v,
          googleCalendarSynced: true,
          googleCalendarEventId: data.eventId,
          updatedAt: new Date().toISOString(),
        };
        await saveSiteVisit(updated, false);
        alert('Event successfully synchronized with Google Calendar and invitations dispatched!');
      } else {
        alert(data.error || 'Failed to sync with Google Calendar');
      }
    } catch (err: any) {
      alert(`Calendar Sync Error: ${err.message}`);
    } finally {
      setIsSyncingCalendar(null);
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
            <option value="in_progress">In Progress</option>
            <option value="completed">Completed</option>
            <option value="rescheduled">Rescheduled</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>

        <button
          onClick={openCreateModal}
          className="w-full sm:w-auto flex items-center justify-center gap-1.5 px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-lg transition-colors shadow-xs cursor-pointer"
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
                <th className="py-3 px-4">Visit Code &amp; Client</th>
                <th className="py-3 px-4">Site Location</th>
                <th className="py-3 px-4">Visit Date &amp; Slot</th>
                <th className="py-3 px-4">Assigned Personnel</th>
                <th className="py-3 px-4">Measurements</th>
                <th className="py-3 px-4">Google Calendar</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    No site visits found. Click &quot;Schedule Site Survey&quot; to assign a designer or site engineer.
                  </td>
                </tr>
              ) : (
                filtered.map((v) => (
                  <tr key={v.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4">
                      {v.visitCode && (
                        <span className="text-[10px] font-mono font-bold text-amber-800 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200 block w-fit mb-0.5">
                          {v.visitCode}
                        </span>
                      )}
                      <div className="font-semibold text-slate-900">{v.clientName}</div>
                      {v.clientPhone && <div className="text-[11px] text-slate-500">{v.clientPhone}</div>}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-start gap-1 max-w-[200px]">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                        <span className="truncate text-slate-700">{v.siteAddress}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono">
                      <div className="font-semibold text-slate-900">{v.visitDate}</div>
                      <div className="text-[11px] text-slate-500">{v.visitSlot}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-800">{v.assignedStaffName || v.assignedEngineer}</div>
                      <span className="text-[10px] text-slate-500 capitalize">{v.assignedRole || 'site_engineer'}</span>
                    </td>
                    <td className="py-3 px-4">
                      {v.measurementsTaken || (v.measurements && v.measurements.length > 0) ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                          <CheckCircle className="w-3 h-3" />
                          <span>Captured ({v.measurements?.length || 1} Rooms)</span>
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-400">Pending</span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      {v.googleCalendarSynced ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full border border-blue-200">
                          <Calendar className="w-3 h-3 text-blue-600" />
                          <span>Synced</span>
                        </span>
                      ) : (
                        <button
                          onClick={() => handleSyncGoogleCalendar(v)}
                          disabled={isSyncingCalendar === v.id}
                          className="text-[10px] text-amber-700 hover:text-amber-800 font-semibold underline flex items-center gap-1 cursor-pointer"
                        >
                          <Calendar className="w-3 h-3" />
                          <span>{isSyncingCalendar === v.id ? 'Syncing...' : 'Sync Calendar'}</span>
                        </button>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge status={v.status} />
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => setInspectingVisit(v)}
                          className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded text-[11px] font-medium transition-colors cursor-pointer"
                          title="View Laser Measurements and Notes"
                        >
                          Dossier
                        </button>
                        <button
                          onClick={() => openEditModal(v)}
                          className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded text-[11px] font-medium transition-colors cursor-pointer"
                        >
                          Edit
                        </button>
                        {v.status !== 'completed' && (
                          <button
                            onClick={() => markCompleted(v)}
                            className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded text-[11px] font-semibold transition-colors cursor-pointer"
                          >
                            Complete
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

      {/* Inspect Visit Dossier Modal */}
      {inspectingVisit && (
        <Modal
          isOpen={Boolean(inspectingVisit)}
          onClose={() => setInspectingVisit(null)}
          title={`Site Survey Dossier - ${inspectingVisit.visitCode || inspectingVisit.clientName}`}
          subtitle={`Client: ${inspectingVisit.clientName} | Scheduled: ${inspectingVisit.visitDate} (${inspectingVisit.visitSlot})`}
          maxWidth="max-w-3xl"
        >
          <div className="space-y-4 text-xs text-slate-700">
            {/* Personnel & Location Summary */}
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <span className="text-[10px] text-slate-400 uppercase tracking-wider block">Site Address:</span>
                <p className="font-semibold text-slate-900 mt-0.5">{inspectingVisit.siteAddress}</p>
                {inspectingVisit.clientPhone && <p className="text-slate-500">{inspectingVisit.clientPhone}</p>}
              </div>
              <div>
                <span className="text-[10px] text-slate-400 uppercase tracking-wider block">Assigned Staff:</span>
                <p className="font-semibold text-slate-900 mt-0.5">{inspectingVisit.assignedStaffName || inspectingVisit.assignedEngineer}</p>
                <p className="text-amber-800 capitalize font-medium">{inspectingVisit.assignedRole || 'Site Engineer'}</p>
              </div>
            </div>

            {/* Room-by-room Laser Measurements */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 mb-2 flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5 text-amber-600" />
                <span>Room-by-Room Laser Measurements Matrix</span>
              </h4>

              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100 text-slate-600 text-[11px] font-semibold">
                    <tr>
                      <th className="py-2 px-3">Room / Area</th>
                      <th className="py-2 px-3 font-mono">L x W x H (mm)</th>
                      <th className="py-2 px-3">Plumbing Offset</th>
                      <th className="py-2 px-3">Quality Scans</th>
                      <th className="py-2 px-3">Observations</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {(inspectingVisit.measurements || []).length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-4 text-center text-slate-400">
                          No laser measurements recorded for this survey yet.
                        </td>
                      </tr>
                    ) : (
                      (inspectingVisit.measurements || []).map((m, idx) => (
                        <tr key={idx} className="align-top">
                          <td className="py-2 px-3 font-semibold text-slate-900">{m.room}</td>
                          <td className="py-2 px-3 font-mono text-slate-800">
                            {m.lengthMm || '-'} x {m.widthMm || '-'} x {m.heightMm || '-'}
                          </td>
                          <td className="py-2 px-3 text-slate-600">{m.plumbingShaftOffset || 'N/A'}</td>
                          <td className="py-2 px-3">
                            <div className="flex flex-col gap-0.5 text-[10px]">
                              <span className={m.wallPlumbOk ? 'text-emerald-700' : 'text-rose-600'}>
                                Plumb: {m.wallPlumbOk ? 'True (OK)' : 'Uneven'}
                              </span>
                              <span className={m.dampnessScanned ? 'text-emerald-700' : 'text-amber-600'}>
                                Dampness: {m.dampnessScanned ? 'Dry (OK)' : 'Flagged'}
                              </span>
                            </div>
                          </td>
                          <td className="py-2 px-3 text-slate-600 italic">{m.observations || '-'}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Checklist & Next Action */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Survey Observations:</span>
                <p className="mt-1 text-slate-700">{inspectingVisit.checklistNotes || 'No specific notes logged.'}</p>
              </div>

              <div className="p-3 bg-amber-50/60 rounded-lg border border-amber-200/80">
                <span className="text-[10px] font-bold text-amber-800 uppercase tracking-wider block">Scheduled Next Action:</span>
                <p className="font-semibold text-slate-900 mt-1">{inspectingVisit.nextAction || 'Prepare 2D Space Plan'}</p>
                {inspectingVisit.nextActionDueDate && (
                  <p className="text-[11px] text-amber-700 mt-0.5">Target Due: {inspectingVisit.nextActionDueDate}</p>
                )}
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-slate-200">
              <button
                onClick={() => setInspectingVisit(null)}
                className="px-4 py-2 bg-slate-900 text-white rounded-lg text-xs font-bold hover:bg-slate-800 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Schedule / Edit Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingVisit ? 'Edit Site Survey & Measurements' : 'Schedule Architectural Site Visit'}
        subtitle="Coordinates laser measurement scans, plumb lines, and plumbing shaft surveys."
        maxWidth="max-w-4xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Client Full Name *</label>
              <input
                type="text"
                required
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="e.g. Alok Singhania"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Client Phone</label>
              <input
                type="tel"
                value={clientPhone}
                onChange={(e) => setClientPhone(e.target.value)}
                placeholder="+91 98860 11223"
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
            <div className="sm:col-span-3">
              <label className="block font-semibold text-slate-700 mb-1">Site Address &amp; Access Details *</label>
              <input
                type="text"
                required
                value={siteAddress}
                onChange={(e) => setSiteAddress(e.target.value)}
                placeholder="Sobha HRC Pristine, Flat 1204, Tower B, Jakkur, Bengaluru"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Visit Date *</label>
              <input
                type="date"
                required
                value={visitDate}
                onChange={(e) => setVisitDate(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Time Slot *</label>
              <select
                value={visitSlot}
                onChange={(e) => setVisitSlot(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
              >
                <option value="10:00 AM - 12:00 PM">10:00 AM - 12:00 PM (Morning Slot)</option>
                <option value="12:00 PM - 02:00 PM">12:00 PM - 02:00 PM (Midday Slot)</option>
                <option value="03:00 PM - 05:00 PM">03:00 PM - 05:00 PM (Afternoon Slot)</option>
                <option value="05:00 PM - 07:00 PM">05:00 PM - 07:00 PM (Evening Slot)</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Assigned Role</label>
              <select
                value={assignedRole}
                onChange={(e) => setAssignedRole(e.target.value as any)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
              >
                <option value="site_engineer">Site Engineer (Measurements Specialist)</option>
                <option value="designer">Senior Interior Designer</option>
                <option value="sales_executive">Sales Consultant / Business Manager</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">Assigned Staff Name *</label>
              <input
                type="text"
                required
                value={assignedStaffName}
                onChange={(e) => setAssignedStaffName(e.target.value)}
                placeholder="Select or enter personnel name"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Survey Outcome</label>
              <select
                value={outcome}
                onChange={(e) => setOutcome(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
              >
                <option value="measurements_captured">Measurements Captured</option>
                <option value="design_consultation_complete">Design Consultation Complete</option>
                <option value="quote_requested">Quote Requested</option>
                <option value="rescheduled">Client Requested Reschedule</option>
                <option value="client_postponed">Site Not Ready / Postponed</option>
              </select>
            </div>
          </div>

          {/* Measurements Matrix */}
          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/90 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5 text-amber-600" />
                <span>Room Laser Measurements</span>
              </span>
              <button
                type="button"
                onClick={addMeasurementRow}
                className="text-xs text-amber-700 hover:text-amber-800 font-bold flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Room</span>
              </button>
            </div>

            <div className="space-y-2">
              {measurements.map((m, idx) => (
                <div key={idx} className="p-3 bg-white rounded-lg border border-slate-200 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <input
                      type="text"
                      value={m.room}
                      onChange={(e) => updateMeasurement(idx, 'room', e.target.value)}
                      placeholder="Room Name (e.g. Master Kitchen)"
                      className="font-bold text-slate-900 bg-slate-50 px-2 py-1 rounded border border-slate-200 w-1/3 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => removeMeasurementRow(idx)}
                      className="text-slate-400 hover:text-rose-600 text-xs cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                    <div>
                      <span className="text-slate-500 block mb-0.5">Length (mm):</span>
                      <input
                        type="number"
                        value={m.lengthMm || ''}
                        onChange={(e) => updateMeasurement(idx, 'lengthMm', Number(e.target.value))}
                        className="w-full px-2 py-1 border border-slate-300 rounded font-mono text-xs"
                      />
                    </div>
                    <div>
                      <span className="text-slate-500 block mb-0.5">Width (mm):</span>
                      <input
                        type="number"
                        value={m.widthMm || ''}
                        onChange={(e) => updateMeasurement(idx, 'widthMm', Number(e.target.value))}
                        className="w-full px-2 py-1 border border-slate-300 rounded font-mono text-xs"
                      />
                    </div>
                    <div>
                      <span className="text-slate-500 block mb-0.5">Ceiling Ht (mm):</span>
                      <input
                        type="number"
                        value={m.heightMm || ''}
                        onChange={(e) => updateMeasurement(idx, 'heightMm', Number(e.target.value))}
                        className="w-full px-2 py-1 border border-slate-300 rounded font-mono text-xs"
                      />
                    </div>
                    <div>
                      <span className="text-slate-500 block mb-0.5">Plumbing Offset:</span>
                      <input
                        type="text"
                        value={m.plumbingShaftOffset || ''}
                        onChange={(e) => updateMeasurement(idx, 'plumbingShaftOffset', e.target.value)}
                        placeholder="e.g. 600mm from corner"
                        className="w-full px-2 py-1 border border-slate-300 rounded text-xs"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-[11px] pt-1">
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={m.wallPlumbOk}
                        onChange={(e) => updateMeasurement(idx, 'wallPlumbOk', e.target.checked)}
                        className="accent-amber-600"
                      />
                      <span>Wall Plumb Lines Straight</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={m.dampnessScanned}
                        onChange={(e) => updateMeasurement(idx, 'dampnessScanned', e.target.checked)}
                        className="accent-amber-600"
                      />
                      <span>Moisture / Dampness Scanned</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={m.electricalPointsVerified}
                        onChange={(e) => updateMeasurement(idx, 'electricalPointsVerified', e.target.checked)}
                        className="accent-amber-600"
                      />
                      <span>Electrical Conduits Verified</span>
                    </label>
                  </div>

                  <input
                    type="text"
                    value={m.observations}
                    onChange={(e) => updateMeasurement(idx, 'observations', e.target.value)}
                    placeholder="Specific architectural observations (beams, false ceiling drops, windows)..."
                    className="w-full px-2.5 py-1 text-xs bg-slate-50 border border-slate-200 rounded"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Next Action Scheduling */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs p-3 bg-amber-50/50 rounded-xl border border-amber-200/60">
            <div>
              <label className="block font-semibold text-slate-800 mb-1">Scheduled Next Action *</label>
              <input
                type="text"
                required
                value={nextAction}
                onChange={(e) => setNextAction(e.target.value)}
                placeholder="e.g. Prepare 2D Space Plan & BOQ"
                className="w-full px-3 py-1.5 bg-white border border-amber-300 rounded-lg text-xs"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-800 mb-1">Target Due Date *</label>
              <input
                type="date"
                required
                value={nextActionDueDate}
                onChange={(e) => setNextActionDueDate(e.target.value)}
                className="w-full px-3 py-1.5 bg-white border border-amber-300 rounded-lg text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Visit Notes &amp; Observations</label>
            <textarea
              rows={2}
              value={checklistNotes}
              onChange={(e) => setChecklistNotes(e.target.value)}
              placeholder="Check plumbing offset, beam offsets, wall dampness and laser ceiling height..."
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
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
              {isSaving ? 'Saving...' : 'Save Site Survey Record'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
