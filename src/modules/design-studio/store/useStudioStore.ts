import { create } from 'zustand';
import {
  CabinetConfig,
  CameraPreset,
  DesignSceneV1,
  DesignStudioProject,
  DesignStudioRevision,
  DimensionsMm,
  LightingPreset,
  RoomConfig,
  SceneObject,
  Vector3Mm,
} from '../types/scene';
import { CatalogueItem } from '../types/catalogue';
import {
  cloneScene,
  createEmptyKitchenScene,
  createPhase10TestKitchenScene,
  createSample3658x1829KitchenScene,
  createSceneObjectFromCatalogue,
} from '../utils/canonicalScene';
import { clampNumber } from '../utils/units';

export type TransformMode = 'select' | 'translate' | 'rotate';

interface StudioState {
  activeProject: DesignStudioProject | null;
  revisions: DesignStudioRevision[];
  scene: DesignSceneV1;
  selectedObjectId: string | null;
  hoveredObjectId: string | null;
  transformMode: TransformMode;
  snapStepMm: number;
  showGrid: boolean;
  showMeasurements: boolean;
  cameraPreset: CameraPreset;
  cameraTrigger: number;
  isDirty: boolean;
  isSaving: boolean;
  lastSavedAt: string | null;
  historyPast: DesignSceneV1[];
  historyFuture: DesignSceneV1[];

  // Lifecycle & Project Loading
  setActiveProject: (project: DesignStudioProject | null) => void;
  setRevisions: (revisions: DesignStudioRevision[]) => void;
  setSceneFromProject: (scene: DesignSceneV1, markClean?: boolean) => void;
  loadSampleKitchen: () => void;
  loadPhase10Kitchen: () => void;
  resetBlankKitchen: (roomOverride?: Partial<RoomConfig>) => void;
  setIsSaving: (saving: boolean) => void;
  markSaved: (updatedProject?: DesignStudioProject) => void;

  // Viewport Controls
  selectObject: (id: string | null) => void;
  setHoveredObject: (id: string | null) => void;
  setTransformMode: (mode: TransformMode) => void;
  setSnapStepMm: (step: number) => void;
  toggleGrid: () => void;
  toggleMeasurements: () => void;
  triggerCameraPreset: (preset: CameraPreset) => void;
  setLightingPreset: (preset: LightingPreset) => void;

  // Scene Mutations (all history-tracked)
  updateRoom: (partial: Partial<RoomConfig>) => void;
  addCatalogueObject: (item: CatalogueItem, customPosMm?: Vector3Mm) => SceneObject;
  updateObjectMetadata: (id: string, partial: Partial<Pick<SceneObject, 'name' | 'locked' | 'visible' | 'notes'>>) => void;
  updateObjectDimensions: (id: string, dims: Partial<DimensionsMm>) => void;
  updateObjectTransform: (id: string, posMm?: Partial<Vector3Mm>, rotDeg?: Partial<Vector3Mm>) => void;
  rotateObjectBy90: (id: string, deltaDeg: number) => void;
  updateCabinetConfig: (id: string, cfg: Partial<CabinetConfig>) => void;
  duplicateObject: (id: string) => SceneObject | null;
  deleteObject: (id: string) => void;
  undo: () => void;
  redo: () => void;
}

const MAX_HISTORY = 40;

function pushHistory(past: DesignSceneV1[], current: DesignSceneV1): DesignSceneV1[] {
  const next = [...past, cloneScene(current)];
  return next.length > MAX_HISTORY ? next.slice(next.length - MAX_HISTORY) : next;
}

