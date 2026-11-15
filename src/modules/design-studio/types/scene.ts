/**
 * Canonical Scene & Persistence Data Models for Elara Living 3D Design Studio.
 * Rule 5: All spatial dimensions, elevations, offsets, and room bounds are strictly stored in millimetres (mm).
 */

export type ObjectCategory =
  | 'base_cabinet'
  | 'wall_cabinet'
  | 'tall_unit'
  | 'countertop'
  | 'appliance'
  | 'sink_unit'
  | 'hob_unit';

export type DoorStyle = 'slab' | 'shaker' | 'fluted_glass' | 'handleless_j';
export type HandleStyle = 'bar' | 'knob' | 'gola_profile' | 'none';
export type LightingPreset = 'studio_daylight' | 'warm_architectural' | 'evening_luxury';
export type CameraPreset = 'perspective' | 'front' | 'top' | 'left' | 'kitchen_focus';

export interface Vector3Mm {
  x: number;
  y: number;
  z: number;
}

export interface DimensionsMm {
  width: number;
  height: number;
  depth: number;
}

export interface CabinetConfig {
  doorCount: number;
  drawerCount: number;
  shelfCount: number;
  doorStyle: DoorStyle;
  handleStyle: HandleStyle;
  carcaseMaterialId: string;
  shutterMaterialId: string;
  countertopMaterialId: string;
  hardwareFinishId: string;
  plinthHeightMm: number;
  boardThicknessMm: number;
  backPanelThicknessMm: number;
  hasIntegratedCountertop?: boolean;
}

export interface SceneObject {
  id: string;
  catalogId: string;
  name: string;
  category: ObjectCategory;
  dimensionsMm: DimensionsMm;
  positionMm: Vector3Mm;
  rotationDeg: Vector3Mm;
  cabinetConfig: CabinetConfig;
  locked?: boolean;
  visible?: boolean;
  erpBoqCode?: string;
  notes?: string;
}

export interface RoomConfig {
  lengthMm: number; // X axis total length (e.g. 3658 mm = 12 ft)
  widthMm: number;  // Z axis total depth (e.g. 1829 mm = 6 ft)
  heightMm: number; // Y axis ceiling height (e.g. 2743 mm = 9 ft)
  wallThicknessMm: number;
  skirtingHeightMm: number;
  ceilingCornice: boolean;
  floorMaterialId: string;
  wallMaterialId: string;
}

export interface CameraState {
  positionMm: Vector3Mm;
  targetMm: Vector3Mm;
  fov: number;
}

export interface DesignSceneV1 {
  schemaVersion: '1.0.0';
  unit: 'mm';
  room: RoomConfig;
  objects: SceneObject[];
  camera: CameraState;
  lighting: LightingPreset;
  metadata: {
    spaceType: 'modular_kitchen' | 'wardrobe' | 'living';
    presetSource?: string;
    updatedAt: string;
  };
}

export interface DesignStudioProject {
  id: string;
  projectCode: string;
  name: string;
  description?: string;
  spaceType: 'modular_kitchen' | 'wardrobe' | 'living';
  storeId: string;
  storeName?: string;
  customerId?: string;
  customerName?: string;
  leadId?: string;
  leadName?: string;
  erpProjectId?: string;
  erpProjectCode?: string;
  designProjectId?: string;
  designerId?: string;
  designerName: string;
  status: 'draft' | 'in_review' | 'approved' | 'production_ready';
  currentRevisionNumber: number;
  storageJsonUrl?: string;
  thumbnailDataUrl?: string;
  boqEstimatePaise?: number;
  scene: DesignSceneV1;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
}

export interface DesignStudioRevision {
  id: string;
  projectId: string;
  revisionNumber: number;
  revisionLabel: string;
  summaryNotes: string;
  scene: DesignSceneV1;
  storageJsonUrl?: string;
  thumbnailDataUrl?: string;
  createdAt: string;
  createdBy: string;
  createdByName: string;
}
