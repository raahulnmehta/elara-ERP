import {
  collection,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  where,
  getDocs,
  orderBy,
  runTransaction,
  getDoc,
} from 'firebase/firestore';
import { db, auth, handleFirestoreError, OperationType, removeUndefinedFields } from '../firebase/config';
import {
  Store,
  Lead,
  LeadActivity,
  Customer,
  CustomerInteraction,
  SiteVisit,
  DesignProject,
  DesignRevision,
  Quotation,
  Booking,
  BookingPaymentMilestone,
  Payment,
  Project,
  ProjectMilestone,
  MilestoneKey,
  HandoverFeedback,
  Vendor,
  PurchaseOrder,
  PurchaseOrderItem,
  Employee,
  TargetAOP,
  Expense,
  Notification,
  AuditLog,
  IntegrationLog,
  ERPConfigSettings,
} from '../types/erp';

// Helper to log audit events into auditLogs collection
export async function logAuditEvent(
  action: string,
  entityType: string,
  entityId: string,
  details: string,
  storeId?: string
) {
  try {
    const logId = `log_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const logData: AuditLog = {
      id: logId,
      action,
      entityType,
      entityId,
      storeId,
      details,
      userEmail: auth.currentUser?.email || 'system_admin@elaraliving.in',
      userId: auth.currentUser?.uid || 'system',
      timestamp: new Date().toISOString(),
    };
    await setDoc(doc(db, 'auditLogs', logId), removeUndefinedFields(logData));
  } catch (err) {
    console.error('Audit logging error:', err);
  }
}

// Log external integration events
export async function logIntegrationEvent(
  service: IntegrationLog['service'],
  status: string,
  details: string,
  recipient?: string,
  messageId?: string
) {
  try {
    const logId = `intlog_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const logData: IntegrationLog = {
      id: logId,
      service,
      status,
      details,
      recipient,
      messageId,
      timestamp: new Date().toISOString(),
      triggeredBy: auth.currentUser?.email || 'system_relay',
    };
    await setDoc(doc(db, 'integrationLogs', logId), removeUndefinedFields(logData));
  } catch (err) {
    console.error('Integration logging error:', err);
  }
}

// Default system configurations
export const DEFAULT_ERP_CONFIG: ERPConfigSettings = {
  defaultGstRate: 18,
  standardDiscountLimitPct: 8,
  storeManagerDiscountLimitPct: 15,
  currencySymbol: '₹',
  defaultTimezone: 'Asia/Kolkata',
  companyName: 'Elara Living',
  companyGstin: '29AABCE1234F1Z5',
  companyAddress: '100 Feet Road, Indiranagar, Bengaluru, Karnataka 560038',
  companyPhone: '+91 80 4920 1800',
  companyEmail: 'contact@elaraliving.in',
};

// Generic Firestore Subscribe Hook utility
export function subscribeToCollection<T>(
  collectionName: string,
  callback: (data: T[]) => void,
  sortField = 'createdAt',
  sortDirection: 'asc' | 'desc' = 'desc'
) {
  try {
    const q = query(collection(db, collectionName), orderBy(sortField, sortDirection));
    return onSnapshot(
      q,
      (snapshot) => {
        const items = snapshot.docs.map((d) => ({ ...d.data(), id: d.id } as T));
        callback(items);
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, collectionName);
      }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, collectionName);
  }
}

// Stores operations
export async function saveStore(store: Store, isNew = false): Promise<void> {
  const storeRef = doc(db, 'stores', store.id);
  const cleanData = removeUndefinedFields(store);
  try {
    if (isNew) {
      await setDoc(storeRef, cleanData);
      await logAuditEvent('CREATE_STORE', 'Store', store.id, `Created Experience Centre ${store.name}`, store.id);
    } else {
      await updateDoc(storeRef, cleanData);
      await logAuditEvent('UPDATE_STORE', 'Store', store.id, `Updated Experience Centre ${store.name}`, store.id);
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, `stores/${store.id}`);
  }
}

// Leads operations
export async function saveLead(lead: Lead, isNew = false): Promise<void> {
  const leadRef = doc(db, 'leads', lead.id);
  const cleanData = removeUndefinedFields(lead);
  try {
    if (isNew) {
      await setDoc(leadRef, cleanData);
      await logAuditEvent('CREATE_LEAD', 'Lead', lead.id, `New lead created for ${lead.clientName} (${lead.projectType})`, lead.storeId);
    } else {
      await updateDoc(leadRef, cleanData);
      await logAuditEvent('UPDATE_LEAD', 'Lead', lead.id, `Updated lead ${lead.clientName} stage to ${lead.stage}`, lead.storeId);
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, `leads/${lead.id}`);
  }
}

// Lead Activities operations
export async function saveLeadActivity(activity: LeadActivity): Promise<void> {
  const ref = doc(db, 'leadActivities', activity.id);
  const cleanData = removeUndefinedFields(activity);
  try {
    await setDoc(ref, cleanData);
    await logAuditEvent('CREATE_LEAD_ACTIVITY', 'LeadActivity', activity.id, `${activity.type}: ${activity.title}`, activity.storeId);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `leadActivities/${activity.id}`);
  }
}

// Customers operations
export async function saveCustomer(customer: Customer, isNew = false): Promise<void> {
  const customerRef = doc(db, 'customers', customer.id);
  const cleanData = removeUndefinedFields(customer);
  try {
    if (isNew) {
      await setDoc(customerRef, cleanData);
      await logAuditEvent('CREATE_CUSTOMER', 'Customer', customer.id, `Onboarded client: ${customer.name}`, customer.storeId);
    } else {
      await updateDoc(customerRef, cleanData);
      await logAuditEvent('UPDATE_CUSTOMER', 'Customer', customer.id, `Updated client record for ${customer.name}`, customer.storeId);
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, `customers/${customer.id}`);
  }
}

// Site Visits operations (siteVisits collection)
export async function saveSiteVisit(visit: SiteVisit, isNew = false): Promise<void> {
  const visitRef = doc(db, 'siteVisits', visit.id);
  const cleanData = removeUndefinedFields(visit);
  try {
    if (isNew) {
      await setDoc(visitRef, cleanData);
      await logAuditEvent('SCHEDULE_SITE_VISIT', 'SiteVisit', visit.id, `Site visit scheduled for ${visit.clientName} on ${visit.visitDate}`, visit.storeId);
    } else {
      await updateDoc(visitRef, cleanData);
      await logAuditEvent('UPDATE_SITE_VISIT', 'SiteVisit', visit.id, `Site visit updated to status ${visit.status}`, visit.storeId);
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, `siteVisits/${visit.id}`);
  }
}

