import React, { useState } from 'react';
import { Truck, Plus, Search, Building, Phone, Mail, FileText, CheckCircle, Clock } from 'lucide-react';
import { Vendor, PurchaseOrder, Store, Project } from '../../types/erp';
import { formatINR, formatDate, rupeesToPaise } from '../../utils/formatters';
import { StatusBadge, Modal } from '../common/UIComponents';
import { saveVendor, savePurchaseOrder } from '../../services/erpDataService';
import { auth } from '../../firebase/config';

interface ProcurementViewProps {
  vendors: Vendor[];
  purchaseOrders: PurchaseOrder[];
  stores: Store[];
  projects: Project[];
  selectedStoreId: string;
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
  const [isPoModalOpen, setIsPoModalOpen] = useState(false);
  const [isVendorModalOpen, setIsVendorModalOpen] = useState(false);

  // New PO state
  const [poVendorId, setPoVendorId] = useState(vendors[0]?.id || '');
  const [poProjectId, setPoProjectId] = useState(projects[0]?.id || '');
  const [poAmountRupees, setPoAmountRupees] = useState('120000');
  const [itemsSummary, setItemsSummary] = useState('');
  const [expectedDate, setExpectedDate] = useState('');
  const [poStoreId, setPoStoreId] = useState(selectedStoreId !== 'all' ? selectedStoreId : stores[0]?.id || '');

  // New Vendor state
  const [companyName, setCompanyName] = useState('');
  const [category, setCategory] = useState<Vendor['category']>('hardware');
  const [contactPerson, setContactPerson] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [gstin, setGstin] = useState('');
  const [paymentTerms, setPaymentTerms] = useState('Net 30 Days');
  const [city, setCity] = useState('Bengaluru');

  const [isSaving, setIsSaving] = useState(false);

