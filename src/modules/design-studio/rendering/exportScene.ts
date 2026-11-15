import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { GlbValidationReport } from '../types/render';
import { DesignSceneV1 } from '../types/scene';
import { generateParametricParts } from '../geometry/cabinetGeometryEngine';
import { findMaterialSpec, getMaterialFromSpec, resolvePartMaterial } from '../materials/materialLibrary';
import { mmToMeters } from '../utils/units';

const EDITOR_ONLY_NAMES = new Set([
  'room-dimensions',
  'TransformControls',
  'TransformControlsGizmo',
  'TransformControlsPlane',
]);

function isEditorOnlyNode(node: THREE.Object3D): boolean {
  if (EDITOR_ONLY_NAMES.has(node.name)) return true;
  if (
    node instanceof THREE.Line ||
    node instanceof THREE.LineSegments ||
    node instanceof THREE.Sprite ||
    node instanceof THREE.Light ||
    node instanceof THREE.Camera ||
    node instanceof THREE.GridHelper
  ) {
    return true;
  }
  // @react-three/drei <Grid> uses a ShaderMaterial on a large plane mesh
  if (node instanceof THREE.Mesh && node.material && !Array.isArray(node.material)) {
    if (node.material instanceof THREE.ShaderMaterial) return true;
  }
  return false;
}

/**
 * Clones only real architectural room + visible cabinet geometry from the live THREE.Scene
 * into a clean export THREE.Scene without modifying the live editor scene or double-converting units.
 */
export function cloneExportableHierarchy(sourceScene: THREE.Scene): THREE.Scene {
  const exportScene = new THREE.Scene();
  exportScene.name = 'ElaraKitchenExportScene';

  const cloneFilteredSubtree = (node: THREE.Object3D): THREE.Object3D | null => {
    if (!node.visible || isEditorOnlyNode(node)) {
      return null;
    }

    if (node instanceof THREE.Mesh) {
      const clonedMesh = new THREE.Mesh(node.geometry, node.material);
      clonedMesh.name = node.name || 'kitchen_part';
      clonedMesh.position.copy(node.position);
      clonedMesh.rotation.copy(node.rotation);
      clonedMesh.scale.copy(node.scale);
      clonedMesh.userData = { ...node.userData };
      return clonedMesh;
    }

    if (node instanceof THREE.Group || node instanceof THREE.Scene) {
      const clonedGroup = new THREE.Group();
      clonedGroup.name = node.name || 'kitchen_group';
      clonedGroup.position.copy(node.position);
      clonedGroup.rotation.copy(node.rotation);
      clonedGroup.scale.copy(node.scale);
      clonedGroup.userData = { ...node.userData };

      for (const child of node.children) {
        const clonedChild = cloneFilteredSubtree(child);
        if (clonedChild) {
          clonedGroup.add(clonedChild);
        }
      }

      if (clonedGroup.children.length === 0) return null;
      return clonedGroup;
    }

    return null;
  };

  for (const child of sourceScene.children) {
    if (child.name === 'kitchen-room-shell' || child.name.startsWith('scene-object-')) {
      const cloned = cloneFilteredSubtree(child);
      if (cloned) exportScene.add(cloned);
    }
  }

  return exportScene;
}

/**
 * Deterministic fallback builder used in headless verification tests when no WebGL Canvas is mounted.
 * Uses the exact same mm -> m conversion (1x) and parametric geometry engine as KitchenViewport3D.
 */