// Design Projects operations (designProjects collection)
export async function saveDesignProject(design: DesignProject, isNew = false): Promise<void> {
  const ref = doc(db, 'designProjects', design.id);
  const cleanData = removeUndefinedFields(design);
  try {
    if (isNew) {
      await setDoc(ref, cleanData);
      await logAuditEvent('CREATE_DESIGN', 'DesignProject', design.id, `Created design workspace ${design.projectName}`, design.storeId);
    } else {
      await updateDoc(ref, cleanData);
      await logAuditEvent('UPDATE_DESIGN', 'DesignProject', design.id, `Design phase updated to ${design.currentPhase}`, design.storeId);
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, `designProjects/${design.id}`);
  }
}

/**
 * Creates a new design revision while strictly preserving the approved revision history.
 * Enforces rule: "Never overwrite an approved design revision without creating a new revision."
 */
export async function createDesignRevision(
  existingProject: DesignProject,
  revisionData: {
    roomOrArea?: string;
    designBrief?: string;
    notes?: string;
    referenceImageUrls?: string[];
    drawingUrls?: string[];
    designerId?: string;
    designerName?: string;
  },
  userEmail: string
): Promise<DesignProject> {
  const ref = doc(db, 'designProjects', existingProject.id);
  const nextRevNumber = (existingProject.currentRevisionNumber || 1) + 1;
  const now = new Date().toISOString();

  // Archive the previous revision into revisions history
  const previousRevision: DesignRevision = {
    revisionNumber: existingProject.currentRevisionNumber || 1,
    revisionLabel: existingProject.version || `Rev ${existingProject.currentRevisionNumber || 1}.0`,
    roomOrArea: existingProject.roomOrArea,
    designBrief: existingProject.designBrief || '',
    designerId: existingProject.designerId,
    designerName: existingProject.designerName,
    referenceImageUrls: existingProject.referenceImageUrls || [],
    drawingUrls: existingProject.drawingUrls || [],
    notes: existingProject.notes,
    customerFeedback: existingProject.customerFeedback,
    approvalStatus: existingProject.approvalStatus || (existingProject.clientApproved ? 'approved' : 'in_review'),
    approvalDate: existingProject.clientApprovedAt || existingProject.approvalDate,
    approvedBy: existingProject.clientApproved ? userEmail : undefined,
    createdAt: existingProject.updatedAt || existingProject.createdAt,
  };

  const updatedRevisions = [...(existingProject.revisions || []), previousRevision];

  const updatedProject: DesignProject = {
    ...existingProject,
    roomOrArea: revisionData.roomOrArea || existingProject.roomOrArea,
    designBrief: revisionData.designBrief !== undefined ? revisionData.designBrief : existingProject.designBrief,
    notes: revisionData.notes !== undefined ? revisionData.notes : existingProject.notes,
    referenceImageUrls: revisionData.referenceImageUrls || existingProject.referenceImageUrls,
    drawingUrls: revisionData.drawingUrls || existingProject.drawingUrls,
    designerId: revisionData.designerId || existingProject.designerId,
    designerName: revisionData.designerName || existingProject.designerName,
    currentRevisionNumber: nextRevNumber,
    version: `v${nextRevNumber}.0`,
    revisions: updatedRevisions,
    approvalStatus: 'in_review',
    clientApproved: false,
    clientApprovedAt: undefined,
    approvalDate: undefined,
    customerFeedback: undefined,
    updatedAt: now,
  };

  try {
    await updateDoc(ref, removeUndefinedFields(updatedProject));
    await logAuditEvent(
      'CREATE_DESIGN_REVISION',
      'DesignProject',
      existingProject.id,
      `Created Design Revision ${updatedProject.version} for ${existingProject.projectName}. Approved history locked.`,
      existingProject.storeId
    );
    return updatedProject;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `designProjects/${existingProject.id}`);
  }
}

/**
 * Records formal client approval on a design revision.
 */
export async function approveDesignRevision(
  designId: string,
  userEmail: string,
  feedbackNotes?: string
): Promise<void> {
  const ref = doc(db, 'designProjects', designId);
  const now = new Date().toISOString();
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) throw new Error('Design project not found');
    const data = snap.data() as DesignProject;

    const updatedData: Partial<DesignProject> = {
      approvalStatus: 'approved',
      clientApproved: true,
      clientApprovedAt: now,
      approvalDate: now,
      customerFeedback: feedbackNotes || data.customerFeedback || 'Client formally signed off on 3D visuals and spatial plan.',
      currentPhase: 'client_signoff',
      updatedAt: now,
    };

    await updateDoc(ref, removeUndefinedFields(updatedData));
    await logAuditEvent(
      'APPROVE_DESIGN',
      'DesignProject',
      designId,
      `Formally approved Design ${data.version} for ${data.projectName}`,
      data.storeId
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `designProjects/${designId}`);
  }
}

