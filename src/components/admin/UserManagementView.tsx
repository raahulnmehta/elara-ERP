import React, { useState } from 'react';
import {
  Users,
  UserPlus,
  Shield,
  Search,
  CheckCircle2,
  XCircle,
  Building2,
  Lock,
  Edit2,
  Save,
  Check,
} from 'lucide-react';
import {
  AppUser,
  UserRole,
  UserStatus,
  ROLE_DISPLAY_NAMES,
  ERPModule,
  PermissionAction,
  DEFAULT_ROLE_PERMISSIONS,
  RolePermissions,
} from '../../types/auth';
import { Store } from '../../types/erp';
import { inviteOrUpdateUser, toggleUserActivation } from '../../services/authService';
import { saveERPConfig } from '../../services/erpDataService';
import { Modal } from '../common/UIComponents';
import { formatDate } from '../../utils/formatters';

interface UserManagementViewProps {
  users: AppUser[];
  stores: Store[];
  currentUser: AppUser;
  customRolePermissions?: Record<string, RolePermissions>;
  onUpdatePermissions?: (matrix: Record<string, RolePermissions>) => void;
}

export function UserManagementView({
  users,
  stores,
  currentUser,
  customRolePermissions = DEFAULT_ROLE_PERMISSIONS,
  onUpdatePermissions,
}: UserManagementViewProps) {
  const [activeTab, setActiveTab] = useState<'users' | 'matrix'>('users');
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);

  // Invite state
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteRole, setInviteRole] = useState<UserRole>('sales_executive');
  const [inviteStoreId, setInviteStoreId] = useState(stores[0]?.id || '');
  const [isSaving, setIsSaving] = useState(false);

  // Matrix state
  const [selectedMatrixRole, setSelectedMatrixRole] = useState<UserRole>('sales_executive');
  const [localMatrix, setLocalMatrix] = useState<Record<string, RolePermissions>>(customRolePermissions);
  const [matrixSaveSuccess, setMatrixSaveSuccess] = useState(false);

  const filteredUsers = users.filter((u) => {
    if (roleFilter !== 'all' && u.role !== roleFilter) return false;
    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      const matchEmail = u.email.toLowerCase().includes(q);
      const matchName = u.displayName?.toLowerCase().includes(q);
      if (!matchEmail && !matchName) return false;
    }
    return true;
  });

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim()) {
      alert('Email is required to invite or assign an employee.');
      return;
    }

    setIsSaving(true);
    try {
      await inviteOrUpdateUser(inviteEmail.trim(), inviteRole, inviteStoreId, inviteName.trim() || undefined);
      setIsInviteModalOpen(false);
      setInviteEmail('');
      setInviteName('');
      alert(`Success! Employee account authorized for ${inviteEmail}.`);
    } catch (err: any) {
      alert(`Invite error: ${err.message}`);
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleStatus = async (user: AppUser) => {
    if (user.role === 'super_admin' && user.email === 'furniturelanesindia@gmail.com') {
      alert('Cannot deactivate primary Super Admin owner.');
      return;
    }
    try {
      await toggleUserActivation(user.id, user.status);
    } catch (err: any) {
      alert(err.message);
    }
  };

  const togglePermission = (module: ERPModule, action: PermissionAction) => {
    setLocalMatrix((prev) => {
      const rolePerms = prev[selectedMatrixRole] || DEFAULT_ROLE_PERMISSIONS[selectedMatrixRole];
      const modulePerms = rolePerms[module];
      const updated = {
        ...prev,
        [selectedMatrixRole]: {
          ...rolePerms,
          [module]: {
            ...modulePerms,
            [action]: !modulePerms[action],
          },
        },
      };
      return updated;
    });
  };

  const handleSaveMatrix = async () => {
    setIsSaving(true);
    setMatrixSaveSuccess(false);
    try {
      if (onUpdatePermissions) onUpdatePermissions(localMatrix);
      // Persist to settings
      await saveERPConfig({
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
      });
      setMatrixSaveSuccess(true);
      setTimeout(() => setMatrixSaveSuccess(false), 3000);
    } catch (err: any) {
      alert(err.message);
    } finally {
      setIsSaving(false);
    }
  };

  const allModules: { id: ERPModule; label: string }[] = [
    { id: 'dashboard', label: 'Dashboard Overview' },
    { id: 'leads', label: 'Leads CRM' },
    { id: 'customers', label: 'Customers Directory' },
    { id: 'site_visits', label: 'Site Visits & Surveys' },
    { id: 'design', label: 'Design Management & 3D' },
    { id: 'quotations', label: 'Quotations & BOQ' },
    { id: 'bookings', label: 'Bookings & Orders' },
    { id: 'payments', label: 'Payments & Collections' },
    { id: 'projects', label: 'Projects & Site Execution' },
    { id: 'procurement', label: 'Procurement & Vendors' },
    { id: 'employees', label: 'Employees & Teams' },
    { id: 'stores', label: 'Experience Centres' },
    { id: 'targets', label: 'Targets & AOP' },
    { id: 'expenses', label: 'Operating Expenses' },
    { id: 'reports', label: 'Reports & Analytics' },
    { id: 'integrations', label: 'Integrations Hub' },
    { id: 'ai_assistant', label: 'AI Business Assistant' },
    { id: 'settings', label: 'Admin Settings' },
    { id: 'user_management', label: 'User & Role Management' },
  ];

  const actions: PermissionAction[] = ['view', 'create', 'edit', 'delete', 'export', 'approve'];

  return (
    <div className="space-y-6">
      {/* Header & Sub-Navigation */}
      <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTab('users')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              activeTab === 'users'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Authorized Staff Roster ({users.length})
          </button>
          <button
            onClick={() => setActiveTab('matrix')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              activeTab === 'matrix'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Role Permissions Governance Matrix
          </button>
        </div>

        {activeTab === 'users' && (
          <button
            onClick={() => setIsInviteModalOpen(true)}
            className="flex items-center gap-1.5 px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-lg transition-colors shadow-xs"
          >
            <UserPlus className="w-4 h-4" />
            <span>Invite &amp; Authorize Employee</span>
          </button>
        )}
      </div>

      {activeTab === 'users' ? (
        <div className="space-y-4">
          {/* Filter Bar */}
          <div className="bg-white p-3 rounded-xl border border-slate-200/90 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="relative min-w-[240px] w-full sm:w-auto">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search staff by email or name..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden focus:border-amber-500"
              />
            </div>

            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              aria-label="Filter staff by role"
              className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-hidden text-slate-700"
            >
              <option value="all">All Roles</option>
              {Object.entries(ROLE_DISPLAY_NAMES).map(([key, label]) => (
                <option key={key} value={key}>{label}</option>
              ))}
            </select>
          </div>

          {/* Users Table */}
          <div className="bg-white rounded-xl border border-slate-200/90 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-700 border-collapse">
                <thead className="bg-slate-50 text-slate-500 text-[11px] uppercase tracking-wider font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">User Identity</th>
                    <th className="py-3 px-4">Assigned Role</th>
                    <th className="py-3 px-4">Experience Centre</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Last Activity</th>
                    <th className="py-3 px-4 text-right">Access Control</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredUsers.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-slate-400">
                        No authorized employee records found.
                      </td>
                    </tr>
                  ) : (
                    filteredUsers.map((u) => {
                      const store = stores.find((s) => s.id === u.assignedStoreId);
                      return (
                        <tr key={u.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3 px-4">
                            <div className="font-semibold text-slate-900">{u.displayName || 'Authorized User'}</div>
                            <div className="text-[11px] font-mono text-slate-500">{u.email}</div>
                          </td>
                          <td className="py-3 px-4">
                            <span className="font-semibold text-slate-800 bg-slate-100 px-2.5 py-0.5 rounded-md text-[11px]">
                              {ROLE_DISPLAY_NAMES[u.role] || u.role}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-slate-600">
                            {store ? store.name : 'All Experience Centres'}
                          </td>
                          <td className="py-3 px-4">
                            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                              u.status === 'active'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : u.status === 'pending'
                                ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                : 'bg-rose-50 text-rose-700 border border-rose-200'
                            }`}>
                              {u.status}
                            </span>
                          </td>
                          <td className="py-3 px-4 font-mono text-slate-500 text-[11px]">
                            {u.lastLoginAt ? formatDate(u.lastLoginAt) : 'Never logged in'}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              onClick={() => handleToggleStatus(u)}
                              disabled={u.email === 'furniturelanesindia@gmail.com'}
                              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                                u.status === 'active'
                                  ? 'bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200'
                                  : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200'
                              } disabled:opacity-40 disabled:cursor-not-allowed`}
                            >
                              {u.status === 'active' ? 'Deactivate' : 'Activate User'}
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        /* Role Permissions Matrix */
        <div className="bg-white rounded-xl border border-slate-200/90 shadow-xs p-5 space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
            <div>
              <h4 className="font-bold text-sm text-slate-900">Configurable Role Permissions Matrix</h4>
              <p className="text-xs text-slate-500">Fine-tune viewing, editing, export and approval capabilities per staff role</p>
            </div>

            <div className="flex items-center gap-2">
              <select
                value={selectedMatrixRole}
                onChange={(e) => setSelectedMatrixRole(e.target.value as UserRole)}
                aria-label="Select role for permission matrix"
                className="text-xs bg-slate-50 border border-slate-300 rounded-lg px-3 py-1.5 font-semibold text-slate-800 focus:outline-hidden"
              >
                {Object.entries(ROLE_DISPLAY_NAMES).map(([key, label]) => (
                  <option key={key} value={key}>{label}</option>
                ))}
              </select>

              <button
                onClick={handleSaveMatrix}
                disabled={isSaving}
                className="flex items-center gap-1.5 px-4 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-lg transition-colors shadow-xs"
              >
                <Save className="w-3.5 h-3.5 text-amber-400" />
                <span>{isSaving ? 'Saving...' : 'Save Matrix'}</span>
              </button>
            </div>
          </div>

          {matrixSaveSuccess && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>Role permissions updated successfully for {ROLE_DISPLAY_NAMES[selectedMatrixRole]}!</span>
            </div>
          )}

          {/* Matrix Grid */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-100 text-slate-700 text-[11px] font-bold">
                <tr>
                  <th className="py-2.5 px-3">Module</th>
                  {actions.map((act) => (
                    <th key={act} className="py-2.5 px-3 text-center capitalize">{act}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {allModules.map((mod) => {
                  const rolePerms = localMatrix[selectedMatrixRole] || DEFAULT_ROLE_PERMISSIONS[selectedMatrixRole];
                  const modPerms = rolePerms?.[mod.id] || { view: false, create: false, edit: false, delete: false, export: false, approve: false };

                  return (
                    <tr key={mod.id} className="hover:bg-slate-50/60">
                      <td className="py-2.5 px-3 font-semibold text-slate-900">{mod.label}</td>
                      {actions.map((act) => {
                        const isChecked = Boolean(modPerms[act]);
                        const isSuper = selectedMatrixRole === 'super_admin';
                        const isPaymentDelete = mod.id === 'payments' && act === 'delete';

                        return (
                          <td key={act} className="py-2.5 px-3 text-center">
                            <input
                              type="checkbox"
                              checked={isPaymentDelete ? false : isSuper ? true : isChecked}
                              disabled={isSuper || isPaymentDelete}
                              onChange={() => togglePermission(mod.id, act)}
                              className="w-4 h-4 accent-amber-600 rounded-sm cursor-pointer disabled:cursor-not-allowed"
                            />
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Invite Staff Modal */}
      <Modal
        isOpen={isInviteModalOpen}
        onClose={() => setIsInviteModalOpen(false)}
        title="Invite &amp; Authorize Employee"
        subtitle="Pre-approves access for staff Google accounts and assigns system roles."
      >
        <form onSubmit={handleInvite} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Staff Official Email *
            </label>
            <input
              type="email"
              required
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="designer@elaraliving.in"
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Full Name
            </label>
            <input
              type="text"
              value={inviteName}
              onChange={(e) => setInviteName(e.target.value)}
              placeholder="e.g. Tanvi Saxena"
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Assigned Role *
              </label>
              <select
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as UserRole)}
                aria-label="Assigned role selection"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden font-medium"
              >
                {Object.entries(ROLE_DISPLAY_NAMES).map(([key, label]) => (
                  <option key={key} value={key}>{label}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Experience Centre
              </label>
              <select
                value={inviteStoreId}
                onChange={(e) => setInviteStoreId(e.target.value)}
                aria-label="Experience centre selection for invited staff"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
              >
                <option value="">All Experience Centres</option>
                {stores.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.city})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsInviteModalOpen(false)}
              className="px-4 py-2 border border-slate-300 text-slate-700 text-xs rounded-lg hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-lg transition-colors"
            >
              {isSaving ? 'Authorizing...' : 'Authorize Account'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
