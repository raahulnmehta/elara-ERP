import React, { useState } from 'react';
import { Hammer, Search, Plus, CheckCircle, AlertTriangle, Clock, Calendar, CheckSquare } from 'lucide-react';
import { Project, Store, ProjectStage } from '../../types/erp';
import { formatDate } from '../../utils/formatters';
import { StatusBadge, Modal } from '../common/UIComponents';
import { saveProject } from '../../services/erpDataService';
import { auth } from '../../firebase/config';

interface ProjectsExecutionViewProps {
  projects: Project[];
  stores: Store[];
  selectedStoreId: string;
}

export function ProjectsExecutionView({ projects, stores, selectedStoreId }: ProjectsExecutionViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [stageFilter, setStageFilter] = useState('all');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);

  const [projectCode, setProjectCode] = useState('');
  const [title, setTitle] = useState('');
  const [clientName, setClientName] = useState('');
  const [storeId, setStoreId] = useState(selectedStoreId !== 'all' ? selectedStoreId : stores[0]?.id || '');
  const [projectManager, setProjectManager] = useState('Rohit Kulkarni (Execution PM)');
  const [siteSupervisor, setSiteSupervisor] = useState('Manoj Gowda (Site Supervisor)');
  const [currentStage, setCurrentStage] = useState<ProjectStage>('design_freeze');
  const [progressPercentage, setProgressPercentage] = useState(15);
  const [openSnags, setOpenSnags] = useState(0);
  const [targetCompletionDate, setTargetCompletionDate] = useState('');
  const [status, setStatus] = useState<Project['status']>('on_track');
  const [isSaving, setIsSaving] = useState(false);

  const stageLabels: Record<ProjectStage, { name: string; weight: number }> = {
    design_freeze: { name: '1. Design Freeze', weight: 15 },
    factory_procurement: { name: '2. Factory Material Procurement', weight: 30 },
    modular_manufacturing: { name: '3. CNC Modular Manufacturing', weight: 50 },
    delivered_to_site: { name: '4. Flat-pack Delivery to Site', weight: 65 },
    installation: { name: '5. Modular Installation & Alignment', weight: 85 },
    snagging: { name: '6. Quality Audit & Snagging', weight: 95 },
    handover_completed: { name: '7. Final Handover & Warranty Sign-off', weight: 100 },
  };

  const filtered = projects.filter((p) => {
    if (selectedStoreId !== 'all' && p.storeId !== selectedStoreId) return false;
    if (stageFilter !== 'all' && p.currentStage !== stageFilter) return false;
    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      const matchCode = p.projectCode.toLowerCase().includes(q);
      const matchTitle = p.title.toLowerCase().includes(q);
      const matchClient = p.clientName.toLowerCase().includes(q);
      if (!matchCode && !matchTitle && !matchClient) return false;
    }
    return true;
  });

  const openEditModal = (p: Project) => {
    setEditingProject(p);
    setProjectCode(p.projectCode);
    setTitle(p.title);
    setClientName(p.clientName);
    setStoreId(p.storeId);
    setProjectManager(p.projectManager);
    setSiteSupervisor(p.siteSupervisor);
    setCurrentStage(p.currentStage);
    setProgressPercentage(p.progressPercentage);
    setOpenSnags(p.openSnags);
    setTargetCompletionDate(p.targetCompletionDate);
    setStatus(p.status);
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !projectCode.trim() || !storeId) {
      alert('Title, Project Code and Store are required.');
      return;
    }

    setIsSaving(true);
    try {
      const now = new Date().toISOString();
      const userEmail = auth.currentUser?.email || 'pm@elaraliving.in';

      if (editingProject) {
        const updated: Project = {
          ...editingProject,
          title: title.trim(),
          projectManager: projectManager.trim(),
          siteSupervisor: siteSupervisor.trim(),
          currentStage,
          progressPercentage,
          openSnags,
          targetCompletionDate: targetCompletionDate || editingProject.targetCompletionDate,
          status,
          updatedAt: now,
        };
        await saveProject(updated, false);
      }
      setIsModalOpen(false);
    } catch (err: any) {
      alert(err.message);
    } finally {
      setIsSaving(false);
    }
  };

  const resolveSnag = async (p: Project) => {
    if (p.openSnags <= 0) return;
    try {
      const updated: Project = {
        ...p,
        openSnags: Math.max(0, p.openSnags - 1),
        updatedAt: new Date().toISOString(),
      };
      await saveProject(updated, false);
    } catch (err: any) {
      alert(err.message);
    }
  };

  return (
    <div className="space-y-4">
      {/* Filter Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
          <div className="relative min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by code, title, client..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden focus:border-amber-500"
            />
          </div>

          <select
            value={stageFilter}
            onChange={(e) => setStageFilter(e.target.value)}
            aria-label="Filter projects by stage"
            className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-hidden text-slate-700"
          >
            <option value="all">All Execution Stages</option>
            <option value="design_freeze">Design Freeze</option>
            <option value="factory_procurement">Material Procurement</option>
            <option value="modular_manufacturing">Modular Manufacturing</option>
            <option value="delivered_to_site">Delivered to Site</option>
            <option value="installation">Installation</option>
            <option value="snagging">Snagging &amp; QA</option>
            <option value="handover_completed">Handover Completed</option>
          </select>
        </div>
      </div>

      {/* Projects List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.length === 0 ? (
          <div className="col-span-full bg-white p-12 text-center text-slate-400 rounded-xl border border-slate-200 text-xs">
            No projects in execution currently. Once a quotation is converted into a booking, an execution project initializes automatically.
          </div>
        ) : (
          filtered.map((p) => (
            <div
              key={p.id}
              className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-xs hover:border-slate-300 transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between">
                  <div>
                    <span className="font-mono font-bold text-xs bg-slate-100 text-slate-800 px-2.5 py-0.5 rounded-sm">
                      {p.projectCode}
                    </span>
                    <h4 className="font-bold text-sm text-slate-900 mt-2">{p.title}</h4>
                    <p className="text-xs text-slate-500">Client: {p.clientName}</p>
                  </div>
                  <StatusBadge status={p.status} />
                </div>

                {/* Progress Bar */}
                <div className="mt-4 space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold text-slate-700">{stageLabels[p.currentStage]?.name}</span>
                    <span className="font-mono font-bold text-slate-900">{p.progressPercentage}%</span>
                  </div>
                  <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        p.status === 'delayed' ? 'bg-rose-500' : 'bg-amber-500'
                      }`}
                      style={{ width: `${p.progressPercentage}%` }}
                    />
                  </div>
                </div>

                {/* Supervisors & Handover */}
                <div className="mt-4 p-3 bg-slate-50 rounded-lg border border-slate-200/60 text-xs space-y-1">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Project Manager:</span>
                    <span className="font-medium text-slate-800">{p.projectManager}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Site Supervisor:</span>
                    <span className="text-slate-700">{p.siteSupervisor}</span>
                  </div>
                  <div className="flex justify-between font-mono">
                    <span className="text-slate-500 font-sans">Target Handover:</span>
                    <span className="font-semibold text-slate-900">{formatDate(p.targetCompletionDate)}</span>
                  </div>
                </div>

                {/* Snag List */}
                <div className="mt-3 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-1.5">
                    <AlertTriangle className={`w-3.5 h-3.5 ${p.openSnags > 0 ? 'text-amber-600' : 'text-slate-400'}`} />
                    <span className="text-slate-600">
                      Open Snags: <strong className={p.openSnags > 0 ? 'text-amber-700 font-mono' : 'text-slate-500'}>{p.openSnags}</strong>
                    </span>
                  </div>
                  {p.openSnags > 0 && (
                    <button
                      onClick={() => resolveSnag(p)}
                      className="text-[11px] font-semibold text-emerald-700 hover:text-emerald-800"
                    >
                      ✓ Resolve Snag Item
                    </button>
                  )}
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-end">
                <button
                  onClick={() => openEditModal(p)}
                  className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold transition-colors"
                >
                  Update Milestone
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Modal */}
      {editingProject && (
        <Modal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          title={`Update Execution Milestone - ${editingProject.projectCode}`}
          subtitle="Record site progress, factory dispatch or resolve snags."
        >
          <form onSubmit={handleSave} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Execution Stage *</label>
              <select
                value={currentStage}
                onChange={(e) => {
                  const stage = e.target.value as ProjectStage;
                  setCurrentStage(stage);
                  setProgressPercentage(stageLabels[stage]?.weight || 50);
                }}
                aria-label="Execution stage selection"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
              >
                <option value="design_freeze">1. Design Freeze</option>
                <option value="factory_procurement">2. Factory Material Procurement</option>
                <option value="modular_manufacturing">3. CNC Modular Manufacturing</option>
                <option value="delivered_to_site">4. Flat-pack Delivery to Site</option>
                <option value="installation">5. Modular Installation &amp; Alignment</option>
                <option value="snagging">6. Quality Audit &amp; Snagging</option>
                <option value="handover_completed">7. Final Handover &amp; Warranty Sign-off</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Progress Percentage (%)</label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={progressPercentage}
                  onChange={(e) => setProgressPercentage(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Open Snags Count</label>
                <input
                  type="number"
                  min="0"
                  value={openSnags}
                  onChange={(e) => setOpenSnags(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Project Manager</label>
                <input
                  type="text"
                  value={projectManager}
                  onChange={(e) => setProjectManager(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Site Supervisor</label>
                <input
                  type="text"
                  value={siteSupervisor}
                  onChange={(e) => setSiteSupervisor(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Site Health Status</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as any)}
                  aria-label="Site health status selection"
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
                >
                  <option value="on_track">On Track</option>
                  <option value="delayed">Delayed</option>
                  <option value="critical">Critical Attention Needed</option>
                  <option value="completed">Completed Handover</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Target Completion Date</label>
                <input
                  type="date"
                  value={targetCompletionDate ? targetCompletionDate.split('T')[0] : ''}
                  onChange={(e) => setTargetCompletionDate(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden"
                />
              </div>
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
                {isSaving ? 'Updating...' : 'Save Milestone'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
