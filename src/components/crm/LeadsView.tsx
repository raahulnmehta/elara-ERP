import React, { useState, useMemo } from 'react';
import {
  Search,
  Filter,
  Plus,
  Phone,
  MessageSquare,
  Calendar,
  FileSpreadsheet,
  Trash2,
  Edit2,
  CheckCircle,
  AlertTriangle,
  Clock,
  ArrowRight,
  UserCheck,
  User,
  Building2,
  Compass,
  FileText,
  Upload,
  Download,
  SlidersHorizontal,
  TrendingUp,
  Activity,
  History,
  Info,
  CalendarClock,
  XCircle,
  AlertCircle,
  ChevronRight,
  Shield,
  HelpCircle,
} from 'lucide-react';
import {
  Lead,
  LeadStage,
  LeadActivity,
  Store,
  Employee,
  Quotation,
  Booking,
  SiteVisit,
  PropertyType,
  ProjectScope,
} from '../../types/erp';
import { AppUser } from '../../types/auth';
import { formatCompactINR, formatINR, formatDate, formatDateTime, rupeesToPaise, paiseToRupees } from '../../utils/formatters';
import { StatusBadge, Modal, StatCard } from '../common/UIComponents';
import { saveLead, saveLeadActivity, deleteRecord } from '../../services/erpDataService';
import { auth } from '../../firebase/config';

