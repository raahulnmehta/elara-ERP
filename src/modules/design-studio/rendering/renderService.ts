import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { ref, uploadBytes, uploadString } from 'firebase/storage';
import * as THREE from 'three';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  removeUndefinedFields,
  storage,
} from '../../../firebase/config';
import { logAuditEvent } from '../../../services/erpDataService';
import {
  RENDER_QUALITY_PRESETS,
  RENDER_STAGE_DEFINITIONS,
  RenderCameraPreset,
  RenderDiagnosticStage,
  RenderDiagnosticStageId,
  RenderDiagnosticStageStatus,
  RenderJobRecord,
  RenderLightingPreset,
  RenderQualityPreset,
  SceneManifestV2,
} from '../types/render';
import { DesignSceneV1, DesignStudioProject } from '../types/scene';
import { exportSceneToGlb } from './exportScene';
import { buildSceneManifestV2 } from './sceneManifest';

const COLLECTION_RENDER_JOBS = 'renderJobs';

export interface SubmitRenderRequest {
  project: DesignStudioProject | null;
  designScene: DesignSceneV1;
  threeScene: THREE.Scene | null;
  threeCamera: THREE.Camera | null;
  qualityPreset: RenderQualityPreset;
  width?: number;
  height?: number;
  samples?: number;
  cameraPreset: RenderCameraPreset;
  lightingPreset: RenderLightingPreset;
  storeIdFallback?: string;
  onDiagnosticsUpdate?: (stages: RenderDiagnosticStage[]) => void;
}

export interface SubmitRenderResult {
  job: RenderJobRecord;
  manifest: SceneManifestV2;
  glbBytes: number;
  stages: RenderDiagnosticStage[];
  dispatchNotice?: string;
}

export interface LocalRenderTelemetryResponse {
  renderJobId: string;
  status: RenderJobRecord['status'];
  progressPct: number;
  statusMessage: string;
  workerMode: 'cloud_run' | 'local_blender_cpu';
  workerDevice: 'CPU';
  blenderVersion?: string;
  outputStoragePath?: string;
  outputDownloadUrl?: string;
  pngBytes?: number;
  renderDurationSec?: number;
  errorDetails?: string;
  logs: string[];
  stages: RenderDiagnosticStage[];
}