export function buildThreeSceneFromCanonical(designScene: DesignSceneV1): THREE.Scene {
  const root = new THREE.Scene();
  root.name = 'ElaraKitchenHeadlessScene';

  const L = mmToMeters(designScene.room.lengthMm);
  const W = mmToMeters(designScene.room.widthMm);
  const H = mmToMeters(designScene.room.heightMm);
  const wallT = mmToMeters(designScene.room.wallThicknessMm || 150);

  const roomGroup = new THREE.Group();
  roomGroup.name = 'kitchen-room-shell';

  const floorMat = getMaterialFromSpec(findMaterialSpec(designScene.room.floorMaterialId, 'floor_warm_terrazzo'));
  const wallMat = getMaterialFromSpec(findMaterialSpec(designScene.room.wallMaterialId, 'wall_warm_alabaster'));

  const floor = new THREE.Mesh(new THREE.BoxGeometry(L, 0.05, W), floorMat);
  floor.name = 'room_floor_slab';
  floor.position.set(0, -0.025, 0);
  roomGroup.add(floor);

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(L + wallT * 2, H, wallT), wallMat);
  backWall.name = 'room_wall_back';
  backWall.position.set(0, H / 2, -W / 2 - wallT / 2);
  roomGroup.add(backWall);

  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(wallT, H, W), wallMat);
  leftWall.name = 'room_wall_left';
  leftWall.position.set(-L / 2 - wallT / 2, H / 2, 0);
  roomGroup.add(leftWall);

  const rightCurb = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, W), wallMat);
  rightCurb.name = 'room_wall_curb_right';
  rightCurb.position.set(L / 2 + 0.02, 0.06, 0);
  roomGroup.add(rightCurb);

  const skirtH = mmToMeters(designScene.room.skirtingHeightMm || 90);
  if (skirtH > 0) {
    const skirtMat = getMaterialFromSpec(findMaterialSpec('carcase_linen_grey', 'carcase_linen_grey'));
    const skirtBack = new THREE.Mesh(new THREE.BoxGeometry(L, skirtH, 0.016), skirtMat);
    skirtBack.name = 'room_skirting_back';
    skirtBack.position.set(0, skirtH / 2, -W / 2 + 0.008);
    roomGroup.add(skirtBack);

    const skirtLeft = new THREE.Mesh(new THREE.BoxGeometry(0.016, skirtH, W), skirtMat);
    skirtLeft.name = 'room_skirting_left';
    skirtLeft.position.set(-L / 2 + 0.008, skirtH / 2, 0);
    roomGroup.add(skirtLeft);
  }

  if (designScene.room.ceilingCornice) {
    const corniceMat = getMaterialFromSpec(findMaterialSpec('shutter_ivory_acrylic', 'shutter_ivory_acrylic'));
    const corniceBack = new THREE.Mesh(new THREE.BoxGeometry(L, 0.06, 0.04), corniceMat);
    corniceBack.name = 'room_cornice_back';
    corniceBack.position.set(0, H - 0.03, -W / 2 + 0.02);
    roomGroup.add(corniceBack);

    const corniceLeft = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.06, W), corniceMat);
    corniceLeft.name = 'room_cornice_left';
    corniceLeft.position.set(-L / 2 + 0.02, H - 0.03, 0);
    roomGroup.add(corniceLeft);
  }

  root.add(roomGroup);

  for (const obj of designScene.objects) {
    if (obj.visible === false) continue;
    const objGroup = new THREE.Group();
    objGroup.name = `scene-object-${obj.id}`;
    objGroup.position.set(mmToMeters(obj.positionMm.x), mmToMeters(obj.positionMm.y), mmToMeters(obj.positionMm.z));
    objGroup.rotation.set(
      THREE.MathUtils.degToRad(obj.rotationDeg.x),
      THREE.MathUtils.degToRad(obj.rotationDeg.y),
      THREE.MathUtils.degToRad(obj.rotationDeg.z)
    );

    const parts = generateParametricParts(obj);
    for (const part of parts) {
      const geo =
        part.geometry === 'cylinder'
          ? new THREE.CylinderGeometry(
              mmToMeters(part.radiusTopMm ?? part.dimensionsMm.width / 2),
              mmToMeters(part.radiusBottomMm ?? part.dimensionsMm.width / 2),
              mmToMeters(part.dimensionsMm.height),
              20
            )
          : new THREE.BoxGeometry(
              mmToMeters(part.dimensionsMm.width),
              mmToMeters(part.dimensionsMm.height),
              mmToMeters(part.dimensionsMm.depth)
            );
      const mat = resolvePartMaterial(part.materialSlot, obj.cabinetConfig);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.name = part.id;
      mesh.position.set(mmToMeters(part.offsetMm.x), mmToMeters(part.offsetMm.y), mmToMeters(part.offsetMm.z));
      if (part.rotationDeg) {
        mesh.rotation.set(
          THREE.MathUtils.degToRad(part.rotationDeg.x),
          THREE.MathUtils.degToRad(part.rotationDeg.y),
          THREE.MathUtils.degToRad(part.rotationDeg.z)
        );
      }
      objGroup.add(mesh);
    }

    root.add(objGroup);
  }

  return root;
}

