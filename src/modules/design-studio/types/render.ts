import { Timestamp } from 'firebase/firestore';

export type RenderQualityPreset = 'draft' | 'professional' | 'ultra';

export type RenderCameraPreset =
  | 'full_kitchen_wide'
  | 'front_perspective'
  | 'corner_perspective'
  | 'island_perspective'
  | 'cabinet_closeup'
  | 'hardware_closeup';

export type RenderLightingPreset =
  | 'daylight'
  | 'hdri_environment'
  | 'area_lights'
  | 'under_cabinet_led'
  | 'ceiling_lights'
  | 'warm_ambient';

export type RenderJobStatus =
  | 'queued'
  | 'preparing_scene'
  | 'rendering'
  | 'uploading'
  | 'completed'
  | 'failed';

export interface RenderQualityConfig {
  id: RenderQualityPreset;
  label: string;
  width: number;
  height: number;
  samples: number;
  minSamples: number;
  maxSamples: number;
  denoising: boolean;
  description: string;
}

export const RENDER_QUALITY_PRESETS: Record<RenderQualityPreset, RenderQualityConfig> = {
  draft: {
    id: 'draft',
    label: 'Draft (CPU Test)',
    width: 1280,
    height: 720,
    samples: 32,
    minSamples: 16,
    maxSamples: 64,
    denoising: true,
    description: '1280 × 720 · 32 Cycles samples + OpenImageDenoise',
  },
  professional: {
    id: 'professional',
    label: 'Professional (2K QHD)',
    width: 2560,
    height: 1440,
    samples: 128,
    minSamples: 64,
    maxSamples: 256,
    denoising: true,
    description: '2560 × 1440 · 128 Cycles samples + OpenImageDenoise',
  },
  ultra: {
    id: 'ultra',
    label: 'Ultra (4K UHD GPU)',
    width: 3840,
    height: 2160,
    samples: 256,
    minSamples: 256,
    maxSamples: 512,
    denoising: true,
    description: '3840 × 2160 · 256–512 Cycles samples + OpenImageDenoise (GPU recommended)',
  },
};

export const RENDER_CAMERA_PRESETS: { id: RenderCameraPreset; label: string; focalLengthMm: number }[] = [
  { id: 'full_kitchen_wide', label: 'Full Kitchen Wide-Angle', focalLengthMm: 24 },
  { id: 'front_perspective', label: 'Front Architectural Perspective', focalLengthMm: 32 },
  { id: 'corner_perspective', label: 'Corner Isometric Perspective', focalLengthMm: 35 },
  { id: 'island_perspective', label: 'Island / Countertop Perspective', focalLengthMm: 38 },
  { id: 'cabinet_closeup', label: 'Cabinet & Joinery Close-Up', focalLengthMm: 50 },
  { id: 'hardware_closeup', label: 'Gola Profile & Hardware Close-Up', focalLengthMm: 65 },
];

export const RENDER_LIGHTING_PRESETS: { id: RenderLightingPreset; label: string; colorTempKelvin: number }[] = [
  { id: 'daylight', label: 'Natural Daylight (Sun + Sky)', colorTempKelvin: 5600 },
  { id: 'hdri_environment', label: 'HDRI Architectural Environment', colorTempKelvin: 5200 },
  { id: 'area_lights', label: 'Studio Softbox Area Lights', colorTempKelvin: 4800 },
  { id: 'under_cabinet_led', label: 'Warm Under-Cabinet LED + Daylight', colorTempKelvin: 3000 },
  { id: 'ceiling_lights', label: 'Recessed Ceiling Downlights', colorTempKelvin: 4000 },
  { id: 'warm_ambient', label: 'Warm Evening Luxury Ambient', colorTempKelvin: 3200 },
];

export interface PbrMaterialDescriptor {
  materialId: string;
  name: string;
  pbrClass:
    | 'beige_high_gloss_acrylic'
    | 'matte_acrylic'
    | 'laminate'
    | 'pu'
    | 'veneer'
    | 'woodgrain'
    | 'quartz'
    | 'marble'
    | 'glass'
    | 'aluminium'
    | 'stainless_steel'
    | 'chrome'
    | 'brass';
  baseColorHex: string;
  secondaryHex?: string;
  baseColorLinear: [number, number, number];
  roughness: number;
  metallic: number;
  ior: number;
  coatWeight: number;
  coatRoughness: number;
  transmissionWeight: number;
  proceduralPattern: string;
}

