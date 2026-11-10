import React, { useState } from 'react';
import {
  Share2,
  Copy,
  Check,
  Send,
  MessageSquare,
  Mail,
  ShieldCheck,
  ExternalLink,
  Download,
  CheckCircle,
  XCircle,
  Clock,
} from 'lucide-react';
import { Quotation, Store } from '../../types/erp';
import { Modal } from '../common/UIComponents';
import { downloadQuotationPDF } from '../../utils/quotationPdfGenerator';
import { formatINR, formatDate } from '../../utils/formatters';

interface ClientShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  quotation: Quotation;
  store?: Store;
  onRecordDecision?: (decision: 'accepted' | 'rejected' | 'changes_requested', details: { clientName: string; comments: string }) => void;
  onQuotationUpdated?: (updated: Quotation) => void;
}

export function ClientShareModal({
  isOpen,
  onClose,
  quotation,
  store,
  onRecordDecision,
  onQuotationUpdated,
}: ClientShareModalProps) {
  const [activeTab, setActiveTab] = useState<'share_links' | 'client_preview' | 'record_response'>('share_links');
  const [copiedLink, setCopiedLink] = useState(false);

  // Generate secure token URL
  const token = quotation.clientApproval?.shareToken || `elq_${quotation.id}_${Date.now().toString(36)}`;
  const shareUrl = `${window.location.origin}/quote/client-review/${token}`;

  // WhatsApp pre-composed text
  const cleanTotal = formatINR(quotation.totalPaise);
  const whatsappText = `Dear ${quotation.clientName}, greetings from Elara Living.\n\nPlease find your official quotation estimate *${quotation.quotationNumber || quotation.quoteNumber}* for *${quotation.quotationName || quotation.projectScope || 'Interior Works'}* (${cleanTotal}).\n\nYou can review your proposal, payment schedule and specifications here:\n${shareUrl}\n\nOur Design Team is at your service.\nWarm regards,\nElara Living Studio.`;
  const whatsappUrl = `https://wa.me/${(quotation.clientPhone || '').replace(/\D/g, '')}?text=${encodeURIComponent(whatsappText)}`;

  // Record Decision states
  const [clientSignName, setClientSignName] = useState(quotation.clientName);
  const [clientComments, setClientComments] = useState('');
  const [decisionType, setDecisionType] = useState<'accepted' | 'rejected' | 'changes_requested'>('accepted');

  const handleCopyLink = () => {
    navigator.clipboard.writeText(shareUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleDownloadPdf = () => {
    downloadQuotationPDF({ quotation, store });
  };

  const handleSubmitDecision = (e: React.FormEvent) => {
    e.preventDefault();
    if (onRecordDecision) {
      onRecordDecision(decisionType, {
        clientName: clientSignName,
        comments: clientComments,
      });
    }
    if (onQuotationUpdated) {
      const now = new Date().toISOString();
      const updated: Quotation = {
        ...quotation,
        status: decisionType === 'accepted' ? 'accepted' : decisionType === 'rejected' ? 'rejected' : 'shared',
        updatedAt: now,
        clientApproval: {
          shareToken: token,
          sharedAt: quotation.clientApproval?.sharedAt || now,
          expiresAt: quotation.clientApproval?.expiresAt || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
          status: decisionType,
          clientDecisionDate: now,
          clientName: clientSignName,
          comments: clientComments,
          revoked: false,
        },
      };
      onQuotationUpdated(updated);
    }
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Client Proposal Portal - ${quotation.quotationNumber || quotation.quoteNumber}`}
      subtitle="Secure token-based client presentation, dispatches, and acceptance recording."
      maxWidth="max-w-3xl"
    >
      <div className="space-y-4">
        {/* Navigation Tabs */}
        <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs font-semibold">
          <button
            onClick={() => setActiveTab('share_links')}
            className={`flex-1 py-1.5 rounded-lg transition-all ${
              activeTab === 'share_links'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Dispatch &amp; Share Links
          </button>
          <button
            onClick={() => setActiveTab('client_preview')}
            className={`flex-1 py-1.5 rounded-lg transition-all ${
              activeTab === 'client_preview'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Client Experience Preview
          </button>
          <button
            onClick={() => setActiveTab('record_response')}
            className={`flex-1 py-1.5 rounded-lg transition-all ${
              activeTab === 'record_response'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Record Client Decision
          </button>
        </div>

        {/* TAB 1: DISPATCH & SHARE LINKS */}
        {activeTab === 'share_links' && (
          <div className="space-y-4">
            {/* Share Token Link Box */}
            <div className="p-4 bg-slate-900 text-white rounded-xl border border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono font-bold text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Secure Tokenized Customer URL</span>
                </span>
                <span className="text-[10px] text-slate-400">Expires in 30 days</span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={shareUrl}
                  className="flex-1 px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-xs font-mono text-slate-200 select-all"
                />
                <button
                  onClick={handleCopyLink}
                  className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  {copiedLink ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  <span>{copiedLink ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
              <p className="text-[11px] text-slate-400">
                This link allows {quotation.clientName} to view, review payment milestones, and accept the proposal online. All internal costs and margins are strictly stripped.
              </p>
            </div>

            {/* Direct Dispatch Channels */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* WhatsApp Card */}
              <div className="p-4 bg-emerald-50/70 border border-emerald-200 rounded-xl space-y-3">
                <div className="flex items-center gap-2 text-emerald-950 font-bold text-xs">
                  <MessageSquare className="w-4 h-4 text-emerald-600" />
                  <span>WhatsApp Proposal Relay</span>
                </div>
                <p className="text-[11px] text-slate-600">
                  Target: <strong>{quotation.clientPhone || 'No mobile saved'}</strong>
                </p>
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-lg flex items-center justify-center gap-2 transition-colors shadow-xs"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Dispatch WhatsApp Proposal</span>
                </a>
              </div>

              {/* PDF Download Card */}
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                <div className="flex items-center gap-2 text-slate-900 font-bold text-xs">
                  <Download className="w-4 h-4 text-amber-600" />
                  <span>Official Signed PDF Document</span>
                </div>
                <p className="text-[11px] text-slate-600">
                  Generate vector A4 proposal with Elara Living letterhead and terms.
                </p>
                <button
                  onClick={handleDownloadPdf}
                  className="w-full py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-lg flex items-center justify-center gap-2 transition-colors shadow-xs cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-amber-400" />
                  <span>Download Client PDF</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: CLIENT EXPERIENCE PREVIEW */}
        {activeTab === 'client_preview' && (
          <div className="p-5 bg-white border border-slate-200 rounded-xl shadow-xs space-y-4 max-h-[460px] overflow-y-auto">
            {/* Header */}
            <div className="border-b border-slate-200 pb-3 flex items-start justify-between">
              <div>
                <h3 className="font-serif font-black text-lg text-slate-950">ELARA LIVING</h3>
                <p className="text-[10px] text-amber-700 font-bold uppercase tracking-wider">
                  Bespoke Modular Interiors &amp; Architecture
                </p>
              </div>
              <div className="text-right font-mono text-xs">
                <span className="font-bold text-slate-900 block">{quotation.quotationNumber || quotation.quoteNumber}</span>
                <span className="text-slate-500 text-[10px]">Valid Until: {formatDate(quotation.validUntil)}</span>
              </div>
            </div>

            {/* Client Welcome */}
            <div className="bg-slate-50 p-3 rounded-lg text-xs">
              <span className="font-bold text-slate-900 block">Proposal Prepared For: {quotation.clientName}</span>
              <span className="text-slate-600">{quotation.propertyAddress || 'Project Site, Bengaluru'}</span>
            </div>

            {/* Total Value Banner */}
            <div className="p-3 bg-gradient-to-r from-amber-500 to-amber-600 text-slate-950 font-bold rounded-xl flex items-center justify-between">
              <div>
                <span className="text-[10px] uppercase font-mono tracking-wider block text-slate-900">
                  Total Contract Investment (All Inclusive)
                </span>
                <span className="text-xl font-mono">{formatINR(quotation.totalPaise)}</span>
              </div>
              <button
                onClick={handleDownloadPdf}
                className="px-3 py-1.5 bg-slate-950 text-white font-semibold text-xs rounded-lg flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5 text-amber-400" />
                <span>PDF Document</span>
              </button>
            </div>

            {/* Milestones Preview */}
            <div className="space-y-1.5 text-xs">
              <span className="font-bold text-slate-700 uppercase tracking-wider text-[11px] block">
                Agreed Payment Milestones
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(quotation.paymentPlan || [
                  { milestoneName: '1. Advance', percentage: 10, amountPaise: Math.round(quotation.totalPaise * 0.1) },
                  { milestoneName: '2. Design Freeze', percentage: 40, amountPaise: Math.round(quotation.totalPaise * 0.4) },
                  { milestoneName: '3. Dispatch', percentage: 40, amountPaise: Math.round(quotation.totalPaise * 0.4) },
                  { milestoneName: '4. Handover', percentage: 10, amountPaise: Math.round(quotation.totalPaise * 0.1) },
                ]).map((m, idx) => (
                  <div key={idx} className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-left">
                    <div className="font-bold text-slate-900">{m.milestoneName} ({m.percentage}%)</div>
                    <div className="font-mono text-slate-600 mt-0.5">{formatINR(m.amountPaise)}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: RECORD CLIENT DECISION */}
        {activeTab === 'record_response' && (
          <form onSubmit={handleSubmitDecision} className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                Customer Outcome Status
              </label>
              <div className="grid grid-cols-3 gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setDecisionType('accepted')}
                  className={`p-3 rounded-xl border font-bold text-center transition-all ${
                    decisionType === 'accepted'
                      ? 'border-emerald-500 bg-emerald-50 text-emerald-950'
                      : 'border-slate-200 bg-white text-slate-600'
                  }`}
                >
                  <CheckCircle className="w-5 h-5 text-emerald-600 mx-auto mb-1" />
                  <span>Client Accepted</span>
                </button>

                <button
                  type="button"
                  onClick={() => setDecisionType('changes_requested')}
                  className={`p-3 rounded-xl border font-bold text-center transition-all ${
                    decisionType === 'changes_requested'
                      ? 'border-amber-500 bg-amber-50 text-amber-950'
                      : 'border-slate-200 bg-white text-slate-600'
                  }`}
                >
                  <Clock className="w-5 h-5 text-amber-600 mx-auto mb-1" />
                  <span>Changes Requested</span>
                </button>

                <button
                  type="button"
                  onClick={() => setDecisionType('rejected')}
                  className={`p-3 rounded-xl border font-bold text-center transition-all ${
                    decisionType === 'rejected'
                      ? 'border-rose-500 bg-rose-50 text-rose-950'
                      : 'border-slate-200 bg-white text-slate-600'
                  }`}
                >
                  <XCircle className="w-5 h-5 text-rose-600 mx-auto mb-1" />
                  <span>Client Declined</span>
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Client Signatory Name *
              </label>
              <input
                type="text"
                required
                value={clientSignName}
                onChange={(e) => setClientSignName(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Customer Remarks / Specific Modification Notes
              </label>
              <textarea
                rows={3}
                value={clientComments}
                onChange={(e) => setClientComments(e.target.value)}
                placeholder="e.g. Approved with Quartz countertop upgrade, requested 5 days earlier handover..."
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
              />
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                className="px-6 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-lg transition-colors cursor-pointer"
              >
                Save &amp; Update Quotation Status
              </button>
            </div>
          </form>
        )}
      </div>
    </Modal>
  );
}
