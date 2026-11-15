import { CatalogueItem } from '../types/catalogue';
import { DesignSceneV1, RoomConfig, SceneObject, Vector3Mm } from '../types/scene';

export function createDefaultRoomConfig(): RoomConfig {
  // Rule 4 First Kitchen Demonstration: 3658 mm × 1829 mm × 2743 mm (12' × 6' × 9')
  return {
    lengthMm: 3658,
    widthMm: 1829,
    heightMm: 2743,
    wallThicknessMm: 150,
    skirtingHeightMm: 90,
    ceilingCornice: true,
    floorMaterialId: 'floor_warm_terrazzo',
    wallMaterialId: 'wall_warm_alabaster',
  };
}

export function createEmptyKitchenScene(roomOverride?: Partial<RoomConfig>): DesignSceneV1 {
  const room = { ...createDefaultRoomConfig(), ...roomOverride };
  return {
    schemaVersion: '1.0.0',
    unit: 'mm',
    room,
    objects: [],
    camera: {
      positionMm: { x: 2400, y: 2150, z: 3100 },
      targetMm: { x: 0, y: 950, z: -250 },
      fov: 44,
    },
    lighting: 'studio_daylight',
    metadata: {
      spaceType: 'modular_kitchen',
      presetSource: 'blank_kitchen_room',
      updatedAt: new Date().toISOString(),
    },
  };
}

/**
 * Rule 4 Demonstration Project:
 * Complete architectural modular kitchen layout fitted cleanly inside 3658 × 1829 × 2743 mm.
 */
