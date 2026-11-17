import React, { useEffect, useMemo, useState } from 'react';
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
  Terminal,
  ShieldAlert,
} from 'lucide-react';
import {
  RENDER_CAMERA_PRESETS,
  RENDER_LIGHTING_PRESETS,
  RENDER_QUALITY_PRESETS,
  RENDER_STAGE_DEFINITIONS,
  RenderCameraPreset,
  RenderDiagnosticStage,
  RenderJobRecord,
  RenderLightingPreset,
  RenderQualityPreset,
  SceneManifestV2,
} from '../types/render';
import { useStudioStore } from '../store/useStudioStore';
import { exportSceneToGlb } from '../rendering/exportScene';
import { buildSceneManifestV2 } from '../rendering/sceneManifest';
import {
  checkFirebaseStorageReadiness,
  fetchLocalRenderTelemetry,
  FirebaseStorageNotProvisionedError,
  LocalRenderTelemetryResponse,
  StorageHealthStatus,
  StorageRoundtripReport,
  submitBlenderRenderJob,
  verifyFirebaseStorageRoundtrip,
} from '../rendering/renderService';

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
  const [diagnosticStages, setDiagnosticStages] = useState<RenderDiagnosticStage[]>(() =>
    RENDER_STAGE_DEFINITIONS.map((d) => ({
      id: d.id,
      label: d.label,
      status: 'pending',
      detail: 'Ready',
    }))
  );
  const [liveTelemetry, setLiveTelemetry] = useState<LocalRenderTelemetryResponse | null>(null);
  const [frontendImgState, setFrontendImgState] = useState<'idle' | 'loaded' | 'error'>('idle');
  const [frontendImgInfo, setFrontendImgInfo] = useState<string | null>(null);
  const [showBlenderLogs, setShowBlenderLogs] = useState(false);
  const [storageHealth, setStorageHealth] = useState<StorageHealthStatus | null>(null);
  const [storageCheckError, setStorageCheckError] = useState<string | null>(null);
  const [isCheckingStorage, setIsCheckingStorage] = useState(false);
  const [isTestingRoundtrip, setIsTestingRoundtrip] = useState(false);
  const [roundtripReport, setRoundtripReport] = useState<StorageRoundtripReport | null>(null);
  const [missingBucketInfo, setMissingBucketInfo] = useState<{
    bucketName: string;
    projectId: string;
    consoleUrl: string;
  } | null>(null);

  const trackedJob = useMemo(
    () => activeJobs.find((j) => j.renderJobId === lastSubmittedJobId || j.id === lastSubmittedJobId) || null,
    [activeJobs, lastSubmittedJobId]
  );

  // Check real Firebase Storage bucket readiness via POST /api/storage/health when Render Studio opens
  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setIsCheckingStorage(true);
    setStorageCheckError(null);
    void checkFirebaseStorageReadiness()
      .then((status) => {
        if (cancelled) return;
        setStorageHealth(status);
        if (!status.bucketExists || status.httpStatus === 404) {
          setMissingBucketInfo({
            bucketName: status.bucket || status.storageBucket || '(unconfigured)',
            projectId: status.projectId,
            consoleUrl: status.consoleUrl,
          });
        } else {
          setMissingBucketInfo(null);
        }
        if (!status.success) {
          setStorageCheckError(status.error || status.message || `HTTP ${status.httpStatus}`);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setStorageHealth(null);
        setStorageCheckError(err instanceof Error ? err.message : 'Storage health check failed');
      })
      .finally(() => {
        if (!cancelled) setIsCheckingStorage(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  // Poll /api/render/status/:jobId only while job is actively executing
  const trackedTerminal =
    trackedJob?.status === 'completed' ||
    trackedJob?.status === 'failed' ||
    liveTelemetry?.status === 'completed' ||
    liveTelemetry?.status === 'failed';

  useEffect(() => {
    if (!isOpen || !lastSubmittedJobId || trackedTerminal) return;
    let cancelled = false;

    const poll = async () => {
      const tel = await fetchLocalRenderTelemetry(lastSubmittedJobId);
      if (!cancelled && tel) {
        setLiveTelemetry(tel);
      }
    };

    void poll();
    const timer = setInterval(() => {
      void poll();
    }, 1500);

    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [isOpen, lastSubmittedJobId, trackedTerminal]);

  const effectiveStages = useMemo(() => {
    const base =
      liveTelemetry?.stages && liveTelemetry.stages.length === 9
        ? liveTelemetry.stages
        : trackedJob?.diagnostics && trackedJob.diagnostics.length === 9
          ? trackedJob.diagnostics
          : diagnosticStages;

    return base.map((stage) => {
      if (stage.id !== 'frontend_display') return stage;
      if (frontendImgState === 'loaded') {
        return {
          ...stage,
          status: 'success' as const,
          detail: frontendImgInfo || 'Rendered PNG loaded cleanly inside ERP UI',
        };
      }
      if (frontendImgState === 'error') {
        return {
          ...stage,
          status: 'failed' as const,
          detail: 'Browser failed to decode rendered PNG image',
          error: frontendImgInfo || 'Image onError fired',
        };
      }
      return stage;
    });
  }, [liveTelemetry, trackedJob, diagnosticStages, frontendImgState, frontendImgInfo]);

  const effectiveOutputUrl =
    liveTelemetry?.outputDownloadUrl || trackedJob?.outputDownloadUrl || trackedJob?.outputStoragePath || null;

  const effectiveStatus = liveTelemetry?.status || trackedJob?.status;
  const effectiveProgress = liveTelemetry?.progressPct ?? trackedJob?.progressPct ?? 10;
  const effectiveMessage = liveTelemetry?.statusMessage || trackedJob?.statusMessage;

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

  const handleVerifyStorageRoundtrip = async () => {
    setIsTestingRoundtrip(true);
    setErrorMsg(null);
    setStorageCheckError(null);
    setRoundtripReport(null);
    try {
      const report = await verifyFirebaseStorageRoundtrip();
      setRoundtripReport(report);
      const fresh = await checkFirebaseStorageReadiness().catch((err) => {
        setStorageCheckError(err instanceof Error ? err.message : 'Storage health request failed');
        return null;
      });
      if (fresh) {
        setStorageHealth(fresh);
        if (!fresh.success) {
          setStorageCheckError(fresh.error || fresh.message || `HTTP ${fresh.httpStatus}`);
        }
        setMissingBucketInfo(
          fresh.bucketExists && fresh.httpStatus !== 404
            ? null
            : {
                bucketName: fresh.bucket || fresh.storageBucket || '(unconfigured)',
                projectId: fresh.projectId,
                consoleUrl: fresh.consoleUrl,
              }
        );
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Firebase Storage verification test failed.';
      setErrorMsg(msg);
      setStorageCheckError(msg);
    } finally {
      setIsTestingRoundtrip(false);
    }
  };

  const handleSubmitCyclesRender = async () => {
    setIsSubmitting(true);
    setErrorMsg(null);
    setDispatchNotice(null);
    setLiveTelemetry(null);
    setFrontendImgState('idle');
    setFrontendImgInfo(null);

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
        onDiagnosticsUpdate: (stages) => setDiagnosticStages(stages),
      });

      setLastSubmittedJobId(result.job.renderJobId);
      setVerifiedManifest(result.manifest);
      setDiagnosticStages(result.stages);
      setDispatchNotice(result.dispatchNotice || null);
      setMissingBucketInfo(null);
    } catch (err) {
      if (err instanceof FirebaseStorageNotProvisionedError) {
        setMissingBucketInfo({
          bucketName: err.bucketName,
          projectId: err.projectId,
          consoleUrl: err.consoleUrl,
        });
        setDiagnosticStages(err.stages);
        setErrorMsg(err.message);
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Failed to submit Blender Cycles render job.');
      }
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
                GLB Binary Export (metres) · Physically Based Shaders · Cycles CPU / Cloud Run Worker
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

          {/* 9-Stage Pipeline Diagnostics & Live Output */}
          {(isSubmitting || lastSubmittedJobId || trackedJob) && (
            <div className="p-4 rounded-lg border border-slate-200 bg-slate-900 text-slate-100 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-bold text-sm flex items-center gap-2">
                  {effectiveStatus === 'completed' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  ) : effectiveStatus === 'failed' ? (
                    <AlertTriangle className="w-4 h-4 text-rose-400" />
                  ) : (
                    <Loader2 className="w-4 h-4 text-amber-400 animate-spin" />
                  )}
                  Job {lastSubmittedJobId || trackedJob?.renderJobId}
                </div>
                <div className="flex items-center gap-2">
                  {liveTelemetry?.logs && liveTelemetry.logs.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowBlenderLogs((v) => !v)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] text-slate-300"
                    >
                      <Terminal className="w-3 h-3 text-amber-400" />
                      {showBlenderLogs ? 'Hide Cycles Log' : 'View Cycles Log'}
                    </button>
                  )}
                  <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 font-mono text-[11px] uppercase text-amber-300">
                    {(effectiveStatus || 'preparing').replace('_', ' ')}
                  </span>
                </div>
              </div>

              <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${
                    effectiveStatus === 'failed'
                      ? 'bg-rose-500'
                      : effectiveStatus === 'completed'
                        ? 'bg-emerald-500'
                        : 'bg-amber-400'
                  }`}
                  style={{ width: `${Math.max(8, effectiveProgress)}%` }}
                />
              </div>

              {effectiveMessage && <p className="text-[11px] text-slate-300">{effectiveMessage}</p>}

              {/* Honest 9-Stage Checklist */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                {effectiveStages.map((st, idx) => {
                  const badgeStyle =
                    st.status === 'success'
                      ? 'border-emerald-700/70 bg-emerald-950/50 text-emerald-300'
                      : st.status === 'warning'
                        ? 'border-amber-600/70 bg-amber-950/40 text-amber-200'
                        : st.status === 'failed'
                          ? 'border-rose-700/70 bg-rose-950/60 text-rose-200'
                          : st.status === 'running'
                            ? 'border-sky-600/70 bg-sky-950/40 text-sky-200'
                            : 'border-slate-800 bg-slate-950/40 text-slate-400';
                  return (
                    <div key={st.id} className={`p-2 rounded border text-[11px] space-y-0.5 ${badgeStyle}`}>
                      <div className="flex items-center justify-between gap-1 font-semibold">
                        <span>
                          {idx + 1}. {st.label}
                        </span>
                        <span className="uppercase text-[10px] font-mono">{st.status}</span>
                      </div>
                      <div className="text-[10px] opacity-90 line-clamp-2">{st.detail}</div>
                      {st.error && (
                        <div className="text-[10px] text-rose-300 font-mono flex items-start gap-1 pt-0.5">
                          <ShieldAlert className="w-3 h-3 shrink-0 mt-0.5" />
                          <span className="break-words">{st.error}</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {showBlenderLogs && liveTelemetry?.logs && (
                <pre className="p-2.5 rounded bg-black/70 border border-slate-800 text-[10px] font-mono text-emerald-300 max-h-36 overflow-y-auto whitespace-pre-wrap">
                  {liveTelemetry.logs.slice(-25).join('\n')}
                </pre>
              )}

              {effectiveStatus === 'completed' && effectiveOutputUrl && (
                <div className="space-y-2 pt-1">
                  <div className="rounded-lg overflow-hidden border border-slate-700 bg-black aspect-video flex items-center justify-center">
                    <img
                      src={effectiveOutputUrl}
                      alt={activeProject?.name || 'Cycles Render Output'}
                      className="w-full h-full object-contain"
                      onLoad={(e) => {
                        const img = e.currentTarget;
                        setFrontendImgState('loaded');
                        setFrontendImgInfo(`Loaded ${img.naturalWidth}×${img.naturalHeight}px PNG cleanly`);
                      }}
                      onError={() => {
                        setFrontendImgState('error');
                        setFrontendImgInfo(`Failed loading image from ${effectiveOutputUrl}`);
                      }}
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[10px] text-slate-400">
                      Output: {effectiveOutputUrl}
                    </span>
                    <button
                      onClick={() => {
                        onClose();
                        onOpenGallery();
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
                    >
                      <ImageIcon className="w-3.5 h-3.5" /> Open Full Gallery
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Firebase Storage Readiness & Console Setup Gate */}
          <div
            className={`p-4 rounded-lg border space-y-2.5 ${
              missingBucketInfo || (storageHealth && !storageHealth.success) || storageCheckError
                ? 'bg-rose-50 border-rose-300 text-rose-950'
                : storageHealth?.success && storageHealth.write && storageHealth.read && storageHealth.delete
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                  : 'bg-slate-50 border-slate-200 text-slate-800'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-bold flex items-center gap-1.5">
                {isCheckingStorage ? (
                  <Loader2 className="w-4 h-4 animate-spin text-slate-500" />
                ) : missingBucketInfo || (storageHealth && !storageHealth.success) || storageCheckError ? (
                  <AlertTriangle className="w-4 h-4 text-rose-600" />
                ) : storageHealth?.success && storageHealth.write && storageHealth.read && storageHealth.delete ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                ) : (
                  <ShieldAlert className="w-4 h-4 text-amber-600" />
                )}
                <span>
                  Firebase Storage Bucket:{' '}
                  <code className="font-mono">{storageHealth?.bucket || storageHealth?.storageBucket || missingBucketInfo?.bucketName || 'Unverified'}</code>
                </span>
              </div>
              <button
                type="button"
                onClick={handleVerifyStorageRoundtrip}
                disabled={isTestingRoundtrip}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 font-semibold text-[11px]"
              >
                {isTestingRoundtrip ? <Loader2 className="w-3 h-3 animate-spin" /> : <CheckCircle2 className="w-3 h-3 text-sky-600" />}
                {isTestingRoundtrip ? 'Testing Storage...' : 'Verify Storage & Run Roundtrip Test'}
              </button>
            </div>

            {storageHealth && (
              <div className="flex flex-wrap items-center gap-2 font-mono text-[10px]">
                <span className="px-2 py-0.5 rounded bg-white/80 border border-slate-200">
                  POST /api/storage/health → HTTP {storageHealth.httpStatus} ({storageHealth.status})
                </span>
                <span className={`px-2 py-0.5 rounded border ${storageHealth.write ? 'bg-emerald-100 border-emerald-300 text-emerald-800' : 'bg-rose-100 border-rose-300 text-rose-800'}`}>
                  write: {String(storageHealth.write)}
                </span>
                <span className={`px-2 py-0.5 rounded border ${storageHealth.read ? 'bg-emerald-100 border-emerald-300 text-emerald-800' : 'bg-rose-100 border-rose-300 text-rose-800'}`}>
                  read: {String(storageHealth.read)}
                </span>
                <span className={`px-2 py-0.5 rounded border ${storageHealth.delete ? 'bg-emerald-100 border-emerald-300 text-emerald-800' : 'bg-rose-100 border-rose-300 text-rose-800'}`}>
                  delete: {String(storageHealth.delete)}
                </span>
              </div>
            )}

            {storageCheckError && !missingBucketInfo && (
              <div className="text-[11px] font-medium text-rose-900">
                Storage health error: {storageCheckError}
              </div>
            )}

            {missingBucketInfo && (
              <div className="text-[11px] space-y-1.5 text-rose-900">
                <p className="font-semibold">
                  Rendering workflow stopped: bucket <code className="font-mono">{missingBucketInfo.bucketName}</code> returned HTTP 404 (The specified bucket does not exist).
                </p>
                <ol className="list-decimal list-inside space-y-1">
                  <li>
                    Open Firebase Console Storage for project <code className="font-mono">{missingBucketInfo.projectId}</code>:{' '}
                    <code className="font-mono break-all">{missingBucketInfo.consoleUrl}</code>
                  </li>
                  <li>Upgrade the project to the <strong>Blaze (Pay-as-you-go)</strong> billing plan if prompted by Firebase Storage.</li>
                  <li>Click <strong>Get Started</strong> in Firebase Storage to create the default private bucket (keep Security Rules enforcing signed-in access; do not make it public).</li>
                  <li>Deploy <code className="font-mono">storage.rules</code> (<code className="font-mono">firebase deploy --only storage</code>) and verify Cloud Run service account has <code className="font-mono">roles/storage.objectAdmin</code>.</li>
                </ol>
              </div>
            )}

            {roundtripReport && (
              <div className="p-2.5 rounded bg-white/80 border border-slate-200 space-y-1 text-[11px]">
                <div className={`font-bold ${roundtripReport.ok ? 'text-emerald-700' : 'text-rose-700'}`}>
                  {roundtripReport.ok
                    ? `Verified end-to-end Storage tests succeeded on ${roundtripReport.bucket}`
                    : `Storage verification failed: ${roundtripReport.error || 'Bucket unavailable'}`}
                </div>
                {roundtripReport.steps.map((st, idx) => (
                  <div key={idx} className="flex items-start gap-2 font-mono text-[10px]">
                    <span className={st.ok ? 'text-emerald-700 font-bold' : 'text-rose-700 font-bold'}>
                      [{st.ok ? 'PASS' : 'FAIL'}]
                    </span>
                    <span className="text-slate-700">
                      {st.name}: {st.detail}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {dispatchNotice && !effectiveOutputUrl && (
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-[11px]">
              <strong>Dispatcher Notice:</strong> {dispatchNotice}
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
            Executes genuine Blender 4.2 Cycles on CPU (or Cloud Run GPU when configured).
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
              disabled={isSubmitting || Boolean(missingBucketInfo)}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 text-xs font-bold shadow-sm transition-colors"
            >
              {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              {isSubmitting
                ? 'Exporting GLB & Uploading...'
                : missingBucketInfo
                  ? 'Storage Bucket Required Before Rendering'
                  : `Start Cycles Render (${width}×${height})`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