  const handleSavePo = async (e: React.FormEvent) => {
    e.preventDefault();
    const vendor = vendors.find((v) => v.id === poVendorId);
    if (!vendor) {
      alert('Please select a supplier.');
      return;
    }
    const amtPaise = rupeesToPaise(poAmountRupees);
    if (amtPaise <= 0 || !itemsSummary.trim()) {
      alert('PO amount and material description are required.');
      return;
    }

    setIsSaving(true);
    try {
      const now = new Date().toISOString();
      const userEmail = auth.currentUser?.email || 'procurement@elaraliving.in';
      const poNumber = `EL-PO-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
      const targetProj = projects.find((p) => p.id === poProjectId);

      const newPo: PurchaseOrder = {
        id: `po_${Date.now()}`,
        poNumber,
        vendorId: vendor.id,
        vendorName: vendor.companyName,
        projectId: targetProj?.id,
        projectCode: targetProj?.projectCode,
        storeId: poStoreId,
        amountPaise: amtPaise,
        status: 'issued',
        orderDate: now.split('T')[0],
        expectedDeliveryDate: expectedDate || new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        itemsSummary: itemsSummary.trim(),
        createdAt: now,
        updatedAt: now,
        createdBy: userEmail,
      };

      await savePurchaseOrder(newPo, true);
      setIsPoModalOpen(false);
      setItemsSummary('');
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
        rating: 4.8,
        active: true,
        createdAt: now,
        updatedAt: now,
        createdBy: userEmail,
      };

      await saveVendor(newVendor, true);
      setIsVendorModalOpen(false);
    } catch (err: any) {
      alert(err.message);
    } finally {
      setIsSaving(false);
    }
  };

  const filteredPOs = purchaseOrders.filter((po) => {
    if (selectedStoreId !== 'all' && po.storeId !== selectedStoreId) return false;
    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      const matchNum = po.poNumber.toLowerCase().includes(q);
      const matchVen = po.vendorName.toLowerCase().includes(q);
      if (!matchNum && !matchVen) return false;
    }
    return true;
  });

  return (
    <div className="space-y-4">
      {/* Top Header / Switcher */}
      <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTab('pos')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              activeTab === 'pos'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Purchase Orders ({purchaseOrders.length})
          </button>
          <button
            onClick={() => setActiveTab('vendors')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              activeTab === 'vendors'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Authorized Suppliers Directory ({vendors.length})
          </button>
        </div>

        <div className="flex items-center gap-2">
          {activeTab === 'pos' ? (
            <button
              onClick={() => setIsPoModalOpen(true)}
              className="flex items-center gap-1.5 px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-lg transition-colors shadow-xs"
            >
              <Plus className="w-4 h-4" />
              <span>Issue Purchase Order (PO)</span>
            </button>
          ) : (
            <button
              onClick={() => setIsVendorModalOpen(true)}
              className="flex items-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-lg transition-colors shadow-xs"
            >
              <Plus className="w-4 h-4 text-amber-400" />
              <span>Register Supplier</span>
            </button>
          )}
        </div>
      </div>

      {activeTab === 'pos' ? (
        /* Purchase Orders Table */
        <div className="bg-white rounded-xl border border-slate-200/90 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-700 border-collapse">
              <thead className="bg-slate-50/90 text-slate-500 border-b border-slate-200 text-[11px] uppercase tracking-wider font-semibold">
                <tr>
                  <th className="py-3 px-4">PO #</th>
                  <th className="py-3 px-4">Supplier</th>
                  <th className="py-3 px-4">Project Ref</th>
                  <th className="py-3 px-4">Order Value (INR)</th>
                  <th className="py-3 px-4">Order Date</th>
                  <th className="py-3 px-4">Expected Delivery</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredPOs.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-400">
                      No purchase orders issued yet.
                    </td>
                  </tr>
                ) : (
                  filteredPOs.map((po) => (
                    <tr key={po.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4 font-mono font-bold text-slate-900">
                        {po.poNumber}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-800">
                        {po.vendorName}
                        <div className="text-[11px] text-slate-500 truncate max-w-xs">{po.itemsSummary}</div>
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600">
                        {po.projectCode || 'General Store Stock'}
                      </td>
                      <td className="py-3 px-4 font-mono font-bold text-slate-950">
                        {formatINR(po.amountPaise)}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600 text-[11px]">
                        {po.orderDate}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600 text-[11px]">
                        {po.expectedDeliveryDate}
                      </td>
                      <td className="py-3 px-4">
                        <StatusBadge status={po.status} />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Vendors Directory */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {vendors.map((v) => (
            <div key={v.id} className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-xs space-y-3">
              <div className="flex items-start justify-between">
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">
                    {v.category.replace(/_/g, ' ')}
                  </span>
                  <h4 className="font-bold text-sm text-slate-900 mt-0.5">{v.companyName}</h4>
                  <div className="text-[11px] text-slate-500">{v.city}</div>
                </div>
                <span className="px-2 py-0.5 bg-amber-50 text-amber-800 border border-amber-200 rounded-md text-[11px] font-mono font-bold">
                  ★ {v.rating}
                </span>
              </div>

              <div className="space-y-1 text-xs text-slate-600">
                <div>Contact: <strong>{v.contactPerson}</strong></div>
                <div>Phone: {v.phone}</div>
                {v.email && <div>Email: {v.email}</div>}
                {v.gstin && <div className="font-mono text-[11px] text-slate-500">GSTIN: {v.gstin}</div>}
                <div className="text-[11px] text-slate-500">Terms: {v.paymentTerms}</div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* PO Modal */}
      <Modal
        isOpen={isPoModalOpen}
        onClose={() => setIsPoModalOpen(false)}
        title="Issue Material Purchase Order (PO)"
        subtitle="Procure hardware, HDHMR boards, acrylic finishes or built-in appliances."
      >
        <form onSubmit={handleSavePo} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Select Supplier *</label>
            <select
              value={poVendorId}
              onChange={(e) => setPoVendorId(e.target.value)}
              aria-label="Select supplier for PO"
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
            >
              {vendors.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.companyName} ({v.category})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Link to Execution Project</label>
              <select
                value={poProjectId}
                onChange={(e) => setPoProjectId(e.target.value)}
                aria-label="Link PO to project"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
              >
                <option value="">Store General Inventory</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.projectCode} - {p.clientName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">PO Amount (INR ₹) *</label>
              <input
                type="number"
                required
                value={poAmountRupees}
                onChange={(e) => setPoAmountRupees(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Material Bill / Cutting List Summary *</label>
            <textarea
              required
              rows={3}
              value={itemsSummary}
              onChange={(e) => setItemsSummary(e.target.value)}
              placeholder="e.g. 18mm Action TESA HDHMR (15 sheets), Blum Antaro Silk White Tandembox (6 sets), Hafele Concealed Hinges 110 deg (32 pcs)..."
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Expected Site Delivery Date</label>
            <input
              type="date"
              value={expectedDate}
              onChange={(e) => setExpectedDate(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsPoModalOpen(false)}
              className="px-4 py-2 border border-slate-300 text-slate-700 text-xs rounded-lg hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-lg transition-colors"
            >
              {isSaving ? 'Issuing...' : 'Issue PO'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Vendor Modal */}
      <Modal
        isOpen={isVendorModalOpen}
        onClose={() => setIsVendorModalOpen(false)}
        title="Register Supplier Partner"
        subtitle="Add accredited suppliers for hardware, boards, laminates or built-in appliances."
      >
        <form onSubmit={handleSaveVendor} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Company Name *</label>
              <input
                type="text"
                required
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="e.g. Saint-Gobain India"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Category *</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as any)}
                aria-label="Vendor category selection"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
              >
                <option value="hardware">Hardware &amp; Motion</option>
                <option value="plywood_boards">Plywood &amp; HDHMR Boards</option>
                <option value="laminates">Laminates &amp; Acrylic Finishes</option>
                <option value="appliances">Built-in Luxury Appliances</option>
                <option value="glass_aluminum">Glass &amp; Aluminum Profiles</option>
                <option value="countertops">Quartz &amp; Granite Countertops</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Contact Person *</label>
              <input
                type="text"
                required
                value={contactPerson}
                onChange={(e) => setContactPerson(e.target.value)}
                placeholder="Key Account Manager"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Phone Number *</label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98860 12345"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="orders@supplier.com"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">GSTIN</label>
              <input
                type="text"
                value={gstin}
                onChange={(e) => setGstin(e.target.value)}
                placeholder="29AABCE1234F1Z5"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsVendorModalOpen(false)}
              className="px-4 py-2 border border-slate-300 text-slate-700 text-xs rounded-lg hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-lg transition-colors"
            >
              {isSaving ? 'Registering...' : 'Register Supplier'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
