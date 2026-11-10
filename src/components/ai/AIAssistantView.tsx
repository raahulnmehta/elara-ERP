import React, { useState } from 'react';
import {
  Sparkles,
  Send,
  FileCheck2,
  Users,
  FileText,
  HelpCircle,
  Copy,
  Check,
  RefreshCw,
  Clock,
  ShieldAlert,
  Building2,
  PackageCheck,
  Receipt,
  Hammer,
  AlertTriangle,
  ArrowRight,
  TrendingUp,
  Target,
  ExternalLink,
  Filter,
} from 'lucide-react';
import {
  Lead,
  Quotation,
  Booking,
  Store,
  Payment,
  Project,
  Employee,
  TargetAOP,
  Expense,
} from '../../types/erp';
import { AppUser } from '../../types/auth';
import { formatCompactINR, formatINR, formatDate } from '../../utils/formatters';

interface AIAssistantViewProps {
  leads: Lead[];
  quotations: Quotation[];
  bookings: Booking[];
  payments?: Payment[];
  projects?: Project[];
  employees?: Employee[];
  stores: Store[];
  targets?: TargetAOP[];
  expenses?: Expense[];
  currentUser?: AppUser | null;
  selectedStoreId?: string;
}

interface Message {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
  metadata?: {
    timestamp: string;
    userRole: string;
    storeScope: string;
    timeframe: string;
  };
  groundTruth?: any;
  traceableRecords?: Array<{
    type: 'booking' | 'lead' | 'quotation' | 'project' | 'payment' | 'target';
    id: string;
    reference: string;
    title: string;
    detail: string;
    amountPaise?: number;
    status?: string;
  }>;
}

const EXAMPLE_QUESTIONS = [
  'How much booking value did we achieve this month?',
  'Which leads have not been followed up?',
  'Which employee has the highest conversion?',
  'What is the total outstanding payment?',
  'Which quotations are awaiting approval?',
  'Which projects are delayed?',
  'How much revenue is pending against the monthly target?',
  'Which lead source generated the most bookings?',
];