export const useStudioStore = create<StudioState>((set, get) => ({
  activeProject: null,
  revisions: [],
  scene: createSample3658x1829KitchenScene(),
  selectedObjectId: null,
  hoveredObjectId: null,
  transformMode: 'translate',
  snapStepMm: 25,
  showGrid: true,
  showMeasurements: true,
  cameraPreset: 'perspective',
  cameraTrigger: 0,
  isDirty: false,
  isSaving: false,
  lastSavedAt: null,
  historyPast: [],
  historyFuture: [],

  setActiveProject: (project) =>
    set({
      activeProject: project,
      ...(project ? { scene: cloneScene(project.scene), isDirty: false, historyPast: [], historyFuture: [] } : {}),
    }),

  setRevisions: (revisions) => set({ revisions }),

  setSceneFromProject: (scene, markClean = true) =>
    set({
      scene: cloneScene(scene),
      selectedObjectId: null,
      isDirty: !markClean,
      historyPast: [],
      historyFuture: [],
    }),

  loadSampleKitchen: () =>
    set((state) => ({
      historyPast: pushHistory(state.historyPast, state.scene),
      historyFuture: [],
      scene: createSample3658x1829KitchenScene(),
      selectedObjectId: null,
      isDirty: true,
      cameraPreset: 'perspective',
      cameraTrigger: state.cameraTrigger + 1,
    })),

  loadPhase10Kitchen: () =>
    set((state) => ({
      historyPast: pushHistory(state.historyPast, state.scene),
      historyFuture: [],
      scene: createPhase10TestKitchenScene(),
      selectedObjectId: null,
      isDirty: true,
      cameraPreset: 'perspective',
      cameraTrigger: state.cameraTrigger + 1,
    })),

  resetBlankKitchen: (roomOverride) =>
    set((state) => ({
      historyPast: pushHistory(state.historyPast, state.scene),
      historyFuture: [],
      scene: createEmptyKitchenScene(roomOverride),
      selectedObjectId: null,
      isDirty: true,
      cameraPreset: 'perspective',
      cameraTrigger: state.cameraTrigger + 1,
    })),

  setIsSaving: (saving) => set({ isSaving: saving }),

  markSaved: (updatedProject) =>
    set((state) => ({
      activeProject: updatedProject || state.activeProject,
      isDirty: false,
      isSaving: false,
      lastSavedAt: new Date().toISOString(),
    })),

  selectObject: (id) => set({ selectedObjectId: id }),
  setHoveredObject: (id) => set({ hoveredObjectId: id }),
  setTransformMode: (mode) => set({ transformMode: mode }),
  setSnapStepMm: (step) => set({ snapStepMm: step }),
  toggleGrid: () => set((s) => ({ showGrid: !s.showGrid })),
  toggleMeasurements: () => set((s) => ({ showMeasurements: !s.showMeasurements })),

  triggerCameraPreset: (preset) =>
    set((s) => ({
      cameraPreset: preset,
      cameraTrigger: s.cameraTrigger + 1,
    })),

  setLightingPreset: (preset) =>
    set((state) => ({
      historyPast: pushHistory(state.historyPast, state.scene),
      historyFuture: [],
      scene: {
        ...state.scene,
        lighting: preset,
        metadata: { ...state.scene.metadata, updatedAt: new Date().toISOString() },
      },
      isDirty: true,
    })),

  updateRoom: (partial) =>
    set((state) => {
      const nextRoom: RoomConfig = {
        ...state.scene.room,
        ...partial,
        lengthMm: clampNumber(partial.lengthMm ?? state.scene.room.lengthMm, 1800, 15000),
        widthMm: clampNumber(partial.widthMm ?? state.scene.room.widthMm, 1200, 12000),
        heightMm: clampNumber(partial.heightMm ?? state.scene.room.heightMm, 2100, 5000),
      };
      return {
        historyPast: pushHistory(state.historyPast, state.scene),
        historyFuture: [],
        scene: {
          ...state.scene,
          room: nextRoom,
          metadata: { ...state.scene.metadata, updatedAt: new Date().toISOString() },
        },
        isDirty: true,
      };
    }),

  addCatalogueObject: (item, customPosMm) => {
    const state = get();
    const newObj = createSceneObjectFromCatalogue(item, state.scene.objects, state.scene.room, customPosMm);
    set({
      historyPast: pushHistory(state.historyPast, state.scene),
      historyFuture: [],
      scene: {
        ...state.scene,
        objects: [...state.scene.objects, newObj],
        metadata: { ...state.scene.metadata, updatedAt: new Date().toISOString() },
      },
      selectedObjectId: newObj.id,
      isDirty: true,
    });
    return newObj;
  },

  updateObjectMetadata: (id, partial) =>
    set((state) => ({
      historyPast: pushHistory(state.historyPast, state.scene),
      historyFuture: [],
      scene: {
        ...state.scene,
        objects: state.scene.objects.map((o) => (o.id === id ? { ...o, ...partial } : o)),
        metadata: { ...state.scene.metadata, updatedAt: new Date().toISOString() },
      },
      isDirty: true,
    })),

  updateObjectDimensions: (id, dims) =>
    set((state) => ({
      historyPast: pushHistory(state.historyPast, state.scene),
      historyFuture: [],
      scene: {
        ...state.scene,
        objects: state.scene.objects.map((o) => {
          if (o.id !== id) return o;
          return {
            ...o,
            dimensionsMm: {
              width: clampNumber(dims.width ?? o.dimensionsMm.width, 150, 4500),
              height: clampNumber(dims.height ?? o.dimensionsMm.height, 20, 3200),
              depth: clampNumber(dims.depth ?? o.dimensionsMm.depth, 100, 1500),
            },
          };
        }),
        metadata: { ...state.scene.metadata, updatedAt: new Date().toISOString() },
      },
      isDirty: true,
    })),

  updateObjectTransform: (id, posMm, rotDeg) =>
    set((state) => ({
      historyPast: pushHistory(state.historyPast, state.scene),
      historyFuture: [],
      scene: {
        ...state.scene,
        objects: state.scene.objects.map((o) => {
          if (o.id !== id) return o;
          return {
            ...o,
            positionMm: posMm
              ? {
                  x: Math.round(posMm.x ?? o.positionMm.x),
                  y: Math.round(Math.max(0, posMm.y ?? o.positionMm.y)),
                  z: Math.round(posMm.z ?? o.positionMm.z),
                }
              : o.positionMm,
            rotationDeg: rotDeg
              ? {
                  x: Math.round(rotDeg.x ?? o.rotationDeg.x),
                  y: Math.round((((rotDeg.y ?? o.rotationDeg.y) % 360) + 360) % 360),
                  z: Math.round(rotDeg.z ?? o.rotationDeg.z),
                }
              : o.rotationDeg,
          };
        }),
        metadata: { ...state.scene.metadata, updatedAt: new Date().toISOString() },
      },
      isDirty: true,
    })),

  rotateObjectBy90: (id, deltaDeg) =>
    set((state) => ({
      historyPast: pushHistory(state.historyPast, state.scene),
      historyFuture: [],
      scene: {
        ...state.scene,
        objects: state.scene.objects.map((o) =>
          o.id === id
            ? {
                ...o,
                rotationDeg: {
                  ...o.rotationDeg,
                  y: (((o.rotationDeg.y + deltaDeg) % 360) + 360) % 360,
                },
              }
            : o
        ),
        metadata: { ...state.scene.metadata, updatedAt: new Date().toISOString() },
      },
      isDirty: true,
    })),

  updateCabinetConfig: (id, cfg) =>
    set((state) => ({
      historyPast: pushHistory(state.historyPast, state.scene),
      historyFuture: [],
      scene: {
        ...state.scene,
        objects: state.scene.objects.map((o) =>
          o.id === id ? { ...o, cabinetConfig: { ...o.cabinetConfig, ...cfg } } : o
        ),
        metadata: { ...state.scene.metadata, updatedAt: new Date().toISOString() },
      },
      isDirty: true,
    })),

  duplicateObject: (id) => {
    const state = get();
    const target = state.scene.objects.find((o) => o.id === id);
    if (!target) return null;

    const copy: SceneObject = {
      ...JSON.parse(JSON.stringify(target)),
      id: `obj_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      name: `${target.name} (Copy)`,
      positionMm: {
        x: Math.round(target.positionMm.x + Math.min(target.dimensionsMm.width + 20, 620)),
        y: target.positionMm.y,
        z: target.positionMm.z,
      },
    };

    set({
      historyPast: pushHistory(state.historyPast, state.scene),
      historyFuture: [],
      scene: {
        ...state.scene,
        objects: [...state.scene.objects, copy],
        metadata: { ...state.scene.metadata, updatedAt: new Date().toISOString() },
      },
      selectedObjectId: copy.id,
      isDirty: true,
    });
    return copy;
  },

  deleteObject: (id) =>
    set((state) => ({
      historyPast: pushHistory(state.historyPast, state.scene),
      historyFuture: [],
      scene: {
        ...state.scene,
        objects: state.scene.objects.filter((o) => o.id !== id),
        metadata: { ...state.scene.metadata, updatedAt: new Date().toISOString() },
      },
      selectedObjectId: state.selectedObjectId === id ? null : state.selectedObjectId,
      isDirty: true,
    })),

  undo: () =>
    set((state) => {
      if (state.historyPast.length === 0) return state;
      const previous = state.historyPast[state.historyPast.length - 1];
      return {
        historyPast: state.historyPast.slice(0, -1),
        historyFuture: [cloneScene(state.scene), ...state.historyFuture].slice(0, MAX_HISTORY),
        scene: previous,
        selectedObjectId: null,
        isDirty: true,
      };
    }),

  redo: () =>
    set((state) => {
      if (state.historyFuture.length === 0) return state;
      const next = state.historyFuture[0];
      return {
        historyPast: pushHistory(state.historyPast, state.scene),
        historyFuture: state.historyFuture.slice(1),
        scene: next,
        selectedObjectId: null,
        isDirty: true,
      };
    }),
}));
