import React, { useMemo, useState } from 'react';
import * as THREE from 'three';
import {
  Camera,
  CheckCircle2,
  Cpu,
  Download,
  FileCode2,
  Image as ImageIcon,
  Loader2,
  Sparkles,
  Sun,
  X,
  AlertTriangle,
} from 'lucide-react';
import {
  RENDER_CAMERA_PRESETS,
  RENDER_LIGHTING_PRESETS,
  RENDER_QUALITY_PRESETS,
  RenderCameraPreset,
  RenderJobRecord,
  RenderLightingPreset,
  RenderQualityPreset,
  SceneManifestV2,
} from '../types/render';
import { useStudioStore } from '../store/useStudioStore';
import { exportSceneToGlb } from '../rendering/exportScene';
import { buildSceneManifestV2 } from '../rendering/sceneManifest';
import { submitBlenderRenderJob } from '../rendering/renderService';

interface RenderStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenGallery: () => void;
  getThreeRefs: () => { scene: THREE.Scene | null; camera: THREE.Camera | null };
  activeJobs: RenderJobRecord[];
  storeIdFallback: string;
}

export function RenderStudioModal({
  isOpen,
  onClose,
  onOpenGallery,
  getThreeRefs,
  activeJobs,
  storeIdFallback,
}: RenderStudioModalProps) {
  const activeProject = useStudioStore((s) => s.activeProject);
  const designScene = useStudioStore((s) => s.scene);

  const [qualityPreset, setQualityPreset] = useState<RenderQualityPreset>('draft');
  const [width, setWidth] = useState<number>(RENDER_QUALITY_PRESETS.draft.width);
  const [height, setHeight] = useState<number>(RENDER_QUALITY_PRESETS.draft.height);
  const [samples, setSamples] = useState<number>(RENDER_QUALITY_PRESETS.draft.samples);
  const [cameraPreset, setCameraPreset] = useState<RenderCameraPreset>('front_perspective');
  const [lightingPreset, setLightingPreset] = useState<RenderLightingPreset>('under_cabinet_led');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isInspectingGlb, setIsInspectingGlb] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastSubmittedJobId, setLastSubmittedJobId] = useState<string | null>(null);
  const [dispatchNotice, setDispatchNotice] = useState<string | null>(null);
  const [verifiedManifest, setVerifiedManifest] = useState<SceneManifestV2 | null>(null);

  const trackedJob = useMemo(
    () => activeJobs.find((j) => j.renderJobId === lastSubmittedJobId || j.id === lastSubmittedJobId) || null,
    [activeJobs, lastSubmittedJobId]
  );

  if (!isOpen) return null;

  const handleSelectQuality = (preset: RenderQualityPreset) => {
    setQualityPreset(preset);
    const cfg = RENDER_QUALITY_PRESETS[preset];
    setWidth(cfg.width);
    setHeight(cfg.height);
    setSamples(cfg.samples);
  };

  const handleVerifyAndDownloadBundle = async () => {
    setIsInspectingGlb(true);
    setErrorMsg(null);
    try {
      const { scene: threeScene, camera: threeCamera } = getThreeRefs();
      const { glbBuffer, validation } = await exportSceneToGlb(threeScene, designScene);
      const manifest = buildSceneManifestV2(designScene, {
        projectId: activeProject?.id || 'local_sample_kitchen',
        projectCode: activeProject?.projectCode || 'EL-KITCHEN-SAMPLE',
        projectName: activeProject?.name || 'Kitchen 3D Study',
        customerId: activeProject?.customerId,
        customerName: activeProject?.customerName,
        designVersion: activeProject?.currentRevisionNumber || 1,
        qualityPreset,
        width,
        height,
        samples,
        denoising: true,
        cameraPreset,
        lightingPreset,
        threeCamera,
        glbValidation: validation,
      });
      setVerifiedManifest(manifest);

      // Download GLB binary for inspection in Blender Desktop
      const glbBlob = new Blob([glbBuffer], { type: 'model/gltf-binary' });
      const glbUrl = URL.createObjectURL(glbBlob);
      const a = document.createElement('a');
      a.href = glbUrl;
      a.download = `${(activeProject?.projectCode || 'elara-kitchen').toLowerCase()}-v${activeProject?.currentRevisionNumber || 1}.glb`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(glbUrl);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'GLB export validation failed');
    } finally {
      setIsInspectingGlb(false);
    }
  };

  const handleDownloadManifestJson = () => {
    if (!verifiedManifest) return;
    const blob = new Blob([JSON.stringify(verifiedManifest, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `scene-manifest-v${verifiedManifest.designVersion}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleSubmitCyclesRender = async () => {
    setIsSubmitting(true);
    setErrorMsg(null);
    setDispatchNotice(null);

    try {
      const { scene: threeScene, camera: threeCamera } = getThreeRefs();
      const result = await submitBlenderRenderJob({
        project: activeProject,
        designScene,
        threeScene,
        threeCamera,
        qualityPreset,
        width,
        height,
        samples,
        cameraPreset,
        lightingPreset,
        storeIdFallback,
      });

      setLastSubmittedJobId(result.job.renderJobId);
      setVerifiedManifest(result.manifest);
      setDispatchNotice(result.dispatchNotice || null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to submit Blender Cycles render job.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-amber-500/20 border border-amber-400/40 flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <h2 className="text-base font-bold tracking-tight">Blender Cycles Photorealistic Render Studio</h2>
              <p className="text-xs text-slate-300">
                GLB Binary Export (metres) · Physically Based Shaders · Google Cloud Run Jobs
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                onClose();
                onOpenGallery();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 border border-slate-700"
            >
              <ImageIcon className="w-3.5 h-3.5 text-emerald-400" />
              Gallery ({activeJobs.length})
            </button>
            <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 text-xs">
          {/* Project Context Banner */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-lg bg-slate-50 border border-slate-200">
            <div>
              <div className="font-bold text-slate-900 text-sm">
                {activeProject ? `${activeProject.name} (v${activeProject.currentRevisionNumber}.0)` : 'Unsaved Local 3D Scene'}
              </div>
              <div className="text-slate-500 mt-0.5 font-mono">
                Room: {(designScene.room.lengthMm / 1000).toFixed(3)}m × {(designScene.room.widthMm / 1000).toFixed(3)}m ×{' '}
                {(designScene.room.heightMm / 1000).toFixed(3)}m · {designScene.objects.filter((o) => o.visible !== false).length}{' '}
                visible kitchen units
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={handleVerifyAndDownloadBundle}
                disabled={isInspectingGlb}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-semibold"
              >
                {isInspectingGlb ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                Export &amp; Verify GLB
              </button>
              {verifiedManifest && (
                <button
                  onClick={handleDownloadManifestJson}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-semibold"
                >
                  <FileCode2 className="w-3.5 h-3.5 text-sky-600" />
                  Manifest JSON
                </button>
              )}
            </div>
          </div>

          {/* Quality Presets */}
          <div className="space-y-2.5">
            <label className="font-bold text-slate-900 flex items-center gap-1.5 text-xs uppercase tracking-wider">
              <Cpu className="w-4 h-4 text-amber-600" /> 1. Render Quality &amp; Resolution (True Cycles, No Upscaling)
            </label>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {(['draft', 'professional', 'ultra'] as RenderQualityPreset[]).map((key) => {
                const cfg = RENDER_QUALITY_PRESETS[key];
                const selected = qualityPreset === key;
                return (
                  <button
                    key={key}
                    onClick={() => handleSelectQuality(key)}
                    className={`p-3.5 rounded-lg border text-left transition-all ${
                      selected
                        ? 'border-amber-500 bg-amber-50/70 ring-1 ring-amber-500'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div className="font-bold text-slate-900 text-sm">{cfg.label}</div>
                    <div className="text-[11px] text-slate-600 mt-1">{cfg.description}</div>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-3 gap-3 pt-1">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Width (px)</label>
                <input
                  type="number"
                  min={640}
                  max={3840}
                  step={16}
                  value={width}
                  onChange={(e) => setWidth(Number(e.target.value) || 1280)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono font-semibold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Height (px)</label>
                <input
                  type="number"
                  min={360}
                  max={2160}
                  step={16}
                  value={height}
                  onChange={(e) => setHeight(Number(e.target.value) || 720)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono font-semibold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Cycles Samples (OIDN Denoised)</label>
                <input
                  type="number"
                  min={16}
                  max={1024}
                  step={16}
                  value={samples}
                  onChange={(e) => setSamples(Number(e.target.value) || 32)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono font-semibold"
                />
              </div>
            </div>
          </div>

          {/* Camera & Lighting Presets */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className="font-bold text-slate-900 flex items-center gap-1.5 text-xs uppercase tracking-wider">
                <Camera className="w-4 h-4 text-sky-600" /> 2. Architectural Camera Preset
              </label>
              <div className="space-y-1.5">
                {RENDER_CAMERA_PRESETS.map((cam) => (
                  <button
                    key={cam.id}
                    onClick={() => setCameraPreset(cam.id)}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-md border text-left transition-colors ${
                      cameraPreset === cam.id
                        ? 'border-amber-500 bg-amber-50 font-semibold text-slate-900'
                        : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <span>{cam.label}</span>
                    <span className="font-mono text-[11px] text-slate-500">{cam.focalLengthMm}mm</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label className="font-bold text-slate-900 flex items-center gap-1.5 text-xs uppercase tracking-wider">
                <Sun className="w-4 h-4 text-amber-500" /> 3. Physically Based Lighting
              </label>
              <div className="space-y-1.5">
                {RENDER_LIGHTING_PRESETS.map((light) => (
                  <button
                    key={light.id}
                    onClick={() => setLightingPreset(light.id)}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-md border text-left transition-colors ${
                      lightingPreset === light.id
                        ? 'border-amber-500 bg-amber-50 font-semibold text-slate-900'
                        : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <span>{light.label}</span>
                    <span className="font-mono text-[11px] text-slate-500">{light.colorTempKelvin}K</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* GLB Validation Summary */}
          {verifiedManifest && (
            <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-950 space-y-1">
              <div className="font-bold flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                Binary GLB Verified via GLTFLoader Re-Import ({(verifiedManifest.glbValidation.byteLength / 1024).toFixed(1)} KB)
              </div>
              <div className="font-mono text-[11px] text-emerald-800">
                Meshes: {verifiedManifest.glbValidation.meshCount} · Materials: {verifiedManifest.glbValidation.materialCount} · Bounds:{' '}
                {verifiedManifest.glbValidation.boundsMeters.size.join('m × ')}m (unit: {verifiedManifest.unit})
              </div>
            </div>
          )}

          {/* Live Firestore Job Status */}
          {trackedJob && (
            <div className="p-4 rounded-lg border border-slate-200 bg-slate-900 text-slate-100 space-y-2">
              <div className="flex items-center justify-between">
                <div className="font-bold text-sm flex items-center gap-2">
                  {trackedJob.status === 'completed' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  ) : trackedJob.status === 'failed' ? (
                    <AlertTriangle className="w-4 h-4 text-rose-400" />
                  ) : (
                    <Loader2 className="w-4 h-4 text-amber-400 animate-spin" />
                  )}
                  Job {trackedJob.renderJobId}
                </div>
                <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 font-mono text-[11px] uppercase text-amber-300">
                  {trackedJob.status.replace('_', ' ')}
                </span>
              </div>
              <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${
                    trackedJob.status === 'failed'
                      ? 'bg-rose-500'
                      : trackedJob.status === 'completed'
                        ? 'bg-emerald-500'
                        : 'bg-amber-400'
                  }`}
                  style={{ width: `${Math.max(8, trackedJob.progressPct || 10)}%` }}
                />
              </div>
              <p className="text-[11px] text-slate-300">{trackedJob.statusMessage}</p>
              {trackedJob.status === 'completed' && (
                <button
                  onClick={() => {
                    onClose();
                    onOpenGallery();
                  }}
                  className="mt-1 inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
                >
                  <ImageIcon className="w-3.5 h-3.5" /> View Rendered Output in Gallery
                </button>
              )}
            </div>
          )}

          {dispatchNotice && !trackedJob?.outputStoragePath && (
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-[11px]">
              <strong>Cloud Dispatcher Note:</strong> {dispatchNotice}
            </div>
          )}

          {errorMsg && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 font-medium">
              {errorMsg}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3">
          <div className="text-[11px] text-slate-500">
            Outputs save directly to Firebase Storage under <span className="font-mono">render-outputs/</span>.
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700"
            >
              Close
            </button>
            <button
              onClick={handleSubmitCyclesRender}
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 text-xs font-bold shadow-sm transition-colors"
            >
              {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              {isSubmitting ? 'Exporting GLB & Queuing...' : `Start Cycles Render (${width}×${height})`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
