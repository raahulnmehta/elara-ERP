import React, { useState } from 'react';
import {
  Palette,
  Plus,
  Search,
  ExternalLink,
  CheckCircle,
  FileText,
  Layers,
  FolderGit2,
  Lock,
  GitBranch,
  Clock,
  Sparkles,
  AlertTriangle,
  History,
  Check,
  Building2,
  Image as ImageIcon,
} from 'lucide-react';
import { DesignProject, DesignRevision, Store, Lead, Customer, Employee } from '../../types/erp';
import { AppUser } from '../../types/auth';
import { formatDate } from '../../utils/formatters';
import { StatusBadge, Modal } from '../common/UIComponents';
import {
  saveDesignProject,
  createDesignRevision,
  approveDesignRevision,
} from '../../services/erpDataService';
import { auth } from '../../firebase/config';

interface DesignViewProps {
  designProjects: DesignProject[];
  stores: Store[];
  leads?: Lead[];
  customers?: Customer[];
  employees?: Employee[];
  currentUser?: AppUser | null;
  selectedStoreId: string;
  onOpen3DStudio?: () => void;
}

export function DesignView({
  designProjects,
  stores,
  leads = [],
  customers = [],
  employees = [],
  currentUser,
  selectedStoreId,
  onOpen3DStudio,
}: DesignViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [phaseFilter, setPhaseFilter] = useState('all');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingDesign, setEditingDesign] = useState<DesignProject | null>(null);
  const [inspectingDesign, setInspectingDesign] = useState<DesignProject | null>(null);
  const [isRevisionModalOpen, setIsRevisionModalOpen] = useState(false);

  // Form states
  const [projectName, setProjectName] = useState('');
  const [leadOrClientName, setLeadOrClientName] = useState('');
  const [roomOrArea, setRoomOrArea] = useState('Modular Island Kitchen & Utility');
  const [designBrief, setDesignBrief] = useState(
    'Contemporary open-layout Italian kitchen with handle-less acrylic shutters, quartz waterfall edge, integrated breakfast counter, and dedicated pantry pull-outs.'
  );
  const [designerId, setDesignerId] = useState('');
  const [designerName, setDesignerName] = useState('Tanvi Saxena (Senior Architect)');
  const [storeId, setStoreId] = useState(selectedStoreId !== 'all' ? selectedStoreId : stores[0]?.id || '');
  const [currentPhase, setCurrentPhase] = useState<DesignProject['currentPhase']>('concept_moodboard');
  const [referenceImagesInput, setReferenceImagesInput] = useState(
    'https://images.unsplash.com/photo-1556911220-e15b29be8c8f?auto=format&fit=crop&w=800&q=80\nhttps://images.unsplash.com/photo-1507652313519-d4e9174996dd?auto=format&fit=crop&w=800&q=80'
  );
  const [drawingsInput, setDrawingsInput] = useState(
    'https://drive.google.com/drive/folders/elara_cad_floorplans'
  );
  const [driveFolderUrl, setDriveFolderUrl] = useState('https://drive.google.com/drive/folders/elara_cad_renders');
  const [notes, setNotes] = useState('');
  const [customerFeedback, setCustomerFeedback] = useState('');

  // Client Approval state
  const [isApprovalModalOpen, setIsApprovalModalOpen] = useState(false);
  const [approvalFeedback, setApprovalFeedback] = useState('');
  const [isApproving, setIsApproving] = useState(false);

  // Revision creation state
  const [revisionRoomOrArea, setRevisionRoomOrArea] = useState('');
  const [revisionBrief, setRevisionBrief] = useState('');
  const [revisionNotes, setRevisionNotes] = useState('');
  const [isCreatingRev, setIsCreatingRev] = useState(false);

  const [isSaving, setIsSaving] = useState(false);

  const filtered = designProjects.filter((d) => {
    if (selectedStoreId !== 'all' && d.storeId !== selectedStoreId) return false;
    if (phaseFilter !== 'all' && d.currentPhase !== phaseFilter) return false;
    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      const matchProject = d.projectName.toLowerCase().includes(q);
      const matchClient = d.leadOrClientName.toLowerCase().includes(q);
      const matchRoom = (d.roomOrArea || '').toLowerCase().includes(q);
      if (!matchProject && !matchClient && !matchRoom) return false;
    }
    return true;
  });

  const openCreateModal = () => {
    setEditingDesign(null);
    setProjectName('');
    setLeadOrClientName('');
    setRoomOrArea('Modular Island Kitchen & Utility');
    setDesignBrief(
      'Contemporary open-layout Italian kitchen with handle-less acrylic shutters, quartz waterfall edge, integrated breakfast counter, and dedicated pantry pull-outs.'
    );
    setDesignerName('Tanvi Saxena (Senior Architect)');
    setStoreId(selectedStoreId !== 'all' ? selectedStoreId : stores[0]?.id || '');
    setCurrentPhase('concept_moodboard');
    setReferenceImagesInput(
      'https://images.unsplash.com/photo-1556911220-e15b29be8c8f?auto=format&fit=crop&w=800&q=80'
    );
    setDrawingsInput('https://drive.google.com/drive/folders/elara_cad_floorplans');
    setDriveFolderUrl('https://drive.google.com/drive/folders/elara_cad_renders');
    setNotes('');
    setCustomerFeedback('');
    setIsModalOpen(true);
  };

  const openEditModal = (d: DesignProject) => {
    setEditingDesign(d);
    setProjectName(d.projectName);
    setLeadOrClientName(d.leadOrClientName);
    setRoomOrArea(d.roomOrArea || 'Interior Space');
    setDesignBrief(d.designBrief || '');
    setDesignerId(d.designerId || '');
    setDesignerName(d.designerName);
    setStoreId(d.storeId);
    setCurrentPhase(d.currentPhase);
    setReferenceImagesInput((d.referenceImageUrls || []).join('\n'));
    setDrawingsInput((d.drawingUrls || []).join('\n'));
    setDriveFolderUrl(d.driveFolderUrl || '');
    setNotes(d.notes || '');
    setCustomerFeedback(d.customerFeedback || '');
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectName.trim() || !storeId) {
      alert('Project Title and Experience Centre are required.');
      return;
    }

    // Protection rule: Check if editing an approved project
    if (editingDesign && (editingDesign.clientApproved || editingDesign.approvalStatus === 'approved')) {
      alert(
        'Protected Invariant: This design revision is formally approved and locked. To introduce architectural changes, click "Create New Revision (Rev N+1)" to preserve audit history.'
      );
      return;
    }

    setIsSaving(true);
    try {
      const now = new Date().toISOString();
      const userEmail = auth.currentUser?.email || 'design@elaraliving.in';
      const refImages = referenceImagesInput.split('\n').map((s) => s.trim()).filter(Boolean);
      const dwgLinks = drawingsInput.split('\n').map((s) => s.trim()).filter(Boolean);

      if (editingDesign) {
        const updated: DesignProject = {
          ...editingDesign,
          projectName: projectName.trim(),
          leadOrClientName: leadOrClientName.trim() || 'Client Inquiry',
          roomOrArea: roomOrArea.trim(),
          designBrief: designBrief.trim() || undefined,
          designerId: designerId || undefined,
          designerName: designerName.trim(),
          storeId,
          currentPhase,
          referenceImageUrls: refImages,
          drawingUrls: dwgLinks,
          driveFolderUrl: driveFolderUrl.trim() || undefined,
          notes: notes.trim() || undefined,
          customerFeedback: customerFeedback.trim() || undefined,
          updatedAt: now,
        };
        await saveDesignProject(updated, false);
      } else {
        const dpNum = Math.floor(1000 + Math.random() * 9000);
        const newDesign: DesignProject = {
          id: `design_${Date.now()}`,
          projectCode: `DP-${new Date().getFullYear()}-${dpNum}`,
          projectName: projectName.trim(),
          leadOrClientName: leadOrClientName.trim() || 'Client Inquiry',
          roomOrArea: roomOrArea.trim(),
          designBrief: designBrief.trim() || undefined,
          designerId: designerId || undefined,
          designerName: designerName.trim(),
          storeId,
          currentPhase,
          version: 'v1.0',
          currentRevisionNumber: 1,
          revisions: [],
          referenceImageUrls: refImages,
          drawingUrls: dwgLinks,
          driveFolderUrl: driveFolderUrl.trim() || undefined,
          notes: notes.trim() || undefined,
          approvalStatus: 'in_review',
          clientApproved: false,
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

  // Create New Immutable Revision (Rev N+1)
  const handleCreateNewRevision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inspectingDesign) return;

    setIsCreatingRev(true);
    try {
      const userEmail = auth.currentUser?.email || 'designer@elaraliving.in';
      const updated = await createDesignRevision(
        inspectingDesign,
        {
          roomOrArea: revisionRoomOrArea.trim() || inspectingDesign.roomOrArea,
          designBrief: revisionBrief.trim() || inspectingDesign.designBrief,
          notes: revisionNotes.trim() || undefined,
        },
        userEmail
      );
      setInspectingDesign(updated);
      setIsRevisionModalOpen(false);
      alert(`Success! Created new design revision ${updated.version}. The previous approved revision is locked in history.`);
    } catch (err: any) {
      alert(`Error creating revision: ${err.message}`);
    } finally {
      setIsCreatingRev(false);
    }
  };

  // Formal Client Approval Sign-off
  const handleFormalApproval = async () => {
    if (!inspectingDesign) return;
    setIsApproving(true);
    try {
      const userEmail = auth.currentUser?.email || 'admin@elaraliving.in';
      await approveDesignRevision(inspectingDesign.id, userEmail, approvalFeedback.trim());
      setIsApprovalModalOpen(false);
      setInspectingDesign({
        ...inspectingDesign,
        clientApproved: true,
        approvalStatus: 'approved',
        approvalDate: new Date().toISOString(),
        customerFeedback: approvalFeedback || 'Approved by client.',
      });
      alert('Formal client sign-off recorded! Revision is now permanently locked.');
    } catch (err: any) {
      alert(`Approval error: ${err.message}`);
    } finally {
      setIsApproving(false);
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

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          {onOpen3DStudio && (
            <button
              onClick={onOpen3DStudio}
              className="flex items-center justify-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-amber-400 font-bold text-xs rounded-lg transition-colors shadow-xs cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>Open 3D Design Studio</span>
            </button>
          )}
          <button
            onClick={openCreateModal}
            className="flex items-center justify-center gap-1.5 px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-lg transition-colors shadow-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New Design Project</span>
          </button>
        </div>
      </div>

      {/* Grid of Design Projects */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.length === 0 ? (
          <div className="col-span-full bg-white p-12 text-center text-slate-400 rounded-xl border border-slate-200 text-xs">
            No design projects created yet. Click &quot;New Design Project&quot; to initialize 3D renders, space plans and briefs.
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
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] font-mono font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-sm">
                        {d.version || 'v1.0'}
                      </span>
                      {d.projectCode && (
                        <span className="text-[10px] font-mono text-slate-400">{d.projectCode}</span>
                      )}
                    </div>
                    <h4 className="font-bold text-sm text-slate-900 mt-2">{d.projectName}</h4>
                    <p className="text-xs text-amber-900 font-medium mt-0.5">{d.roomOrArea || 'Interior Area'}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">Client: {d.leadOrClientName}</p>
                  </div>

                  {d.clientApproved || d.approvalStatus === 'approved' ? (
                    <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full text-[11px] font-semibold flex items-center gap-1">
                      <CheckCircle className="w-3 h-3" />
                      <span>Approved</span>
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 bg-blue-50 text-blue-700 border border-blue-200 rounded-full text-[11px] font-medium">
                      In Review
                    </span>
                  )}
                </div>

                <div className="mt-3 p-3 bg-slate-50 rounded-lg border border-slate-200/60 text-xs space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Current Phase:</span>
                    <span className="font-semibold text-slate-800">{phaseLabels[d.currentPhase]}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Lead Architect:</span>
                    <span className="text-slate-700">{d.designerName}</span>
                  </div>
                  <div className="flex justify-between text-[11px]">
                    <span className="text-slate-500">Revision History:</span>
                    <span className="text-amber-800 font-semibold font-mono">
                      {(d.revisions?.length || 0) + 1} Versions
                    </span>
                  </div>
                </div>

                {d.designBrief && (
                  <p className="text-[11px] text-slate-600 mt-2.5 line-clamp-2 leading-relaxed">
                    {d.designBrief}
                  </p>
                )}
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                <button
                  onClick={() => setInspectingDesign(d)}
                  className="flex items-center gap-1 text-amber-800 hover:text-amber-900 font-semibold text-[11px] cursor-pointer"
                >
                  <History className="w-3.5 h-3.5" />
                  <span>Dossier &amp; Revisions</span>
                </button>

                <div className="flex items-center gap-1">
                  {d.clientApproved || d.approvalStatus === 'approved' ? (
                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 font-medium">
                      <Lock className="w-3 h-3 text-slate-400" />
                      <span>Locked</span>
                    </span>
                  ) : (
                    <button
                      onClick={() => openEditModal(d)}
                      className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-md font-medium text-[11px] transition-colors cursor-pointer"
                    >
                      Edit Stage
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Inspect Design Dossier & Revision History Modal */}
      {inspectingDesign && (
        <Modal
          isOpen={Boolean(inspectingDesign)}
          onClose={() => setInspectingDesign(null)}
          title={`Design Project Workspace - ${inspectingDesign.projectName}`}
          subtitle={`Current Revision: ${inspectingDesign.version} | Lead Architect: ${inspectingDesign.designerName}`}
          maxWidth="max-w-4xl"
        >
          <div className="space-y-5 text-xs text-slate-700">
            {/* Header Status Banner */}
            <div className="p-4 bg-slate-900 text-white rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div>
                <span className="text-[10px] font-mono text-amber-400 font-bold uppercase tracking-wider block">
                  {inspectingDesign.roomOrArea}
                </span>
                <h3 className="text-lg font-serif font-bold text-white mt-0.5">{inspectingDesign.projectName}</h3>
                <p className="text-xs text-slate-300 mt-1">Client: {inspectingDesign.leadOrClientName}</p>
              </div>

              <div className="flex items-center gap-2">
                {inspectingDesign.clientApproved || inspectingDesign.approvalStatus === 'approved' ? (
                  <div className="flex items-center gap-2">
                    <span className="px-3 py-1 bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 rounded-lg text-xs font-bold flex items-center gap-1.5">
                      <CheckCircle className="w-4 h-4 text-emerald-400" />
                      <span>Approved Revision ({inspectingDesign.version})</span>
                    </span>
                    <button
                      onClick={() => {
                        setRevisionRoomOrArea(inspectingDesign.roomOrArea);
                        setRevisionBrief(inspectingDesign.designBrief || '');
                        setRevisionNotes('');
                        setIsRevisionModalOpen(true);
                      }}
                      className="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
                    >
                      <GitBranch className="w-3.5 h-3.5" />
                      <span>Create New Revision</span>
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => {
                      setApprovalFeedback('');
                      setIsApprovalModalOpen(true);
                    }}
                    className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    <Check className="w-4 h-4" />
                    <span>Formal Client Sign-Off</span>
                  </button>
                )}
              </div>
            </div>

            {/* Design Brief & Specification */}
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200/80 space-y-2">
              <span className="text-xs font-bold text-slate-900 uppercase tracking-wider block">
                Architectural Design Brief
              </span>
              <p className="text-slate-700 leading-relaxed text-xs">
                {inspectingDesign.designBrief || 'No detailed design brief specified.'}
              </p>
              {inspectingDesign.customerFeedback && (
                <div className="mt-2 p-2.5 bg-amber-50 rounded-lg border border-amber-200/60 text-[11px] text-amber-900">
                  <span className="font-semibold block mb-0.5">Recorded Client Feedback:</span>
                  &quot;{inspectingDesign.customerFeedback}&quot;
                </div>
              )}
            </div>

            {/* Asset Links & External CAD Folders */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 bg-white border border-slate-200 rounded-xl space-y-1">
                <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Google Drive Team Folder:</span>
                {inspectingDesign.driveFolderUrl ? (
                  <a
                    href={inspectingDesign.driveFolderUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-amber-800 hover:text-amber-900 font-semibold underline flex items-center gap-1"
                  >
                    <span>Open 3D Renders &amp; Production CAD</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                ) : (
                  <span className="text-slate-400 text-[11px]">No Drive folder linked</span>
                )}
              </div>

              <div className="p-3 bg-white border border-slate-200 rounded-xl space-y-1">
                <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Design Owner:</span>
                <span className="font-semibold text-slate-800">{inspectingDesign.designerName}</span>
              </div>
            </div>

            {/* Reference Images Gallery */}
            {(inspectingDesign.referenceImageUrls || []).length > 0 && (
              <div>
                <span className="text-xs font-bold text-slate-900 uppercase tracking-wider block mb-2 flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5 text-amber-600" />
                  <span>Inspiration &amp; Reference Visuals</span>
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {(inspectingDesign.referenceImageUrls || []).map((url, i) => (
                    <div key={i} className="aspect-video rounded-lg overflow-hidden border border-slate-200 bg-slate-100">
                      <img src={url} alt={`Ref ${i + 1}`} className="w-full h-full object-cover" />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Permanent Immutable Revision History */}
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200/90 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5 text-amber-600" />
                  <span>Audit-Locked Version History</span>
                </span>
                <span className="text-[10px] text-slate-500 font-mono">
                  {inspectingDesign.revisions?.length || 0} Archived Revisions
                </span>
              </div>

              <div className="space-y-2">
                {/* Active current revision */}
                <div className="p-3 bg-white rounded-lg border-2 border-amber-400/60 shadow-xs flex items-start justify-between gap-3 text-xs">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 bg-amber-500 text-slate-950 font-mono font-bold rounded text-[10px]">
                        CURRENT ({inspectingDesign.version})
                      </span>
                      <span className="font-bold text-slate-900">{inspectingDesign.roomOrArea}</span>
                    </div>
                    <p className="text-[11px] text-slate-600 mt-1">{inspectingDesign.designBrief}</p>
                  </div>
                  <span className="text-[10px] text-slate-400 font-mono shrink-0">
                    {formatDate(inspectingDesign.updatedAt || inspectingDesign.createdAt)}
                  </span>
                </div>

                {/* Archived previous revisions */}
                {(inspectingDesign.revisions || []).map((rev, idx) => (
                  <div
                    key={idx}
                    className="p-3 bg-white rounded-lg border border-slate-200 text-xs flex items-start justify-between gap-3 opacity-80"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 bg-slate-100 text-slate-700 font-mono font-bold rounded text-[10px]">
                          {rev.revisionLabel}
                        </span>
                        <span className="font-semibold text-slate-800">{rev.roomOrArea}</span>
                        {rev.approvalStatus === 'approved' && (
                          <span className="text-[10px] text-emerald-700 font-bold bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-200">
                            Approved Sign-off
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 mt-1">{rev.designBrief}</p>
                      {rev.customerFeedback && (
                        <p className="text-[10px] text-amber-800 mt-0.5 italic">&quot;{rev.customerFeedback}&quot;</p>
                      )}
                    </div>
                    <span className="text-[10px] text-slate-400 font-mono shrink-0">
                      {formatDate(rev.createdAt)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-slate-200">
              <button
                onClick={() => setInspectingDesign(null)}
                className="px-4 py-2 bg-slate-900 text-white rounded-lg text-xs font-bold hover:bg-slate-800 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Formal Client Approval Modal */}
      {isApprovalModalOpen && inspectingDesign && (
        <Modal
          isOpen={isApprovalModalOpen}
          onClose={() => setIsApprovalModalOpen(false)}
          title={`Formal Client Sign-Off - ${inspectingDesign.version}`}
          subtitle="Locks 3D visuals, space planning drawings and triggers factory production procurement."
        >
          <div className="space-y-4 text-xs">
            <div className="p-3 bg-amber-50 rounded-lg border border-amber-200 text-amber-900 space-y-1">
              <div className="font-bold flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-amber-600" />
                <span>Immutable Version Policy</span>
              </div>
              <p className="text-[11px] leading-relaxed">
                Approving revision <strong className="font-mono">{inspectingDesign.version}</strong> locks all specifications. Subsequent architectural adjustments will strictly require initializing Revision {inspectingDesign.currentRevisionNumber + 1}.0.
              </p>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Client Formal Remarks / Acceptance Confirmation *
              </label>
              <textarea
                rows={3}
                value={approvalFeedback}
                onChange={(e) => setApprovalFeedback(e.target.value)}
                placeholder="Client confirmed 3D render approval via showroom presentation. Acrylic color code Champagne 804 accepted."
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setIsApprovalModalOpen(false)}
                className="px-4 py-2 border border-slate-300 rounded-lg text-slate-700 text-xs hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleFormalApproval}
                disabled={isApproving}
                className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-lg transition-colors cursor-pointer"
              >
                {isApproving ? 'Locking Sign-Off...' : 'Confirm Client Sign-Off'}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Create New Revision (Rev N+1) Modal */}
      {isRevisionModalOpen && inspectingDesign && (
        <Modal
          isOpen={isRevisionModalOpen}
          onClose={() => setIsRevisionModalOpen(false)}
          title={`Create Design Revision - v${inspectingDesign.currentRevisionNumber + 1}.0`}
          subtitle={`Clones approved specifications from ${inspectingDesign.version} while preserving audit trail.`}
        >
          <form onSubmit={handleCreateNewRevision} className="space-y-4 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Room or Area *</label>
              <input
                type="text"
                required
                value={revisionRoomOrArea}
                onChange={(e) => setRevisionRoomOrArea(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Updated Design Brief *</label>
              <textarea
                required
                rows={3}
                value={revisionBrief}
                onChange={(e) => setRevisionBrief(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Revision Trigger / Client Notes</label>
              <textarea
                rows={2}
                value={revisionNotes}
                onChange={(e) => setRevisionNotes(e.target.value)}
                placeholder="Client requested expanding breakfast counter to 1200mm width..."
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setIsRevisionModalOpen(false)}
                className="px-4 py-2 border border-slate-300 rounded-lg text-slate-700 text-xs hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isCreatingRev}
                className="px-5 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-lg transition-colors cursor-pointer"
              >
                {isCreatingRev ? 'Branching Revision...' : `Initialize v${inspectingDesign.currentRevisionNumber + 1}.0`}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* New Project / Edit Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingDesign ? 'Edit Design Workspace' : 'Initialize Architectural Design Project'}
        subtitle="Manage 3D renders, space planning blueprints, and modular factory drawings."
        maxWidth="max-w-3xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Project Workspace Title *</label>
              <input
                type="text"
                required
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                placeholder="e.g. Sobha Villa - Luxury Island Kitchen & Walk-in"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Client Full Name *</label>
              <input
                type="text"
                required
                value={leadOrClientName}
                onChange={(e) => setLeadOrClientName(e.target.value)}
                placeholder="e.g. Alok Singhania"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Room or Area *</label>
              <input
                type="text"
                required
                value={roomOrArea}
                onChange={(e) => setRoomOrArea(e.target.value)}
                placeholder="e.g. Modular Island Kitchen, Master Wardrobe"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Experience Centre *</label>
              <select
                value={storeId}
                onChange={(e) => setStoreId(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
              >
                {stores.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.city})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Assigned Architect / Designer *</label>
              <input
                type="text"
                required
                value={designerName}
                onChange={(e) => setDesignerName(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Design Phase *</label>
              <select
                value={currentPhase}
                onChange={(e) => setCurrentPhase(e.target.value as any)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
              >
                <option value="concept_moodboard">1. Concept &amp; Moodboard</option>
                <option value="2d_space_plan">2. 2D Space Planning</option>
                <option value="3d_renders">3. 3D Photorealistic Renders</option>
                <option value="technical_drawings">4. Technical Working Drawings</option>
                <option value="client_signoff">5. Client Formal Sign-off</option>
                <option value="production_ready">6. Modular Factory CAD Ready</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">Google Drive Asset URL (Team CAD &amp; Renders)</label>
              <input
                type="url"
                value={driveFolderUrl}
                onChange={(e) => setDriveFolderUrl(e.target.value)}
                placeholder="https://drive.google.com/..."
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Architectural Design Brief</label>
            <textarea
              rows={3}
              value={designBrief}
              onChange={(e) => setDesignBrief(e.target.value)}
              placeholder="Specify cabinet shutter finishes, countertop profiles, lighting channels, Blum drawer configurations..."
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Reference Visual Image URLs (One per line)</label>
            <textarea
              rows={2}
              value={referenceImagesInput}
              onChange={(e) => setReferenceImagesInput(e.target.value)}
              placeholder="https://images.unsplash.com/..."
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg font-mono text-[11px]"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="px-4 py-2 border border-slate-300 text-slate-700 text-xs rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-lg transition-colors cursor-pointer"
            >
              {isSaving ? 'Saving...' : 'Save Design Project'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
