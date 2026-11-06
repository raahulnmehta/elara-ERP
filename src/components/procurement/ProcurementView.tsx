import React, { useState } from 'react';
import {
  Truck,
  Plus,
  Search,
  Building,
  Phone,
  Mail,
  FileText,
  CheckCircle,
  Clock,
  Package,
  Layers,
  ArrowRight,
  Eye,
  Trash2,
  AlertCircle,
  Star,
  Check,
} from 'lucide-react';
import { Vendor, PurchaseOrder, PurchaseOrderItem, Store, Project } from '../../types/erp';
import { formatINR, formatDate, rupeesToPaise } from '../../utils/formatters';
import { StatusBadge, Modal } from '../common/UIComponents';
import { saveVendor, savePurchaseOrder, receivePurchaseOrderItems } from '../../services/erpDataService';
import { auth } from '../../firebase/config';

interface ProcurementViewProps {
  vendors: Vendor[];
  purchaseOrders: PurchaseOrder[];
  stores: Store[];
  projects: Project[];
  selectedStoreId: string;
}

interface DraftPoItem {
  id: string;
  materialName: string;
  category: string;
  unit: string;
  quantity: number;
  unitCostRupees: string;
  taxRate: number;
}

export function ProcurementView({
  vendors,
  purchaseOrders,
  stores,
  projects,
  selectedStoreId,
}: ProcurementViewProps) {
  const [activeTab, setActiveTab] = useState<'pos' | 'vendors'>('pos');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // Modals
  const [isPoModalOpen, setIsPoModalOpen] = useState(false);
  const [isVendorModalOpen, setIsVendorModalOpen] = useState(false);
  const [selectedPoDetails, setSelectedPoDetails] = useState<PurchaseOrder | null>(null);
  const [receivingPo, setReceivingPo] = useState<PurchaseOrder | null>(null);
  const [receiptInputs, setReceiptInputs] = useState<Record<string, number>>({});
  const [deliveryNotes, setDeliveryNotes] = useState('');
  const [isReceiving, setIsReceiving] = useState(false);

  // New PO state
  const [poVendorId, setPoVendorId] = useState(vendors[0]?.id || '');
  const [poProjectId, setPoProjectId] = useState(projects[0]?.id || '');
  const [expectedDate, setExpectedDate] = useState(new Date(Date.now() + 10 * 86400000).toISOString().split('T')[0]);
  const [poStoreId, setPoStoreId] = useState(selectedStoreId !== 'all' ? selectedStoreId : stores[0]?.id || '');

  // Itemized line items for draft PO
  const [poItems, setPoItems] = useState<DraftPoItem[]>([
    {
      id: 'item_1',
      materialName: 'Action TESA HDHMR 18mm MR Grade Board',
      category: 'plywood_boards',
      unit: 'Sheets',
      quantity: 25,
      unitCostRupees: '2850',
      taxRate: 18,
    },
    {
      id: 'item_2',
      materialName: 'Häfele Matrix Box Slim Soft-close Drawer 500mm',
      category: 'hardware',
      unit: 'Sets',
      quantity: 6,
      unitCostRupees: '4200',
      taxRate: 18,
    },
    {
      id: 'item_3',
      materialName: 'Merino 1mm High-Gloss Anti-Fingerprint Acrylic Sheet',
      category: 'finishes_acrylic',
      unit: 'Sheets',
      quantity: 12,
      unitCostRupees: '3400',
      taxRate: 18,
    },
  ]);

  // New Vendor state
  const [companyName, setCompanyName] = useState('');
  const [category, setCategory] = useState<Vendor['category']>('hardware');
  const [contactPerson, setContactPerson] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [gstin, setGstin] = useState('');
  const [paymentTerms, setPaymentTerms] = useState('Net 30 Days');
  const [city, setCity] = useState('Bengaluru');
  const [vendorRating, setVendorRating] = useState(4.8);

  const [isSaving, setIsSaving] = useState(false);

  // Calculations for Draft PO
  const calculatedDraftItems = poItems.map((item) => {
    const qty = Number(item.quantity) || 0;
    const unitCostPaise = rupeesToPaise(item.unitCostRupees || '0');
    const lineSubtotalPaise = qty * unitCostPaise;
    const taxPaise = Math.round((lineSubtotalPaise * (item.taxRate || 18)) / 100);
    const lineTotalPaise = lineSubtotalPaise + taxPaise;
    return {
      ...item,
      qty,
      unitCostPaise,
      taxPaise,
      lineTotalPaise,
    };
  });

  const totalPoSubtotalPaise = calculatedDraftItems.reduce((sum, it) => sum + (it.qty * it.unitCostPaise), 0);
  const totalPoTaxPaise = calculatedDraftItems.reduce((sum, it) => sum + it.taxPaise, 0);
  const totalPoAmountPaise = totalPoSubtotalPaise + totalPoTaxPaise;

  const addItemRow = () => {
    setPoItems([
      ...poItems,
      {
        id: `item_${Date.now()}`,
        materialName: '',
        category: 'hardware',
        unit: 'Pcs',
        quantity: 1,
        unitCostRupees: '0',
        taxRate: 18,
      },
    ]);
  };

  const removeItemRow = (index: number) => {
    if (poItems.length <= 1) return;
    setPoItems(poItems.filter((_, i) => i !== index));
  };

  const updateItemRow = (index: number, field: keyof DraftPoItem, val: any) => {
    const updated = [...poItems];
    updated[index] = { ...updated[index], [field]: val };
    setPoItems(updated);
  };

  const handleSavePo = async (e: React.FormEvent) => {
    e.preventDefault();
    const vendor = vendors.find((v) => v.id === poVendorId);
    if (!vendor) {
      alert('Please select a supplier.');
      return;
    }
    if (poItems.some((it) => !it.materialName.trim() || it.quantity <= 0)) {
      alert('Every material item must have a valid name and quantity greater than zero.');
      return;
    }

    setIsSaving(true);
    try {
      const now = new Date().toISOString();
      const userEmail = auth.currentUser?.email || 'procurement@elaraliving.in';
      const poNumber = `EL-PO-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
      const targetProj = projects.find((p) => p.id === poProjectId);

      const items: PurchaseOrderItem[] = calculatedDraftItems.map((it) => ({
        id: it.id,
        materialName: it.materialName.trim(),
        category: it.category,
        unit: it.unit,
        quantity: it.qty,
        unitCostPaise: it.unitCostPaise,
        taxRate: it.taxRate,
        taxPaise: it.taxPaise,
        lineTotalPaise: it.lineTotalPaise,
        receivedQuantity: 0,
        pendingQuantity: it.qty,
      }));

      const summary = items.map((it) => `${it.quantity} ${it.unit} ${it.materialName}`).join(', ');

      const newPo: PurchaseOrder = {
        id: `po_${Date.now()}`,
        poNumber,
        vendorId: vendor.id,
        vendorName: vendor.companyName,
        projectId: targetProj?.id,
        projectCode: targetProj?.projectCode,
        clientName: targetProj?.clientName,
        storeId: poStoreId,
        items,
        subtotalPaise: totalPoSubtotalPaise,
        taxPaise: totalPoTaxPaise,
        amountPaise: totalPoAmountPaise,
        status: 'issued',
        orderDate: now.split('T')[0],
        expectedDeliveryDate: expectedDate || new Date(Date.now() + 10 * 86400000).toISOString().split('T')[0],
        itemsSummary: summary,
        createdAt: now,
        updatedAt: now,
        createdBy: userEmail,
      };

      await savePurchaseOrder(newPo, true);
      setIsPoModalOpen(false);
      alert(`Purchase Order ${poNumber} issued successfully!`);
    } catch (err: any) {
      alert(err.message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveVendor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyName.trim() || !contactPerson.trim() || !phone.trim()) {
      alert('Company Name, Contact Person and Phone are required.');
      return;
    }

    setIsSaving(true);
    try {
      const now = new Date().toISOString();
      const userEmail = auth.currentUser?.email || 'procurement@elaraliving.in';

      const newVendor: Vendor = {
        id: `ven_${Date.now()}`,
        companyName: companyName.trim(),
        category,
        contactPerson: contactPerson.trim(),
        phone: phone.trim(),
        email: email.trim() || undefined,
        gstin: gstin.trim() || undefined,
        city: city.trim(),
        paymentTerms: paymentTerms.trim(),
        rating: vendorRating,
        active: true,
        createdAt: now,
        updatedAt: now,
        createdBy: userEmail,
      };

      await saveVendor(newVendor, true);
      setIsVendorModalOpen(false);
      setCompanyName('');
      setContactPerson('');
      setPhone('');
      setEmail('');
      setGstin('');
      alert('Vendor partner registered successfully.');
    } catch (err: any) {
      alert(err.message);
    } finally {
      setIsSaving(false);
    }
  };

  const openReceiveModal = (po: PurchaseOrder) => {
    setReceivingPo(po);
    const initialInputs: Record<string, number> = {};
    (po.items || []).forEach((item) => {
      initialInputs[item.id] = item.pendingQuantity || 0;
    });
    setReceiptInputs(initialInputs);
    setDeliveryNotes('');
  };

  const handleConfirmReceive = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!receivingPo) return;

    const receipts = Object.entries(receiptInputs).map(([itemId, qty]) => ({
      itemId,
      quantityReceivedNow: Number(qty) || 0,
    }));

    if (receipts.every((r) => r.quantityReceivedNow <= 0)) {
      alert('Enter at least one received quantity greater than zero.');
      return;
    }

    setIsReceiving(true);
    try {
      const userEmail = auth.currentUser?.email || 'site_engineer@elaraliving.in';
      await receivePurchaseOrderItems(receivingPo.id, receipts, userEmail, deliveryNotes);
      setReceivingPo(null);
      if (selectedPoDetails && selectedPoDetails.id === receivingPo.id) {
        setSelectedPoDetails(null);
      }
      alert('Materials successfully received at site. Inventory & PO status updated!');
    } catch (err: any) {
      alert(`Error receiving items: ${err.message}`);
    } finally {
      setIsReceiving(false);
    }
  };

  const filteredPOs = purchaseOrders.filter((po) => {
    if (selectedStoreId !== 'all' && po.storeId !== selectedStoreId) return false;
    if (statusFilter !== 'all' && po.status !== statusFilter) return false;
    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      const matchNum = po.poNumber.toLowerCase().includes(q);
      const matchVen = po.vendorName.toLowerCase().includes(q);
      const matchPrj = po.projectCode?.toLowerCase().includes(q);
      const matchClient = po.clientName?.toLowerCase().includes(q);
      if (!matchNum && !matchVen && !matchPrj && !matchClient) return false;
    }
    return true;
  });

  const totalPoSpendPaise = filteredPOs.reduce((sum, po) => sum + (po.amountPaise || 0), 0);
  const pendingDeliveryCount = filteredPOs.filter((po) => po.status === 'issued' || po.status === 'partially_received').length;

  return (
    <div className="space-y-4">
      {/* Top Header / Switcher */}
      <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTab('pos')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 ${
              activeTab === 'pos'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <Package className="w-3.5 h-3.5" />
            <span>Purchase Orders ({purchaseOrders.length})</span>
          </button>
          <button
            onClick={() => setActiveTab('vendors')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 ${
              activeTab === 'vendors'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <Building className="w-3.5 h-3.5" />
            <span>Vendor Directory ({vendors.length})</span>
          </button>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
          {activeTab === 'pos' ? (
            <button
              onClick={() => setIsPoModalOpen(true)}
              className="flex items-center justify-center gap-1.5 px-3.5 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-lg transition-colors shadow-xs"
            >
              <Plus className="w-4 h-4" />
              <span>Issue Itemized PO</span>
            </button>
          ) : (
            <button
              onClick={() => setIsVendorModalOpen(true)}
              className="flex items-center justify-center gap-1.5 px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-lg transition-colors shadow-xs"
            >
              <Plus className="w-4 h-4" />
              <span>Register Vendor</span>
            </button>
          )}
        </div>
      </div>

      {activeTab === 'pos' && (
        <div className="space-y-4">
          {/* Summary KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">Total PO Commitment</span>
              <span className="text-xl font-bold font-mono text-slate-900 mt-1 block">{formatINR(totalPoSpendPaise)}</span>
              <span className="text-xs text-slate-400">{filteredPOs.length} purchase orders issued</span>
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs">
              <span className="text-[11px] font-bold text-amber-600 uppercase tracking-wider block">Pending Material Deliveries</span>
              <span className="text-xl font-bold font-mono text-amber-700 mt-1 block">{pendingDeliveryCount} POs In-Flight</span>
              <span className="text-xs text-slate-400">Awaiting site receipt and quality audit</span>
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs">
              <span className="text-[11px] font-bold text-emerald-600 uppercase tracking-wider block">Verified Suppliers</span>
              <span className="text-xl font-bold font-mono text-emerald-700 mt-1 block">{vendors.filter((v) => v.active).length} Active Vendors</span>
              <span className="text-xs text-slate-400">Hafele, Blum, Action TESA, Merino panels</span>
            </div>
          </div>

          {/* Filter Bar */}
          <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
              <div className="relative min-w-[240px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search by PO #, vendor, project..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden focus:border-amber-500"
                />
              </div>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter POs by status"
                className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-hidden text-slate-700"
              >
                <option value="all">All PO Statuses</option>
                <option value="issued">Issued to Supplier</option>
                <option value="partially_received">Partially Received</option>
                <option value="received_at_site">Received at Site</option>
                <option value="completed">Completed / Closed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
          </div>

          {/* PO Table */}
          <div className="bg-white rounded-xl border border-slate-200/90 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-700 border-collapse">
                <thead className="bg-slate-50/90 text-slate-500 border-b border-slate-200 text-[11px] uppercase tracking-wider font-semibold">
                  <tr>
                    <th className="py-3 px-4">PO Number</th>
                    <th className="py-3 px-4">Vendor</th>
                    <th className="py-3 px-4">Linked Project</th>
                    <th className="py-3 px-4">Materials Summary</th>
                    <th className="py-3 px-4">Order Value</th>
                    <th className="py-3 px-4">Expected Delivery</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredPOs.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-slate-400">
                        No purchase orders found. Click &quot;Issue Itemized PO&quot; to order materials.
                      </td>
                    </tr>
                  ) : (
                    filteredPOs.map((po) => {
                      const totalItemsCount = po.items?.reduce((sum, it) => sum + (it.quantity || 0), 0) || 0;
                      const receivedItemsCount = po.items?.reduce((sum, it) => sum + (it.receivedQuantity || 0), 0) || 0;
                      const pendingItemsCount = Math.max(0, totalItemsCount - receivedItemsCount);

                      return (
                        <tr key={po.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3 px-4 font-mono font-bold text-slate-900">
                            {po.poNumber}
                          </td>
                          <td className="py-3 px-4 font-semibold text-slate-900">
                            {po.vendorName}
                          </td>
                          <td className="py-3 px-4">
                            <span className="font-mono font-semibold text-slate-800 block">
                              {po.projectCode || 'General Warehouse'}
                            </span>
                            {po.clientName && (
                              <span className="text-[10px] text-slate-400 block">{po.clientName}</span>
                            )}
                          </td>
                          <td className="py-3 px-4 max-w-[220px]">
                            <span className="truncate block font-medium text-slate-700" title={po.itemsSummary}>
                              {po.itemsSummary || 'Standard Modular Panels & Fittings'}
                            </span>
                            {totalItemsCount > 0 && (
                              <span className="text-[10px] text-slate-400 block">
                                {receivedItemsCount} of {totalItemsCount} units received ({pendingItemsCount} pending)
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 font-mono font-bold text-slate-950">
                            {formatINR(po.amountPaise)}
                          </td>
                          <td className="py-3 px-4 font-mono text-slate-600 text-[11px]">
                            {formatDate(po.expectedDeliveryDate)}
                          </td>
                          <td className="py-3 px-4">
                            <StatusBadge status={po.status} />
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                onClick={() => setSelectedPoDetails(po)}
                                title="View Itemized PO Breakdown"
                                className="p-1.5 text-slate-600 hover:bg-slate-100 rounded-md transition-colors"
                              >
                                <Eye className="w-4 h-4" />
                              </button>
                              {po.status !== 'completed' && po.status !== 'cancelled' && (
                                <button
                                  onClick={() => openReceiveModal(po)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] rounded-md transition-colors shadow-xs"
                                >
                                  <Truck className="w-3.5 h-3.5" />
                                  <span>Receive</span>
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'vendors' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {vendors.map((vendor) => (
            <div key={vendor.id} className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs space-y-3">
              <div className="flex justify-between items-start">
                <div>
                  <h4 className="font-bold text-slate-900 text-sm">{vendor.companyName}</h4>
                  <span className="inline-block mt-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-amber-100 text-amber-800">
                    {vendor.category.replace('_', ' ')}
                  </span>
                </div>
                <div className="flex items-center gap-1 bg-amber-50 px-2 py-0.5 rounded border border-amber-200 text-amber-800 text-xs font-bold">
                  <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                  <span>{vendor.rating || 4.8}</span>
                </div>
              </div>

              <div className="space-y-1.5 text-xs text-slate-600 border-t border-slate-100 pt-2.5">
                <div className="flex items-center gap-2">
                  <Building className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>Contact: {vendor.contactPerson}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>{vendor.phone}</span>
                </div>
                {vendor.email && (
                  <div className="flex items-center gap-2">
                    <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>{vendor.email}</span>
                  </div>
                )}
                {vendor.gstin && (
                  <div className="flex items-center gap-2 font-mono text-[11px]">
                    <span className="text-slate-400">GSTIN:</span>
                    <span>{vendor.gstin}</span>
                  </div>
                )}
                <div className="flex justify-between items-center text-[11px] pt-1 border-t border-slate-50">
                  <span className="text-slate-400">Payment Terms:</span>
                  <span className="font-semibold text-slate-700">{vendor.paymentTerms}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Itemized PO Creation Modal */}
      {isPoModalOpen && (
        <Modal
          isOpen={isPoModalOpen}
          onClose={() => setIsPoModalOpen(false)}
          title="Issue Itemized Purchase Order"
          subtitle="Generate official PO with materials, unit costs, GST calculations and site delivery tracking."
          maxWidth="max-w-4xl"
        >
          <form onSubmit={handleSavePo} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Supplier / Vendor *
                </label>
                <select
                  value={poVendorId}
                  onChange={(e) => setPoVendorId(e.target.value)}
                  required
                  className="w-full text-xs bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-slate-800"
                >
                  {vendors.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.companyName} ({v.category.replace('_', ' ')})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Linked Execution Project *
                </label>
                <select
                  value={poProjectId}
                  onChange={(e) => setPoProjectId(e.target.value)}
                  className="w-full text-xs bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-slate-800"
                >
                  <option value="">General Factory Inventory</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.projectCode} - {p.clientName}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Expected Delivery Date *
                </label>
                <input
                  type="date"
                  required
                  value={expectedDate}
                  onChange={(e) => setExpectedDate(e.target.value)}
                  className="w-full text-xs bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-slate-800"
                />
              </div>
            </div>

            {/* Dynamic Items Table */}
            <div className="border border-slate-200 rounded-xl overflow-hidden space-y-2 p-3 bg-slate-50">
              <div className="flex justify-between items-center">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-800">
                  PO Material Line Items ({poItems.length})
                </span>
                <button
                  type="button"
                  onClick={addItemRow}
                  className="inline-flex items-center gap-1 text-xs font-bold text-amber-700 hover:text-amber-800"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Line Item</span>
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="text-[10px] uppercase font-bold text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="py-2 px-2">Material Spec</th>
                      <th className="py-2 px-2">Category</th>
                      <th className="py-2 px-2">Unit</th>
                      <th className="py-2 px-2 w-20">Qty</th>
                      <th className="py-2 px-2 w-28">Unit Cost (₹)</th>
                      <th className="py-2 px-2 w-20">GST %</th>
                      <th className="py-2 px-2 w-28 text-right">Line Total</th>
                      <th className="py-2 px-2 w-10"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {poItems.map((item, idx) => {
                      const calculated = calculatedDraftItems[idx];
                      return (
                        <tr key={item.id}>
                          <td className="py-1.5 px-2">
                            <input
                              type="text"
                              required
                              value={item.materialName}
                              onChange={(e) => updateItemRow(idx, 'materialName', e.target.value)}
                              placeholder="e.g. Action TESA HDHMR 18mm"
                              className="w-full text-xs bg-white border border-slate-200 rounded px-2 py-1"
                            />
                          </td>
                          <td className="py-1.5 px-2">
                            <select
                              value={item.category}
                              onChange={(e) => updateItemRow(idx, 'category', e.target.value)}
                              className="w-full text-xs bg-white border border-slate-200 rounded px-2 py-1"
                            >
                              <option value="plywood_boards">Plywood &amp; Boards</option>
                              <option value="hardware">Fittings &amp; Hardware</option>
                              <option value="finishes_acrylic">Finishes &amp; Acrylic</option>
                              <option value="glass_aluminum">Glass &amp; Aluminum</option>
                              <option value="appliances">Appliances</option>
                              <option value="countertops">Countertops &amp; Quartz</option>
                            </select>
                          </td>
                          <td className="py-1.5 px-2">
                            <select
                              value={item.unit}
                              onChange={(e) => updateItemRow(idx, 'unit', e.target.value)}
                              className="w-full text-xs bg-white border border-slate-200 rounded px-2 py-1"
                            >
                              <option value="Sheets">Sheets</option>
                              <option value="Sets">Sets</option>
                              <option value="Pcs">Pcs</option>
                              <option value="Pairs">Pairs</option>
                              <option value="Sq.Ft">Sq.Ft</option>
                              <option value="R.Ft">R.Ft</option>
                            </select>
                          </td>
                          <td className="py-1.5 px-2">
                            <input
                              type="number"
                              min="1"
                              required
                              value={item.quantity}
                              onChange={(e) => updateItemRow(idx, 'quantity', Number(e.target.value))}
                              className="w-full text-xs bg-white border border-slate-200 rounded px-2 py-1 font-mono font-bold"
                            />
                          </td>
                          <td className="py-1.5 px-2">
                            <input
                              type="number"
                              min="0"
                              required
                              value={item.unitCostRupees}
                              onChange={(e) => updateItemRow(idx, 'unitCostRupees', e.target.value)}
                              className="w-full text-xs bg-white border border-slate-200 rounded px-2 py-1 font-mono font-bold"
                            />
                          </td>
                          <td className="py-1.5 px-2">
                            <select
                              value={item.taxRate}
                              onChange={(e) => updateItemRow(idx, 'taxRate', Number(e.target.value))}
                              className="w-full text-xs bg-white border border-slate-200 rounded px-2 py-1"
                            >
                              <option value="18">18%</option>
                              <option value="28">28%</option>
                              <option value="12">12%</option>
                              <option value="5">5%</option>
                              <option value="0">0%</option>
                            </select>
                          </td>
                          <td className="py-1.5 px-2 text-right font-mono font-bold text-slate-900">
                            {formatINR(calculated.lineTotalPaise)}
                          </td>
                          <td className="py-1.5 px-2 text-center">
                            <button
                              type="button"
                              onClick={() => removeItemRow(idx)}
                              className="text-slate-400 hover:text-red-500"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Financial Calculation Bar */}
              <div className="bg-white p-3 rounded-lg border border-slate-200 text-xs flex justify-end gap-6 text-slate-800 font-medium">
                <div>
                  <span className="text-slate-400">Subtotal: </span>
                  <span className="font-mono font-bold">{formatINR(totalPoSubtotalPaise)}</span>
                </div>
                <div>
                  <span className="text-slate-400">Total GST: </span>
                  <span className="font-mono font-bold">{formatINR(totalPoTaxPaise)}</span>
                </div>
                <div className="text-amber-800 font-bold">
                  <span>Net PO Value: </span>
                  <span className="font-mono text-sm">{formatINR(totalPoAmountPaise)}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsPoModalOpen(false)}
                className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-lg shadow-xs"
              >
                {isSaving ? 'Issuing...' : 'Issue Purchase Order'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Material Receipt Modal */}
      {receivingPo && (
        <Modal
          isOpen={Boolean(receivingPo)}
          onClose={() => setReceivingPo(null)}
          title={`Receive Materials at Site: ${receivingPo.poNumber}`}
          subtitle={`Supplier: ${receivingPo.vendorName} | Project: ${receivingPo.projectCode || 'General'}`}
          maxWidth="max-w-3xl"
        >
          <form onSubmit={handleConfirmReceive} className="space-y-4">
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 flex items-start gap-2">
              <Package className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <span>
                Record verified physical delivery quantities. Items will be added to the project BOM inventory and pending quantities recalculated.
              </span>
            </div>

            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 text-slate-500 text-[10px] uppercase font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3">Material Spec</th>
                    <th className="py-2.5 px-3">Ordered</th>
                    <th className="py-2.5 px-3">Already Received</th>
                    <th className="py-2.5 px-3">Pending</th>
                    <th className="py-2.5 px-3 w-32">Receiving Now</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(receivingPo.items || []).map((item) => (
                    <tr key={item.id}>
                      <td className="py-2.5 px-3 font-semibold text-slate-900">{item.materialName}</td>
                      <td className="py-2.5 px-3 font-mono">{item.quantity} {item.unit}</td>
                      <td className="py-2.5 px-3 font-mono text-emerald-700">{item.receivedQuantity || 0}</td>
                      <td className="py-2.5 px-3 font-mono font-bold text-amber-700">{item.pendingQuantity}</td>
                      <td className="py-2.5 px-3">
                        <input
                          type="number"
                          min="0"
                          max={item.pendingQuantity}
                          value={receiptInputs[item.id] || 0}
                          onChange={(e) => setReceiptInputs({
                            ...receiptInputs,
                            [item.id]: Number(e.target.value),
                          })}
                          className="w-full text-xs bg-slate-50 border border-slate-300 rounded px-2 py-1 font-mono font-bold"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Goods Received Note (GRN) / Delivery Remarks
              </label>
              <textarea
                rows={2}
                value={deliveryNotes}
                onChange={(e) => setDeliveryNotes(e.target.value)}
                placeholder="e.g. Challan # CH-8192 verified on site by Manoj Gowda. Zero transit damage."
                className="w-full text-xs bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-slate-800"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setReceivingPo(null)}
                className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isReceiving}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-lg shadow-xs"
              >
                {isReceiving ? 'Updating...' : 'Confirm Site Receipt'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* PO Details Drawer / Modal */}
      {selectedPoDetails && (
        <Modal
          isOpen={Boolean(selectedPoDetails)}
          onClose={() => setSelectedPoDetails(null)}
          title={`Purchase Order Dossier: ${selectedPoDetails.poNumber}`}
          subtitle={`Supplier: ${selectedPoDetails.vendorName} | Date: ${formatDate(selectedPoDetails.orderDate)}`}
          maxWidth="max-w-3xl"
        >
          <div className="space-y-4">
            <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 flex justify-between items-center text-xs">
              <div>
                <span className="text-slate-400 block font-semibold">Linked Project</span>
                <span className="font-bold text-slate-900">{selectedPoDetails.projectCode || 'General Warehouse'}</span>
                {selectedPoDetails.clientName && <span className="text-slate-500 block">{selectedPoDetails.clientName}</span>}
              </div>
              <div>
                <span className="text-slate-400 block font-semibold">Expected Delivery</span>
                <span className="font-mono font-semibold text-slate-800">{formatDate(selectedPoDetails.expectedDeliveryDate)}</span>
              </div>
              <div>
                <span className="text-slate-400 block font-semibold">Status</span>
                <StatusBadge status={selectedPoDetails.status} />
              </div>
            </div>

            {/* Material Items Table */}
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 text-slate-500 text-[10px] uppercase font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3">Material</th>
                    <th className="py-2.5 px-3">Ordered</th>
                    <th className="py-2.5 px-3">Received</th>
                    <th className="py-2.5 px-3">Pending</th>
                    <th className="py-2.5 px-3 text-right">Line Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(selectedPoDetails.items || []).map((item) => (
                    <tr key={item.id}>
                      <td className="py-2.5 px-3">
                        <span className="font-semibold text-slate-900 block">{item.materialName}</span>
                        <span className="text-[10px] text-slate-400 capitalize">{item.category.replace('_', ' ')}</span>
                      </td>
                      <td className="py-2.5 px-3 font-mono">{item.quantity} {item.unit}</td>
                      <td className="py-2.5 px-3 font-mono text-emerald-700">{item.receivedQuantity || 0}</td>
                      <td className="py-2.5 px-3 font-mono font-bold text-amber-700">{item.pendingQuantity}</td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                        {formatINR(item.lineTotalPaise)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex justify-between items-center text-xs pt-2">
              <span className="font-mono text-slate-500">Gross Total: <strong className="text-slate-900">{formatINR(selectedPoDetails.amountPaise)}</strong></span>
              {selectedPoDetails.status !== 'completed' && selectedPoDetails.status !== 'cancelled' && (
                <button
                  onClick={() => openReceiveModal(selectedPoDetails)}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-lg shadow-xs"
                >
                  Receive Materials Now
                </button>
              )}
            </div>
          </div>
        </Modal>
      )}

      {/* Register Vendor Modal */}
      {isVendorModalOpen && (
        <Modal
          isOpen={isVendorModalOpen}
          onClose={() => setIsVendorModalOpen(false)}
          title="Register Vendor Profile"
          subtitle="Add certified hardware, board or appliance vendor partner."
        >
          <form onSubmit={handleSaveVendor} className="space-y-4">
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 uppercase">Company Name *</label>
              <input
                type="text"
                required
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="e.g. Häfele India Pvt Ltd"
                className="w-full text-xs bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-slate-800"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 uppercase">Category *</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as any)}
                  className="w-full text-xs bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-slate-800"
                >
                  <option value="hardware">Hardware &amp; Fittings</option>
                  <option value="plywood_boards">Plywood &amp; Boards</option>
                  <option value="laminates">Laminates &amp; Veneers</option>
                  <option value="finishes_acrylic">Acrylic &amp; PU Finishes</option>
                  <option value="appliances">Appliances</option>
                  <option value="glass_aluminum">Glass &amp; Aluminum Profiles</option>
                  <option value="countertops">Countertops &amp; Quartz</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 uppercase">Contact Person *</label>
                <input
                  type="text"
                  required
                  value={contactPerson}
                  onChange={(e) => setContactPerson(e.target.value)}
                  placeholder="e.g. Ramesh Kumar"
                  className="w-full text-xs bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-slate-800"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 uppercase">Phone *</label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="e.g. +91 98765 43210"
                  className="w-full text-xs bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-slate-800"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 uppercase">Email</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="orders@hafele.in"
                  className="w-full text-xs bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-slate-800"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 uppercase">GSTIN</label>
                <input
                  type="text"
                  value={gstin}
                  onChange={(e) => setGstin(e.target.value)}
                  placeholder="29AABCU9603R1ZM"
                  className="w-full text-xs bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-slate-800 font-mono"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 uppercase">Payment Terms</label>
                <input
                  type="text"
                  value={paymentTerms}
                  onChange={(e) => setPaymentTerms(e.target.value)}
                  placeholder="e.g. Net 30 Days"
                  className="w-full text-xs bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-slate-800"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsVendorModalOpen(false)}
                className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-lg shadow-xs"
              >
                {isSaving ? 'Registering...' : 'Register Vendor'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
