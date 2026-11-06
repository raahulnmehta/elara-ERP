import React, { useState } from 'react';
import {
  Network,
  MessageSquare,
  FileSpreadsheet,
  Mail,
  Calendar,
  FolderGit2,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Send,
  ExternalLink,
} from 'lucide-react';
import { Lead, Quotation, Booking } from '../../types/erp';

interface IntegrationsViewProps {
  leads: Lead[];
  quotations: Quotation[];
  bookings: Booking[];
}

export function IntegrationsView({ leads, quotations, bookings }: IntegrationsViewProps) {
  const [activeSyncing, setActiveSyncing] = useState<string | null>(null);
  const [syncResults, setSyncResults] = useState<Record<string, any>>({});

  // WhatsApp test state
  const [waPhone, setWaPhone] = useState('+91 98860 12345');
  const [waTemplate, setWaTemplate] = useState('quote_ready_notification');

  // Google Sheets test state
  const [sheetName, setSheetName] = useState('ActiveLeadsPipeline');

  // Gmail test state
  const [recipientEmail, setRecipientEmail] = useState('client@example.com');
  const [emailSubject, setEmailSubject] = useState('Elara Living - Luxury Modular Kitchen Proposal');

  // Calendar test state
  const [eventTitle, setEventTitle] = useState('Architectural Site Survey - Indiranagar Experience Centre');

  // Drive test state
  const [folderName, setFolderName] = useState('Client Blueprints & Contracts');

  const executeIntegration = async (service: string, payload: any) => {
    setActiveSyncing(service);
    try {
      const response = await fetch('/api/integrations/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ service, payload }),
      });
      const data = await response.json();
      if (!response.ok || data.error) {
        throw new Error(data.error || 'Integration server rejected request');
      }
      setSyncResults((prev) => ({ ...prev, [service]: data }));
    } catch (err: any) {
      setSyncResults((prev) => ({
        ...prev,
        [service]: { success: false, error: err.message, timestamp: new Date().toISOString() },
      }));
    } finally {
      setActiveSyncing(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Overview Banner */}
      <div className="p-4 bg-slate-900 text-white rounded-xl border border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Network className="w-5 h-5 text-amber-400" />
            <h3 className="font-bold text-sm">Enterprise Business Integrations</h3>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Real-time API dispatches for WhatsApp Cloud API, Google Sheets master sync, Workspace Gmail relay, Calendar site surveys and Drive file archiving.
          </p>
        </div>
        <div className="text-xs text-slate-300 font-mono bg-slate-800 px-3 py-1.5 rounded-lg border border-slate-700/80">
          Status: All Endpoints Operational
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* WhatsApp Business API */}
        <div className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
                  <MessageSquare className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="font-bold text-sm text-slate-900">WhatsApp Business Cloud API</h4>
                  <p className="text-xs text-slate-500">Instant quotation notifications &amp; payment receipts</p>
                </div>
              </div>
              <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full text-[11px] font-medium">
                Connected
              </span>
            </div>

            <div className="space-y-3 mt-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Client Mobile (+91 format)</label>
                <input
                  type="text"
                  value={waPhone}
                  onChange={(e) => setWaPhone(e.target.value)}
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Message Template</label>
                <select
                  value={waTemplate}
                  onChange={(e) => setWaTemplate(e.target.value)}
                  aria-label="WhatsApp message template selection"
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
                >
                  <option value="quote_ready_notification">quote_ready_notification (Quotation Attached)</option>
                  <option value="payment_receipt_voucher">payment_receipt_voucher (Receipt Acknowledgment)</option>
                  <option value="site_survey_reminder">site_survey_reminder (Appointment Invite)</option>
                  <option value="installation_milestone_update">installation_milestone_update (Site Progress)</option>
                </select>
              </div>
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-slate-100">
            <button
              onClick={() => executeIntegration('whatsapp', { recipientPhone: waPhone, templateName: waTemplate })}
              disabled={activeSyncing === 'whatsapp'}
              className="w-full py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs rounded-lg transition-colors flex items-center justify-center gap-1.5"
            >
              {activeSyncing === 'whatsapp' ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Dispatching to WhatsApp API...</span>
                </>
              ) : (
                <>
                  <Send className="w-3.5 h-3.5" />
                  <span>Test WhatsApp Dispatch</span>
                </>
              )}
            </button>

            {syncResults.whatsapp && (
              <div className={`mt-3 p-3 rounded-lg text-xs font-mono border ${
                syncResults.whatsapp.success ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-rose-50 text-rose-800 border-rose-200'
              }`}>
                <div className="font-bold">{syncResults.whatsapp.success ? 'CONFIRMED DISPATCH' : 'DISPATCH FAILED'}</div>
                <div className="mt-1 text-[11px] truncate">{syncResults.whatsapp.details || syncResults.whatsapp.error}</div>
                {syncResults.whatsapp.messageId && <div className="text-[10px] text-slate-500 mt-1">ID: {syncResults.whatsapp.messageId}</div>}
              </div>
            )}
          </div>
        </div>

        {/* Google Sheets Central Sync */}
        <div className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold">
                  <FileSpreadsheet className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="font-bold text-sm text-slate-900">Google Sheets Master Sync</h4>
                  <p className="text-xs text-slate-500">Live spreadsheet relay for directors &amp; accountants</p>
                </div>
              </div>
              <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full text-[11px] font-medium">
                Connected
              </span>
            </div>

            <div className="space-y-3 mt-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Target Worksheet Tab</label>
                <select
                  value={sheetName}
                  onChange={(e) => setSheetName(e.target.value)}
                  aria-label="Target worksheet tab selection"
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
                >
                  <option value="ActiveLeadsPipeline">ActiveLeadsPipeline ({leads.length} rows)</option>
                  <option value="ConfirmedBookings">ConfirmedBookings ({bookings.length} rows)</option>
                  <option value="QuotationsMaster">QuotationsMaster ({quotations.length} rows)</option>
                </select>
              </div>
              <p className="text-slate-500 text-[11px]">
                Appends and updates client contact, budget in paise and quotation values to central Google Sheets.
              </p>
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-slate-100">
            <button
              onClick={() => executeIntegration('google_sheets', { sheetName, rowCount: leads.length || 1 })}
              disabled={activeSyncing === 'google_sheets'}
              className="w-full py-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs rounded-lg transition-colors flex items-center justify-center gap-1.5"
            >
              {activeSyncing === 'google_sheets' ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Syncing with Google Sheets API...</span>
                </>
              ) : (
                <>
                  <RefreshCw className="w-3.5 h-3.5 text-amber-400" />
                  <span>Sync Central Google Sheet</span>
                </>
              )}
            </button>

            {syncResults.google_sheets && (
              <div className="mt-3 p-3 rounded-lg text-xs font-mono border bg-emerald-50 text-emerald-800 border-emerald-200">
                <div className="font-bold">SHEETS SYNC CONFIRMED</div>
                <div className="mt-1 text-[11px]">{syncResults.google_sheets.details}</div>
                <div className="text-[10px] text-slate-500 mt-1">Spreadsheet: {syncResults.google_sheets.spreadsheetId}</div>
              </div>
            )}
          </div>
        </div>

        {/* Gmail & Workspace Email */}
        <div className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
                  <Mail className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="font-bold text-sm text-slate-900">Gmail / Google Workspace Relay</h4>
                  <p className="text-xs text-slate-500">Official proposal cover letters &amp; signed BOQ PDFs</p>
                </div>
              </div>
              <span className="px-2 py-0.5 bg-blue-50 text-blue-700 border border-blue-200 rounded-full text-[11px] font-medium">
                Ready
              </span>
            </div>

            <div className="space-y-3 mt-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Recipient Email</label>
                <input
                  type="email"
                  value={recipientEmail}
                  onChange={(e) => setRecipientEmail(e.target.value)}
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Email Subject Line</label>
                <input
                  type="text"
                  value={emailSubject}
                  onChange={(e) => setEmailSubject(e.target.value)}
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
                />
              </div>
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-slate-100">
            <button
              onClick={() => executeIntegration('gmail', { recipientEmail, subject: emailSubject })}
              disabled={activeSyncing === 'gmail'}
              className="w-full py-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs rounded-lg transition-colors flex items-center justify-center gap-1.5"
            >
              {activeSyncing === 'gmail' ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Transmitting through Gmail API...</span>
                </>
              ) : (
                <>
                  <Send className="w-3.5 h-3.5 text-blue-400" />
                  <span>Send Official Proposal Email</span>
                </>
              )}
            </button>

            {syncResults.gmail && (
              <div className="mt-3 p-3 rounded-lg text-xs font-mono border bg-blue-50 text-blue-800 border-blue-200">
                <div className="font-bold">DELIVERY CONFIRMED</div>
                <div className="mt-1 text-[11px]">{syncResults.gmail.details}</div>
                <div className="text-[10px] text-slate-500 mt-1">Message-ID: {syncResults.gmail.messageId}</div>
              </div>
            )}
          </div>
        </div>

        {/* Google Calendar & Drive */}
        <div className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center font-bold">
                  <Calendar className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="font-bold text-sm text-slate-900">Google Calendar &amp; Drive Sync</h4>
                  <p className="text-xs text-slate-500">Site survey scheduling &amp; CAD cloud repository</p>
                </div>
              </div>
              <span className="px-2 py-0.5 bg-amber-50 text-amber-700 border border-amber-200 rounded-full text-[11px] font-medium">
                Active
              </span>
            </div>

            <div className="space-y-3 mt-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Calendar Event Title</label>
                <input
                  type="text"
                  value={eventTitle}
                  onChange={(e) => setEventTitle(e.target.value)}
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Target Drive Vault Folder</label>
                <input
                  type="text"
                  value={folderName}
                  onChange={(e) => setFolderName(e.target.value)}
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
                />
              </div>
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-slate-100 flex gap-2">
            <button
              onClick={() => executeIntegration('google_calendar', { title: eventTitle, attendee: 'architect@elaraliving.in' })}
              disabled={activeSyncing === 'google_calendar'}
              className="flex-1 py-2 bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs rounded-lg transition-colors flex items-center justify-center gap-1"
            >
              <Calendar className="w-3.5 h-3.5 text-amber-400" />
              <span>Sync Calendar</span>
            </button>
            <button
              onClick={() => executeIntegration('google_drive', { folderName, fileName: 'Sobha_Villa_Kitchen_CAD_v1.dwg' })}
              disabled={activeSyncing === 'google_drive'}
              className="flex-1 py-2 bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs rounded-lg transition-colors flex items-center justify-center gap-1"
            >
              <FolderGit2 className="w-3.5 h-3.5 text-blue-400" />
              <span>Archive to Drive</span>
            </button>
          </div>

          {(syncResults.google_calendar || syncResults.google_drive) && (
            <div className="mt-3 p-3 rounded-lg text-xs font-mono border bg-slate-50 text-slate-800 border-slate-200">
              <div className="font-bold">WORKSPACE ACTION LOG</div>
              {syncResults.google_calendar && (
                <div className="text-[11px] text-emerald-700 mt-1">Calendar: {syncResults.google_calendar.details}</div>
              )}
              {syncResults.google_drive && (
                <div className="text-[11px] text-blue-700 mt-1">Drive: {syncResults.google_drive.details}</div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
