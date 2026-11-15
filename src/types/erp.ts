/**
 * Core Domain Models & Types for Elara Living ERP
 * All amounts stored strictly as integer paise (1 Rupee = 100 Paise).
 */

export type NavigationTab =
  | 'dashboard'
  | 'leads'
  | 'customers'
  | 'site_visits'
  | 'design'
  | 'design_studio'
  | 'quotations'
  | 'bookings'
  | 'payments'
  | 'projects'
  | 'procurement'
  | 'employees'
  | 'stores'
  | 'targets_aop'
  | 'expenses'
  | 'reports'
  | 'integrations'
  | 'ai_assistant'
  | 'settings'
  | 'user_management';

export interface LeadActivity {
  id: string;
  leadId: string;
  leadName?: string;
  storeId?: string;
  type: 'call' | 'meeting' | 'whatsapp' | 'email' | 'site_visit' | 'note' | 'status_change';
  title: string;
  description: string;
  performedBy: string;
  performedByEmail?: string;
  nextAction?: string;
  nextFollowUpDate?: string;
  date: string;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
}

export interface Notification {
  id: string;
  recipientUserId?: string;
  recipientEmail?: string;
  title: string;
  message: string;
  type: 'approval_request' | 'milestone_update' | 'site_alert' | 'system';
  read: boolean;
  linkUrl?: string;
  createdAt: string;
  createdBy: string;
}

export interface IntegrationLog {
  id: string;
  service: 'whatsapp' | 'google_sheets' | 'gmail' | 'google_calendar' | 'google_drive';
  status: string;
  messageId?: string;
  recipient?: string;
  details: string;
  timestamp: string;
  triggeredBy: string;
}

export interface Store {
  id: string;
  name: string;
  code: string;
  city: string;
  address: string;
  phone: string;
  email: string;
  managerName: string;
  active: boolean;
  monthlyTargetPaise: number;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
}

export type LeadStage =
  | 'new'
  | 'contacted'
  | 'qualified'
  | 'site_visit_scheduled'
  | 'design_in_progress'
  | 'quotation_sent'
  | 'negotiation'
  | 'booked'
  | 'lost'
  | 'not_interested'
  | 'duplicate'
  | 'on_hold'
  | 'won'
  | 'quotation_shared'
  | 'design_presentation';

export type PropertyType = '2BHK' | '3BHK' | '4BHK' | 'Villa' | 'Penthouse' | 'Commercial' | 'Plot / Independent House';

export type ProjectScope =
  | 'modular_kitchen'
  | 'wardrobes'
  | 'full_home_interior'
  | 'renovation'
  | 'luxury_turnkey'
  | 'kitchen'
  | 'wardrobe'
  | 'full_home'
  | 'other';

export interface Lead {
  id: string;
  leadId?: string; // Unique human-readable ID e.g. EL-LD-2026-001
  clientName: string;
  phone: string;
  email?: string;
  city?: string;
  propertyLocation?: string;
  propertyType: PropertyType;
  requirement?: 'kitchen' | 'wardrobe' | 'full_home' | 'other' | string;
  projectType: ProjectScope;
  budgetRangePaise: number; // Estimated project value in integer paise
  source: string;
  partnerOrArchitectName?: string;
  stage: LeadStage;
  storeId: string;
  assignedTo?: string; // Employee ID
  assignedToName?: string;
  assignedDesignerId?: string; // Designer Employee ID
  assignedDesignerName?: string;
  priority?: 'low' | 'medium' | 'high' | 'urgent';
  nextFollowUpDate?: string;
  followUpDate?: string; // Backward compatibility
  remarks?: string;
  notes?: string;
  lostReason?: string;
  dateReceived?: string;
  lastContactedAt?: string;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
}

export interface CustomerPreference {
  designStyle?: string; // e.g. Minimalist Italian, Modern Luxury, Contemporary, Neo-Classical
  materialPreferences?: string[]; // e.g. HDHMR Acrylic, Fluted Glass, Quartz, Veneer
  colorPalette?: string; // e.g. Champagne & Charcoal, Warm Walnut & Cream
  appliancesBrand?: string; // e.g. Bosch, Miele, Häfele, Siemens
  budgetEstimatePaise?: number;
}

