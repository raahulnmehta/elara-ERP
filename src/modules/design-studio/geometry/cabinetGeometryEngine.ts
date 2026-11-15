/**
 * Pure Parametric Cabinet & Kitchen Asset Geometry Engine.
 *
 * Architectural Rule 2: Completely independent of React, UI, Three.js, and external rendering providers.
 * Consumes canonical `SceneObject` (millimetres) and emits `ParametricPartSpec[]` in millimetres
 * relative to bottom-center local origin (0, 0, 0) where +Z faces forward into the kitchen.
 */

import { ParametricPartSpec } from '../types/catalogue';
import { SceneObject } from '../types/scene';

const SHUTTER_THICKNESS_MM = 19;
const SHUTTER_GAP_MM = 3;
const COUNTERTOP_THICKNESS_MM = 36;
const COUNTERTOP_OVERHANG_MM = 20;

export function generateParametricParts(obj: SceneObject): ParametricPartSpec[] {
  const W = Math.max(150, obj.dimensionsMm.width);
  const H = Math.max(20, obj.dimensionsMm.height);
  const D = Math.max(100, obj.dimensionsMm.depth);
  const cfg = obj.cabinetConfig;

  switch (obj.category) {
    case 'countertop':
      return buildIndependentCountertop(obj.id, W, H, D);
    case 'appliance':
      return buildRefrigeratorParts(obj.id, W, H, D);
    case 'tall_unit':
      return buildTallOvenTowerParts(obj.id, W, H, D, cfg);
    case 'wall_cabinet':
      return buildWallCabinetParts(obj.id, W, H, D, cfg);
    case 'sink_unit':
      return buildBaseCabinetParts(obj.id, W, H, D, cfg, 'sink');
    case 'hob_unit':
      return buildBaseCabinetParts(obj.id, W, H, D, cfg, 'hob');
    case 'base_cabinet':
    default:
      return buildBaseCabinetParts(obj.id, W, H, D, cfg, 'standard');
  }
}

function buildIndependentCountertop(id: string, W: number, H: number, D: number): ParametricPartSpec[] {
  const slabThickness = Math.max(20, Math.min(80, H));
  const upstandHeight = 75;
  const upstandDepth = 20;

  return [
    {
      id: `${id}_slab`,
      role: 'countertop_slab',
      label: 'Quartz Countertop Slab',
      geometry: 'box',
      dimensionsMm: { width: W, height: slabThickness, depth: D },
      offsetMm: { x: 0, y: slabThickness / 2, z: 0 },
      materialSlot: 'countertop',
    },
    {
      id: `${id}_upstand`,
      role: 'countertop_upstand',
      label: 'Rear Backsplash Upstand',
      geometry: 'box',
      dimensionsMm: { width: W, height: upstandHeight, depth: upstandDepth },
      offsetMm: {
        x: 0,
        y: slabThickness + upstandHeight / 2,
        z: -D / 2 + upstandDepth / 2,
      },
      materialSlot: 'countertop',
    },
  ];
}

