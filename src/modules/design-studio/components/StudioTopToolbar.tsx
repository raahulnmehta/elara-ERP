import React from 'react';
import {
  Camera,
  Check,
  Copy,
  FileSpreadsheet,
  FolderOpen,
  GitBranch,
  Grid3x3,
  MousePointer,
  Move,
  Redo2,
  RotateCw,
  Ruler,
  Save,
  Trash2,
  Undo2,
  Maximize2,
  PlusSquare,
  Sparkles,
  Image as ImageIcon,
} from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';
import { CameraPreset } from '../types/scene';

interface StudioTopToolbarProps {
  onOpenProjectModal: (initialTab?: 'projects' | 'new' | 'revisions') => void;
  onOpenBoqModal: () => void;
  onOpenRenderModal: () => void;
  onOpenGalleryModal: () => void;
  renderJobCount?: number;
  activeRenderCount?: number;
  onSaveProject: () => void;
}

export function StudioTopToolbar({
  onOpenProjectModal,
  onOpenBoqModal,
  onOpenRenderModal,
  onOpenGalleryModal,
  renderJobCount = 0,
  activeRenderCount = 0,
  onSaveProject,
}: StudioTopToolbarProps) {
  const activeProject = useStudioStore((s) => s.activeProject);
  const selectedObjectId = useStudioStore((s) => s.selectedObjectId);
  const transformMode = useStudioStore((s) => s.transformMode);
  const snapStepMm = useStudioStore((s) => s.snapStepMm);
  const showGrid = useStudioStore((s) => s.showGrid);
  const showMeasurements = useStudioStore((s) => s.showMeasurements);
  const cameraPreset = useStudioStore((s) => s.cameraPreset);
  const isDirty = useStudioStore((s) => s.isDirty);
  const isSaving = useStudioStore((s) => s.isSaving);
  const historyPast = useStudioStore((s) => s.historyPast);
  const historyFuture = useStudioStore((s) => s.historyFuture);

  const setTransformMode = useStudioStore((s) => s.setTransformMode);
  const setSnapStepMm = useStudioStore((s) => s.setSnapStepMm);
  const toggleGrid = useStudioStore((s) => s.toggleGrid);
  const toggleMeasurements = useStudioStore((s) => s.toggleMeasurements);
  const triggerCameraPreset = useStudioStore((s) => s.triggerCameraPreset);
  const duplicateObject = useStudioStore((s) => s.duplicateObject);
  const deleteObject = useStudioStore((s) => s.deleteObject);
  const selectObject = useStudioStore((s) => s.selectObject);
  const undo = useStudioStore((s) => s.undo);
  const redo = useStudioStore((s) => s.redo);

  const cameraButtons: { id: CameraPreset; label: string }[] = [
    { id: 'perspective', label: '3D Orbit' },
    { id: 'front', label: 'Elevation' },
    { id: 'top', label: '2D Plan' },
  ];

  return (
    <div className="h-12 bg-slate-900 text-slate-200 px-3 flex items-center justify-between gap-2 border-b border-slate-800 shrink-0 overflow-x-auto">
      {/* Left: Project Identity & Open/New */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          onClick={() => onOpenProjectModal('projects')}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white border border-slate-700 transition-colors"
        >
          <FolderOpen className="w-3.5 h-3.5 text-amber-400" />
          <span className="max-w-[160px] truncate">
            {activeProject ? `${activeProject.name} (v${activeProject.currentRevisionNumber}.0)` : 'Sample Kitchen (Unsaved)'}
          </span>
        </button>

        <button
          onClick={() => onOpenProjectModal('new')}
          title="Create New Kitchen Design Project"
          className="flex items-center gap-1 px-2 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 border border-slate-700"
        >
          <PlusSquare className="w-3.5 h-3.5 text-amber-400" />
          <span className="hidden xl:inline">New</span>
        </button>

        <button
          onClick={() => selectObject(null)}
          title="Configure Room Dimensions"
          className="flex items-center gap-1 px-2 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 border border-slate-700"
        >
          <Maximize2 className="w-3.5 h-3.5 text-sky-400" />
          <span className="hidden xl:inline">Room</span>
        </button>
      </div>

      {/* Center: Transform Tools, Snapping, View Toggles & Camera */}
      <div className="flex items-center gap-1.5 shrink-0">
        <div className="flex items-center bg-slate-800 rounded-md p-0.5 border border-slate-700">
          <button
            onClick={() => setTransformMode('select')}
            title="Select Only"
            className={`p-1.5 rounded text-xs ${
              transformMode === 'select' ? 'bg-amber-500 text-slate-950 font-bold' : 'text-slate-300 hover:text-white'
            }`}
          >
            <MousePointer className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setTransformMode('translate')}
            title="Move Object (W)"
            className={`p-1.5 rounded text-xs flex items-center gap-1 ${
              transformMode === 'translate' ? 'bg-amber-500 text-slate-950 font-bold' : 'text-slate-300 hover:text-white'
            }`}
          >
            <Move className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setTransformMode('rotate')}
            title="Rotate Object (E)"
            className={`p-1.5 rounded text-xs ${
              transformMode === 'rotate' ? 'bg-amber-500 text-slate-950 font-bold' : 'text-slate-300 hover:text-white'
            }`}
          >
            <RotateCw className="w-3.5 h-3.5" />
          </button>
        </div>

        <select
          value={snapStepMm}
          onChange={(e) => setSnapStepMm(Number(e.target.value))}
          title="Snap Step (mm)"
          className="bg-slate-800 border border-slate-700 text-slate-200 rounded-md px-2 py-1 text-[11px] font-mono focus:outline-hidden"
        >
          <option value={50}>Snap 50mm</option>
          <option value={25}>Snap 25mm</option>
          <option value={10}>Snap 10mm</option>
          <option value={0}>Free Move</option>
        </select>

        <div className="h-5 w-px bg-slate-700 mx-0.5" />

        <button
          onClick={toggleGrid}
          title="Toggle Floor Grid"
          className={`p-1.5 rounded-md border text-xs ${
            showGrid
              ? 'bg-slate-800 border-amber-500/60 text-amber-400'
              : 'bg-slate-800 border-slate-700 text-slate-400'
          }`}
        >
          <Grid3x3 className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={toggleMeasurements}
          title="Toggle mm Measurements"
          className={`p-1.5 rounded-md border text-xs ${
            showMeasurements
              ? 'bg-slate-800 border-emerald-500/60 text-emerald-400'
              : 'bg-slate-800 border-slate-700 text-slate-400'
          }`}
        >
          <Ruler className="w-3.5 h-3.5" />
        </button>

        <div className="hidden md:flex items-center bg-slate-800 rounded-md p-0.5 border border-slate-700">
          <Camera className="w-3.5 h-3.5 text-slate-400 mx-1.5" />
          {cameraButtons.map((cam) => (
            <button
              key={cam.id}
              onClick={() => triggerCameraPreset(cam.id)}
              className={`px-2 py-1 rounded text-[11px] font-medium transition-colors ${
                cameraPreset === cam.id
                  ? 'bg-slate-700 text-amber-300 font-semibold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {cam.label}
            </button>
          ))}
        </div>

        <div className="h-5 w-px bg-slate-700 mx-0.5" />

        <button
          onClick={undo}
          disabled={historyPast.length === 0}
          title="Undo (Ctrl+Z)"
          className="p-1.5 rounded-md bg-slate-800 border border-slate-700 text-slate-200 disabled:opacity-35 hover:bg-slate-700"
        >
          <Undo2 className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={redo}
          disabled={historyFuture.length === 0}
          title="Redo (Ctrl+Y)"
          className="p-1.5 rounded-md bg-slate-800 border border-slate-700 text-slate-200 disabled:opacity-35 hover:bg-slate-700"
        >
          <Redo2 className="w-3.5 h-3.5" />
        </button>

        {selectedObjectId && (
          <>
            <button
              onClick={() => duplicateObject(selectedObjectId)}
              title="Duplicate Selected Unit (Ctrl+D)"
              className="p-1.5 rounded-md bg-slate-800 border border-slate-700 text-slate-200 hover:bg-slate-700"
            >
              <Copy className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => deleteObject(selectedObjectId)}
              title="Delete Selected Unit (Del)"
              className="p-1.5 rounded-md bg-rose-950/70 border border-rose-800/70 text-rose-300 hover:bg-rose-900"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </>
        )}
      </div>

      {/* Right: RENDER, Gallery, BOQ Export, Revisions, Save */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          onClick={onOpenRenderModal}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 text-xs font-extrabold shadow-xs transition-colors"
          title="Open Blender Cycles Photorealistic Render Studio"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>RENDER</span>
        </button>

        <button
          onClick={onOpenGalleryModal}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200"
          title="View Cycles Render Jobs & High-Res PNG Gallery"
        >
          <ImageIcon className="w-3.5 h-3.5 text-sky-400" />
          <span className="hidden xl:inline">Gallery</span>
          <span
            className={`px-1.5 py-0.2 rounded text-[10px] font-mono ${
              activeRenderCount > 0 ? 'bg-amber-500 text-slate-950 font-bold' : 'bg-slate-700 text-slate-200'
            }`}
          >
            {renderJobCount}
          </span>
        </button>

        <button
          onClick={onOpenBoqModal}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200"
        >
          <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
          <span>BOQ &amp; JSON</span>
        </button>

        {activeProject && (
          <button
            onClick={() => onOpenProjectModal('revisions')}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200"
          >
            <GitBranch className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden lg:inline">Revisions</span>
          </button>
        )}

        <button
          onClick={onSaveProject}
          disabled={isSaving}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold transition-colors ${
            isDirty || !activeProject
              ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-xs'
              : 'bg-emerald-600 hover:bg-emerald-500 text-white'
          }`}
        >
          {isSaving ? (
            <span>Saving...</span>
          ) : !isDirty && activeProject ? (
            <>
              <Check className="w-3.5 h-3.5" />
              <span>Saved</span>
            </>
          ) : (
            <>
              <Save className="w-3.5 h-3.5" />
              <span>{activeProject ? 'Save Design' : 'Save New Project'}</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