// Quotations operations
export async function saveQuotation(quote: Quotation, isNew = false): Promise<void> {
  const quoteId = quote.id || `quote_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
  const now = new Date().toISOString();
  const safeQuote: Quotation = {
    ...quote,
    id: quoteId,
    createdAt: quote.createdAt || now,
    updatedAt: now,
  };
  const ref = doc(db, 'quotations', quoteId);
  const cleanData = removeUndefinedFields(safeQuote);
  try {
    if (isNew) {
      await setDoc(ref, cleanData);
      await logAuditEvent('CREATE_QUOTATION', 'Quotation', quoteId, `Generated Quote ${safeQuote.quoteNumber || quoteId} for ${safeQuote.clientName}`, safeQuote.storeId);
    } else {
      await updateDoc(ref, cleanData);
      await logAuditEvent('UPDATE_QUOTATION', 'Quotation', quoteId, `Updated Quote ${safeQuote.quoteNumber || quoteId} status: ${safeQuote.status}`, safeQuote.storeId);
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, `quotations/${quoteId}`);
  }
}

/**
 * Creates a quotation revision preserving the parent proposal.
 */
export async function createQuotationRevision(parentQuote: Quotation, userEmail: string): Promise<Quotation> {
  const nextRev = (parentQuote.revisionNumber || parentQuote.version || 1) + 1;
  const newId = `quote_${Date.now()}`;
  const now = new Date().toISOString();
  const baseNum = parentQuote.quoteNumber.replace(/-R\d+$/, '');
  const newQuoteNumber = `${baseNum}-R${nextRev}`;

  const revisionQuote: Quotation = {
    ...parentQuote,
    id: newId,
    quoteNumber: newQuoteNumber,
    version: nextRev,
    revisionNumber: nextRev,
    parentQuoteId: parentQuote.id,
    status: 'draft',
    discountApproved: parentQuote.discountPercentage <= 5,
    discountApprover: undefined,
    discountApprovalDate: undefined,
    discountApprovalReason: undefined,
    createdAt: now,
    updatedAt: now,
    createdBy: userEmail,
  };

  try {
    await setDoc(doc(db, 'quotations', newId), removeUndefinedFields(revisionQuote));
    await logAuditEvent(
      'CREATE_QUOTATION_REVISION',
      'Quotation',
      newId,
      `Created revision ${newQuoteNumber} from parent ${parentQuote.quoteNumber}`,
      parentQuote.storeId
    );
    return revisionQuote;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `quotations/${newId}`);
  }
}

/**
 * Approves or Rejects a commercial discount on a quotation.
 */
export async function processDiscountApproval(
  quoteId: string,
  approved: boolean,
  approverEmail: string,
  approverRole: string,
  approverName: string,
  reason: string
): Promise<void> {
  const ref = doc(db, 'quotations', quoteId);
  const now = new Date().toISOString();

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) throw new Error('Quotation not found');
    const quote = snap.data() as Quotation;

    const updatePayload: Partial<Quotation> = approved
      ? {
          status: 'approved',
          discountApproved: true,
          discountApprover: approverName || approverEmail,
          discountApproverRole: approverRole,
          discountApprovalDate: now,
          discountApprovalReason: reason,
          updatedAt: now,
        }
      : {
          status: 'rejected',
          discountApproved: false,
          rejectionReason: `Discount rejected by ${approverRole}: ${reason}`,
          updatedAt: now,
        };

    await updateDoc(ref, removeUndefinedFields(updatePayload));
    await logAuditEvent(
      approved ? 'APPROVE_DISCOUNT' : 'REJECT_DISCOUNT',
      'Quotation',
      quoteId,
      `${approved ? 'Approved' : 'Rejected'} discount of ${quote.discountPercentage}% by ${approverName} (${approverRole}): ${reason}`,
      quote.storeId
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `quotations/${quoteId}`);
  }
}

/**
 * Adds an interaction note to a customer's history.
 */
export async function addCustomerInteraction(
  customerId: string,
  interaction: Omit<CustomerInteraction, 'id' | 'date' | 'performedBy'>,
  userEmail: string
): Promise<void> {
  const ref = doc(db, 'customers', customerId);
  const now = new Date().toISOString();
  const entry: CustomerInteraction = {
    id: `int_${Date.now()}`,
    date: now,
    ...interaction,
    performedBy: userEmail,
  };

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) throw new Error('Customer not found');
    const cust = snap.data() as Customer;
    const history = [entry, ...(cust.interactionHistory || [])];

    await updateDoc(ref, {
      interactionHistory: history,
      updatedAt: now,
    });

    await logAuditEvent('CUSTOMER_INTERACTION', 'Customer', customerId, `${interaction.type}: ${interaction.summary}`, cust.storeId);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `customers/${customerId}`);
  }
}

export const AUTHORIZED_FINANCE_ROLES = ['finance_manager', 'super_admin', 'general_manager'];

/**
 * Generates the 11 configurable project execution milestones for Elara Living:
 * 1. Design approved
 * 2. Site measurement completed
 * 3. Material ordered
 * 4. Production started
 * 5. Production completed
 * 6. Quality check
 * 7. Dispatch
 * 8. Installation started
 * 9. Installation completed
 * 10. Snag list
 * 11. Final handover
 */
export function createDefaultProjectMilestones(targetCompletionDate: string): ProjectMilestone[] {
  const baseDate = new Date();
  const handoverDate = targetCompletionDate ? new Date(targetCompletionDate) : new Date(baseDate.getTime() + 45 * 86400000);
  const totalDays = Math.max(15, Math.round((handoverDate.getTime() - baseDate.getTime()) / 86400000));

  const stepDays = (fraction: number) => {
    const d = new Date(baseDate.getTime() + Math.round(totalDays * fraction) * 86400000);
    return d.toISOString().split('T')[0];
  };

  const nowIso = new Date().toISOString();

  return [
    {
      id: `ms_1`,
      milestoneKey: 'design_approved',
      stepNumber: 1,
      title: '1. Design Approved & Sign-off',
      status: 'completed',
      ownerName: 'Assigned Designer',
      ownerRole: 'interior_designer',
      dueDate: stepDays(0.05),
      completedAt: nowIso,
      comments: [{ id: `c_1`, author: 'System', text: 'Quotation accepted and design package finalized.', date: nowIso }],
      photoUrls: [],
    },
    {
      id: `ms_2`,
      milestoneKey: 'site_measurement_completed',
      stepNumber: 2,
      title: '2. Site Measurement & Laser Survey',
      status: 'completed',
      ownerName: 'Site Supervisor',
      ownerRole: 'site_engineer',
      dueDate: stepDays(0.1),
      completedAt: nowIso,
      comments: [{ id: `c_2`, author: 'System', text: 'Site dimensions and electrical plumbing offsets validated.', date: nowIso }],
      photoUrls: [],
    },
    {
      id: `ms_3`,
      milestoneKey: 'material_ordered',
      stepNumber: 3,
      title: '3. Material & Hardware Ordered',
      status: 'in_progress',
      ownerName: 'Procurement Specialist',
      ownerRole: 'procurement',
      dueDate: stepDays(0.25),
      comments: [{ id: `c_3`, author: 'System', text: 'BOM generated; panel boards and hardware queued for procurement.', date: nowIso }],
      photoUrls: [],
    },
    {
      id: `ms_4`,
      milestoneKey: 'production_started',
      stepNumber: 4,
      title: '4. Factory Production Started',
      status: 'pending',
      ownerName: 'Factory Production Lead',
      ownerRole: 'operations',
      dueDate: stepDays(0.4),
      comments: [],
      photoUrls: [],
    },
    {
      id: `ms_5`,
      milestoneKey: 'production_completed',
      stepNumber: 5,
      title: '5. CNC Manufacturing Completed',
      status: 'pending',
      ownerName: 'Factory Production Lead',
      ownerRole: 'operations',
      dueDate: stepDays(0.58),
      comments: [],
      photoUrls: [],
    },
    {
      id: `ms_6`,
      milestoneKey: 'quality_check',
      stepNumber: 6,
      title: '6. Quality Check & Factory Trial',
      status: 'pending',
      ownerName: 'Senior QC Inspector',
      ownerRole: 'operations',
      dueDate: stepDays(0.66),
      comments: [],
      photoUrls: [],
    },
    {
      id: `ms_7`,
      milestoneKey: 'dispatch',
      stepNumber: 7,
      title: '7. Flat-pack Dispatch to Site',
      status: 'pending',
      ownerName: 'Logistics Manager',
      ownerRole: 'operations',
      dueDate: stepDays(0.74),
      comments: [],
      photoUrls: [],
    },
    {
      id: `ms_8`,
      milestoneKey: 'installation_started',
      stepNumber: 8,
      title: '8. Site Installation Started',
      status: 'pending',
      ownerName: 'Lead Site Supervisor',
      ownerRole: 'site_engineer',
      dueDate: stepDays(0.82),
      comments: [],
      photoUrls: [],
    },
    {
      id: `ms_9`,
      milestoneKey: 'installation_completed',
      stepNumber: 9,
      title: '9. Modular Installation Completed',
      status: 'pending',
      ownerName: 'Lead Site Supervisor',
      ownerRole: 'site_engineer',
      dueDate: stepDays(0.92),
      comments: [],
      photoUrls: [],
    },
    {
      id: `ms_10`,
      milestoneKey: 'snag_list',
      stepNumber: 10,
      title: '10. Snag List & Defect Rectification',
      status: 'pending',
      ownerName: 'Execution Project Manager',
      ownerRole: 'project_manager',
      dueDate: stepDays(0.97),
      comments: [],
      photoUrls: [],
    },
    {
      id: `ms_11`,
      milestoneKey: 'final_handover',
      stepNumber: 11,
      title: '11. Final Client Handover & Warranty',
      status: 'pending',
      ownerName: 'General Manager',
      ownerRole: 'general_manager',
      dueDate: targetCompletionDate || stepDays(1.0),
      comments: [],
      photoUrls: [],
    },
  ];
}

// Transactional Booking Creation & Quotation Conversion with Duplicate Prevention
export async function convertQuotationToBooking(
  quote: Quotation,
  advanceCollectedPaise: number,
  handoverDate: string,
  userEmail: string,
  teamAssignments?: {
    designerId?: string;
    designerName?: string;
    projectManagerId?: string;
    projectManagerName?: string;
    salesOwnerName?: string;
  }
): Promise<Booking> {
  // 1. Idempotency Check: Prevent duplicate bookings if quote is already converted
  const existingBookingsQuery = query(
    collection(db, 'bookings'),
    where('quotationId', '==', quote.id)
  );
  const existingSnap = await getDocs(existingBookingsQuery);
  if (!existingSnap.empty) {
    const existing = existingSnap.docs[0].data() as Booking;
    throw new Error(
      `Duplicate booking blocked: Quotation ${quote.quoteNumber} has already been converted into Booking Order #${existing.orderNumber}.`
    );
  }

  const bookingId = `book_${Date.now()}`;
  const orderNumber = `EL-${new Date().getFullYear()}-ORD-${Math.floor(1000 + Math.random() * 9000)}`;
  const now = new Date().toISOString();
  const todayStr = now.split('T')[0];

  const subtotalPaise = quote.subtotalPaise || quote.totalPaise;
  const discountPaise = quote.discountPaise || 0;
  const taxPaise = quote.gstPaise || Math.round((subtotalPaise - discountPaise) * 0.18);
  const totalContractPaise = quote.totalPaise;
  const advanceRequiredPaise = Math.round(totalContractPaise * 0.1);

  // Generate the 4 standard financial payment milestones
  const milestoneSchedule: BookingPaymentMilestone[] = [
    {
      id: `ms_adv_${Date.now()}`,
      name: 'Booking Advance (10%)',
      percentage: 10,
      amountPaise: Math.round(totalContractPaise * 0.1),
      dueDate: todayStr,
      paidAmountPaise: Math.min(advanceCollectedPaise, Math.round(totalContractPaise * 0.1)),
      status: advanceCollectedPaise >= Math.round(totalContractPaise * 0.1) ? 'paid' : (advanceCollectedPaise > 0 ? 'partially_paid' : 'pending'),
    },
    {
      id: `ms_freeze_${Date.now()}`,
      name: 'Design & Production Freeze (40%)',
      percentage: 40,
      amountPaise: Math.round(totalContractPaise * 0.4),
      dueDate: new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0],
      paidAmountPaise: 0,
      status: 'pending',
    },
    {
      id: `ms_disp_${Date.now()}`,
      name: 'Factory Dispatch Payment (40%)',
      percentage: 40,
      amountPaise: Math.round(totalContractPaise * 0.4),
      dueDate: new Date(Date.now() + 35 * 86400000).toISOString().split('T')[0],
      paidAmountPaise: 0,
      status: 'pending',
    },
    {
      id: `ms_inst_${Date.now()}`,
      name: 'Installation & Handover (10%)',
      percentage: 10,
      amountPaise: totalContractPaise - Math.round(totalContractPaise * 0.9), // Exact remainder
      dueDate: handoverDate || new Date(Date.now() + 45 * 86400000).toISOString().split('T')[0],
      paidAmountPaise: 0,
      status: 'pending',
    },
  ];

  const booking: Booking = {
    id: bookingId,
    orderNumber,
    quotationId: quote.id,
    quoteNumber: quote.quoteNumber,
    customerId: quote.customerId || '',
    clientName: quote.clientName,
    clientPhone: quote.clientPhone,
    clientEmail: quote.clientEmail,
    storeId: quote.storeId,
    salesOwnerId: quote.salesOwnerId,
    salesOwnerName: teamAssignments?.salesOwnerName || quote.salesOwnerName || 'Senior Sales Executive',
    assignedDesignerId: teamAssignments?.designerId,
    assignedDesignerName: teamAssignments?.designerName || 'Lead Interior Designer',
    assignedProjectManagerId: teamAssignments?.projectManagerId,
    assignedProjectManagerName: teamAssignments?.projectManagerName || 'Rohit Kulkarni (Execution PM)',
    orderValuePaise: subtotalPaise,
    discountPaise,
    taxPaise,
    totalContractPaise,
    advanceRequiredPaise,
    totalCollectedPaise: advanceCollectedPaise,
    outstandingPaise: Math.max(0, totalContractPaise - advanceCollectedPaise),
    milestoneSchedule,
    bookingDate: now,
    targetHandoverDate: handoverDate,
    expectedCompletionDate: handoverDate,
    status: 'confirmed',
    notes: `Converted from Quotation ${quote.quoteNumber}`,
    createdAt: now,
    updatedAt: now,
    createdBy: userEmail,
  };

  const projectCode = `PRJ-${orderNumber.split('-')[3]}`;
  const projectId = `proj_${Date.now()}`;
  const newProject: Project = {
    id: projectId,
    projectCode,
    bookingId,
    orderNumber,
    title: `${quote.clientName} - Premium Modular Interior Execution`,
    clientName: quote.clientName,
    clientPhone: quote.clientPhone,
    storeId: quote.storeId,
    projectManager: teamAssignments?.projectManagerName || 'Rohit Kulkarni (Execution PM)',
    siteSupervisor: 'Manoj Gowda (Site Supervisor)',
    assignedDesigner: teamAssignments?.designerName || 'Lead Interior Designer',
    currentStage: 'design_freeze',
    progressPercentage: 18, // 2 out of 11 milestones already completed
    snagCount: 0,
    openSnags: 0,
    startDate: now,
    targetCompletionDate: handoverDate,
    status: 'on_track',
    milestones: createDefaultProjectMilestones(handoverDate),
    createdAt: now,
    updatedAt: now,
    createdBy: userEmail,
  };

  try {
    await runTransaction(db, async (transaction) => {
      // 1. Mark quote converted
      const quoteRef = doc(db, 'quotations', quote.id);
      transaction.update(quoteRef, { status: 'converted', updatedAt: now });

      // 2. Insert booking
      const bookingRef = doc(db, 'bookings', bookingId);
      transaction.set(bookingRef, removeUndefinedFields(booking));

      // 3. Insert linked execution project
      const projectRef = doc(db, 'projects', projectId);
      transaction.set(projectRef, removeUndefinedFields(newProject));

      // 4. If advance received, insert initial payment receipt
      if (advanceCollectedPaise > 0) {
        const paymentId = `pay_${Date.now()}`;
        const paymentReceipt: Payment = {
          id: paymentId,
          paymentId: `PAY-${Date.now().toString().slice(-6)}`,
          receiptNumber: `EL-RCP-${Date.now().toString().slice(-6)}`,
          bookingId,
          orderNumber,
          projectId,
          projectCode,
          customerId: quote.customerId,
          clientName: quote.clientName,
          storeId: quote.storeId,
          amountPaise: advanceCollectedPaise,
          paymentMode: 'NEFT_RTGS',
          transactionRef: `INIT-ADV-${Date.now().toString().slice(-6)}`,
          milestone: '10_booking_advance',
          milestoneName: 'Booking Advance (10%)',
          invoiceNumber: `INV-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`,
          paymentDate: todayStr,
          status: 'cleared',
          verificationStatus: 'verified',
          verifiedBy: userEmail,
          verifiedAt: now,
          enteredBy: userEmail,
          notes: 'Booking confirmation advance received',
          createdAt: now,
          updatedAt: now,
          createdBy: userEmail,
        };
        const paymentRef = doc(db, 'payments', paymentId);
        transaction.set(paymentRef, removeUndefinedFields(paymentReceipt));
      }
    });

    await logAuditEvent('CONVERT_QUOTE_TO_BOOKING', 'Booking', bookingId, `Quotation ${quote.quoteNumber} converted to Order ${orderNumber}`, quote.storeId);
    return booking;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `bookings/${bookingId}`);
  }
}

