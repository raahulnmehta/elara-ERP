import { CabinetConfig, DimensionsMm, ObjectCategory, Vector3Mm } from './scene';

export type MaterialCategory =
  | 'shutter'
  | 'carcase'
  | 'countertop'
  | 'hardware'
  | 'floor'
  | 'wall'
  | 'glass';

export type ProceduralPattern =
  | 'solid'
  | 'wood_oak'
  | 'wood_walnut'
  | 'calacatta_quartz'
  | 'terrazzo_tile'
  | 'brushed_metal'
  | 'matte_plaster'
  | 'fluted_glass';

export interface MaterialSpec {
  id: string;
  name: string;
  category: MaterialCategory;
  colorHex: string;
  secondaryHex?: string;
  roughness: number;
  metalness: number;
  clearcoat?: number;
  opacity?: number;
  transparent?: boolean;
  proceduralPattern: ProceduralPattern;
  pbrClass?: string;
  ratePerSqFtPaise: number;
}

export interface CatalogueItem {
  id: string;
  erpCode: string;
  name: string;
  category: ObjectCategory;
  subLabel: string;
  defaultDimensionsMm: DimensionsMm;
  minDimensionsMm: DimensionsMm;
  maxDimensionsMm: DimensionsMm;
  defaultElevationMm: number;
  defaultCabinetConfig: CabinetConfig;
  baseRatePaise: number;
  description: string;
}

export type MaterialSlot =
  | 'carcase'
  | 'shutter'
  | 'countertop'
  | 'hardware'
  | 'sink_steel'
  | 'appliance_body'
  | 'glass_dark'
  | 'plinth'
  | 'accent';

export interface ParametricPartSpec {
  id: string;
  role: string;
  label: string;
  geometry: 'box' | 'cylinder';
  /** Dimensions in millimetres (for cylinder: width=diameter, height=length/height, depth=diameter) */
  dimensionsMm: DimensionsMm;
  /** Local center offset in millimetres relative to object bottom-center origin (0,0,0) */
  offsetMm: Vector3Mm;
  rotationDeg?: Vector3Mm;
  materialSlot: MaterialSlot;
  radiusTopMm?: number;
  radiusBottomMm?: number;
}
