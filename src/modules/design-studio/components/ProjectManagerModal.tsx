import React, { useEffect, useState } from 'react';
import {
  FolderOpen,
  GitBranch,
  Plus,
  RotateCcw,
  Sparkles,
  X,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { Customer, Lead, Project, Store } from '../../../types/erp';
import { AppUser } from '../../../types/auth';
import { formatDateTime, formatINR } from '../../../utils/formatters';
import {
  createStudioProject,
  listStudioProjects,
  listStudioRevisions,
  loadStudioProject,
  restoreStudioRevision,
  saveStudioRevision,
} from '../services/studioFirebaseService';
import { useStudioStore } from '../store/useStudioStore';
import { DesignStudioProject, DesignStudioRevision } from '../types/scene';
import { createEmptyKitchenScene, createSample3658x1829KitchenScene } from '../utils/canonicalScene';

interface ProjectManagerModalProps {
  isOpen: boolean;
  initialTab: 'projects' | 'new' | 'revisions';
  onClose: () => void;
  stores: Store[];
  customers: Customer[];
  leads: Lead[];
  projects: Project[];
  currentUser: AppUser | null;
  selectedStoreId: string;
  captureSnapshot: () => string | undefined;
}

export function ProjectManagerModal({
  isOpen,
  initialTab,
  onClose,
  stores,
  customers,
  leads,
  projects,
  currentUser,
  selectedStoreId,
  captureSnapshot,
}: ProjectManagerModalProps) {
  const [tab, setTab] = useState<'projects' | 'new' | 'revisions'>(initialTab);
  const [savedProjects, setSavedProjects] = useState<DesignStudioProject[]>([]);
  const [revisions, setRevisions] = useState<DesignStudioRevision[]>([]);
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // New project form
  const [projectName, setProjectName] = useState('');
  const [storeId, setStoreId] = useState(selectedStoreId !== 'all' ? selectedStoreId : stores[0]?.id || 'store_blr');
  const [customerId, setCustomerId] = useState('');
  const [leadId, setLeadId] = useState('');
  const [erpProjectId, setErpProjectId] = useState('');
  const [startWithSample, setStartWithSample] = useState(true);
  const [lengthMm, setLengthMm] = useState(3658);
  const [widthMm, setWidthMm] = useState(1829);
  const [heightMm, setHeightMm] = useState(2743);

  // Revision form
  const [revNotes, setRevNotes] = useState('');

  const activeProject = useStudioStore((s) => s.activeProject);
  const scene = useStudioStore((s) => s.scene);
  const setActiveProject = useStudioStore((s) => s.setActiveProject);
  const markSaved = useStudioStore((s) => s.markSaved);

  useEffect(() => {
    if (!isOpen) return;
    setTab(initialTab);
    setStatusMsg(null);
    loadList();
    if (activeProject) {
      loadRevs(activeProject.id);
    }
  }, [isOpen, initialTab]);

  const loadList = async () => {
    setLoading(true);
    try {
      const list = await listStudioProjects(selectedStoreId);
      setSavedProjects(list);
    } catch (err) {
      setStatusMsg({ type: 'err', text: 'Failed to load 3D studio projects from Firestore.' });
    } finally {
      setLoading(false);
    }
  };

  const loadRevs = async (projectId: string) => {
    try {
      const list = await listStudioRevisions(projectId);
      setRevisions(list);
    } catch {
      setRevisions([]);
    }
  };

  if (!isOpen) return null;

  const handleOpenProject = async (proj: DesignStudioProject) => {
    setLoading(true);
    try {
      const fresh = await loadStudioProject(proj.id);
      if (fresh) {
        setActiveProject(fresh);
        markSaved(fresh);
        onClose();
      }
    } catch {
      setStatusMsg({ type: 'err', text: 'Unable to open project.' });
    } finally {
      setLoading(false);
    }
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectName.trim()) {
      setStatusMsg({ type: 'err', text: 'Please enter a kitchen project name.' });
      return;
    }

    setLoading(true);
    setStatusMsg(null);
    try {
      const selectedStore = stores.find((s) => s.id === storeId);
      const selectedCustomer = customers.find((c) => c.id === customerId);
      const selectedLead = leads.find((l) => l.id === leadId);
      const selectedErpProj = projects.find((p) => p.id === erpProjectId);

      const initialScene = startWithSample
        ? createSample3658x1829KitchenScene()
        : createEmptyKitchenScene({ lengthMm, widthMm, heightMm });

      initialScene.room.lengthMm = lengthMm;
      initialScene.room.widthMm = widthMm;
      initialScene.room.heightMm = heightMm;

      const created = await createStudioProject({
        name: projectName,
        storeId: storeId || 'store_blr',
        storeName: selectedStore?.name,
        customerId: selectedCustomer?.id,
        customerName: selectedCustomer?.name,
        leadId: selectedLead?.id,
        leadName: selectedLead?.clientName,
        erpProjectId: selectedErpProj?.id,
        erpProjectCode: selectedErpProj?.projectCode,
        designerId: currentUser?.uid,
        designerName: currentUser?.displayName || currentUser?.email || 'Elara Designer',
        scene: initialScene,
        thumbnailDataUrl: captureSnapshot(),
      });

      setActiveProject(created);
      markSaved(created);
      onClose();
    } catch (err) {
      setStatusMsg({ type: 'err', text: err instanceof Error ? err.message : 'Failed to create project.' });
    } finally {
      setLoading(false);
    }
  };

  const handleSaveNewRevision = async () => {
    if (!activeProject) return;
    setLoading(true);
    setStatusMsg(null);
    try {
      const result = await saveStudioRevision(
        activeProject,
        scene,
        revNotes || `Kitchen Revision Snapshot`,
        currentUser?.displayName || currentUser?.email || 'Designer',
        captureSnapshot()
      );
      setActiveProject(result.project);
      markSaved(result.project);
      setRevNotes('');
      await loadRevs(result.project.id);
      setStatusMsg({ type: 'ok', text: `Saved ${result.revision.revisionLabel} cleanly.` });
    } catch (err) {
      setStatusMsg({ type: 'err', text: 'Failed to create revision.' });
    } finally {
      setLoading(false);
    }
  };

  const handleRestoreRevision = async (rev: DesignStudioRevision) => {
    if (!activeProject) return;
    setLoading(true);
    try {
      const updated = await restoreStudioRevision(activeProject, rev);
      setActiveProject(updated);
      markSaved(updated);
      setStatusMsg({ type: 'ok', text: `Restored ${rev.revisionLabel}.` });
      onClose();
    } catch {
      setStatusMsg({ type: 'err', text: 'Failed to restore revision.' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4">
      <div className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-3xl max-h-[85vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold tracking-wide">3D Kitchen Design Studio — Projects &amp; Revisions</h3>
            <p className="text-xs text-slate-400">Canonical mm scene persistence linked to Elara Living CRM &amp; ERP</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-5 pt-3 border-b border-slate-200 flex gap-4 bg-slate-50">
          <button
            onClick={() => setTab('projects')}
            className={`pb-2.5 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 ${
              tab === 'projects' ? 'border-amber-500 text-slate-900' : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <FolderOpen className="w-3.5 h-3.5" /> Saved Studio Projects ({savedProjects.length})
          </button>
          <button
            onClick={() => setTab('new')}
            className={`pb-2.5 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 ${
              tab === 'new' ? 'border-amber-500 text-slate-900' : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Plus className="w-3.5 h-3.5" /> New Kitchen Project
          </button>
          {activeProject && (
            <button
              onClick={() => setTab('revisions')}
              className={`pb-2.5 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 ${
                tab === 'revisions' ? 'border-amber-500 text-slate-900' : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <GitBranch className="w-3.5 h-3.5" /> Revision History ({revisions.length})
            </button>
          )}
        </div>

        {statusMsg && (
          <div
            className={`mx-5 mt-3 px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-2 ${
              statusMsg.type === 'ok'
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-rose-50 text-rose-800 border border-rose-200'
            }`}
          >
            {statusMsg.type === 'ok' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
            <span>{statusMsg.text}</span>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {tab === 'projects' && (
            <div className="space-y-3">
              {loading && savedProjects.length === 0 ? (
                <div className="text-center py-10 text-xs text-slate-500">Loading 3D studio projects...</div>
              ) : savedProjects.length === 0 ? (
                <div className="text-center py-10 space-y-3">
                  <p className="text-xs text-slate-500">No 3D kitchen design projects saved in Firestore yet.</p>
                  <button
                    onClick={() => setTab('new')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
                  >
                    <Plus className="w-4 h-4" /> Create First Kitchen Project
                  </button>
                </div>
              ) : (
                savedProjects.map((proj) => (
                  <div
                    key={proj.id}
                    className={`flex items-center justify-between gap-4 p-3 rounded-lg border transition-colors ${
                      activeProject?.id === proj.id
                        ? 'border-amber-500 bg-amber-50/40'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {proj.thumbnailDataUrl ? (
                        <img
                          src={proj.thumbnailDataUrl}
                          alt={proj.name}
                          className="w-20 h-14 object-cover rounded border border-slate-200 shrink-0"
                        />
                      ) : (
                        <div className="w-20 h-14 rounded bg-slate-100 border border-slate-200 flex items-center justify-center text-[10px] font-mono text-slate-400 shrink-0">
                          3D SCENE
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-900 truncate">{proj.name}</span>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                            {proj.projectCode} · Rev {proj.currentRevisionNumber}.0
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          Room: {proj.scene.room.lengthMm}×{proj.scene.room.widthMm}×{proj.scene.room.heightMm} mm ·{' '}
                          {proj.scene.objects.length} Units
                          {proj.customerName ? ` · Client: ${proj.customerName}` : ''}
                          {proj.leadName ? ` · Lead: ${proj.leadName}` : ''}
                        </div>
                        <div className="text-[10px] text-slate-400 mt-0.5">
                          Updated {formatDateTime(proj.updatedAt)} · Est. BOQ {formatINR(proj.boqEstimatePaise || 0)}
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={() => handleOpenProject(proj)}
                      disabled={loading}
                      className="px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-amber-500 hover:text-slate-950 text-white text-xs font-semibold shrink-0 transition-colors"
                    >
                      {activeProject?.id === proj.id ? 'Reload' : 'Open 3D'}
                    </button>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'new' && (
            <form onSubmit={handleCreateProject} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Project Title *</label>
                  <input
                    type="text"
                    required
                    value={projectName}
                    onChange={(e) => setProjectName(e.target.value)}
                    placeholder="e.g. Prestige Lakeside Villa — Parallel Kitchen"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-hidden focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Experience Centre *</label>
                  <select
                    value={storeId}
                    onChange={(e) => setStoreId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                  >
                    {stores.length === 0 && <option value="store_blr">Indiranagar Flagship (Default)</option>}
                    {stores.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.city})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Link Customer (Optional)</label>
                  <select
                    value={customerId}
                    onChange={(e) => setCustomerId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="">-- No Customer Linked --</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.city})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Link CRM Lead (Optional)</label>
                  <select
                    value={leadId}
                    onChange={(e) => setLeadId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="">-- No Lead Linked --</option>
                    {leads.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.clientName} ({l.stage})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Link Execution Project</label>
                  <select
                    value={erpProjectId}
                    onChange={(e) => setErpProjectId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="">-- Standalone Design --</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.projectCode} — {p.clientName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-3">
                <div className="font-bold text-slate-800">Initial Room Dimensions (Millimetres)</div>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">Length (mm)</label>
                    <input
                      type="number"
                      min={1800}
                      max={15000}
                      value={lengthMm}
                      onChange={(e) => setLengthMm(Number(e.target.value) || 3658)}
                      className="w-full px-2.5 py-1.5 border border-slate-200 rounded-md font-mono bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">Width (mm)</label>
                    <input
                      type="number"
                      min={1200}
                      max={12000}
                      value={widthMm}
                      onChange={(e) => setWidthMm(Number(e.target.value) || 1829)}
                      className="w-full px-2.5 py-1.5 border border-slate-200 rounded-md font-mono bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">Height (mm)</label>
                    <input
                      type="number"
                      min={2100}
                      max={5000}
                      value={heightMm}
                      onChange={(e) => setHeightMm(Number(e.target.value) || 2743)}
                      className="w-full px-2.5 py-1.5 border border-slate-200 rounded-md font-mono bg-white"
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2 pt-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={startWithSample}
                    onChange={(e) => setStartWithSample(e.target.checked)}
                    className="rounded border-slate-300 text-amber-600 focus:ring-amber-500"
                  />
                  <span className="font-medium text-slate-700 flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                    Pre-populate with Sample Modular Kitchen Assembly (Cabinets, Hob, Sink, Tall Oven &amp; Fridge)
                  </span>
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold"
                >
                  {loading ? 'Creating...' : 'Create & Open in 3D'}
                </button>
              </div>
            </form>
          )}

          {tab === 'revisions' && activeProject && (
            <div className="space-y-4 text-xs">
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
                <label className="block font-bold text-slate-800">
                  Save New Immutable Revision (Next: Rev {(activeProject.currentRevisionNumber || 1) + 1}.0)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={revNotes}
                    onChange={(e) => setRevNotes(e.target.value)}
                    placeholder="Summary of layout / finish / dimension changes..."
                    className="flex-1 px-3 py-1.5 border border-slate-200 rounded-md bg-white focus:outline-hidden focus:border-amber-500"
                  />
                  <button
                    onClick={handleSaveNewRevision}
                    disabled={loading}
                    className="px-3.5 py-1.5 rounded-md bg-slate-900 hover:bg-amber-500 hover:text-slate-950 text-white font-semibold shrink-0"
                  >
                    Snapshot Rev {(activeProject.currentRevisionNumber || 1) + 1}.0
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                {revisions.map((rev) => (
                  <div
                    key={rev.id}
                    className="flex items-center justify-between p-3 rounded-lg border border-slate-200 bg-white"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900">{rev.revisionLabel}</span>
                        <span className="text-[11px] text-slate-500">
                          {formatDateTime(rev.createdAt)} · by {rev.createdByName}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 mt-0.5">{rev.summaryNotes}</p>
                      <div className="text-[10px] font-mono text-slate-400 mt-0.5">
                        {rev.scene.objects.length} Modules · Room {rev.scene.room.lengthMm}×{rev.scene.room.widthMm}×
                        {rev.scene.room.heightMm} mm
                      </div>
                    </div>
                    <button
                      onClick={() => handleRestoreRevision(rev)}
                      disabled={loading}
                      className="flex items-center gap-1 px-3 py-1.5 rounded-md border border-slate-300 hover:bg-slate-50 text-slate-800 font-semibold"
                    >
                      <RotateCcw className="w-3.5 h-3.5" /> Restore
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