// Payment operations (Strictly Immutable: Updates restricted to audited adjustments/reversals)
export async function recordPayment(payment: Payment): Promise<void> {
  const paymentRef = doc(db, 'payments', payment.id);
  const bookingRef = doc(db, 'bookings', payment.bookingId);
  const cleanPayment = removeUndefinedFields({
    ...payment,
    verificationStatus: payment.verificationStatus || 'pending_verification',
  });

  try {
    await runTransaction(db, async (transaction) => {
      const bookingSnap = await transaction.get(bookingRef);
      if (!bookingSnap.exists()) {
        throw new Error(`Booking ${payment.bookingId} not found`);
      }
      const bookingData = bookingSnap.data() as Booking;

      const adjustmentFactor = payment.isAdjustment ? -payment.amountPaise : payment.amountPaise;
      const newTotalCollected = Math.max(0, bookingData.totalCollectedPaise + adjustmentFactor);
      const newOutstanding = Math.max(0, bookingData.totalContractPaise - newTotalCollected);

      transaction.set(paymentRef, cleanPayment);

      transaction.update(bookingRef, {
        totalCollectedPaise: newTotalCollected,
        outstandingPaise: newOutstanding,
        updatedAt: new Date().toISOString(),
      });
    });

    await logAuditEvent(
      payment.isAdjustment ? 'PAYMENT_ADJUSTMENT' : 'RECEIVE_PAYMENT',
      'Payment',
      payment.id,
      `Receipt ${payment.receiptNumber} for ${payment.clientName} (Amount: ₹${(payment.amountPaise / 100).toLocaleString('en-IN')})`,
      payment.storeId
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `payments/${payment.id}`);
  }
}