function buildBaseCabinetParts(
  id: string,
  W: number,
  H: number,
  D: number,
  cfg: SceneObject['cabinetConfig'],
  variant: 'standard' | 'sink' | 'hob'
): ParametricPartSpec[] {
  const parts: ParametricPartSpec[] = [];
  const t = Math.max(12, Math.min(25, cfg.boardThicknessMm || 18));
  const backT = Math.max(6, Math.min(18, cfg.backPanelThicknessMm || 8));
  const plinthH = Math.max(60, Math.min(150, cfg.plinthHeightMm || 100));
  const hasTop = Boolean(cfg.hasIntegratedCountertop) || variant !== 'standard';
  const topH = hasTop ? COUNTERTOP_THICKNESS_MM : 0;

  const carcaseD = Math.max(150, D - SHUTTER_THICKNESS_MM);
  const carcaseCenterZ = -SHUTTER_THICKNESS_MM / 2;
  const carcaseH = Math.max(200, H - plinthH - topH);
  const carcaseBottomY = plinthH;
  const innerW = Math.max(60, W - t * 2);

  // 1. Recessed Toe-Kick Plinth
  const plinthRecess = 45;
  const plinthD = Math.max(120, carcaseD - plinthRecess);
  parts.push({
    id: `${id}_plinth`,
    role: 'plinth',
    label: 'Recessed Toe-Kick Plinth',
    geometry: 'box',
    dimensionsMm: { width: W - 4, height: plinthH, depth: plinthD },
    offsetMm: { x: 0, y: plinthH / 2, z: carcaseCenterZ - plinthRecess / 2 },
    materialSlot: 'plinth',
  });

  // 2. Carcase Left & Right Side Gables
  parts.push(
    {
      id: `${id}_gable_left`,
      role: 'carcase_side',
      label: 'Left Side Panel',
      geometry: 'box',
      dimensionsMm: { width: t, height: carcaseH, depth: carcaseD },
      offsetMm: { x: -W / 2 + t / 2, y: carcaseBottomY + carcaseH / 2, z: carcaseCenterZ },
      materialSlot: 'carcase',
    },
    {
      id: `${id}_gable_right`,
      role: 'carcase_side',
      label: 'Right Side Panel',
      geometry: 'box',
      dimensionsMm: { width: t, height: carcaseH, depth: carcaseD },
      offsetMm: { x: W / 2 - t / 2, y: carcaseBottomY + carcaseH / 2, z: carcaseCenterZ },
      materialSlot: 'carcase',
    }
  );

  // 3. Bottom Deck & Top Stretcher Rails
  parts.push({
    id: `${id}_bottom_deck`,
    role: 'carcase_bottom',
    label: 'Bottom Deck Panel',
    geometry: 'box',
    dimensionsMm: { width: innerW, height: t, depth: carcaseD },
    offsetMm: { x: 0, y: carcaseBottomY + t / 2, z: carcaseCenterZ },
    materialSlot: 'carcase',
  });

  parts.push(
    {
      id: `${id}_top_rail_front`,
      role: 'carcase_rail',
      label: 'Top Front Stretcher',
      geometry: 'box',
      dimensionsMm: { width: innerW, height: t, depth: 90 },
      offsetMm: {
        x: 0,
        y: carcaseBottomY + carcaseH - t / 2,
        z: carcaseCenterZ + carcaseD / 2 - 45,
      },
      materialSlot: 'carcase',
    },
    {
      id: `${id}_top_rail_back`,
      role: 'carcase_rail',
      label: 'Top Rear Stretcher',
      geometry: 'box',
      dimensionsMm: { width: innerW, height: t, depth: 90 },
      offsetMm: {
        x: 0,
        y: carcaseBottomY + carcaseH - t / 2,
        z: carcaseCenterZ - carcaseD / 2 + 45,
      },
      materialSlot: 'carcase',
    }
  );

  // 4. Recessed Back Panel
  parts.push({
    id: `${id}_back_panel`,
    role: 'carcase_back',
    label: 'Back Panel (8mm)',
    geometry: 'box',
    dimensionsMm: { width: innerW, height: carcaseH - t * 2, depth: backT },
    offsetMm: {
      x: 0,
      y: carcaseBottomY + carcaseH / 2,
      z: carcaseCenterZ - carcaseD / 2 + backT / 2 + 12,
    },
    materialSlot: 'carcase',
  });

  // 5. Internal Adjustable Shelves (if shutters & shelfCount > 0)
  const drawerCount = Math.max(0, Math.min(4, cfg.drawerCount || 0));
  const doorCount = drawerCount > 0 ? 0 : Math.max(1, Math.min(3, cfg.doorCount || (W >= 700 ? 2 : 1)));
  const shelfCount = drawerCount > 0 ? 0 : Math.max(0, Math.min(4, cfg.shelfCount ?? 1));

  for (let s = 0; s < shelfCount; s++) {
    const shelfY = carcaseBottomY + ((s + 1) / (shelfCount + 1)) * carcaseH;
    parts.push({
      id: `${id}_shelf_${s}`,
      role: 'shelf',
      label: `Adjustable Shelf ${s + 1}`,
      geometry: 'box',
      dimensionsMm: { width: innerW - 2, height: t, depth: carcaseD - 45 },
      offsetMm: { x: 0, y: shelfY, z: carcaseCenterZ - 10 },
      materialSlot: 'carcase',
    });
  }

  // 6. Front Shutters or Drawer Fronts + Handles
  const frontZ = D / 2 - SHUTTER_THICKNESS_MM / 2;
  if (drawerCount > 0) {
    const totalGaps = (drawerCount + 1) * SHUTTER_GAP_MM;
    const usableH = carcaseH - totalGaps;
    // Standard ergonomic kitchen drawer split: top cutlery drawer shallower if 3 drawers
    const weights =
      drawerCount === 3 ? [0.22, 0.39, 0.39] : drawerCount === 2 ? [0.46, 0.54] : Array(drawerCount).fill(1 / drawerCount);

    let cursorY = carcaseBottomY + carcaseH - SHUTTER_GAP_MM;
    for (let i = 0; i < drawerCount; i++) {
      const dh = usableH * weights[i];
      const dw = W - SHUTTER_GAP_MM * 2;
      const centerY = cursorY - dh / 2;
      parts.push({
        id: `${id}_drawer_${i}`,
        role: 'drawer_front',
        label: `Drawer Fascia ${i + 1}`,
        geometry: 'box',
        dimensionsMm: { width: dw, height: dh, depth: SHUTTER_THICKNESS_MM },
        offsetMm: { x: 0, y: centerY, z: frontZ },
        materialSlot: 'shutter',
      });

      if (cfg.handleStyle !== 'none') {
        if (cfg.handleStyle === 'gola_profile') {
          parts.push({
            id: `${id}_drawer_gola_${i}`,
            role: 'handle',
            label: 'Gola Recessed Handle Channel',
            geometry: 'box',
            dimensionsMm: { width: dw - 6, height: 14, depth: 10 },
            offsetMm: { x: 0, y: centerY + dh / 2 - 7, z: frontZ + SHUTTER_THICKNESS_MM / 2 + 2 },
            materialSlot: 'hardware',
          });
        } else if (cfg.handleStyle === 'knob') {
          parts.push({
            id: `${id}_drawer_knob_${i}`,
            role: 'handle',
            label: 'Drawer Knob',
            geometry: 'cylinder',
            dimensionsMm: { width: 28, height: 24, depth: 28 },
            offsetMm: { x: 0, y: centerY, z: frontZ + SHUTTER_THICKNESS_MM / 2 + 12 },
            rotationDeg: { x: 90, y: 0, z: 0 },
            materialSlot: 'hardware',
            radiusTopMm: 14,
            radiusBottomMm: 10,
          });
        } else {
          parts.push({
            id: `${id}_drawer_handle_${i}`,
            role: 'handle',
            label: `Drawer Pull Handle ${i + 1}`,
            geometry: 'box',
            dimensionsMm: { width: Math.min(260, Math.max(120, dw * 0.45)), height: 14, depth: 26 },
            offsetMm: { x: 0, y: centerY + Math.min(35, dh * 0.22), z: frontZ + SHUTTER_THICKNESS_MM / 2 + 13 },
            materialSlot: 'hardware',
          });
        }
      }
      cursorY -= dh + SHUTTER_GAP_MM;
    }
  } else {
    const totalGapW = (doorCount + 1) * SHUTTER_GAP_MM;
    const doorW = (W - totalGapW) / doorCount;
    const doorH = carcaseH - SHUTTER_GAP_MM * 2;
    const doorCenterY = carcaseBottomY + carcaseH / 2;

    for (let d = 0; d < doorCount; d++) {
      const doorCenterX = -W / 2 + SHUTTER_GAP_MM + doorW / 2 + d * (doorW + SHUTTER_GAP_MM);
      parts.push(...buildDoorPanelWithHandle(`${id}_door_${d}`, doorW, doorH, doorCenterX, doorCenterY, frontZ, cfg, d, doorCount, 'base'));
    }
  }

  // 7. Optional Integrated Countertop + Sink or Hob Fixtures
  if (hasTop) {
    const topW = W + 4;
    const topD = D + COUNTERTOP_OVERHANG_MM;
    const topY = carcaseBottomY + carcaseH + topH / 2;
    const topZ = COUNTERTOP_OVERHANG_MM / 2;

    parts.push({
      id: `${id}_countertop`,
      role: 'countertop',
      label: 'Integrated Countertop Deck',
      geometry: 'box',
      dimensionsMm: { width: topW, height: topH, depth: topD },
      offsetMm: { x: 0, y: topY, z: topZ },
      materialSlot: 'countertop',
    });

    const deckSurfaceY = carcaseBottomY + carcaseH + topH;

    if (variant === 'sink') {
      const basinW = Math.min(W - 90, 520);
      const basinD = Math.min(D - 140, 420);
      const rimThickness = 12;
      // SS Rim Frame + Dark Inner Bowl + Tall Gooseneck Mixer Faucet
      parts.push(
        {
          id: `${id}_sink_rim`,
          role: 'sink_rim',
          label: 'SS304 Undermount Rim',
          geometry: 'box',
          dimensionsMm: { width: basinW + 32, height: 6, depth: basinD + 32 },
          offsetMm: { x: 0, y: deckSurfaceY + 3, z: topZ + 10 },
          materialSlot: 'sink_steel',
        },
        {
          id: `${id}_sink_bowl_inner`,
          role: 'sink_basin',
          label: 'Sink Basin Cavity',
          geometry: 'box',
          dimensionsMm: { width: basinW - rimThickness, height: 4, depth: basinD - rimThickness },
          offsetMm: { x: 0, y: deckSurfaceY + 5, z: topZ + 10 },
          materialSlot: 'appliance_body',
        },
        // Gooseneck Faucet Assembly
        {
          id: `${id}_faucet_base`,
          role: 'faucet',
          label: 'Faucet Collar',
          geometry: 'cylinder',
          dimensionsMm: { width: 42, height: 22, depth: 42 },
          offsetMm: { x: 0, y: deckSurfaceY + 11, z: topZ - basinD / 2 - 42 },
          materialSlot: 'sink_steel',
          radiusTopMm: 18,
          radiusBottomMm: 21,
        },
        {
          id: `${id}_faucet_stem`,
          role: 'faucet',
          label: 'Mixer Vertical Stem',
          geometry: 'cylinder',
          dimensionsMm: { width: 22, height: 240, depth: 22 },
          offsetMm: { x: 0, y: deckSurfaceY + 130, z: topZ - basinD / 2 - 42 },
          materialSlot: 'sink_steel',
          radiusTopMm: 11,
          radiusBottomMm: 12,
        },
        {
          id: `${id}_faucet_arm`,
          role: 'faucet',
          label: 'Gooseneck Spout Arm',
          geometry: 'box',
          dimensionsMm: { width: 20, height: 20, depth: 155 },
          offsetMm: { x: 0, y: deckSurfaceY + 245, z: topZ - basinD / 2 + 30 },
          materialSlot: 'sink_steel',
        },
        {
          id: `${id}_faucet_tip`,
          role: 'faucet',
          label: 'Spout Nozzle',
          geometry: 'cylinder',
          dimensionsMm: { width: 22, height: 42, depth: 22 },
          offsetMm: { x: 0, y: deckSurfaceY + 225, z: topZ - basinD / 2 + 102 },
          materialSlot: 'sink_steel',
          radiusTopMm: 10,
          radiusBottomMm: 12,
        }
      );
    }

    if (variant === 'hob') {
      const hobW = Math.min(W - 80, 760);
      const hobD = Math.min(D - 110, 500);
      const hobZ = topZ + 10;
      parts.push({
        id: `${id}_hob_glass`,
        role: 'hob_plate',
        label: 'Toughened Black Glass Hob Plate',
        geometry: 'box',
        dimensionsMm: { width: hobW, height: 14, depth: hobD },
        offsetMm: { x: 0, y: deckSurfaceY + 7, z: hobZ },
        materialSlot: 'glass_dark',
      });

      const burnerOffsets = [
        { x: -hobW * 0.27, z: -hobD * 0.22, r: 58 },
        { x: hobW * 0.27, z: -hobD * 0.22, r: 48 },
        { x: -hobW * 0.27, z: hobD * 0.2, r: 46 },
        { x: hobW * 0.27, z: hobD * 0.2, r: 54 },
      ];
      burnerOffsets.forEach((b, idx) => {
        parts.push(
          {
            id: `${id}_hob_grate_${idx}`,
            role: 'hob_grate',
            label: `Cast Iron Pan Support ${idx + 1}`,
            geometry: 'box',
            dimensionsMm: { width: b.r * 2.4, height: 16, depth: b.r * 2.4 },
            offsetMm: { x: b.x, y: deckSurfaceY + 20, z: hobZ + b.z },
            materialSlot: 'plinth',
          },
          {
            id: `${id}_hob_burner_${idx}`,
            role: 'hob_burner',
            label: `Brass Sabaf Burner ${idx + 1}`,
            geometry: 'cylinder',
            dimensionsMm: { width: b.r * 1.4, height: 12, depth: b.r * 1.4 },
            offsetMm: { x: b.x, y: deckSurfaceY + 22, z: hobZ + b.z },
            materialSlot: 'accent',
            radiusTopMm: b.r * 0.65,
            radiusBottomMm: b.r * 0.72,
          }
        );
      });

      // 4 front control knobs
      for (let k = 0; k < 4; k++) {
        const kx = -hobW * 0.25 + k * (hobW * 0.16);
        parts.push({
          id: `${id}_hob_knob_${k}`,
          role: 'hob_knob',
          label: `Hob Rotary Knob ${k + 1}`,
          geometry: 'cylinder',
          dimensionsMm: { width: 28, height: 18, depth: 28 },
          offsetMm: { x: kx, y: deckSurfaceY + 20, z: hobZ + hobD / 2 - 28 },
          materialSlot: 'hardware',
          radiusTopMm: 13,
          radiusBottomMm: 14,
        });
      }
    }
  }

  return parts;
}

