import React from 'react';
import {
  LayoutDashboard,
  Users,
  UserCheck,
  CalendarDays,
  Palette,
  FileSpreadsheet,
  PackageCheck,
  Receipt,
  Hammer,
  Truck,
  Briefcase,
  Store as StoreIcon,
  Target,
  CircleDollarSign,
  BarChart3,
  Network,
  Sparkles,
  Settings,
  LogOut,
  LogIn,
  ChevronRight,
  ShieldCheck,
  UserCog,
  Box,
} from 'lucide-react';
import { NavigationTab, Store } from '../../types/erp';
import { AppUser, ROLE_DISPLAY_NAMES, ERPModule } from '../../types/auth';
import { canAccessModule } from '../../utils/permissions';
import { logoutUser } from '../../firebase/config';

interface SidebarProps {
  currentTab: NavigationTab;
  onSelectTab: (tab: NavigationTab) => void;
  stores: Store[];
  selectedStoreId: string;
  onSelectStore: (storeId: string) => void;
  leadsCount: number;
  activeProjectsCount: number;
  currentUser: AppUser | null;
}

interface NavItem {
  id: NavigationTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
  highlight?: boolean;
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

export function Sidebar({
  currentTab,
  onSelectTab,
  stores,
  selectedStoreId,
  onSelectStore,
  leadsCount,
  activeProjectsCount,
  currentUser,
}: SidebarProps) {
  const navGroups: NavGroup[] = [
    {
      label: 'CORE SALES & DESIGN',
      items: [
        { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { id: 'leads', label: 'Leads CRM', icon: Users, badge: leadsCount },
        { id: 'customers', label: 'Customers', icon: UserCheck },
        { id: 'site_visits', label: 'Site Visits', icon: CalendarDays },
        { id: 'design', label: 'Design Management', icon: Palette },
        { id: 'design_studio', label: '3D Design Studio', icon: Box, highlight: true },
        { id: 'quotations', label: 'Quotations & BOQ', icon: FileSpreadsheet },
      ],
    },
    {
      label: 'EXECUTION & LEDGER',
      items: [
        { id: 'bookings', label: 'Bookings & Orders', icon: PackageCheck },
        { id: 'payments', label: 'Payments & Collections', icon: Receipt },
        { id: 'projects', label: 'Projects & Execution', icon: Hammer, badge: activeProjectsCount },
        { id: 'procurement', label: 'Procurement & Vendors', icon: Truck },
      ],
    },
    {
      label: 'MANAGEMENT & AOP',
      items: [
        { id: 'employees', label: 'Employees & Teams', icon: Briefcase },
        { id: 'stores', label: 'Experience Centres', icon: StoreIcon },
        { id: 'targets_aop', label: 'Targets & AOP', icon: Target },
        { id: 'expenses', label: 'Expenses', icon: CircleDollarSign },
        { id: 'reports', label: 'Reports & Analytics', icon: BarChart3 },
      ],
    },
    {
      label: 'SYSTEM & INTELLIGENCE',
      items: [
        { id: 'integrations', label: 'Integrations Hub', icon: Network },
        { id: 'ai_assistant', label: 'AI Business Assistant', icon: Sparkles, highlight: true },
        { id: 'settings', label: 'Settings & Audit Logs', icon: Settings },
        { id: 'user_management', label: 'Users & Permissions', icon: UserCog },
      ],
    },
  ];

  return (
    <aside className="w-72 bg-[#0a1122] text-slate-300 flex flex-col h-screen border-r border-slate-800/80 shrink-0 select-none">
      {/* Brand Header */}
      <div className="p-5 border-b border-slate-800/60 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-amber-500 to-amber-700 flex items-center justify-center text-slate-950 font-serif font-black text-xl shadow-md shadow-amber-950/40">
            E
          </div>
          <div>
            <h1 className="font-semibold text-white tracking-wide text-sm font-sans">ELARA LIVING</h1>
            <p className="text-[10px] text-amber-400/90 font-medium tracking-wider uppercase">Modular &amp; Luxury ERP</p>
          </div>
        </div>
      </div>

      {/* Experience Centre Selector */}
      <div className="px-4 py-3 bg-[#0d162e] border-b border-slate-800/60">
        <label className="block text-[10px] uppercase font-semibold text-slate-400 tracking-wider mb-1">
          Active Experience Centre
        </label>
        <select
          value={selectedStoreId}
          onChange={(e) => onSelectStore(e.target.value)}
          aria-label="Filter records by experience centre"
          className="w-full bg-[#142042] text-white text-xs border border-slate-700/80 rounded-lg px-2.5 py-1.5 focus:outline-hidden focus:border-amber-500 font-medium"
        >
          <option value="all">All Experience Centres (Pan-India)</option>
          {stores.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name} ({s.city})
            </option>
          ))}
        </select>
      </div>

      {/* Navigation List */}
      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-5 text-xs scrollbar-thin scrollbar-thumb-slate-800">
        {navGroups.map((group) => {
          // Filter items by user role permissions
          const visibleItems = group.items.filter((item) => {
            if (!currentUser) return false;
            // Map navigation ID to ERPModule
            const moduleName: ERPModule = item.id === 'targets_aop' ? 'targets' : (item.id as ERPModule);
            return canAccessModule(currentUser, moduleName);
          });

          if (visibleItems.length === 0) return null;

          return (
            <div key={group.label}>
              <div className="px-3 pb-1.5 text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                {group.label}
              </div>
              <div className="space-y-0.5">
                {visibleItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = currentTab === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => onSelectTab(item.id)}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-lg transition-all font-medium text-left ${
                        isActive
                          ? 'bg-amber-500 text-slate-950 font-semibold shadow-xs'
                          : item.highlight
                          ? 'text-amber-400 hover:bg-amber-500/10 hover:text-amber-300'
                          : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 truncate">
                        <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-slate-950' : item.highlight ? 'text-amber-400' : 'text-slate-400'}`} />
                        <span className="truncate">{item.label}</span>
                      </div>
                      {item.badge !== undefined && item.badge > 0 ? (
                        <span
                          className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                            isActive ? 'bg-slate-900 text-amber-400' : 'bg-slate-800 text-slate-300'
                          }`}
                        >
                          {item.badge}
                        </span>
                      ) : (
                        isActive && <ChevronRight className="w-3.5 h-3.5 text-slate-950 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      {/* User / Authentication Footer */}
      <div className="p-3 border-t border-slate-800/80 bg-[#070c18]">
        {currentUser ? (
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-400 flex items-center justify-center font-bold text-xs uppercase shrink-0">
                {currentUser.displayName ? currentUser.displayName.charAt(0) : currentUser.email.charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-white truncate">
                  {currentUser.displayName || currentUser.email.split('@')[0]}
                </div>
                <div className="text-[10px] text-amber-400 font-medium truncate flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3 shrink-0" />
                  <span>{ROLE_DISPLAY_NAMES[currentUser.role] || currentUser.role}</span>
                </div>
              </div>
            </div>
            <button
              onClick={() => logoutUser()}
              title="Sign Out"
              aria-label="Sign out of Elara Living ERP"
              className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-slate-800 rounded-md transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="text-center text-xs text-slate-500">Not authenticated</div>
        )}
      </div>
    </aside>
  );
}
