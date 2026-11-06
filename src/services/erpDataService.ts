import {
  collection,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  orderBy,
  runTransaction,
} from 'firebase/firestore';
import { db, auth, handleFirestoreError, OperationType, removeUndefinedFields } from '../firebase/config';
import {
  Store,
  Lead,
  LeadActivity,
  Customer,
  SiteVisit,
  DesignProject,
  Quotation,
  Booking,
  Payment,
  Project,
  Vendor,
  PurchaseOrder,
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

// Quotations operations
export async function saveQuotation(quote: Quotation, isNew = false): Promise<void> {
  const ref = doc(db, 'quotations', quote.id);
  const cleanData = removeUndefinedFields(quote);
  try {
    if (isNew) {
      await setDoc(ref, cleanData);
      await logAuditEvent('CREATE_QUOTATION', 'Quotation', quote.id, `Generated Quote ${quote.quoteNumber} for ${quote.clientName}`, quote.storeId);
    } else {
      await updateDoc(ref, cleanData);
      await logAuditEvent('UPDATE_QUOTATION', 'Quotation', quote.id, `Updated Quote ${quote.quoteNumber} status: ${quote.status}`, quote.storeId);
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, `quotations/${quote.id}`);
  }
}

// Transactional Booking Creation & Quotation Conversion
export async function convertQuotationToBooking(
  quote: Quotation,
  advanceCollectedPaise: number,
  handoverDate: string,
  userEmail: string
): Promise<Booking> {
  const bookingId = `book_${Date.now()}`;
  const orderNumber = `EL-${new Date().getFullYear()}-ORD-${Math.floor(1000 + Math.random() * 9000)}`;
  const now = new Date().toISOString();

  const booking: Booking = {
    id: bookingId,
    orderNumber,
    quotationId: quote.id,
    customerId: quote.customerId || '',
    clientName: quote.clientName,
    storeId: quote.storeId,
    totalContractPaise: quote.totalPaise,
    advanceRequiredPaise: Math.round(quote.totalPaise * 0.1),
    totalCollectedPaise: advanceCollectedPaise,
    outstandingPaise: quote.totalPaise - advanceCollectedPaise,
    bookingDate: now,
    targetHandoverDate: handoverDate,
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
    title: `${quote.clientName} - Modular Interior Execution`,
    clientName: quote.clientName,
    storeId: quote.storeId,
    projectManager: 'Lead Project Lead',
    siteSupervisor: 'Site Supervisor Assigned',
    currentStage: 'design_freeze',
    progressPercentage: 5,
    snagCount: 0,
    openSnags: 0,
    startDate: now,
    targetCompletionDate: handoverDate,
    status: 'on_track',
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
          receiptNumber: `EL-RCP-${Date.now().toString().slice(-6)}`,
          bookingId,
          clientName: quote.clientName,
          storeId: quote.storeId,
          amountPaise: advanceCollectedPaise,
          paymentMode: 'NEFT_RTGS',
          transactionRef: `INIT-ADV-${Date.now().toString().slice(-6)}`,
          milestone: '10_booking_advance',
          paymentDate: now.split('T')[0],
          status: 'received',
          notes: 'Booking confirmation advance',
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

// Payment operations (Strictly Immutable: Updates restricted to adjustments, no deletes)
export async function recordPayment(payment: Payment): Promise<void> {
  const paymentRef = doc(db, 'payments', payment.id);
  const bookingRef = doc(db, 'bookings', payment.bookingId);
  const cleanPayment = removeUndefinedFields(payment);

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

// Expenses operations
export async function saveExpense(expense: Expense, isNew = false): Promise<void> {
  const ref = doc(db, 'expenses', expense.id);
  const cleanData = removeUndefinedFields(expense);
  try {
    if (isNew) {
      await setDoc(ref, cleanData);
      await logAuditEvent('CREATE_EXPENSE', 'Expense', expense.id, `Recorded expense: ${expense.title} (₹${(expense.amountPaise / 100).toLocaleString('en-IN')})`, expense.storeId);
    } else {
      await updateDoc(ref, cleanData);
      await logAuditEvent('UPDATE_EXPENSE', 'Expense', expense.id, `Updated expense status: ${expense.title} -> ${expense.status}`, expense.storeId);
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, `expenses/${expense.id}`);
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
