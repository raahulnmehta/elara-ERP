import React, { useState } from 'react';
import {
  Hammer,
  Search,
  Plus,
  CheckCircle,
  AlertTriangle,
  Clock,
  Calendar,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  MessageSquare,
  Image,
  Star,
  ShieldCheck,
  User,
  ArrowRight,
  ExternalLink,
  Layers,
  FileCheck,
  AlertCircle,
  Check,
} from 'lucide-react';
import { Project, ProjectMilestone, MilestoneKey, Store, Employee, HandoverFeedback } from '../../types/erp';
import { formatDate } from '../../utils/formatters';
import { StatusBadge, Modal } from '../common/UIComponents';
import {
  saveProject,
  updateProjectMilestone,
  recordProjectHandover,
  createDefaultProjectMilestones,
} from '../../services/erpDataService';
import { auth } from '../../firebase/config';

interface ProjectsExecutionViewProps {
  projects: Project[];
  stores: Store[];
  employees?: Employee[];
  selectedStoreId: string;
}

export function ProjectsExecutionView({
  projects,
  stores,
  employees = [],
  selectedStoreId,
}: ProjectsExecutionViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [stageFilter, setStageFilter] = useState('all');
  const [activeTab, setActiveTab] = useState<'board' | 'delays'>('board');
  const [expandedProjectId, setExpandedProjectId] = useState<string | null>(null);

  // Active Milestone Detail Drawer State
  const [activeMilestoneModal, setActiveMilestoneModal] = useState<{
    project: Project;
    milestone: ProjectMilestone;
  } | null>(null);
  const [milestoneStatus, setMilestoneStatus] = useState<ProjectMilestone['status']>('in_progress');
  const [milestoneOwner, setMilestoneOwner] = useState('');
  const [milestoneDueDate, setMilestoneDueDate] = useState('');
  const [newComment, setNewComment] = useState('');
  const [newPhotoUrl, setNewPhotoUrl] = useState('');
  const [isUpdatingMilestone, setIsUpdatingMilestone] = useState(false);

  // Handover Modal State
  const [handoverProject, setHandoverProject] = useState<Project | null>(null);
  const [handoverRating, setHandoverRating] = useState(5);
  const [customerComments, setCustomerComments] = useState('');
  const [signedBy, setSignedBy] = useState('');
  const [keysHandedOver, setKeysHandedOver] = useState(true);
  const [warrantyCardIssued, setWarrantyCardIssued] = useState(true);
  const [careGuideShared, setCareGuideShared] = useState(true);
  const [isSubmittingHandover, setIsSubmittingHandover] = useState(false);

  const todayStr = new Date().toISOString().split('T')[0];

  const filtered = projects.filter((p) => {
    if (selectedStoreId !== 'all' && p.storeId !== selectedStoreId) return false;
    if (stageFilter !== 'all' && p.currentStage !== stageFilter) return false;
    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      const matchCode = p.projectCode.toLowerCase().includes(q);
      const matchTitle = p.title.toLowerCase().includes(q);
      const matchClient = p.clientName.toLowerCase().includes(q);
      const matchPM = p.projectManager.toLowerCase().includes(q);
      if (!matchCode && !matchTitle && !matchClient && !matchPM) return false;
    }
    return true;
  });

  // Collect all overdue milestones across active projects
  const overdueMilestonesList: { project: Project; milestone: ProjectMilestone; daysOverdue: number }[] = [];
  projects.forEach((proj) => {
    if (proj.status === 'completed') return;
    const milestones = proj.milestones || [];
    milestones.forEach((ms) => {
      if (ms.status !== 'completed' && ms.dueDate && ms.dueDate < todayStr) {
        const msDate = new Date(ms.dueDate);
        const now = new Date(todayStr);
        const days = Math.max(1, Math.round((now.getTime() - msDate.getTime()) / 86400000));
        overdueMilestonesList.push({ project: proj, milestone: ms, daysOverdue: days });
      }
    });
  });

  const delayedProjects = filtered.filter((p) => p.status === 'delayed');

  const openMilestoneDrawer = (project: Project, milestone: ProjectMilestone) => {
    setActiveMilestoneModal({ project, milestone });
    setMilestoneStatus(milestone.status);
    setMilestoneOwner(milestone.ownerName || '');
    setMilestoneDueDate(milestone.dueDate || '');
    setNewComment('');
    setNewPhotoUrl('');
  };

  const handleSaveMilestoneUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMilestoneModal) return;

    setIsUpdatingMilestone(true);
    try {
      const userEmail = auth.currentUser?.email || 'pm@elaraliving.in';
      await updateProjectMilestone(
        activeMilestoneModal.project.id,
        activeMilestoneModal.milestone.milestoneKey,
        {
          status: milestoneStatus,
          ownerName: milestoneOwner,
          dueDate: milestoneDueDate,
          newComment: newComment.trim() || undefined,
          photoUrl: newPhotoUrl.trim() || undefined,
        },
        userEmail
      );

      setActiveMilestoneModal(null);
    } catch (err: any) {
      alert(`Error updating milestone: ${err.message}`);
    } finally {
      setIsUpdatingMilestone(false);
    }
  };

  const openHandoverModal = (project: Project) => {
    setHandoverProject(project);
    setHandoverRating(5);
    setCustomerComments('Exceptional modular kitchen finish and timely execution by Elara Living.');
    setSignedBy(project.clientName);
    setKeysHandedOver(true);
    setWarrantyCardIssued(true);
    setCareGuideShared(true);
  };

  const handleSaveHandover = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!handoverProject) return;

    setIsSubmittingHandover(true);
    try {
      const userEmail = auth.currentUser?.email || 'gm@elaraliving.in';
      const feedback: HandoverFeedback = {
        rating: handoverRating,
        customerComments: customerComments.trim(),
        signedBy: signedBy.trim() || handoverProject.clientName,
        signedAt: new Date().toISOString(),
        keysHandedOver,
        warrantyCardIssued,
        careGuideShared,
      };

      await recordProjectHandover(handoverProject.id, feedback, userEmail);
      setHandoverProject(null);
      alert(`Congratulations! Project ${handoverProject.projectCode} marked completed with 10-year warranty sign-off.`);
    } catch (err: any) {
      alert(`Handover failed: ${err.message}`);
    } finally {
      setIsSubmittingHandover(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Health KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs">
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">Active Execution Projects</span>
          <span className="text-xl font-bold font-mono text-slate-900 mt-1 block">
            {filtered.filter((p) => p.status !== 'completed').length} Sites Active
          </span>
          <span className="text-xs text-slate-400">Total sites undergoing execution</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs">
          <span className="text-[11px] font-bold text-emerald-600 uppercase tracking-wider block">Completed Handovers</span>
          <span className="text-xl font-bold font-mono text-emerald-700 mt-1 block">
            {filtered.filter((p) => p.status === 'completed').length} Completed
          </span>
          <span className="text-xs text-slate-400">10-year warranty certificates issued</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-rose-200 bg-rose-50/20 shadow-xs">
          <span className="text-[11px] font-bold text-rose-600 uppercase tracking-wider block flex items-center gap-1">
            <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
            <span>Delayed Projects</span>
          </span>
          <span className="text-xl font-bold font-mono text-rose-700 mt-1 block">{delayedProjects.length} Flagged</span>
          <span className="text-xs text-rose-600">Requires PM escalation</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-amber-200 bg-amber-50/20 shadow-xs">
          <span className="text-[11px] font-bold text-amber-700 uppercase tracking-wider block flex items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-amber-600" />
            <span>Overdue Milestones</span>
          </span>
          <span className="text-xl font-bold font-mono text-amber-800 mt-1 block">
            {overdueMilestonesList.length} Tasks
          </span>
          <span className="text-xs text-amber-600">Tasks past due date</span>
        </div>
      </div>

      {/* Overdue Milestones Alert Banner */}
      {overdueMilestonesList.length > 0 && (
        <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl space-y-2">
          <div className="flex items-center gap-2 text-rose-900 font-bold text-xs uppercase tracking-wider">
            <AlertCircle className="w-4 h-4 text-rose-600" />
            <span>Overdue Milestone Escalation Alert ({overdueMilestonesList.length} Tasks Past Target Date)</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
            {overdueMilestonesList.slice(0, 6).map((item, idx) => (
              <div
                key={idx}
                onClick={() => openMilestoneDrawer(item.project, item.milestone)}
                className="bg-white p-2.5 rounded-lg border border-rose-200 text-xs cursor-pointer hover:border-rose-400 transition-colors"
              >
                <div className="flex justify-between items-start">
                  <span className="font-mono font-bold text-slate-900">{item.project.projectCode}</span>
                  <span className="px-1.5 py-0.5 bg-rose-100 text-rose-800 rounded text-[10px] font-bold">
                    {item.daysOverdue}d Overdue
                  </span>
                </div>
                <div className="font-medium text-slate-800 mt-1">{item.milestone.title}</div>
                <div className="text-[11px] text-slate-500 mt-0.5">Owner: {item.milestone.ownerName}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tabs & Filter Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
          {/* View Tab Switcher */}
          <div className="flex bg-slate-100 p-0.5 rounded-lg text-xs font-semibold">
            <button
              onClick={() => setActiveTab('board')}
              className={`px-3 py-1.5 rounded-md transition-colors flex items-center gap-1.5 ${
                activeTab === 'board' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>11-Milestone Execution Board</span>
            </button>
            <button
              onClick={() => setActiveTab('delays')}
              className={`px-3 py-1.5 rounded-md transition-colors flex items-center gap-1.5 ${
                activeTab === 'delays' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5 text-rose-500" />
              <span>Delay Reports ({delayedProjects.length})</span>
            </button>
          </div>

          <div className="relative min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search project code, title, client..."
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

      {activeTab === 'board' && (
        <div className="space-y-4">
          {filtered.length === 0 ? (
            <div className="bg-white p-12 text-center text-slate-400 rounded-xl border border-slate-200 text-xs">
              No execution projects found. When a quotation is accepted and converted to booking, an 11-milestone project initializes automatically.
            </div>
          ) : (
            filtered.map((project) => {
              const milestones = project.milestones || createDefaultProjectMilestones(project.targetCompletionDate);
              const isExpanded = expandedProjectId === project.id || filtered.length === 1;
              const completedCount = milestones.filter((m) => m.status === 'completed').length;
              const hasDelayedMilestones = milestones.some((m) => m.status === 'delayed' || (m.status !== 'completed' && m.dueDate && m.dueDate < todayStr));

              return (
                <div
                  key={project.id}
                  className="bg-white rounded-xl border border-slate-200/90 shadow-xs overflow-hidden transition-all hover:border-slate-300"
                >
                  {/* Project Header Row */}
                  <div className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 bg-slate-50/50">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-xs bg-slate-900 text-white px-2.5 py-0.5 rounded">
                          {project.projectCode}
                        </span>
                        <h3 className="font-bold text-sm text-slate-900">{project.title}</h3>
                        <StatusBadge status={project.status} />
                        {hasDelayedMilestones && project.status !== 'completed' && (
                          <span className="px-2 py-0.5 bg-rose-100 text-rose-800 rounded text-[10px] font-bold uppercase">
                            Delays Flagged
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
                        <span>Client: <strong className="text-slate-800">{project.clientName}</strong></span>
                        <span>PM: <strong className="text-slate-800">{project.projectManager}</strong></span>
                        <span>Supervisor: <strong className="text-slate-800">{project.siteSupervisor}</strong></span>
                        <span>Target: <strong className="font-mono text-slate-800">{formatDate(project.targetCompletionDate)}</strong></span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      {/* Overall Progress */}
                      <div className="min-w-[140px] text-right">
                        <div className="flex justify-between text-xs font-semibold mb-1">
                          <span className="text-slate-500">{completedCount}/11 Milestones</span>
                          <span className="font-mono font-bold text-slate-900">{project.progressPercentage}%</span>
                        </div>
                        <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              project.status === 'completed'
                                ? 'bg-emerald-500'
                                : project.status === 'delayed'
                                ? 'bg-rose-500'
                                : 'bg-amber-500'
                            }`}
                            style={{ width: `${project.progressPercentage}%` }}
                          />
                        </div>
                      </div>

                      {project.status !== 'completed' && (
                        <button
                          onClick={() => openHandoverModal(project)}
                          className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-lg shadow-xs flex items-center gap-1 shrink-0"
                        >
                          <CheckCircle className="w-3.5 h-3.5" />
                          <span>Handover</span>
                        </button>
                      )}

                      <button
                        onClick={() => setExpandedProjectId(isExpanded ? null : project.id)}
                        className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-200/50 rounded-lg transition-colors"
                        title={isExpanded ? 'Collapse Milestones' : 'Expand 11 Milestones'}
                      >
                        {isExpanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
                      </button>
                    </div>
                  </div>

                  {/* 11-Milestones Grid (Expanded) */}
                  {isExpanded && (
                    <div className="p-4 sm:p-5 space-y-4">
                      <div className="flex items-center justify-between text-xs text-slate-500 font-semibold border-b border-slate-100 pb-2">
                        <span className="uppercase tracking-wider">11 Configurable Execution Milestones</span>
                        <span>Click any milestone to assign owner, update dates, add comments, or attach photos</span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                        {milestones.map((ms, idx) => {
                          const isOverdue = ms.status !== 'completed' && ms.dueDate && ms.dueDate < todayStr;
                          const commentsCount = ms.comments?.length || 0;
                          const photosCount = ms.photoUrls?.length || 0;

                          return (
                            <div
                              key={ms.id || idx}
                              onClick={() => openMilestoneDrawer(project, ms)}
                              className={`p-3 rounded-xl border transition-all cursor-pointer flex flex-col justify-between hover:shadow-xs ${
                                ms.status === 'completed'
                                  ? 'bg-emerald-50/40 border-emerald-200 hover:border-emerald-300'
                                  : isOverdue
                                  ? 'bg-rose-50/40 border-rose-200 hover:border-rose-300'
                                  : ms.status === 'in_progress'
                                  ? 'bg-amber-50/40 border-amber-200 hover:border-amber-300'
                                  : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                              }`}
                            >
                              <div className="space-y-1.5">
                                <div className="flex items-start justify-between">
                                  <span className="font-bold text-[11px] text-slate-900 leading-tight">
                                    {ms.title}
                                  </span>
                                  <span
                                    className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase shrink-0 ${
                                      ms.status === 'completed'
                                        ? 'bg-emerald-100 text-emerald-800'
                                        : isOverdue
                                        ? 'bg-rose-100 text-rose-800'
                                        : ms.status === 'in_progress'
                                        ? 'bg-amber-100 text-amber-800'
                                        : 'bg-slate-200 text-slate-600'
                                    }`}
                                  >
                                    {isOverdue ? 'OVERDUE' : ms.status.replace('_', ' ')}
                                  </span>
                                </div>

                                <div className="text-[11px] text-slate-600 space-y-0.5">
                                  <div className="flex items-center gap-1">
                                    <User className="w-3 h-3 text-slate-400" />
                                    <span className="truncate">{ms.ownerName || 'Unassigned'}</span>
                                  </div>
                                  <div className="flex items-center gap-1 font-mono text-[10px]">
                                    <Calendar className="w-3 h-3 text-slate-400" />
                                    <span className={isOverdue ? 'text-rose-600 font-bold' : 'text-slate-500'}>
                                      Due: {formatDate(ms.dueDate)}
                                    </span>
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center justify-between text-[10px] text-slate-400 pt-2 border-t border-slate-100/60 mt-2">
                                <div className="flex items-center gap-2">
                                  {commentsCount > 0 && (
                                    <span className="flex items-center gap-0.5 text-slate-600 font-medium">
                                      <MessageSquare className="w-3 h-3 text-slate-400" />
                                      {commentsCount}
                                    </span>
                                  )}
                                  {photosCount > 0 && (
                                    <span className="flex items-center gap-0.5 text-slate-600 font-medium">
                                      <Image className="w-3 h-3 text-slate-400" />
                                      {photosCount}
                                    </span>
                                  )}
                                </div>
                                <span className="text-amber-800 font-semibold hover:underline flex items-center gap-0.5">
                                  <span>Update</span>
                                  <ArrowRight className="w-2.5 h-2.5" />
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* Customer Handover Card if completed */}
                      {project.handoverFeedback && (
                        <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200 text-xs flex flex-wrap items-center justify-between gap-3">
                          <div className="space-y-0.5">
                            <span className="font-bold text-emerald-900 block flex items-center gap-1.5">
                              <ShieldCheck className="w-4 h-4 text-emerald-600" />
                              <span>Official Handover Completed &amp; Signed by {project.handoverFeedback.signedBy}</span>
                            </span>
                            <p className="text-emerald-700 italic">&ldquo;{project.handoverFeedback.customerComments}&rdquo;</p>
                          </div>
                          <div className="flex items-center gap-1 bg-white px-3 py-1 rounded-lg border border-emerald-200 text-emerald-800 font-bold">
                            <Star className="w-4 h-4 fill-amber-500 text-amber-500" />
                            <span>{project.handoverFeedback.rating}/5 Stars Handover Rating</span>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Delay Reports Tab */}
      {activeTab === 'delays' && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
            <h3 className="font-bold text-sm text-slate-900 mb-2">Project Delay &amp; Obstacle Analysis</h3>
            <p className="text-xs text-slate-500">
              Audited overview of projects experiencing site delays, vendor material shortages or engineering modifications.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {delayedProjects.length === 0 ? (
              <div className="col-span-full bg-white p-12 text-center text-slate-400 rounded-xl border border-slate-200 text-xs">
                No delayed projects! All execution sites are currently on schedule.
              </div>
            ) : (
              delayedProjects.map((p) => {
                const milestones = p.milestones || [];
                const overdueInProject = milestones.filter(
                  (m) => m.status !== 'completed' && m.dueDate && m.dueDate < todayStr
                );

                return (
                  <div key={p.id} className="bg-white rounded-xl border border-rose-200 p-4 shadow-xs space-y-3">
                    <div className="flex justify-between items-start">
                      <div>
                        <span className="font-mono font-bold text-xs bg-rose-100 text-rose-800 px-2 py-0.5 rounded">
                          {p.projectCode}
                        </span>
                        <h4 className="font-bold text-sm text-slate-900 mt-1">{p.title}</h4>
                        <span className="text-xs text-slate-500">Client: {p.clientName} | PM: {p.projectManager}</span>
                      </div>
                      <StatusBadge status={p.status} />
                    </div>

                    <div className="space-y-1.5 border-t border-slate-100 pt-2 text-xs">
                      <span className="font-semibold text-rose-700 block">
                        Delayed Milestone Tasks ({overdueInProject.length}):
                      </span>
                      {overdueInProject.map((ms, idx) => (
                        <div key={idx} className="flex justify-between items-center bg-rose-50/50 p-2 rounded">
                          <span className="font-medium text-slate-800">{ms.title}</span>
                          <span className="font-mono text-rose-700 text-[11px] font-bold">Due: {formatDate(ms.dueDate)}</span>
                        </div>
                      ))}
                    </div>

                    <div className="flex justify-between items-center pt-2 border-t border-slate-100 text-xs">
                      <span className="text-slate-500">Target Handover: <strong className="font-mono text-slate-800">{formatDate(p.targetCompletionDate)}</strong></span>
                      <button
                        onClick={() => setExpandedProjectId(p.id)}
                        className="text-amber-800 font-bold hover:underline flex items-center gap-1"
                      >
                        <span>Open Milestones</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Milestone Detail Drawer Modal */}
      {activeMilestoneModal && (
        <Modal
          isOpen={Boolean(activeMilestoneModal)}
          onClose={() => setActiveMilestoneModal(null)}
          title={`Milestone Task: ${activeMilestoneModal.milestone.title}`}
          subtitle={`Project ${activeMilestoneModal.project.projectCode} - ${activeMilestoneModal.project.clientName}`}
          maxWidth="max-w-2xl"
        >
          <form onSubmit={handleSaveMilestoneUpdate} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Status *</label>
                <select
                  value={milestoneStatus}
                  onChange={(e) => setMilestoneStatus(e.target.value as any)}
                  className="w-full text-xs bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-slate-800 font-semibold"
                >
                  <option value="pending">Pending</option>
                  <option value="in_progress">In Progress</option>
                  <option value="completed">Completed</option>
                  <option value="delayed">Delayed</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Task Owner *</label>
                <input
                  type="text"
                  required
                  value={milestoneOwner}
                  onChange={(e) => setMilestoneOwner(e.target.value)}
                  placeholder="e.g. Manoj Gowda (Supervisor)"
                  className="w-full text-xs bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-slate-800"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Due Date *</label>
                <input
                  type="date"
                  required
                  value={milestoneDueDate}
                  onChange={(e) => setMilestoneDueDate(e.target.value)}
                  className="w-full text-xs bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-slate-800"
                />
              </div>
            </div>

            {/* Comments Thread */}
            <div className="border border-slate-200 rounded-xl p-3 bg-slate-50 space-y-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-700 block">
                Activity &amp; Observations Thread ({activeMilestoneModal.milestone.comments?.length || 0})
              </span>

              <div className="max-h-40 overflow-y-auto space-y-2 pr-1">
                {(activeMilestoneModal.milestone.comments || []).length === 0 ? (
                  <p className="text-[11px] text-slate-400 italic">No notes recorded yet.</p>
                ) : (
                  (activeMilestoneModal.milestone.comments || []).map((c) => (
                    <div key={c.id} className="bg-white p-2.5 rounded-lg border border-slate-200 text-xs">
                      <div className="flex justify-between items-center text-[10px] text-slate-400 mb-1">
                        <span className="font-semibold text-slate-700">{c.author}</span>
                        <span>{formatDate(c.date)}</span>
                      </div>
                      <p className="text-slate-800">{c.text}</p>
                    </div>
                  ))
                )}
              </div>

              <div className="pt-2">
                <input
                  type="text"
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  placeholder="Add comment, inspection remark or delay explanation..."
                  className="w-full text-xs bg-white border border-slate-300 rounded-lg px-3 py-2 text-slate-800"
                />
              </div>
            </div>

            {/* Photo Attachments */}
            <div className="border border-slate-200 rounded-xl p-3 bg-slate-50 space-y-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-700 block">
                Site Photos &amp; Drawing Attachments
              </span>

              {(activeMilestoneModal.milestone.photoUrls || []).length > 0 && (
                <div className="grid grid-cols-3 gap-2">
                  {activeMilestoneModal.milestone.photoUrls.map((url, i) => (
                    <a
                      key={i}
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block p-2 bg-white rounded border border-slate-200 text-xs text-amber-700 truncate hover:underline flex items-center gap-1"
                    >
                      <Image className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">Photo #{i + 1}</span>
                    </a>
                  ))}
                </div>
              )}

              <div>
                <input
                  type="url"
                  value={newPhotoUrl}
                  onChange={(e) => setNewPhotoUrl(e.target.value)}
                  placeholder="Paste site inspection photo or drawing URL (https://...)"
                  className="w-full text-xs bg-white border border-slate-300 rounded-lg px-3 py-2 text-slate-800"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setActiveMilestoneModal(null)}
                className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isUpdatingMilestone}
                className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-lg shadow-xs"
              >
                {isUpdatingMilestone ? 'Saving...' : 'Save Milestone Updates'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Customer Handover Sign-off Modal */}
      {handoverProject && (
        <Modal
          isOpen={Boolean(handoverProject)}
          onClose={() => setHandoverProject(null)}
          title={`Client Handover & Final Sign-off: ${handoverProject.projectCode}`}
          subtitle={`Client: ${handoverProject.clientName} | 10-Year Elara Living Modular Warranty`}
        >
          <form onSubmit={handleSaveHandover} className="space-y-4">
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900 space-y-1">
              <span className="font-bold flex items-center gap-1">
                <CheckCircle className="w-4 h-4 text-emerald-600" />
                <span>Final Handover Certification</span>
              </span>
              <p>
                Completing this step marks all remaining milestones completed, transitions project execution to 100%, and activates the 10-year Elara Living warranty.
              </p>
            </div>

            {/* Star Rating */}
            <div className="space-y-1 text-center py-2 bg-slate-50 rounded-xl border border-slate-200">
              <label className="text-xs font-bold text-slate-700 uppercase block mb-1">
                Client Satisfaction Star Rating *
              </label>
              <div className="flex items-center justify-center gap-1.5">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setHandoverRating(star)}
                    className="p-1 hover:scale-110 transition-transform"
                  >
                    <Star
                      className={`w-7 h-7 ${
                        star <= handoverRating
                          ? 'fill-amber-400 text-amber-500'
                          : 'text-slate-300'
                      }`}
                    />
                  </button>
                ))}
              </div>
              <span className="text-xs font-bold text-slate-700 block mt-1">{handoverRating} of 5 Stars</span>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Client Feedback &amp; Testimonial *
              </label>
              <textarea
                required
                rows={3}
                value={customerComments}
                onChange={(e) => setCustomerComments(e.target.value)}
                placeholder="Feedback on modular quality, design adherence, and site team punctuality..."
                className="w-full text-xs bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-slate-800"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Signed-off By (Customer Name) *
              </label>
              <input
                type="text"
                required
                value={signedBy}
                onChange={(e) => setSignedBy(e.target.value)}
                className="w-full text-xs bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-slate-800 font-semibold"
              />
            </div>

            {/* Checklist */}
            <div className="space-y-2 pt-2 border-t border-slate-100 text-xs">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={keysHandedOver}
                  onChange={(e) => setKeysHandedOver(e.target.checked)}
                  className="rounded text-amber-500 focus:ring-amber-400"
                />
                <span className="text-slate-800 font-medium">Cabinet keys &amp; hardware tools handed over to client</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={warrantyCardIssued}
                  onChange={(e) => setWarrantyCardIssued(e.target.checked)}
                  className="rounded text-amber-500 focus:ring-amber-400"
                />
                <span className="text-slate-800 font-medium">10-Year Modular Warranty Certificate issued &amp; registered</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={careGuideShared}
                  onChange={(e) => setCareGuideShared(e.target.checked)}
                  className="rounded text-amber-500 focus:ring-amber-400"
                />
                <span className="text-slate-800 font-medium">Acrylic &amp; Quartz Care &amp; Cleaning Guide shared via WhatsApp</span>
              </label>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setHandoverProject(null)}
                className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmittingHandover}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-lg shadow-xs"
              >
                {isSubmittingHandover ? 'Completing...' : 'Sign & Complete Handover'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
