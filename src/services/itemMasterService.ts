import {
  collection,
  doc,
  getDocs,
  setDoc,
  deleteDoc,
  query,
  orderBy,
} from 'firebase/firestore';
import { db } from '../firebase/config';
import { ItemMaster } from '../types/quotation';

export const SEEDED_ITEM_MASTER: ItemMaster[] = [
  // 1. Modular Kitchen - Cabinets
  {
    id: 'itm_mk_base_01',
    itemCode: 'MK-BASE-01',
    itemName: 'Base Cabinet 720mm (HDHMR Moisture Resistant)',
    category: 'Modular Kitchen',
    subcategory: 'Base Cabinets',
    description: 'Carcase in 18mm Action TESA HDHMR, 0.8mm interior white liner laminate, 2mm edge banding with PUR waterproof glue.',
    materialSpec: 'Action TESA HDHMR, BWR grade, 18mm thickness, termite proof',
    defaultUom: 'Sq. Ft.',
    defaultSellingRatePaise: 225000, // ₹2,250 / sqft
    internalCostRatePaise: 135000,  // ₹1,350 / sqft (40% margin)
    gstRate: 18,
    calculationFormula: 'area_sqft',
    active: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'itm_mk_wall_01',
    itemCode: 'MK-WALL-01',
    itemName: 'Wall Overhead Cabinet 600mm / 720mm',
    category: 'Modular Kitchen',
    subcategory: 'Wall Cabinets',
    description: 'Overhead wall unit with internal shelf, concealed Hafele suspension brackets, 18mm HDHMR.',
    materialSpec: 'HDHMR Core, Merino laminate interior, concealed heavy-duty hangers',
    defaultUom: 'Sq. Ft.',
    defaultSellingRatePaise: 215000, // ₹2,150 / sqft
    internalCostRatePaise: 128000,  // ₹1,280 / sqft
    gstRate: 18,
    calculationFormula: 'area_sqft',
    active: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'itm_mk_loft_01',
    itemCode: 'MK-LOFT-01',
    itemName: 'Kitchen Ceiling Loft Cabinet',
    category: 'Modular Kitchen',
    subcategory: 'Loft Units',
    description: 'Full-depth or reduced-depth ceiling loft storage with gas lifters.',
    materialSpec: '18mm HDHMR, push-to-open latch / profile handles',
    defaultUom: 'Sq. Ft.',
    defaultSellingRatePaise: 195000, // ₹1,950 / sqft
    internalCostRatePaise: 115000,
    gstRate: 18,
    calculationFormula: 'area_sqft',
    active: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'itm_mk_tall_01',
    itemCode: 'MK-TALL-01',
    itemName: 'Full Height Pantry / Appliance Tall Unit (2100mm)',
    category: 'Modular Kitchen',
    subcategory: 'Tall Units',
    description: 'Dedicated tall unit for integrated microwave/oven tower or 6-tier pantry pullout.',
    materialSpec: '25mm structural base shelf, 18mm HDHMR carcase, heavy load capacity',
    defaultUom: 'Nos.',
    defaultSellingRatePaise: 3850000, // ₹38,500 / unit
    internalCostRatePaise: 2400000,  // ₹24,000 / unit
    gstRate: 18,
    calculationFormula: 'unit_count',
    active: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'itm_mk_shutter_acrylic',
    itemCode: 'MK-SHT-ACR',
    itemName: 'High-Gloss Acrylic Shutter (Senosan / Europratik)',
    category: 'Modular Kitchen',
    subcategory: 'Shutters & Facia',
    description: '1.5mm imported scratch-resistant acrylic pressed on 18mm calibrated HDHMR with matching laser edge band.',
    materialSpec: 'Senosan Austria Acrylic, mirror gloss finish, UV-resistant',
    defaultUom: 'Sq. Ft.',
    defaultSellingRatePaise: 125000, // ₹1,250 / sqft
    internalCostRatePaise: 75000,
    gstRate: 18,
    calculationFormula: 'area_sqft',
    active: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },

  // 2. Hardware & Motion Systems
  {
    id: 'itm_hw_blum_tandem',
    itemCode: 'HW-BLUM-01',
    itemName: 'Blum Tandembox Antaro Soft-Close Drawer System',
    category: 'Hardware & Motion Systems',
    subcategory: 'Drawer Systems',
    description: 'Full extension concealed runners with Blumotion soft-close, 30kg/50kg dynamic load capacity.',
    materialSpec: 'Silk white steel profile, zinc-coated runners, Austria manufactured',
    defaultUom: 'Set',
    defaultSellingRatePaise: 950000, // ₹9,500 / set
    internalCostRatePaise: 650000,  // ₹6,500 / set
    gstRate: 18,
    calculationFormula: 'unit_count',
    active: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'itm_hw_magic_corner',
    itemCode: 'HW-CORNER-01',
    itemName: 'Hafele / Kesseböhmer LeMans II Magic Corner Pullout',
    category: 'Hardware & Motion Systems',
    subcategory: 'Corner Solutions',
    description: 'Twin tray independent pivoting corner storage with anti-slip wooden base and chrome railing.',
    materialSpec: 'Anthracite finish, 25kg capacity per tray, German engineering',
    defaultUom: 'Nos.',
    defaultSellingRatePaise: 3450000, // ₹34,500
    internalCostRatePaise: 2400000,
    gstRate: 18,
    calculationFormula: 'unit_count',
    active: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'itm_hw_bottle_pullout',
    itemCode: 'HW-BOTTLE-01',
    itemName: '150mm / 200mm SS304 Soft-Close Bottle Pullout',
    category: 'Hardware & Motion Systems',
    subcategory: 'Kitchen Organisers',
    description: 'Stainless Steel 304 twin-tier oil bottle & spice jar pullout with bottom-mount soft close.',
    materialSpec: 'SS304 grade, electro-polished, Hafele soft-close slides',
    defaultUom: 'Nos.',
    defaultSellingRatePaise: 750000, // ₹7,500
    internalCostRatePaise: 480000,
    gstRate: 18,
    calculationFormula: 'unit_count',
    active: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },

  // 3. Countertops
  {
    id: 'itm_top_quartz',
    itemCode: 'TOP-QTZ-01',
    itemName: 'Kalinga Stone 18mm Engineered Quartz Countertop',
    category: 'Luxury Countertops (Quartz/Granite)',
    subcategory: 'Quartz Countertops',
    description: '18mm polished quartz slab, 93% natural quartz, non-porous, stain & scratch proof, including edge chamfering & sink cutout.',
    materialSpec: 'Kalinga Stone, Calacatta / Bianco Neve finish, antimicrobial surface',
    defaultUom: 'RFT',
    defaultSellingRatePaise: 380000, // ₹3,800 / RFT
    internalCostRatePaise: 240000,
    gstRate: 18,
    calculationFormula: 'running_feet',
    active: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },

  // 4. Wardrobes & Storage
  {
    id: 'itm_wb_sliding',
    itemCode: 'WB-SLID-01',
    itemName: 'Floor-to-Ceiling Sliding Wardrobe (Hafele Slido Mechanism)',
    category: 'Wardrobes & Storage',
    subcategory: 'Sliding Wardrobes',
    description: 'Custom internal configuration (shelves, hanging rods, 3 internal locking drawers) with top-hung silent soft-close sliding system.',
    materialSpec: '18mm Marine Ply BWR carcase, Merino fabric laminate interior, Hafele Slido mechanism',
    defaultUom: 'Sq. Ft.',
    defaultSellingRatePaise: 195000, // ₹1,950 / sqft
    internalCostRatePaise: 120000,
    gstRate: 18,
    calculationFormula: 'area_sqft',
    active: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'itm_wb_hinged',
    itemCode: 'WB-HING-01',
    itemName: 'Floor-to-Ceiling Hinged Wardrobe with Loft',
    category: 'Wardrobes & Storage',
    subcategory: 'Hinged Wardrobes',
    description: 'Contemporary hinged door wardrobe with integrated continuous loft units, Blum 110 deg soft-close hinges, aluminium profile edge handles.',
    materialSpec: 'Action TESA HDHMR, 1mm suede laminate shutters, full extension drawer slides',
    defaultUom: 'Sq. Ft.',
    defaultSellingRatePaise: 175000, // ₹1,750 / sqft
    internalCostRatePaise: 108000,
    gstRate: 18,
    calculationFormula: 'area_sqft',
    active: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'itm_wb_walkin',
    itemCode: 'WB-WALK-01',
    itemName: 'Walk-in Wardrobe System with Sensor Warm LED Profiles',
    category: 'Wardrobes & Storage',
    subcategory: 'Walk-in Closets',
    description: 'Open modular walk-in system with tinted glass drawers, jewellery organizer tray, trouser pullout and vertical recessed LED extrusions.',
    materialSpec: 'Dark Walnut laminate, brushed champagne aluminium frames, 3000K sensor LED',
    defaultUom: 'Sq. Ft.',
    defaultSellingRatePaise: 245000, // ₹2,450 / sqft
    internalCostRatePaise: 155000,
    gstRate: 18,
    calculationFormula: 'area_sqft',
    active: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },

  // 5. Living & TV Units
  {
    id: 'itm_liv_tv_01',
    itemCode: 'LIV-TV-01',
    itemName: 'Designer Feature TV Console with Acoustic Fluted Louvers',
    category: 'Living & TV Units',
    subcategory: 'Entertainment Units',
    description: 'Floating low-height credenza with push-to-open shutters, charcoal fluted panel backdrop with perimeter LED backlighting.',
    materialSpec: 'Charcoal PVC fluted louvers, PU painted base unit, quartz top accent',
    defaultUom: 'RFT',
    defaultSellingRatePaise: 420000, // ₹4,200 / RFT
    internalCostRatePaise: 260000,
    gstRate: 18,
    calculationFormula: 'running_feet',
    active: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },

  // 6. False Ceiling & Lighting
  {
    id: 'itm_ceil_gyproc',
    itemCode: 'CEIL-GYP-01',
    itemName: 'Gyproc Designer False Ceiling with Ambient Cove Detailing',
    category: 'False Ceiling & Gypsum',
    subcategory: 'Ceiling Systems',
    description: 'Saint-Gobain Gyproc 12.5mm boards suspended on GI metal framework, including joint tape, putty and primer coat.',
    materialSpec: 'Saint-Gobain Gyproc, GI intermediate channels, rust-resistant fasteners',
    defaultUom: 'Sq. Ft.',
    defaultSellingRatePaise: 14500, // ₹145 / sqft
    internalCostRatePaise: 9200,
    gstRate: 18,
    calculationFormula: 'area_sqft',
    active: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },

  // 7. Painting & Civil
  {
    id: 'itm_pnt_royale',
    itemCode: 'PNT-ROY-01',
    itemName: 'Asian Paints Royale Luxury Emulsion (Walls & Ceilings)',
    category: 'Painting & Finishes',
    subcategory: 'Wall Finishes',
    description: 'Complete surface preparation: 2 coats acrylic putty, 1 coat primer, 2 coats Asian Paints Royale luxury emulsion, Teflon surface protection.',
    materialSpec: 'Asian Paints Royale, low VOC, anti-bacterial formulation',
    defaultUom: 'Sq. Ft.',
    defaultSellingRatePaise: 4200, // ₹42 / sqft
    internalCostRatePaise: 2600,
    gstRate: 18,
    calculationFormula: 'area_sqft',
    active: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },

  // 8. Electrical & Smart Lighting
  {
    id: 'itm_elec_point',
    itemCode: 'ELEC-PNT-01',
    itemName: 'Internal Concealed Electrical Point Shifting / Addition',
    category: 'Electrical & Smart Lighting',
    subcategory: 'Wiring & Points',
    description: 'Concealed wall chasing, FRLS copper wiring (Polycab 1.5/2.5 sq mm), heavy-duty PVC conduit, modular GI box.',
    materialSpec: 'Polycab FRLS wiring, Precision heavy conduit, fire retardant',
    defaultUom: 'Nos.',
    defaultSellingRatePaise: 125000, // ₹1,250 / point
    internalCostRatePaise: 75000,
    gstRate: 18,
    calculationFormula: 'unit_count',
    active: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

// In-memory fallback cache to ensure instant responsiveness
let cachedItems: ItemMaster[] = [...SEEDED_ITEM_MASTER];

export async function fetchItemMaster(): Promise<ItemMaster[]> {
  try {
    const q = query(collection(db, 'quotationItemMaster'), orderBy('category', 'asc'));
    const snapshot = await getDocs(q);
    if (!snapshot.empty) {
      const items: ItemMaster[] = [];
      snapshot.forEach((doc) => {
        items.push({ id: doc.id, ...doc.data() } as ItemMaster);
      });
      cachedItems = items;
      return items;
    }
    // If collection is empty, seed defaults
    await seedDefaultItemMaster();
    return cachedItems;
  } catch (err) {
    console.warn('Using cached item master due to Firestore lookup failure:', err);
    return cachedItems;
  }
}

export async function saveItemMasterItem(item: ItemMaster): Promise<void> {
  const itemDoc = doc(db, 'quotationItemMaster', item.id);
  const data = {
    ...item,
    updatedAt: new Date().toISOString(),
  };
  await setDoc(itemDoc, data, { merge: true });

  const idx = cachedItems.findIndex((i) => i.id === item.id);
  if (idx >= 0) cachedItems[idx] = data;
  else cachedItems.push(data);
}

export async function deleteItemMasterItem(itemId: string): Promise<void> {
  await deleteDoc(doc(db, 'quotationItemMaster', itemId));
  cachedItems = cachedItems.filter((i) => i.id !== itemId);
}

export async function seedDefaultItemMaster(): Promise<void> {
  try {
    for (const item of SEEDED_ITEM_MASTER) {
      await setDoc(doc(db, 'quotationItemMaster', item.id), item, { merge: true });
    }
  } catch (err) {
    console.error('Error seeding default Item Master:', err);
  }
}

// Formula calculator
export function calculateQuantityFromDimensions(
  widthInches: number,
  heightInches: number,
  formula: 'sqft' | 'rft' | 'unit' | 'manual'
): number {
  if (formula === 'sqft') {
    return Number(((widthInches * heightInches) / 144).toFixed(2));
  }
  if (formula === 'rft') {
    return Number((widthInches / 12).toFixed(2));
  }
  return 1;
}