export interface CommunicationConsent {
  whatsapp: boolean;
  email: boolean;
  phoneCall: boolean;
  sms: boolean;
}

export interface CustomerInteraction {
  id: string;
  date: string;
  type: 'call' | 'visit' | 'quote' | 'design_meeting' | 'whatsapp' | 'email' | 'note';
  summary: string;
  performedBy: string;
}

export interface Customer {
  id: string;
  customerId?: string; // e.g. EL-CUST-2026-0042
  name: string;
  phone: string;
  alternatePhone?: string;
  email?: string;
  address: string;
  city: string;
  pinCode?: string;
  projectLocation?: string;
  propertyType?: PropertyType;
  storeId: string;
  leadId?: string;
  preferences?: CustomerPreference;
  communicationConsent?: CommunicationConsent;
  notes?: string;
  interactionHistory?: CustomerInteraction[];
  createdAt: string;
  updatedAt: string;
  createdBy: string;
}

export interface SiteVisitMeasurement {
  room: string; // e.g. Modular Kitchen, Master Wardrobe, Foyer
  lengthMm?: number;
  widthMm?: number;
  heightMm?: number;
  plumbingShaftOffset?: string;
  electricalPointsVerified: boolean;
  wallPlumbOk: boolean;
  dampnessScanned: boolean;
  observations: string;
}

export interface SiteVisit {
  id: string;
  visitCode?: string; // e.g. SV-2026-0104
  leadId?: string;
  customerId?: string;
  clientName: string;
  clientPhone?: string;
  siteAddress: string;
  visitDate: string;
  visitSlot: string;
  assignedStaffId?: string;
  assignedStaffName?: string;
  assignedRole?: 'designer' | 'sales_executive' | 'site_engineer';
  assignedEngineer: string; // backwards compatibility
  storeId: string;
  status: 'scheduled' | 'in_progress' | 'completed' | 'rescheduled' | 'cancelled';
  outcome?: 'measurements_captured' | 'design_consultation_complete' | 'quote_requested' | 'rescheduled' | 'client_postponed' | string;
  measurements?: SiteVisitMeasurement[];
  measurementsTaken: boolean;
  checklistNotes?: string;
  visitNotes?: string;
  photoUrls?: string[];
  nextAction?: string;
  nextActionDueDate?: string;
  googleCalendarSynced?: boolean;
  googleCalendarEventId?: string;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
}

export interface DesignRevision {
  revisionNumber: number; // 1, 2, 3...
  revisionLabel: string; // "Rev 1.0", "Rev 2.0"
  roomOrArea: string;
  designBrief: string;
  designerId?: string;
  designerName: string;
  referenceImageUrls?: string[];
  drawingUrls?: string[];
  notes?: string;
  customerFeedback?: string;
  approvalStatus: 'draft' | 'in_review' | 'client_feedback_pending' | 'approved' | 'rejected' | 'revision_requested';
  approvalDate?: string;
  approvedBy?: string;
  createdAt: string;
}

export interface DesignProject {
  id: string;
  projectCode?: string; // e.g. DP-2026-004
  leadId?: string;
  customerId?: string;
  projectName: string;
  leadOrClientName: string;
  roomOrArea: string;
  designBrief?: string;
  storeId: string;
  designerId?: string;
  designerName: string;
  currentPhase:
    | 'concept_moodboard'
    | '2d_space_plan'
    | '3d_renders'
    | 'technical_drawings'
    | 'client_signoff'
    | 'production_ready';
  version: string;
  currentRevisionNumber: number;
  revisions?: DesignRevision[];
  referenceImageUrls?: string[];
  drawingUrls?: string[];
  driveFolderUrl?: string;
  notes?: string;
  customerFeedback?: string;
  approvalStatus?: 'draft' | 'in_review' | 'client_feedback_pending' | 'approved' | 'rejected' | 'revision_requested';
  approvalDate?: string;
  clientApproved: boolean;
  clientApprovedAt?: string;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
}

export interface BOQItem {
  id: string;
  category: 'Modular Kitchen' | 'Wardrobes' | 'Living & Dining' | 'False Ceiling' | 'Electrical & Lighting' | 'Civil & Painting' | 'Luxury Appliances' | 'Hardware & Fittings';
  description: string;
  materialSpec: string;
  dimensions?: string;
  unit: 'Sq.Ft' | 'R.Ft' | 'Units' | 'L.S' | 'Sets';
  quantity: number;
  ratePaise: number;
  lineDiscountPct?: number;
  taxablePaise?: number;
  gstRate: number;
  gstPaise?: number;
  lineTotalPaise: number;
}

