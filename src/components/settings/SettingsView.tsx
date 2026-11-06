import React, { useState, useEffect } from 'react';
import { Settings, Shield, Percent, Building2, Save, FileText, Database, CheckCircle2 } from 'lucide-react';
import { ERPConfigSettings, AuditLog } from '../../types/erp';
import { saveERPConfig, DEFAULT_ERP_CONFIG } from '../../services/erpDataService';
import { bootstrapSystemDefaults } from '../../services/seedData';
import { formatDateTime } from '../../utils/formatters';
import { auth } from '../../firebase/config';

interface SettingsViewProps {
  currentConfig?: ERPConfigSettings;
  auditLogs: AuditLog[];
  onBootstrapSuccess: () => void;
}

export function SettingsView({ currentConfig, auditLogs, onBootstrapSuccess }: SettingsViewProps) {
  const [activeTab, setActiveTab] = useState<'rules' | 'audit'>('rules');

  const [defaultGstRate, setDefaultGstRate] = useState(currentConfig?.defaultGstRate || 18);
  const [standardDiscountLimitPct, setStandardDiscountLimitPct] = useState(currentConfig?.standardDiscountLimitPct || 8);
  const [storeManagerDiscountLimitPct, setStoreManagerDiscountLimitPct] = useState(currentConfig?.storeManagerDiscountLimitPct || 15);
  const [companyName, setCompanyName] = useState(currentConfig?.companyName || 'Elara Living');
  const [companyGstin, setCompanyGstin] = useState(currentConfig?.companyGstin || '29AABCE1234F1Z5');
  const [companyAddress, setCompanyAddress] = useState(currentConfig?.companyAddress || '100 Feet Road, Indiranagar, Bengaluru, Karnataka 560038');
  const [companyPhone, setCompanyPhone] = useState(currentConfig?.companyPhone || '+91 80 4920 1800');
  const [companyEmail, setCompanyEmail] = useState(currentConfig?.companyEmail || 'contact@elaraliving.in');
  const [isSaving, setIsSaving] = useState(false);
  const [isBootstrapping, setIsBootstrapping] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  useEffect(() => {
    if (currentConfig) {
      setDefaultGstRate(currentConfig.defaultGstRate);
      setStandardDiscountLimitPct(currentConfig.standardDiscountLimitPct);
      setStoreManagerDiscountLimitPct(currentConfig.storeManagerDiscountLimitPct);
      setCompanyName(currentConfig.companyName);
      setCompanyGstin(currentConfig.companyGstin);
      setCompanyAddress(currentConfig.companyAddress);
      setCompanyPhone(currentConfig.companyPhone);
      setCompanyEmail(currentConfig.companyEmail);
    }
  }, [currentConfig]);

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setSaveSuccess(false);
    try {
      const config: ERPConfigSettings = {
        defaultGstRate: Number(defaultGstRate) || 18,
        standardDiscountLimitPct: Number(standardDiscountLimitPct) || 8,
        storeManagerDiscountLimitPct: Number(storeManagerDiscountLimitPct) || 15,
        currencySymbol: '₹',
        defaultTimezone: 'Asia/Kolkata',
        companyName: companyName.trim(),
        companyGstin: companyGstin.trim(),
        companyAddress: companyAddress.trim(),
        companyPhone: companyPhone.trim(),
        companyEmail: companyEmail.trim(),
      };
      await saveERPConfig(config);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err: any) {
      alert(`Failed to save configuration: ${err.message}`);
    } finally {
      setIsSaving(false);
    }
  };

  const handleBootstrap = async () => {
    if (confirm('Initialize live experience centres (Indiranagar, Whitefield, Jubilee Hills, Gurgaon), vendors, and monthly AOP targets into your Firestore database?')) {
      setIsBootstrapping(true);
      try {
        const userEmail = auth.currentUser?.email || 'furniturelanesindia@gmail.com';
        await bootstrapSystemDefaults(userEmail);
        onBootstrapSuccess();
        alert('Live enterprise data initialized successfully in Cloud Firestore!');
      } catch (err: any) {
        alert(err.message);
      } finally {
        setIsBootstrapping(false);
      }
    }
  };

  return (
    <div className="space-y-6">
      {/* Switcher */}
      <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs flex items-center justify-between">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTab('rules')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              activeTab === 'rules'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Commercial Rules &amp; Tax Settings
          </button>
          <button
            onClick={() => setActiveTab('audit')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              activeTab === 'audit'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Immutable Audit Trail ({auditLogs.length} events)
          </button>
        </div>

        <button
          onClick={handleBootstrap}
          disabled={isBootstrapping}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-900 text-amber-400 font-semibold text-xs rounded-lg transition-colors border border-slate-700"
        >
          <Database className="w-3.5 h-3.5" />
          <span>{isBootstrapping ? 'Initializing...' : 'Seed Experience Centres'}</span>
        </button>
      </div>

      {activeTab === 'rules' ? (
        <form onSubmit={handleSaveConfig} className="space-y-6">
          {/* Tax & Commercial Limits */}
          <div className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-xs space-y-4">
            <div>
              <h4 className="font-bold text-sm text-slate-900">Commercial Discount Authority &amp; Tax (GST) Slabs</h4>
              <p className="text-xs text-slate-500">Configurable governance matrices enforced on all quotations and BOQs</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Default GST Rate (%)
                </label>
                <input
                  type="number"
                  required
                  value={defaultGstRate}
                  onChange={(e) => setDefaultGstRate(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
                />
                <span className="text-[10px] text-slate-500 mt-0.5 block">Standard 18% for interior &amp; modular works</span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Sales Consultant Max Discount (%)
                </label>
                <input
                  type="number"
                  required
                  value={standardDiscountLimitPct}
                  onChange={(e) => setStandardDiscountLimitPct(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
                />
                <span className="text-[10px] text-slate-500 mt-0.5 block">Standard sales rep limit without approval</span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Store Manager Max Approval Limit (%)
                </label>
                <input
                  type="number"
                  required
                  value={storeManagerDiscountLimitPct}
                  onChange={(e) => setStoreManagerDiscountLimitPct(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
                />
                <span className="text-[10px] text-slate-500 mt-0.5 block">Above this requires Director authorization</span>
              </div>
            </div>
          </div>

          {/* Company Legal Information */}
          <div className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-xs space-y-4">
            <div>
              <h4 className="font-bold text-sm text-slate-900">Legal Business &amp; Letterhead Profile</h4>
              <p className="text-xs text-slate-500">Printed on official quotation proposals and payment vouchers</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Company Legal Name</label>
                <input
                  type="text"
                  required
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Registered GSTIN</label>
                <input
                  type="text"
                  required
                  value={companyGstin}
                  onChange={(e) => setCompanyGstin(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden font-mono"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Corporate Address</label>
                <input
                  type="text"
                  required
                  value={companyAddress}
                  onChange={(e) => setCompanyAddress(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Official Contact Phone</label>
                <input
                  type="tel"
                  required
                  value={companyPhone}
                  onChange={(e) => setCompanyPhone(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Official Invoicing Email</label>
                <input
                  type="email"
                  required
                  value={companyEmail}
                  onChange={(e) => setCompanyEmail(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-slate-100">
              {saveSuccess ? (
                <span className="flex items-center gap-1.5 text-xs text-emerald-700 font-semibold">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Settings updated successfully!</span>
                </span>
              ) : <div />}

              <button
                type="submit"
                disabled={isSaving}
                className="flex items-center gap-1.5 px-6 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-lg transition-colors shadow-xs"
              >
                <Save className="w-4 h-4 text-amber-400" />
                <span>{isSaving ? 'Updating...' : 'Save Enterprise Settings'}</span>
              </button>
            </div>
          </div>
        </form>
      ) : (
        /* Immutable Audit Trail */
        <div className="bg-white rounded-xl border border-slate-200/90 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
            <div>
              <h4 className="font-bold text-xs text-slate-900 uppercase tracking-wider">
                Permanent Event &amp; Modification Log
              </h4>
              <p className="text-[11px] text-slate-500">Every commercial update, financial booking and approval is recorded permanently</p>
            </div>
            <span className="text-xs font-mono font-semibold text-slate-600 bg-slate-200 px-2.5 py-0.5 rounded-sm">
              {auditLogs.length} Total Events
            </span>
          </div>

          <div className="overflow-x-auto max-h-[500px] overflow-y-auto">
            <table className="w-full text-left text-xs text-slate-700 border-collapse">
              <thead className="bg-slate-100 text-slate-600 text-[11px] uppercase tracking-wider font-semibold sticky top-0">
                <tr>
                  <th className="py-2.5 px-4">Timestamp (IST)</th>
                  <th className="py-2.5 px-4">Action</th>
                  <th className="py-2.5 px-4">Entity</th>
                  <th className="py-2.5 px-4">Details</th>
                  <th className="py-2.5 px-4">User Email</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {auditLogs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-slate-400">
                      No audit events logged yet.
                    </td>
                  </tr>
                ) : (
                  auditLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-2.5 px-4 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                        {formatDateTime(log.timestamp)}
                      </td>
                      <td className="py-2.5 px-4 font-mono font-bold text-slate-900">
                        {log.action}
                      </td>
                      <td className="py-2.5 px-4 font-medium text-slate-700">
                        {log.entityType}
                      </td>
                      <td className="py-2.5 px-4 text-slate-800">
                        {log.details}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-slate-500 text-[11px]">
                        {log.userEmail}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
