import React, { useMemo, useState } from 'react';
import {
  Box,
  Layers,
  Plus,
  Search,
  Sparkles,
  Flame,
  Droplets,
  Refrigerator,
  SquareStack,
  Eye,
  EyeOff,
  Lock,
} from 'lucide-react';
import { formatINR } from '../../../utils/formatters';
import { KITCHEN_CATALOGUE_ITEMS } from '../cabinets/cataloguePresets';
import { useStudioStore } from '../store/useStudioStore';
import { CatalogueItem } from '../types/catalogue';
import { ObjectCategory } from '../types/scene';

const CATEGORY_OPTIONS: { id: 'all' | ObjectCategory; label: string }[] = [
  { id: 'all', label: 'All Modules' },
  { id: 'base_cabinet', label: 'Base Units' },
  { id: 'wall_cabinet', label: 'Wall Units' },
  { id: 'tall_unit', label: 'Tall Units' },
  { id: 'sink_unit', label: 'Sink Units' },
  { id: 'hob_unit', label: 'Hob Units' },
  { id: 'countertop', label: 'Countertops' },
  { id: 'appliance', label: 'Appliances' },
];

function CategoryIcon({ category }: { category: ObjectCategory }) {
  switch (category) {
    case 'hob_unit':
      return <Flame className="w-4 h-4 text-amber-600" />;
    case 'sink_unit':
      return <Droplets className="w-4 h-4 text-sky-600" />;
    case 'appliance':
      return <Refrigerator className="w-4 h-4 text-slate-700" />;
    case 'countertop':
      return <SquareStack className="w-4 h-4 text-emerald-700" />;
    case 'wall_cabinet':
      return <Layers className="w-4 h-4 text-indigo-600" />;
    default:
      return <Box className="w-4 h-4 text-amber-700" />;
  }
}

export function AssetLibraryPanel() {
  const [activePanelTab, setActivePanelTab] = useState<'catalogue' | 'outliner'>('catalogue');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'all' | ObjectCategory>('all');

  const sceneObjects = useStudioStore((s) => s.scene.objects);
  const selectedObjectId = useStudioStore((s) => s.selectedObjectId);
  const addCatalogueObject = useStudioStore((s) => s.addCatalogueObject);
  const selectObject = useStudioStore((s) => s.selectObject);
  const updateObjectMetadata = useStudioStore((s) => s.updateObjectMetadata);
  const loadSampleKitchen = useStudioStore((s) => s.loadSampleKitchen);
  const loadPhase10Kitchen = useStudioStore((s) => s.loadPhase10Kitchen);

  const filteredItems = useMemo(() => {
    return KITCHEN_CATALOGUE_ITEMS.filter((item) => {
      if (selectedCategory !== 'all' && item.category !== selectedCategory) return false;
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        return (
          item.name.toLowerCase().includes(q) ||
          item.erpCode.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [searchTerm, selectedCategory]);

  const handleAddItem = (item: CatalogueItem) => {
    addCatalogueObject(item);
  };

  return (
    <aside className="w-72 bg-white border-r border-slate-200 flex flex-col h-full shrink-0 select-none">
      {/* Mode Switcher */}
      <div className="p-2.5 border-b border-slate-200 bg-slate-50 flex gap-1">
        <button
          onClick={() => setActivePanelTab('catalogue')}
          className={`flex-1 py-1.5 px-2.5 rounded-md text-xs font-semibold transition-colors ${
            activePanelTab === 'catalogue'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-200/70'
          }`}
        >
          Kitchen Library
        </button>
        <button
          onClick={() => setActivePanelTab('outliner')}
          className={`flex-1 py-1.5 px-2.5 rounded-md text-xs font-semibold transition-colors ${
            activePanelTab === 'outliner'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-200/70'
          }`}
        >
          Scene Units ({sceneObjects.length})
        </button>
      </div>

      {activePanelTab === 'catalogue' ? (
        <>
          {/* Search & Category */}
          <div className="p-3 border-b border-slate-200 space-y-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search cabinets, hob, sink..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md focus:outline-hidden focus:border-amber-500"
              />
            </div>

            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value as 'all' | ObjectCategory)}
              aria-label="Filter cabinet category"
              className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md font-medium text-slate-700 focus:outline-hidden focus:border-amber-500"
            >
              {CATEGORY_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* Parametric Catalogue Cards */}
          <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
            {filteredItems.map((item) => (
              <div
                key={item.id}
                className="group rounded-lg border border-slate-200 bg-white hover:border-amber-500/80 hover:shadow-sm transition-all p-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2 min-w-0">
                    <div className="w-8 h-8 rounded-md bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0 mt-0.5">
                      <CategoryIcon category={item.category} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 leading-snug">{item.name}</div>
                      <div className="text-[10px] font-mono text-slate-500 mt-0.5">
                        {item.erpCode} · {item.subLabel}
                      </div>
                    </div>
                  </div>
                </div>
                <p className="text-[11px] text-slate-500 mt-1.5 line-clamp-2 leading-relaxed">{item.description}</p>
                <div className="mt-2.5 flex items-center justify-between pt-2 border-t border-slate-100">
                  <span className="text-[11px] font-semibold text-slate-700">
                    Est. {formatINR(item.baseRatePaise)}
                  </span>
                  <button
                    onClick={() => handleAddItem(item)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-900 hover:bg-amber-500 hover:text-slate-950 text-white text-[11px] font-semibold transition-colors"
                  >
                    <Plus className="w-3 h-3" />
                    Add to 3D
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Sample Kitchen Quick Actions */}
          <div className="p-3 border-t border-slate-200 bg-slate-50 space-y-1.5">
            <button
              onClick={loadPhase10Kitchen}
              className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-md bg-slate-900 hover:bg-slate-800 text-amber-300 text-xs font-semibold transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              Beige Gloss + Gola 12×6 ft Spec
            </button>
            <button
              onClick={loadSampleKitchen}
              className="w-full flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-md bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-900 text-[11px] font-semibold transition-colors"
            >
              Reset to Cashmere Sample Kitchen
            </button>
          </div>
        </>
      ) : (
        <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
          {sceneObjects.length === 0 ? (
            <div className="text-center py-10 px-4 text-xs text-slate-500">
              No units placed yet. Switch to Kitchen Library to add parametric cabinets.
            </div>
          ) : (
            sceneObjects.map((obj) => {
              const isSelected = obj.id === selectedObjectId;
              return (
                <div
                  key={obj.id}
                  onClick={() => selectObject(obj.id)}
                  className={`flex items-center justify-between p-2 rounded-md border cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-amber-50 border-amber-500 text-slate-900'
                      : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <CategoryIcon category={obj.category} />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{obj.name}</div>
                      <div className="text-[10px] font-mono text-slate-500">
                        {Math.round(obj.dimensionsMm.width)}×{Math.round(obj.dimensionsMm.height)}×
                        {Math.round(obj.dimensionsMm.depth)} mm
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {obj.locked && <Lock className="w-3 h-3 text-slate-400" />}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        updateObjectMetadata(obj.id, { visible: obj.visible === false });
                      }}
                      title={obj.visible === false ? 'Show Unit' : 'Hide Unit'}
                      className="p-1 text-slate-400 hover:text-slate-700 rounded"
                    >
                      {obj.visible === false ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </aside>
  );
}
