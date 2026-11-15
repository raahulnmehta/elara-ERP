import { findCatalogueItem } from '../cabinets/cataloguePresets';
import { generateParametricParts } from '../geometry/cabinetGeometryEngine';
import { findMaterialSpec } from '../materials/materialLibrary';
import { DesignSceneV1, SceneObject } from '../types/scene';
import { mmSqToSqFt } from '../utils/units';

export interface StudioBoqLineItem {
  objectId: string;
  erpCode: string;
  name: string;
  category: string;
  dimensionsLabel: string;
  shutterFinish: string;
  carcaseFinish: string;
  shutterAreaSqFt: number;
  carcaseAreaSqFt: number;
  partCount: number;
  estimatedRatePaise: number;
}

export interface StudioBoqSummary {
  lineItems: StudioBoqLineItem[];
  totalShutterSqFt: number;
  totalCarcaseSqFt: number;
  totalPartsCount: number;
  subtotalPaise: number;
  gstPaise: number;
  grandTotalPaise: number;
}

export function computeObjectBoqItem(obj: SceneObject): StudioBoqLineItem {
  const parts = generateParametricParts(obj);
  const catalogue = findCatalogueItem(obj.catalogId);
  const shutterSpec = findMaterialSpec(obj.cabinetConfig.shutterMaterialId);
  const carcaseSpec = findMaterialSpec(obj.cabinetConfig.carcaseMaterialId, 'carcase_birch_hdhmr');

  let shutterSqFt = 0;
  let carcaseSqFt = 0;

  for (const part of parts) {
    const faceSqFt = mmSqToSqFt(part.dimensionsMm.width, part.dimensionsMm.height);
    const panelSqFt = Math.max(
      faceSqFt,
      mmSqToSqFt(part.dimensionsMm.depth, part.dimensionsMm.height),
      mmSqToSqFt(part.dimensionsMm.width, part.dimensionsMm.depth)
    );
    if (part.materialSlot === 'shutter') {
      shutterSqFt += faceSqFt;
    } else if (part.materialSlot === 'carcase') {
      carcaseSqFt += panelSqFt;
    }
  }

  // Scale base rate cleanly with volumetric/area change when user resizes parametric modules
  const defaultDims = catalogue?.defaultDimensionsMm || obj.dimensionsMm;
  const defaultArea = Math.max(1, defaultDims.width * defaultDims.height);
  const currentArea = Math.max(1, obj.dimensionsMm.width * obj.dimensionsMm.height);
  const scaleRatio = obj.category === 'appliance' ? 1 : Math.max(0.55, Math.min(2.6, currentArea / defaultArea));

  const baseRate = catalogue?.baseRatePaise ?? 1800000;
  const materialAddonPaise = Math.round(shutterSqFt * (shutterSpec.ratePerSqFtPaise * 0.25));
  const estimatedRatePaise = Math.round(baseRate * scaleRatio + materialAddonPaise);

  return {
    objectId: obj.id,
    erpCode: obj.erpBoqCode || catalogue?.erpCode || 'EL-CUSTOM',
    name: obj.name,
    category: obj.category.replace('_', ' '),
    dimensionsLabel: `${Math.round(obj.dimensionsMm.width)} × ${Math.round(obj.dimensionsMm.height)} × ${Math.round(obj.dimensionsMm.depth)} mm`,
    shutterFinish: shutterSpec.name,
    carcaseFinish: carcaseSpec.name,
    shutterAreaSqFt: Number(shutterSqFt.toFixed(2)),
    carcaseAreaSqFt: Number(carcaseSqFt.toFixed(2)),
    partCount: parts.length,
    estimatedRatePaise,
  };
}

export function deriveStudioBoq(scene: DesignSceneV1, gstPct = 18): StudioBoqSummary {
  const lineItems = scene.objects.map(computeObjectBoqItem);
  const totalShutterSqFt = Number(lineItems.reduce((sum, l) => sum + l.shutterAreaSqFt, 0).toFixed(2));
  const totalCarcaseSqFt = Number(lineItems.reduce((sum, l) => sum + l.carcaseAreaSqFt, 0).toFixed(2));
  const totalPartsCount = lineItems.reduce((sum, l) => sum + l.partCount, 0);
  const subtotalPaise = lineItems.reduce((sum, l) => sum + l.estimatedRatePaise, 0);
  const gstPaise = Math.round((subtotalPaise * gstPct) / 100);
  const grandTotalPaise = subtotalPaise + gstPaise;

  return {
    lineItems,
    totalShutterSqFt,
    totalCarcaseSqFt,
    totalPartsCount,
    subtotalPaise,
    gstPaise,
    grandTotalPaise,
  };
}
