// Advanced Quotation Management 2.0 Types & Interfaces for Elara Living ERP

export type QuotationType = 'regular' | 'modular';

export type QuotationStatus =
  | 'draft'
  | 'created'
  | 'pending_approval'
  | 'changes_requested'
  | 'approved'
  | 'shared'
  | 'pending_client_approval'
  | 'accepted'
  | 'rejected'
  | 'expired'
  | 'converted'
  | 'archived';

export type QuotationApprovalStatus =
  | 'draft'
  | 'pending_approval'
  | 'changes_requested'
  | 'approved'
  | 'rejected';

export type QuotationClientStatus =
  | 'not_shared'
  | 'shared'
  | 'pending_client_approval'
  | 'accepted'
  | 'rejected'
  | 'converted';

export type UOMType =
  | 'Sq. Ft.'
  | 'Sq. Mtr.'
  | 'RFT'
  | 'RMT'
  | 'Nos.'
  | 'Set'
  | 'Pair'
  | 'Lumpsum'
  | 'Job'
  | 'Day';

export const STANDARD_UOMS: UOMType[] = [
  'Sq. Ft.',
  'Sq. Mtr.',
  'RFT',
  'RMT',
  'Nos.',
  'Set',
  'Pair',
  'Lumpsum',
  'Job',
  'Day',
];

export const STANDARD_AREAS = [
  'Modular Kitchen',
  'Kitchen Accessories & Utility',
  'Master Bedroom',
  'Bedroom 1',
  'Bedroom 2',
  'Kids Bedroom',
  'Guest Bedroom',
  'Living Room',
  'Dining Room',
  'Foyer & Entryway',
  'Pooja Room',
  'Study / Home Office',
  'Balcony / Deck',
  'Bathrooms',
  'Whole Home Turnkey',
  'Other Interior Works',
] as const;

export const STANDARD_CATEGORIES = [
  'Modular Kitchen',
  'Wardrobes & Storage',
  'Living & TV Units',
  'Woodwork & Panelling',
  'False Ceiling & Gypsum',
  'Electrical & Smart Lighting',
  'Civil & Tiling Works',
  'Painting & Finishes',
  'Luxury Countertops (Quartz/Granite)',
  'Hardware & Motion Systems',
  'Glass & Metal Partitions',
  'Luxury Appliances & Sinks',
  'Loose Furniture & Decor',
  'Services & Handling',
] as const;

