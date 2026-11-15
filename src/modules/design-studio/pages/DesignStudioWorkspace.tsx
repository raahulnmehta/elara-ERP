import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Customer, Lead, Project, Store } from '../../../types/erp';
import { AppUser } from '../../../types/auth';
import { AssetLibraryPanel } from '../components/AssetLibraryPanel';
import { BoqExportModal } from '../components/BoqExportModal';
import { ProjectManagerModal } from '../components/ProjectManagerModal';
import { PropertiesInspector } from '../components/PropertiesInspector';
import { RenderGalleryModal } from '../components/RenderGalleryModal';
import { RenderStudioModal } from '../components/RenderStudioModal';
import { StudioTopToolbar } from '../components/StudioTopToolbar';
import { KitchenViewport3D } from '../editor/KitchenViewport3D';
import { subscribeToRenderJobs } from '../rendering/renderService';
import {
  getSavedActiveProjectId,
  loadStudioProject,
  saveStudioProject,
} from '../services/studioFirebaseService';
import { useStudioStore } from '../store/useStudioStore';
import { RenderJobRecord } from '../types/render';

interface DesignStudioWorkspaceProps {
  stores: Store[];
  customers: Customer[];
  leads: Lead[];
  projects: Project[];
  currentUser: AppUser | null;
  selectedStoreId: string;
}

