import React, { useState, useEffect } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { auth, testFirestoreConnection, checkRedirectResult } from './firebase/config';
import {
  NavigationTab,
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
  AuditLog,
  ERPConfigSettings,
} from './types/erp';
import { AppUser, RolePermissions, DEFAULT_ROLE_PERMISSIONS } from './types/auth';
import {
  subscribeToCollection,
  DEFAULT_ERP_CONFIG,
} from './services/erpDataService';
import { syncUserProfile } from './services/authService';
import { bootstrapSystemDefaults } from './services/seedData';
import { LoginPage } from './components/auth/LoginPage';
import { AccountPendingScreen } from './components/auth/AccountPendingScreen';
import { Sidebar } from './components/layout/Sidebar';
import { Header } from './components/layout/Header';
import { DashboardView } from './components/dashboard/DashboardView';
import { LeadsView } from './components/crm/LeadsView';
import { CustomersView } from './components/customers/CustomersView';
import { SiteVisitsView } from './components/site_visits/SiteVisitsView';
import { DesignView } from './components/design/DesignView';
import { QuotationsView } from './components/quotations/QuotationsView';
import { BookingsView } from './components/bookings/BookingsView';
import { PaymentsView } from './components/payments/PaymentsView';
import { ProjectsExecutionView } from './components/projects/ProjectsExecutionView';
import { ProcurementView } from './components/procurement/ProcurementView';
import { EmployeesView } from './components/employees/EmployeesView';
import { StoresView } from './components/stores/StoresView';
import { TargetsAOPView } from './components/targets/TargetsAOPView';
import { ExpensesView } from './components/expenses/ExpensesView';
import { ReportsView } from './components/reports/ReportsView';
import { IntegrationsView } from './components/integrations/IntegrationsView';
import { AIAssistantView } from './components/ai/AIAssistantView';
import { SettingsView } from './components/settings/SettingsView';
import { UserManagementView } from './components/admin/UserManagementView';
import { DesignStudioWorkspace } from './modules/design-studio';

const ACTIVE_TAB_SESSION_KEY = 'elara_erp_active_tab';