export * from './quotation';
import {
  QuotationType,
  QuotationStatus,
  QuotationApprovalStatus,
  QuotationClientStatus,
  QuotationItem,
  QuotationPaymentMilestone,
  ServiceChargeItem,
  QuotationVersion,
  QuotationApprovalRecord,
  QuotationClientApproval,
  BankDetailsConfig,
} from './quotation';

export interface Quotation {
  id: string;
  quoteNumber: string; // e.g. EL-QT-2026-0012 or EL/QTN/2026-27/0001
  quotationNumber?: string; // Standardized EL/QTN/2026-27/0001
  quotationName?: string; // Descriptive project quotation title
  type?: QuotationType; // 'regular' | 'modular'
  sourceType?: 'lead' | 'project' | 'new_customer';
  revisionNumber?: number; // 1, 2, 3...
  parentQuoteId?: string; // Links multiple revisions
  leadId?: string;
  customerId?: string;
  projectId?: string;
  projectName?: string;
  clientName: string;
  clientPhone?: string;
  clientEmail?: string;
  propertyAddress?: string;
  projectScope?: string;
  storeId: string;
  salesOwnerId?: string;
  salesOwnerName?: string;
  assignedSalesManagerId?: string;
  assignedSalesManagerName?: string;
  assignedDesignerId?: string;
  assignedDesignerName?: string;
  financialYear?: string;
  quotationDate?: string;
  version: number;
  subtotalPaise: number;
  taxableSubtotalPaise?: number;
  initialSubtotalPaise?: number;
  itemDiscountsPaise?: number;
  discountPercentage: number;
  discountPaise: number;
  overallDiscountPercentage?: number;
  overallDiscountPaise?: number;
  requestedDiscountPercentage?: number;
  discountApproved: boolean;
  discountApprover?: string;
  discountApproverRole?: string;
  discountApprovalDate?: string;
  discountApprovalReason?: string;
  gstPaise: number;
  totalPaise: number;
  totalInternalCostPaise?: number;
  grossProfitPaise?: number;
  grossMarginPercentage?: number;
  status: QuotationStatus | 'draft' | 'pending_approval' | 'approved' | 'shared' | 'accepted' | 'rejected' | 'converted';
  approvalStatus?: QuotationApprovalStatus;
  clientStatus?: QuotationClientStatus;
  rejectionReason?: string;
  itemsJson: string; // JSON string of BOQItem[] or QuotationItem[]
  items?: QuotationItem[];
  serviceCharges?: ServiceChargeItem[];
  paymentPlan?: QuotationPaymentMilestone[];
  paymentMilestones?: QuotationPaymentMilestone[];
  designerName?: string;
  scopeOfWork?: string;
  internalCostPaise?: number;
  lineDiscountPaise?: number;
  templateId?: string;
  bankDetails?: BankDetailsConfig;
  approvalHistory?: QuotationApprovalRecord[];
  clientApproval?: QuotationClientApproval;
  versions?: QuotationVersion[];
  archived?: boolean;
  validUntil: string;
  paymentTerms?: string;
  termsAndConditions?: string;
  notes?: string;
  sharedViaEmailAt?: string;
  sharedViaWhatsAppAt?: string;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
}

export interface BookingPaymentMilestone {
  id: string;
  name: string; // e.g. "Booking Advance (10%)", "Design & Production Freeze (40%)", "Factory Dispatch (40%)", "Site Installation & Handover (10%)"
  percentage: number;
  amountPaise: number;
  dueDate: string;
  paidAmountPaise: number;
  status: 'pending' | 'partially_paid' | 'paid' | 'overdue';
}

