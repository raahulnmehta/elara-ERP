import * as THREE from 'three';
import { findMaterialSpec, MATERIAL_CATALOGUE } from '../materials/materialLibrary';
import { MaterialSpec } from '../types/catalogue';
import { DesignSceneV1 } from '../types/scene';
import { PbrMaterialDescriptor } from '../types/render';

function hexToLinearRgb(hex: string): [number, number, number] {
  const c = new THREE.Color(hex);
  c.convertSRGBToLinear();
  return [Number(c.r.toFixed(4)), Number(c.g.toFixed(4)), Number(c.b.toFixed(4))];
}

function resolvePbrClass(spec: MaterialSpec): PbrMaterialDescriptor['pbrClass'] {
  if (spec.pbrClass) {
    return spec.pbrClass as PbrMaterialDescriptor['pbrClass'];
  }
  const id = spec.id.toLowerCase();
  const name = spec.name.toLowerCase();
  if (id.includes('beige') && name.includes('acrylic')) return 'beige_high_gloss_acrylic';
  if (name.includes('matte') && (name.includes('acrylic') || spec.category === 'shutter')) {
    return name.includes('pu') ? 'pu' : 'matte_acrylic';
  }
  if (name.includes('acrylic')) return 'beige_high_gloss_acrylic';
  if (name.includes('laminate')) return 'laminate';
  if (name.includes('veneer') || spec.proceduralPattern === 'wood_walnut') return 'veneer';
  if (spec.proceduralPattern === 'wood_oak') return 'woodgrain';
  if (name.includes('marble')) return 'marble';
  if (name.includes('quartz') || spec.proceduralPattern === 'calacatta_quartz') return 'quartz';
  if (spec.category === 'glass' || spec.transparent) return 'glass';
  if (name.includes('chrome')) return 'chrome';
  if (name.includes('steel') || name.includes('ss304')) return 'stainless_steel';
  if (name.includes('brass')) return 'brass';
  if (name.includes('aluminium') || name.includes('black')) return 'aluminium';
  return 'laminate';
}

export function convertSpecToPbrDescriptor(spec: MaterialSpec): PbrMaterialDescriptor {
  const pbrClass = resolvePbrClass(spec);
  let ior = 1.48;
  let coatWeight = spec.clearcoat ?? 0;
  let coatRoughness = 0.08;
  let transmissionWeight = 0;

  switch (pbrClass) {
    case 'beige_high_gloss_acrylic':
      ior = 1.49;
      coatWeight = Math.max(0.9, coatWeight);
      coatRoughness = 0.04;
      break;
    case 'matte_acrylic':
      ior = 1.49;
      coatWeight = 0.05;
      coatRoughness = 0.45;
      break;
    case 'pu':
      ior = 1.48;
      coatWeight = 0.12;
      coatRoughness = 0.35;
      break;
    case 'laminate':
      ior = 1.46;
      coatWeight = 0.04;
      coatRoughness = 0.42;
      break;
    case 'veneer':
      ior = 1.48;
      coatWeight = 0.22;
      coatRoughness = 0.25;
      break;
    case 'woodgrain':
      ior = 1.47;
      coatWeight = 0.1;
      coatRoughness = 0.38;
      break;
    case 'quartz':
      ior = 1.54;
      coatWeight = 0.65;
      coatRoughness = 0.08;
      break;
    case 'marble':
      ior = 1.5;
      coatWeight = 0.78;
      coatRoughness = 0.06;
      break;
    case 'glass':
      ior = 1.52;
      coatWeight = 0.85;
      coatRoughness = 0.03;
      transmissionWeight = spec.transparent ? 0.78 : 0.15;
      break;
    case 'aluminium':
    case 'stainless_steel':
    case 'chrome':
    case 'brass':
      ior = 2.5;
      coatWeight = 0;
      coatRoughness = 0.1;
      break;
  }

  return {
    materialId: spec.id,
    name: spec.name,
    pbrClass,
    baseColorHex: spec.colorHex,
    secondaryHex: spec.secondaryHex,
    baseColorLinear: hexToLinearRgb(spec.colorHex),
    roughness: spec.roughness,
    metallic: spec.metalness,
    ior,
    coatWeight,
    coatRoughness,
    transmissionWeight,
    proceduralPattern: spec.proceduralPattern,
  };
}

export function collectSceneMaterialsMap(scene: DesignSceneV1): Record<string, PbrMaterialDescriptor> {
  const ids = new Set<string>([
    scene.room.floorMaterialId,
    scene.room.wallMaterialId,
    'hw_matte_black',
    'hw_brushed_steel',
    'hw_brushed_brass',
    'shutter_fluted_bronze_glass',
    'carcase_linen_grey',
    'shutter_ivory_acrylic',
  ]);

  for (const obj of scene.objects) {
    ids.add(obj.cabinetConfig.carcaseMaterialId);
    ids.add(obj.cabinetConfig.shutterMaterialId);
    ids.add(obj.cabinetConfig.countertopMaterialId);
    ids.add(obj.cabinetConfig.hardwareFinishId);
  }

  // Ensure every catalog material is available if referenced dynamically
  for (const mat of MATERIAL_CATALOGUE) {
    if (ids.has(mat.id)) {
      ids.add(mat.id);
    }
  }

  const out: Record<string, PbrMaterialDescriptor> = {};
  ids.forEach((id) => {
    const spec = findMaterialSpec(id);
    out[spec.id] = convertSpecToPbrDescriptor(spec);
  });

  return out;
}