export function createSample3658x1829KitchenScene(): DesignSceneV1 {
  const room = createDefaultRoomConfig();
  const backWallZ = -room.widthMm / 2; // -914.5 mm

  const objects: SceneObject[] = [
    {
      id: 'obj_fridge_demo',
      catalogId: 'cat_fridge_900',
      name: 'French-Door Refrigerator (900mm)',
      category: 'appliance',
      dimensionsMm: { width: 900, height: 1820, depth: 700 },
      positionMm: { x: -1340, y: 0, z: backWallZ + 350 },
      rotationDeg: { x: 0, y: 0, z: 0 },
      erpBoqCode: 'EL-KAP-FR900',
      cabinetConfig: {
        doorCount: 2,
        drawerCount: 2,
        shelfCount: 0,
        doorStyle: 'slab',
        handleStyle: 'bar',
        carcaseMaterialId: 'carcase_linen_grey',
        shutterMaterialId: 'shutter_obsidian_acrylic',
        countertopMaterialId: 'top_calacatta_quartz',
        hardwareFinishId: 'hw_brushed_steel',
        plinthHeightMm: 40,
        boardThicknessMm: 18,
        backPanelThicknessMm: 8,
      },
    },
    {
      id: 'obj_tall_oven_demo',
      catalogId: 'cat_tall_oven_600',
      name: 'Tall Built-In Oven Tower (600mm)',
      category: 'tall_unit',
      dimensionsMm: { width: 600, height: 2150, depth: 600 },
      positionMm: { x: -580, y: 0, z: backWallZ + 300 },
      rotationDeg: { x: 0, y: 0, z: 0 },
      erpBoqCode: 'EL-KTU-600',
      cabinetConfig: {
        doorCount: 1,
        drawerCount: 0,
        shelfCount: 2,
        doorStyle: 'slab',
        handleStyle: 'bar',
        carcaseMaterialId: 'carcase_birch_hdhmr',
        shutterMaterialId: 'shutter_warm_walnut',
        countertopMaterialId: 'top_calacatta_quartz',
        hardwareFinishId: 'hw_brushed_brass',
        plinthHeightMm: 100,
        boardThicknessMm: 18,
        backPanelThicknessMm: 8,
      },
    },
    {
      id: 'obj_base_600_demo',
      catalogId: 'cat_base_600_3drawer',
      name: '3-Drawer Prep Base Cabinet (600mm)',
      category: 'base_cabinet',
      dimensionsMm: { width: 600, height: 820, depth: 600 },
      positionMm: { x: 30, y: 0, z: backWallZ + 300 },
      rotationDeg: { x: 0, y: 0, z: 0 },
      erpBoqCode: 'EL-KBD-600-3D',
      cabinetConfig: {
        doorCount: 0,
        drawerCount: 3,
        shelfCount: 0,
        doorStyle: 'slab',
        handleStyle: 'gola_profile',
        carcaseMaterialId: 'carcase_birch_hdhmr',
        shutterMaterialId: 'shutter_cashmere_matte',
        countertopMaterialId: 'top_calacatta_quartz',
        hardwareFinishId: 'hw_brushed_brass',
        plinthHeightMm: 100,
        boardThicknessMm: 18,
        backPanelThicknessMm: 8,
        hasIntegratedCountertop: false,
      },
    },
    {
      id: 'obj_hob_900_demo',
      catalogId: 'cat_hob_unit_900',
      name: '4-Burner Hob Base Unit (900mm)',
      category: 'hob_unit',
      dimensionsMm: { width: 900, height: 856, depth: 600 },
      positionMm: { x: 785, y: 0, z: backWallZ + 300 },
      rotationDeg: { x: 0, y: 0, z: 0 },
      erpBoqCode: 'EL-KHB-900',
      cabinetConfig: {
        doorCount: 0,
        drawerCount: 2,
        shelfCount: 0,
        doorStyle: 'slab',
        handleStyle: 'gola_profile',
        carcaseMaterialId: 'carcase_birch_hdhmr',
        shutterMaterialId: 'shutter_cashmere_matte',
        countertopMaterialId: 'top_calacatta_quartz',
        hardwareFinishId: 'hw_brushed_brass',
        plinthHeightMm: 100,
        boardThicknessMm: 18,
        backPanelThicknessMm: 8,
        hasIntegratedCountertop: true,
      },
    },
    {
      id: 'obj_sink_600_demo',
      catalogId: 'cat_sink_unit_600',
      name: 'SS Undermount Sink Unit (600mm)',
      category: 'sink_unit',
      dimensionsMm: { width: 600, height: 856, depth: 600 },
      positionMm: { x: 1540, y: 0, z: backWallZ + 300 },
      rotationDeg: { x: 0, y: 0, z: 0 },
      erpBoqCode: 'EL-KSK-600',
      cabinetConfig: {
        doorCount: 2,
        drawerCount: 0,
        shelfCount: 0,
        doorStyle: 'slab',
        handleStyle: 'bar',
        carcaseMaterialId: 'carcase_linen_grey',
        shutterMaterialId: 'shutter_cashmere_matte',
        countertopMaterialId: 'top_calacatta_quartz',
        hardwareFinishId: 'hw_brushed_steel',
        plinthHeightMm: 100,
        boardThicknessMm: 18,
        backPanelThicknessMm: 8,
        hasIntegratedCountertop: true,
      },
    },
    {
      id: 'obj_countertop_prep_demo',
      catalogId: 'cat_countertop_1800',
      name: 'Prep Quartz Worktop (610mm)',
      category: 'countertop',
      dimensionsMm: { width: 610, height: 36, depth: 620 },
      positionMm: { x: 30, y: 820, z: backWallZ + 310 },
      rotationDeg: { x: 0, y: 0, z: 0 },
      erpBoqCode: 'EL-KCT-1800',
      cabinetConfig: {
        doorCount: 0,
        drawerCount: 0,
        shelfCount: 0,
        doorStyle: 'slab',
        handleStyle: 'none',
        carcaseMaterialId: 'carcase_birch_hdhmr',
        shutterMaterialId: 'shutter_cashmere_matte',
        countertopMaterialId: 'top_calacatta_quartz',
        hardwareFinishId: 'hw_brushed_brass',
        plinthHeightMm: 0,
        boardThicknessMm: 18,
        backPanelThicknessMm: 8,
      },
    },
    {
      id: 'obj_wall_600_left_demo',
      catalogId: 'cat_wall_600',
      name: 'Upper Wall Cabinet (600mm)',
      category: 'wall_cabinet',
      dimensionsMm: { width: 600, height: 720, depth: 350 },
      positionMm: { x: 30, y: 1480, z: backWallZ + 175 },
      rotationDeg: { x: 0, y: 0, z: 0 },
      erpBoqCode: 'EL-KWC-600',
      cabinetConfig: {
        doorCount: 1,
        drawerCount: 0,
        shelfCount: 1,
        doorStyle: 'slab',
        handleStyle: 'gola_profile',
        carcaseMaterialId: 'carcase_birch_hdhmr',
        shutterMaterialId: 'shutter_ivory_acrylic',
        countertopMaterialId: 'top_calacatta_quartz',
        hardwareFinishId: 'hw_brushed_brass',
        plinthHeightMm: 0,
        boardThicknessMm: 18,
        backPanelThicknessMm: 8,
      },
    },
    {
      id: 'obj_wall_900_center_demo',
      catalogId: 'cat_wall_900_fluted',
      name: 'Fluted Glass Display Wall Unit (900mm)',
      category: 'wall_cabinet',
      dimensionsMm: { width: 900, height: 720, depth: 350 },
      positionMm: { x: 785, y: 1480, z: backWallZ + 175 },
      rotationDeg: { x: 0, y: 0, z: 0 },
      erpBoqCode: 'EL-KWC-900-FG',
      cabinetConfig: {
        doorCount: 2,
        drawerCount: 0,
        shelfCount: 2,
        doorStyle: 'fluted_glass',
        handleStyle: 'bar',
        carcaseMaterialId: 'carcase_linen_grey',
        shutterMaterialId: 'shutter_fluted_bronze_glass',
        countertopMaterialId: 'top_calacatta_quartz',
        hardwareFinishId: 'hw_brushed_brass',
        plinthHeightMm: 0,
        boardThicknessMm: 18,
        backPanelThicknessMm: 8,
      },
    },
    {
      id: 'obj_wall_600_right_demo',
      catalogId: 'cat_wall_600',
      name: 'Dish Rack Wall Cabinet (600mm)',
      category: 'wall_cabinet',
      dimensionsMm: { width: 600, height: 720, depth: 350 },
      positionMm: { x: 1540, y: 1480, z: backWallZ + 175 },
      rotationDeg: { x: 0, y: 0, z: 0 },
      erpBoqCode: 'EL-KWC-600',
      cabinetConfig: {
        doorCount: 1,
        drawerCount: 0,
        shelfCount: 1,
        doorStyle: 'slab',
        handleStyle: 'gola_profile',
        carcaseMaterialId: 'carcase_birch_hdhmr',
        shutterMaterialId: 'shutter_ivory_acrylic',
        countertopMaterialId: 'top_calacatta_quartz',
        hardwareFinishId: 'hw_brushed_brass',
        plinthHeightMm: 0,
        boardThicknessMm: 18,
        backPanelThicknessMm: 8,
      },
    },
  ];

  return {
    schemaVersion: '1.0.0',
    unit: 'mm',
    room,
    objects,
    camera: {
      positionMm: { x: 2450, y: 2150, z: 3150 },
      targetMm: { x: 50, y: 920, z: -280 },
      fov: 44,
    },
    lighting: 'studio_daylight',
    metadata: {
      spaceType: 'modular_kitchen',
      presetSource: 'elara_sample_3658x1829_kitchen',
      updatedAt: new Date().toISOString(),
    },
  };
}

