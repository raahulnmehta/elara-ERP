import { generateParametricParts } from '../geometry/cabinetGeometryEngine';
import { findMaterialSpec } from '../materials/materialLibrary';
import { ParametricPartSpec } from '../types/catalogue';
import { DesignSceneV1 } from '../types/scene';

export interface RenderExportManifest {
  manifestVersion: '1.0.0';
  exportedAt: string;
  projectCode?: string;
  projectName?: string;
  unit: 'mm';
  room: DesignSceneV1['room'];
  camera: DesignSceneV1['camera'];
  lighting: DesignSceneV1['lighting'];
  assemblies: {
    objectId: string;
    name: string;
    category: string;
    worldPositionMm: { x: number; y: number; z: number };
    worldRotationDeg: { x: number; y: number; z: number };
    boundingBoxMm: { width: number; height: number; depth: number };
    materials: {
      carcase: string;
      shutter: string;
      countertop: string;
      hardware: string;
    };
    parts: ParametricPartSpec[];
  }[];
}

export function buildRenderManifest(
  scene: DesignSceneV1,
  meta?: { projectCode?: string; projectName?: string }
): RenderExportManifest {
  return {
    manifestVersion: '1.0.0',
    exportedAt: new Date().toISOString(),
    projectCode: meta?.projectCode,
    projectName: meta?.projectName,
    unit: 'mm',
    room: scene.room,
    camera: scene.camera,
    lighting: scene.lighting,
    assemblies: scene.objects.map((obj) => ({
      objectId: obj.id,
      name: obj.name,
      category: obj.category,
      worldPositionMm: obj.positionMm,
      worldRotationDeg: obj.rotationDeg,
      boundingBoxMm: obj.dimensionsMm,
      materials: {
        carcase: findMaterialSpec(obj.cabinetConfig.carcaseMaterialId).name,
        shutter: findMaterialSpec(obj.cabinetConfig.shutterMaterialId).name,
        countertop: findMaterialSpec(obj.cabinetConfig.countertopMaterialId).name,
        hardware: findMaterialSpec(obj.cabinetConfig.hardwareFinishId).name,
      },
      parts: generateParametricParts(obj),
    })),
  };
}
