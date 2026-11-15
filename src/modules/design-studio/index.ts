export { DesignStudioWorkspace } from './pages/DesignStudioWorkspace';
export { generateParametricParts } from './geometry/cabinetGeometryEngine';
export { deriveStudioBoq } from './boq/sceneToBoq';
export { buildRenderManifest } from './rendering/renderExport';
export {
  createDefaultRoomConfig,
  createEmptyKitchenScene,
  createSample3658x1829KitchenScene,
} from './utils/canonicalScene';
export type {
  DesignSceneV1,
  DesignStudioProject,
  DesignStudioRevision,
  SceneObject,
  RoomConfig,
  CabinetConfig,
} from './types/scene';