function buildWallCabinetParts(
  id: string,
  W: number,
  H: number,
  D: number,
  cfg: SceneObject['cabinetConfig']
): ParametricPartSpec[] {
  const parts: ParametricPartSpec[] = [];
  const t = Math.max(12, Math.min(25, cfg.boardThicknessMm || 18));
  const backT = Math.max(6, Math.min(18, cfg.backPanelThicknessMm || 8));
  const carcaseD = Math.max(120, D - SHUTTER_THICKNESS_MM);
  const carcaseCenterZ = -SHUTTER_THICKNESS_MM / 2;
  const innerW = Math.max(60, W - t * 2);

  // Side Gables
  parts.push(
    {
      id: `${id}_gable_left`,
      role: 'carcase_side',
      label: 'Left Wall Gable',
      geometry: 'box',
      dimensionsMm: { width: t, height: H, depth: carcaseD },
      offsetMm: { x: -W / 2 + t / 2, y: H / 2, z: carcaseCenterZ },
      materialSlot: 'carcase',
    },
    {
      id: `${id}_gable_right`,
      role: 'carcase_side',
      label: 'Right Wall Gable',
      geometry: 'box',
      dimensionsMm: { width: t, height: H, depth: carcaseD },
      offsetMm: { x: W / 2 - t / 2, y: H / 2, z: carcaseCenterZ },
      materialSlot: 'carcase',
    },
    {
      id: `${id}_top_panel`,
      role: 'carcase_top',
      label: 'Top Panel',
      geometry: 'box',
      dimensionsMm: { width: innerW, height: t, depth: carcaseD },
      offsetMm: { x: 0, y: H - t / 2, z: carcaseCenterZ },
      materialSlot: 'carcase',
    },
    {
      id: `${id}_bottom_panel`,
      role: 'carcase_bottom',
      label: 'Bottom Panel',
      geometry: 'box',
      dimensionsMm: { width: innerW, height: t, depth: carcaseD },
      offsetMm: { x: 0, y: t / 2, z: carcaseCenterZ },
      materialSlot: 'carcase',
    },
    {
      id: `${id}_back_panel`,
      role: 'carcase_back',
      label: 'Back Panel',
      geometry: 'box',
      dimensionsMm: { width: innerW, height: H - t * 2, depth: backT },
      offsetMm: { x: 0, y: H / 2, z: carcaseCenterZ - carcaseD / 2 + backT / 2 + 12 },
      materialSlot: 'carcase',
    }
  );

  // Shelves
  const shelfCount = Math.max(0, Math.min(4, cfg.shelfCount ?? 1));
  for (let s = 0; s < shelfCount; s++) {
    const sy = ((s + 1) / (shelfCount + 1)) * H;
    parts.push({
      id: `${id}_shelf_${s}`,
      role: 'shelf',
      label: `Wall Shelf ${s + 1}`,
      geometry: 'box',
      dimensionsMm: { width: innerW - 2, height: t, depth: carcaseD - 30 },
      offsetMm: { x: 0, y: sy, z: carcaseCenterZ - 6 },
      materialSlot: 'carcase',
    });
  }

  // Shutters
  const doorCount = Math.max(1, Math.min(3, cfg.doorCount || (W >= 700 ? 2 : 1)));
  const doorW = (W - (doorCount + 1) * SHUTTER_GAP_MM) / doorCount;
  const doorH = H - SHUTTER_GAP_MM * 2;
  const frontZ = D / 2 - SHUTTER_THICKNESS_MM / 2;

  for (let d = 0; d < doorCount; d++) {
    const doorCenterX = -W / 2 + SHUTTER_GAP_MM + doorW / 2 + d * (doorW + SHUTTER_GAP_MM);
    parts.push(...buildDoorPanelWithHandle(`${id}_wall_door_${d}`, doorW, doorH, doorCenterX, H / 2, frontZ, cfg, d, doorCount, 'wall'));
  }

  return parts;
}