export interface Booking {
  id: string;
  orderNumber: string;
  quotationId?: string;
  quoteNumber?: string;
  customerId?: string;
  clientName: string;
  clientPhone?: string;
  clientEmail?: string;
  storeId: string;
  storeName?: string;
  salesOwnerId?: string;
  salesOwnerName?: string;
  assignedDesignerId?: string;
  assignedDesignerName?: string;
  assignedProjectManagerId?: string;
  assignedProjectManagerName?: string;
  orderValuePaise: number;
  discountPaise: number;
  taxPaise: number;
  totalContractPaise: number;
  advanceRequiredPaise: number;
  totalCollectedPaise: number;
  outstandingPaise: number;
  milestoneSchedule?: BookingPaymentMilestone[];
  bookingDate: string;
  targetHandoverDate: string;
  expectedCompletionDate?: string;
  status: 'confirmed' | 'design_in_progress' | 'production' | 'installation' | 'completed' | 'cancelled';
  notes?: string;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
}

export type PaymentMode = 'NEFT_RTGS' | 'UPI' | 'CREDIT_CARD' | 'DEBIT_CARD' | 'CHEQUE' | 'ADJUSTMENT';
export type PaymentVerificationStatus = 'pending_verification' | 'verified' | 'rejected' | 'reversed';

export interface Payment {
  id: string;
  paymentId?: string;
  receiptNumber: string;
  bookingId: string;
  orderNumber?: string;
  projectId?: string;
  projectCode?: string;
  customerId?: string;
  clientName: string;
  storeId: string;
  storeName?: string;
  amountPaise: number;
  paymentMode: PaymentMode;
  transactionRef: string;
  milestone: '10_booking_advance' | '40_design_freeze' | '40_factory_dispatch' | '10_handover' | 'custom' | string;
  milestoneName?: string;
  invoiceNumber?: string;
  receiptAttachmentUrl?: string;
  paymentDate: string;
  status: 'received' | 'cleared' | 'bounced' | 'adjusted';
  verificationStatus: PaymentVerificationStatus;
  verifiedBy?: string;
  verifiedAt?: string;
  rejectionReason?: string;
  isAdjustment?: boolean;
  adjustmentReason?: string;
  reversedBy?: string;
  reversalReason?: string;
  reversedAt?: string;
  originalPaymentId?: string;
  enteredBy?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
}

export type ProjectStage =
  | 'design_freeze'
  | 'factory_procurement'
  | 'modular_manufacturing'
  | 'delivered_to_site'
  | 'installation'
  | 'snagging'
  | 'handover_completed';

export type MilestoneKey =
  | 'design_approved'
  | 'site_measurement_completed'
  | 'material_ordered'
  | 'production_started'
  | 'production_completed'
  | 'quality_check'
  | 'dispatch'
  | 'installation_started'
  | 'installation_completed'
  | 'snag_list'
  | 'final_handover';

export interface MilestoneComment {
  id: string;
  author: string;
  text: string;
  date: string;
}

export interface ProjectMilestone {
  id: string;
  milestoneKey: MilestoneKey;
  stepNumber: number; // 1 through 11
  title: string;
  status: 'pending' | 'in_progress' | 'completed' | 'delayed';
  ownerName: string;
  ownerRole?: string;
  dueDate: string;
  completedAt?: string;
  comments: MilestoneComment[];
  photoUrls: string[];
}

export interface HandoverFeedback {
  rating: number; // 1 to 5 stars
  customerComments: string;
  signedBy: string;
  signedAt: string;
  keysHandedOver: boolean;
  warrantyCardIssued: boolean;
  careGuideShared: boolean;
}

export interface Project {
  id: string;
  projectCode: string;
  bookingId: string;
  orderNumber?: string;
  title: string;
  clientName: string;
  clientPhone?: string;
  storeId: string;
  storeName?: string;
  projectManager: string;
  siteSupervisor: string;
  assignedDesigner?: string;
  currentStage: ProjectStage;
  progressPercentage: number;
  snagCount: number;
  openSnags: number;
  startDate: string;
  targetCompletionDate: string;
  actualCompletionDate?: string;
  status: 'on_track' | 'delayed' | 'critical' | 'completed';
  milestones?: ProjectMilestone[];
  handoverFeedback?: HandoverFeedback;
  delayReason?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
}

export interface Vendor {
  id: string;
  companyName: string;
  category: 'hardware' | 'plywood_boards' | 'laminates' | 'finishes_acrylic' | 'appliances' | 'glass_aluminum' | 'countertops' | 'civil_electrical';
  contactPerson: string;
  phone: string;
  email?: string;
  gstin?: string;
  city: string;
  paymentTerms: string;
  rating: number;
  active: boolean;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
}