export function DesignStudioWorkspace({
  stores,
  customers,
  leads,
  projects,
  currentUser,
  selectedStoreId,
}: DesignStudioWorkspaceProps) {
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [projectModalTab, setProjectModalTab] = useState<'projects' | 'new' | 'revisions'>('projects');
  const [boqModalOpen, setBoqModalOpen] = useState(false);
  const [renderModalOpen, setRenderModalOpen] = useState(false);
  const [galleryModalOpen, setGalleryModalOpen] = useState(false);
  const [allRenderJobs, setAllRenderJobs] = useState<RenderJobRecord[]>([]);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const snapshotFnRef = useRef<(() => string | undefined) | null>(null);
  const sceneRefsGetterRef = useRef<(() => { scene: THREE.Scene | null; camera: THREE.Camera | null }) | null>(null);

  const activeProject = useStudioStore((s) => s.activeProject);
  const scene = useStudioStore((s) => s.scene);
  const selectedObjectId = useStudioStore((s) => s.selectedObjectId);

  const setActiveProject = useStudioStore((s) => s.setActiveProject);
  const setIsSaving = useStudioStore((s) => s.setIsSaving);
  const markSaved = useStudioStore((s) => s.markSaved);
  const setTransformMode = useStudioStore((s) => s.setTransformMode);
  const selectObject = useStudioStore((s) => s.selectObject);
  const duplicateObject = useStudioStore((s) => s.duplicateObject);
  const deleteObject = useStudioStore((s) => s.deleteObject);
  const undo = useStudioStore((s) => s.undo);
  const redo = useStudioStore((s) => s.redo);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  // On mount, reload last active 3D studio project if present in browser storage
  useEffect(() => {
    const lastId = getSavedActiveProjectId();
    if (!lastId) return;
    let cancelled = false;
    loadStudioProject(lastId)
      .then((proj) => {
        if (!cancelled && proj) {
          setActiveProject(proj);
          markSaved(proj);
        }
      })
      .catch(() => {
        // Keep current sample scene gracefully if project was deleted or offline
      });
    return () => {
      cancelled = true;
    };
  }, [setActiveProject, markSaved]);

  // Subscribe to real-time Blender Cycles renderJobs when authenticated
  useEffect(() => {
    if (!currentUser) return;
    let unsub: (() => void) | undefined;
    try {
      unsub = subscribeToRenderJobs(
        null,
        (jobs) => setAllRenderJobs(jobs),
        () => {
          // Keep gracefully empty if index or auth pending
        }
      );
    } catch {
      // Ignore if offline
    }
    return () => {
      if (unsub) unsub();
    };
  }, [currentUser]);

  const projectRenderJobs = useMemo(() => {
    if (!activeProject) return allRenderJobs;
    return allRenderJobs.filter((j) => j.projectId === activeProject.id);
  }, [allRenderJobs, activeProject]);

  const activeRenderCount = useMemo(
    () =>
      projectRenderJobs.filter((j) =>
        ['queued', 'preparing_scene', 'rendering', 'uploading'].includes(j.status)
      ).length,
    [projectRenderJobs]
  );

  // Studio Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditingInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (isEditingInput) return;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redo();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'd' && selectedObjectId) {
        e.preventDefault();
        duplicateObject(selectedObjectId);
        return;
      }
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedObjectId) {
        e.preventDefault();
        deleteObject(selectedObjectId);
        return;
      }
      if (e.key === 'Escape') {
        selectObject(null);
      } else if (e.key.toLowerCase() === 'w') {
        setTransformMode('translate');
      } else if (e.key.toLowerCase() === 'e') {
        setTransformMode('rotate');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedObjectId, undo, redo, duplicateObject, deleteObject, selectObject, setTransformMode]);

  const captureSnapshot = useCallback(() => {
    return snapshotFnRef.current?.();
  }, []);

  const handleSaveProject = useCallback(async () => {
    if (!activeProject) {
      setProjectModalTab('new');
      setProjectModalOpen(true);
      return;
    }

    setIsSaving(true);
    try {
      const updated = await saveStudioProject(activeProject, scene, captureSnapshot());
      markSaved(updated);
      showToast(`Saved "${updated.name}" (${updated.scene.objects.length} units) to Firestore`);
    } catch (err) {
      setIsSaving(false);
      showToast(err instanceof Error ? err.message : 'Save failed — check connection');
    }
  }, [activeProject, scene, captureSnapshot, setIsSaving, markSaved, showToast]);

  const getThreeRefs = useCallback(() => {
    if (sceneRefsGetterRef.current) {
      return sceneRefsGetterRef.current();
    }
    return { scene: null, camera: null };
  }, []);

  return (
    <div className="flex flex-col w-full h-full overflow-hidden bg-slate-100 relative">
      <StudioTopToolbar
        onOpenProjectModal={(tab = 'projects') => {
          setProjectModalTab(tab);
          setProjectModalOpen(true);
        }}
        onOpenBoqModal={() => setBoqModalOpen(true)}
        onOpenRenderModal={() => setRenderModalOpen(true)}
        onOpenGalleryModal={() => setGalleryModalOpen(true)}
        renderJobCount={projectRenderJobs.length}
        activeRenderCount={activeRenderCount}
        onSaveProject={handleSaveProject}
      />

      <div className="flex-1 flex min-h-0 overflow-hidden">
        <AssetLibraryPanel />

        <div className="flex-1 min-w-0 h-full relative">
          <KitchenViewport3D
            onRegisterSnapshot={(fn) => {
              snapshotFnRef.current = fn;
            }}
            onRegisterSceneRefs={(getter) => {
              sceneRefsGetterRef.current = getter;
            }}
          />

          {toastMessage && (
            <div className="absolute top-3 left-1/2 -translate-x-1/2 z-30 px-4 py-2 rounded-lg bg-slate-950 text-amber-300 border border-amber-500/50 text-xs font-semibold shadow-lg">
              {toastMessage}
            </div>
          )}
        </div>

        <PropertiesInspector />
      </div>

      <ProjectManagerModal
        isOpen={projectModalOpen}
        initialTab={projectModalTab}
        onClose={() => setProjectModalOpen(false)}
        stores={stores}
        customers={customers}
        leads={leads}
        projects={projects}
        currentUser={currentUser}
        selectedStoreId={selectedStoreId}
        captureSnapshot={captureSnapshot}
      />

      <BoqExportModal isOpen={boqModalOpen} onClose={() => setBoqModalOpen(false)} />

      <RenderStudioModal
        isOpen={renderModalOpen}
        onClose={() => setRenderModalOpen(false)}
        onOpenGallery={() => setGalleryModalOpen(true)}
        getThreeRefs={getThreeRefs}
        activeJobs={allRenderJobs}
        storeIdFallback={selectedStoreId !== 'all' ? selectedStoreId : 'store_blr'}
      />

      <RenderGalleryModal
        isOpen={galleryModalOpen}
        onClose={() => setGalleryModalOpen(false)}
        onOpenNewRender={() => setRenderModalOpen(true)}
        projectJobs={projectRenderJobs}
        allJobs={allRenderJobs}
        currentProjectName={activeProject?.name}
      />
    </div>
  );
}