/**
 * Authorizes or rejects a recorded payment voucher. Restricted to finance managers and admins.
 */
export async function verifyPayment(
  paymentId: string,
  approved: boolean,
  userEmail: string,
  userRole: string,
  rejectionReason?: string
): Promise<void> {
  if (!AUTHORIZED_FINANCE_ROLES.includes(userRole)) {
    throw new Error(`Access Denied: Only Finance Managers or Admins can verify payments. Current role: ${userRole}`);
  }
  const ref = doc(db, 'payments', paymentId);
  const now = new Date().toISOString();
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) throw new Error('Payment not found');
    const p = snap.data() as Payment;

    const updatePayload: Partial<Payment> = {
      verificationStatus: approved ? 'verified' : 'rejected',
      verifiedBy: userEmail,
      verifiedAt: now,
      rejectionReason: approved ? undefined : (rejectionReason || 'Rejected by finance audit'),
      status: approved ? 'cleared' : 'bounced',
      updatedAt: now,
    };

    await updateDoc(ref, removeUndefinedFields(updatePayload));
    await logAuditEvent(
      approved ? 'VERIFY_PAYMENT' : 'REJECT_PAYMENT',
      'Payment',
      paymentId,
      `Payment voucher ${p.receiptNumber} (${p.clientName}) ${approved ? 'verified' : 'rejected'} by ${userEmail} (${userRole})`,
      p.storeId
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `payments/${paymentId}`);
  }
}

