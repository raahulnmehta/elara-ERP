import * as THREE from 'three';
import { MaterialSpec, MaterialSlot, ProceduralPattern } from '../types/catalogue';
import { CabinetConfig } from '../types/scene';

export const MATERIAL_CATALOGUE: MaterialSpec[] = [
  // Shutters — Acrylic, PU, Veneer, Laminate, Woodgrain, Glass
  {
    id: 'shutter_beige_high_gloss_acrylic',
    name: 'Beige High-Gloss Acrylic',
    category: 'shutter',
    colorHex: '#e5d8c5',
    secondaryHex: '#d9c9b2',
    roughness: 0.08,
    metalness: 0.04,
    clearcoat: 0.96,
    proceduralPattern: 'solid',
    pbrClass: 'beige_high_gloss_acrylic',
    ratePerSqFtPaise: 175000,
  },
  {
    id: 'shutter_matte_acrylic',
    name: 'Warm Pebble Matte Acrylic',
    category: 'shutter',
    colorHex: '#cfc6b8',
    secondaryHex: '#c2b8a8',
    roughness: 0.56,
    metalness: 0.02,
    clearcoat: 0.05,
    proceduralPattern: 'solid',
    pbrClass: 'matte_acrylic',
    ratePerSqFtPaise: 155000,
  },
  {
    id: 'shutter_cashmere_matte',
    name: 'Cashmere Suede Matte (PU)',
    category: 'shutter',
    colorHex: '#ded5c8',
    secondaryHex: '#cfc3b3',
    roughness: 0.42,
    metalness: 0.04,
    clearcoat: 0.1,
    proceduralPattern: 'solid',
    pbrClass: 'pu',
    ratePerSqFtPaise: 145000,
  },
  {
    id: 'shutter_warm_walnut',
    name: 'American Walnut Veneer',
    category: 'shutter',
    colorHex: '#6e4930',
    secondaryHex: '#4b2f1c',
    roughness: 0.48,
    metalness: 0.05,
    clearcoat: 0.18,
    proceduralPattern: 'wood_walnut',
    ratePerSqFtPaise: 185000,
  },
  {
    id: 'shutter_nordic_oak',
    name: 'Nordic White Oak Laminate',
    category: 'shutter',
    colorHex: '#c8a982',
    secondaryHex: '#b28e63',
    roughness: 0.55,
    metalness: 0.02,
    proceduralPattern: 'wood_oak',
    ratePerSqFtPaise: 135000,
  },
  {
    id: 'shutter_sage_olive',
    name: 'Eucalyptus Sage Lacquer',
    category: 'shutter',
    colorHex: '#738276',
    secondaryHex: '#5e6d61',
    roughness: 0.36,
    metalness: 0.05,
    clearcoat: 0.15,
    proceduralPattern: 'solid',
    ratePerSqFtPaise: 155000,
  },
  {
    id: 'shutter_obsidian_acrylic',
    name: 'Obsidian High-Gloss Acrylic',
    category: 'shutter',
    colorHex: '#202630',
    secondaryHex: '#151920',
    roughness: 0.16,
    metalness: 0.12,
    clearcoat: 0.85,
    proceduralPattern: 'solid',
    ratePerSqFtPaise: 175000,
  },
  {
    id: 'shutter_ivory_acrylic',
    name: 'Alabaster Gloss Acrylic',
    category: 'shutter',
    colorHex: '#f5f2eb',
    secondaryHex: '#e6e0d5',
    roughness: 0.14,
    metalness: 0.06,
    clearcoat: 0.9,
    proceduralPattern: 'solid',
    ratePerSqFtPaise: 165000,
  },
  {
    id: 'shutter_fluted_bronze_glass',
    name: 'Fluted Bronze Glass',
    category: 'glass',
    colorHex: '#9c8c78',
    secondaryHex: '#5c4e3e',
    roughness: 0.18,
    metalness: 0.15,
    clearcoat: 0.8,
    opacity: 0.62,
    transparent: true,
    proceduralPattern: 'fluted_glass',
    ratePerSqFtPaise: 210000,
  },

  // Carcase
  {
    id: 'carcase_birch_hdhmr',
    name: 'Frost Birch HDHMR 18mm',
    category: 'carcase',
    colorHex: '#e8e3da',
    secondaryHex: '#dcd5c9',
    roughness: 0.68,
    metalness: 0.02,
    proceduralPattern: 'solid',
    ratePerSqFtPaise: 95000,
  },
  {
    id: 'carcase_linen_grey',
    name: 'Linen Anthracite BWP',
    category: 'carcase',
    colorHex: '#51565e',
    secondaryHex: '#3e4249',
    roughness: 0.62,
    metalness: 0.04,
    proceduralPattern: 'solid',
    ratePerSqFtPaise: 105000,
  },

  // Countertops — Quartz & Marble
  {
    id: 'top_pure_white_quartz',
    name: 'Pure White Sparkle Quartz',
    category: 'countertop',
    colorHex: '#f6f5f2',
    secondaryHex: '#e6e4de',
    roughness: 0.14,
    metalness: 0.03,
    clearcoat: 0.72,
    proceduralPattern: 'calacatta_quartz',
    pbrClass: 'quartz',
    ratePerSqFtPaise: 60000,
  },
  {
    id: 'top_calacatta_quartz',
    name: 'Calacatta Gold Quartz',
    category: 'countertop',
    colorHex: '#f3f1ec',
    secondaryHex: '#b9a68b',
    roughness: 0.18,
    metalness: 0.04,
    clearcoat: 0.65,
    proceduralPattern: 'calacatta_quartz',
    pbrClass: 'quartz',
    ratePerSqFtPaise: 62000,
  },
  {
    id: 'top_statuario_marble',
    name: 'Italian Statuario Marble',
    category: 'countertop',
    colorHex: '#f4f2ee',
    secondaryHex: '#8d9196',
    roughness: 0.15,
    metalness: 0.02,
    clearcoat: 0.75,
    proceduralPattern: 'calacatta_quartz',
    pbrClass: 'marble',
    ratePerSqFtPaise: 78000,
  },
  {
    id: 'top_pietra_grey_quartz',
    name: 'Pietra Grey Quartz',
    category: 'countertop',
    colorHex: '#43464b',
    secondaryHex: '#d9d7d2',
    roughness: 0.22,
    metalness: 0.05,
    clearcoat: 0.55,
    proceduralPattern: 'calacatta_quartz',
    pbrClass: 'quartz',
    ratePerSqFtPaise: 58000,
  },

  // Hardware & Metals — Brass, Aluminium, Steel, Chrome
  {
    id: 'hw_brushed_brass',
    name: 'Brushed Champagne Brass',
    category: 'hardware',
    colorHex: '#c8a35a',
    secondaryHex: '#9e7c3a',
    roughness: 0.3,
    metalness: 0.88,
    proceduralPattern: 'brushed_metal',
    pbrClass: 'brass',
    ratePerSqFtPaise: 0,
  },
  {
    id: 'hw_anodized_aluminium',
    name: 'Anodized Champagne Aluminium (Gola)',
    category: 'hardware',
    colorHex: '#c4bfb6',
    secondaryHex: '#a59f94',
    roughness: 0.26,
    metalness: 0.9,
    proceduralPattern: 'brushed_metal',
    pbrClass: 'aluminium',
    ratePerSqFtPaise: 0,
  },
  {
    id: 'hw_matte_black',
    name: 'Anodized Matte Black Aluminium',
    category: 'hardware',
    colorHex: '#1f2226',
    secondaryHex: '#121417',
    roughness: 0.44,
    metalness: 0.72,
    proceduralPattern: 'brushed_metal',
    pbrClass: 'aluminium',
    ratePerSqFtPaise: 0,
  },
  {
    id: 'hw_brushed_steel',
    name: 'SS304 Brushed Stainless Steel',
    category: 'hardware',
    colorHex: '#b8bec6',
    secondaryHex: '#8d949e',
    roughness: 0.28,
    metalness: 0.92,
    proceduralPattern: 'brushed_metal',
    pbrClass: 'stainless_steel',
    ratePerSqFtPaise: 0,
  },
  {
    id: 'hw_polished_chrome',
    name: 'Polished Architectural Chrome',
    category: 'hardware',
    colorHex: '#e2e6eb',
    secondaryHex: '#cfd5dd',
    roughness: 0.06,
    metalness: 0.98,
    proceduralPattern: 'solid',
    pbrClass: 'chrome',
    ratePerSqFtPaise: 0,
  },

  // Room Floors & Walls
  {
    id: 'floor_warm_terrazzo',
    name: 'Warm Italian Porcelain Tile',
    category: 'floor',
    colorHex: '#d8d2c7',
    secondaryHex: '#bcb3a4',
    roughness: 0.52,
    metalness: 0.03,
    proceduralPattern: 'terrazzo_tile',
    ratePerSqFtPaise: 0,
  },
  {
    id: 'floor_oak_herringbone',
    name: 'Engineered Oak Flooring',
    category: 'floor',
    colorHex: '#b8946b',
    secondaryHex: '#957149',
    roughness: 0.46,
    metalness: 0.03,
    proceduralPattern: 'wood_oak',
    ratePerSqFtPaise: 0,
  },
  {
    id: 'wall_warm_alabaster',
    name: 'Warm Alabaster Plaster',
    category: 'wall',
    colorHex: '#efeae2',
    secondaryHex: '#e2dbd0',
    roughness: 0.88,
    metalness: 0.0,
    proceduralPattern: 'matte_plaster',
    ratePerSqFtPaise: 0,
  },
  {
    id: 'wall_stone_greige',
    name: 'Architectural Greige Limewash',
    category: 'wall',
    colorHex: '#d4cdc2',
    secondaryHex: '#c3bbb0',
    roughness: 0.9,
    metalness: 0.0,
    proceduralPattern: 'matte_plaster',
    ratePerSqFtPaise: 0,
  },
];

