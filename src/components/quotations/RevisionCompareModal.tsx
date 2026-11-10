import React, { useState } from 'react';
import { GitCompare, ArrowRight, Check, X, Layers, TrendingUp, TrendingDown } from 'lucide-react';
import { Quotation, BOQItem } from '../../types/erp';
import { Modal } from '../common/UIComponents';
import { formatINR, formatDate } from '../../utils/formatters';

interface RevisionCompareModalProps {
  isOpen: boolean;
  onClose: () => void;
  quotationA?: Quotation | null;
  quotationB?: Quotation | null;
  quotations?: Quotation[];
  allQuotations?: Quotation[];
  onSelectA?: (q: Quotation) => void;
  onSelectB?: (q: Quotation) => void;
}

export function RevisionCompareModal({
  isOpen,
  onClose,
  quotationA: propA,
  quotationB: propB,
  quotations = [],
  allQuotations = [],
  onSelectA,
  onSelectB,
}: RevisionCompareModalProps) {
  const list = allQuotations.length > 0 ? allQuotations : quotations;
  const [internalA, setInternalA] = useState<Quotation | null>(() => propA || list[0] || null);
  const [internalB, setInternalB] = useState<Quotation | null>(() => propB || list[1] || list[0] || null);

  const quotationA = propA || internalA;
  const quotationB = propB || internalB;

  if (!isOpen || !quotationA || !quotationB) return null;

  const parseItems = (q: Quotation): any[] => {
    if (Array.isArray(q.items) && q.items.length > 0) return q.items;
    try {
      return JSON.parse(q.itemsJson || '[]');
    } catch {
      return [];
    }
  };

  const itemsA = parseItems(quotationA);
  const itemsB = parseItems(quotationB);

  const priceDeltaPaise = (quotationB.totalPaise || 0) - (quotationA.totalPaise || 0);
  const discountDelta = (quotationB.discountPercentage || 0) - (quotationA.discountPercentage || 0);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Architectural Revision &amp; Commercial Diff Comparison"
      subtitle="Side-by-side audit of scope changes, rate revisions, discounts, and total value impacts."
      maxWidth="max-w-5xl"
    >
      <div className="space-y-4">
        {/* Selector Header Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 p-3 rounded-xl border border-slate-200">
          <div>
            <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
              Base Proposal (Version A)
            </label>
            <select
              value={quotationA.id}
              onChange={(e) => {
                const found = list.find((q) => q.id === e.target.value);
                if (found) {
                  setInternalA(found);
                  if (onSelectA) onSelectA(found);
                }
              }}
              className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg font-mono font-bold text-slate-900"
            >
              {list.map((q) => (
                <option key={q.id} value={q.id}>
                  {q.quotationNumber || q.quoteNumber} (v{q.revisionNumber || q.version || 1}.0) - {q.clientName} [{formatINR(q.totalPaise)}]
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
              Revised Proposal (Version B)
            </label>
            <select
              value={quotationB.id}
              onChange={(e) => {
                const found = list.find((q) => q.id === e.target.value);
                if (found) {
                  setInternalB(found);
                  if (onSelectB) onSelectB(found);
                }
              }}
              className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg font-mono font-bold text-slate-900"
            >
              {list.map((q) => (
                <option key={q.id} value={q.id}>
                  {q.quotationNumber || q.quoteNumber} (v{q.revisionNumber || q.version || 1}.0) - {q.clientName} [{formatINR(q.totalPaise)}]
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Delta Metrics Banner */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="p-3 bg-white border border-slate-200 rounded-xl">
            <span className="text-[10px] text-slate-400 uppercase font-mono block">Version A Total</span>
            <span className="text-base font-bold font-mono text-slate-900 mt-0.5 block">
              {formatINR(quotationA.totalPaise)}
            </span>
            <span className="text-[10px] text-slate-500">{itemsA.length} scope item(s)</span>
          </div>

          <div className="p-3 bg-white border border-slate-200 rounded-xl">
            <span className="text-[10px] text-slate-400 uppercase font-mono block">Version B Total</span>
            <span className="text-base font-bold font-mono text-slate-900 mt-0.5 block">
              {formatINR(quotationB.totalPaise)}
            </span>
            <span className="text-[10px] text-slate-500">{itemsB.length} scope item(s)</span>
          </div>

          <div className="p-3 bg-white border border-slate-200 rounded-xl">
            <span className="text-[10px] text-slate-400 uppercase font-mono block">Net Value Delta</span>
            <div className={`text-base font-bold font-mono flex items-center gap-1 mt-0.5 ${priceDeltaPaise >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
              {priceDeltaPaise >= 0 ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
              <span>{priceDeltaPaise >= 0 ? `+${formatINR(priceDeltaPaise)}` : `-${formatINR(Math.abs(priceDeltaPaise))}`}</span>
            </div>
            <span className="text-[10px] text-slate-500">
              {priceDeltaPaise === 0 ? 'Zero financial difference' : priceDeltaPaise > 0 ? 'Scope upgraded' : 'Scope reduced'}
            </span>
          </div>

          <div className="p-3 bg-white border border-slate-200 rounded-xl">
            <span className="text-[10px] text-slate-400 uppercase font-mono block">Discount Delta</span>
            <div className="text-base font-bold font-mono text-slate-900 mt-0.5">
              {quotationA.discountPercentage}% ➔ {quotationB.discountPercentage}%
            </div>
            <span className="text-[10px] text-slate-500">
              {discountDelta === 0 ? 'No change in discount' : `${discountDelta > 0 ? '+' : ''}${discountDelta}% impact`}
            </span>
          </div>
        </div>

        {/* Side-by-Side Scope Matrix */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* List A */}
          <div className="border border-slate-200 rounded-xl p-3 bg-white space-y-2">
            <div className="font-bold text-xs text-slate-800 pb-2 border-b border-slate-200 flex items-center justify-between">
              <span>{quotationA.quotationNumber || quotationA.quoteNumber} (v{quotationA.revisionNumber || quotationA.version || 1}.0)</span>
              <span className="font-mono text-[10px] text-slate-500">{formatDate(quotationA.createdAt)}</span>
            </div>
            <div className="space-y-1.5 max-h-72 overflow-y-auto">
              {itemsA.map((it, idx) => (
                <div key={idx} className="p-2 rounded bg-slate-50 border border-slate-100 text-xs flex justify-between items-start">
                  <div>
                    <div className="font-bold text-slate-800">{it.name || it.description}</div>
                    <div className="text-[10px] text-slate-500">{it.area || it.category} • {it.quantity} {it.uom || it.unit}</div>
                  </div>
                  <div className="font-mono font-bold text-slate-900">{formatINR(it.finalPricePaise || it.lineTotalPaise || 0)}</div>
                </div>
              ))}
            </div>
          </div>

          {/* List B */}
          <div className="border border-slate-200 rounded-xl p-3 bg-white space-y-2">
            <div className="font-bold text-xs text-slate-800 pb-2 border-b border-slate-200 flex items-center justify-between">
              <span>{quotationB.quotationNumber || quotationB.quoteNumber} (v{quotationB.revisionNumber || quotationB.version || 1}.0)</span>
              <span className="font-mono text-[10px] text-slate-500">{formatDate(quotationB.createdAt)}</span>
            </div>
            <div className="space-y-1.5 max-h-72 overflow-y-auto">
              {itemsB.map((it, idx) => (
                <div key={idx} className="p-2 rounded bg-slate-50 border border-slate-100 text-xs flex justify-between items-start">
                  <div>
                    <div className="font-bold text-slate-800">{it.name || it.description}</div>
                    <div className="text-[10px] text-slate-500">{it.area || it.category} • {it.quantity} {it.uom || it.unit}</div>
                  </div>
                  <div className="font-mono font-bold text-slate-900">{formatINR(it.finalPricePaise || it.lineTotalPaise || 0)}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="flex justify-end pt-2 border-t border-slate-200">
          <button
            onClick={onClose}
            className="px-5 py-2 bg-slate-900 text-white font-bold text-xs rounded-lg hover:bg-slate-800 cursor-pointer"
          >
            Close Comparison
          </button>
        </div>
      </div>
    </Modal>
  );
}
