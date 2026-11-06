import React from 'react';
import { LucideIcon } from 'lucide-react';

export function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  badgeText,
  badgeColor = 'emerald',
}: {
  title: string;
  value: string;
  subtitle?: string;
  icon?: LucideIcon;
  badgeText?: string;
  badgeColor?: 'emerald' | 'amber' | 'blue' | 'rose' | 'slate';
}) {
  const badgeClasses = {
    emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    amber: 'bg-amber-50 text-amber-700 border-amber-200',
    blue: 'bg-blue-50 text-blue-700 border-blue-200',
    rose: 'bg-rose-50 text-rose-700 border-rose-200',
    slate: 'bg-slate-100 text-slate-700 border-slate-200',
  }[badgeColor];

  return (
    <div className="bg-white border border-slate-200/90 rounded-xl p-5 shadow-[0_1px_3px_rgba(0,0,0,0.04)] hover:border-slate-300 transition-all">
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">{title}</span>
        {Icon && (
          <div className="w-8 h-8 rounded-lg bg-slate-50 border border-slate-200/80 flex items-center justify-center text-slate-600">
            <Icon className="w-4 h-4" />
          </div>
        )}
      </div>
      <div className="text-2xl font-bold tracking-tight text-slate-900 mb-1">{value}</div>
      <div className="flex items-center justify-between text-xs text-slate-500">
        <span>{subtitle}</span>
        {badgeText && (
          <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${badgeClasses}`}>
            {badgeText}
          </span>
        )}
      </div>
    </div>
  );
}

export function StatusBadge({
  status,
  label,
}: {
  status: string;
  label?: string;
}) {
  const displayLabel = label || status.replace(/_/g, ' ');
  const normalized = status.toLowerCase();

  let style = 'bg-slate-100 text-slate-700 border-slate-200';

  if (['won', 'confirmed', 'completed', 'active', 'cleared', 'approved', 'on_track'].includes(normalized)) {
    style = 'bg-emerald-50 text-emerald-700 border-emerald-200';
  } else if (['negotiating', 'pending', 'pending_approval', 'production', 'installation', 'design_in_progress'].includes(normalized)) {
    style = 'bg-amber-50 text-amber-700 border-amber-200';
  } else if (['new', 'contacted', 'scheduled', 'shared', 'issued', 'concept_moodboard'].includes(normalized)) {
    style = 'bg-blue-50 text-blue-700 border-blue-200';
  } else if (['lost', 'cancelled', 'bounced', 'rejected', 'critical', 'delayed'].includes(normalized)) {
    style = 'bg-rose-50 text-rose-700 border-rose-200';
  }

  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border capitalize ${style}`}>
      {displayLabel}
    </span>
  );
}

export function Modal({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = 'max-w-2xl',
}: {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className={`bg-white rounded-2xl shadow-2xl border border-slate-200 w-full ${maxWidth} overflow-hidden animate-in fade-in zoom-in-95 duration-150`}>
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
          <div>
            <h3 className="text-base font-semibold text-slate-900">{title}</h3>
            {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 flex items-center justify-center transition-colors"
          >
            ✕
          </button>
        </div>
        <div className="p-6 max-h-[80vh] overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}