/**
 * Reverses a payment through an auditable adjustment.
 * Does not delete the original record; marks it reversed and inserts a linked adjustment record.
 * Restricted to finance managers and admins.
 */
export async function reversePayment(
  paymentId: string,
  reason: string,
  userEmail: string,
  userRole: string
): Promise<void> {
  if (!AUTHORIZED_FINANCE_ROLES.includes(userRole)) {
    throw new Error(`Access Denied: Only Finance Managers or Admins can reverse payments. Current role: ${userRole}`);
  }
  if (!reason || !reason.trim()) {
    throw new Error('An auditable justification reason is required to reverse a payment.');
  }

  const paymentRef = doc(db, 'payments', paymentId);
  const now = new Date().toISOString();

  try {
    await runTransaction(db, async (transaction) => {
      const snap = await transaction.get(paymentRef);
      if (!snap.exists()) throw new Error('Payment record not found');
      const orig = snap.data() as Payment;

      if (orig.verificationStatus === 'reversed' || orig.isAdjustment) {
        throw new Error('This payment has already been reversed or is an adjustment record.');
      }

      const bookingRef = doc(db, 'bookings', orig.bookingId);
      const bookingSnap = await transaction.get(bookingRef);
      if (!bookingSnap.exists()) throw new Error('Associated booking not found');
      const booking = bookingSnap.data() as Booking;

      // 1. Mark original payment as reversed
      transaction.update(paymentRef, {
        status: 'adjusted',
        verificationStatus: 'reversed',
        reversedBy: userEmail,
        reversalReason: reason.trim(),
        reversedAt: now,
        updatedAt: now,
      });

      // 2. Create auditable linked reversal adjustment
      const adjId = `pay_adj_${Date.now()}`;
      const adjustmentRecord: Payment = {
        id: adjId,
        paymentId: `ADJ-${Date.now().toString().slice(-6)}`,
        receiptNumber: `EL-ADJ-${Date.now().toString().slice(-6)}`,
        bookingId: orig.bookingId,
        orderNumber: orig.orderNumber || booking.orderNumber,
        clientName: orig.clientName,
        storeId: orig.storeId,
        storeName: orig.storeName,
        amountPaise: orig.amountPaise,
        paymentMode: 'ADJUSTMENT',
        transactionRef: `REV-OF-${orig.receiptNumber}`,
        milestone: orig.milestone,
        milestoneName: `Reversal of ${orig.receiptNumber}`,
        paymentDate: now.split('T')[0],
        status: 'adjusted',
        verificationStatus: 'verified',
        isAdjustment: true,
        adjustmentReason: reason.trim(),
        originalPaymentId: paymentId,
        enteredBy: userEmail,
        verifiedBy: userEmail,
        verifiedAt: now,
        notes: `Audited financial reversal: ${reason.trim()}`,
        createdAt: now,
        updatedAt: now,
        createdBy: userEmail,
      };

      const adjRef = doc(db, 'payments', adjId);
      transaction.set(adjRef, removeUndefinedFields(adjustmentRecord));

      // 3. Atomically adjust booking balance
      const newTotalCollected = Math.max(0, (booking.totalCollectedPaise || 0) - orig.amountPaise);
      const newOutstanding = Math.max(0, (booking.totalContractPaise || 0) - newTotalCollected);

      transaction.update(bookingRef, {
        totalCollectedPaise: newTotalCollected,
        outstandingPaise: newOutstanding,
        updatedAt: now,
      });
    });

    await logAuditEvent(
      'REVERSE_PAYMENT',
      'Payment',
      paymentId,
      `Payment reversed: ${reason}. Audited adjustment generated by finance (${userEmail}).`
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `payments/${paymentId}`);
  }
}

/**
 * Updates an execution milestone on a project (comments, status, owner, photos).
 */
export async function updateProjectMilestone(
  projectId: string,
  milestoneKey: MilestoneKey,
  updates: {
    status?: ProjectMilestone['status'];
    ownerName?: string;
    ownerRole?: string;
    dueDate?: string;
    newComment?: string;
    photoUrl?: string;
  },
  userEmail: string
): Promise<void> {
  const ref = doc(db, 'projects', projectId);
  const now = new Date().toISOString();

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) throw new Error('Project not found');
    const project = snap.data() as Project;

    const milestones = project.milestones ? [...project.milestones] : createDefaultProjectMilestones(project.targetCompletionDate);
    const msIdx = milestones.findIndex((m) => m.milestoneKey === milestoneKey);
    if (msIdx === -1) throw new Error(`Milestone ${milestoneKey} not found`);

    const currentMs = milestones[msIdx];
    const isNowCompleted = updates.status === 'completed' && currentMs.status !== 'completed';

    const comments = [...(currentMs.comments || [])];
    if (updates.newComment && updates.newComment.trim()) {
      comments.push({
        id: `cm_${Date.now()}`,
        author: userEmail,
        text: updates.newComment.trim(),
        date: now,
      });
    }

    const photoUrls = [...(currentMs.photoUrls || [])];
    if (updates.photoUrl && updates.photoUrl.trim()) {
      photoUrls.push(updates.photoUrl.trim());
    }

    milestones[msIdx] = {
      ...currentMs,
      status: updates.status || currentMs.status,
      ownerName: updates.ownerName || currentMs.ownerName,
      ownerRole: updates.ownerRole || currentMs.ownerRole,
      dueDate: updates.dueDate || currentMs.dueDate,
      completedAt: isNowCompleted ? now : currentMs.completedAt,
      comments,
      photoUrls,
    };

    const completedCount = milestones.filter((m) => m.status === 'completed').length;
    const progressPercentage = Math.round((completedCount / milestones.length) * 100);

    const hasOverdueMilestones = milestones.some(
      (m) => m.status !== 'completed' && m.dueDate && m.dueDate < now.split('T')[0]
    );

    const projectStatus: Project['status'] = progressPercentage === 100
      ? 'completed'
      : hasOverdueMilestones
      ? 'delayed'
      : 'on_track';

    await updateDoc(ref, {
      milestones,
      progressPercentage,
      status: projectStatus,
      updatedAt: now,
    });

    await logAuditEvent(
      'UPDATE_MILESTONE',
      'Project',
      projectId,
      `Milestone "${currentMs.title}" updated to ${updates.status || currentMs.status} by ${userEmail}`,
      project.storeId
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `projects/${projectId}`);
  }
}