function createInitialStages(): RenderDiagnosticStage[] {
  return RENDER_STAGE_DEFINITIONS.map((def) => ({
    id: def.id,
    label: def.label,
    status: 'pending',
    detail: 'Pending',
  }));
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

export async function fetchLocalRenderTelemetry(
  renderJobId: string
): Promise<LocalRenderTelemetryResponse | null> {
  const user = auth.currentUser;
  if (!user) return null;
  try {
    const idToken = await user.getIdToken();
    const resp = await fetch(`/api/render/status/${encodeURIComponent(renderJobId)}`, {
      headers: { Authorization: `Bearer ${idToken}` },
    });
    if (!resp.ok) return null;
    const data = await resp.json();
    return data?.telemetry || null;
  } catch {
    return null;
  }
}

export async function submitBlenderRenderJob(req: SubmitRenderRequest): Promise<SubmitRenderResult> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Authentication required before submitting a Blender Cycles render job.');
  }

  const stages = createInitialStages();
  const updateStage = (
    id: RenderDiagnosticStageId,
    status: RenderDiagnosticStageStatus,
    detail: string,
    error?: string
  ) => {
    const idx = stages.findIndex((s) => s.id === id);
    if (idx >= 0) {
      stages[idx] = {
        ...stages[idx],
        status,
        detail,
        ...(error ? { error } : {}),
        timestamp: new Date().toISOString(),
      };
    }
    req.onDiagnosticsUpdate?.(stages.map((s) => ({ ...s })));
  };

  const projectId = req.project?.id || `adhoc_${Date.now().toString(36)}`;
  const projectName = req.project?.name || 'Kitchen 3D Study';
  const designVersion = req.project?.currentRevisionNumber || 1;
  const presetCfg = RENDER_QUALITY_PRESETS[req.qualityPreset];

  const width = Math.max(640, Math.min(3840, Math.round(req.width ?? presetCfg.width)));
  const height = Math.max(360, Math.min(2160, Math.round(req.height ?? presetCfg.height)));
  const samples = Math.max(16, Math.min(1024, Math.round(req.samples ?? presetCfg.samples)));

  // Stage 1 & 2: Scene Export + GLB Validation (metres, zero double-conversion)
  updateStage('scene_export', 'running', 'Cloning visible Three.js kitchen geometry & materials...');
  let glbBuffer: ArrayBuffer;
  let validation: SceneManifestV2['glbValidation'];
  try {
    const exported = await exportSceneToGlb(req.threeScene, req.designScene);
    glbBuffer = exported.glbBuffer;
    validation = exported.validation;
    updateStage(
      'scene_export',
      'success',
      `Exported ${(glbBuffer.byteLength / 1024).toFixed(1)} KB binary GLB from ${req.threeScene ? 'live Three.js viewport' : 'canonical scene'}`
    );
    updateStage(
      'glb_validation',
      'success',
      `Verified glTF binary: ${validation.meshCount} meshes, ${validation.materialCount} materials, bounds ${validation.boundsMeters.size.join('m × ')}m`
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    updateStage('scene_export', msg.includes('validation') ? 'success' : 'failed', 'GLB export error', msg);
    updateStage('glb_validation', 'failed', 'Binary GLB validation failed', msg);
    throw err;
  }

  // Generate scene-manifest.json
  const manifest = buildSceneManifestV2(req.designScene, {
    projectId,
    projectCode: req.project?.projectCode,
    projectName,
    customerId: req.project?.customerId,
    customerName: req.project?.customerName,
    designVersion,
    qualityPreset: req.qualityPreset,
    width,
    height,
    samples,
    denoising: presetCfg.denoising,
    cameraPreset: req.cameraPreset,
    lightingPreset: req.lightingPreset,
    threeCamera: req.threeCamera,
    glbValidation: validation,
  });

  // Stage 3: Upload GLB & manifest to Firebase Storage AND stage on ERP server
  updateStage('firebase_upload', 'running', 'Uploading GLB & manifest to Firebase Storage...');
  const versionSegment = `v${designVersion}`;
  const glbStoragePath = `render-inputs/${projectId}/${versionSegment}/kitchen-scene.glb`;
  const manifestStoragePath = `render-inputs/${projectId}/${versionSegment}/scene-manifest.json`;
  const manifestStr = JSON.stringify(manifest, null, 2);

  let firebaseStorageError: string | undefined;
  let firebaseUploadOk = false;

  try {
    // Fast preflight check against Storage REST endpoint so nonexistent buckets report 404 in <1s
    const bucketName = storage.app.options.storageBucket || 'civic-period-58kj5.firebasestorage.app';
    const preflight = await fetch(`https://firebasestorage.googleapis.com/v0/b/${encodeURIComponent(bucketName)}/o?maxResults=1`);
    if (preflight.status === 404) {
      throw new Error(
        `Firebase Storage bucket "${bucketName}" returned HTTP 404 Not Found (The specified bucket does not exist). Enable Firebase Storage in Firebase Console.`
      );
    }

    const glbRef = ref(storage, glbStoragePath);
    await uploadBytes(glbRef, new Uint8Array(glbBuffer), {
      contentType: 'model/gltf-binary',
      customMetadata: {
        projectId,
        designVersion: String(designVersion),
        unit: 'm',
      },
    });

    const manifestRef = ref(storage, manifestStoragePath);
    await uploadString(manifestRef, manifestStr, 'raw', {
      contentType: 'application/json',
    });
    firebaseUploadOk = true;
  } catch (err) {
    firebaseStorageError = err instanceof Error ? err.message : String(err);
  }

  // Always stage binary GLB & manifest on ERP server so local headless Blender CPU worker can execute directly
  let idToken = '';
  let serverStageOk = false;
  let serverStageError: string | undefined;
  try {
    idToken = await currentUser.getIdToken();
    const uploadResp = await fetch('/api/render/upload-inputs', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({
        projectId,
        designVersion,
        glbBase64: arrayBufferToBase64(glbBuffer),
        manifestJson: manifestStr,
      }),
    });
    const uploadData = await uploadResp.json().catch(() => ({}));
    if (uploadResp.ok && uploadData.ok) {
      serverStageOk = true;
    } else {
      serverStageError = uploadData?.error || `HTTP ${uploadResp.status}`;
    }
  } catch (err) {
    serverStageError = err instanceof Error ? err.message : String(err);
  }

  if (firebaseUploadOk) {
    updateStage('firebase_upload', 'success', `Uploaded GLB & manifest to gs://${storage.app.options.storageBucket}/${glbStoragePath}`);
  } else if (serverStageOk) {
    updateStage(
      'firebase_upload',
      'warning',
      `Firebase Storage unavailable; staged GLB (${(glbBuffer.byteLength / 1024).toFixed(1)} KB) & manifest on ERP host`,
      firebaseStorageError
    );
  } else {
    const combinedErr = `Firebase Storage: ${firebaseStorageError || 'failed'} | ERP Host: ${serverStageError || 'failed'}`;
    updateStage('firebase_upload', 'failed', 'Both Firebase Storage and ERP staging failed', combinedErr);
    throw new Error(combinedErr);
  }

  // Stage 4: Create Firestore renderJobs document with genuine server timestamps
  updateStage('render_job_creation', 'running', 'Writing renderJobs document to Cloud Firestore...');
  const renderJobId = `rj_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  const jobDocPayload = {
    id: renderJobId,
    renderJobId,
    customerId: req.project?.customerId || null,
    customerName: req.project?.customerName || null,
    projectId,
    projectCode: req.project?.projectCode || null,
    projectName,
    storeId: req.project?.storeId || req.storeIdFallback || 'store_blr',
    designVersion,
    glbStoragePath,
    manifestStoragePath,
    qualityPreset: req.qualityPreset,
    resolution: { width, height },
    samples,
    cameraPreset: req.cameraPreset,
    lightingPreset: req.lightingPreset,
    status: 'queued' as const,
    progressPct: 10,
    statusMessage: 'GLB & scene manifest ready. Dispatching Blender Cycles worker...',
    attempts: 0,
    dispatchState: 'awaiting_cloud_worker' as const,
    storageWarning: firebaseStorageError || null,
    diagnostics: stages.map((s) => ({ ...s })),
    createdBy: currentUser.email || 'designer@elaraliving.in',
    createdByUid: currentUser.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, COLLECTION_RENDER_JOBS, renderJobId), removeUndefinedFields(jobDocPayload));
    await logAuditEvent(
      'CREATE_RENDER_JOB',
      COLLECTION_RENDER_JOBS,
      renderJobId,
      `Submitted ${req.qualityPreset.toUpperCase()} (${width}×${height}, ${samples} samples) Cycles render for "${projectName}"`,
      jobDocPayload.storeId
    );
    updateStage('render_job_creation', 'success', `Created Firestore document renderJobs/${renderJobId}`);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    updateStage('render_job_creation', 'failed', 'Firestore renderJobs write rejected', msg);
    handleFirestoreError(err, OperationType.CREATE, `${COLLECTION_RENDER_JOBS}/${renderJobId}`);
  }

  // Stage 5: Invoke authenticated backend dispatcher (Cloud Tasks OR local Blender 4.2 CPU worker)
  updateStage('queue_dispatch', 'running', 'Calling /api/render/dispatch...');
  let dispatchNotice: string | undefined;
  try {
    const resp = await fetch('/api/render/dispatch', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({
        renderJobId,
        projectId,
        designVersion,
        qualityPreset: req.qualityPreset,
        width,
        height,
        samples,
        glbStoragePath,
        manifestStoragePath,
        firebaseStorageError,
        initialStages: stages.map((s) => ({ ...s })),
      }),
    });
    const data = await resp.json().catch(() => ({}));

    if (resp.ok && data.dispatched) {
      const modeLabel =
        data.workerMode === 'local_blender_cpu'
          ? `${data.blenderVersion || 'Blender 4.2'} CPU worker`
          : 'Cloud Tasks -> Cloud Run Jobs';
      updateStage('queue_dispatch', 'success', `Dispatched to ${modeLabel}`);
      updateStage('blender_execution', 'running', data.message || `Starting ${modeLabel}...`);

      await updateDoc(doc(db, COLLECTION_RENDER_JOBS, renderJobId), {
        dispatchState: 'dispatched',
        workerMode: data.workerMode || 'cloud_run',
        statusMessage: data.message || `Dispatched to ${modeLabel}.`,
        diagnostics: stages.map((s) => ({ ...s })),
        updatedAt: serverTimestamp(),
      });
    } else {
      dispatchNotice =
        data.message ||
        'Render job queued in Firestore, but neither local Blender binary nor CLOUD_FUNCTION_DISPATCH_URL is configured.';
      updateStage('queue_dispatch', 'failed', 'Render dispatcher did not start worker', dispatchNotice);
      await updateDoc(doc(db, COLLECTION_RENDER_JOBS, renderJobId), {
        dispatchState: 'awaiting_cloud_worker',
        statusMessage: dispatchNotice,
        diagnostics: stages.map((s) => ({ ...s })),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    dispatchNotice = err instanceof Error ? err.message : 'Backend /api/render/dispatch request failed';
    updateStage('queue_dispatch', 'failed', 'Backend dispatch request failed', dispatchNotice);
  }

  return {
    job: {
      ...(jobDocPayload as unknown as RenderJobRecord),
      diagnostics: stages.map((s) => ({ ...s })),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    manifest,
    glbBytes: glbBuffer.byteLength,
    stages,
    dispatchNotice,
  };
}

export function subscribeToRenderJobs(
  projectId: string | null,
  callback: (jobs: RenderJobRecord[]) => void,
  onError?: (err: Error) => void
) {
  try {
    const baseCol = collection(db, COLLECTION_RENDER_JOBS);
    const q = projectId
      ? query(baseCol, where('projectId', '==', projectId), orderBy('createdAt', 'desc'))
      : query(baseCol, orderBy('createdAt', 'desc'));

    return onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs.map((d) => ({ ...d.data(), id: d.id } as RenderJobRecord));
        callback(list);
      },
      (error) => {
        if (onError) onError(error);
        else handleFirestoreError(error, OperationType.LIST, COLLECTION_RENDER_JOBS);
      }
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, COLLECTION_RENDER_JOBS);
  }
}