function buildTallOvenTowerParts(
  id: string,
  W: number,
  H: number,
  D: number,
  cfg: SceneObject['cabinetConfig']
): ParametricPartSpec[] {
  const parts: ParametricPartSpec[] = [];
  const t = Math.max(12, Math.min(25, cfg.boardThicknessMm || 18));
  const plinthH = Math.max(60, Math.min(150, cfg.plinthHeightMm || 100));
  const carcaseD = Math.max(200, D - SHUTTER_THICKNESS_MM);
  const carcaseCenterZ = -SHUTTER_THICKNESS_MM / 2;
  const carcaseH = H - plinthH;
  const innerW = Math.max(100, W - t * 2);

  // Plinth
  parts.push({
    id: `${id}_plinth`,
    role: 'plinth',
    label: 'Tall Unit Plinth',
    geometry: 'box',
    dimensionsMm: { width: W - 4, height: plinthH, depth: carcaseD - 45 },
    offsetMm: { x: 0, y: plinthH / 2, z: carcaseCenterZ - 22 },
    materialSlot: 'plinth',
  });

  // Gables + Top + Bottom + Back
  parts.push(
    {
      id: `${id}_gable_left`,
      role: 'carcase_side',
      label: 'Tall Left Gable',
      geometry: 'box',
      dimensionsMm: { width: t, height: carcaseH, depth: carcaseD },
      offsetMm: { x: -W / 2 + t / 2, y: plinthH + carcaseH / 2, z: carcaseCenterZ },
      materialSlot: 'carcase',
    },
    {
      id: `${id}_gable_right`,
      role: 'carcase_side',
      label: 'Tall Right Gable',
      geometry: 'box',
      dimensionsMm: { width: t, height: carcaseH, depth: carcaseD },
      offsetMm: { x: W / 2 - t / 2, y: plinthH + carcaseH / 2, z: carcaseCenterZ },
      materialSlot: 'carcase',
    },
    {
      id: `${id}_top`,
      role: 'carcase_top',
      label: 'Tall Top Deck',
      geometry: 'box',
      dimensionsMm: { width: innerW, height: t, depth: carcaseD },
      offsetMm: { x: 0, y: H - t / 2, z: carcaseCenterZ },
      materialSlot: 'carcase',
    },
    {
      id: `${id}_bottom`,
      role: 'carcase_bottom',
      label: 'Tall Bottom Deck',
      geometry: 'box',
      dimensionsMm: { width: innerW, height: t, depth: carcaseD },
      offsetMm: { x: 0, y: plinthH + t / 2, z: carcaseCenterZ },
      materialSlot: 'carcase',
    },
    {
      id: `${id}_back`,
      role: 'carcase_back',
      label: 'Tall Back Panel',
      geometry: 'box',
      dimensionsMm: { width: innerW, height: carcaseH - t * 2, depth: 8 },
      offsetMm: { x: 0, y: plinthH + carcaseH / 2, z: carcaseCenterZ - carcaseD / 2 + 14 },
      materialSlot: 'carcase',
    }
  );

  // Zone breakdown: Lower storage (0..780mm), Built-in Oven Niche (780..1380mm), Upper Loft (1380..H)
  const lowerTopY = Math.min(H * 0.42, plinthH + 720);
  const ovenHeight = Math.min(580, carcaseH * 0.28);
  const ovenBottomY = lowerTopY + t;
  const ovenTopY = ovenBottomY + ovenHeight;
  const frontZ = D / 2 - SHUTTER_THICKNESS_MM / 2;

  // Lower shelf & lower shutters
  const lowerH = lowerTopY - plinthH - SHUTTER_GAP_MM * 2;
  const doorCount = Math.max(1, Math.min(2, cfg.doorCount || (W >= 750 ? 2 : 1)));
  const doorW = (W - (doorCount + 1) * SHUTTER_GAP_MM) / doorCount;

  for (let d = 0; d < doorCount; d++) {
    const cx = -W / 2 + SHUTTER_GAP_MM + doorW / 2 + d * (doorW + SHUTTER_GAP_MM);
    parts.push(...buildDoorPanelWithHandle(`${id}_lower_door_${d}`, doorW, lowerH, cx, plinthH + SHUTTER_GAP_MM + lowerH / 2, frontZ, cfg, d, doorCount, 'base'));
  }

  // Oven support deck & built-in oven body + black glass door + SS handle
  parts.push(
    {
      id: `${id}_oven_deck`,
      role: 'shelf',
      label: 'Oven Support Deck',
      geometry: 'box',
      dimensionsMm: { width: innerW, height: t, depth: carcaseD },
      offsetMm: { x: 0, y: lowerTopY + t / 2, z: carcaseCenterZ },
      materialSlot: 'carcase',
    },
    {
      id: `${id}_oven_fascia`,
      role: 'built_in_oven',
      label: 'Built-in Convection Oven Glass Fascia',
      geometry: 'box',
      dimensionsMm: { width: innerW - 4, height: ovenHeight - 6, depth: 26 },
      offsetMm: { x: 0, y: ovenBottomY + ovenHeight / 2, z: frontZ - 2 },
      materialSlot: 'glass_dark',
    },
    {
      id: `${id}_oven_control_strip`,
      role: 'oven_controls',
      label: 'Oven Stainless Control Bezel',
      geometry: 'box',
      dimensionsMm: { width: innerW - 4, height: 78, depth: 28 },
      offsetMm: { x: 0, y: ovenTopY - 42, z: frontZ },
      materialSlot: 'sink_steel',
    },
    {
      id: `${id}_oven_bar_handle`,
      role: 'handle',
      label: 'Oven Pull Handle',
      geometry: 'box',
      dimensionsMm: { width: innerW - 44, height: 18, depth: 34 },
      offsetMm: { x: 0, y: ovenTopY - 115, z: frontZ + 22 },
      materialSlot: 'sink_steel',
    },
    {
      id: `${id}_oven_top_deck`,
      role: 'shelf',
      label: 'Upper Loft Partition',
      geometry: 'box',
      dimensionsMm: { width: innerW, height: t, depth: carcaseD },
      offsetMm: { x: 0, y: ovenTopY + t / 2, z: carcaseCenterZ },
      materialSlot: 'carcase',
    }
  );

  // Upper Loft Shutters
  const upperBottomY = ovenTopY + t + SHUTTER_GAP_MM;
  const upperH = Math.max(120, H - upperBottomY - SHUTTER_GAP_MM);
  for (let d = 0; d < doorCount; d++) {
    const cx = -W / 2 + SHUTTER_GAP_MM + doorW / 2 + d * (doorW + SHUTTER_GAP_MM);
    parts.push(...buildDoorPanelWithHandle(`${id}_upper_door_${d}`, doorW, upperH, cx, upperBottomY + upperH / 2, frontZ, cfg, d, doorCount, 'wall'));
  }

  return parts;
}