export default function App() {
  const [currentUser, setCurrentUser] = useState<AppUser | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [currentTab, setCurrentTabState] = useState<NavigationTab>(() => {
    try {
      const saved = typeof window !== 'undefined' ? window.sessionStorage.getItem(ACTIVE_TAB_SESSION_KEY) : null;
      return (saved as NavigationTab) || 'dashboard';
    } catch {
      return 'dashboard';
    }
  });
  const setCurrentTab = (tab: NavigationTab) => {
    setCurrentTabState(tab);
    try {
      if (typeof window !== 'undefined') window.sessionStorage.setItem(ACTIVE_TAB_SESSION_KEY, tab);
    } catch {
      // Ignore storage error
    }
  };
  const [selectedStoreId, setSelectedStoreId] = useState<string>('all');

  // Real-time Firestore State Collections
  const [appUsers, setAppUsers] = useState<AppUser[]>([]);
  const [stores, setStores] = useState<Store[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [leadActivities, setLeadActivities] = useState<LeadActivity[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [siteVisits, setSiteVisits] = useState<SiteVisit[]>([]);
  const [designProjects, setDesignProjects] = useState<DesignProject[]>([]);
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [targets, setTargets] = useState<TargetAOP[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [erpConfig, setErpConfig] = useState<ERPConfigSettings>(DEFAULT_ERP_CONFIG);
  const [customRolePermissions, setCustomRolePermissions] = useState<Record<string, RolePermissions>>(DEFAULT_ROLE_PERMISSIONS);

  // Contextual Linking states
  const [pendingLeadForVisit, setPendingLeadForVisit] = useState<Lead | null>(null);
  const [pendingBookingForPayment, setPendingBookingForPayment] = useState<Booking | null>(null);
  const [authInitError, setAuthInitError] = useState<string | null>(null);

  // Initialize Auth & Profile Synchronization
  useEffect(() => {
    testFirestoreConnection();

    // Check if user is returning from a signInWithRedirect
    checkRedirectResult()
      .then((cred) => {
        if (cred?.user) {
          console.info('Redirect sign-in completed successfully for:', cred.user.email);
        }
      })
      .catch((err) => {
        console.error('Redirect sign-in resolution error:', err);
        setAuthInitError(err?.message || String(err));
      });

    const unsubAuth = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      if (fbUser) {
        try {
          const profile = await syncUserProfile(fbUser);
          setCurrentUser(profile);
        } catch (err) {
          console.error('Failed to sync profile:', err);
        }
      } else {
        setCurrentUser(null);
      }
      setAuthLoading(false);
    });
    return () => unsubAuth();
  }, []);

  // Real-time Listeners (active when authenticated)
  useEffect(() => {
    if (!firebaseUser) return;

    const unsubUsers = subscribeToCollection<AppUser>('users', setAppUsers, 'createdAt', 'desc');
    const unsubStores = subscribeToCollection<Store>('stores', setStores, 'createdAt', 'asc');
    const unsubLeads = subscribeToCollection<Lead>('leads', setLeads, 'createdAt', 'desc');
    const unsubActivities = subscribeToCollection<LeadActivity>('leadActivities', setLeadActivities, 'createdAt', 'desc');
    const unsubCust = subscribeToCollection<Customer>('customers', setCustomers, 'createdAt', 'desc');
    const unsubVisits = subscribeToCollection<SiteVisit>('siteVisits', setSiteVisits, 'visitDate', 'asc');
    const unsubDesign = subscribeToCollection<DesignProject>('designProjects', setDesignProjects, 'createdAt', 'desc');
    const unsubQuotes = subscribeToCollection<Quotation>('quotations', setQuotations, 'createdAt', 'desc');
    const unsubBookings = subscribeToCollection<Booking>('bookings', setBookings, 'createdAt', 'desc');
    const unsubPayments = subscribeToCollection<Payment>('payments', setPayments, 'paymentDate', 'desc');
    const unsubProjects = subscribeToCollection<Project>('projects', setProjects, 'createdAt', 'desc');
    const unsubVendors = subscribeToCollection<Vendor>('vendors', setVendors, 'companyName', 'asc');
    const unsubPOs = subscribeToCollection<PurchaseOrder>('purchaseOrders', setPurchaseOrders, 'orderDate', 'desc');
    const unsubEmployees = subscribeToCollection<Employee>('employees', setEmployees, 'fullName', 'asc');
    const unsubTargets = subscribeToCollection<TargetAOP>('targets', setTargets, 'createdAt', 'desc');
    const unsubExpenses = subscribeToCollection<Expense>('expenses', setExpenses, 'expenseDate', 'desc');
    const unsubLogs = subscribeToCollection<AuditLog>('auditLogs', setAuditLogs, 'timestamp', 'desc');

    return () => {
      if (unsubUsers) unsubUsers();
      if (unsubStores) unsubStores();
      if (unsubLeads) unsubLeads();
      if (unsubActivities) unsubActivities();
      if (unsubCust) unsubCust();
      if (unsubVisits) unsubVisits();
      if (unsubDesign) unsubDesign();
      if (unsubQuotes) unsubQuotes();
      if (unsubBookings) unsubBookings();
      if (unsubPayments) unsubPayments();
      if (unsubProjects) unsubProjects();
      if (unsubVendors) unsubVendors();
      if (unsubPOs) unsubPOs();
      if (unsubEmployees) unsubEmployees();
      if (unsubTargets) unsubTargets();
      if (unsubExpenses) unsubExpenses();
      if (unsubLogs) unsubLogs();
    };
  }, [firebaseUser]);

  // Keep currentUser state in sync with users collection updates
  useEffect(() => {
    if (firebaseUser && appUsers.length > 0) {
      const match = appUsers.find((u) => u.uid === firebaseUser.uid || u.email.toLowerCase() === firebaseUser.email?.toLowerCase());
      if (match) {
        setCurrentUser(match);
      }
    }
  }, [appUsers, firebaseUser]);

  const handleBootstrap = async () => {
    const email = currentUser?.email || 'furniturelanesindia@gmail.com';
    await bootstrapSystemDefaults(email);
  };

  const handleScheduleSiteVisitFromLead = (lead: Lead) => {
    setPendingLeadForVisit(lead);
    setCurrentTab('site_visits');
  };

  const handleCreateQuotationFromLead = (lead: Lead) => {
    setCurrentTab('quotations');
  };

  const handleRecordPaymentForBooking = (booking: Booking) => {
    setPendingBookingForPayment(booking);
    setCurrentTab('payments');
  };

  const handleQuickAction = (action: 'new_lead' | 'new_quote' | 'record_payment' | 'new_site_visit') => {
    if (action === 'new_lead') setCurrentTab('leads');
    else if (action === 'new_quote') setCurrentTab('quotations');
    else if (action === 'record_payment') setCurrentTab('payments');
    else if (action === 'new_site_visit') setCurrentTab('site_visits');
  };

  // 1. Loading State
  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#080d1a] text-slate-300 flex flex-col items-center justify-center p-6 space-y-4">
        <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-amber-500 to-amber-700 flex items-center justify-center text-slate-950 font-serif font-black text-2xl shadow-xl animate-pulse">
          E
        </div>
        <div className="text-xs font-mono tracking-widest text-amber-400 uppercase">
          Verifying Elara Living Security Session...
        </div>
      </div>
    );
  }

  // 2. Unauthenticated: Render Luxury Login Page
  if (!firebaseUser) {
    return <LoginPage onLoginSuccess={() => {}} initialError={authInitError} />;
  }

  // 3. Authenticated but Pending or Deactivated: Render Security Gate
  if (currentUser && currentUser.status !== 'active') {
    return (
      <AccountPendingScreen
        user={currentUser}
        onRefresh={async () => {
          if (firebaseUser) {
            const profile = await syncUserProfile(firebaseUser);
            setCurrentUser(profile);
          }
        }}
      />
    );
  }

  const activeStore = stores.find((s) => s.id === selectedStoreId);

  // 4. Authorized Staff Workspace Shell
  return (
    <div className="flex h-screen bg-[#f8fafc] text-slate-800 font-sans overflow-hidden">
      {/* Sidebar with RBAC Filtering */}
      <Sidebar
        currentTab={currentTab}
        onSelectTab={setCurrentTab}
        stores={stores}
        selectedStoreId={selectedStoreId}
        onSelectStore={setSelectedStoreId}
        leadsCount={leads.filter((l) => !['won', 'lost'].includes(l.stage)).length}
        activeProjectsCount={projects.filter((p) => p.currentStage !== 'handover_completed').length}
        currentUser={currentUser}
      />

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col h-screen overflow-hidden min-w-0">
        <Header
          currentTab={currentTab}
          onOpenQuickAction={handleQuickAction}
          onOpenAI={() => setCurrentTab('ai_assistant')}
          onBootstrapData={handleBootstrap}
          isDataBootstrapped={stores.length > 0}
          activeStoreName={activeStore ? activeStore.name : undefined}
        />

        {/* Content View Area */}
        {currentTab === 'design_studio' ? (
          <main className="flex-1 min-h-0 overflow-hidden">
            <DesignStudioWorkspace
              stores={stores}
              customers={customers}
              leads={leads}
              projects={projects}
              currentUser={currentUser}
              selectedStoreId={selectedStoreId}
            />
          </main>
        ) : (
        <main className="flex-1 overflow-y-auto p-6 scrollbar-thin scrollbar-thumb-slate-300">
          <div className="max-w-7xl mx-auto space-y-6">
            {currentTab === 'dashboard' && (
              <DashboardView
                stores={stores}
                leads={leads}
                quotations={quotations}
                bookings={bookings}
                payments={payments}
                projects={projects}
                siteVisits={siteVisits}
                targets={targets}
                employees={employees}
                currentUser={currentUser}
                onNavigate={setCurrentTab}
                selectedStoreId={selectedStoreId}
              />
            )}

            {currentTab === 'leads' && (
              <LeadsView
                leads={leads}
                stores={stores}
                employees={employees}
                leadActivities={leadActivities}
                quotations={quotations}
                bookings={bookings}
                siteVisits={siteVisits}
                currentUser={currentUser}
                selectedStoreId={selectedStoreId}
                onScheduleSiteVisit={handleScheduleSiteVisitFromLead}
                onCreateQuotation={handleCreateQuotationFromLead}
              />
            )}

            {currentTab === 'customers' && (
              <CustomersView
                customers={customers}
                stores={stores}
                bookings={bookings}
                leads={leads}
                siteVisits={siteVisits}
                quotations={quotations}
                projects={projects}
                currentUser={currentUser}
                selectedStoreId={selectedStoreId}
              />
            )}

            {currentTab === 'site_visits' && (
              <SiteVisitsView
                siteVisits={siteVisits}
                stores={stores}
                leads={leads}
                employees={employees}
                currentUser={currentUser}
                selectedStoreId={selectedStoreId}
                defaultLeadForVisit={pendingLeadForVisit}
                onClearDefaultLead={() => setPendingLeadForVisit(null)}
              />
            )}

            {currentTab === 'design' && (
              <DesignView
                designProjects={designProjects}
                stores={stores}
                leads={leads}
                customers={customers}
                employees={employees}
                currentUser={currentUser}
                selectedStoreId={selectedStoreId}
                onOpen3DStudio={() => setCurrentTab('design_studio')}
              />
            )}

            {currentTab === 'quotations' && (
              <QuotationsView
                quotations={quotations}
                stores={stores}
                leads={leads}
                customers={customers}
                employees={employees}
                currentUser={currentUser}
                selectedStoreId={selectedStoreId}
                onNavigateToBooking={() => setCurrentTab('bookings')}
              />
            )}

            {currentTab === 'bookings' && (
              <BookingsView
                bookings={bookings}
                quotations={quotations}
                employees={employees}
                stores={stores}
                selectedStoreId={selectedStoreId}
                onRecordPaymentForBooking={handleRecordPaymentForBooking}
                onNavigateToProjects={() => setCurrentTab('projects')}
              />
            )}

            {currentTab === 'payments' && (
              <PaymentsView
                payments={payments}
                bookings={bookings}
                stores={stores}
                currentUser={currentUser}
                selectedStoreId={selectedStoreId}
                defaultSelectedBooking={pendingBookingForPayment}
                onClearDefaultBooking={() => setPendingBookingForPayment(null)}
              />
            )}

            {currentTab === 'projects' && (
              <ProjectsExecutionView
                projects={projects}
                stores={stores}
                employees={employees}
                selectedStoreId={selectedStoreId}
              />
            )}

            {currentTab === 'procurement' && (
              <ProcurementView
                vendors={vendors}
                purchaseOrders={purchaseOrders}
                stores={stores}
                projects={projects}
                selectedStoreId={selectedStoreId}
              />
            )}

            {currentTab === 'employees' && (
              <EmployeesView
                employees={employees}
                stores={stores}
                selectedStoreId={selectedStoreId}
              />
            )}

            {currentTab === 'stores' && (
              <StoresView
                stores={stores}
                bookings={bookings}
                employees={employees}
                leads={leads}
              />
            )}

            {currentTab === 'targets_aop' && (
              <TargetsAOPView
                targets={targets}
                stores={stores}
                bookings={bookings}
                payments={payments}
                employees={employees}
                leads={leads}
                selectedStoreId={selectedStoreId}
              />
            )}

            {currentTab === 'expenses' && (
              <ExpensesView
                expenses={expenses}
                stores={stores}
                projects={projects}
                vendors={vendors}
                currentUser={currentUser}
                selectedStoreId={selectedStoreId}
              />
            )}

            {currentTab === 'reports' && (
              <ReportsView
                stores={stores}
                leads={leads}
                bookings={bookings}
                payments={payments}
                projects={projects}
                expenses={expenses}
                quotations={quotations}
                employees={employees}
                targets={targets}
                purchaseOrders={purchaseOrders}
                vendors={vendors}
                currentUser={currentUser}
                selectedStoreId={selectedStoreId}
              />
            )}

            {currentTab === 'integrations' && (
              <IntegrationsView
                leads={leads}
                quotations={quotations}
                bookings={bookings}
                projects={projects}
                customers={customers}
                currentUser={currentUser}
              />
            )}

            {currentTab === 'ai_assistant' && (
              <AIAssistantView
                leads={leads}
                quotations={quotations}
                bookings={bookings}
                payments={payments}
                projects={projects}
                employees={employees}
                stores={stores}
                targets={targets}
                expenses={expenses}
                currentUser={currentUser}
                selectedStoreId={selectedStoreId}
              />
            )}

            {currentTab === 'settings' && (
              <SettingsView
                currentConfig={erpConfig}
                auditLogs={auditLogs}
                onBootstrapSuccess={() => {}}
              />
            )}

            {currentTab === 'user_management' && currentUser && (
              <UserManagementView
                users={appUsers}
                stores={stores}
                currentUser={currentUser}
                customRolePermissions={customRolePermissions}
                onUpdatePermissions={setCustomRolePermissions}
              />
            )}
          </div>
        </main>
        )}
      </div>
    </div>
  );
}