/**
 * Phase 10 Cycles Render Reference Kitchen (12 ft × 6 ft = 3658 × 1829 mm):
 * - High-gloss beige acrylic shutters (shutter_beige_high_gloss_acrylic)
 * - Anodized Gola handle channel profiles
 * - Hettich InnoTech drawer systems (3-drawer + hob 2-drawer)
 * - Pure White Quartz countertop (top_pure_white_quartz)
 * - Tall oven tower + French-door fridge + fluted wall cabinets for under-cabinet LED strips
 */
export function createPhase10TestKitchenScene(): DesignSceneV1 {
  const base = createSample3658x1829KitchenScene();
  return {
    ...base,
    lighting: 'warm_architectural',
    objects: base.objects.map((obj) => {
      const nextName =
        obj.id === 'obj_base_600_demo'
          ? 'Hettich InnoTech 3-Drawer Base (600mm)'
          : obj.id === 'obj_hob_900_demo'
            ? 'Hettich InnoTech Hob 2-Drawer Unit (900mm)'
            : obj.name;

      return {
        ...obj,
        name: nextName,
        cabinetConfig: {
          ...obj.cabinetConfig,
          doorStyle: obj.id === 'obj_wall_900_center_demo' ? 'fluted_glass' : 'slab',
          handleStyle:
            obj.category === 'appliance' || obj.category === 'countertop'
              ? obj.cabinetConfig.handleStyle
              : 'gola_profile',
          shutterMaterialId:
            obj.id === 'obj_wall_900_center_demo'
              ? 'shutter_fluted_bronze_glass'
              : obj.category === 'appliance'
                ? 'shutter_obsidian_acrylic'
                : 'shutter_beige_high_gloss_acrylic',
          countertopMaterialId: 'top_pure_white_quartz',
          hardwareFinishId:
            obj.category === 'sink_unit' || obj.category === 'appliance'
              ? 'hw_brushed_steel'
              : 'hw_anodized_aluminium',
        },
      };
    }),
    metadata: {
      spaceType: 'modular_kitchen',
      presetSource: 'elara_phase10_cycles_3658x1829_beige_gloss',
      updatedAt: new Date().toISOString(),
    },
  };
}

export function createSceneObjectFromCatalogue(
  item: CatalogueItem,
  existingObjects: SceneObject[],
  room: RoomConfig,
  customPositionMm?: Vector3Mm
): SceneObject {
  const uniqueId = `obj_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const backWallZ = -room.widthMm / 2 + item.defaultDimensionsMm.depth / 2;

  let posX = 0;
  if (customPositionMm) {
    posX = customPositionMm.x;
  } else {
    // Place gently staggered near center/open floor area so user immediately sees new cabinet
    const sameCategoryCount = existingObjects.filter((o) => o.category === item.category).length;
    const offsetStep = ((sameCategoryCount % 5) - 2) * 320;
    posX = Math.max(
      -room.lengthMm / 2 + item.defaultDimensionsMm.width / 2 + 40,
      Math.min(room.lengthMm / 2 - item.defaultDimensionsMm.width / 2 - 40, offsetStep)
    );
  }

  return {
    id: uniqueId,
    catalogId: item.id,
    name: item.name,
    category: item.category,
    dimensionsMm: { ...item.defaultDimensionsMm },
    positionMm: customPositionMm
      ? { ...customPositionMm }
      : {
          x: Math.round(posX),
          y: item.defaultElevationMm,
          z: Math.round(item.category === 'countertop' ? backWallZ + 10 : backWallZ),
        },
    rotationDeg: { x: 0, y: 0, z: 0 },
    erpBoqCode: item.erpCode,
    cabinetConfig: { ...item.defaultCabinetConfig },
    visible: true,
    locked: false,
  };
}

export function cloneScene(scene: DesignSceneV1): DesignSceneV1 {
  return JSON.parse(JSON.stringify(scene)) as DesignSceneV1;
}