export interface ItemMaster {
  id: string;
  itemCode: string; // e.g. MK-BASE-01
  itemName: string;
  name?: string; // alias
  category: string;
  subcategory?: string;
  description: string;
  materialSpec?: string;
  specifications?: string; // alias
  imageUrl?: string;
  defaultUom: UOMType | string;
  uom?: UOMType | string; // alias
  defaultSellingRatePaise: number;
  standardRatePaise?: number; // alias
  internalCostRatePaise: number;
  internalCostPaise?: number; // alias
  gstRate: number; // e.g. 18
  serviceChargePct?: number;
  calculationFormula?: 'area_sqft' | 'running_feet' | 'unit_count' | 'lumpsum';
  active: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface QuotationVersion {
  versionNumber: number;
  versionLabel: string; // "v1.0", "v2.0"
  quotationSnapshotJson: string; // Snapshot of items & totals
  changedBy: string;
  changedAt: string;
  changeRemarks: string;
  subtotalPaise: number;
  totalPaise: number;
  diffSummary?: {
    itemsCount: number;
    priceDeltaPaise: number;
    summaryText: string;
  };
}

export interface QuotationApprovalRecord {
  id: string;
  requestedBy: string;
  requestedAt: string;
  approverRole: string; // 'store_manager' | 'general_manager' | 'super_admin'
  approverName?: string;
  status: 'pending' | 'approved' | 'changes_requested' | 'rejected';
  comments?: string;
  decisionDate?: string;
  discountPercentageRequested?: number;
  maxPermittedDiscountPct?: number;
}

export interface QuotationClientApproval {
  shareToken: string;
  shareUrl?: string;
  sharedAt: string;
  expiresAt: string;
  status: 'shared' | 'viewed' | 'accepted' | 'rejected' | 'changes_requested';
  clientDecisionDate?: string;
  clientName?: string;
  clientSignatureText?: string;
  comments?: string;
  revoked: boolean;
}

export const AREA_OPTIONS = STANDARD_AREAS;
export const CATEGORY_OPTIONS = STANDARD_CATEGORIES;
export const UOM_OPTIONS = STANDARD_UOMS;

export interface QuotationItemDimension {
  widthInches?: number;
  heightInches?: number;
  depthInches?: number;
  widthMm?: number;
  heightMm?: number;
  depthMm?: number;
  formula?: 'sqft' | 'rft' | 'unit' | 'manual';
  formulaExplanation?: string;
}

export interface QuotationItem {
  id: string;
  sNo: number;
  area: string;
  category: string;
  itemCode?: string;
  name?: string;
  description: string;
  specifications?: string;
  materialSpec?: string;
  notes?: string;
  imageUrl?: string;
  dimensions?: QuotationItemDimension;
  dimensionsText?: string;
  quantity: number;
  uom: UOMType | string;
  uspPaise?: number; // Unit Selling Price in integer paise
  sellingPricePaise?: number; // Alias for uspPaise
  internalCostPaise?: number; // Internal cost rate in paise (strictly internal, never in client PDF)
  grossPaise?: number; // quantity * uspPaise
  grossPricePaise?: number; // Alias for grossPaise
  discountType?: 'percentage' | 'fixed';
  discountValue?: number; // % (e.g. 5) or fixed rupees (e.g. 5000)
  discountPercentage?: number;
  discountPaise?: number; // Net discount deduction in paise
  taxablePaise?: number;
  finalPricePaise?: number; // grossPaise - discountPaise
  gstRate?: number; // e.g. 18
  gstPaise?: number;
  lineTotalPaise?: number; // finalPricePaise + gstPaise
  sortOrder?: number;
  isCustomItem?: boolean;
  componentBreakdown?: Array<{
    name: string;
    spec: string;
    qty: number;
    uom: string;
    ratePaise?: number;
  }>;
}

export interface QuotationPaymentMilestone {
  id: string;
  title?: string;
  milestoneName?: string; // e.g. "Booking / Advance", "Design Freeze", "Production Dispatch", "Handover"
  percentage: number; // e.g. 30, 20, 40, 10 (Total must be 100%)
  amountPaise?: number;
  triggerEvent?: string;
  tentativeDueDate?: string;
  description?: string;
}

export const DEFAULT_PAYMENT_MILESTONES: QuotationPaymentMilestone[] = [
  {
    id: 'ms_1',
    title: '1. Booking Advance & Site Survey',
    milestoneName: 'Booking Advance & Site Survey',
    percentage: 10,
    triggerEvent: 'Signed approval & commencement of detailed laser 3D site survey',
  },
  {
    id: 'ms_2',
    title: '2. 3D Design Freeze & Production Sign-off',
    milestoneName: '3D Design Freeze & Production Sign-off',
    percentage: 40,
    triggerEvent: 'Approval of final 3D photorealistic renders, MEP schematics & material samples',
  },
  {
    id: 'ms_3',
    title: '3. Factory Production Completion & Dispatch',
    milestoneName: 'Factory Production Completion & Dispatch',
    percentage: 40,
    triggerEvent: 'Prior to factory dispatch from Elara Living automated precision CNC plant',
  },
  {
    id: 'ms_4',
    title: '4. Quality Handover & Technical Sign-off',
    milestoneName: 'Quality Handover & Technical Sign-off',
    percentage: 10,
    triggerEvent: 'Post complete site installation, Blum/Hafele hardware testing & snag clearance',
  },
];

export interface ServiceChargeItem {
  id: string;
  title?: string;
  name?: string; // e.g. "Design & Architectural 3D Fees", "Site Handling & Freight", "Deep Cleaning"
  chargeType: 'fixed' | 'percentage' | 'percentage_subtotal' | 'percentage_items';
  percentage?: number;
  value?: number; // Rupee amount or percentage
  amountPaise: number;
  isTaxable: boolean;
  gstRate?: number;
  gstPaise?: number;
}

export const DEFAULT_SERVICE_CHARGES: ServiceChargeItem[] = [
  {
    id: 'sc_logistics',
    title: 'Factory Freight, Logistics & Heavy Site Handling',
    name: 'Factory Freight, Logistics & Heavy Site Handling',
    chargeType: 'fixed',
    amountPaise: 1500000, // ₹15,000
    isTaxable: true,
    gstRate: 18,
    gstPaise: 270000,
  },
  {
    id: 'sc_consultation',
    title: 'Architectural 3D Visualisation & Turnkey Project Supervision',
    name: 'Architectural 3D Visualisation & Turnkey Project Supervision',
    chargeType: 'fixed',
    amountPaise: 2500000, // ₹25,000
    isTaxable: true,
    gstRate: 18,
    gstPaise: 450000,
  },
];

export interface BankDetailsConfig {
  bankName: string;
  accountName?: string;
  accountHolder?: string;
  accountNumber: string;
  accountType?: string;
  ifscCode?: string;
  ifsc?: string;
  branch: string;
  gstin: string;
  panNumber?: string;
  upiId?: string;
}

export const DEFAULT_BANK_DETAILS: BankDetailsConfig[] = [
  {
    bankName: 'HDFC Bank Ltd',
    accountName: 'ELARA LIVING PRIVATE LIMITED',
    accountHolder: 'ELARA LIVING PRIVATE LIMITED',
    accountNumber: '50200088921456',
    accountType: 'Current Account',
    ifscCode: 'HDFC0001200',
    ifsc: 'HDFC0001200',
    branch: '100 Feet Road, Indiranagar, Bengaluru',
    gstin: '29AABCE1234F1Z5',
    panNumber: 'AABCE1234F',
    upiId: 'elaraliving@hdfcbank',
  },
  {
    bankName: 'ICICI Bank Ltd',
    accountName: 'ELARA LIVING PRIVATE LIMITED',
    accountHolder: 'ELARA LIVING PRIVATE LIMITED',
    accountNumber: '000205032891',
    accountType: 'Current Account',
    ifscCode: 'ICIC0000002',
    ifsc: 'ICIC0000002',
    branch: 'MG Road Flagship Branch, Bengaluru',
    gstin: '29AABCE1234F1Z5',
    panNumber: 'AABCE1234F',
    upiId: 'elaraliving@icici',
  },
];

export const TERMS_PRESETS = [
  {
    name: 'Standard Luxury Modular Warranty (10-Year)',
    terms:
      '1. Action TESA HDHMR Grade I carcases carry a 10-year comprehensive moisture & delamination warranty.\n2. Lifetime mechanical movement warranty on Blum Tandembox & Häfele motion systems.\n3. 45 working days guaranteed site handover from the date of final 3D technical drawing sign-off.\n4. Site readiness including complete flooring, granite installation, and electrical points must be provided prior to cabinet delivery.\n5. Quotation valid for 15 days from issuance date.',
  },
  {
    name: 'Comprehensive Turnkey Residential Terms',
    terms:
      '1. Complete scope covering modular cabinetry, false ceiling, painting (Asian Paints Royale), and lighting fixtures.\n2. Snag clearance within 7 days of installation completion.\n3. Payment milestones must be settled prior to next execution stage commencement.\n4. 10-year warranty on HDHMR woodwork and 2-year on electrical and sanitary installations.\n5. Quotation valid for 30 calendar days.',
  },
  {
    name: 'Compact Fast-Track Execution',
    terms:
      '1. Guaranteed express installation within 30 days from 3D sign-off.\n2. 5-year replacement warranty on all acrylic shutters and soft-close hinges.\n3. 50% advance on sign-off, 50% on site delivery.\n4. Quotation valid for 10 days.',
  },
];

export interface QuotationTemplateConfig {
  id: string;
  name: string;
  layout: 'detailed' | 'compact' | 'modular' | 'turnkey';
  showItemImages: boolean;
  showMaterialSpecs: boolean;
  showDimensionsSheet: boolean;
  showBankDetails: boolean;
  showWarrantyBadge: boolean;
  brandColor: string;
  headerTitle: string;
  footerNote: string;
}

export const DEFAULT_TEMPLATES: QuotationTemplateConfig[] = [
  {
    id: 'tmpl_detailed',
    name: '1. Detailed Architectural Proposal (With 3D Specs & Images)',
    layout: 'detailed',
    showItemImages: true,
    showMaterialSpecs: true,
    showDimensionsSheet: true,
    showBankDetails: true,
    showWarrantyBadge: true,
    brandColor: '#d97706',
    headerTitle: 'BESPOKE ARCHITECTURAL & INTERIOR ESTIMATE',
    footerNote: 'Thank you for choosing Elara Living. Crafted with precision.',
  },
  {
    id: 'tmpl_compact',
    name: '2. Compact Commercial BOQ (Itemized Matrix)',
    layout: 'compact',
    showItemImages: false,
    showMaterialSpecs: false,
    showDimensionsSheet: false,
    showBankDetails: true,
    showWarrantyBadge: true,
    brandColor: '#0f172a',
    headerTitle: 'COMMERCIAL BILL OF QUANTITIES (BOQ)',
    footerNote: 'All rates valid for 15 days from date of presentation.',
  },
  {
    id: 'tmpl_modular',
    name: '3. Modular Kitchen & Wardrobe Specialist Specification',
    layout: 'modular',
    showItemImages: true,
    showMaterialSpecs: true,
    showDimensionsSheet: true,
    showBankDetails: true,
    showWarrantyBadge: true,
    brandColor: '#b45309',
    headerTitle: 'MODULAR CABINETRY & FITTINGS SCHEDULE',
    footerNote: 'Lifetime hardware warranty powered by Blum & Hafele motion systems.',
  },
  {
    id: 'tmpl_turnkey',
    name: '4. Turnkey Luxury Home Master Proposal',
    layout: 'turnkey',
    showItemImages: true,
    showMaterialSpecs: true,
    showDimensionsSheet: true,
    showBankDetails: true,
    showWarrantyBadge: true,
    brandColor: '#0369a1',
    headerTitle: 'TURNKEY HOME EXECUTION & DESIGN CONTRACT',
    footerNote: 'Elara Living: Complete luxury handover guaranteed in 45 days.',
  },
];