export function AIAssistantView({
  leads,
  quotations,
  bookings,
  payments = [],
  projects = [],
  employees = [],
  stores,
  targets = [],
  expenses = [],
  currentUser,
  selectedStoreId = 'all',
}: AIAssistantViewProps) {
  const [activeTab, setActiveTab] = useState<'business_qa' | 'boq_review' | 'lead_qualification' | 'client_proposal_draft'>('business_qa');
  const [queryInput, setQueryInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Store filter selection (respects user's assigned store if restricted)
  const isStoreRestricted = !!(
    currentUser?.assignedStoreId &&
    ['store_manager', 'sales_executive', 'interior_designer'].includes(currentUser.role)
  );
  const [storeFilter, setStoreFilter] = useState<string>(
    isStoreRestricted && currentUser?.assignedStoreId ? currentUser.assignedStoreId : (selectedStoreId || 'all')
  );

  // Conversation history
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'welcome_msg',
      sender: 'assistant',
      text: `Hello ${currentUser?.displayName || 'Executive'}, I am your **Elara Living AI Business Assistant**.\n\nI analyze live, authorized ERP records across your experience centres with **zero hallucinations**.\n\nAsk me about monthly booking figures, pending receivables, overdue lead follow-ups, employee closing rates, unapproved discounts, or project milestones.`,
      timestamp: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
    },
  ]);

  // Specialized Tool state
  const [selectedQuoteId, setSelectedQuoteId] = useState(quotations[0]?.id || '');
  const [selectedLeadId, setSelectedLeadId] = useState(leads[0]?.id || '');
  const [toolCustomPrompt, setToolCustomPrompt] = useState('');
  const [toolResponse, setToolResponse] = useState('');
  const [isToolLoading, setIsToolLoading] = useState(false);

  // Handle Q&A query submission
  const handleSendQuery = async (queryText: string) => {
    if (!queryText.trim() || isLoading) return;

    const userMsg: Message = {
      id: `user_${Date.now()}`,
      sender: 'user',
      text: queryText,
      timestamp: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setQueryInput('');
    setIsLoading(true);

    try {
      const payload = {
        query: queryText,
        storeFilter,
        user: {
          uid: currentUser?.uid || 'guest',
          email: currentUser?.email || 'unknown',
          role: currentUser?.role || 'sales_executive',
          assignedStoreId: currentUser?.assignedStoreId,
        },
        context: {
          currentTime: new Date().toISOString(),
          leads,
          quotations,
          bookings,
          payments,
          projects,
          employees,
          stores,
          targets,
          expenses,
        },
      };

      const res = await fetch('/api/ai/business-query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const rawText = await res.text();
      let data: any = {};
      try {
        data = JSON.parse(rawText);
      } catch {
        data = { reply: 'Unable to parse assistant response. Please try again.' };
      }

      if (data && data.reply) {
        const assistantMsg: Message = {
          id: `ai_${Date.now()}`,
          sender: 'assistant',
          text: data.reply,
          timestamp: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
          metadata: data.metadata,
          groundTruth: data.groundTruth,
          traceableRecords: data.traceableRecords,
        };
        setMessages((prev) => [...prev, assistantMsg]);
      } else {
        const errorMsg: Message = {
          id: `ai_err_${Date.now()}`,
          sender: 'assistant',
          text: `⚠️ **Unable to complete analysis**: ${data.error || 'Server error'}`,
          timestamp: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
        };
        setMessages((prev) => [...prev, errorMsg]);
      }
    } catch (err: any) {
      const errorMsg: Message = {
        id: `ai_err_${Date.now()}`,
        sender: 'assistant',
        text: `⚠️ **Connection Error**: ${err.message}`,
        timestamp: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  // Handle Specialized Tool execution
  const handleRunSpecializedTool = async () => {
    setIsToolLoading(true);
    setToolResponse('');

    let contextPayload: any = {};
    if (activeTab === 'boq_review') {
      const q = quotations.find((quote) => quote.id === selectedQuoteId) || quotations[0];
      contextPayload = q || { sample: 'Modular Kitchen with Base and Wall cabinets in Action TESA HDHMR, Blum Tandembox drawers' };
    } else if (activeTab === 'lead_qualification') {
      const l = leads.find((lead) => lead.id === selectedLeadId) || leads[0];
      contextPayload = l || { sample: '3BHK Interior enquiry, budget ₹20 Lakhs, source Walk-in' };
    } else if (activeTab === 'client_proposal_draft') {
      const q = quotations.find((quote) => quote.id === selectedQuoteId) || quotations[0];
      contextPayload = q || { clientName: 'Valued Client', totalPaise: 150000000 };
    }

    try {
      const res = await fetch('/api/gemini/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: activeTab,
          context: contextPayload,
          prompt: toolCustomPrompt || undefined,
        }),
      });

      const rawText = await res.text();
      let data: any = {};
      try {
        data = JSON.parse(rawText);
      } catch {
        data = { reply: 'Unable to parse server response.' };
      }
      setToolResponse(data.reply || data.error || 'No response returned.');
    } catch (err: any) {
      setToolResponse(`Error: ${err.message}`);
    } finally {
      setIsToolLoading(false);
    }
  };

  const copyText = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Executive AI Header Banner */}
      <div className="p-5 bg-gradient-to-r from-slate-900 via-[#0d162d] to-slate-900 text-white rounded-2xl border border-slate-800 shadow-md flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-500/20 border border-amber-500/40 flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-amber-400 animate-pulse" />
            </div>
            <div>
              <h2 className="font-bold text-base tracking-tight text-white flex items-center gap-2">
                Elara Living AI Business Assistant
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                  Live Ground-Truth Synced
                </span>
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Executive decision-support grounded in authorized Firestore business records.
              </p>
            </div>
          </div>
        </div>

        {/* Access & Scope Indicators */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="px-3 py-1.5 bg-slate-800/80 border border-slate-700 rounded-lg flex items-center gap-2 text-slate-300">
            <span className="text-slate-400">User Scope:</span>
            <span className="font-semibold text-amber-300 uppercase">{currentUser?.role.replace('_', ' ') || 'Sales'}</span>
          </div>

          {!isStoreRestricted && (
            <div className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800/80 border border-slate-700 rounded-lg text-slate-300">
              <Filter className="w-3.5 h-3.5 text-slate-400" />
              <select
                value={storeFilter}
                onChange={(e) => setStoreFilter(e.target.value)}
                aria-label="Filter AI data by Experience Centre"
                className="bg-transparent text-xs text-amber-300 focus:outline-hidden font-semibold cursor-pointer"
              >
                <option value="all" className="bg-slate-900 text-slate-200">All Experience Centres</option>
                {stores.map((s) => (
                  <option key={s.id} value={s.id} className="bg-slate-900 text-slate-200">{s.name}</option>
                ))}
              </select>
            </div>
          )}

          {isStoreRestricted && (
            <div className="px-3 py-1.5 bg-slate-800/80 border border-slate-700 rounded-lg text-slate-300">
              <span className="text-slate-400">Centre: </span>
              <span className="font-semibold text-amber-300">
                {stores.find((s) => s.id === currentUser?.assignedStoreId)?.name || 'Assigned Store'}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Financial Terminology Distinction Bar */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
        <div className="p-2.5 bg-slate-900/60 border border-slate-800 rounded-xl">
          <div className="text-[10px] font-mono text-amber-400 uppercase tracking-wider">Booking Value</div>
          <div className="text-slate-300 text-[11px] mt-0.5 font-medium">Signed client contract total</div>
        </div>
        <div className="p-2.5 bg-slate-900/60 border border-slate-800 rounded-xl">
          <div className="text-[10px] font-mono text-sky-400 uppercase tracking-wider">Invoiced Revenue</div>
          <div className="text-slate-300 text-[11px] mt-0.5 font-medium">Recognized milestone work</div>
        </div>
        <div className="p-2.5 bg-slate-900/60 border border-slate-800 rounded-xl">
          <div className="text-[10px] font-mono text-emerald-400 uppercase tracking-wider">Cash Collected</div>
          <div className="text-slate-300 text-[11px] mt-0.5 font-medium">Cleared funds in bank</div>
        </div>
        <div className="p-2.5 bg-slate-900/60 border border-slate-800 rounded-xl">
          <div className="text-[10px] font-mono text-rose-400 uppercase tracking-wider">Outstanding Amount</div>
          <div className="text-slate-300 text-[11px] mt-0.5 font-medium">Customer balance receivable</div>
        </div>
      </div>

      {/* Navigation Sub-Tabs */}
      <div className="flex border-b border-slate-800 gap-6 text-xs font-semibold">
        <button
          onClick={() => setActiveTab('business_qa')}
          className={`pb-3 flex items-center gap-2 border-b-2 transition-all ${
            activeTab === 'business_qa'
              ? 'border-amber-500 text-amber-400'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Sparkles className="w-4 h-4" />
          <span>Executive Business Q&amp;A</span>
        </button>

        <button
          onClick={() => setActiveTab('boq_review')}
          className={`pb-3 flex items-center gap-2 border-b-2 transition-all ${
            activeTab === 'boq_review'
              ? 'border-amber-500 text-amber-400'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <FileCheck2 className="w-4 h-4" />
          <span>BOQ &amp; Cost Audit</span>
        </button>

        <button
          onClick={() => setActiveTab('lead_qualification')}
          className={`pb-3 flex items-center gap-2 border-b-2 transition-all ${
            activeTab === 'lead_qualification'
              ? 'border-amber-500 text-amber-400'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Lead Win Strategy</span>
        </button>

        <button
          onClick={() => setActiveTab('client_proposal_draft')}
          className={`pb-3 flex items-center gap-2 border-b-2 transition-all ${
            activeTab === 'client_proposal_draft'
              ? 'border-amber-500 text-amber-400'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>Proposal Copywriter</span>
        </button>
      </div>

      {/* TAB 1: EXECUTIVE BUSINESS Q&A */}
      {activeTab === 'business_qa' && (
        <div className="space-y-4">
          {/* Quick Query Prompt Chips */}
          <div className="space-y-2">
            <div className="text-[11px] font-semibold text-slate-400 flex items-center gap-1.5 uppercase tracking-wider">
              <span>Quick Executive Questions</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {EXAMPLE_QUESTIONS.map((q, idx) => (
                <button
                  key={idx}
                  onClick={() => handleSendQuery(q)}
                  disabled={isLoading}
                  className="px-3 py-1.5 text-xs bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-amber-300 rounded-lg border border-slate-800 transition-all text-left flex items-center gap-1.5 shadow-xs"
                >
                  <ArrowRight className="w-3 h-3 text-amber-400 shrink-0" />
                  <span>{q}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Conversation Stream */}
          <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-5 min-h-[420px] max-h-[600px] overflow-y-auto space-y-5">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl p-4 text-xs leading-relaxed ${
                    m.sender === 'user'
                      ? 'bg-amber-500 text-slate-950 font-medium rounded-tr-none'
                      : 'bg-slate-900 border border-slate-800 text-slate-200 rounded-tl-none shadow-sm'
                  }`}
                >
                  {/* Sender Header */}
                  <div className="flex items-center justify-between gap-4 mb-2 pb-1.5 border-b border-white/10 text-[10px]">
                    <span className="font-bold flex items-center gap-1.5">
                      {m.sender === 'user' ? (
                        <span>You ({currentUser?.displayName || 'Executive'})</span>
                      ) : (
                        <>
                          <Sparkles className="w-3 h-3 text-amber-400" />
                          <span className="text-amber-400 font-mono tracking-wide">ELARA BUSINESS AI</span>
                        </>
                      )}
                    </span>
                    <span className="opacity-70 font-mono">{m.timestamp}</span>
                  </div>

                  {/* Body Text */}
                  <div className="whitespace-pre-wrap font-sans text-xs space-y-2">
                    {m.text}
                  </div>

                  {/* Assistant Traceable Source Records Grid */}
                  {m.traceableRecords && m.traceableRecords.length > 0 && (
                    <div className="mt-4 pt-3 border-t border-slate-800">
                      <div className="text-[10px] font-mono text-amber-400 uppercase tracking-wider mb-2 flex items-center justify-between">
                        <span>Traceable Source Records ({m.traceableRecords.length})</span>
                        <span className="text-slate-400 text-[9px] font-normal">Audit-verified</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
                        {m.traceableRecords.map((rec, rIdx) => (
                          <div
                            key={rIdx}
                            className="p-2 rounded-lg bg-slate-950/80 border border-slate-800 text-[11px] text-slate-300 flex flex-col justify-between"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono font-bold text-amber-300">{rec.reference}</span>
                              <span className="text-[9px] px-1.5 py-0.5 rounded-sm bg-slate-800 text-slate-400 uppercase">
                                {rec.type}
                              </span>
                            </div>
                            <div className="font-medium text-white truncate mt-0.5">{rec.title}</div>
                            <div className="text-[10px] text-slate-400 line-clamp-1 mt-0.5">{rec.detail}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Metadata Stamp */}
                  {m.metadata && (
                    <div className="mt-3 pt-2 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono text-slate-400">
                      <span>Scope: {m.metadata.storeScope} • Role: {m.metadata.userRole}</span>
                      <button
                        onClick={() => copyText(m.id, m.text)}
                        className="text-amber-400 hover:text-amber-300 flex items-center gap-1"
                      >
                        {copiedId === m.id ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-400" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>Copy Answer</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}

            {isLoading && (
              <div className="flex items-center gap-2 p-3 bg-slate-900 border border-slate-800 rounded-xl text-xs text-amber-400 w-fit">
                <RefreshCw className="w-4 h-4 animate-spin text-amber-400" />
                <span className="font-mono">Analyzing ERP records with Gemini 3.8 Flash...</span>
              </div>
            )}
          </div>

          {/* Query Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendQuery(queryInput);
            }}
            className="flex items-center gap-2"
          >
            <div className="relative flex-1">
              <input
                type="text"
                value={queryInput}
                onChange={(e) => setQueryInput(e.target.value)}
                placeholder="Ask any question about booking values, uncollected receivables, leads, quotations, delays..."
                aria-label="Ask executive business question"
                disabled={isLoading}
                className="w-full pl-4 pr-10 py-3 bg-slate-900 border border-slate-800 rounded-xl text-xs text-slate-200 placeholder:text-slate-500 focus:outline-hidden focus:border-amber-500/60"
              />
            </div>
            <button
              type="submit"
              disabled={isLoading || !queryInput.trim()}
              className="px-5 py-3 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 disabled:opacity-50 text-slate-950 font-bold text-xs rounded-xl flex items-center gap-2 shadow-sm transition-all"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Ask AI</span>
            </button>
          </form>

          {/* Governance Notice Banner */}
          <div className="p-3 bg-slate-900/60 border border-slate-800 rounded-xl flex items-center gap-2.5 text-xs text-slate-400">
            <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              <strong className="text-slate-300">Governance Guardrail:</strong> The AI Business Assistant is an analytical advisor and cannot approve discounts, verify payments, delete records, or send communications without explicit manual user action.
            </span>
          </div>
        </div>
      )}

      {/* TABS 2, 3, 4: SPECIALIZED ARCHITECTURAL TOOLS */}
      {activeTab !== 'business_qa' && (
        <div className="space-y-4">
          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-sm space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {(activeTab === 'boq_review' || activeTab === 'client_proposal_draft') && (
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Select Quotation &amp; BOQ Record
                  </label>
                  <select
                    value={selectedQuoteId}
                    onChange={(e) => setSelectedQuoteId(e.target.value)}
                    aria-label="Select quotation record"
                    className="w-full px-3 py-2 text-xs bg-slate-950 border border-slate-800 text-slate-200 rounded-lg focus:outline-hidden"
                  >
                    {quotations.map((q) => (
                      <option key={q.id} value={q.id}>
                        {q.quoteNumber} - {q.clientName} (₹{(q.totalPaise / 100).toLocaleString('en-IN')})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {activeTab === 'lead_qualification' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Select CRM Lead Record
                  </label>
                  <select
                    value={selectedLeadId}
                    onChange={(e) => setSelectedLeadId(e.target.value)}
                    aria-label="Select lead record"
                    className="w-full px-3 py-2 text-xs bg-slate-950 border border-slate-800 text-slate-200 rounded-lg focus:outline-hidden"
                  >
                    {leads.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.clientName} - {l.projectType} ({l.propertyType})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Instructions / Specific Focus
              </label>
              <textarea
                rows={3}
                value={toolCustomPrompt}
                onChange={(e) => setToolCustomPrompt(e.target.value)}
                placeholder={
                  activeTab === 'boq_review'
                    ? 'Check for missing skirting, filler panels, soft-close hardware specs and countertop allowances...'
                    : activeTab === 'lead_qualification'
                    ? 'Evaluate budget fit for acrylic modular kitchen and propose closing strategy...'
                    : 'Draft an elegant cover email and a short WhatsApp proposal message in Elara luxury voice...'
                }
                className="w-full px-3 py-2 text-xs bg-slate-950 border border-slate-800 text-slate-200 rounded-lg focus:outline-hidden"
              />
            </div>

            <div className="flex justify-end">
              <button
                onClick={handleRunSpecializedTool}
                disabled={isToolLoading}
                className="px-6 py-2.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-slate-950 font-bold text-xs rounded-xl flex items-center gap-2 shadow-sm transition-all"
              >
                {isToolLoading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin text-slate-950" />
                    <span>Processing with Gemini 3.8 Flash...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 text-slate-950" />
                    <span>Run Analysis</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {toolResponse && (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                <span className="text-xs font-mono font-bold text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Intelligence Report Output</span>
                </span>
                <button
                  onClick={() => copyText('tool_out', toolResponse)}
                  className="px-2.5 py-1 text-xs text-slate-400 hover:text-amber-300 flex items-center gap-1 rounded-md transition-colors"
                >
                  {copiedId === 'tool_out' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Result</span>
                    </>
                  )}
                </button>
              </div>
              <div className="text-xs text-slate-200 whitespace-pre-wrap leading-relaxed">
                {toolResponse}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