export function findMaterialSpec(id?: string, fallbackId = 'shutter_cashmere_matte'): MaterialSpec {
  return (
    MATERIAL_CATALOGUE.find((m) => m.id === id) ||
    MATERIAL_CATALOGUE.find((m) => m.id === fallbackId) ||
    MATERIAL_CATALOGUE[0]
  );
}

export function getMaterialsByCategory(category: MaterialSpec['category']): MaterialSpec[] {
  return MATERIAL_CATALOGUE.filter((m) => m.category === category);
}

const textureCache = new Map<string, THREE.CanvasTexture>();
const materialCache = new Map<string, THREE.Material>();

function createProceduralTexture(
  pattern: ProceduralPattern,
  primaryHex: string,
  secondaryHex: string,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined' || pattern === 'solid') return null;

  const key = `${pattern}|${primaryHex}|${secondaryHex}|${repeatX}|${repeatY}`;
  const existing = textureCache.get(key);
  if (existing) return existing;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = primaryHex;
  ctx.fillRect(0, 0, size, size);

  if (pattern === 'wood_oak' || pattern === 'wood_walnut') {
    ctx.strokeStyle = secondaryHex;
    ctx.globalAlpha = pattern === 'wood_walnut' ? 0.34 : 0.24;
    for (let i = 0; i < 64; i++) {
      const xBase = (i / 64) * size;
      ctx.lineWidth = 1 + (i % 3);
      ctx.beginPath();
      ctx.moveTo(xBase, 0);
      for (let y = 0; y <= size; y += 16) {
        const wave = Math.sin((y / size) * Math.PI * 2 + i * 0.4) * 4;
        ctx.lineTo(xBase + wave, y);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  } else if (pattern === 'calacatta_quartz') {
    ctx.strokeStyle = secondaryHex;
    ctx.globalAlpha = 0.28;
    for (let v = 0; v < 7; v++) {
      ctx.lineWidth = v % 2 === 0 ? 2.2 : 1.1;
      ctx.beginPath();
      let x = (v * 43) % size;
      let y = 0;
      ctx.moveTo(x, y);
      for (let step = 1; step <= 10; step++) {
        x += Math.sin(step * 1.1 + v) * 18 + 10;
        y = (step / 10) * size;
        ctx.lineTo(x % size, y);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  } else if (pattern === 'terrazzo_tile') {
    // 2x2 architectural tile grout grid + subtle mineral flecks
    ctx.strokeStyle = secondaryHex;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, size - 2, size - 2);
    ctx.beginPath();
    ctx.moveTo(size / 2, 0);
    ctx.lineTo(size / 2, size);
    ctx.moveTo(0, size / 2);
    ctx.lineTo(size, size / 2);
    ctx.stroke();

    ctx.fillStyle = secondaryHex;
    ctx.globalAlpha = 0.22;
    for (let p = 0; p < 110; p++) {
      const px = ((p * 73) % (size - 8)) + 4;
      const py = ((p * 137) % (size - 8)) + 4;
      ctx.fillRect(px, py, (p % 3) + 1, (p % 2) + 1);
    }
    ctx.globalAlpha = 1;
  } else if (pattern === 'brushed_metal') {
    ctx.strokeStyle = secondaryHex;
    ctx.globalAlpha = 0.16;
    ctx.lineWidth = 1;
    for (let y = 0; y < size; y += 3) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  } else if (pattern === 'matte_plaster') {
    ctx.fillStyle = secondaryHex;
    ctx.globalAlpha = 0.12;
    for (let p = 0; p < 180; p++) {
      const px = (p * 59) % size;
      const py = (p * 97) % size;
      ctx.fillRect(px, py, 3, 2);
    }
    ctx.globalAlpha = 1;
  } else if (pattern === 'fluted_glass') {
    for (let x = 0; x < size; x += 12) {
      ctx.fillStyle = secondaryHex;
      ctx.globalAlpha = 0.38;
      ctx.fillRect(x, 0, 5, size);
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = 0.25;
      ctx.fillRect(x + 5, 0, 3, size);
    }
    ctx.globalAlpha = 1;
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.needsUpdate = true;
  textureCache.set(key, texture);
  return texture;
}

export function getMaterialFromSpec(spec: MaterialSpec, repeatX = 1, repeatY = 1): THREE.Material {
  const cacheKey = `${spec.id}|${repeatX}|${repeatY}`;
  const cached = materialCache.get(cacheKey);
  if (cached) return cached;

  const map = createProceduralTexture(
    spec.proceduralPattern,
    spec.colorHex,
    spec.secondaryHex || spec.colorHex,
    repeatX,
    repeatY
  );

  let mat: THREE.Material;
  if (spec.clearcoat || spec.transparent) {
    mat = new THREE.MeshPhysicalMaterial({
      name: spec.id,
      color: map ? '#ffffff' : spec.colorHex,
      ...(map ? { map } : {}),
      roughness: spec.roughness,
      metalness: spec.metalness,
      clearcoat: spec.clearcoat ?? 0,
      clearcoatRoughness: 0.14,
      transparent: spec.transparent ?? false,
      opacity: spec.opacity ?? 1,
    });
  } else {
    mat = new THREE.MeshStandardMaterial({
      name: spec.id,
      color: map ? '#ffffff' : spec.colorHex,
      ...(map ? { map } : {}),
      roughness: spec.roughness,
      metalness: spec.metalness,
    });
  }

  mat.userData = {
    elaraMaterialId: spec.id,
    elaraMaterialName: spec.name,
    pbrClass: spec.pbrClass || spec.category,
  };

  materialCache.set(cacheKey, mat);
  return mat;
}

export function resolvePartMaterial(slot: MaterialSlot, config: CabinetConfig): THREE.Material {
  switch (slot) {
    case 'carcase':
      return getMaterialFromSpec(findMaterialSpec(config.carcaseMaterialId, 'carcase_birch_hdhmr'));
    case 'shutter': {
      if (config.doorStyle === 'fluted_glass') {
        return getMaterialFromSpec(findMaterialSpec('shutter_fluted_bronze_glass'));
      }
      return getMaterialFromSpec(findMaterialSpec(config.shutterMaterialId, 'shutter_cashmere_matte'));
    }
    case 'countertop':
      return getMaterialFromSpec(findMaterialSpec(config.countertopMaterialId, 'top_calacatta_quartz'));
    case 'hardware':
      return getMaterialFromSpec(findMaterialSpec(config.hardwareFinishId, 'hw_brushed_brass'));
    case 'plinth':
      return getMaterialFromSpec(findMaterialSpec('hw_matte_black'));
    case 'sink_steel':
      return getMaterialFromSpec(findMaterialSpec('hw_brushed_steel'));
    case 'appliance_body': {
      const key = 'builtin_appliance_steel';
      if (!materialCache.has(key)) {
        const m = new THREE.MeshStandardMaterial({
          name: 'builtin_appliance_steel',
          color: '#2c323b',
          roughness: 0.3,
          metalness: 0.78,
        });
        m.userData = { elaraMaterialId: 'hw_brushed_steel', pbrClass: 'stainless_steel' };
        materialCache.set(key, m);
      }
      return materialCache.get(key)!;
    }
    case 'glass_dark': {
      const key = 'builtin_glass_dark';
      if (!materialCache.has(key)) {
        const m = new THREE.MeshPhysicalMaterial({
          name: 'builtin_glass_dark',
          color: '#11161d',
          roughness: 0.08,
          metalness: 0.25,
          clearcoat: 0.95,
        });
        m.userData = { elaraMaterialId: 'shutter_fluted_bronze_glass', pbrClass: 'glass' };
        materialCache.set(key, m);
      }
      return materialCache.get(key)!;
    }
    case 'accent':
    default: {
      const key = 'builtin_accent_amber';
      if (!materialCache.has(key)) {
        const m = new THREE.MeshStandardMaterial({
          name: 'builtin_accent_amber',
          color: '#c8a35a',
          roughness: 0.35,
          metalness: 0.85,
        });
        m.userData = { elaraMaterialId: 'hw_brushed_brass', pbrClass: 'brass' };
        materialCache.set(key, m);
      }
      return materialCache.get(key)!;
    }
  }
}