export interface GlbValidationReport {
  valid: boolean;
  byteLength: number;
  meshCount: number;
  materialCount: number;
  nodeCount: number;
  boundsMeters: {
    min: [number, number, number];
    max: [number, number, number];
    size: [number, number, number];
  };
  errors: string[];
}

export interface SceneManifestV2 {
  manifestVersion: '2.0.0';
  exportedAt: string;
  projectId: string;
  projectCode?: string;
  projectName: string;
  customerId?: string;
  customerName?: string;
  designVersion: number;
  unit: 'm';
  sourceEditorUnit: 'mm';
  mmToMetersFactor: 0.001;
  roomMeters: {
    length: number;
    width: number;
    height: number;
    wallThickness: number;
    floorMaterialId: string;
    wallMaterialId: string;
  };
  camera: {
    preset: RenderCameraPreset;
    focalLengthMm: number;
    fovDeg: number;
    positionMeters: [number, number, number];
    targetMeters: [number, number, number];
  };
  lighting: {
    preset: RenderLightingPreset;
    colorTempKelvin: number;
  };
  renderSettings: {
    qualityPreset: RenderQualityPreset;
    width: number;
    height: number;
    samples: number;
    denoising: boolean;
  };
  materials: Record<string, PbrMaterialDescriptor>;
  objects: {
    id: string;
    name: string;
    category: string;
    catalogId: string;
    dimensionsMm: { width: number; height: number; depth: number };
    positionMeters: [number, number, number];
    rotationDeg: [number, number, number];
    materialSlots: {
      carcase: string;
      shutter: string;
      countertop: string;
      hardware: string;
    };
  }[];
  glbValidation: GlbValidationReport;
}

export type RenderDiagnosticStageId =
  | 'scene_export'
  | 'glb_validation'
  | 'firebase_upload'
  | 'render_job_creation'
  | 'queue_dispatch'
  | 'blender_execution'
  | 'png_generation'
  | 'storage_upload'
  | 'frontend_display';

export type RenderDiagnosticStageStatus = 'pending' | 'running' | 'success' | 'warning' | 'failed';

export interface RenderDiagnosticStage {
  id: RenderDiagnosticStageId;
  label: string;
  status: RenderDiagnosticStageStatus;
  detail: string;
  error?: string;
  timestamp?: string;
}

export const RENDER_STAGE_DEFINITIONS: { id: RenderDiagnosticStageId; label: string }[] = [
  { id: 'scene_export', label: 'Scene Export' },
  { id: 'glb_validation', label: 'GLB Validation' },
  { id: 'firebase_upload', label: 'Firebase Upload' },
  { id: 'render_job_creation', label: 'Render Job Creation' },
  { id: 'queue_dispatch', label: 'Queue Dispatch' },
  { id: 'blender_execution', label: 'Blender Execution' },
  { id: 'png_generation', label: 'PNG Generation' },
  { id: 'storage_upload', label: 'Storage Upload' },
  { id: 'frontend_display', label: 'Frontend Display' },
];

export interface RenderJobRecord {
  id: string;
  renderJobId: string;
  customerId?: string;
  customerName?: string;
  projectId: string;
  projectCode?: string;
  projectName: string;
  storeId: string;
  designVersion: number;
  storageBucket?: string;
  glbStoragePath: string;
  manifestStoragePath: string;
  qualityPreset: RenderQualityPreset;
  resolution: {
    width: number;
    height: number;
  };
  samples: number;
  cameraPreset: RenderCameraPreset;
  lightingPreset: RenderLightingPreset;
  status: RenderJobStatus;
  progressPct?: number;
  statusMessage?: string;
  outputStoragePath?: string;
  outputDownloadUrl?: string;
  workerDevice?: 'CPU' | 'CUDA' | 'OPTIX';
  workerMode?: 'cloud_run' | 'local_blender_cpu';
  renderDurationSec?: number;
  attempts?: number;
  dispatchState?: 'dispatched' | 'awaiting_cloud_worker' | 'failed';
  errorDetails?: string;
  storageWarning?: string;
  diagnostics?: RenderDiagnosticStage[];
  createdBy: string;
  createdByUid?: string;
  createdAt?: Timestamp | string | null;
  updatedAt?: Timestamp | string | null;
  completedAt?: Timestamp | string | null;
}
