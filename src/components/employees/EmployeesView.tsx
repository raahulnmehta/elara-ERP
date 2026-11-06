import React, { useState } from 'react';
import {
  Briefcase,
  Plus,
  Search,
  Mail,
  Phone,
  Building2,
  CheckCircle,
  XCircle,
  Edit2,
  Calendar,
  UserCheck,
  Shield,
  Layers,
  Filter,
  User,
  SlidersHorizontal,
} from 'lucide-react';
import { Employee, Store, EmployeeRole } from '../../types/erp';
import { UserRole, ROLE_DISPLAY_NAMES, DEFAULT_ROLE_PERMISSIONS } from '../../types/auth';
import { Modal, StatusBadge } from '../common/UIComponents';
import { saveEmployee } from '../../services/erpDataService';
import { auth } from '../../firebase/config';
import { formatDate } from '../../utils/formatters';

interface EmployeesViewProps {
  employees: Employee[];
  stores: Store[];
  selectedStoreId: string;
}

export function EmployeesView({ employees, stores, selectedStoreId }: EmployeesViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [storeFilter, setStoreFilter] = useState(selectedStoreId !== 'all' ? selectedStoreId : 'all');
  const [deptFilter, setDeptFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('table');

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);

  // Form fields
  const [employeeId, setEmployeeId] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [designation, setDesignation] = useState('');
  const [reportingManager, setReportingManager] = useState('');
  const [storeId, setStoreId] = useState(stores[0]?.id || '');
  const [joiningDate, setJoiningDate] = useState('');
  const [active, setActive] = useState(true);
  const [role, setRole] = useState<EmployeeRole>('interior_designer');
  const [department, setDepartment] = useState('Design');
  const [commissionPct, setCommissionPct] = useState(2.5);
  const [isSaving, setIsSaving] = useState(false);

  // Sync store filter when selectedStoreId prop changes
  React.useEffect(() => {
    if (selectedStoreId && selectedStoreId !== 'all') {
      setStoreFilter(selectedStoreId);
    }
  }, [selectedStoreId]);

  // Open Create Modal
  const openCreateModal = () => {
    setEditingEmployee(null);
    const nextSeq = employees.length + 101;
    setEmployeeId(`EMP-EL-${nextSeq}`);
    setFullName('');
    setEmail('');
    setPhone('+91 ');
    setDesignation('Interior Architect & Design Consultant');
    setReportingManager(employees[0]?.fullName || 'Managing Director');
    setStoreId(selectedStoreId !== 'all' ? selectedStoreId : stores[0]?.id || '');
    setJoiningDate(new Date().toISOString().split('T')[0]);
    setActive(true);
    setRole('interior_designer');
    setDepartment('Design');
    setCommissionPct(2.5);
    setIsModalOpen(true);
  };

  // Open Edit Modal
  const openEditModal = (emp: Employee) => {
    setEditingEmployee(emp);
    setEmployeeId(emp.employeeId || `EMP-EL-${emp.id.slice(-3)}`);
    setFullName(emp.fullName);
    setEmail(emp.email);
    setPhone(emp.phone);
    setDesignation(emp.designation || '');
    setReportingManager(emp.reportingManager || '');
    setStoreId(emp.storeId);
    setJoiningDate(emp.joiningDate || emp.createdAt.split('T')[0]);
    setActive(emp.active !== false);
    setRole(emp.role);
    setDepartment(emp.department);
    setCommissionPct(emp.commissionPct || 0);
    setIsModalOpen(true);
  };

  // Toggle active/inactive directly from row
  const handleToggleStatus = async (emp: Employee) => {
    try {
      const updated: Employee = {
        ...emp,
        active: !emp.active,
        updatedAt: new Date().toISOString(),
      };
      await saveEmployee(updated, false);
    } catch (err: any) {
      alert(`Failed to update status: ${err.message}`);
    }
  };

  // Save handler
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !email.trim() || !storeId) {
      alert('Full Name, Official Email and Experience Centre are required.');
      return;
    }

    setIsSaving(true);
    try {
      const now = new Date().toISOString();
      const userEmail = auth.currentUser?.email || 'admin@elaraliving.in';
      const assignedStore = stores.find((s) => s.id === storeId);

      if (editingEmployee) {
        const updated: Employee = {
          ...editingEmployee,
          employeeId: employeeId.trim(),
          fullName: fullName.trim(),
          email: email.trim().toLowerCase(),
          phone: phone.trim(),
          designation: designation.trim(),
          reportingManager: reportingManager.trim(),
          storeId,
          storeName: assignedStore?.name,
          joiningDate,
          active,
          role,
          department,
          commissionPct,
          updatedAt: now,
        };
        await saveEmployee(updated, false);
      } else {
        const newEmp: Employee = {
          id: `emp_${Date.now()}`,
          employeeId: employeeId.trim() || `EMP-EL-${Date.now().toString().slice(-4)}`,
          fullName: fullName.trim(),
          email: email.trim().toLowerCase(),
          phone: phone.trim(),
          designation: designation.trim(),
          reportingManager: reportingManager.trim(),
          storeId,
          storeName: assignedStore?.name,
          joiningDate: joiningDate || now.split('T')[0],
          active,
          role,
          department,
          commissionPct,
          createdAt: now,
          updatedAt: now,
          createdBy: userEmail,
        };
        await saveEmployee(newEmp, true);
      }
      setIsModalOpen(false);
    } catch (err: any) {
      alert(err.message);
    } finally {
      setIsSaving(false);
    }
  };

  // Filter employees
  const filtered = employees.filter((e) => {
    if (storeFilter !== 'all' && e.storeId !== storeFilter) return false;
    if (deptFilter !== 'all' && e.department !== deptFilter) return false;
    if (statusFilter === 'active' && e.active === false) return false;
    if (statusFilter === 'inactive' && e.active !== false) return false;

    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      const matchName = e.fullName.toLowerCase().includes(q);
      const matchEmail = e.email.toLowerCase().includes(q);
      const matchId = e.employeeId?.toLowerCase().includes(q);
      const matchDesig = e.designation?.toLowerCase().includes(q);
      if (!matchName && !matchEmail && !matchId && !matchDesig) return false;
    }
    return true;
  });

  const allRoles: { id: EmployeeRole; label: string; description: string }[] = [
    { id: 'super_admin', label: 'Super Admin / Director', description: 'Complete executive authority across all stores and financial systems' },
    { id: 'general_manager', label: 'General Manager', description: 'Multi-store oversight, approvals, targets and operations' },
    { id: 'store_manager', label: 'Store Manager', description: 'Experience Centre leader, discounts <=15%, staff and collections' },
    { id: 'business_manager', label: 'Business Manager', description: 'Commercial targets, quotations, bookings and CRM approvals' },
    { id: 'sales_executive', label: 'Sales Executive', description: 'Client consultations, inquiry follow-ups and quotation drafting' },
    { id: 'interior_designer', label: 'Interior Designer', description: 'Architectural designs, 3D renders, space plans and BOQs' },
    { id: 'project_manager', label: 'Project Manager', description: 'Site survey coordination, factory dispatch and site handover' },
    { id: 'finance_manager', label: 'Finance Manager', description: 'Payment reconciliations, adjustments, vendor POs and tax audit' },
  ];

  return (
    <div className="space-y-4">
      {/* Top Filter and Actions Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          {/* Search */}
          <div className="relative min-w-[220px] flex-1 sm:flex-initial">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by name, ID, email, designation..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden focus:border-amber-500 font-medium"
            />
          </div>

          {/* Store Filter */}
          <select
            value={storeFilter}
            onChange={(e) => setStoreFilter(e.target.value)}
            aria-label="Filter employees by store"
            className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-hidden text-slate-700 font-medium"
          >
            <option value="all">All Experience Centres</option>
            {stores.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.city})
              </option>
            ))}
          </select>

          {/* Department Filter */}
          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            aria-label="Filter employees by department"
            className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-hidden text-slate-700 font-medium"
          >
            <option value="all">All Departments</option>
            <option value="Design">Design &amp; Architecture</option>
            <option value="Sales">Sales &amp; Consultations</option>
            <option value="Projects & Execution">Projects &amp; Execution</option>
            <option value="Procurement">Procurement &amp; Vendors</option>
            <option value="Management">Management &amp; Leadership</option>
            <option value="Finance">Finance &amp; Accounts</option>
          </select>

          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            aria-label="Filter employees by status"
            className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-hidden text-slate-700 font-medium"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active Only</option>
            <option value="inactive">Inactive Only</option>
          </select>

          {/* View toggle */}
          <div className="flex items-center rounded-lg border border-slate-200 p-0.5 bg-slate-50">
            <button
              onClick={() => setViewMode('table')}
              className={`px-2 py-1 text-xs rounded font-medium transition-colors ${
                viewMode === 'table' ? 'bg-white shadow-xs text-slate-900 font-bold' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              Table View
            </button>
            <button
              onClick={() => setViewMode('cards')}
              className={`px-2 py-1 text-xs rounded font-medium transition-colors ${
                viewMode === 'cards' ? 'bg-white shadow-xs text-slate-900 font-bold' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              Cards View
            </button>
          </div>
        </div>

        {/* Action Button */}
        <button
          onClick={openCreateModal}
          className="flex items-center justify-center gap-1.5 px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-lg transition-colors shadow-xs shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Add Employee Profile</span>
        </button>
      </div>

      {/* Roster Display */}
      {filtered.length === 0 ? (
        <div className="bg-white p-12 text-center text-slate-400 rounded-xl border border-slate-200 text-xs">
          No employee profiles match the selected filters.
        </div>
      ) : viewMode === 'table' ? (
        <div className="bg-white rounded-xl border border-slate-200/90 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[10px]">
                  <th className="py-3 px-4">Employee ID &amp; Name</th>
                  <th className="py-3 px-3">Designation &amp; Dept</th>
                  <th className="py-3 px-3">Contact Details</th>
                  <th className="py-3 px-3">Centre Assignment</th>
                  <th className="py-3 px-3">Reporting Manager</th>
                  <th className="py-3 px-3">Joining Date</th>
                  <th className="py-3 px-3 text-center">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                {filtered.map((emp) => {
                  const store = stores.find((s) => s.id === emp.storeId);
                  const isActive = emp.active !== false;

                  return (
                    <tr key={emp.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 rounded-full bg-slate-900 text-amber-400 font-bold text-xs flex items-center justify-center shrink-0">
                            {emp.fullName.charAt(0)}
                          </div>
                          <div>
                            <div className="font-bold text-slate-900 flex items-center gap-1.5">
                              <span>{emp.fullName}</span>
                              <span className="font-mono text-[10px] text-amber-800 bg-amber-50 border border-amber-200 px-1 py-0.2 rounded">
                                {emp.employeeId || 'ID-TBD'}
                              </span>
                            </div>
                            <div className="text-[10px] text-slate-400 flex items-center gap-1">
                              <Shield className="w-3 h-3 text-slate-400" />
                              <span className="capitalize">{emp.role.replace(/_/g, ' ')}</span>
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-semibold text-slate-800">{emp.designation || 'Staff'}</div>
                        <div className="text-[10px] text-slate-400">{emp.department}</div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="text-slate-800">{emp.email}</div>
                        <div className="text-[10px] text-slate-500 font-mono">{emp.phone}</div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-semibold text-slate-800">{store?.name || emp.storeName || 'Central'}</div>
                        <div className="text-[10px] text-slate-400">{store?.city}</div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="text-slate-800">{emp.reportingManager || '—'}</div>
                      </td>
                      <td className="py-3 px-3 font-mono text-slate-600">
                        {formatDate(emp.joiningDate || emp.createdAt)}
                      </td>
                      <td className="py-3 px-3 text-center">
                        <button
                          onClick={() => handleToggleStatus(emp)}
                          title="Click to toggle status"
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold transition-colors ${
                            isActive
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                              : 'bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100'
                          }`}
                        >
                          {isActive ? (
                            <>
                              <CheckCircle className="w-3 h-3" />
                              <span>Active</span>
                            </>
                          ) : (
                            <>
                              <XCircle className="w-3 h-3" />
                              <span>Inactive</span>
                            </>
                          )}
                        </button>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={() => openEditModal(emp)}
                          className="px-2.5 py-1 text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-lg text-xs font-semibold flex items-center gap-1 ml-auto transition-colors"
                        >
                          <Edit2 className="w-3.5 h-3.5 text-slate-500" />
                          <span>Edit</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Cards View */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((emp) => {
            const store = stores.find((s) => s.id === emp.storeId);
            const isActive = emp.active !== false;

            return (
              <div
                key={emp.id}
                className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-xs space-y-3 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[10px] text-amber-800 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded font-bold">
                          {emp.employeeId || 'ID-TBD'}
                        </span>
                        <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                          isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                        }`}>
                          {isActive ? 'Active' : 'Inactive'}
                        </span>
                      </div>
                      <h4 className="font-bold text-sm text-slate-900 mt-2">{emp.fullName}</h4>
                      <p className="text-xs text-amber-800 font-semibold">{emp.designation}</p>
                    </div>
                    <button
                      onClick={() => openEditModal(emp)}
                      title="Edit employee"
                      className="p-1.5 text-slate-400 hover:text-slate-800 rounded-lg hover:bg-slate-100"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="mt-3 space-y-1.5 text-xs text-slate-600">
                    <div className="flex items-center gap-2">
                      <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">{emp.email}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>{emp.phone}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">{store?.name || emp.storeName || 'Central'}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <UserCheck className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>Reports to: <strong>{emp.reportingManager || 'Management'}</strong></span>
                    </div>
                    <div className="flex items-center gap-2 font-mono text-[11px] text-slate-400">
                      <Calendar className="w-3.5 h-3.5 shrink-0" />
                      <span>Joined: {formatDate(emp.joiningDate || emp.createdAt)}</span>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                  <span className="text-slate-400 capitalize">{emp.role.replace(/_/g, ' ')}</span>
                  <button
                    onClick={() => handleToggleStatus(emp)}
                    className="text-xs font-semibold text-slate-600 hover:text-slate-900 underline"
                  >
                    Toggle {isActive ? 'Inactive' : 'Active'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* CREATE / EDIT MODAL */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingEmployee ? `Edit Profile — ${fullName || 'Employee'}` : 'Create Employee Profile'}
        subtitle="Manage employee identification, store assignment, reporting line and system role permissions."
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Employee ID */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Employee ID *
              </label>
              <input
                type="text"
                required
                value={employeeId}
                onChange={(e) => setEmployeeId(e.target.value)}
                placeholder="e.g. EMP-EL-104"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden font-mono font-bold"
              />
            </div>

            {/* Full Name */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Tanvi Saxena"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
              />
            </div>

            {/* Email */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Official Email *
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="tanvi.s@elaraliving.in"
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
                placeholder="+91 99160 33445"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden font-mono"
              />
            </div>

            {/* Designation */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Designation *
              </label>
              <input
                type="text"
                required
                value={designation}
                onChange={(e) => setDesignation(e.target.value)}
                placeholder="e.g. Principal Architect & Senior Designer"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
              />
            </div>

            {/* Reporting Manager */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Reporting Manager
              </label>
              <input
                type="text"
                value={reportingManager}
                onChange={(e) => setReportingManager(e.target.value)}
                placeholder="e.g. Arjun Nambiar"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
              />
            </div>

            {/* Store Assignment */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Store Assignment *
              </label>
              <select
                value={storeId}
                onChange={(e) => setStoreId(e.target.value)}
                aria-label="Experience centre assignment"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden font-medium"
              >
                {stores.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.city})
                  </option>
                ))}
              </select>
            </div>

            {/* Joining Date */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Joining Date
              </label>
              <input
                type="date"
                value={joiningDate}
                onChange={(e) => setJoiningDate(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden font-mono"
              />
            </div>

            {/* Department */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Department *
              </label>
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                aria-label="Employee department"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden font-medium"
              >
                <option value="Design">Design &amp; Architecture</option>
                <option value="Sales">Sales &amp; Consultations</option>
                <option value="Projects & Execution">Projects &amp; Execution</option>
                <option value="Procurement">Procurement &amp; Vendors</option>
                <option value="Management">Management &amp; Leadership</option>
                <option value="Finance">Finance &amp; Accounts</option>
              </select>
            </div>

            {/* System Role and Permissions */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                System Role &amp; Permissions *
              </label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as EmployeeRole)}
                aria-label="System role selection"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden font-medium"
              >
                {allRoles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Commission Pct */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Sales Incentive Commission (%)
              </label>
              <input
                type="number"
                step="0.1"
                value={commissionPct}
                onChange={(e) => setCommissionPct(Number(e.target.value) || 0)}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden font-mono"
              />
            </div>

            {/* Active / Inactive Status */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Account Status
              </label>
              <div className="flex items-center gap-3 pt-2">
                <label className="flex items-center gap-2 cursor-pointer text-xs">
                  <input
                    type="radio"
                    name="activeStatus"
                    checked={active === true}
                    onChange={() => setActive(true)}
                    className="accent-emerald-600"
                  />
                  <span className="font-semibold text-emerald-800">Active</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer text-xs">
                  <input
                    type="radio"
                    name="activeStatus"
                    checked={active === false}
                    onChange={() => setActive(false)}
                    className="accent-rose-600"
                  />
                  <span className="font-semibold text-rose-800">Inactive</span>
                </label>
              </div>
            </div>
          </div>

          {/* Role summary card */}
          <div className="bg-slate-50 border border-slate-200 p-3 rounded-lg text-xs space-y-1">
            <div className="font-bold text-slate-900 flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5 text-amber-600" />
              <span>Permissions for {allRoles.find((r) => r.id === role)?.label || role}</span>
            </div>
            <p className="text-slate-600 text-[11px]">
              {allRoles.find((r) => r.id === role)?.description}
            </p>
          </div>

          <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="px-4 py-2 border border-slate-300 text-slate-700 text-xs rounded-lg hover:bg-slate-50 font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-lg transition-colors shadow-xs"
            >
              {isSaving ? 'Saving Profile...' : editingEmployee ? 'Update Profile' : 'Create Employee Profile'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