/**
 * Validates an exported GLB buffer by re-importing it into a clean THREE.Scene via GLTFLoader.
 */
export async function validateExportedGlb(glbBuffer: ArrayBuffer): Promise<GlbValidationReport> {
  const errors: string[] = [];
  const bytes = new Uint8Array(glbBuffer);
  if (bytes.byteLength < 20) {
    return {
      valid: false,
      byteLength: bytes.byteLength,
      meshCount: 0,
      materialCount: 0,
      nodeCount: 0,
      boundsMeters: { min: [0, 0, 0], max: [0, 0, 0], size: [0, 0, 0] },
      errors: ['GLB buffer is empty or truncated'],
    };
  }

  const magic = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
  if (magic !== 'glTF') {
    errors.push(`Invalid GLB header magic "${magic}" (expected "glTF")`);
  }

  const loader = new GLTFLoader();
  try {
    const gltf = await loader.parseAsync(glbBuffer, '');
    const validationScene = new THREE.Scene();
    validationScene.add(gltf.scene);
    validationScene.updateMatrixWorld(true);

    let meshCount = 0;
    let nodeCount = 0;
    const matSet = new Set<string>();
    const box = new THREE.Box3();

    validationScene.traverse((obj) => {
      nodeCount++;
      if (obj instanceof THREE.Mesh) {
        meshCount++;
        box.expandByObject(obj);
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => {
          if (m) matSet.add(m.uuid);
        });
      }
    });

    if (meshCount === 0) {
      errors.push('Re-imported GLB contains 0 meshes');
    }

    const sizeVec = new THREE.Vector3();
    box.getSize(sizeVec);
    if (sizeVec.length() <= 0.01) {
      errors.push('Re-imported GLB bounding box is degenerate');
    }

    // Dispose temporary validation geometries
    validationScene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry?.dispose();
      }
    });

    return {
      valid: errors.length === 0,
      byteLength: bytes.byteLength,
      meshCount,
      materialCount: matSet.size,
      nodeCount,
      boundsMeters: {
        min: [Number(box.min.x.toFixed(3)), Number(box.min.y.toFixed(3)), Number(box.min.z.toFixed(3))],
        max: [Number(box.max.x.toFixed(3)), Number(box.max.y.toFixed(3)), Number(box.max.z.toFixed(3))],
        size: [Number(sizeVec.x.toFixed(3)), Number(sizeVec.y.toFixed(3)), Number(sizeVec.z.toFixed(3))],
      },
      errors,
    };
  } catch (err) {
    return {
      valid: false,
      byteLength: bytes.byteLength,
      meshCount: 0,
      materialCount: 0,
      nodeCount: 0,
      boundsMeters: { min: [0, 0, 0], max: [0, 0, 0], size: [0, 0, 0] },
      errors: [err instanceof Error ? err.message : String(err)],
    };
  }
}

export async function exportSceneToGlb(
  liveScene: THREE.Scene | null,
  fallbackCanonicalScene?: DesignSceneV1
): Promise<{ glbBuffer: ArrayBuffer; validation: GlbValidationReport }> {
  const sourceScene =
    liveScene || (fallbackCanonicalScene ? buildThreeSceneFromCanonical(fallbackCanonicalScene) : null);

  if (!sourceScene) {
    throw new Error('No 3D Three.js Scene is active to export.');
  }

  const exportScene = cloneExportableHierarchy(sourceScene);
  exportScene.updateMatrixWorld(true);

  const exporter = new GLTFExporter();
  const glbBuffer = await new Promise<ArrayBuffer>((resolve, reject) => {
    exporter.parse(
      exportScene,
      (result) => {
        if (result instanceof ArrayBuffer) {
          resolve(result);
        } else {
          reject(new Error('GLTFExporter returned JSON instead of binary GLB'));
        }
      },
      (error) => reject(error),
      {
        binary: true,
        onlyVisible: true,
        embedImages: true,
        includeCustomExtensions: true,
      }
    );
  });

  const validation = await validateExportedGlb(glbBuffer);
  if (!validation.valid) {
    throw new Error(`Exported GLB failed validation: ${validation.errors.join('; ')}`);
  }

  return { glbBuffer, validation };
}