// 8 Workflow Stages + 4 Terminal Statuses
export const STAGE_FLOW: { stage: LeadStage; label: string; terminal?: boolean; color: string }[] = [
  { stage: 'new', label: 'New', color: 'bg-blue-100 text-blue-800 border-blue-200' },
  { stage: 'contacted', label: 'Contacted', color: 'bg-indigo-100 text-indigo-800 border-indigo-200' },
  { stage: 'qualified', label: 'Qualified', color: 'bg-sky-100 text-sky-800 border-sky-200' },
  { stage: 'site_visit_scheduled', label: 'Site Visit Scheduled', color: 'bg-amber-100 text-amber-800 border-amber-200' },
  { stage: 'design_in_progress', label: 'Design in Progress', color: 'bg-purple-100 text-purple-800 border-purple-200' },
  { stage: 'quotation_sent', label: 'Quotation Sent', color: 'bg-cyan-100 text-cyan-800 border-cyan-200' },
  { stage: 'negotiation', label: 'Negotiation', color: 'bg-orange-100 text-orange-800 border-orange-200' },
  { stage: 'booked', label: 'Booked (Won)', color: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  { stage: 'lost', label: 'Lost', terminal: true, color: 'bg-rose-100 text-rose-800 border-rose-200' },
  { stage: 'not_interested', label: 'Not Interested', terminal: true, color: 'bg-slate-100 text-slate-700 border-slate-200' },
  { stage: 'duplicate', label: 'Duplicate', terminal: true, color: 'bg-yellow-100 text-yellow-800 border-yellow-200' },
  { stage: 'on_hold', label: 'On Hold', terminal: true, color: 'bg-zinc-100 text-zinc-700 border-zinc-200' },
];

export const STANDARD_LEAD_SOURCES = [
  'Online Leads',
  'Walk-in',
  'Architects',
  'Distribution',
  'Referral',
  'Channel Partners',
  'Website Consultation Form',
  'Instagram / Meta Ads',
  'Google Search',
  'Other',
];

export const PREDEFINED_LOST_REASONS = [
  'Budget Constraint / Expected Cheaper',
  'Selected Competitor (Livspace/HomeLane/Local Carpentry)',
  'Possession Delayed / Project Put on Hold',
  'Scope Mismatch / Only Need Loose Furniture',
  'Location Outside Serviceable Radius',
  'Client Unreachable / Ghosted after BOQ',
  'Timeline Constraint / Factory Lead Time Too Long',
  'Other',
];

export type ConversionFormulaType = 'total_inquiries' | 'qualified_funnel' | 'closed_decisions';

interface LeadsViewProps {
  leads: Lead[];
  stores: Store[];
  employees?: Employee[];
  leadActivities?: LeadActivity[];
  quotations?: Quotation[];
  bookings?: Booking[];
  siteVisits?: SiteVisit[];
  currentUser?: AppUser | null;
  selectedStoreId: string;
  onScheduleSiteVisit: (lead: Lead) => void;
  onCreateQuotation: (lead: Lead) => void;
}

export function LeadsView({
  leads,
  stores,
  employees = [],
  leadActivities = [],
  quotations = [],
  bookings = [],
  siteVisits = [],
  currentUser,
  selectedStoreId,
  onScheduleSiteVisit,
  onCreateQuotation,
}: LeadsViewProps) {
  // Navigation & Filter States
  const [searchTerm, setSearchTerm] = useState('');
  const [stageFilter, setStageFilter] = useState<string>('all');
  const [storeFilter, setStoreFilter] = useState<string>(selectedStoreId || 'all');
  const [employeeFilter, setEmployeeFilter] = useState<string>('all');
  const [sourceFilter, setSourceFilter] = useState<string>('all');
  const [followUpFilter, setFollowUpFilter] = useState<'all' | 'overdue' | 'due_today' | 'upcoming'>('all');
  const [viewMode, setViewMode] = useState<'table' | 'kanban'>('table');

  // Performance Funnel Configuration
  const [conversionFormula, setConversionFormula] = useState<ConversionFormulaType>('total_inquiries');
  const [targetConversionPct, setTargetConversionPct] = useState<number>(25); // 25% default target
  const [showFormulaModal, setShowFormulaModal] = useState(false);

  // Modals
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingLead, setEditingLead] = useState<Lead | null>(null);
  const [isDetailDrawerOpen, setIsDetailDrawerOpen] = useState(false);
  const [activeLead, setActiveLead] = useState<Lead | null>(null);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isLostReasonModalOpen, setIsLostReasonModalOpen] = useState(false);
  const [pendingLostLead, setPendingLostLead] = useState<Lead | null>(null);
  const [selectedLostReason, setSelectedLostReason] = useState(PREDEFINED_LOST_REASONS[0]);
  const [customLostNote, setCustomLostNote] = useState('');

  // Form Fields
  const [leadCode, setLeadCode] = useState('');
  const [dateReceived, setDateReceived] = useState('');
  const [clientName, setClientName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [city, setCity] = useState('Bengaluru');
  const [propertyLocation, setPropertyLocation] = useState('');
  const [propertyType, setPropertyType] = useState<PropertyType>('3BHK');
  const [requirement, setRequirement] = useState<'kitchen' | 'wardrobe' | 'full_home' | 'other'>('full_home');
  const [budgetRupees, setBudgetRupees] = useState('1800000');
  const [source, setSource] = useState('Online Leads');
  const [partnerOrArchitectName, setPartnerOrArchitectName] = useState('');
  const [assignedTo, setAssignedTo] = useState('');
  const [assignedDesignerId, setAssignedDesignerId] = useState('');
  const [storeId, setStoreId] = useState(selectedStoreId !== 'all' ? selectedStoreId : stores[0]?.id || '');
  const [priority, setPriority] = useState<'low' | 'medium' | 'high' | 'urgent'>('medium');
  const [stage, setStage] = useState<LeadStage>('new');
  const [nextFollowUpDate, setNextFollowUpDate] = useState('');
  const [remarks, setRemarks] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Activity Log Drawer Form
  const [activityType, setActivityType] = useState<LeadActivity['type']>('call');
  const [activityTitle, setActivityTitle] = useState('');
  const [activityDescription, setActivityDescription] = useState('');
  const [activityNextAction, setActivityNextAction] = useState('');
  const [activityNextFollowUp, setActivityNextFollowUp] = useState('');
  const [isSavingActivity, setIsSavingActivity] = useState(false);

  // Bulk CSV Import State
  const [csvText, setCsvText] = useState('');
  const [importErrors, setImportErrors] = useState<string[]>([]);
  const [importSuccessCount, setImportSuccessCount] = useState(0);
  const [isImporting, setIsImporting] = useState(false);

  // Synchronize storeFilter with selectedStoreId from parent
  React.useEffect(() => {
    if (selectedStoreId && selectedStoreId !== 'all') {
      setStoreFilter(selectedStoreId);
    }
  }, [selectedStoreId]);

  // Keep activeLead in sync with real-time leads
  React.useEffect(() => {
    if (activeLead) {
      const match = leads.find((l) => l.id === activeLead.id);
      if (match) setActiveLead(match);
    }
  }, [leads]);

  const todayStr = useMemo(() => new Date().toISOString().split('T')[0], []);

  // Helper: Lead Ageing (Days since received / created)
  const getLeadAgeDays = (l: Lead): number => {
    try {
      const refDate = l.dateReceived || l.createdAt;
      const d = new Date(refDate);
      const diffMs = Date.now() - d.getTime();
      return Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
    } catch {
      return 0;
    }
  };

  // Helper: Check if follow-up is overdue
  const isOverdueFollowUp = (l: Lead): boolean => {
    if (['booked', 'won', 'lost', 'not_interested', 'duplicate'].includes(l.stage)) return false;
    const followUp = l.nextFollowUpDate || l.followUpDate;
    if (!followUp) return false;
    return followUp < todayStr;
  };

  // Helper: Check if follow-up is due today
  const isDueTodayFollowUp = (l: Lead): boolean => {
    if (['booked', 'won', 'lost', 'not_interested', 'duplicate'].includes(l.stage)) return false;
    const followUp = l.nextFollowUpDate || l.followUpDate;
    return followUp === todayStr;
  };

  // Duplicate Check against existing leads
  const findExistingDuplicate = (checkPhone: string, checkEmail?: string, excludeLeadId?: string): Lead | undefined => {
    const cleanPhone = checkPhone.replace(/[^0-9]/g, '').slice(-10);
    if (!cleanPhone && !checkEmail) return undefined;

    return leads.find((l) => {
      if (excludeLeadId && l.id === excludeLeadId) return false;
      const lClean = l.phone.replace(/[^0-9]/g, '').slice(-10);
      if (cleanPhone && lClean && lClean === cleanPhone) return true;
      if (checkEmail && l.email && checkEmail.trim().toLowerCase() === l.email.trim().toLowerCase()) return true;
      return false;
    });
  };

  // Open Create Modal
  const openCreateModal = () => {
    setEditingLead(null);
    const seq = leads.length + 101;
    const year = new Date().getFullYear();
    setLeadCode(`EL-LD-${year}-${seq}`);
    setDateReceived(todayStr);
    setClientName('');
    setPhone('');
    setEmail('');
    setCity('Bengaluru');
    setPropertyLocation('');
    setPropertyType('3BHK');
    setRequirement('full_home');
    setBudgetRupees('1800000');
    setSource('Online Leads');
    setPartnerOrArchitectName('');
    setAssignedTo(employees[0]?.id || '');
    setAssignedDesignerId(employees.find((e) => e.department === 'Design' || e.role === 'interior_designer')?.id || '');
    setStoreId(selectedStoreId !== 'all' ? selectedStoreId : stores[0]?.id || '');
    setPriority('medium');
    setStage('new');
    setNextFollowUpDate(todayStr);
    setRemarks('');
    setIsModalOpen(true);
  };

  // Open Edit Modal
  const openEditModal = (l: Lead) => {
    setEditingLead(l);
    setLeadCode(l.leadId || `EL-LD-${l.id.slice(-4)}`);
    setDateReceived(l.dateReceived || l.createdAt.split('T')[0]);
    setClientName(l.clientName);
    setPhone(l.phone);
    setEmail(l.email || '');
    setCity(l.city || 'Bengaluru');
    setPropertyLocation(l.propertyLocation || '');
    setPropertyType(l.propertyType || '3BHK');
    setRequirement(
      ['kitchen', 'wardrobe', 'full_home'].includes(l.requirement as string)
        ? (l.requirement as any)
        : l.projectType === 'modular_kitchen'
        ? 'kitchen'
        : l.projectType === 'wardrobes'
        ? 'wardrobe'
        : 'full_home'
    );
    setBudgetRupees(String((l.budgetRangePaise || 0) / 100));
    setSource(l.source || 'Online Leads');
    setPartnerOrArchitectName(l.partnerOrArchitectName || '');
    setAssignedTo(l.assignedTo || '');
    setAssignedDesignerId(l.assignedDesignerId || '');
    setStoreId(l.storeId);
    setPriority(l.priority || 'medium');
    setStage(l.stage);
    setNextFollowUpDate(l.nextFollowUpDate || l.followUpDate || '');
    setRemarks(l.remarks || l.notes || '');
    setIsModalOpen(true);
  };

  // Open Detail / Activity Drawer
  const openDetailDrawer = (lead: Lead) => {
    setActiveLead(lead);
    setActivityTitle('');
    setActivityDescription('');
    setActivityNextAction('');
    setActivityNextFollowUp(todayStr);
    setIsDetailDrawerOpen(true);
  };

  // Save Lead (Create or Edit) with Duplicate Prevention
  const handleSaveLead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientName.trim() || !phone.trim() || !storeId) {
      alert('Customer Name, Mobile Number, and Experience Centre are required.');
      return;
    }

    // Duplicate Check Warning
    const dup = findExistingDuplicate(phone, email, editingLead?.id);
    if (dup && !editingLead) {
      const proceed = confirm(
        `Duplicate Lead Alert: A client with mobile ${phone} already exists (${dup.clientName}, ID: ${dup.leadId || dup.id}). Do you still want to proceed?`
      );
      if (!proceed) return;
    }

    setIsSaving(true);
    try {
      const now = new Date().toISOString();
      const userEmail = auth.currentUser?.email || 'admin@elaraliving.in';
      const budgetPaise = rupeesToPaise(budgetRupees);

      const assignedEmp = employees.find((e) => e.id === assignedTo);
      const assignedDesigner = employees.find((e) => e.id === assignedDesignerId);

      // Project scope mapping
      let scope: ProjectScope = 'full_home_interior';
      if (requirement === 'kitchen') scope = 'modular_kitchen';
      else if (requirement === 'wardrobe') scope = 'wardrobes';

      if (editingLead) {
        const updated: Lead = {
          ...editingLead,
          leadId: leadCode.trim(),
          dateReceived,
          clientName: clientName.trim(),
          phone: phone.trim(),
          email: email.trim().toLowerCase() || undefined,
          city: city.trim(),
          propertyLocation: propertyLocation.trim() || undefined,
          propertyType,
          requirement,
          projectType: scope,
          budgetRangePaise: budgetPaise,
          source,
          partnerOrArchitectName: partnerOrArchitectName.trim() || undefined,
          stage,
          storeId,
          assignedTo: assignedTo || undefined,
          assignedToName: assignedEmp?.fullName || undefined,
          assignedDesignerId: assignedDesignerId || undefined,
          assignedDesignerName: assignedDesigner?.fullName || undefined,
          priority,
          nextFollowUpDate: nextFollowUpDate || undefined,
          followUpDate: nextFollowUpDate || undefined,
          remarks: remarks.trim() || undefined,
          notes: remarks.trim() || undefined,
          updatedAt: now,
        };
        await saveLead(updated, false);

        // If assignment changed, record automated activity
        if (editingLead.assignedTo !== assignedTo || editingLead.assignedDesignerId !== assignedDesignerId) {
          const actId = `act_${Date.now()}`;
          const assignAct: LeadActivity = {
            id: actId,
            leadId: editingLead.id,
            leadName: clientName.trim(),
            storeId,
            type: 'note',
            title: 'Lead Reassigned',
            description: `Assigned consultant updated to ${assignedEmp?.fullName || 'Unassigned'}, Designer to ${assignedDesigner?.fullName || 'Unassigned'}.`,
            performedBy: auth.currentUser?.displayName || userEmail,
            performedByEmail: userEmail,
            date: now.split('T')[0],
            createdAt: now,
            updatedAt: now,
            createdBy: userEmail,
          };
          await saveLeadActivity(assignAct);
        }
      } else {
        const newId = `lead_${Date.now()}`;
        const newLead: Lead = {
          id: newId,
          leadId: leadCode.trim() || `EL-LD-${Date.now().toString().slice(-4)}`,
          dateReceived: dateReceived || todayStr,
          clientName: clientName.trim(),
          phone: phone.trim(),
          email: email.trim().toLowerCase() || undefined,
          city: city.trim(),
          propertyLocation: propertyLocation.trim() || undefined,
          propertyType,
          requirement,
          projectType: scope,
          budgetRangePaise: budgetPaise,
          source,
          partnerOrArchitectName: partnerOrArchitectName.trim() || undefined,
          stage,
          storeId,
          assignedTo: assignedTo || undefined,
          assignedToName: assignedEmp?.fullName || undefined,
          assignedDesignerId: assignedDesignerId || undefined,
          assignedDesignerName: assignedDesigner?.fullName || undefined,
          priority,
          nextFollowUpDate: nextFollowUpDate || undefined,
          followUpDate: nextFollowUpDate || undefined,
          remarks: remarks.trim() || undefined,
          notes: remarks.trim() || undefined,
          createdAt: now,
          updatedAt: now,
          createdBy: userEmail,
        };
        await saveLead(newLead, true);

        // Log initial intake activity
        const actId = `act_${Date.now()}`;
        const initAct: LeadActivity = {
          id: actId,
          leadId: newId,
          leadName: clientName.trim(),
          storeId,
          type: 'note',
          title: 'Lead Inquiry Created',
          description: `Intake logged via ${source}. Budget estimate: ${formatINR(budgetPaise)}. Requirement: ${requirement}.`,
          performedBy: auth.currentUser?.displayName || userEmail,
          performedByEmail: userEmail,
          nextAction: 'Initial Discovery Call',
          nextFollowUpDate: nextFollowUpDate || todayStr,
          date: now.split('T')[0],
          createdAt: now,
          updatedAt: now,
          createdBy: userEmail,
        };
        await saveLeadActivity(initAct);
      }
      setIsModalOpen(false);
    } catch (err: any) {
      alert(`Error saving lead: ${err.message}`);
    } finally {
      setIsSaving(false);
    }
  };

  // Change Stage with Terminal Lost Prompt
  const handleStageSelect = async (lead: Lead, newStage: LeadStage) => {
    if (newStage === 'lost' || newStage === 'not_interested') {
      setPendingLostLead(lead);
      setSelectedLostReason(PREDEFINED_LOST_REASONS[0]);
      setCustomLostNote('');
      setIsLostReasonModalOpen(true);
      return;
    }
    await applyStageUpdate(lead, newStage);
  };

  // Apply Stage Update directly
  const applyStageUpdate = async (lead: Lead, newStage: LeadStage, lostReasonText?: string) => {
    try {
      const now = new Date().toISOString();
      const userEmail = auth.currentUser?.email || 'admin@elaraliving.in';

      const updated: Lead = {
        ...lead,
        stage: newStage,
        lostReason: lostReasonText || lead.lostReason,
        lastContactedAt: now,
        updatedAt: now,
      };
      await saveLead(updated, false);

      // Log activity
      const actId = `act_${Date.now()}`;
      const stageAct: LeadActivity = {
        id: actId,
        leadId: lead.id,
        leadName: lead.clientName,
        storeId: lead.storeId,
        type: 'status_change',
        title: `Status Changed to ${newStage.toUpperCase().replace(/_/g, ' ')}`,
        description: lostReasonText
          ? `Stage marked as ${newStage}. Reason: ${lostReasonText}`
          : `Lead status updated to ${newStage.replace(/_/g, ' ')}.`,
        performedBy: auth.currentUser?.displayName || userEmail,
        performedByEmail: userEmail,
        date: now.split('T')[0],
        createdAt: now,
        updatedAt: now,
        createdBy: userEmail,
      };
      await saveLeadActivity(stageAct);
    } catch (err: any) {
      alert(`Failed to update status: ${err.message}`);
    }
  };

  // Confirm Lost Reason
  const handleConfirmLostReason = async () => {
    if (!pendingLostLead) return;
    const finalReason = selectedLostReason === 'Other' && customLostNote.trim()
      ? customLostNote.trim()
      : selectedLostReason;

    await applyStageUpdate(pendingLostLead, 'lost', finalReason);
    setIsLostReasonModalOpen(false);
    setPendingLostLead(null);
  };

  // Add Follow-up Activity (Immutable History)
  const handleLogActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeLead) return;
    if (!activityTitle.trim()) {
      alert('Activity summary is required.');
      return;
    }

    setIsSavingActivity(true);
    try {
      const now = new Date().toISOString();
      const userEmail = auth.currentUser?.email || 'admin@elaraliving.in';
      const userName = auth.currentUser?.displayName || userEmail;

      const actId = `act_${Date.now()}`;
      const newAct: LeadActivity = {
        id: actId,
        leadId: activeLead.id,
        leadName: activeLead.clientName,
        storeId: activeLead.storeId,
        type: activityType,
        title: activityTitle.trim(),
        description: activityDescription.trim(),
        performedBy: userName,
        performedByEmail: userEmail,
        nextAction: activityNextAction.trim() || undefined,
        nextFollowUpDate: activityNextFollowUp || undefined,
        date: now.split('T')[0],
        createdAt: now,
        updatedAt: now,
        createdBy: userEmail,
      };

      // 1. Save Activity (Historical write-once)
      await saveLeadActivity(newAct);

      // 2. Update Lead's last contacted timestamp & next follow-up date
      const updatedLead: Lead = {
        ...activeLead,
        lastContactedAt: now,
        nextFollowUpDate: activityNextFollowUp || activeLead.nextFollowUpDate,
        followUpDate: activityNextFollowUp || activeLead.nextFollowUpDate,
        updatedAt: now,
      };
      await saveLead(updatedLead, false);

      setActivityTitle('');
      setActivityDescription('');
      setActivityNextAction('');
    } catch (err: any) {
      alert(`Failed to log activity: ${err.message}`);
    } finally {
      setIsSavingActivity(false);
    }
  };

  // Bulk CSV Import Processor
  const handleProcessCsvImport = async () => {
    if (!csvText.trim()) {
      alert('Please paste or upload valid CSV content.');
      return;
    }

    setIsImporting(true);
    setImportErrors([]);
    setImportSuccessCount(0);

    const lines = csvText.split('\n').map((l) => l.trim()).filter((l) => l.length > 0);
    if (lines.length <= 1) {
      setImportErrors(['CSV must contain a header row and at least one data row.']);
      setIsImporting(false);
      return;
    }

    const headers = lines[0].split(',').map((h) => h.trim().toLowerCase().replace(/['"]/g, ''));
    const rows = lines.slice(1);
    const errors: string[] = [];
    let count = 0;
    const now = new Date().toISOString();
    const userEmail = auth.currentUser?.email || 'import@elaraliving.in';

    for (let i = 0; i < rows.length; i++) {
      const line = rows[i];
      const cols = line.split(',').map((c) => c.trim().replace(/^["']|["']$/g, ''));
      const rowNum = i + 2;

      // Extract field by index or fallback
      const nameIndex = headers.findIndex((h) => h.includes('name') || h.includes('client'));
      const phoneIndex = headers.findIndex((h) => h.includes('phone') || h.includes('mobile'));
      const emailIndex = headers.findIndex((h) => h.includes('email'));
      const cityIndex = headers.findIndex((h) => h.includes('city'));
      const reqIndex = headers.findIndex((h) => h.includes('require') || h.includes('scope') || h.includes('type'));
      const budgetIndex = headers.findIndex((h) => h.includes('budget') || h.includes('value'));
      const sourceIndex = headers.findIndex((h) => h.includes('source'));

      const clientName = nameIndex >= 0 ? cols[nameIndex] : cols[0];
      const phone = phoneIndex >= 0 ? cols[phoneIndex] : cols[1];
      const email = emailIndex >= 0 ? cols[emailIndex] : '';
      const city = cityIndex >= 0 ? cols[cityIndex] : 'Bengaluru';
      const requirement = reqIndex >= 0 ? cols[reqIndex] : 'full_home';
      const budgetStr = budgetIndex >= 0 ? cols[budgetIndex] : '1500000';
      const sourceVal = sourceIndex >= 0 ? cols[sourceIndex] : 'Online Leads';

      if (!clientName || !phone) {
        errors.push(`Row ${rowNum}: Name and Phone are required.`);
        continue;
      }

      // Check duplicates
      const dup = findExistingDuplicate(phone, email);
      const isDuplicate = !!dup;

      const budgetPaise = rupeesToPaise(budgetStr);
      const leadId = `lead_imp_${Date.now()}_${i}`;

      const leadRecord: Lead = {
        id: leadId,
        leadId: `EL-LD-IMP-${Date.now().toString().slice(-4)}-${i + 1}`,
        dateReceived: todayStr,
        clientName,
        phone,
        email: email || undefined,
        city,
        propertyType: '3BHK',
        requirement,
        projectType: requirement.toLowerCase().includes('kitchen')
          ? 'modular_kitchen'
          : requirement.toLowerCase().includes('wardrobe')
          ? 'wardrobes'
          : 'full_home_interior',
        budgetRangePaise: budgetPaise,
        source: sourceVal,
        stage: isDuplicate ? 'duplicate' : 'new',
        storeId: selectedStoreId !== 'all' ? selectedStoreId : stores[0]?.id || '',
        priority: 'medium',
        nextFollowUpDate: todayStr,
        remarks: isDuplicate ? `Duplicate of existing lead ${dup?.clientName} (${dup?.leadId})` : 'Bulk imported via CSV',
        createdAt: now,
        updatedAt: now,
        createdBy: userEmail,
      };

      try {
        await saveLead(leadRecord, true);
        count++;
      } catch (err: any) {
        errors.push(`Row ${rowNum} (${clientName}): ${err.message}`);
      }
    }

    setImportErrors(errors);
    setImportSuccessCount(count);
    setIsImporting(false);
    if (count > 0 && errors.length === 0) {
      setTimeout(() => setIsImportModalOpen(false), 1500);
    }
  };

  // CSV Template Generator
  const downloadCsvTemplate = () => {
    const csvContent =
      'Client Name,Mobile Number,Email,City,Requirement,Estimated Budget,Lead Source\n' +
      'Vikramaditya Singhania,9886012345,vikram@singhania.com,Bengaluru,full_home,2500000,Architects\n' +
      'Ananya Deshpande,9945033445,ananya.d@gmail.com,Hyderabad,kitchen,1200000,Online Leads\n' +
      'Rohan Malhotra,9811244556,rohan@malhotra.in,Gurgaon,wardrobe,900000,Walk-in';
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'Elara_Living_Leads_Template.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Filter Leads
  const filtered = useMemo(() => {
    return leads.filter((l) => {
      if (storeFilter !== 'all' && l.storeId !== storeFilter) return false;
      if (stageFilter !== 'all' && l.stage !== stageFilter) return false;
      if (sourceFilter !== 'all' && l.source !== sourceFilter) return false;
      if (employeeFilter !== 'all') {
        const matchesAssigned = l.assignedTo === employeeFilter || l.assignedDesignerId === employeeFilter;
        if (!matchesAssigned) return false;
      }
      if (followUpFilter === 'overdue' && !isOverdueFollowUp(l)) return false;
      if (followUpFilter === 'due_today' && !isDueTodayFollowUp(l)) return false;
      if (followUpFilter === 'upcoming') {
        const nextDate = l.nextFollowUpDate || l.followUpDate;
        if (!nextDate || nextDate <= todayStr) return false;
      }

      if (searchTerm) {
        const q = searchTerm.toLowerCase();
        const matchName = l.clientName.toLowerCase().includes(q);
        const matchPhone = l.phone?.toLowerCase().includes(q);
        const matchId = l.leadId?.toLowerCase().includes(q);
        const matchCity = l.city?.toLowerCase().includes(q);
        const matchLoc = l.propertyLocation?.toLowerCase().includes(q);
        const matchPartner = l.partnerOrArchitectName?.toLowerCase().includes(q);
        if (!matchName && !matchPhone && !matchId && !matchCity && !matchLoc && !matchPartner) return false;
      }
      return true;
    });
  }, [leads, storeFilter, stageFilter, sourceFilter, employeeFilter, followUpFilter, searchTerm, todayStr]);

  // Sales Performance Analytics
  const performanceMetrics = useMemo(() => {
    const totalAssigned = leads.filter((l) => storeFilter === 'all' || l.storeId === storeFilter).length;
    const contacted = leads.filter(
      (l) => (storeFilter === 'all' || l.storeId === storeFilter) && l.stage !== 'new'
    ).length;
    const qualified = leads.filter(
      (l) =>
        (storeFilter === 'all' || l.storeId === storeFilter) &&
        !['new', 'contacted', 'duplicate', 'not_interested'].includes(l.stage)
    ).length;
    const siteVisitsDone = siteVisits.filter(
      (v) => (storeFilter === 'all' || v.storeId === storeFilter) && v.status === 'completed'
    ).length;
    const quotesGenerated = quotations.filter(
      (q) => storeFilter === 'all' || q.storeId === storeFilter
    ).length;
    const bookingsWon = bookings.filter(
      (b) => (storeFilter === 'all' || b.storeId === storeFilter) && b.status !== 'cancelled'
    ).length;

    // Configurable Conversion Formula Calculation
    let conversionPct = 0;
    let formulaDescription = '';

    if (conversionFormula === 'total_inquiries') {
      conversionPct = totalAssigned > 0 ? Math.round((bookingsWon / totalAssigned) * 100) : 0;
      formulaDescription = 'Bookings Won (Numerator) ÷ Total Leads Assigned (Denominator)';
    } else if (conversionFormula === 'qualified_funnel') {
      conversionPct = qualified > 0 ? Math.round((bookingsWon / qualified) * 100) : 0;
      formulaDescription = 'Bookings Won (Numerator) ÷ Qualified Inquiries (Denominator)';
    } else if (conversionFormula === 'closed_decisions') {
      const closedDecisions = leads.filter(
        (l) => (storeFilter === 'all' || l.storeId === storeFilter) && ['booked', 'won', 'lost', 'not_interested'].includes(l.stage)
      ).length;
      conversionPct = closedDecisions > 0 ? Math.round((bookingsWon / closedDecisions) * 100) : 0;
      formulaDescription = 'Bookings Won (Numerator) ÷ (Bookings + Lost + Not Interested) (Denominator)';
    }

    const overdueCount = leads.filter((l) => (storeFilter === 'all' || l.storeId === storeFilter) && isOverdueFollowUp(l)).length;
    const dueTodayCount = leads.filter((l) => (storeFilter === 'all' || l.storeId === storeFilter) && isDueTodayFollowUp(l)).length;

    return {
      totalAssigned,
      contacted,
      qualified,
      siteVisitsDone,
      quotesGenerated,
      bookingsWon,
      conversionPct,
      formulaDescription,
      overdueCount,
      dueTodayCount,
    };
  }, [leads, siteVisits, quotations, bookings, storeFilter, conversionFormula, todayStr]);

  // Lead Activities for currently active lead
  const currentLeadActivities = useMemo(() => {
    if (!activeLead) return [];
    return leadActivities.filter((a) => a.leadId === activeLead.id);
  }, [leadActivities, activeLead]);

  return (
    <div className="space-y-6">
      {/* 1. SALES PERFORMANCE & CONVERSION TRACKING BAR */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-amber-600" />
              <h2 className="text-sm font-bold text-slate-900">CRM Sales Funnel &amp; Conversion Performance</h2>
              <button
                onClick={() => setShowFormulaModal(true)}
                className="text-[11px] font-semibold text-amber-700 hover:text-amber-800 flex items-center gap-1 bg-amber-50 px-2 py-0.5 rounded border border-amber-200"
              >
                <span>Formula: {conversionFormula.replace('_', ' ')}</span>
                <HelpCircle className="w-3 h-3" />
              </button>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Target Conversion: <strong>{targetConversionPct}%</strong> (Live Win Rate:{' '}
              <span className={`font-mono font-bold ${performanceMetrics.conversionPct >= targetConversionPct ? 'text-emerald-700' : 'text-amber-700'}`}>
                {performanceMetrics.conversionPct}%
              </span>
              )
            </p>
          </div>

          {/* Quick Alerts Pills */}
          <div className="flex items-center gap-2">
            {performanceMetrics.overdueCount > 0 && (
              <button
                onClick={() => setFollowUpFilter('overdue')}
                className={`text-xs px-2.5 py-1 rounded-lg border font-semibold flex items-center gap-1.5 transition-colors ${
                  followUpFilter === 'overdue'
                    ? 'bg-rose-600 text-white border-rose-600'
                    : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                }`}
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>{performanceMetrics.overdueCount} Overdue Follow-ups</span>
              </button>
            )}

            {performanceMetrics.dueTodayCount > 0 && (
              <button
                onClick={() => setFollowUpFilter('due_today')}
                className={`text-xs px-2.5 py-1 rounded-lg border font-semibold flex items-center gap-1.5 transition-colors ${
                  followUpFilter === 'due_today'
                    ? 'bg-amber-600 text-white border-amber-600'
                    : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>{performanceMetrics.dueTodayCount} Due Today</span>
              </button>
            )}
          </div>
        </div>

        {/* Funnel Metrics Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/60 text-center">
            <span className="text-[10px] uppercase font-bold text-slate-500 block">Assigned</span>
            <span className="text-xl font-black text-slate-900 font-mono">{performanceMetrics.totalAssigned}</span>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/60 text-center">
            <span className="text-[10px] uppercase font-bold text-slate-500 block">Contacted</span>
            <span className="text-xl font-black text-indigo-700 font-mono">{performanceMetrics.contacted}</span>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/60 text-center">
            <span className="text-[10px] uppercase font-bold text-slate-500 block">Qualified</span>
            <span className="text-xl font-black text-sky-700 font-mono">{performanceMetrics.qualified}</span>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/60 text-center">
            <span className="text-[10px] uppercase font-bold text-slate-500 block">Site Surveys</span>
            <span className="text-xl font-black text-amber-700 font-mono">{performanceMetrics.siteVisitsDone}</span>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/60 text-center">
            <span className="text-[10px] uppercase font-bold text-slate-500 block">Quotations</span>
            <span className="text-xl font-black text-cyan-700 font-mono">{performanceMetrics.quotesGenerated}</span>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/60 text-center">
            <span className="text-[10px] uppercase font-bold text-slate-500 block">Booked (Won)</span>
            <span className="text-xl font-black text-emerald-700 font-mono">{performanceMetrics.bookingsWon}</span>
          </div>
          <div className="p-3 rounded-lg bg-amber-50/70 border border-amber-200 text-center">
            <span className="text-[10px] uppercase font-bold text-amber-800 block">Win Rate</span>
            <div className="flex items-center justify-center gap-1 font-mono">
              <span className="text-xl font-black text-amber-900">{performanceMetrics.conversionPct}%</span>
              <span className="text-[10px] text-amber-700">/ {targetConversionPct}%</span>
            </div>
          </div>
        </div>
      </div>

      {/* 2. SEARCH, FILTERS & ACTION CONTROLS */}
      <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs space-y-3">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1">
            {/* Search */}
            <div className="relative min-w-[220px] flex-1 sm:flex-initial">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search by client, mobile, Lead ID, city, architect..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden focus:border-amber-500 font-medium"
              />
            </div>

            {/* Workflow Stage Filter */}
            <select
              value={stageFilter}
              onChange={(e) => setStageFilter(e.target.value)}
              aria-label="Filter leads by stage"
              className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-hidden text-slate-700 font-medium"
            >
              <option value="all">All Workflow Stages</option>
              {STAGE_FLOW.map((s) => (
                <option key={s.stage} value={s.stage}>
                  {s.label}
                </option>
              ))}
            </select>

            {/* Store Filter */}
            <select
              value={storeFilter}
              onChange={(e) => setStoreFilter(e.target.value)}
              aria-label="Filter leads by experience centre"
              className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-hidden text-slate-700 font-medium"
            >
              <option value="all">All Experience Centres</option>
              {stores.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.city})
                </option>
              ))}
            </select>

            {/* Lead Source Filter */}
            <select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              aria-label="Filter leads by source"
              className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-hidden text-slate-700 font-medium"
            >
              <option value="all">All Lead Sources</option>
              {STANDARD_LEAD_SOURCES.map((src) => (
                <option key={src} value={src}>
                  {src}
                </option>
              ))}
            </select>

            {/* Employee Filter */}
            <select
              value={employeeFilter}
              onChange={(e) => setEmployeeFilter(e.target.value)}
              aria-label="Filter leads by employee"
              className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-hidden text-slate-700 font-medium"
            >
              <option value="all">All Team Members</option>
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.fullName}
                </option>
              ))}
            </select>

            {/* View Mode Toggle */}
            <div className="flex items-center rounded-lg border border-slate-200 p-0.5 bg-slate-50">
              <button
                onClick={() => setViewMode('table')}
                className={`px-2 py-1 text-xs rounded font-medium transition-colors ${
                  viewMode === 'table' ? 'bg-white shadow-xs text-slate-900 font-bold' : 'text-slate-500'
                }`}
              >
                Table View
              </button>
              <button
                onClick={() => setViewMode('kanban')}
                className={`px-2 py-1 text-xs rounded font-medium transition-colors ${
                  viewMode === 'kanban' ? 'bg-white shadow-xs text-slate-900 font-bold' : 'text-slate-500'
                }`}
              >
                Kanban Funnel
              </button>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setIsImportModalOpen(true)}
              className="flex items-center gap-1.5 px-3 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg transition-colors"
            >
              <Upload className="w-3.5 h-3.5 text-slate-500" />
              <span>Bulk CSV Import</span>
            </button>

            <button
              onClick={openCreateModal}
              className="flex items-center gap-1.5 px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-lg transition-colors shadow-xs"
            >
              <Plus className="w-4 h-4" />
              <span>New Lead Inquiry</span>
            </button>
          </div>
        </div>
      </div>

      {/* 3. LEADS ROSTER DISPLAY (TABLE OR KANBAN) */}
      {filtered.length === 0 ? (
        <div className="bg-white p-12 text-center text-slate-400 rounded-xl border border-slate-200 text-xs">
          No leads found matching your criteria. Adjust your filters or click &quot;New Lead Inquiry&quot;.
        </div>
      ) : viewMode === 'table' ? (
        <div className="bg-white rounded-xl border border-slate-200/90 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-700 border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 text-[10px] uppercase tracking-wider font-bold">
                <tr>
                  <th className="py-3 px-4">Lead ID &amp; Customer</th>
                  <th className="py-3 px-3">City &amp; Location</th>
                  <th className="py-3 px-3">Scope &amp; Requirement</th>
                  <th className="py-3 px-3 text-right">Budget (₹)</th>
                  <th className="py-3 px-3">Status Workflow</th>
                  <th className="py-3 px-3">Assigned Staff</th>
                  <th className="py-3 px-3">Next Follow-up</th>
                  <th className="py-3 px-3 text-center">Ageing</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {filtered.map((lead) => {
                  const store = stores.find((s) => s.id === lead.storeId);
                  const isOverdue = isOverdueFollowUp(lead);
                  const isDueToday = isDueTodayFollowUp(lead);
                  const ageDays = getLeadAgeDays(lead);
                  const assignedEmp = employees.find((e) => e.id === lead.assignedTo);
                  const assignedDesigner = employees.find((e) => e.id === lead.assignedDesignerId);

                  return (
                    <tr
                      key={lead.id}
                      className={`hover:bg-slate-50/80 transition-colors ${isOverdue ? 'bg-rose-50/20' : ''}`}
                    >
                      {/* Customer & ID */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => openDetailDrawer(lead)}
                            className="font-bold text-slate-900 hover:text-amber-700 text-left transition-colors"
                          >
                            {lead.clientName}
                          </button>
                          <span className="font-mono text-[9px] text-amber-800 bg-amber-50 border border-amber-200 px-1 py-0.2 rounded font-bold">
                            {lead.leadId || 'EL-LD-TBD'}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono mt-0.5 flex items-center gap-2">
                          <span>{lead.phone}</span>
                          {lead.email && <span>• {lead.email}</span>}
                        </div>
                        <div className="text-[10px] text-slate-400 mt-0.5">
                          Source: <strong>{lead.source}</strong>
                          {lead.partnerOrArchitectName && ` • Arch: ${lead.partnerOrArchitectName}`}
                        </div>
                      </td>

                      {/* Location & Property */}
                      <td className="py-3.5 px-3">
                        <div className="font-semibold text-slate-800">{lead.city || store?.city || 'Bengaluru'}</div>
                        <div className="text-[10px] text-slate-500 truncate max-w-[150px]">
                          {lead.propertyLocation || lead.propertyType}
                        </div>
                      </td>

                      {/* Scope & Requirement */}
                      <td className="py-3.5 px-3">
                        <div className="font-semibold text-slate-800 capitalize">
                          {lead.requirement || lead.projectType.replace(/_/g, ' ')}
                        </div>
                        <div className="text-[10px] text-slate-500">{lead.propertyType}</div>
                      </td>

                      {/* Budget */}
                      <td className="py-3.5 px-3 text-right font-mono font-bold text-slate-900">
                        {formatINR(lead.budgetRangePaise)}
                      </td>

                      {/* Status Workflow Selector */}
                      <td className="py-3.5 px-3">
                        <select
                          value={lead.stage}
                          onChange={(e) => handleStageSelect(lead, e.target.value as LeadStage)}
                          aria-label={`Change status for ${lead.clientName}`}
                          className="text-xs bg-slate-50 border border-slate-200 rounded-md px-2 py-1 focus:outline-hidden font-semibold text-slate-800 capitalize"
                        >
                          {STAGE_FLOW.map((s) => (
                            <option key={s.stage} value={s.stage}>
                              {s.label}
                            </option>
                          ))}
                        </select>
                        {lead.lostReason && (
                          <div className="text-[10px] text-rose-700 truncate max-w-[140px] mt-0.5">
                            Reason: {lead.lostReason}
                          </div>
                        )}
                      </td>

                      {/* Assigned Staff */}
                      <td className="py-3.5 px-3">
                        <div className="text-slate-800 font-medium">
                          {lead.assignedToName || assignedEmp?.fullName || 'Unassigned'}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          Des: {lead.assignedDesignerName || assignedDesigner?.fullName || 'Not assigned'}
                        </div>
                      </td>

                      {/* Next Follow-up & Alert */}
                      <td className="py-3.5 px-3 font-mono text-[11px]">
                        <div className="flex items-center gap-1.5">
                          {isOverdue && <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />}
                          {isDueToday && <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />}
                          <span
                            className={
                              isOverdue
                                ? 'text-rose-700 font-bold'
                                : isDueToday
                                ? 'text-amber-800 font-bold'
                                : 'text-slate-700'
                            }
                          >
                            {lead.nextFollowUpDate || lead.followUpDate ? formatDate(lead.nextFollowUpDate || lead.followUpDate) : 'Not scheduled'}
                          </span>
                        </div>
                        {isOverdue && (
                          <span className="text-[9px] font-bold text-rose-700 uppercase block tracking-wider">
                            Overdue!
                          </span>
                        )}
                        {isDueToday && (
                          <span className="text-[9px] font-bold text-amber-700 uppercase block tracking-wider">
                            Due Today
                          </span>
                        )}
                      </td>

                      {/* Ageing */}
                      <td className="py-3.5 px-3 text-center">
                        <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-bold font-mono bg-slate-100 text-slate-700">
                          {ageDays}d
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          {/* Activity Drawer */}
                          <button
                            onClick={() => openDetailDrawer(lead)}
                            title="Open Activity Timeline & Call Notes"
                            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors"
                          >
                            <Activity className="w-3.5 h-3.5" />
                          </button>
                          {/* Schedule Visit */}
                          <button
                            onClick={() => onScheduleSiteVisit(lead)}
                            title="Schedule Architectural Site Survey"
                            className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-md transition-colors"
                          >
                            <Calendar className="w-3.5 h-3.5" />
                          </button>
                          {/* Create Quote */}
                          <button
                            onClick={() => onCreateQuotation(lead)}
                            title="Generate Custom BOQ Quotation"
                            className="p-1.5 text-amber-700 hover:bg-amber-50 rounded-md transition-colors"
                          >
                            <FileSpreadsheet className="w-3.5 h-3.5" />
                          </button>
                          {/* Edit */}
                          <button
                            onClick={() => openEditModal(lead)}
                            title="Edit Lead Record"
                            className="p-1.5 text-slate-500 hover:bg-slate-100 rounded-md transition-colors"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Kanban Funnel View */
        <div className="grid grid-cols-1 md:grid-cols-4 lg:grid-cols-8 gap-3 overflow-x-auto pb-4">
          {STAGE_FLOW.slice(0, 8).map((column) => {
            const colLeads = filtered.filter((l) => l.stage === column.stage);
            const colValue = colLeads.reduce((sum, l) => sum + (l.budgetRangePaise || 0), 0);

            return (
              <div
                key={column.stage}
                className="bg-slate-100/70 rounded-xl p-3 border border-slate-200/80 flex flex-col min-w-[200px]"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="font-bold text-xs text-slate-800">{column.label}</span>
                  <span className="text-[10px] font-bold font-mono px-1.5 py-0.5 rounded-full bg-white text-slate-700 shadow-2xs">
                    {colLeads.length}
                  </span>
                </div>
                <div className="text-[10px] text-slate-500 font-mono mb-3">
                  {formatCompactINR(colValue)}
                </div>

                <div className="space-y-2 flex-1">
                  {colLeads.map((lead) => (
                    <div
                      key={lead.id}
                      onClick={() => openDetailDrawer(lead)}
                      className="bg-white p-3 rounded-lg border border-slate-200/90 shadow-2xs space-y-1.5 cursor-pointer hover:border-amber-500 transition-colors"
                    >
                      <div className="font-bold text-xs text-slate-900 leading-tight">
                        {lead.clientName}
                      </div>
                      <div className="text-[10px] text-slate-500 flex items-center justify-between font-mono">
                        <span>{formatCompactINR(lead.budgetRangePaise)}</span>
                        <span className="text-slate-400">{getLeadAgeDays(lead)}d</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 4. ACTIVITY TIMELINE & INTERACTION NOTES DRAWER */}
      {isDetailDrawerOpen && activeLead && (
        <div className="fixed inset-0 z-50 overflow-hidden bg-slate-950/40 backdrop-blur-xs flex justify-end">
          <div className="w-full max-w-xl bg-white h-full shadow-2xl flex flex-col justify-between overflow-y-auto">
            {/* Drawer Header */}
            <div className="p-5 border-b border-slate-200 bg-slate-50/80 sticky top-0 z-10 flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[10px] text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded font-bold">
                    {activeLead.leadId || 'EL-LD-TBD'}
                  </span>
                  <span className="text-xs font-semibold text-slate-500">
                    Age: {getLeadAgeDays(activeLead)} days
                  </span>
                </div>
                <h3 className="text-base font-bold text-slate-900 mt-1">{activeLead.clientName}</h3>
                <p className="text-xs text-slate-500 font-mono">
                  {activeLead.phone} • {activeLead.email || 'No email provided'} • {activeLead.city || 'Bengaluru'}
                </p>
              </div>
              <button
                onClick={() => setIsDetailDrawerOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-900 rounded-lg hover:bg-slate-200 text-sm font-bold"
              >
                ✕
              </button>
            </div>

            {/* Drawer Body */}
            <div className="p-5 space-y-6 flex-1">
              {/* Quick Details Grid */}
              <div className="grid grid-cols-2 gap-3 p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs">
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase block">Estimated Value</span>
                  <span className="font-mono font-bold text-slate-900">{formatINR(activeLead.budgetRangePaise)}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase block">Scope Requirement</span>
                  <span className="font-bold text-slate-900 capitalize">
                    {activeLead.requirement || activeLead.projectType.replace(/_/g, ' ')}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase block">Assigned Consultant</span>
                  <span className="font-medium text-slate-900">{activeLead.assignedToName || 'Unassigned'}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase block">Next Follow-up</span>
                  <span className="font-mono font-bold text-amber-800">
                    {activeLead.nextFollowUpDate ? formatDate(activeLead.nextFollowUpDate) : 'Not scheduled'}
                  </span>
                </div>
              </div>

              {/* Log New Follow-up / Interaction Form */}
              <div className="bg-amber-50/50 p-4 rounded-xl border border-amber-200 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                    <Activity className="w-4 h-4 text-amber-700" />
                    <span>Record Follow-up / Interaction Note</span>
                  </h4>
                  <span className="text-[10px] text-slate-500 font-mono">Immutable History</span>
                </div>

                <form onSubmit={handleLogActivity} className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">Activity Type *</label>
                      <select
                        value={activityType}
                        onChange={(e) => setActivityType(e.target.value as any)}
                        aria-label="Activity interaction type"
                        className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-hidden font-medium"
                      >
                        <option value="call">Phone Call</option>
                        <option value="meeting">In-Store / Online Meeting</option>
                        <option value="whatsapp">WhatsApp Conversation</option>
                        <option value="site_visit">Site Survey &amp; Measurements</option>
                        <option value="note">Internal Architectural Note</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Next Action Date
                      </label>
                      <input
                        type="date"
                        value={activityNextFollowUp}
                        onChange={(e) => setActivityNextFollowUp(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-hidden font-mono"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Activity Summary / Title *
                    </label>
                    <input
                      type="text"
                      required
                      value={activityTitle}
                      onChange={(e) => setActivityTitle(e.target.value)}
                      placeholder="e.g. Discussed island modular layout & Blum servo-drive options"
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-hidden"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Detailed Discussion Notes
                    </label>
                    <textarea
                      rows={2}
                      value={activityDescription}
                      onChange={(e) => setActivityDescription(e.target.value)}
                      placeholder="Client prefers acrylic high-gloss shutters for base units and fluted glass wall units..."
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-hidden"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Next Action Commitment
                    </label>
                    <input
                      type="text"
                      value={activityNextAction}
                      onChange={(e) => setActivityNextAction(e.target.value)}
                      placeholder="e.g. Share 3D moodboard presentation via WhatsApp by Friday"
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-hidden"
                    />
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={isSavingActivity}
                      className="px-4 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-lg transition-colors shadow-xs"
                    >
                      {isSavingActivity ? 'Saving...' : 'Add Activity Note'}
                    </button>
                  </div>
                </form>
              </div>

              {/* Historical Timeline */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                  <History className="w-4 h-4 text-slate-600" />
                  <span>Historical Activity Timeline ({currentLeadActivities.length})</span>
                </h4>

                {currentLeadActivities.length === 0 ? (
                  <div className="p-6 text-center text-slate-400 text-xs rounded-lg border border-dashed border-slate-200">
                    No follow-ups logged yet. Add your first conversation note above.
                  </div>
                ) : (
                  <div className="space-y-3 border-l-2 border-slate-200 ml-3 pl-4">
                    {currentLeadActivities.map((act) => (
                      <div key={act.id} className="relative space-y-1">
                        <div className="absolute -left-[23px] top-1 w-2.5 h-2.5 rounded-full bg-amber-500 border-2 border-white" />
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-slate-900 capitalize flex items-center gap-1.5">
                            <span className="text-[10px] uppercase font-mono px-1.5 py-0.2 bg-slate-100 rounded text-slate-700">
                              {act.type}
                            </span>
                            <span>{act.title}</span>
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono">
                            {formatDate(act.date || act.createdAt)}
                          </span>
                        </div>
                        {act.description && (
                          <p className="text-xs text-slate-600 leading-snug">{act.description}</p>
                        )}
                        {act.nextAction && (
                          <div className="text-[11px] text-amber-800 font-medium">
                            Next Action: {act.nextAction} (Due: {act.nextFollowUpDate || 'TBD'})
                          </div>
                        )}
                        <div className="text-[10px] text-slate-400 font-mono">
                          Logged by: {act.performedBy}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Drawer Footer */}
            <div className="p-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
              <button
                onClick={() => {
                  setIsDetailDrawerOpen(false);
                  openEditModal(activeLead);
                }}
                className="px-3 py-1.5 border border-slate-300 text-slate-700 text-xs font-semibold rounded-lg hover:bg-slate-100"
              >
                Edit Lead Profile
              </button>
              <button
                onClick={() => {
                  setIsDetailDrawerOpen(false);
                  onCreateQuotation(activeLead);
                }}
                className="px-4 py-1.5 bg-slate-900 text-white text-xs font-bold rounded-lg hover:bg-slate-800"
              >
                Create Quotation
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. CREATE / EDIT LEAD MODAL */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingLead ? `Edit Lead — ${editingLead.clientName}` : 'Create New Lead Inquiry'}
        subtitle="Capture architectural client brief, location, requirement, partner referral and assignment."
      >
        <form onSubmit={handleSaveLead} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Lead ID */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Unique Lead ID *
              </label>
              <input
                type="text"
                required
                value={leadCode}
                onChange={(e) => setLeadCode(e.target.value)}
                placeholder="EL-LD-2026-101"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden font-mono font-bold"
              />
            </div>

            {/* Date Received */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Date Received *
              </label>
              <input
                type="date"
                required
                value={dateReceived}
                onChange={(e) => setDateReceived(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden font-mono"
              />
            </div>

            {/* Customer Name */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Customer Name *
              </label>
              <input
                type="text"
                required
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="e.g. Vikramaditya Singhania"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
              />
            </div>

            {/* Mobile Number */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Mobile Number *
              </label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98860 12345"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden font-mono"
              />
            </div>

            {/* Email */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Email Address
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="client@gmail.com"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
              />
            </div>

            {/* City */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                City *
              </label>
              <input
                type="text"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Bengaluru, Hyderabad, Gurgaon..."
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
              />
            </div>

            {/* Project Location */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Project Location &amp; Society
              </label>
              <input
                type="text"
                value={propertyLocation}
                onChange={(e) => setPropertyLocation(e.target.value)}
                placeholder="e.g. Prestige Golfshire, Villa 42"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
              />
            </div>

            {/* Property Type */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Property Type *
              </label>
              <select
                value={propertyType}
                onChange={(e) => setPropertyType(e.target.value as PropertyType)}
                aria-label="Property type selection"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden font-medium"
              >
                <option value="2BHK">2 BHK Apartment</option>
                <option value="3BHK">3 BHK Apartment</option>
                <option value="4BHK">4 BHK Luxury Apartment</option>
                <option value="Villa">Independent Villa</option>
                <option value="Penthouse">Penthouse</option>
                <option value="Commercial">Commercial / Studio</option>
                <option value="Plot / Independent House">Plot / Independent House</option>
              </select>
            </div>

            {/* Requirement Scope */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Requirement *
              </label>
              <select
                value={requirement}
                onChange={(e) => setRequirement(e.target.value as any)}
                aria-label="Requirement scope selection"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden font-medium"
              >
                <option value="kitchen">Modular Kitchen</option>
                <option value="wardrobe">Wardrobes &amp; Storage</option>
                <option value="full_home">Full Home Interiors</option>
                <option value="other">Other (Turnkey / Civil / Renovation)</option>
              </select>
            </div>

            {/* Estimated Project Value */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Estimated Project Value (INR ₹) *
              </label>
              <input
                type="number"
                required
                value={budgetRupees}
                onChange={(e) => setBudgetRupees(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden font-mono"
              />
              <span className="text-[10px] text-slate-500 font-mono mt-0.5 block">
                {formatINR(rupeesToPaise(budgetRupees))}
              </span>
            </div>

            {/* Lead Source */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Lead Source *
              </label>
              <select
                value={source}
                onChange={(e) => setSource(e.target.value)}
                aria-label="Lead source selection"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden font-medium"
              >
                {STANDARD_LEAD_SOURCES.map((src) => (
                  <option key={src} value={src}>
                    {src}
                  </option>
                ))}
              </select>
            </div>

            {/* Partner or Architect Name */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Partner / Architect Name
              </label>
              <input
                type="text"
                value={partnerOrArchitectName}
                onChange={(e) => setPartnerOrArchitectName(e.target.value)}
                placeholder="e.g. Studio Lotus / Sanjay Puri Architects"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
              />
            </div>

            {/* Store */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Experience Centre *
              </label>
              <select
                value={storeId}
                onChange={(e) => setStoreId(e.target.value)}
                aria-label="Store selection for lead"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden font-medium"
              >
                {stores.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.city})
                  </option>
                ))}
              </select>
            </div>

            {/* Assigned Consultant */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Assigned Consultant
              </label>
              <select
                value={assignedTo}
                onChange={(e) => setAssignedTo(e.target.value)}
                aria-label="Assigned sales consultant"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden font-medium"
              >
                <option value="">Unassigned</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.fullName} ({emp.designation || emp.role})
                  </option>
                ))}
              </select>
            </div>

            {/* Assigned Designer */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Assigned Designer
              </label>
              <select
                value={assignedDesignerId}
                onChange={(e) => setAssignedDesignerId(e.target.value)}
                aria-label="Assigned interior designer"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden font-medium"
              >
                <option value="">Unassigned</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.fullName} ({emp.designation || emp.role})
                  </option>
                ))}
              </select>
            </div>

            {/* Priority */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Priority Level
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as any)}
                aria-label="Lead priority selection"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden font-medium"
              >
                <option value="low">Low Priority</option>
                <option value="medium">Medium Priority</option>
                <option value="high">High Priority</option>
                <option value="urgent">Urgent Closure</option>
              </select>
            </div>

            {/* Lead Status */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Lead Status *
              </label>
              <select
                value={stage}
                onChange={(e) => setStage(e.target.value as LeadStage)}
                aria-label="Lead workflow status"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden font-medium"
              >
                {STAGE_FLOW.map((s) => (
                  <option key={s.stage} value={s.stage}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Next Follow-up Date */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Next Follow-up Date
              </label>
              <input
                type="date"
                value={nextFollowUpDate}
                onChange={(e) => setNextFollowUpDate(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden font-mono"
              />
            </div>
          </div>

          {/* Remarks */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Remarks &amp; Architectural Brief
            </label>
            <textarea
              rows={3}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Client requirement details, layout preferences, possession timeline..."
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="px-4 py-2 border border-slate-300 text-slate-700 font-medium text-xs rounded-lg hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-lg transition-colors shadow-xs"
            >
              {isSaving ? 'Saving Lead...' : editingLead ? 'Update Lead' : 'Create Lead'}
            </button>
          </div>
        </form>
      </Modal>

      {/* 6. LOST REASON PROMPT MODAL */}
      <Modal
        isOpen={isLostReasonModalOpen}
        onClose={() => {
          setIsLostReasonModalOpen(false);
          setPendingLostLead(null);
        }}
        title="Record Lost Opportunity Reason"
        subtitle="Mandatory feedback analysis to refine future pricing, materials and consultative sales approach."
      >
        <div className="space-y-4">
          <p className="text-xs text-slate-600">
            You are marking lead <strong>{pendingLostLead?.clientName}</strong> as <strong>Lost</strong>.
            Please specify the primary obstacle:
          </p>

          <div className="space-y-2">
            {PREDEFINED_LOST_REASONS.map((r) => (
              <label
                key={r}
                className={`flex items-center gap-2 p-2.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                  selectedLostReason === r
                    ? 'border-amber-500 bg-amber-50/70 text-slate-900 font-bold'
                    : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                }`}
              >
                <input
                  type="radio"
                  name="lostReason"
                  checked={selectedLostReason === r}
                  onChange={() => setSelectedLostReason(r)}
                  className="accent-amber-600"
                />
                <span>{r}</span>
              </label>
            ))}
          </div>

          {selectedLostReason === 'Other' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Specific Lost Reason Note *
              </label>
              <textarea
                rows={2}
                value={customLostNote}
                onChange={(e) => setCustomLostNote(e.target.value)}
                placeholder="Explain the reason for losing this opportunity..."
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
              />
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
            <button
              onClick={() => {
                setIsLostReasonModalOpen(false);
                setPendingLostLead(null);
              }}
              className="px-4 py-2 border border-slate-300 text-slate-700 text-xs rounded-lg hover:bg-slate-50 font-medium"
            >
              Cancel
            </button>
            <button
              onClick={handleConfirmLostReason}
              className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-lg transition-colors"
            >
              Confirm Mark as Lost
            </button>
          </div>
        </div>
      </Modal>

      {/* 7. BULK CSV IMPORT MODAL */}
      <Modal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        title="Bulk CSV / XLSX Leads Import"
        subtitle="Import lead batches with automated phone & email duplicate detection and validation."
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs">
            <div>
              <span className="font-bold text-slate-800 block">Download Standard CSV Template</span>
              <span className="text-slate-500 text-[11px]">Includes all required columns and demo rows</span>
            </div>
            <button
              type="button"
              onClick={downloadCsvTemplate}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 font-semibold rounded-lg text-xs transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-amber-600" />
              <span>Download Template</span>
            </button>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Paste CSV Content *
            </label>
            <textarea
              rows={6}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              placeholder="Client Name,Mobile Number,Email,City,Requirement,Estimated Budget,Lead Source..."
              className="w-full p-3 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden font-mono"
            />
          </div>

          {importSuccessCount > 0 && (
            <div className="p-3 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-lg text-xs font-semibold flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-emerald-600" />
              <span>Successfully imported {importSuccessCount} leads into Cloud Firestore!</span>
            </div>
          )}

          {importErrors.length > 0 && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs space-y-1">
              <span className="font-bold text-rose-800 block">Import Validation Warnings:</span>
              {importErrors.map((err, idx) => (
                <div key={idx} className="text-rose-700 font-mono text-[11px]">• {err}</div>
              ))}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
            <button
              onClick={() => setIsImportModalOpen(false)}
              className="px-4 py-2 border border-slate-300 text-slate-700 text-xs rounded-lg hover:bg-slate-50 font-medium"
            >
              Cancel
            </button>
            <button
              onClick={handleProcessCsvImport}
              disabled={isImporting}
              className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-lg transition-colors shadow-xs"
            >
              {isImporting ? 'Validating & Importing...' : 'Run Bulk Import'}
            </button>
          </div>
        </div>
      </Modal>

      {/* 8. CONVERSION FORMULA CONFIGURATION MODAL */}
      <Modal
        isOpen={showFormulaModal}
        onClose={() => setShowFormulaModal(false)}
        title="Configure Sales Conversion Target & Formula"
        subtitle="Transparent documentation of conversion rate numerator and denominator."
      >
        <div className="space-y-4">
          <div className="space-y-3">
            <label className="block text-xs font-bold text-slate-900 uppercase tracking-wider">
              Select Formula Metric
            </label>

            <div
              onClick={() => setConversionFormula('total_inquiries')}
              className={`p-3.5 rounded-lg border text-xs cursor-pointer transition-all ${
                conversionFormula === 'total_inquiries'
                  ? 'border-amber-500 bg-amber-50/70 ring-2 ring-amber-500/20'
                  : 'border-slate-200 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center justify-between font-bold text-slate-900 mb-1">
                <span>Total Inquiries Formula (Gross Win Rate)</span>
                {conversionFormula === 'total_inquiries' && <CheckCircle className="w-4 h-4 text-amber-600" />}
              </div>
              <p className="text-slate-600 text-[11px]">
                <strong>Numerator:</strong> Confirmed Bookings count (Contract Orders won)<br />
                <strong>Denominator:</strong> Total Leads Assigned (All intake inquiries)
              </p>
            </div>

            <div
              onClick={() => setConversionFormula('qualified_funnel')}
              className={`p-3.5 rounded-lg border text-xs cursor-pointer transition-all ${
                conversionFormula === 'qualified_funnel'
                  ? 'border-amber-500 bg-amber-50/70 ring-2 ring-amber-500/20'
                  : 'border-slate-200 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center justify-between font-bold text-slate-900 mb-1">
                <span>Qualified Funnel Formula (Consultation Efficiency)</span>
                {conversionFormula === 'qualified_funnel' && <CheckCircle className="w-4 h-4 text-amber-600" />}
              </div>
              <p className="text-slate-600 text-[11px]">
                <strong>Numerator:</strong> Confirmed Bookings count<br />
                <strong>Denominator:</strong> Qualified Inquiries (Excludes initial unqualified drops)
              </p>
            </div>

            <div
              onClick={() => setConversionFormula('closed_decisions')}
              className={`p-3.5 rounded-lg border text-xs cursor-pointer transition-all ${
                conversionFormula === 'closed_decisions'
                  ? 'border-amber-500 bg-amber-50/70 ring-2 ring-amber-500/20'
                  : 'border-slate-200 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center justify-between font-bold text-slate-900 mb-1">
                <span>Closed Decisions Formula (Commercial Win/Loss)</span>
                {conversionFormula === 'closed_decisions' && <CheckCircle className="w-4 h-4 text-amber-600" />}
              </div>
              <p className="text-slate-600 text-[11px]">
                <strong>Numerator:</strong> Confirmed Bookings count<br />
                <strong>Denominator:</strong> Decided Leads (Bookings + Lost + Not Interested)
              </p>
            </div>
          </div>

          <div className="pt-2">
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Benchmark Conversion Target (%) *
            </label>
            <input
              type="number"
              step="1"
              min="5"
              max="100"
              value={targetConversionPct}
              onChange={(e) => setTargetConversionPct(Number(e.target.value) || 25)}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden font-mono font-bold"
            />
            <span className="text-[10px] text-slate-500 mt-1 block">
              Default benchmark is 25%. High-performance luxury interior design studios aim for 20% to 30%.
            </span>
          </div>

          <div className="flex justify-end pt-3 border-t border-slate-100">
            <button
              onClick={() => setShowFormulaModal(false)}
              className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-lg transition-colors"
            >
              Apply Settings
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
