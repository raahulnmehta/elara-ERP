import React, { useState } from 'react';
import {
  Calculator,
  Layers,
  Sparkles,
  ArrowRight,
  Plus,
  Trash2,
  Check,
  Building,
  Ruler,
} from 'lucide-react';
import { QuotationItem } from '../../types/quotation';
import { Modal } from '../common/UIComponents';
import { formatINR } from '../../utils/formatters';

interface ModularCalculatorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplyItem?: (item: Partial<QuotationItem>) => void;
  onInsertItem?: (item: Partial<QuotationItem>) => void;
}

export function ModularCalculatorModal({
  isOpen,
  onClose,
  onApplyItem,
  onInsertItem,
}: ModularCalculatorModalProps) {
  const [moduleType, setModuleType] = useState<'kitchen' | 'wardrobe'>('kitchen');

  // Kitchen sub-types
  const [kitchenSubtype, setKitchenSubtype] = useState<string>('Base Cabinets');
  // Wardrobe sub-types
  const [wardrobeSubtype, setWardrobeSubtype] = useState<string>('Sliding Wardrobe');

  // Dimensions
  const [widthInches, setWidthInches] = useState(120); // 10 ft
  const [heightInches, setHeightInches] = useState(34); // 34 inches (Base)
  const [depthInches, setDepthInches] = useState(24);   // 24 inches
  const [unitsCount, setUnitsCount] = useState(1);
  const [unitOfMeasure, setUnitOfMeasure] = useState<'Sq. Ft.' | 'RFT' | 'Nos.'>('Sq. Ft.');
  const [formulaType, setFormulaType] = useState<'sqft' | 'rft' | 'unit'>('sqft');

  // Specification choices
  const [materialCore, setMaterialCore] = useState('Action TESA HDHMR (Moisture Resistant)');
  const [finish, setFinish] = useState('1.5mm High-Gloss Acrylic (Senosan)');
  const [hardwareBrand, setHardwareBrand] = useState('Blum Austria (Soft-Close)');
  const [ratePerUom, setRatePerUom] = useState(2250); // ₹2,250 per sqft

  // Dynamic calculations
  const calculatedSqft = Number(((widthInches * heightInches) / 144).toFixed(2));
  const calculatedRft = Number((widthInches / 12).toFixed(2));

  let finalQuantity = calculatedSqft;
  if (formulaType === 'rft') finalQuantity = calculatedRft;
  else if (formulaType === 'unit') finalQuantity = unitsCount;

  const totalCalculatedQuantity = Number((finalQuantity * unitsCount).toFixed(2));
  const calculatedGrossRupees = Math.round(totalCalculatedQuantity * ratePerUom);
  const calculatedGrossPaise = calculatedGrossRupees * 100;

  const handleApply = () => {
    const areaName = moduleType === 'kitchen' ? 'Modular Kitchen' : 'Master Bedroom';
    const categoryName = moduleType === 'kitchen' ? 'Modular Kitchen' : 'Wardrobes & Storage';
    const subtypeName = moduleType === 'kitchen' ? kitchenSubtype : wardrobeSubtype;

    const itemData: Partial<QuotationItem> = {
      area: areaName,
      category: categoryName,
      name: `${subtypeName} (${widthInches}"W x ${heightInches}"H x ${depthInches}"D)`,
      description: `${subtypeName} in ${materialCore} with ${finish} & ${hardwareBrand}`,
      materialSpec: `Core: ${materialCore} | Shutter: ${finish} | Hardware: ${hardwareBrand} | Dims: ${widthInches}" x ${heightInches}" x ${depthInches}"`,
      dimensionsText: `${widthInches}"W x ${heightInches}"H x ${depthInches}"D (${totalCalculatedQuantity} ${unitOfMeasure})`,
      dimensions: {
        widthInches,
        heightInches,
        depthInches,
        formula: formulaType,
        formulaExplanation:
          formulaType === 'sqft'
            ? `Area: (${widthInches}" x ${heightInches}") / 144 = ${calculatedSqft} Sq.Ft x ${unitsCount} unit(s)`
            : `Length: ${widthInches}" / 12 = ${calculatedRft} RFT`,
      },
      quantity: totalCalculatedQuantity,
      uom: unitOfMeasure,
      uspPaise: ratePerUom * 100,
      internalCostPaise: Math.round(ratePerUom * 0.6 * 100), // 40% margin baseline
      grossPaise: calculatedGrossPaise,
      discountType: 'percentage',
      discountValue: 0,
      discountPaise: 0,
      finalPricePaise: calculatedGrossPaise,
      gstRate: 18,
      gstPaise: Math.round((calculatedGrossPaise * 18) / 100),
      lineTotalPaise: calculatedGrossPaise + Math.round((calculatedGrossPaise * 18) / 100),
      isCustomItem: true,
      componentBreakdown: [
        { name: 'Cabinet Carcase', spec: materialCore, qty: totalCalculatedQuantity, uom: unitOfMeasure },
        { name: 'Facia / Shutter', spec: finish, qty: totalCalculatedQuantity, uom: unitOfMeasure },
        { name: 'Concealed Hinges / Runners', spec: hardwareBrand, qty: unitsCount * 4, uom: 'Nos.' },
      ],
    };

    if (onApplyItem) onApplyItem(itemData);
    if (onInsertItem) onInsertItem(itemData);
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Modular Cabinetry Measurement &amp; Formula Engine"
      subtitle="Architectural dimension calculator for Modular Kitchens, Wardrobes, and Tall Units."
      maxWidth="max-w-3xl"
    >
      <div className="space-y-4">
        {/* Module Type Switcher */}
        <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200">
          <button
            type="button"
            onClick={() => {
              setModuleType('kitchen');
              setHeightInches(34);
              setRatePerUom(2250);
            }}
            className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${
              moduleType === 'kitchen'
                ? 'bg-amber-500 text-slate-950 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Modular Kitchen Configuration
          </button>
          <button
            type="button"
            onClick={() => {
              setModuleType('wardrobe');
              setHeightInches(96); // 8 ft
              setRatePerUom(1950);
            }}
            className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${
              moduleType === 'wardrobe'
                ? 'bg-amber-500 text-slate-950 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Wardrobe Configuration
          </button>
        </div>

        {/* Sub-type Selection */}
        <div>
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
            Select Unit Classification
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            {moduleType === 'kitchen' ? (
              <>
                {['Base Cabinets', 'Wall Overhead', 'Ceiling Lofts', 'Tall Pantry Unit', 'Drawer Systems', 'Corner Magic Unit', 'Countertop Slab', 'Sink & Plumbing Unit'].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => {
                      setKitchenSubtype(st);
                      if (st.includes('Wall')) setHeightInches(28);
                      else if (st.includes('Loft')) setHeightInches(18);
                      else if (st.includes('Tall')) setHeightInches(84);
                      else setHeightInches(34);
                    }}
                    className={`p-2 rounded-lg border text-left transition-all ${
                      kitchenSubtype === st
                        ? 'border-amber-500 bg-amber-50 text-slate-950 font-bold'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </>
            ) : (
              <>
                {['Sliding Wardrobe', 'Hinged Wardrobe', 'Walk-in Wardrobe', 'Wardrobe Loft', 'Dresser Unit', 'Internal Drawers', 'Glass Profile Door', 'Linen Storage'].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => {
                      setWardrobeSubtype(st);
                      if (st.includes('Loft')) setHeightInches(24);
                      else setHeightInches(96);
                    }}
                    className={`p-2 rounded-lg border text-left transition-all ${
                      wardrobeSubtype === st
                        ? 'border-amber-500 bg-amber-50 text-slate-950 font-bold'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </>
            )}
          </div>
        </div>

        {/* Dimensions & Formula Sheet */}
        <div className="p-4 bg-slate-900 text-white rounded-xl border border-slate-800 space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-slate-800 text-xs">
            <span className="font-mono font-bold text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
              <Ruler className="w-3.5 h-3.5" />
              <span>Architectural Dimensions &amp; Measurement Sheet</span>
            </span>
            <span className="text-[10px] text-slate-400">Dimensions in Inches</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[10px] text-slate-400 uppercase mb-1">Width (Inches)</label>
              <input
                type="number"
                value={widthInches}
                onChange={(e) => setWidthInches(Number(e.target.value) || 0)}
                className="w-full px-2.5 py-1.5 bg-slate-800 border border-slate-700 rounded-lg text-white font-mono font-bold text-xs"
              />
              <span className="text-[10px] text-slate-500 block mt-0.5">{(widthInches / 12).toFixed(1)} Feet</span>
            </div>

            <div>
              <label className="block text-[10px] text-slate-400 uppercase mb-1">Height (Inches)</label>
              <input
                type="number"
                value={heightInches}
                onChange={(e) => setHeightInches(Number(e.target.value) || 0)}
                className="w-full px-2.5 py-1.5 bg-slate-800 border border-slate-700 rounded-lg text-white font-mono font-bold text-xs"
              />
              <span className="text-[10px] text-slate-500 block mt-0.5">{(heightInches / 12).toFixed(1)} Feet</span>
            </div>

            <div>
              <label className="block text-[10px] text-slate-400 uppercase mb-1">Depth (Inches)</label>
              <input
                type="number"
                value={depthInches}
                onChange={(e) => setDepthInches(Number(e.target.value) || 0)}
                className="w-full px-2.5 py-1.5 bg-slate-800 border border-slate-700 rounded-lg text-white font-mono font-bold text-xs"
              />
              <span className="text-[10px] text-slate-500 block mt-0.5">Carcase Depth</span>
            </div>

            <div>
              <label className="block text-[10px] text-slate-400 uppercase mb-1">Number of Units</label>
              <input
                type="number"
                min="1"
                value={unitsCount}
                onChange={(e) => setUnitsCount(Math.max(1, Number(e.target.value) || 1))}
                className="w-full px-2.5 py-1.5 bg-slate-800 border border-slate-700 rounded-lg text-white font-mono font-bold text-xs"
              />
              <span className="text-[10px] text-slate-500 block mt-0.5">Multiplier</span>
            </div>
          </div>

          {/* Formula Selector Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-slate-800 text-xs">
            <button
              type="button"
              onClick={() => {
                setFormulaType('sqft');
                setUnitOfMeasure('Sq. Ft.');
              }}
              className={`p-2 rounded-lg border text-left transition-all ${
                formulaType === 'sqft'
                  ? 'border-amber-400 bg-amber-500/20 text-amber-300 font-bold'
                  : 'border-slate-800 bg-slate-800/60 text-slate-400'
              }`}
            >
              <div className="font-mono text-[11px]">Area = (W * H) / 144</div>
              <div className="text-[10px] mt-0.5">{calculatedSqft} Sq. Ft. per unit</div>
            </button>

            <button
              type="button"
              onClick={() => {
                setFormulaType('rft');
                setUnitOfMeasure('RFT');
              }}
              className={`p-2 rounded-lg border text-left transition-all ${
                formulaType === 'rft'
                  ? 'border-amber-400 bg-amber-500/20 text-amber-300 font-bold'
                  : 'border-slate-800 bg-slate-800/60 text-slate-400'
              }`}
            >
              <div className="font-mono text-[11px]">Running Feet = W / 12</div>
              <div className="text-[10px] mt-0.5">{calculatedRft} RFT per unit</div>
            </button>

            <button
              type="button"
              onClick={() => {
                setFormulaType('unit');
                setUnitOfMeasure('Nos.');
              }}
              className={`p-2 rounded-lg border text-left transition-all ${
                formulaType === 'unit'
                  ? 'border-amber-400 bg-amber-500/20 text-amber-300 font-bold'
                  : 'border-slate-800 bg-slate-800/60 text-slate-400'
              }`}
            >
              <div className="font-mono text-[11px]">Per Unit Fixed Lumpsum</div>
              <div className="text-[10px] mt-0.5">{unitsCount} Unit(s) count</div>
            </button>
          </div>
        </div>

        {/* Material & Hardware Specifications */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">Core Substrate Material</label>
            <select
              value={materialCore}
              onChange={(e) => setMaterialCore(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800"
            >
              <option value="Action TESA HDHMR (Moisture Resistant)">Action TESA HDHMR (Moisture Resistant)</option>
              <option value="Marine Plywood BWR Grade 710">Marine Plywood BWR Grade 710</option>
              <option value="Greenpanel Club HD Plywood">Greenpanel Club HD Plywood</option>
              <option value="Century Sainik BWR Ply">Century Sainik BWR Ply</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">Facia &amp; Shutter Finish</label>
            <select
              value={finish}
              onChange={(e) => setFinish(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800"
            >
              <option value="1.5mm High-Gloss Acrylic (Senosan)">1.5mm High-Gloss Acrylic (Senosan)</option>
              <option value="Anti-Fingerprint Matte Laminate (Merino)">Anti-Fingerprint Matte Laminate (Merino)</option>
              <option value="PU Matte Lacquer Finish">PU Matte Lacquer Finish</option>
              <option value="Fluted Tinted Glass with Aluminium Profile">Fluted Tinted Glass with Aluminium Profile</option>
              <option value="Veneer with Melamine Polish">Veneer with Melamine Polish</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">Hardware &amp; Motion</label>
            <select
              value={hardwareBrand}
              onChange={(e) => setHardwareBrand(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800"
            >
              <option value="Blum Austria (Soft-Close)">Blum Austria (Soft-Close)</option>
              <option value="Hafele Germany (Soft-Close)">Hafele Germany (Soft-Close)</option>
              <option value="Hettich Sensys Hinges">Hettich Sensys Hinges</option>
              <option value="Grass Tiomos Motion">Grass Tiomos Motion</option>
            </select>
          </div>
        </div>

        {/* Rate & Live Calculated Total Banner */}
        <div className="p-4 bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200 rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div>
            <label className="block text-[11px] font-bold text-amber-900 mb-1">
              Unit Selling Rate (₹ per {unitOfMeasure})
            </label>
            <input
              type="number"
              value={ratePerUom}
              onChange={(e) => setRatePerUom(Number(e.target.value) || 0)}
              className="w-36 px-3 py-1.5 bg-white border border-amber-300 rounded-lg text-slate-900 font-mono font-bold text-sm"
            />
          </div>

          <div className="text-right">
            <span className="text-[10px] font-mono uppercase text-slate-500 block">
              Calculated Line Item Price ({totalCalculatedQuantity} {unitOfMeasure} × ₹{ratePerUom})
            </span>
            <div className="text-xl font-bold font-mono text-slate-950">
              {formatINR(calculatedGrossPaise)}
            </div>
            <span className="text-[10px] text-emerald-700 font-medium">
              +18% GST applicable on final quotation
            </span>
          </div>
        </div>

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
            onClick={handleApply}
            className="px-6 py-2 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-slate-950 font-bold text-xs rounded-lg transition-all shadow-xs flex items-center gap-1.5"
          >
            <Check className="w-4 h-4 text-slate-950" />
            <span>Apply to Quotation Workspace</span>
          </button>
        </div>
      </div>
    </Modal>
  );
}