function buildRefrigeratorParts(id: string, W: number, H: number, D: number): ParametricPartSpec[] {
  const parts: ParametricPartSpec[] = [];
  const bodyD = Math.max(300, D - 70);
  const doorThick = 55;
  const bodyZ = -doorThick / 2;
  const doorZ = D / 2 - doorThick / 2 - 12;
  const plinthH = 40;

  // Main Insulated Shell + Top Compressor Header
  parts.push(
    {
      id: `${id}_fridge_plinth`,
      role: 'plinth',
      label: 'Ventilation Grille',
      geometry: 'box',
      dimensionsMm: { width: W - 16, height: plinthH, depth: D - 40 },
      offsetMm: { x: 0, y: plinthH / 2, z: -10 },
      materialSlot: 'plinth',
    },
    {
      id: `${id}_fridge_body`,
      role: 'appliance_body',
      label: 'Refrigerator Chassis',
      geometry: 'box',
      dimensionsMm: { width: W, height: H - plinthH, depth: bodyD },
      offsetMm: { x: 0, y: plinthH + (H - plinthH) / 2, z: bodyZ },
      materialSlot: 'appliance_body',
    }
  );

  // French Doors (Top 62%) + Twin Freezer Drawers (Bottom 38%)
  const usableH = H - plinthH - 12;
  const freezerH = usableH * 0.34;
  const fridgeH = usableH - freezerH - 8;
  const freezerY1 = plinthH + 4 + freezerH * 0.25;
  const freezerY2 = plinthH + 4 + freezerH * 0.75;
  const fridgeY = plinthH + 8 + freezerH + fridgeH / 2;
  const doorW = (W - 14) / 2;

  parts.push(
    // Top Left & Right French Doors
    {
      id: `${id}_fridge_door_left`,
      role: 'appliance_door',
      label: 'Left French Door',
      geometry: 'box',
      dimensionsMm: { width: doorW, height: fridgeH, depth: doorThick },
      offsetMm: { x: -doorW / 2 - 3, y: fridgeY, z: doorZ },
      materialSlot: 'sink_steel',
    },
    {
      id: `${id}_fridge_door_right`,
      role: 'appliance_door',
      label: 'Right French Door',
      geometry: 'box',
      dimensionsMm: { width: doorW, height: fridgeH, depth: doorThick },
      offsetMm: { x: doorW / 2 + 3, y: fridgeY, z: doorZ },
      materialSlot: 'sink_steel',
    },
    // Recessed Water & Ice Dispenser Panel on Left Door
    {
      id: `${id}_dispenser_niche`,
      role: 'dispenser',
      label: 'Water & Ice Dispenser Bay',
      geometry: 'box',
      dimensionsMm: { width: Math.min(180, doorW * 0.45), height: 260, depth: 12 },
      offsetMm: { x: -doorW / 2 - 3, y: fridgeY - 40, z: doorZ + doorThick / 2 + 2 },
      materialSlot: 'glass_dark',
    },
    // Vertical Brushed Handles
    {
      id: `${id}_fridge_handle_left`,
      role: 'handle',
      label: 'Left Vertical Handle',
      geometry: 'box',
      dimensionsMm: { width: 18, height: Math.min(720, fridgeH * 0.65), depth: 32 },
      offsetMm: { x: -24, y: fridgeY, z: doorZ + doorThick / 2 + 16 },
      materialSlot: 'hardware',
    },
    {
      id: `${id}_fridge_handle_right`,
      role: 'handle',
      label: 'Right Vertical Handle',
      geometry: 'box',
      dimensionsMm: { width: 18, height: Math.min(720, fridgeH * 0.65), depth: 32 },
      offsetMm: { x: 24, y: fridgeY, z: doorZ + doorThick / 2 + 16 },
      materialSlot: 'hardware',
    },
    // Bottom Twin Freezer Drawers
    {
      id: `${id}_freezer_drawer_bottom`,
      role: 'freezer_drawer',
      label: 'Lower Freezer Drawer',
      geometry: 'box',
      dimensionsMm: { width: W - 8, height: freezerH * 0.47, depth: doorThick },
      offsetMm: { x: 0, y: freezerY1, z: doorZ },
      materialSlot: 'sink_steel',
    },
    {
      id: `${id}_freezer_drawer_top`,
      role: 'freezer_drawer',
      label: 'Upper Freezer Drawer',
      geometry: 'box',
      dimensionsMm: { width: W - 8, height: freezerH * 0.47, depth: doorThick },
      offsetMm: { x: 0, y: freezerY2, z: doorZ },
      materialSlot: 'sink_steel',
    },
    {
      id: `${id}_freezer_handle_1`,
      role: 'handle',
      label: 'Freezer Pull Bar 1',
      geometry: 'box',
      dimensionsMm: { width: W * 0.65, height: 16, depth: 28 },
      offsetMm: { x: 0, y: freezerY1 + freezerH * 0.12, z: doorZ + doorThick / 2 + 14 },
      materialSlot: 'hardware',
    },
    {
      id: `${id}_freezer_handle_2`,
      role: 'handle',
      label: 'Freezer Pull Bar 2',
      geometry: 'box',
      dimensionsMm: { width: W * 0.65, height: 16, depth: 28 },
      offsetMm: { x: 0, y: freezerY2 + freezerH * 0.12, z: doorZ + doorThick / 2 + 14 },
      materialSlot: 'hardware',
    }
  );

  return parts;
}

