import React, { useMemo } from 'react';
import { Download, FileJson, FileSpreadsheet, X } from 'lucide-react';
import { formatINR } from '../../../utils/formatters';
import { deriveStudioBoq } from '../boq/sceneToBoq';
import { buildRenderManifest } from '../rendering/renderExport';
import { useStudioStore } from '../store/useStudioStore';

interface BoqExportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

function downloadJsonFile(filename: string, payload: unknown) {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function BoqExportModal({ isOpen, onClose }: BoqExportModalProps) {
  const scene = useStudioStore((s) => s.scene);
  const activeProject = useStudioStore((s) => s.activeProject);

  const boq = useMemo(() => deriveStudioBoq(scene, 18), [scene]);

  if (!isOpen) return null;

  const baseName = (activeProject?.projectCode || 'elara-kitchen-3d').toLowerCase();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4">
      <div className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[85vh] flex flex-col overflow-hidden">
        <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
              Parametric BOQ, Canonical Scene JSON &amp; Render Manifest
            </h3>
            <p className="text-xs text-slate-400">
              Derived live from canonical DesignSceneV1 ({scene.unit}) · {boq.totalPartsCount} fabricated parts
            </p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Summary KPI Strip */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <div className="text-slate-500">Modules / Units</div>
              <div className="text-base font-bold text-slate-900 mt-0.5">{boq.lineItems.length}</div>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <div className="text-slate-500">Shutter Surface</div>
              <div className="text-base font-bold text-slate-900 mt-0.5">{boq.totalShutterSqFt} Sq.Ft</div>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <div className="text-slate-500">Taxable Subtotal</div>
              <div className="text-base font-bold text-slate-900 mt-0.5">{formatINR(boq.subtotalPaise)}</div>
            </div>
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200">
              <div className="text-amber-800 font-medium">Est. Total (incl. 18% GST)</div>
              <div className="text-base font-bold text-amber-900 mt-0.5">{formatINR(boq.grandTotalPaise)}</div>
            </div>
          </div>

          {/* Parametric Cut-List Table */}
          <div className="border border-slate-200 rounded-lg overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 text-slate-600 uppercase text-[10px]">
                <tr>
                  <th className="px-3 py-2">Code</th>
                  <th className="px-3 py-2">Module</th>
                  <th className="px-3 py-2">Dimensions (mm)</th>
                  <th className="px-3 py-2">Shutter Finish</th>
                  <th className="px-3 py-2 text-right">Parts</th>
                  <th className="px-3 py-2 text-right">Est. Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {boq.lineItems.map((row) => (
                  <tr key={row.objectId} className="hover:bg-slate-50">
                    <td className="px-3 py-2 font-mono text-[11px] text-slate-600">{row.erpCode}</td>
                    <td className="px-3 py-2 font-semibold text-slate-900">{row.name}</td>
                    <td className="px-3 py-2 font-mono text-[11px] text-slate-700">{row.dimensionsLabel}</td>
                    <td className="px-3 py-2 text-slate-600">{row.shutterFinish}</td>
                    <td className="px-3 py-2 text-right font-mono">{row.partCount}</td>
                    <td className="px-3 py-2 text-right font-semibold text-slate-900">
                      {formatINR(row.estimatedRatePaise)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Footer Export Actions */}
        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div className="text-[11px] text-slate-500">
            Schema: <span className="font-mono font-semibold">{scene.schemaVersion}</span> · Units:{' '}
            <span className="font-mono font-semibold">{scene.unit}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => downloadJsonFile(`${baseName}-scene-v1.json`, scene)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-xs font-semibold text-slate-800"
            >
              <FileJson className="w-3.5 h-3.5 text-amber-600" />
              Export Canonical Scene JSON
            </button>
            <button
              onClick={() =>
                downloadJsonFile(
                  `${baseName}-render-manifest.json`,
                  buildRenderManifest(scene, {
                    projectCode: activeProject?.projectCode,
                    projectName: activeProject?.name,
                  })
                )
              }
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white"
            >
              <Download className="w-3.5 h-3.5 text-emerald-400" />
              Export Render Manifest JSON
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
