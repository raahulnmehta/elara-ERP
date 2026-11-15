import React, { useMemo } from 'react';
import {
  Copy,
  Lock,
  Unlock,
  RotateCcw,
  RotateCw,
  Ruler,
  Trash2,
  Palette,
  Sliders,
  Home,
  Sun,
} from 'lucide-react';
import { formatINR } from '../../../utils/formatters';
import { computeObjectBoqItem } from '../boq/sceneToBoq';
import { generateParametricParts } from '../geometry/cabinetGeometryEngine';
import { getMaterialsByCategory } from '../materials/materialLibrary';
import { useStudioStore } from '../store/useStudioStore';
import { DoorStyle, HandleStyle, LightingPreset } from '../types/scene';
import { formatFeetInches } from '../utils/units';

export function PropertiesInspector() {
  const scene = useStudioStore((s) => s.scene);
  const selectedObjectId = useStudioStore((s) => s.selectedObjectId);

  const updateRoom = useStudioStore((s) => s.updateRoom);
  const setLightingPreset = useStudioStore((s) => s.setLightingPreset);
  const updateObjectMetadata = useStudioStore((s) => s.updateObjectMetadata);
  const updateObjectDimensions = useStudioStore((s) => s.updateObjectDimensions);
  const updateObjectTransform = useStudioStore((s) => s.updateObjectTransform);
  const rotateObjectBy90 = useStudioStore((s) => s.rotateObjectBy90);
  const updateCabinetConfig = useStudioStore((s) => s.updateCabinetConfig);
  const duplicateObject = useStudioStore((s) => s.duplicateObject);
  const deleteObject = useStudioStore((s) => s.deleteObject);
  const selectObject = useStudioStore((s) => s.selectObject);

  const selectedObj = useMemo(
    () => scene.objects.find((o) => o.id === selectedObjectId) || null,
    [scene.objects, selectedObjectId]
  );

  const partCount = useMemo(
    () => (selectedObj ? generateParametricParts(selectedObj).length : 0),
    [selectedObj]
  );

  const boqItem = useMemo(
    () => (selectedObj ? computeObjectBoqItem(selectedObj) : null),
    [selectedObj]
  );

  const shutterMaterials = useMemo(
    () => [...getMaterialsByCategory('shutter'), ...getMaterialsByCategory('glass')],
    []
  );
  const carcaseMaterials = useMemo(() => getMaterialsByCategory('carcase'), []);
  const countertopMaterials = useMemo(() => getMaterialsByCategory('countertop'), []);
  const hardwareMaterials = useMemo(() => getMaterialsByCategory('hardware'), []);
  const floorMaterials = useMemo(() => getMaterialsByCategory('floor'), []);
  const wallMaterials = useMemo(() => getMaterialsByCategory('wall'), []);

  // Room Inspector when no cabinet is selected
  if (!selectedObj) {
    return (
      <aside className="w-80 bg-white border-l border-slate-200 flex flex-col h-full shrink-0 overflow-y-auto">
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center gap-2">
          <Home className="w-4 h-4 text-amber-600" />
          <div>
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Room &amp; Studio Inspector</h3>
            <p className="text-[11px] text-slate-500">Click any 3D cabinet to inspect &amp; resize</p>
          </div>
        </div>

        <div className="p-4 space-y-5 text-xs">
          {/* Architectural Room Bounds (mm) */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-800 flex items-center gap-1.5">
                <Ruler className="w-3.5 h-3.5 text-amber-600" /> Room Dimensions (mm)
              </span>
              <button
                onClick={() => updateRoom({ lengthMm: 3658, widthMm: 1829, heightMm: 2743 })}
                className="text-[10px] font-semibold text-amber-700 hover:underline"
              >
                12×6×9 ft Preset
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[10px] font-semibold text-slate-500 mb-1">Length (X)</label>
                <input
                  type="number"
                  min={1800}
                  max={15000}
                  step={10}
                  value={scene.room.lengthMm}
                  onChange={(e) => updateRoom({ lengthMm: Number(e.target.value) || 3658 })}
                  className="w-full px-2 py-1.5 border border-slate-200 rounded-md font-mono text-xs focus:outline-hidden focus:border-amber-500"
                />
                <div className="text-[10px] text-slate-400 mt-0.5">{formatFeetInches(scene.room.lengthMm)}</div>
              </div>
              <div>
                <label className="block text-[10px] font-semibold text-slate-500 mb-1">Width (Z)</label>
                <input
                  type="number"
                  min={1200}
                  max={12000}
                  step={10}
                  value={scene.room.widthMm}
                  onChange={(e) => updateRoom({ widthMm: Number(e.target.value) || 1829 })}
                  className="w-full px-2 py-1.5 border border-slate-200 rounded-md font-mono text-xs focus:outline-hidden focus:border-amber-500"
                />
                <div className="text-[10px] text-slate-400 mt-0.5">{formatFeetInches(scene.room.widthMm)}</div>
              </div>
              <div>
                <label className="block text-[10px] font-semibold text-slate-500 mb-1">Height (Y)</label>
                <input
                  type="number"
                  min={2100}
                  max={5000}
                  step={10}
                  value={scene.room.heightMm}
                  onChange={(e) => updateRoom({ heightMm: Number(e.target.value) || 2743 })}
                  className="w-full px-2 py-1.5 border border-slate-200 rounded-md font-mono text-xs focus:outline-hidden focus:border-amber-500"
                />
                <div className="text-[10px] text-slate-400 mt-0.5">{formatFeetInches(scene.room.heightMm)}</div>
              </div>
            </div>
          </div>

          {/* Floor & Wall Finishes */}
          <div className="space-y-3 pt-3 border-t border-slate-200">
            <span className="font-bold text-slate-800 flex items-center gap-1.5">
              <Palette className="w-3.5 h-3.5 text-amber-600" /> Architectural Surfaces
            </span>

            <div>
              <label className="block text-[10px] font-semibold text-slate-500 mb-1">Floor Material</label>
              <div className="grid grid-cols-1 gap-1.5">
                {floorMaterials.map((mat) => (
                  <button
                    key={mat.id}
                    onClick={() => updateRoom({ floorMaterialId: mat.id })}
                    className={`flex items-center gap-2 p-2 rounded-md border text-left transition-colors ${
                      scene.room.floorMaterialId === mat.id
                        ? 'border-amber-500 bg-amber-50 font-semibold'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <span
                      className="w-4 h-4 rounded-sm border border-slate-300 shrink-0"
                      style={{ backgroundColor: mat.colorHex }}
                    />
                    <span className="truncate">{mat.name}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-semibold text-slate-500 mb-1">Wall Finish</label>
              <div className="grid grid-cols-1 gap-1.5">
                {wallMaterials.map((mat) => (
                  <button
                    key={mat.id}
                    onClick={() => updateRoom({ wallMaterialId: mat.id })}
                    className={`flex items-center gap-2 p-2 rounded-md border text-left transition-colors ${
                      scene.room.wallMaterialId === mat.id
                        ? 'border-amber-500 bg-amber-50 font-semibold'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <span
                      className="w-4 h-4 rounded-sm border border-slate-300 shrink-0"
                      style={{ backgroundColor: mat.colorHex }}
                    />
                    <span className="truncate">{mat.name}</span>
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center justify-between pt-1 cursor-pointer">
              <span className="text-xs font-medium text-slate-700">Ceiling Cornice Trim</span>
              <input
                type="checkbox"
                checked={scene.room.ceilingCornice}
                onChange={(e) => updateRoom({ ceilingCornice: e.target.checked })}
                className="rounded border-slate-300 text-amber-600 focus:ring-amber-500"
              />
            </label>
          </div>

          {/* Studio Lighting Mood */}
          <div className="space-y-2.5 pt-3 border-t border-slate-200">
            <span className="font-bold text-slate-800 flex items-center gap-1.5">
              <Sun className="w-3.5 h-3.5 text-amber-600" /> Viewport Lighting
            </span>
            <div className="grid grid-cols-1 gap-1.5">
              {(
                [
                  { id: 'studio_daylight', label: 'Studio Daylight (Neutral Architectural)' },
                  { id: 'warm_architectural', label: 'Warm Natural (3500K Showroom)' },
                  { id: 'evening_luxury', label: 'Evening Mood (Dramatic Contrast)' },
                ] as { id: LightingPreset; label: string }[]
              ).map((preset) => (
                <button
                  key={preset.id}
                  onClick={() => setLightingPreset(preset.id)}
                  className={`px-2.5 py-2 rounded-md border text-left text-xs transition-colors ${
                    scene.lighting === preset.id
                      ? 'border-amber-500 bg-amber-50 font-semibold text-slate-900'
                      : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </aside>
    );
  }

  const cfg = selectedObj.cabinetConfig;

  return (
    <aside className="w-80 bg-white border-l border-slate-200 flex flex-col h-full shrink-0 overflow-y-auto">
      {/* Header */}
      <div className="px-4 py-3 border-b border-slate-200 bg-slate-900 text-white">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Sliders className="w-4 h-4 text-amber-400 shrink-0" />
            <input
              type="text"
              value={selectedObj.name}
              onChange={(e) => updateObjectMetadata(selectedObj.id, { name: e.target.value })}
              className="bg-transparent text-xs font-bold text-white border-b border-transparent hover:border-slate-600 focus:border-amber-400 focus:outline-hidden truncate w-full"
            />
          </div>
          <button
            onClick={() => selectObject(null)}
            className="text-[10px] text-slate-300 hover:text-white px-1.5 py-0.5 rounded bg-slate-800 shrink-0"
          >
            Room
          </button>
        </div>
        <div className="mt-1 flex items-center justify-between text-[10px] text-slate-300 font-mono">
          <span>
            {selectedObj.erpBoqCode || 'PARAMETRIC'} · {partCount} 3D parts
          </span>
          {boqItem && <span className="text-amber-400 font-bold">{formatINR(boqItem.estimatedRatePaise)}</span>}
        </div>
      </div>

      <div className="p-4 space-y-4 text-xs">
        {/* Quick Actions */}
        <div className="grid grid-cols-3 gap-1.5">
          <button
            onClick={() => duplicateObject(selectedObj.id)}
            className="flex items-center justify-center gap-1 py-1.5 px-2 rounded-md border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold"
          >
            <Copy className="w-3.5 h-3.5" /> Copy
          </button>
          <button
            onClick={() => updateObjectMetadata(selectedObj.id, { locked: !selectedObj.locked })}
            className={`flex items-center justify-center gap-1 py-1.5 px-2 rounded-md border font-semibold ${
              selectedObj.locked
                ? 'border-amber-400 bg-amber-50 text-amber-800'
                : 'border-slate-200 hover:bg-slate-50 text-slate-700'
            }`}
          >
            {selectedObj.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
            {selectedObj.locked ? 'Locked' : 'Lock'}
          </button>
          <button
            onClick={() => deleteObject(selectedObj.id)}
            className="flex items-center justify-center gap-1 py-1.5 px-2 rounded-md border border-rose-200 hover:bg-rose-50 text-rose-700 font-semibold"
          >
            <Trash2 className="w-3.5 h-3.5" /> Delete
          </button>
        </div>

        {/* Parametric Dimensions (mm) */}
        <div className="space-y-2 pt-3 border-t border-slate-200">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-900">Parametric Size (mm)</span>
            <span className="text-[10px] font-mono text-slate-400">Live 3D Rebuild</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-[10px] font-semibold text-slate-500 mb-1">Width (W)</label>
              <input
                type="number"
                min={150}
                max={4000}
                step={25}
                value={Math.round(selectedObj.dimensionsMm.width)}
                onChange={(e) =>
                  updateObjectDimensions(selectedObj.id, { width: Number(e.target.value) || 600 })
                }
                className="w-full px-2 py-1.5 border border-slate-300 rounded-md font-mono font-semibold text-slate-900 focus:outline-hidden focus:border-amber-500"
              />
            </div>
            <div>
              <label className="block text-[10px] font-semibold text-slate-500 mb-1">Height (H)</label>
              <input
                type="number"
                min={20}
                max={3000}
                step={20}
                value={Math.round(selectedObj.dimensionsMm.height)}
                onChange={(e) =>
                  updateObjectDimensions(selectedObj.id, { height: Number(e.target.value) || 820 })
                }
                className="w-full px-2 py-1.5 border border-slate-300 rounded-md font-mono font-semibold text-slate-900 focus:outline-hidden focus:border-amber-500"
              />
            </div>
            <div>
              <label className="block text-[10px] font-semibold text-slate-500 mb-1">Depth (D)</label>
              <input
                type="number"
                min={100}
                max={1400}
                step={25}
                value={Math.round(selectedObj.dimensionsMm.depth)}
                onChange={(e) =>
                  updateObjectDimensions(selectedObj.id, { depth: Number(e.target.value) || 600 })
                }
                className="w-full px-2 py-1.5 border border-slate-300 rounded-md font-mono font-semibold text-slate-900 focus:outline-hidden focus:border-amber-500"
              />
            </div>
          </div>

          {/* Standard Modular Width Presets */}
          {selectedObj.category !== 'countertop' && (
            <div className="flex flex-wrap gap-1 pt-1">
              {[450, 600, 750, 900, 1050].map((wPreset) => (
                <button
                  key={wPreset}
                  onClick={() => updateObjectDimensions(selectedObj.id, { width: wPreset })}
                  className={`px-2 py-0.5 rounded text-[10px] font-mono font-semibold border transition-colors ${
                    Math.round(selectedObj.dimensionsMm.width) === wPreset
                      ? 'bg-amber-500 text-slate-950 border-amber-600'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {wPreset}mm
                </button>
              ))}
            </div>
          )}
        </div>

        {/* World Position & Rotation */}
        <div className="space-y-2 pt-3 border-t border-slate-200">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-900">Placement (mm) &amp; Angle</span>
            <button
              onClick={() =>
                updateObjectTransform(selectedObj.id, {
                  z: Math.round(-scene.room.widthMm / 2 + selectedObj.dimensionsMm.depth / 2),
                })
              }
              className="text-[10px] font-semibold text-sky-700 hover:underline"
            >
              Snap to Back Wall
            </button>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-[10px] font-semibold text-slate-500 mb-1">X (Left/Right)</label>
              <input
                type="number"
                step={25}
                value={Math.round(selectedObj.positionMm.x)}
                onChange={(e) => updateObjectTransform(selectedObj.id, { x: Number(e.target.value) || 0 })}
                className="w-full px-2 py-1.5 border border-slate-200 rounded-md font-mono focus:outline-hidden focus:border-amber-500"
              />
            </div>
            <div>
              <label className="block text-[10px] font-semibold text-slate-500 mb-1">Y (Elevation)</label>
              <input
                type="number"
                min={0}
                step={20}
                value={Math.round(selectedObj.positionMm.y)}
                onChange={(e) => updateObjectTransform(selectedObj.id, { y: Number(e.target.value) || 0 })}
                className="w-full px-2 py-1.5 border border-slate-200 rounded-md font-mono focus:outline-hidden focus:border-amber-500"
              />
            </div>
            <div>
              <label className="block text-[10px] font-semibold text-slate-500 mb-1">Z (Front/Back)</label>
              <input
                type="number"
                step={25}
                value={Math.round(selectedObj.positionMm.z)}
                onChange={(e) => updateObjectTransform(selectedObj.id, { z: Number(e.target.value) || 0 })}
                className="w-full px-2 py-1.5 border border-slate-200 rounded-md font-mono focus:outline-hidden focus:border-amber-500"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <div className="flex-1">
              <label className="block text-[10px] font-semibold text-slate-500 mb-1">Rotation Y (°)</label>
              <input
                type="number"
                step={15}
                value={Math.round(selectedObj.rotationDeg.y)}
                onChange={(e) =>
                  updateObjectTransform(selectedObj.id, undefined, { y: Number(e.target.value) || 0 })
                }
                className="w-full px-2 py-1.5 border border-slate-200 rounded-md font-mono focus:outline-hidden focus:border-amber-500"
              />
            </div>
            <button
              onClick={() => rotateObjectBy90(selectedObj.id, -90)}
              className="mt-4 p-2 rounded-md border border-slate-200 hover:bg-slate-50 text-slate-700"
              title="Rotate -90°"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => rotateObjectBy90(selectedObj.id, 90)}
              className="mt-4 p-2 rounded-md border border-slate-200 hover:bg-slate-50 text-slate-700"
              title="Rotate +90°"
            >
              <RotateCw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Cabinet Structure & Hardware Config */}
        {selectedObj.category !== 'countertop' && selectedObj.category !== 'appliance' && (
          <div className="space-y-2.5 pt-3 border-t border-slate-200">
            <span className="font-bold text-slate-900 block">Configuration &amp; Hardware</span>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[10px] font-semibold text-slate-500 mb-1">Doors</label>
                <input
                  type="number"
                  min={0}
                  max={3}
                  value={cfg.doorCount}
                  onChange={(e) =>
                    updateCabinetConfig(selectedObj.id, {
                      doorCount: Math.max(0, Math.min(3, Number(e.target.value))),
                      drawerCount: Number(e.target.value) > 0 ? 0 : cfg.drawerCount,
                    })
                  }
                  className="w-full px-2 py-1.5 border border-slate-200 rounded-md font-mono"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold text-slate-500 mb-1">Drawers</label>
                <input
                  type="number"
                  min={0}
                  max={4}
                  value={cfg.drawerCount}
                  onChange={(e) =>
                    updateCabinetConfig(selectedObj.id, {
                      drawerCount: Math.max(0, Math.min(4, Number(e.target.value))),
                    })
                  }
                  className="w-full px-2 py-1.5 border border-slate-200 rounded-md font-mono"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold text-slate-500 mb-1">Shelves</label>
                <input
                  type="number"
                  min={0}
                  max={4}
                  value={cfg.shelfCount}
                  onChange={(e) =>
                    updateCabinetConfig(selectedObj.id, {
                      shelfCount: Math.max(0, Math.min(4, Number(e.target.value))),
                    })
                  }
                  className="w-full px-2 py-1.5 border border-slate-200 rounded-md font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] font-semibold text-slate-500 mb-1">Shutter Profile</label>
                <select
                  value={cfg.doorStyle}
                  onChange={(e) => updateCabinetConfig(selectedObj.id, { doorStyle: e.target.value as DoorStyle })}
                  className="w-full px-2 py-1.5 border border-slate-200 rounded-md bg-white text-xs"
                >
                  <option value="slab">Contemporary Slab</option>
                  <option value="shaker">Framed Shaker</option>
                  <option value="fluted_glass">Fluted Bronze Glass</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-semibold text-slate-500 mb-1">Handle System</label>
                <select
                  value={cfg.handleStyle}
                  onChange={(e) =>
                    updateCabinetConfig(selectedObj.id, { handleStyle: e.target.value as HandleStyle })
                  }
                  className="w-full px-2 py-1.5 border border-slate-200 rounded-md bg-white text-xs"
                >
                  <option value="bar">Architectural Bar</option>
                  <option value="gola_profile">Gola Channel</option>
                  <option value="knob">Turned Knob</option>
                  <option value="none">Push-to-Open</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {/* Materials & Finishes */}
        <div className="space-y-2.5 pt-3 border-t border-slate-200">
          <span className="font-bold text-slate-900 block">Finishes &amp; Materials</span>

          {selectedObj.category !== 'countertop' && selectedObj.category !== 'appliance' && (
            <>
              <div>
                <label className="block text-[10px] font-semibold text-slate-500 mb-1">Shutter Finish</label>
                <div className="flex flex-wrap gap-1.5">
                  {shutterMaterials.map((mat) => (
                    <button
                      key={mat.id}
                      title={mat.name}
                      onClick={() => updateCabinetConfig(selectedObj.id, { shutterMaterialId: mat.id })}
                      className={`w-7 h-7 rounded-md border-2 transition-transform ${
                        cfg.shutterMaterialId === mat.id
                          ? 'border-amber-500 scale-110 shadow-sm'
                          : 'border-slate-200 hover:scale-105'
                      }`}
                      style={{ backgroundColor: mat.colorHex }}
                    />
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-semibold text-slate-500 mb-1">Carcase Board</label>
                <select
                  value={cfg.carcaseMaterialId}
                  onChange={(e) => updateCabinetConfig(selectedObj.id, { carcaseMaterialId: e.target.value })}
                  className="w-full px-2 py-1.5 border border-slate-200 rounded-md bg-white text-xs"
                >
                  {carcaseMaterials.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-semibold text-slate-500 mb-1">Hardware Finish</label>
                <div className="flex flex-wrap gap-1.5">
                  {hardwareMaterials.map((mat) => (
                    <button
                      key={mat.id}
                      onClick={() => updateCabinetConfig(selectedObj.id, { hardwareFinishId: mat.id })}
                      className={`flex items-center gap-1.5 px-2 py-1 rounded border text-[11px] ${
                        cfg.hardwareFinishId === mat.id
                          ? 'border-amber-500 bg-amber-50 font-semibold'
                          : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-full border border-slate-300"
                        style={{ backgroundColor: mat.colorHex }}
                      />
                      <span>{mat.name.split(' ')[1] || mat.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {(selectedObj.category === 'countertop' ||
            selectedObj.category === 'sink_unit' ||
            selectedObj.category === 'hob_unit' ||
            cfg.hasIntegratedCountertop) && (
            <div>
              <label className="block text-[10px] font-semibold text-slate-500 mb-1">Countertop Stone</label>
              <select
                value={cfg.countertopMaterialId}
                onChange={(e) => updateCabinetConfig(selectedObj.id, { countertopMaterialId: e.target.value })}
                className="w-full px-2 py-1.5 border border-slate-200 rounded-md bg-white text-xs"
              >
                {countertopMaterials.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
