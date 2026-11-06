import React from 'react';
import { ShieldAlert, LogOut, Clock, Mail } from 'lucide-react';
import { AppUser } from '../../types/auth';
import { logoutUser } from '../../firebase/config';

interface AccountPendingScreenProps {
  user: AppUser;
  onRefresh: () => void;
}

export function AccountPendingScreen({ user, onRefresh }: AccountPendingScreenProps) {
  const isDeactivated = user.status === 'deactivated';

  return (
    <div className="min-h-screen bg-[#080d1a] text-slate-100 flex items-center justify-center p-6 selection:bg-amber-500 selection:text-slate-950">
      <div className="max-w-md w-full bg-[#0c1427] border border-slate-800 rounded-2xl p-8 shadow-2xl text-center space-y-6">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center shadow-inner">
          <ShieldAlert className="w-7 h-7" />
        </div>

        <div>
          <span className="px-3 py-1 bg-amber-500/10 text-amber-400 border border-amber-500/20 rounded-full text-[11px] font-semibold uppercase tracking-wider">
            {isDeactivated ? 'Account Deactivated' : 'Activation Required'}
          </span>
          <h2 className="text-xl font-bold font-serif text-white mt-3">
            {isDeactivated ? 'Access Suspended' : 'Account Pending Activation'}
          </h2>
          <p className="text-xs text-slate-400 mt-2 leading-relaxed">
            {isDeactivated
              ? 'Your Elara Living ERP account has been deactivated by an administrator. Please reach out to your Store Manager.'
              : 'Your Google sign-in was authenticated, but in accordance with our closed registration policy, your employee account requires activation and role assignment by an administrator.'}
          </p>
        </div>

        <div className="p-4 bg-slate-900 rounded-xl border border-slate-800 text-left text-xs font-mono space-y-1.5 text-slate-300">
          <div className="flex justify-between">
            <span className="text-slate-500 font-sans">Authenticated Email:</span>
            <span className="text-white font-semibold">{user.email}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500 font-sans">System UID:</span>
            <span className="text-slate-400 truncate max-w-[180px]">{user.uid}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500 font-sans">Status:</span>
            <span className="text-amber-400 uppercase font-bold">{user.status}</span>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <button
            onClick={onRefresh}
            className="flex-1 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-xl transition-colors shadow-xs"
          >
            Check Status Again
          </button>
          <button
            onClick={() => logoutUser()}
            className="flex-1 py-2.5 border border-slate-700 hover:bg-slate-800 text-slate-300 font-semibold text-xs rounded-xl transition-colors flex items-center justify-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Switch Account</span>
          </button>
        </div>
      </div>
    </div>
  );
}
