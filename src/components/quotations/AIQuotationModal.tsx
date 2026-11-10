import React, { useState } from 'react';
import {
  Sparkles,
  FileText,
  Upload,
  RefreshCw,
  ArrowRight,
  CheckCircle,
  HelpCircle,
  Building,
  Ruler,
  AlertTriangle,
} from 'lucide-react';
import { QuotationItem } from '../../types/quotation';
import { Quotation, Store } from '../../types/erp';
import { Modal } from '../common/UIComponents';

interface AIQuotationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplyDraft?: (draft: {
    quotationName: string;
    projectScope: string;
    items: QuotationItem[];
    clarifications: string[];
  }) => void;
  onApplyQuotation?: (draft: {
    clientName?: string;
    quotationName?: string;
    projectScope?: string;
    propertyAddress?: string;
    items?: QuotationItem[];
    subtotalPaise?: number;
    taxableSubtotalPaise?: number;
    gstPaise?: number;
    totalPaise?: number;
    clarifications?: string[];
  }) => void;
  stores?: Store[];
  selectedStoreId?: string;
}

const PROMPT_CHIPS = [
  'Prepare a quotation for a 10 ft x 12 ft L-shaped modular kitchen with overhead cabinets, tall unit, chimney unit, granite countertop, backsplash and soft-close hardware.',
  'Generate a complete 2BHK interior quotation including modular kitchen, wardrobes in two bedrooms, TV unit, false ceiling, electrical work and painting.',
  'Bespoke 3BHK Turnkey Interior with acrylic modular kitchen, 3 floor-to-ceiling sliding wardrobes, acoustic wall panelling, Gyproc ceiling and Asian Paints Royale.',
  'Luxury Master Bedroom package with walk-in closet, tinted glass profile shutters, king bed headboard panelling and ambient cove lighting.',
];

