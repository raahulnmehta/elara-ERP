import React, { useState } from 'react';
import {
  Sparkles,
  Send,
  FileCheck2,
  Users,
  FileText,
  Hammer,
  HelpCircle,
  Copy,
  Check,
  RefreshCw,
  Building2,
} from 'lucide-react';
import { Lead, Quotation, Booking, Store } from '../../types/erp';

interface AIAssistantViewProps {
  leads: Lead[];
  quotations: Quotation[];
  bookings: Booking[];
  stores: Store[];
}

export function AIAssistantView({ leads, quotations, bookings, stores }: AIAssistantViewProps) {
  const [mode, setMode] = useState<'boq_review' | 'lead_qualification' | 'client_proposal_draft' | 'general_query'>('boq_review');
  const [selectedQuoteId, setSelectedQuoteId] = useState(quotations[0]?.id || '');
  const [selectedLeadId, setSelectedLeadId] = useState(leads[0]?.id || '');
  const [customPrompt, setCustomPrompt] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [aiResponse, setAiResponse] = useState<string>('');
  const [copied, setCopied] = useState(false);

  const handleGenerate = async () => {
    setIsLoading(true);
    setAiResponse('');

    let contextPayload: any = {};
    if (mode === 'boq_review') {
      const q = quotations.find((quote) => quote.id === selectedQuoteId) || quotations[0];
      contextPayload = q ? {
        quoteNumber: q.quoteNumber,
        clientName: q.clientName,
        totalPaise: q.totalPaise,
        discountPercentage: q.discountPercentage,
        itemsJson: q.itemsJson,
      } : { sample: 'Modular Kitchen with Base and Wall cabinets in Action TESA HDHMR, Blum Tandembox drawers' };
    } else if (mode === 'lead_qualification') {
      const l = leads.find((lead) => lead.id === selectedLeadId) || leads[0];
      contextPayload = l || { sample: '3BHK Interior enquiry, budget ₹20 Lakhs, source Walk-in' };
    } else if (mode === 'client_proposal_draft') {
      const q = quotations.find((quote) => quote.id === selectedQuoteId) || quotations[0];
      contextPayload = q || { clientName: 'Valued Client', totalPaise: 150000000 };
    } else {
      contextPayload = {
        totalLeads: leads.length,
        totalBookings: bookings.length,
        totalQuotations: quotations.length,
        stores: stores.map((s) => ({ name: s.name, targetPaise: s.monthlyTargetPaise })),
      };
    }

    try {
      const res = await fetch('/api/gemini/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: mode === 'general_query' ? undefined : mode,
          context: contextPayload,
          prompt: customPrompt || (mode === 'boq_review' ? 'Analyze BOQ items for completeness, missing skirting/fillers, margin feasibility and architectural precision.' : undefined),
        }),
      });

      const data = await res.json();
      if (data.reply) {
        setAiResponse(data.reply);
      } else {
        setAiResponse(data.error || 'No response returned from server.');
      }
    } catch (err: any) {
      setAiResponse(`Error connecting to AI Assistant: ${err.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const copyToClipboard = () => {
    if (!aiResponse) return;
    navigator.clipboard.writeText(aiResponse);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-6">
      {/* AI Assistant Banner */}
      <div className="p-5 bg-gradient-to-r from-slate-900 via-[#101b38] to-slate-900 text-white rounded-xl border border-slate-800 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-amber-400" />
            <h3 className="font-bold text-base tracking-tight">Elara Executive AI Assistant</h3>
          </div>
          <p className="text-xs text-slate-300 mt-1">
            Server-side Gemini AI for BOQ technical audits, luxury client proposals, lead win probability and natural language inquiries.
          </p>
        </div>
        <div className="flex items-center gap-1.5 px-3 py-1 bg-amber-500/10 border border-amber-500/30 text-amber-400 rounded-lg text-xs font-mono">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span>Gemini 3.8 Flash • Secure Server Proxy</span>
        </div>
      </div>

      {/* Mode Selector Tabs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <button
          onClick={() => {
            setMode('boq_review');
            setCustomPrompt('Perform an architectural and cost review on this BOQ. Check for missing skirting, filler panels, soft-close hardware specs and countertop allowances.');
          }}
          className={`p-3.5 rounded-xl border text-left transition-all ${
            mode === 'boq_review'
              ? 'bg-amber-500/10 border-amber-500/50 text-slate-950 font-semibold'
              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          <FileCheck2 className={`w-4 h-4 mb-1.5 ${mode === 'boq_review' ? 'text-amber-600' : 'text-slate-400'}`} />
          <div className="text-xs font-bold">BOQ &amp; Cost Audit</div>
          <div className="text-[11px] text-slate-500 font-normal">Detect missing specs &amp; margins</div>
        </button>

        <button
          onClick={() => {
            setMode('lead_qualification');
            setCustomPrompt('Analyze this client inquiry: budget alignment with luxury finishes, potential objections and recommended next step.');
          }}
          className={`p-3.5 rounded-xl border text-left transition-all ${
            mode === 'lead_qualification'
              ? 'bg-amber-500/10 border-amber-500/50 text-slate-950 font-semibold'
              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          <Users className={`w-4 h-4 mb-1.5 ${mode === 'lead_qualification' ? 'text-amber-600' : 'text-slate-400'}`} />
          <div className="text-xs font-bold">Lead Win Strategy</div>
          <div className="text-[11px] text-slate-500 font-normal">Probability &amp; closing advice</div>
        </button>

        <button
          onClick={() => {
            setMode('client_proposal_draft');
            setCustomPrompt('Draft an elegant executive cover letter and a concise WhatsApp proposal highlight message in Elara Living tone.');
          }}
          className={`p-3.5 rounded-xl border text-left transition-all ${
            mode === 'client_proposal_draft'
              ? 'bg-amber-500/10 border-amber-500/50 text-slate-950 font-semibold'
              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          <FileText className={`w-4 h-4 mb-1.5 ${mode === 'client_proposal_draft' ? 'text-amber-600' : 'text-slate-400'}`} />
          <div className="text-xs font-bold">Proposal Copywriter</div>
          <div className="text-[11px] text-slate-500 font-normal">Email &amp; WhatsApp drafting</div>
        </button>

        <button
          onClick={() => {
            setMode('general_query');
            setCustomPrompt('Summarize our top-performing experience centres and identify any execution risks across our active projects.');
          }}
          className={`p-3.5 rounded-xl border text-left transition-all ${
            mode === 'general_query'
              ? 'bg-amber-500/10 border-amber-500/50 text-slate-950 font-semibold'
              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          <HelpCircle className={`w-4 h-4 mb-1.5 ${mode === 'general_query' ? 'text-amber-600' : 'text-slate-400'}`} />
          <div className="text-xs font-bold">Business ERP Inquiries</div>
          <div className="text-[11px] text-slate-500 font-normal">Natural language ERP queries</div>
        </button>
      </div>

      {/* Input Parameters Box */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-xs space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {(mode === 'boq_review' || mode === 'client_proposal_draft') && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Select Quotation &amp; BOQ Record
              </label>
              <select
                value={selectedQuoteId}
                onChange={(e) => setSelectedQuoteId(e.target.value)}
                aria-label="Select quotation for AI review"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
              >
                {quotations.map((q) => (
                  <option key={q.id} value={q.id}>
                    {q.quoteNumber} - {q.clientName} (₹{(q.totalPaise / 100).toLocaleString('en-IN')})
                  </option>
                ))}
              </select>
            </div>
          )}

          {mode === 'lead_qualification' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Select Lead Record
              </label>
              <select
                value={selectedLeadId}
                onChange={(e) => setSelectedLeadId(e.target.value)}
                aria-label="Select lead for AI qualification"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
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
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Prompt Instructions / Specific Inquiry
          </label>
          <textarea
            rows={3}
            value={customPrompt}
            onChange={(e) => setCustomPrompt(e.target.value)}
            placeholder="Describe what you would like the AI assistant to analyze, evaluate, or draft..."
            className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
          />
        </div>

        <div className="flex items-center justify-end">
          <button
            onClick={handleGenerate}
            disabled={isLoading}
            className="px-6 py-2 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-slate-950 font-bold text-xs rounded-lg transition-all flex items-center gap-2 shadow-xs"
          >
            {isLoading ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin text-slate-950" />
                <span>Thinking with Gemini 3.8 Flash...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 text-slate-950" />
                <span>Run AI Analysis</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* AI Response Display */}
      {aiResponse && (
        <div className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-xs animate-in fade-in duration-200">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-500" />
              <span className="font-bold text-xs text-slate-900 uppercase tracking-wider">
                Elara AI Intelligence Output
              </span>
            </div>
            <button
              onClick={copyToClipboard}
              className="flex items-center gap-1 px-2.5 py-1 text-xs text-slate-600 hover:bg-slate-100 rounded-md transition-colors"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span className="text-emerald-700 font-medium">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Text</span>
                </>
              )}
            </button>
          </div>

          <div className="prose prose-sm max-w-none text-xs text-slate-800 leading-relaxed whitespace-pre-wrap font-sans">
            {aiResponse}
          </div>
        </div>
      )}
    </div>
  );
}
