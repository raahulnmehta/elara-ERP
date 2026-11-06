import React, { useState } from 'react';
import { Palette, Plus, Search, ExternalLink, CheckCircle, FileText, Layers, FolderGit2 } from 'lucide-react';
import { DesignProject, Store } from '../../types/erp';
import { formatDate } from '../../utils/formatters';
import { StatusBadge, Modal } from '../common/UIComponents';
import { saveDesignProject } from '../../services/erpDataService';
import { auth } from '../../firebase/config';

interface DesignViewProps {
  designProjects: DesignProject[];
  stores: Store[];
  selectedStoreId: string;
}

export function DesignView({ designProjects, stores, selectedStoreId }: DesignViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [phaseFilter, setPhaseFilter] = useState('all');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingDesign, setEditingDesign] = useState<DesignProject | null>(null);

  const [projectName, setProjectName] = useState('');
  const [leadOrClientName, setLeadOrClientName] = useState('');
  const [designerName, setDesignerName] = useState('Tanvi Saxena (Senior Architect)');
  const [storeId, setStoreId] = useState(selectedStoreId !== 'all' ? selectedStoreId : stores[0]?.id || '');
  const [currentPhase, setCurrentPhase] = useState<DesignProject['currentPhase']>('concept_moodboard');
  const [version, setVersion] = useState('v1.0');
  const [driveFolderUrl, setDriveFolderUrl] = useState('https://drive.google.com/drive/folders/elara_cad_renders');
  const [notes, setNotes] = useState('');
  const [clientApproved, setClientApproved] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const filtered = designProjects.filter((d) => {
    if (selectedStoreId !== 'all' && d.storeId !== selectedStoreId) return false;
    if (phaseFilter !== 'all' && d.currentPhase !== phaseFilter) return false;
    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      const matchProject = d.projectName.toLowerCase().includes(q);
      const matchClient = d.leadOrClientName.toLowerCase().includes(q);
      if (!matchProject && !matchClient) return false;
    }
    return true;
  });

  const openCreateModal = () => {
    setEditingDesign(null);
    setProjectName('');
    setLeadOrClientName('');
    setDesignerName('Tanvi Saxena (Senior Architect)');
    setStoreId(selectedStoreId !== 'all' ? selectedStoreId : stores[0]?.id || '');
    setCurrentPhase('concept_moodboard');
    setVersion('v1.0');
    setDriveFolderUrl('https://drive.google.com/drive/folders/elara_cad_renders');
    setNotes('');
    setClientApproved(false);
    setIsModalOpen(true);
  };

  const openEditModal = (d: DesignProject) => {
    setEditingDesign(d);
    setProjectName(d.projectName);
    setLeadOrClientName(d.leadOrClientName);
    setDesignerName(d.designerName);
    setStoreId(d.storeId);
    setCurrentPhase(d.currentPhase);
    setVersion(d.version);
    setDriveFolderUrl(d.driveFolderUrl || '');
    setNotes(d.notes || '');
    setClientApproved(d.clientApproved);
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectName.trim() || !storeId) {
      alert('Project Title and Experience Centre are required.');
      return;
    }

    setIsSaving(true);
    try {
      const now = new Date().toISOString();
      const userEmail = auth.currentUser?.email || 'design@elaraliving.in';

      if (editingDesign) {
        const updated: DesignProject = {
          ...editingDesign,
          projectName: projectName.trim(),
          leadOrClientName: leadOrClientName.trim() || 'Client Inquiry',
          designerName: designerName.trim(),
          storeId,
          currentPhase,
          version,
          driveFolderUrl: driveFolderUrl.trim() || undefined,
          notes: notes.trim() || undefined,
          clientApproved,
          clientApprovedAt: clientApproved ? now : undefined,
          updatedAt: now,
        };
        await saveDesignProject(updated, false);
      } else {
        const newDesign: DesignProject = {
          id: `design_${Date.now()}`,
          projectName: projectName.trim(),
          leadOrClientName: leadOrClientName.trim() || 'Client Inquiry',
          designerName: designerName.trim(),
          storeId,
          currentPhase,
          version,
          driveFolderUrl: driveFolderUrl.trim() || undefined,
          notes: notes.trim() || undefined,
          clientApproved,
          createdAt: now,
          updatedAt: now,
          createdBy: userEmail,
        };
        await saveDesignProject(newDesign, true);
      }
      setIsModalOpen(false);
    } catch (err: any) {
      alert(err.message);
    } finally {
      setIsSaving(false);
    }
  };

  const phaseLabels: Record<DesignProject['currentPhase'], string> = {
    concept_moodboard: '1. Concept & Moodboard',
    '2d_space_plan': '2. 2D Space Planning',
    '3d_renders': '3. 3D Photorealistic Renders',
    technical_drawings: '4. Working Drawings & BOQ',
    client_signoff: '5. Client Formal Sign-off',
    production_ready: '6. Modular Factory CAD Ready',
  };

  return (
    <div className="space-y-4">
      {/* Top Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
          <div className="relative min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search design project or client..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden focus:border-amber-500"
            />
          </div>

          <select
            value={phaseFilter}
            onChange={(e) => setPhaseFilter(e.target.value)}
            aria-label="Filter design projects by phase"
            className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-hidden text-slate-700"
          >
            <option value="all">All Design Phases</option>
            <option value="concept_moodboard">Concept Moodboard</option>
            <option value="2d_space_plan">2D Space Planning</option>
            <option value="3d_renders">3D Photorealistic Renders</option>
            <option value="technical_drawings">Technical Working Drawings</option>
            <option value="client_signoff">Client Sign-off</option>
            <option value="production_ready">Production Ready</option>
          </select>
        </div>

        <button
          onClick={openCreateModal}
          className="w-full sm:w-auto flex items-center justify-center gap-1.5 px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-lg transition-colors shadow-xs"
        >
          <Plus className="w-4 h-4" />
          <span>New Design Workspace</span>
        </button>
      </div>

      {/* Grid of Design Projects */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.length === 0 ? (
          <div className="col-span-full bg-white p-12 text-center text-slate-400 rounded-xl border border-slate-200 text-xs">
            No design workspaces created yet. Click &quot;New Design Workspace&quot; to initialize 3D renders and drawing versions.
          </div>
        ) : (
          filtered.map((d) => (
            <div
              key={d.id}
              className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-xs hover:border-slate-300 transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-[10px] font-mono font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-sm">
                      {d.version}
                    </span>
                    <h4 className="font-bold text-sm text-slate-900 mt-2">{d.projectName}</h4>
                    <p className="text-xs text-slate-500 mt-0.5">Client: {d.leadOrClientName}</p>
                  </div>
                  {d.clientApproved ? (
                    <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full text-[11px] font-medium flex items-center gap-1">
                      <CheckCircle className="w-3 h-3" />
                      <span>Approved</span>
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 bg-blue-50 text-blue-700 border border-blue-200 rounded-full text-[11px] font-medium">
                      In Review
                    </span>
                  )}
                </div>

                <div className="mt-4 p-3 bg-slate-50 rounded-lg border border-slate-200/60 text-xs space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Current Phase:</span>
                    <span className="font-semibold text-slate-800">{phaseLabels[d.currentPhase]}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Lead Architect:</span>
                    <span className="text-slate-700">{d.designerName}</span>
                  </div>
                </div>

                {d.notes && (
                  <p className="text-[11px] text-slate-600 mt-3 line-clamp-2 italic">
                    &quot;{d.notes}&quot;
                  </p>
                )}
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                {d.driveFolderUrl ? (
                  <a
                    href={d.driveFolderUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1 text-amber-700 hover:text-amber-800 font-semibold text-[11px]"
                  >
                    <span>Google Drive Assets</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                ) : (
                  <span className="text-slate-400 text-[11px]">No Drive Link</span>
                )}
                <button
                  onClick={() => openEditModal(d)}
                  className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-md font-medium text-[11px] transition-colors"
                >
                  Manage Stage
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingDesign ? 'Manage Design Project Stage' : 'New Architectural Design Workspace'}
        subtitle="Track 3D renders, modular cutting lists and client sign-offs."
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Project Workspace Title *</label>
              <input
                type="text"
                required
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                placeholder="e.g. Sobha Villa - Luxury Island Kitchen & Walk-in"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Client Name</label>
              <input
                type="text"
                value={leadOrClientName}
                onChange={(e) => setLeadOrClientName(e.target.value)}
                placeholder="e.g. Alok Singhania"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Assigned Architect / Designer *</label>
              <input
                type="text"
                required
                value={designerName}
                onChange={(e) => setDesignerName(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Experience Centre *</label>
              <select
                value={storeId}
                onChange={(e) => setStoreId(e.target.value)}
                aria-label="Experience centre selection for design project"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
              >
                {stores.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.city})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Current Design Phase *</label>
              <select
                value={currentPhase}
                onChange={(e) => setCurrentPhase(e.target.value as any)}
                aria-label="Design phase selection"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
              >
                <option value="concept_moodboard">1. Concept &amp; Moodboard</option>
                <option value="2d_space_plan">2. 2D Space Planning</option>
                <option value="3d_renders">3. 3D Photorealistic Renders</option>
                <option value="technical_drawings">4. Technical Working Drawings</option>
                <option value="client_signoff">5. Client Formal Sign-off</option>
                <option value="production_ready">6. Modular Factory CAD Ready</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Drawing Version</label>
              <input
                type="text"
                value={version}
                onChange={(e) => setVersion(e.target.value)}
                placeholder="v1.0 / v2.1"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Google Drive Asset URL (CAD / 3D Renders)</label>
              <input
                type="url"
                value={driveFolderUrl}
                onChange={(e) => setDriveFolderUrl(e.target.value)}
                placeholder="https://drive.google.com/..."
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
              />
            </div>
          </div>

          <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 flex items-center justify-between">
            <div>
              <span className="font-semibold text-xs text-slate-800 block">Client Formal Design Sign-Off</span>
              <span className="text-[11px] text-slate-500">Locks 3D renders and triggers factory procurement phase.</span>
            </div>
            <input
              type="checkbox"
              checked={clientApproved}
              onChange={(e) => setClientApproved(e.target.checked)}
              className="w-4 h-4 accent-amber-600 rounded-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Architectural / Material Revision Notes</label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Revised island counter depth to 900mm with waterfall quartz profile per client request..."
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="px-4 py-2 border border-slate-300 text-slate-700 text-xs rounded-lg hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-lg transition-colors"
            >
              {isSaving ? 'Updating...' : 'Save Design Workspace'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
