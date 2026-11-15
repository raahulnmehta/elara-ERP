import React, { useState, useEffect } from 'react';
import { Sparkles, Plus, Clock, Database, CheckCircle2 } from 'lucide-react';
import { NavigationTab } from '../../types/erp';
import { formatDate } from '../../utils/formatters';

interface HeaderProps {
  currentTab: NavigationTab;
  onOpenQuickAction: (action: 'new_lead' | 'new_quote' | 'record_payment' | 'new_site_visit') => void;
  onOpenAI: () => void;
  onBootstrapData: () => void;
  isDataBootstrapped: boolean;
  activeStoreName?: string;
}

export function Header({
  currentTab,
  onOpenQuickAction,
  onOpenAI,
  onBootstrapData,
  isDataBootstrapped,
  activeStoreName,
}: HeaderProps) {
  const [currentTime, setCurrentTime] = useState<string>('');

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      const options: Intl.DateTimeFormatOptions = {
        timeZone: 'Asia/Kolkata',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true,
      };
      const timeStr = now.toLocaleTimeString('en-IN', options);
      setCurrentTime(timeStr);
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  const tabLabels: Record<NavigationTab, { title: string; subtitle: string }> = {
    dashboard: { title: 'Executive Overview', subtitle: 'Performance metrics, pipeline velocity & financial health' },
    leads: { title: 'Leads CRM Pipeline', subtitle: 'Prospect inquiries, stage tracking & consultation scheduling' },
    customers: { title: 'Client Directory', subtitle: 'Master client accounts, property specifications & history' },
    site_visits: { title: 'Site Visits & Surveys', subtitle: 'Architectural surveys, measurement verification & site logs' },
    design: { title: 'Design Management', subtitle: 'Concept moodboards, 2D layouts, 3D renders & technical drawings' },
    design_studio: { title: 'Hybrid 3D Kitchen Design Studio', subtitle: 'Parametric cabinet modeling, interactive 3D workspace & canonical mm scene persistence' },
    quotations: { title: 'Quotations & BOQ Builder', subtitle: 'Modular pricing, discount controls, GST slabs & client proposals' },
    bookings: { title: 'Bookings & Confirmed Orders', subtitle: 'Executed contracts, milestone commitments & target handovers' },
    payments: { title: 'Payments & Collections Ledger', subtitle: 'Immutable receipts, milestone tracking & audit adjustments' },
    projects: { title: 'Projects & Site Execution', subtitle: 'Modular production, delivery milestones & snag tracking' },
    procurement: { title: 'Procurement & Vendors', subtitle: 'Hardware suppliers, board mills, purchase orders & material dispatch' },
    employees: { title: 'Employees & Design Teams', subtitle: 'Experience centre roster, commission rates & active workload' },
    stores: { title: 'Experience Centres', subtitle: 'Studio branch locations, capacity, targets & showroom managers' },
    targets_aop: { title: 'Targets & Annual Operating Plan (AOP)', subtitle: 'Monthly sales and collection goals vs actual achievement' },
    expenses: { title: 'Operational Expenses', subtitle: 'Showroom rent, display mock-up upgrades, utilities & travel' },
    reports: { title: 'Reports & Business Intelligence', subtitle: 'Comprehensive financial export, category breakdown & aging analysis' },
    integrations: { title: 'Integrations Hub', subtitle: 'Google Sheets, WhatsApp Business API, Gmail, Calendar & Drive' },
    ai_assistant: { title: 'Elara Executive AI Assistant', subtitle: 'Intelligent BOQ audit, lead scoring, proposal drafting & inquiries' },
    settings: { title: 'Enterprise Settings & Audit Logs', subtitle: 'Tax rates, discount authorization limits & immutable audit trail' },
    user_management: { title: 'User Access & Role Permissions', subtitle: 'Staff account invitations, role assignments & RBAC governance matrix' },
  };

  const currentInfo = tabLabels[currentTab] || { title: 'Elara Living ERP', subtitle: 'Business Management' };

  return (
    <header className="h-16 bg-white border-b border-slate-200/90 px-6 flex items-center justify-between shrink-0 z-20">
      <div className="flex items-center gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-slate-900 tracking-tight">{currentInfo.title}</h2>
            {activeStoreName && (
              <span className="text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200/80 px-2 py-0.5 rounded-md">
                {activeStoreName}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 hidden sm:block">{currentInfo.subtitle}</p>
        </div>
      </div>

      <div className="flex items-center gap-3">
        {/* Real-time Clock in Asia/Kolkata */}
        <div className="hidden lg:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600 font-mono">
          <Clock className="w-3.5 h-3.5 text-amber-600" />
          <span>{formatDate(new Date())}</span>
          <span className="text-slate-400">|</span>
          <span className="font-semibold text-slate-800">{currentTime} IST</span>
        </div>

        {/* Initialize Initial Live Records Button (if needed) */}
        {!isDataBootstrapped && (
          <button
            onClick={onBootstrapData}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-900 text-amber-400 text-xs font-semibold shadow-xs transition-colors"
            title="Initialize Experience Centres & Vendor Roster"
          >
            <Database className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Initialize Experience Centres</span>
          </button>
        )}

        {/* AI Quick Button */}
        <button
          onClick={onOpenAI}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-slate-950 font-semibold text-xs shadow-xs transition-all"
        >
          <Sparkles className="w-3.5 h-3.5 text-slate-950" />
          <span>AI Assistant</span>
        </button>

        {/* Quick Action Dropdown */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => onOpenQuickAction('new_lead')}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-medium text-xs shadow-xs transition-colors"
          >
            <Plus className="w-3.5 h-3.5 text-amber-400" />
            <span>New Lead</span>
          </button>
          <button
            onClick={() => onOpenQuickAction('new_quote')}
            className="hidden sm:flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-slate-700 font-medium text-xs transition-colors"
          >
            <Plus className="w-3.5 h-3.5 text-slate-500" />
            <span>New Quote</span>
          </button>
        </div>
      </div>
    </header>
  );
}
