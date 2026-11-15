import * as THREE from 'three';
import { DesignSceneV1 } from '../types/scene';
import {
  GlbValidationReport,
  RENDER_CAMERA_PRESETS,
  RENDER_LIGHTING_PRESETS,
  RenderCameraPreset,
  RenderLightingPreset,
  RenderQualityPreset,
  SceneManifestV2,
} from '../types/render';
import { mmToMeters } from '../utils/units';
import { collectSceneMaterialsMap } from './materialConverter';

export interface BuildManifestOptions {
  projectId: string;
  projectCode?: string;
  projectName: string;
  customerId?: string;
  customerName?: string;
  designVersion: number;
  qualityPreset: RenderQualityPreset;
  width: number;
  height: number;
  samples: number;
  denoising: boolean;
  cameraPreset: RenderCameraPreset;
  lightingPreset: RenderLightingPreset;
  threeCamera?: THREE.Camera | null;
  glbValidation: GlbValidationReport;
}

export function buildSceneManifestV2(
  scene: DesignSceneV1,
  options: BuildManifestOptions
): SceneManifestV2 {
  const camMeta =
    RENDER_CAMERA_PRESETS.find((c) => c.id === options.cameraPreset) || RENDER_CAMERA_PRESETS[0];
  const lightMeta =
    RENDER_LIGHTING_PRESETS.find((l) => l.id === options.lightingPreset) || RENDER_LIGHTING_PRESETS[0];

  const livePos = options.threeCamera?.position;
  const fovDeg =
    options.threeCamera && 'fov' in options.threeCamera
      ? Number((options.threeCamera as THREE.PerspectiveCamera).fov) || 44
      : scene.camera.fov || 44;

  const positionMeters: [number, number, number] = livePos
    ? [Number(livePos.x.toFixed(4)), Number(livePos.y.toFixed(4)), Number(livePos.z.toFixed(4))]
    : [
        mmToMeters(scene.camera.positionMm.x),
        mmToMeters(scene.camera.positionMm.y),
        mmToMeters(scene.camera.positionMm.z),
      ];

  const targetMeters: [number, number, number] = [
    mmToMeters(scene.camera.targetMm.x),
    mmToMeters(scene.camera.targetMm.y),
    mmToMeters(scene.camera.targetMm.z),
  ];

  return {
    manifestVersion: '2.0.0',
    exportedAt: new Date().toISOString(),
    projectId: options.projectId,
    projectCode: options.projectCode,
    projectName: options.projectName,
    customerId: options.customerId,
    customerName: options.customerName,
    designVersion: options.designVersion,
    // Three.js scene & GLB geometry are already in metres (mm * 0.001 applied once on mesh creation)
    unit: 'm',
    sourceEditorUnit: 'mm',
    mmToMetersFactor: 0.001,
    roomMeters: {
      length: mmToMeters(scene.room.lengthMm),
      width: mmToMeters(scene.room.widthMm),
      height: mmToMeters(scene.room.heightMm),
      wallThickness: mmToMeters(scene.room.wallThicknessMm || 150),
      floorMaterialId: scene.room.floorMaterialId,
      wallMaterialId: scene.room.wallMaterialId,
    },
    camera: {
      preset: options.cameraPreset,
      focalLengthMm: camMeta.focalLengthMm,
      fovDeg,
      positionMeters,
      targetMeters,
    },
    lighting: {
      preset: options.lightingPreset,
      colorTempKelvin: lightMeta.colorTempKelvin,
    },
    renderSettings: {
      qualityPreset: options.qualityPreset,
      width: options.width,
      height: options.height,
      samples: options.samples,
      denoising: options.denoising,
    },
    materials: collectSceneMaterialsMap(scene),
    objects: scene.objects
      .filter((o) => o.visible !== false)
      .map((obj) => ({
        id: obj.id,
        name: obj.name,
        category: obj.category,
        catalogId: obj.catalogId,
        dimensionsMm: { ...obj.dimensionsMm },
        positionMeters: [
          mmToMeters(obj.positionMm.x),
          mmToMeters(obj.positionMm.y),
          mmToMeters(obj.positionMm.z),
        ],
        rotationDeg: [obj.rotationDeg.x, obj.rotationDeg.y, obj.rotationDeg.z],
        materialSlots: {
          carcase: obj.cabinetConfig.carcaseMaterialId,
          shutter: obj.cabinetConfig.shutterMaterialId,
          countertop: obj.cabinetConfig.countertopMaterialId,
          hardware: obj.cabinetConfig.hardwareFinishId,
        },
      })),
    glbValidation: options.glbValidation,
  };
}
