import React, { useState, useEffect } from 'react';
import {
  Package,
  Plus,
  Search,
  Filter,
  Upload,
  Download,
  Trash2,
  Edit,
  Check,
  RefreshCw,
  Sparkles,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react';
import { ItemMaster, UOMType, STANDARD_UOMS, STANDARD_CATEGORIES } from '../../types/quotation';
import { Modal } from '../common/UIComponents';
import {
  fetchItemMaster,
  saveItemMasterItem,
  deleteItemMasterItem,
  seedDefaultItemMaster,
} from '../../services/itemMasterService';
import { formatINR } from '../../utils/formatters';

interface ItemMasterModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectItem?: (item: ItemMaster) => void;
  canManage?: boolean;
}

export function ItemMasterModal({
  isOpen,
  onClose,
  onSelectItem,
  canManage = true,
}: ItemMasterModalProps) {
  const [items, setItems] = useState<ItemMaster[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');

  // Form states for creating / editing
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [itemCode, setItemCode] = useState('');
  const [itemName, setItemName] = useState('');
  const [category, setCategory] = useState<string>(STANDARD_CATEGORIES[0]);
  const [subcategory, setSubcategory] = useState('');
  const [description, setDescription] = useState('');
  const [materialSpec, setMaterialSpec] = useState('');
  const [uom, setUom] = useState<UOMType>('Sq. Ft.');
  const [sellingRate, setSellingRate] = useState('');
  const [costRate, setCostRate] = useState('');
  const [gstRate, setGstRate] = useState(18);
  const [formula, setFormula] = useState<'area_sqft' | 'running_feet' | 'unit_count' | 'lumpsum'>('area_sqft');

  useEffect(() => {
    if (isOpen) {
      loadItems();
    }
  }, [isOpen]);

  const loadItems = async () => {
    setIsLoading(true);
    const data = await fetchItemMaster();
    setItems(data);
    setIsLoading(false);
  };

  const handleOpenForm = (item?: ItemMaster) => {
    if (item) {
      setEditingId(item.id);
      setItemCode(item.itemCode);
      setItemName(item.itemName);
      setCategory(item.category);
      setSubcategory(item.subcategory || '');
      setDescription(item.description || '');
      setMaterialSpec(item.materialSpec || '');
      setUom((item.defaultUom as UOMType) || 'Sq. Ft.');
      setSellingRate(String(item.defaultSellingRatePaise / 100));
      setCostRate(String((item.internalCostRatePaise || 0) / 100));
      setGstRate(item.gstRate || 18);
      setFormula(item.calculationFormula || 'area_sqft');
    } else {
      setEditingId(null);
      setItemCode(`EL-ITM-${Math.floor(1000 + Math.random() * 9000)}`);
      setItemName('');
      setCategory(STANDARD_CATEGORIES[0]);
      setSubcategory('');
      setDescription('');
      setMaterialSpec('');
      setUom('Sq. Ft.');
      setSellingRate('');
      setCostRate('');
      setGstRate(18);
      setFormula('area_sqft');
    }
    setIsFormOpen(true);
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemName.trim() || !sellingRate) return;

    const newItem: ItemMaster = {
      id: editingId || `itm_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      itemCode: itemCode || `EL-ITM-${Date.now().toString().slice(-4)}`,
      itemName,
      category,
      subcategory,
      description,
      materialSpec,
      defaultUom: uom,
      defaultSellingRatePaise: Math.round((Number(sellingRate) || 0) * 100),
      internalCostRatePaise: Math.round((Number(costRate) || 0) * 100),
      gstRate: Number(gstRate) || 18,
      calculationFormula: formula,
      active: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    await saveItemMasterItem(newItem);
    await loadItems();
    setIsFormOpen(false);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to remove this catalogue item?')) return;
    await deleteItemMasterItem(id);
    await loadItems();
  };

  const handleSeedDefaults = async () => {
    if (!confirm('Re-seed standard Elara Living luxury items catalogue?')) return;
    setIsLoading(true);
    await seedDefaultItemMaster();
    await loadItems();
  };

  const filtered = items.filter((it) => {
    if (categoryFilter !== 'all' && it.category !== categoryFilter) return false;
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      return (
        it.itemName.toLowerCase().includes(term) ||
        it.itemCode.toLowerCase().includes(term) ||
        it.description.toLowerCase().includes(term)
      );
    }
    return true;
  });

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Item Master &amp; Standard Rate Catalogue"
      subtitle="Standardized Elara Living product specs, architectural rates, and calculation formulas."
      maxWidth="max-w-5xl"
    >
      <div className="space-y-4">
        {/* Top Controls */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200">
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <div className="relative min-w-[220px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search catalogue items or codes..."
                className="w-full pl-9 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-hidden focus:border-amber-500"
              />
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filter by item category"
              className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-hidden"
            >
              <option value="all">All Categories ({items.length})</option>
              {STANDARD_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <button
              onClick={handleSeedDefaults}
              className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-900 bg-white border border-slate-200 rounded-lg flex items-center gap-1.5 hover:bg-slate-100 transition-colors"
              title="Reset default catalogue"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Seed Defaults</span>
            </button>

            {canManage && (
              <button
                onClick={() => handleOpenForm()}
                className="px-3.5 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-lg flex items-center gap-1.5 shadow-xs transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>Add Item</span>
              </button>
            )}
          </div>
        </div>

        {/* Create / Edit Form Drawer */}
        {isFormOpen && (
          <form onSubmit={handleSaveItem} className="p-4 bg-amber-50/50 rounded-xl border border-amber-200 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-amber-200">
              <span className="text-xs font-bold text-amber-950 uppercase tracking-wider">
                {editingId ? 'Edit Catalogue Item' : 'New Catalogue Item'}
              </span>
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                className="text-slate-400 hover:text-slate-600 text-xs"
              >
                Cancel
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Item Code</label>
                <input
                  type="text"
                  required
                  value={itemCode}
                  onChange={(e) => setItemCode(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg font-mono"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Item Name *</label>
                <input
                  type="text"
                  required
                  value={itemName}
                  onChange={(e) => setItemName(e.target.value)}
                  placeholder="e.g. Base Cabinet in 18mm HDHMR"
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Category *</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                >
                  {STANDARD_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Default UOM</label>
                <select
                  value={uom}
                  onChange={(e) => setUom(e.target.value as UOMType)}
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                >
                  {STANDARD_UOMS.map((u) => (
                    <option key={u} value={u}>{u}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Selling Rate (₹) *</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={sellingRate}
                  onChange={(e) => setSellingRate(e.target.value)}
                  placeholder="e.g. 2250"
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg font-mono font-bold"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Internal Cost (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  value={costRate}
                  onChange={(e) => setCostRate(e.target.value)}
                  placeholder="e.g. 1350"
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg font-mono text-slate-600"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Calculation Formula</label>
                <select
                  value={formula}
                  onChange={(e) => setFormula(e.target.value as any)}
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                >
                  <option value="area_sqft">Area (Sq. Ft) = (W*H)/144</option>
                  <option value="running_feet">Running Feet = W / 12</option>
                  <option value="unit_count">Unit Count = Quantity</option>
                  <option value="lumpsum">Lumpsum Job</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Description &amp; Specifications</label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Enter detailed technical architectural description..."
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                className="px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-200 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 bg-slate-900 text-white font-bold text-xs rounded-lg hover:bg-slate-800"
              >
                Save Catalogue Item
              </button>
            </div>
          </form>
        )}

        {/* Item Table */}
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden max-h-[480px] overflow-y-auto">
          {isLoading ? (
            <div className="p-8 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
              <RefreshCw className="w-4 h-4 animate-spin text-amber-500" />
              <span>Loading catalogue items...</span>
            </div>
          ) : (
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-[10px] uppercase font-bold text-slate-500 sticky top-0 z-10">
                <tr>
                  <th className="py-2.5 px-3">Item Code</th>
                  <th className="py-2.5 px-3">Name &amp; Specification</th>
                  <th className="py-2.5 px-3">Category</th>
                  <th className="py-2.5 px-3">UOM</th>
                  <th className="py-2.5 px-3 font-mono text-right">Selling Rate (₹)</th>
                  {canManage && <th className="py-2.5 px-3 font-mono text-right text-slate-400">Cost (₹)</th>}
                  <th className="py-2.5 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((it) => (
                  <tr key={it.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-2.5 px-3 font-mono font-bold text-amber-700">{it.itemCode}</td>
                    <td className="py-2.5 px-3 max-w-[280px]">
                      <div className="font-bold text-slate-900">{it.itemName}</div>
                      <div className="text-[10px] text-slate-500 truncate">{it.description}</div>
                    </td>
                    <td className="py-2.5 px-3 text-slate-600">{it.category}</td>
                    <td className="py-2.5 px-3 font-medium text-slate-700">{it.defaultUom}</td>
                    <td className="py-2.5 px-3 font-mono font-bold text-slate-900 text-right">
                      {formatINR(it.defaultSellingRatePaise)}
                    </td>
                    {canManage && (
                      <td className="py-2.5 px-3 font-mono text-slate-500 text-right">
                        {formatINR(it.internalCostRatePaise || 0)}
                      </td>
                    )}
                    <td className="py-2.5 px-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {onSelectItem ? (
                          <button
                            onClick={() => {
                              onSelectItem(it);
                              onClose();
                            }}
                            className="px-2.5 py-1 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[11px] rounded flex items-center gap-1 shadow-xs cursor-pointer"
                          >
                            <span>Add</span>
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        ) : (
                          <>
                            {canManage && (
                              <>
                                <button
                                  onClick={() => handleOpenForm(it)}
                                  className="p-1 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded"
                                  title="Edit Item"
                                >
                                  <Edit className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => handleDelete(it.id)}
                                  className="p-1 text-rose-500 hover:bg-rose-50 rounded"
                                  title="Delete Item"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </Modal>
  );
}