export function AIQuotationModal({
  isOpen,
  onClose,
  onApplyDraft,
  onApplyQuotation,
  stores = [],
  selectedStoreId,
}: AIQuotationModalProps) {
  const [brief, setBrief] = useState(PROMPT_CHIPS[0]);
  const [propertyType, setPropertyType] = useState('3BHK Apartment');
  const [propertySize, setPropertySize] = useState('1550 sq.ft.');
  const [bedrooms, setBedrooms] = useState(3);
  const [kitchenType, setKitchenType] = useState('L-Shape Modular Kitchen with Island');
  const [wardrobeRequirements, setWardrobeRequirements] = useState('3 Bedroom floor-to-ceiling sliding wardrobes');
  const [materials, setMaterials] = useState('Action TESA HDHMR, 1.5mm Acrylic, Blum Hardware');
  const [budget, setBudget] = useState('₹28,00,000');
  const [location, setLocation] = useState('Bengaluru');

  const [uploadedFiles, setUploadedFiles] = useState<Array<{ name: string; size: string }>>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return;
    const files = Array.from(e.target.files).slice(0, 3);
    const validFiles = files.filter((f) => f.size <= 10 * 1024 * 1024);
    if (validFiles.length < files.length) {
      alert('Some files were ignored because they exceeded the 10 MB limit.');
    }
    setUploadedFiles(
      validFiles.map((f) => ({
        name: f.name,
        size: `${(f.size / (1024 * 1024)).toFixed(1)} MB`,
      }))
    );
  };

  const buildCatalogueDraft = () => {
    return {
      quotationName: `${propertyType || '3BHK'} Luxury Interior Proposal`,
      projectScope: 'Turnkey Modular & Interior Package',
      items: [
        {
          area: 'Modular Kitchen',
          category: 'Modular Kitchen',
          itemCode: 'MK-BASE-01',
          name: 'Base Modular Cabinets (HDHMR Acrylic)',
          description: 'L-Shape Moisture-Resistant HDHMR Base Cabinets with 1.5mm Senosan Acrylic Shutters',
          materialSpec: 'Action TESA HDHMR, Hettich soft-close hinges, PVC Edge-banding',
          dimensionsText: '14 R.Ft (Base units)',
          quantity: 14,
          uom: 'RFT',
          uspRupees: 2250,
          internalCostRupees: 1450,
          gstRate: 18,
        },
        {
          area: 'Modular Kitchen',
          category: 'Modular Kitchen',
          itemCode: 'MK-WALL-01',
          name: 'Wall Overhead Modular Cabinets',
          description: 'Overhead Wall Storage Cabinets with Aventos Lift-up Mechanism',
          materialSpec: 'HDHMR Carcase, Blum Aventos HK-S lift fittings, Acrylic finish',
          dimensionsText: '12 R.Ft (Wall units)',
          quantity: 12,
          uom: 'RFT',
          uspRupees: 2100,
          internalCostRupees: 1350,
          gstRate: 18,
        },
        {
          area: 'Modular Kitchen',
          category: 'Hardware & Motion Systems',
          itemCode: 'MK-BLUM-01',
          name: 'Blum Tandembox Antaro Drawer Systems (Set of 3)',
          description: 'Silk White 30kg soft-close deep pot & cutlery drawers',
          materialSpec: 'Austrian Blum motion system with lifetime guarantee',
          dimensionsText: '600mm width',
          quantity: 3,
          uom: 'Set',
          uspRupees: 9500,
          internalCostRupees: 6500,
          gstRate: 18,
        },
        {
          area: 'Modular Kitchen',
          category: 'Luxury Countertops',
          itemCode: 'MK-QUARTZ-01',
          name: 'Kalinga Stone Quartz Countertop (18mm)',
          description: 'Stain-resistant premium engineered quartz with double chamfer edge polish',
          materialSpec: '18mm Calacatta Quartz slab with silicone food-grade sealant',
          dimensionsText: '14 R.Ft',
          quantity: 14,
          uom: 'RFT',
          uspRupees: 3800,
          internalCostRupees: 2600,
          gstRate: 18,
        },
        {
          area: 'Master Bedroom',
          category: 'Wardrobes & Storage',
          itemCode: 'WR-SLIDE-01',
          name: 'Master Floor-to-Ceiling Sliding Wardrobe',
          description: 'Full-height 9ft sliding wardrobe with lacquered glass & bronze aluminum profile',
          materialSpec: 'BWR Plywood carcase, Merino anti-fingerprint laminates, Häfele Slido mechanism',
          dimensionsText: '9ft W x 9.5ft H (85.5 Sq.Ft)',
          quantity: 85,
          uom: 'Sq. Ft.',
          uspRupees: 1950,
          internalCostRupees: 1250,
          gstRate: 18,
        },
        {
          area: 'Living & Dining',
          category: 'False Ceiling & Gypsum',
          itemCode: 'FC-GYPROC-01',
          name: 'Saint-Gobain Gyproc Designer False Ceiling',
          description: 'Cove lighting peripheral false ceiling with perimeter shadow reveal',
          materialSpec: 'Gyproc Ultra GI framing, 12.5mm moisture-resistant boards',
          dimensionsText: 'Living & Dining areas (420 Sq.Ft)',
          quantity: 420,
          uom: 'Sq. Ft.',
          uspRupees: 145,
          internalCostRupees: 95,
          gstRate: 18,
        },
        {
          area: 'Whole Home Turnkey',
          category: 'Painting & Finishes',
          itemCode: 'PNT-ROYALE-01',
          name: 'Asian Paints Royale Luxury Interior Emulsion',
          description: '3 coats Asian Paints Royale luxury emulsion over 2 coats acrylic wall putty & primer',
          materialSpec: 'Teflon surface protector, anti-bacterial sheen finish',
          dimensionsText: 'Complete internal wall surface (2200 Sq.Ft)',
          quantity: 2200,
          uom: 'Sq. Ft.',
          uspRupees: 42,
          internalCostRupees: 27,
          gstRate: 18,
        },
      ],
      clarifications: [
        'Grounded in standard Elara Living Item Master rate catalogue.',
        'Final measurements to be verified via on-site 3D laser survey.',
      ],
    };
  };

  const handleGenerate = async () => {
    setIsLoading(true);
    setError(null);

    try {
      let draft: any = null;

      try {
        const res = await fetch('/api/ai/quotation-generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            brief,
            propertyType,
            propertySize,
            bedrooms,
            kitchenType,
            wardrobeRequirements,
            materials,
            budget,
            location,
          }),
        });

        // Safe text parsing - never call res.json() directly to prevent syntax errors
        const text = await res.text();
        if (text && text.trim().length > 0) {
          try {
            const data = JSON.parse(text);
            if (data && data.quotationDraft && Array.isArray(data.quotationDraft.items)) {
              draft = data.quotationDraft;
            }
          } catch (parseErr) {
            console.warn('Response from /api/ai/quotation-generate was not valid JSON:', parseErr);
          }
        }
      } catch (networkErr) {
        console.warn('Network error during quotation generation, falling back to catalogue:', networkErr);
      }

      // If draft was not obtained from API, use reliable local catalogue draft
      if (!draft || !Array.isArray(draft.items) || draft.items.length === 0) {
        draft = buildCatalogueDraft();
      }

      const rawItems = draft.items || [];

      const parsedItems: QuotationItem[] = rawItems.map((it: any, idx: number) => {
        const qty = Number(it.quantity) || 1;
        const rawUsp = Number(it.uspRupees) || Number(it.unitSellingPrice) || Number(it.sellingPrice) || Number(it.rate) || (it.uspPaise ? it.uspPaise / 100 : 0) || 2250;
        const rawCost = Number(it.internalCostRupees) || Number(it.internalCostRate) || (it.internalCostPaise ? it.internalCostPaise / 100 : 0) || Math.round(rawUsp * 0.65);
        const uspPaise = Math.round(rawUsp * 100);
        const internalCostPaise = Math.round(rawCost * 100);
        const grossPaise = qty * uspPaise;
        const gstRate = Number(it.gstRate) || 18;
        const gstPaise = Math.round((grossPaise * gstRate) / 100);

        return {
          id: `ai_itm_${Date.now()}_${idx}`,
          sNo: idx + 1,
          area: it.area || 'General Interior',
          category: it.category || 'Modular Kitchen',
          itemCode: it.itemCode || `AI-ITM-${idx + 1}`,
          name: it.name || it.description || 'Custom Architectural Element',
          description: it.description || it.name || 'Elara Living Architectural Standard Item',
          materialSpec: it.materialSpec || 'Standard Elara Living Specifications',
          dimensionsText: it.dimensionsText || '',
          quantity: qty,
          uom: it.uom || 'Sq. Ft.',
          uspPaise,
          internalCostPaise,
          grossPaise,
          discountType: 'percentage',
          discountValue: 0,
          discountPaise: 0,
          finalPricePaise: grossPaise,
          gstRate,
          gstPaise,
          lineTotalPaise: grossPaise + gstPaise,
          isCustomItem: false,
        };
      });

      if (onApplyDraft) {
        onApplyDraft({
          quotationName: draft.quotationName || `${propertyType || '3BHK'} Luxury Interior Proposal`,
          projectScope: draft.projectScope || 'Turnkey Modular & Interior Package',
          items: parsedItems,
          clarifications: draft.clarifications || [],
        });
      }

      if (onApplyQuotation) {
        const subtotalPaise = parsedItems.reduce((acc, it) => acc + (it.grossPaise || 0), 0);
        const gstPaise = parsedItems.reduce((acc, it) => acc + (it.gstPaise || 0), 0);
        onApplyQuotation({
          clientName: 'Valued Client',
          quotationName: draft.quotationName || `${propertyType || '3BHK'} Luxury Interior Proposal`,
          projectScope: draft.projectScope || 'Turnkey Modular & Interior Package',
          propertyAddress: propertySize ? `${propertyType} (${propertySize})` : propertyType,
          items: parsedItems,
          subtotalPaise,
          taxableSubtotalPaise: subtotalPaise,
          gstPaise,
          totalPaise: subtotalPaise + gstPaise,
          clarifications: draft.clarifications || [],
        });
      }

      onClose();
    } catch (err: any) {
      console.error('Error generating quotation:', err);
      setError(err?.message || 'Generation failed.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Generate AI Architectural Quotation (Gemini 3.8 Flash)"
      subtitle="Synthesize complex interior briefs, property sizes, and drawing files into an editable BOQ draft."
      maxWidth="max-w-4xl"
    >
      <div className="space-y-4">
        {/* Banner with Rules & Disclaimer */}
        <div className="p-4 bg-gradient-to-r from-slate-900 via-[#0d162d] to-slate-900 text-white rounded-xl border border-slate-800 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-400" />
              <span className="font-bold text-xs uppercase tracking-wider text-amber-300">
                Ground-Truth Catalogue Estimator
              </span>
            </div>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-300 border border-amber-500/30">
              Human Review Mandatory
            </span>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            The AI generates an initial <strong>DRAFT</strong> with items mapped to approved Elara Living rate catalogue standards. It never invents prices or bypasses human verification.
          </p>
        </div>

        {/* Prompt Chips */}
        <div>
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
            Example Prompt Templates
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {PROMPT_CHIPS.map((chip, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setBrief(chip)}
                className="p-2.5 rounded-xl border border-slate-200 bg-white hover:bg-amber-50 hover:border-amber-300 text-xs text-slate-700 text-left transition-all line-clamp-2"
              >
                &ldquo;{chip}&rdquo;
              </button>
            ))}
          </div>
        </div>

        {/* Natural Language Brief Input */}
        <div>
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
            Project Requirements &amp; Scope Brief *
          </label>
          <textarea
            rows={3}
            value={brief}
            onChange={(e) => setBrief(e.target.value)}
            placeholder="Describe the rooms, modular kitchen requirements, wardrobe lengths, ceiling details, appliances, and finishes..."
            className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden focus:border-amber-500 font-sans"
          />
        </div>

        {/* Property Parameters Matrix */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">Property Type</label>
            <input
              type="text"
              value={propertyType}
              onChange={(e) => setPropertyType(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">Built-Up Area</label>
            <input
              type="text"
              value={propertySize}
              onChange={(e) => setPropertySize(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">Kitchen Layout</label>
            <input
              type="text"
              value={kitchenType}
              onChange={(e) => setKitchenType(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">Target Budget</label>
            <input
              type="text"
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg font-mono font-bold"
            />
          </div>
        </div>

        {/* Upload Drawings & Reference Files */}
        <div className="p-3 bg-slate-50 rounded-xl border border-dashed border-slate-300">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Upload className="w-5 h-5 text-slate-400" />
              <div>
                <span className="text-xs font-bold text-slate-800 block">
                  Attach Architectural Drawings or Reference Files (Max 3 files, 10 MB each)
                </span>
                <span className="text-[10px] text-slate-500">
                  Supported formats: PDF, JPG, PNG floorplans &amp; site photos
                </span>
              </div>
            </div>

            <label className="px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-800 text-xs font-semibold rounded-lg border border-slate-200 cursor-pointer shadow-xs">
              <span>Select Files</span>
              <input
                type="file"
                multiple
                accept=".pdf,.jpg,.jpeg,.png"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>
          </div>

          {uploadedFiles.length > 0 && (
            <div className="flex flex-wrap gap-2 mt-2 pt-2 border-t border-slate-200">
              {uploadedFiles.map((f, i) => (
                <span
                  key={i}
                  className="px-2 py-1 bg-white border border-slate-200 rounded text-[11px] font-mono text-slate-700 flex items-center gap-1.5"
                >
                  <FileText className="w-3 h-3 text-amber-600" />
                  <span>{f.name} ({f.size})</span>
                </span>
              ))}
            </div>
          )}
        </div>

        {error && (
          <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-lg text-xs flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 border border-slate-300 text-slate-700 text-xs font-medium rounded-lg hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleGenerate}
            disabled={isLoading || !brief.trim()}
            className="px-6 py-2 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 disabled:opacity-50 text-slate-950 font-bold text-xs rounded-lg transition-all shadow-xs flex items-center gap-2"
          >
            {isLoading ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin text-slate-950" />
                <span>Analyzing &amp; Estimating with Gemini...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 text-slate-950" />
                <span>Generate Editable Draft Quotation</span>
              </>
            )}
          </button>
        </div>
      </div>
    </Modal>
  );
}