function buildDoorPanelWithHandle(
  prefix: string,
  doorW: number,
  doorH: number,
  centerX: number,
  centerY: number,
  frontZ: number,
  cfg: SceneObject['cabinetConfig'],
  doorIndex: number,
  totalDoors: number,
  zone: 'base' | 'wall'
): ParametricPartSpec[] {
  const parts: ParametricPartSpec[] = [];

  if (cfg.doorStyle === 'shaker') {
    const stileW = Math.min(58, doorW * 0.22);
    const innerW = Math.max(20, doorW - stileW * 2);
    const innerH = Math.max(20, doorH - stileW * 2);

    // Center recessed panel + 4 perimeter frame rails
    parts.push(
      {
        id: `${prefix}_center`,
        role: 'door_panel',
        label: 'Shaker Recessed Center Panel',
        geometry: 'box',
        dimensionsMm: { width: innerW, height: innerH, depth: 11 },
        offsetMm: { x: centerX, y: centerY, z: frontZ - 2 },
        materialSlot: 'shutter',
      },
      {
        id: `${prefix}_stile_l`,
        role: 'door_frame',
        label: 'Shaker Left Stile',
        geometry: 'box',
        dimensionsMm: { width: stileW, height: doorH, depth: SHUTTER_THICKNESS_MM },
        offsetMm: { x: centerX - doorW / 2 + stileW / 2, y: centerY, z: frontZ },
        materialSlot: 'shutter',
      },
      {
        id: `${prefix}_stile_r`,
        role: 'door_frame',
        label: 'Shaker Right Stile',
        geometry: 'box',
        dimensionsMm: { width: stileW, height: doorH, depth: SHUTTER_THICKNESS_MM },
        offsetMm: { x: centerX + doorW / 2 - stileW / 2, y: centerY, z: frontZ },
        materialSlot: 'shutter',
      },
      {
        id: `${prefix}_rail_top`,
        role: 'door_frame',
        label: 'Shaker Top Rail',
        geometry: 'box',
        dimensionsMm: { width: innerW, height: stileW, depth: SHUTTER_THICKNESS_MM },
        offsetMm: { x: centerX, y: centerY + doorH / 2 - stileW / 2, z: frontZ },
        materialSlot: 'shutter',
      },
      {
        id: `${prefix}_rail_bot`,
        role: 'door_frame',
        label: 'Shaker Bottom Rail',
        geometry: 'box',
        dimensionsMm: { width: innerW, height: stileW, depth: SHUTTER_THICKNESS_MM },
        offsetMm: { x: centerX, y: centerY - doorH / 2 + stileW / 2, z: frontZ },
        materialSlot: 'shutter',
      }
    );
  } else if (cfg.doorStyle === 'fluted_glass') {
    const frameW = 36;
    const glassW = Math.max(40, doorW - frameW * 2);
    const glassH = Math.max(40, doorH - frameW * 2);
    parts.push(
      {
        id: `${prefix}_glass`,
        role: 'door_glass',
        label: 'Fluted Glass Insert',
        geometry: 'box',
        dimensionsMm: { width: glassW, height: glassH, depth: 8 },
        offsetMm: { x: centerX, y: centerY, z: frontZ },
        materialSlot: 'shutter',
      },
      {
        id: `${prefix}_alu_l`,
        role: 'door_frame',
        label: 'Aluminum Frame Stile L',
        geometry: 'box',
        dimensionsMm: { width: frameW, height: doorH, depth: SHUTTER_THICKNESS_MM },
        offsetMm: { x: centerX - doorW / 2 + frameW / 2, y: centerY, z: frontZ },
        materialSlot: 'hardware',
      },
      {
        id: `${prefix}_alu_r`,
        role: 'door_frame',
        label: 'Aluminum Frame Stile R',
        geometry: 'box',
        dimensionsMm: { width: frameW, height: doorH, depth: SHUTTER_THICKNESS_MM },
        offsetMm: { x: centerX + doorW / 2 - frameW / 2, y: centerY, z: frontZ },
        materialSlot: 'hardware',
      },
      {
        id: `${prefix}_alu_top`,
        role: 'door_frame',
        label: 'Aluminum Frame Top',
        geometry: 'box',
        dimensionsMm: { width: glassW, height: frameW, depth: SHUTTER_THICKNESS_MM },
        offsetMm: { x: centerX, y: centerY + doorH / 2 - frameW / 2, z: frontZ },
        materialSlot: 'hardware',
      },
      {
        id: `${prefix}_alu_bot`,
        role: 'door_frame',
        label: 'Aluminum Frame Bottom',
        geometry: 'box',
        dimensionsMm: { width: glassW, height: frameW, depth: SHUTTER_THICKNESS_MM },
        offsetMm: { x: centerX, y: centerY - doorH / 2 + frameW / 2, z: frontZ },
        materialSlot: 'hardware',
      }
    );
  } else {
    parts.push({
      id: `${prefix}_slab`,
      role: 'door_panel',
      label: `Cabinet Shutter ${doorIndex + 1}`,
      geometry: 'box',
      dimensionsMm: { width: doorW, height: doorH, depth: SHUTTER_THICKNESS_MM },
      offsetMm: { x: centerX, y: centerY, z: frontZ },
      materialSlot: 'shutter',
    });
  }

  // Handle placement: on single door place on right; on double door meet near center
  if (cfg.handleStyle !== 'none') {
    const isLeftPair = totalDoors >= 2 && doorIndex % 2 === 0;
    const handleX =
      totalDoors === 1
        ? centerX + doorW / 2 - 36
        : isLeftPair
        ? centerX + doorW / 2 - 32
        : centerX - doorW / 2 + 32;
    const handleY = zone === 'base' ? centerY + doorH / 2 - 115 : centerY - doorH / 2 + 110;
    const handleZ = frontZ + SHUTTER_THICKNESS_MM / 2;

    if (cfg.handleStyle === 'gola_profile') {
      parts.push({
        id: `${prefix}_gola`,
        role: 'handle',
        label: 'Gola Recessed Handle Profile',
        geometry: 'box',
        dimensionsMm: { width: doorW - 6, height: 14, depth: 10 },
        offsetMm: {
          x: centerX,
          y: zone === 'base' ? centerY + doorH / 2 - 7 : centerY - doorH / 2 + 7,
          z: handleZ + 2,
        },
        materialSlot: 'hardware',
      });
    } else if (cfg.handleStyle === 'knob') {
      parts.push({
        id: `${prefix}_knob`,
        role: 'handle',
        label: 'Cabinet Knob',
        geometry: 'cylinder',
        dimensionsMm: { width: 26, height: 24, depth: 26 },
        offsetMm: { x: handleX, y: handleY, z: handleZ + 12 },
        rotationDeg: { x: 90, y: 0, z: 0 },
        materialSlot: 'hardware',
        radiusTopMm: 13,
        radiusBottomMm: 9,
      });
    } else {
      parts.push({
        id: `${prefix}_bar`,
        role: 'handle',
        label: 'Architectural Bar Pull',
        geometry: 'box',
        dimensionsMm: { width: 12, height: Math.min(180, doorH * 0.28), depth: 24 },
        offsetMm: { x: handleX, y: handleY, z: handleZ + 12 },
        materialSlot: 'hardware',
      });
    }
  }

  return parts;
}
