export type UserRole =
  | 'super_admin'
  | 'general_manager'
  | 'store_manager'
  | 'business_manager'
  | 'sales_executive'
  | 'interior_designer'
  | 'project_manager'
  | 'finance_manager';

export type UserStatus = 'active' | 'pending' | 'deactivated';

export interface AppUser {
  id: string; // usually auth.uid
  uid: string;
  email: string;
  displayName?: string;
  photoURL?: string;
  role: UserRole;
  assignedStoreId?: string; // storeId for Store Managers & Designers
  status: UserStatus;
  invitedBy?: string;
  lastLoginAt?: string;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
}

export type PermissionAction = 'view' | 'create' | 'edit' | 'delete' | 'export' | 'approve';

export type ERPModule =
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
  | 'targets'
  | 'expenses'
  | 'reports'
  | 'integrations'
  | 'ai_assistant'
  | 'settings'
  | 'user_management';

export type ModulePermissions = Record<PermissionAction, boolean>;

export type RolePermissions = Record<ERPModule, ModulePermissions>;

export const DEFAULT_ROLE_PERMISSIONS: Record<UserRole, RolePermissions> = {
  super_admin: {
    dashboard: { view: true, create: true, edit: true, delete: true, export: true, approve: true },
    leads: { view: true, create: true, edit: true, delete: true, export: true, approve: true },
    customers: { view: true, create: true, edit: true, delete: true, export: true, approve: true },
    site_visits: { view: true, create: true, edit: true, delete: true, export: true, approve: true },
    design: { view: true, create: true, edit: true, delete: true, export: true, approve: true },
    design_studio: { view: true, create: true, edit: true, delete: true, export: true, approve: true },
    quotations: { view: true, create: true, edit: true, delete: true, export: true, approve: true },
    bookings: { view: true, create: true, edit: true, delete: true, export: true, approve: true },
    payments: { view: true, create: true, edit: true, delete: false, export: true, approve: true }, // payments immutable
    projects: { view: true, create: true, edit: true, delete: true, export: true, approve: true },
    procurement: { view: true, create: true, edit: true, delete: true, export: true, approve: true },
    employees: { view: true, create: true, edit: true, delete: true, export: true, approve: true },
    stores: { view: true, create: true, edit: true, delete: true, export: true, approve: true },
    targets: { view: true, create: true, edit: true, delete: true, export: true, approve: true },
    expenses: { view: true, create: true, edit: true, delete: true, export: true, approve: true },
    reports: { view: true, create: true, edit: true, delete: true, export: true, approve: true },
    integrations: { view: true, create: true, edit: true, delete: true, export: true, approve: true },
    ai_assistant: { view: true, create: true, edit: true, delete: true, export: true, approve: true },
    settings: { view: true, create: true, edit: true, delete: true, export: true, approve: true },
    user_management: { view: true, create: true, edit: true, delete: true, export: true, approve: true },
  },
  general_manager: {
    dashboard: { view: true, create: false, edit: false, delete: false, export: true, approve: true },
    leads: { view: true, create: true, edit: true, delete: false, export: true, approve: true },
    customers: { view: true, create: true, edit: true, delete: false, export: true, approve: true },
    site_visits: { view: true, create: true, edit: true, delete: false, export: true, approve: true },
    design: { view: true, create: true, edit: true, delete: false, export: true, approve: true },
    design_studio: { view: true, create: true, edit: true, delete: false, export: true, approve: true },
    quotations: { view: true, create: true, edit: true, delete: false, export: true, approve: true },
    bookings: { view: true, create: true, edit: true, delete: false, export: true, approve: true },
    payments: { view: true, create: true, edit: true, delete: false, export: true, approve: true },
    projects: { view: true, create: true, edit: true, delete: false, export: true, approve: true },
    procurement: { view: true, create: true, edit: true, delete: false, export: true, approve: true },
    employees: { view: true, create: true, edit: true, delete: false, export: true, approve: true },
    stores: { view: true, create: false, edit: true, delete: false, export: true, approve: true },
    targets: { view: true, create: true, edit: true, delete: false, export: true, approve: true },
    expenses: { view: true, create: true, edit: true, delete: false, export: true, approve: true },
    reports: { view: true, create: false, edit: false, delete: false, export: true, approve: true },
    integrations: { view: true, create: false, edit: false, delete: false, export: false, approve: false },
    ai_assistant: { view: true, create: true, edit: false, delete: false, export: false, approve: false },
    settings: { view: true, create: false, edit: false, delete: false, export: false, approve: false },
    user_management: { view: true, create: true, edit: true, delete: false, export: true, approve: true },
  },
  store_manager: {
    dashboard: { view: true, create: false, edit: false, delete: false, export: true, approve: false },
    leads: { view: true, create: true, edit: true, delete: false, export: true, approve: true },
    customers: { view: true, create: true, edit: true, delete: false, export: true, approve: false },
    site_visits: { view: true, create: true, edit: true, delete: false, export: true, approve: true },
    design: { view: true, create: true, edit: true, delete: false, export: false, approve: true },
    design_studio: { view: true, create: true, edit: true, delete: false, export: true, approve: true },
    quotations: { view: true, create: true, edit: true, delete: false, export: true, approve: true },
    bookings: { view: true, create: true, edit: true, delete: false, export: true, approve: false },
    payments: { view: true, create: true, edit: false, delete: false, export: true, approve: false },
    projects: { view: true, create: false, edit: true, delete: false, export: false, approve: false },
    procurement: { view: true, create: false, edit: false, delete: false, export: false, approve: false },
    employees: { view: true, create: false, edit: false, delete: false, export: false, approve: false },
    stores: { view: true, create: false, edit: false, delete: false, export: false, approve: false },
    targets: { view: true, create: false, edit: false, delete: false, export: false, approve: false },
    expenses: { view: true, create: true, edit: false, delete: false, export: false, approve: false },
    reports: { view: true, create: false, edit: false, delete: false, export: true, approve: false },
    integrations: { view: false, create: false, edit: false, delete: false, export: false, approve: false },
    ai_assistant: { view: true, create: true, edit: false, delete: false, export: false, approve: false },
    settings: { view: false, create: false, edit: false, delete: false, export: false, approve: false },
    user_management: { view: false, create: false, edit: false, delete: false, export: false, approve: false },
  },
  business_manager: {
    dashboard: { view: true, create: false, edit: false, delete: false, export: true, approve: false },
    leads: { view: true, create: true, edit: true, delete: false, export: true, approve: true },
    customers: { view: true, create: true, edit: true, delete: false, export: true, approve: false },
    site_visits: { view: true, create: true, edit: false, delete: false, export: false, approve: false },
    design: { view: true, create: false, edit: false, delete: false, export: false, approve: false },
    design_studio: { view: true, create: false, edit: false, delete: false, export: false, approve: false },
    quotations: { view: true, create: true, edit: true, delete: false, export: true, approve: true },
    bookings: { view: true, create: true, edit: true, delete: false, export: true, approve: false },
    payments: { view: true, create: false, edit: false, delete: false, export: true, approve: false },
    projects: { view: true, create: false, edit: false, delete: false, export: false, approve: false },
    procurement: { view: false, create: false, edit: false, delete: false, export: false, approve: false },
    employees: { view: true, create: false, edit: false, delete: false, export: false, approve: false },
    stores: { view: true, create: false, edit: false, delete: false, export: false, approve: false },
    targets: { view: true, create: true, edit: true, delete: false, export: true, approve: false },
    expenses: { view: true, create: false, edit: false, delete: false, export: false, approve: false },
    reports: { view: true, create: false, edit: false, delete: false, export: true, approve: false },
    integrations: { view: false, create: false, edit: false, delete: false, export: false, approve: false },
    ai_assistant: { view: true, create: true, edit: false, delete: false, export: false, approve: false },
    settings: { view: false, create: false, edit: false, delete: false, export: false, approve: false },
    user_management: { view: false, create: false, edit: false, delete: false, export: false, approve: false },
  },
  sales_executive: {
    dashboard: { view: true, create: false, edit: false, delete: false, export: false, approve: false },
    leads: { view: true, create: true, edit: true, delete: false, export: false, approve: false },
    customers: { view: true, create: true, edit: false, delete: false, export: false, approve: false },
    site_visits: { view: true, create: true, edit: true, delete: false, export: false, approve: false },
    design: { view: true, create: false, edit: false, delete: false, export: false, approve: false },
    design_studio: { view: true, create: true, edit: true, delete: false, export: false, approve: false },
    quotations: { view: true, create: true, edit: true, delete: false, export: true, approve: false },
    bookings: { view: true, create: false, edit: false, delete: false, export: false, approve: false },
    payments: { view: true, create: true, edit: false, delete: false, export: false, approve: false },
    projects: { view: false, create: false, edit: false, delete: false, export: false, approve: false },
    procurement: { view: false, create: false, edit: false, delete: false, export: false, approve: false },
    employees: { view: false, create: false, edit: false, delete: false, export: false, approve: false },
    stores: { view: false, create: false, edit: false, delete: false, export: false, approve: false },
    targets: { view: true, create: false, edit: false, delete: false, export: false, approve: false },
    expenses: { view: false, create: false, edit: false, delete: false, export: false, approve: false },
    reports: { view: false, create: false, edit: false, delete: false, export: false, approve: false },
    integrations: { view: false, create: false, edit: false, delete: false, export: false, approve: false },
    ai_assistant: { view: true, create: true, edit: false, delete: false, export: false, approve: false },
    settings: { view: false, create: false, edit: false, delete: false, export: false, approve: false },
    user_management: { view: false, create: false, edit: false, delete: false, export: false, approve: false },
  },
  interior_designer: {
    dashboard: { view: true, create: false, edit: false, delete: false, export: false, approve: false },
    leads: { view: true, create: false, edit: false, delete: false, export: false, approve: false },
    customers: { view: true, create: false, edit: false, delete: false, export: false, approve: false },
    site_visits: { view: true, create: true, edit: true, delete: false, export: false, approve: false },
    design: { view: true, create: true, edit: true, delete: false, export: true, approve: false },
    design_studio: { view: true, create: true, edit: true, delete: false, export: true, approve: false },
    quotations: { view: true, create: true, edit: true, delete: false, export: true, approve: false },
    bookings: { view: true, create: false, edit: false, delete: false, export: false, approve: false },
    payments: { view: false, create: false, edit: false, delete: false, export: false, approve: false },
    projects: { view: true, create: false, edit: true, delete: false, export: false, approve: false },
    procurement: { view: false, create: false, edit: false, delete: false, export: false, approve: false },
    employees: { view: false, create: false, edit: false, delete: false, export: false, approve: false },
    stores: { view: false, create: false, edit: false, delete: false, export: false, approve: false },
    targets: { view: false, create: false, edit: false, delete: false, export: false, approve: false },
    expenses: { view: false, create: false, edit: false, delete: false, export: false, approve: false },
    reports: { view: false, create: false, edit: false, delete: false, export: false, approve: false },
    integrations: { view: false, create: false, edit: false, delete: false, export: false, approve: false },
    ai_assistant: { view: true, create: true, edit: false, delete: false, export: false, approve: false },
    settings: { view: false, create: false, edit: false, delete: false, export: false, approve: false },
    user_management: { view: false, create: false, edit: false, delete: false, export: false, approve: false },
  },
  project_manager: {
    dashboard: { view: true, create: false, edit: false, delete: false, export: false, approve: false },
    leads: { view: false, create: false, edit: false, delete: false, export: false, approve: false },
    customers: { view: true, create: false, edit: false, delete: false, export: false, approve: false },
    site_visits: { view: true, create: true, edit: true, delete: false, export: false, approve: false },
    design: { view: true, create: false, edit: false, delete: false, export: false, approve: false },
    design_studio: { view: true, create: false, edit: false, delete: false, export: false, approve: false },
    quotations: { view: false, create: false, edit: false, delete: false, export: false, approve: false },
    bookings: { view: true, create: false, edit: false, delete: false, export: false, approve: false },
    payments: { view: false, create: false, edit: false, delete: false, export: false, approve: false },
    projects: { view: true, create: true, edit: true, delete: false, export: true, approve: true },
    procurement: { view: true, create: true, edit: true, delete: false, export: true, approve: true },
    employees: { view: false, create: false, edit: false, delete: false, export: false, approve: false },
    stores: { view: false, create: false, edit: false, delete: false, export: false, approve: false },
    targets: { view: false, create: false, edit: false, delete: false, export: false, approve: false },
    expenses: { view: true, create: true, edit: false, delete: false, export: false, approve: false },
    reports: { view: true, create: false, edit: false, delete: false, export: true, approve: false },
    integrations: { view: false, create: false, edit: false, delete: false, export: false, approve: false },
    ai_assistant: { view: true, create: true, edit: false, delete: false, export: false, approve: false },
    settings: { view: false, create: false, edit: false, delete: false, export: false, approve: false },
    user_management: { view: false, create: false, edit: false, delete: false, export: false, approve: false },
  },
  finance_manager: {
    dashboard: { view: true, create: false, edit: false, delete: false, export: true, approve: true },
    leads: { view: false, create: false, edit: false, delete: false, export: false, approve: false },
    customers: { view: true, create: false, edit: false, delete: false, export: true, approve: false },
    site_visits: { view: false, create: false, edit: false, delete: false, export: false, approve: false },
    design: { view: false, create: false, edit: false, delete: false, export: false, approve: false },
    design_studio: { view: false, create: false, edit: false, delete: false, export: false, approve: false },
    quotations: { view: true, create: false, edit: false, delete: false, export: true, approve: true },
    bookings: { view: true, create: false, edit: false, delete: false, export: true, approve: true },
    payments: { view: true, create: true, edit: true, delete: false, export: true, approve: true },
    projects: { view: false, create: false, edit: false, delete: false, export: false, approve: false },
    procurement: { view: true, create: true, edit: true, delete: false, export: true, approve: true },
    employees: { view: true, create: false, edit: false, delete: false, export: true, approve: false },
    stores: { view: true, create: false, edit: false, delete: false, export: true, approve: false },
    targets: { view: true, create: true, edit: true, delete: false, export: true, approve: true },
    expenses: { view: true, create: true, edit: true, delete: false, export: true, approve: true },
    reports: { view: true, create: true, edit: true, delete: false, export: true, approve: true },
    integrations: { view: false, create: false, edit: false, delete: false, export: false, approve: false },
    ai_assistant: { view: true, create: true, edit: false, delete: false, export: false, approve: false },
    settings: { view: true, create: false, edit: true, delete: false, export: false, approve: true },
    user_management: { view: false, create: false, edit: false, delete: false, export: false, approve: false },
  },
};

export const ROLE_DISPLAY_NAMES: Record<UserRole, string> = {
  super_admin: 'Super Admin',
  general_manager: 'General Manager',
  store_manager: 'Store Manager',
  business_manager: 'Business Manager',
  sales_executive: 'Sales Executive',
  interior_designer: 'Interior Designer',
  project_manager: 'Project Manager',
  finance_manager: 'Finance Manager',
};
