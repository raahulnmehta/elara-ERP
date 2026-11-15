export { DesignStudioWorkspace } from './pages/DesignStudioWorkspace';
export { generateParametricParts } from './geometry/cabinetGeometryEngine';
export { deriveStudioBoq } from './boq/sceneToBoq';
export { buildRenderManifest } from './rendering/renderExport';
export { exportSceneToGlb, buildThreeSceneFromCanonical, validateExportedGlb } from './rendering/exportScene';
export { buildSceneManifestV2 } from './rendering/sceneManifest';
export { submitBlenderRenderJob, subscribeToRenderJobs } from './rendering/renderService';
export {
  createDefaultRoomConfig,
  createEmptyKitchenScene,
  createSample3658x1829KitchenScene,
  createPhase10TestKitchenScene,
} from './utils/canonicalScene';
export type {
  DesignSceneV1,
  DesignStudioProject,
  DesignStudioRevision,
  SceneObject,
  RoomConfig,
  CabinetConfig,
} from './types/scene';
export type {
  RenderQualityPreset,
  RenderCameraPreset,
  RenderLightingPreset,
  RenderJobRecord,
  SceneManifestV2,
} from './types/render';
