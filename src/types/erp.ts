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

export interface Customer {
  id: string;
  name: string;
  phone: string;
  email?: string;
  address: string;
  city: string;
  pinCode?: string;
  storeId: string;
  leadId?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
}

export interface SiteVisit {
  id: string;
  leadId?: string;
  clientName: string;
  clientPhone?: string;
  siteAddress: string;
  visitDate: string;
  visitSlot: string;
  assignedEngineer: string;
  storeId: string;
  status: 'scheduled' | 'completed' | 'rescheduled' | 'cancelled';
  checklistNotes?: string;
  measurementsTaken: boolean;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
}

export interface DesignProject {
  id: string;
  leadId?: string;
  customerId?: string;
  projectName: string;
  leadOrClientName: string;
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
  driveFolderUrl?: string;
  notes?: string;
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
  lineTotalPaise: number;
  gstRate: number;
}

export interface Quotation {
  id: string;
  quoteNumber: string;
  leadId?: string;
  customerId?: string;
  clientName: string;
  clientPhone?: string;
  clientEmail?: string;
  propertyAddress?: string;
  storeId: string;
  version: number;
  subtotalPaise: number;
  discountPaise: number;
  discountPercentage: number;
  discountApproved: boolean;
  discountApprover?: string;
  gstPaise: number;
  totalPaise: number;
  status: 'draft' | 'pending_approval' | 'shared' | 'accepted' | 'rejected' | 'converted';
  itemsJson: string; // JSON string of BOQItem[]
  validUntil: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
}

export interface Booking {
  id: string;
  orderNumber: string;
  quotationId?: string;
  customerId?: string;
  clientName: string;
  storeId: string;
  totalContractPaise: number;
  advanceRequiredPaise: number;
  totalCollectedPaise: number;
  outstandingPaise: number;
  bookingDate: string;
  targetHandoverDate: string;
  status: 'confirmed' | 'design_in_progress' | 'production' | 'installation' | 'completed' | 'cancelled';
  notes?: string;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
}

export type PaymentMode = 'NEFT_RTGS' | 'UPI' | 'CREDIT_CARD' | 'DEBIT_CARD' | 'CHEQUE' | 'ADJUSTMENT';

export interface Payment {
  id: string;
  receiptNumber: string;
  bookingId: string;
  clientName: string;
  storeId: string;
  amountPaise: number;
  paymentMode: PaymentMode;
  transactionRef: string;
  milestone: '10_booking_advance' | '40_design_freeze' | '40_factory_dispatch' | '10_handover' | 'custom';
  invoiceNumber?: string;
  paymentDate: string;
  status: 'received' | 'cleared' | 'bounced' | 'adjusted';
  isAdjustment?: boolean;
  adjustmentReason?: string;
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

export interface Project {
  id: string;
  projectCode: string;
  bookingId: string;
  title: string;
  clientName: string;
  storeId: string;
  projectManager: string;
  siteSupervisor: string;
  currentStage: ProjectStage;
  progressPercentage: number;
  snagCount: number;
  openSnags: number;
  startDate: string;
  targetCompletionDate: string;
  actualCompletionDate?: string;
  status: 'on_track' | 'delayed' | 'critical' | 'completed';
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

export interface PurchaseOrder {
  id: string;
  poNumber: string;
  vendorId: string;
  vendorName: string;
  projectId?: string;
  projectCode?: string;
  storeId: string;
  amountPaise: number;
  status: 'draft' | 'issued' | 'acknowledged' | 'dispatched' | 'received_at_site' | 'completed' | 'cancelled';
  orderDate: string;
  expectedDeliveryDate: string;
  itemsSummary: string;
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
  title: string;
  storeId: string;
  category: 'Showroom Rent' | 'Display Mockup' | 'Marketing & Ads' | 'Travel & Site Survey' | 'Utilities' | 'Staff Welfare' | 'Tools & Software' | 'Sample Kits' | 'Miscellaneous';
  amountPaise: number;
  expenseDate: string;
  paidTo: string;
  paymentMode: string;
  invoiceRef?: string;
  status: 'approved' | 'pending' | 'rejected';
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