/**
 * Records final customer handover sign-off with star rating, comments, and key handover.
 */
export async function recordProjectHandover(
  projectId: string,
  handover: HandoverFeedback,
  userEmail: string
): Promise<void> {
  const ref = doc(db, 'projects', projectId);
  const now = new Date().toISOString();

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) throw new Error('Project not found');
    const project = snap.data() as Project;

    const milestones = project.milestones ? [...project.milestones] : createDefaultProjectMilestones(project.targetCompletionDate);
    const updatedMilestones = milestones.map((m) => ({
      ...m,
      status: 'completed' as const,
      completedAt: m.completedAt || now,
    }));

    await updateDoc(ref, {
      handoverFeedback: handover,
      milestones: updatedMilestones,
      currentStage: 'handover_completed',
      progressPercentage: 100,
      status: 'completed',
      actualCompletionDate: now.split('T')[0],
      updatedAt: now,
    });

    if (project.bookingId) {
      const bRef = doc(db, 'bookings', project.bookingId);
      await updateDoc(bRef, {
        status: 'completed',
        updatedAt: now,
      });
    }

    await logAuditEvent(
      'COMPLETE_HANDOVER',
      'Project',
      projectId,
      `Client handover completed for ${project.clientName}. Rating: ${handover.rating}/5 stars. Keys handed over: ${handover.keysHandedOver}`,
      project.storeId
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `projects/${projectId}`);
  }
}

/**
 * Receives materials against an itemized Purchase Order at site.
 * Tracks received quantity, updates pending quantity, and advances PO status.
 */
export async function receivePurchaseOrderItems(
  poId: string,
  receipts: { itemId: string; quantityReceivedNow: number }[],
  userEmail: string,
  deliveryNotes?: string
): Promise<void> {
  const ref = doc(db, 'purchaseOrders', poId);
  const now = new Date().toISOString();

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) throw new Error('Purchase Order not found');
    const po = snap.data() as PurchaseOrder;

    const updatedItems = (po.items || []).map((item) => {
      const match = receipts.find((r) => r.itemId === item.id);
      if (!match || match.quantityReceivedNow <= 0) return item;
      const newReceived = Math.min(item.quantity, (item.receivedQuantity || 0) + match.quantityReceivedNow);
      return {
        ...item,
        receivedQuantity: newReceived,
        pendingQuantity: Math.max(0, item.quantity - newReceived),
      };
    });

    const totalQty = updatedItems.reduce((sum, it) => sum + (it.quantity || 0), 0);
    const totalReceived = updatedItems.reduce((sum, it) => sum + (it.receivedQuantity || 0), 0);

    let newStatus: PurchaseOrder['status'] = po.status;
    if (totalReceived >= totalQty && totalQty > 0) {
      newStatus = 'completed';
    } else if (totalReceived > 0) {
      newStatus = 'partially_received';
    }

    const updatePayload: Partial<PurchaseOrder> = {
      items: updatedItems,
      status: newStatus,
      actualDeliveryDate: now.split('T')[0],
      deliveryNotes: deliveryNotes || po.deliveryNotes,
      updatedAt: now,
    };

    await updateDoc(ref, removeUndefinedFields(updatePayload));
    await logAuditEvent(
      'RECEIVE_PO_ITEMS',
      'PurchaseOrder',
      poId,
      `Received materials for PO ${po.poNumber}. Total received: ${totalReceived}/${totalQty}. Status: ${newStatus}`,
      po.storeId
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `purchaseOrders/${poId}`);
  }
}

// Projects Execution operations
export async function saveProject(project: Project, isNew = false): Promise<void> {
  const ref = doc(db, 'projects', project.id);
  const cleanData = removeUndefinedFields(project);
  try {
    if (isNew) {
      await setDoc(ref, cleanData);
      await logAuditEvent('CREATE_PROJECT', 'Project', project.id, `New project execution started: ${project.title}`, project.storeId);
    } else {
      await updateDoc(ref, cleanData);
      await logAuditEvent('UPDATE_PROJECT', 'Project', project.id, `Project ${project.projectCode} stage: ${project.currentStage} (${project.progressPercentage}%)`, project.storeId);
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, `projects/${project.id}`);
  }
}

// Vendors operations
export async function saveVendor(vendor: Vendor, isNew = false): Promise<void> {
  const ref = doc(db, 'vendors', vendor.id);
  const cleanData = removeUndefinedFields(vendor);
  try {
    if (isNew) {
      await setDoc(ref, cleanData);
      await logAuditEvent('CREATE_VENDOR', 'Vendor', vendor.id, `Registered vendor: ${vendor.companyName}`);
    } else {
      await updateDoc(ref, cleanData);
      await logAuditEvent('UPDATE_VENDOR', 'Vendor', vendor.id, `Updated vendor: ${vendor.companyName}`);
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, `vendors/${vendor.id}`);
  }
}

// Purchase Orders operations (purchaseOrders collection)
export async function savePurchaseOrder(po: PurchaseOrder, isNew = false): Promise<void> {
  const ref = doc(db, 'purchaseOrders', po.id);
  const cleanData = removeUndefinedFields(po);
  try {
    if (isNew) {
      await setDoc(ref, cleanData);
      await logAuditEvent('CREATE_PO', 'PurchaseOrder', po.id, `Issued PO ${po.poNumber} to ${po.vendorName}`, po.storeId);
    } else {
      await updateDoc(ref, cleanData);
      await logAuditEvent('UPDATE_PO', 'PurchaseOrder', po.id, `Updated PO ${po.poNumber} status: ${po.status}`, po.storeId);
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, `purchaseOrders/${po.id}`);
  }
}