export interface PurchaseOrderItem {
  id: string;
  materialName: string;
  category: string;
  unit: string;
  quantity: number;
  unitCostPaise: number;
  taxRate: number; // e.g. 18 for 18% GST
  taxPaise: number;
  lineTotalPaise: number;
  receivedQuantity: number;
  pendingQuantity: number;
}

export interface PurchaseOrder {
  id: string;
  poNumber: string;
  vendorId: string;
  vendorName: string;
  projectId?: string;
  projectCode?: string;
  clientName?: string;
  storeId: string;
  items?: PurchaseOrderItem[];
  subtotalPaise?: number;
  taxPaise?: number;
  amountPaise: number;
  status: 'draft' | 'issued' | 'acknowledged' | 'partially_received' | 'received_at_site' | 'completed' | 'cancelled';
  orderDate: string;
  expectedDeliveryDate: string;
  actualDeliveryDate?: string;
  itemsSummary: string;
  deliveryNotes?: string;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
}

export type EmployeeRole =
  | 'super_admin'
  | 'general_manager'
  | 'store_manager'
  | 'business_manager'
  | 'sales_executive'
  | 'interior_designer'
  | 'project_manager'
  | 'finance_manager'
  | 'senior_designer'
  | 'junior_designer'
  | 'site_engineer'
  | 'sales_consultant';

export interface Employee {
  id: string;
  employeeId: string;
  fullName: string;
  email: string;
  phone: string;
  designation: string;
  reportingManager: string;
  storeId: string;
  storeName?: string;
  joiningDate: string;
  active: boolean;
  role: EmployeeRole;
  department: 'Design' | 'Sales' | 'Projects & Execution' | 'Operations' | 'Procurement' | 'Management' | 'Finance' | string;
  commissionPct?: number;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
}

export type TargetType = 'company' | 'store' | 'employee';

export interface TargetAOP {
  id: string;
  targetType: TargetType;
  storeId?: string;
  storeName?: string;
  employeeId?: string;
  employeeName?: string;
  financialYear: string;
  month: string;
  targetSalesPaise: number;
  achievedSalesPaise: number;
  targetCollectionPaise: number;
  achievedCollectionPaise: number;
  leadsTarget: number;
  leadsAchieved: number;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
}

export interface Expense {
  id: string;
  expenseId?: string;
  title: string;
  storeId: string;
  storeName?: string;
  projectId?: string;
  projectCode?: string;
  clientName?: string;
  vendorId?: string;
  vendorName?: string;
  category:
    | 'Showroom Rent'
    | 'Display Mockup'
    | 'Marketing & Ads'
    | 'Travel & Site Survey'
    | 'Utilities'
    | 'Staff Welfare'
    | 'Tools & Software'
    | 'Sample Kits'
    | 'Site Consumables'
    | 'Miscellaneous';
  expenseDate: string;
  taxableAmountPaise: number;
  taxRate: number; // e.g. 18 for 18% GST
  taxPaise: number;
  amountPaise: number; // Gross total = taxable + tax
  paidTo: string;
  paymentMode: 'NEFT_RTGS' | 'UPI' | 'COMPANY_CARD' | 'PETTY_CASH' | 'CHEQUE' | string;
  transactionRef?: string;
  invoiceRef?: string;
  receiptAttachmentUrl?: string;
  submittedBy: string;
  submittedByName?: string;
  status: 'approved' | 'pending' | 'rejected';
  approvedBy?: string;
  approvedByName?: string;
  approvedByRole?: string;
  approvalDate?: string;
  rejectionReason?: string;
  requiresHigherApproval?: boolean;
  notes?: string;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
}

export interface AuditLog {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  storeId?: string;
  details: string;
  userEmail: string;
  userId?: string;
  timestamp: string;
}

export interface ERPConfigSettings {
  defaultGstRate: number; // e.g. 18
  standardDiscountLimitPct: number; // e.g. 8
  storeManagerDiscountLimitPct: number; // e.g. 15
  currencySymbol: string; // '₹'
  defaultTimezone: string; // 'Asia/Kolkata'
  companyName: string; // 'Elara Living'
  companyGstin: string;
  companyAddress: string;
  companyPhone: string;
  companyEmail: string;
}