// Employees operations
export async function saveEmployee(emp: Employee, isNew = false): Promise<void> {
  const ref = doc(db, 'employees', emp.id);
  const cleanData = removeUndefinedFields(emp);
  try {
    if (isNew) {
      await setDoc(ref, cleanData);
      await logAuditEvent('CREATE_EMPLOYEE', 'Employee', emp.id, `Added team member: ${emp.fullName} (${emp.role})`, emp.storeId);
    } else {
      await updateDoc(ref, cleanData);
      await logAuditEvent('UPDATE_EMPLOYEE', 'Employee', emp.id, `Updated team member profile: ${emp.fullName}`, emp.storeId);
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, `employees/${emp.id}`);
  }
}

// Targets operations (targets collection)
export async function saveTargetAOP(target: TargetAOP, isNew = false): Promise<void> {
  const ref = doc(db, 'targets', target.id);
  const cleanData = removeUndefinedFields(target);
  try {
    if (isNew) {
      await setDoc(ref, cleanData);
      await logAuditEvent('CREATE_TARGET', 'TargetAOP', target.id, `Created AOP target for ${target.storeName || target.targetType} (${target.month} ${target.financialYear})`, target.storeId);
    } else {
      await updateDoc(ref, cleanData);
      await logAuditEvent('UPDATE_TARGET', 'TargetAOP', target.id, `Updated AOP target for ${target.storeName || target.targetType}`, target.storeId);
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, `targets/${target.id}`);
  }
}

// Expenses operations with approval limits
export const STORE_MANAGER_EXPENSE_LIMIT_PAISE = 2500000; // ₹25,000

export async function saveExpense(expense: Expense, isNew = false): Promise<void> {
  const ref = doc(db, 'expenses', expense.id);
  const cleanData = removeUndefinedFields(expense);
  try {
    if (isNew) {
      await setDoc(ref, cleanData);
      await logAuditEvent(
        'CREATE_EXPENSE',
        'Expense',
        expense.id,
        `Expense filed: ${expense.title} (Amount: ₹${(expense.amountPaise / 100).toLocaleString('en-IN')}, Status: ${expense.status})`,
        expense.storeId
      );
    } else {
      await updateDoc(ref, cleanData);
      await logAuditEvent(
        'UPDATE_EXPENSE',
        'Expense',
        expense.id,
        `Updated expense: ${expense.title} -> ${expense.status}`,
        expense.storeId
      );
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, `expenses/${expense.id}`);
  }
}

/**
 * Enforces approval limits and writes immutable audit trail for expenses.
 * Store Managers: up to ₹25,000
 * General Manager / Finance Manager / Super Admin: Unlimited
 */
export async function approveExpense(
  expenseId: string,
  approved: boolean,
  userEmail: string,
  userName: string,
  userRole: string,
  rejectionReason?: string
): Promise<void> {
  const ref = doc(db, 'expenses', expenseId);
  const now = new Date().toISOString();

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) throw new Error('Expense record not found');
    const exp = snap.data() as Expense;

    // Check approval limits
    if (userRole === 'store_manager' && exp.amountPaise > STORE_MANAGER_EXPENSE_LIMIT_PAISE) {
      throw new Error(
        `Approval Limit Exceeded: Store Managers can only approve expenses up to ₹25,000. This expense of ₹${(exp.amountPaise / 100).toLocaleString('en-IN')} requires General Manager or Finance authorization.`
      );
    }

    const canAuthorize = ['super_admin', 'general_manager', 'business_manager', 'store_manager', 'finance_manager'].includes(userRole);
    if (!canAuthorize) {
      throw new Error(`Unauthorized: User role '${userRole}' does not hold expense approval authority.`);
    }

    const updatePayload: Partial<Expense> = {
      status: approved ? 'approved' : 'rejected',
      approvedBy: userEmail,
      approvedByName: userName || userEmail,
      approvedByRole: userRole,
      approvalDate: now,
      rejectionReason: approved ? undefined : (rejectionReason || 'Rejected by management review'),
      updatedAt: now,
    };

    await updateDoc(ref, removeUndefinedFields(updatePayload));
    await logAuditEvent(
      approved ? 'APPROVE_EXPENSE' : 'REJECT_EXPENSE',
      'Expense',
      expenseId,
      `Expense "${exp.title}" (${(exp.amountPaise / 100).toLocaleString('en-IN')} INR) ${approved ? 'APPROVED' : 'REJECTED'} by ${userName || userEmail} (${userRole})${rejectionReason ? `: ${rejectionReason}` : ''}`,
      exp.storeId
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `expenses/${expenseId}`);
  }
}

// Integration Logs operations (integrationLogs collection)
export async function saveIntegrationLog(log: IntegrationLog): Promise<void> {
  const ref = doc(db, 'integrationLogs', log.id);
  const cleanData = removeUndefinedFields(log);
  try {
    await setDoc(ref, cleanData);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `integrationLogs/${log.id}`);
  }
}

// Global Settings operations
export async function saveERPConfig(config: ERPConfigSettings): Promise<void> {
  const ref = doc(db, 'settings', 'global_erp_config');
  try {
    await setDoc(ref, {
      id: 'global_erp_config',
      key: 'enterprise_settings',
      value: JSON.stringify(config),
      updatedAt: new Date().toISOString(),
      updatedBy: auth.currentUser?.email || 'admin@elaraliving.in',
    });
    await logAuditEvent('UPDATE_CONFIG', 'Setting', 'global_erp_config', `Updated enterprise tax, discount limits & business settings`);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'settings/global_erp_config');
  }
}

// Delete Record (restricted & audited)
export async function deleteRecord(collectionName: string, id: string, entityLabel: string, storeId?: string): Promise<void> {
  if (collectionName === 'payments') {
    throw new Error('Critical Security Violation: Payments are immutable and cannot be deleted.');
  }
  if (collectionName === 'leadActivities') {
    throw new Error('Critical Security Violation: Historical lead activity logs are immutable and cannot be deleted.');
  }
  const ref = doc(db, collectionName, id);
  try {
    await deleteDoc(ref);
    await logAuditEvent('DELETE_RECORD', collectionName, id, `Deleted record: ${entityLabel}`, storeId);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `${collectionName}/${id}`);
  }
}
