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
import { deleteObject, getDownloadURL, getMetadata, ref, uploadBytes, uploadString } from 'firebase/storage';
import * as THREE from 'three';
import {
  auth,
  configuredStorageBucket,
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

export interface StorageHealthStatus {
  success: boolean;
  service: string;
  httpStatus: number;
  projectId: string;
  bucket: string;
  storageBucket: string;
  storageBucketSource?: 'env' | 'firebase-applet-config.json' | 'unconfigured';
  bucketExists: boolean;
  write: boolean;
  read: boolean;
  delete: boolean;
  status: string;
  message?: string;
  error?: string;
  consoleUrl: string;
  requiredIamRoles?: string[];
}

export interface StorageRoundtripReport {
  ok: boolean;
  bucket: string;
  steps: {
    name: string;
    ok: boolean;
    detail: string;
    downloadUrl?: string;
  }[];
  error?: string;
}

export class FirebaseStorageNotProvisionedError extends Error {
  bucketName: string;
  projectId: string;
  consoleUrl: string;
  stages: RenderDiagnosticStage[];

  constructor(
    message: string,
    opts: {
      bucketName: string;
      projectId: string;
      consoleUrl: string;
      stages: RenderDiagnosticStage[];
    }
  ) {
    super(message);
    this.name = 'FirebaseStorageNotProvisionedError';
    this.bucketName = opts.bucketName;
    this.projectId = opts.projectId;
    this.consoleUrl = opts.consoleUrl;
    this.stages = opts.stages;
  }
}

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
    if (!data?.available) return null;
    return data?.telemetry || null;
  } catch {
    return null;
  }
}

export async function checkFirebaseStorageReadiness(): Promise<StorageHealthStatus> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Authentication required before checking Firebase Storage status.');
  }
  const idToken = await user.getIdToken();
  const resp = await fetch('/api/storage/health', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
  });
  const data = await resp.json().catch(() => null);
  if (!data || typeof data !== 'object' || data.service !== 'firebase-storage') {
    throw new Error(
      data?.error || `Storage health endpoint POST /api/storage/health returned HTTP ${resp.status}`
    );
  }
  const bucket = String(data.bucket || data.storageBucket || configuredStorageBucket || '').trim();
  const fbProjectId = String(data.projectId || storage.app.options.projectId || 'civic-period-58kj5').trim();
  return {
    success: Boolean(data.success) && resp.ok && data.write === true && data.read === true && data.delete === true,
    service: 'firebase-storage',
    httpStatus: resp.status,
    projectId: fbProjectId,
    bucket,
    storageBucket: bucket,
    storageBucketSource: data.storageBucketSource,
    bucketExists: data.bucketExists !== undefined ? Boolean(data.bucketExists) : resp.status !== 404,
    write: Boolean(data.write),
    read: Boolean(data.read),
    delete: Boolean(data.delete),
    status: String(data.status || (resp.ok ? 'healthy' : 'error')),
    message: data.message || data.error || `HTTP ${resp.status}`,
    error: data.error,
    consoleUrl:
      data.consoleUrl || `https://console.firebase.google.com/project/${encodeURIComponent(fbProjectId)}/storage`,
    requiredIamRoles: Array.isArray(data.requiredIamRoles)
      ? data.requiredIamRoles
      : ['roles/storage.objectAdmin', 'roles/datastore.user'],
  };
}

/**
 * Executes real end-to-end Storage checks:
 * 1) Authenticated Admin SDK POST /api/storage/health (bucket exists + write + read + verify + delete)
 * 2) Authenticated Web SDK file upload + metadata verification
 * 3) Sample binary GLB upload + backend worker download verification
 * 4) Valid 1x1 PNG upload + authenticated retrieval for UI display
 */
export async function verifyFirebaseStorageRoundtrip(): Promise<StorageRoundtripReport> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Sign in with Firebase Auth before running Storage verification.');
  }
  const bucket = (storage.app.options.storageBucket || configuredStorageBucket || '').trim();
  const steps: StorageRoundtripReport['steps'] = [];

  if (!bucket) {
    return {
      ok: false,
      bucket: '',
      steps: [{ name: 'Bucket Configuration', ok: false, detail: 'storageBucket is empty in firebaseConfig / env.' }],
      error: 'No Firebase Storage bucket configured.',
    };
  }

  try {
    const health = await checkFirebaseStorageReadiness();
    steps.push({
      name: `1. Admin SDK Storage Health (HTTP ${health.httpStatus})`,
      ok: health.success,
      detail: health.success
        ? `Healthy on "${health.bucket}" (write=${health.write}, read=${health.read}, delete=${health.delete})`
        : `[${health.status}] ${health.error || health.message || `HTTP ${health.httpStatus}`}`,
    });
    if (!health.success) {
      return {
        ok: false,
        bucket: health.bucket || bucket,
        steps,
        error: health.error || health.message || `HTTP ${health.httpStatus}`,
      };
    }

    const idToken = await user.getIdToken();
    const stamp = Date.now().toString(36);

    // Test 1: Small text file upload & metadata verification (private, user-scoped rule)
    const probePath = `storage-diagnostics/${user.uid}/probe-${stamp}.txt`;
    const probeRef = ref(storage, probePath);
    await uploadString(probeRef, `elara-storage-probe:${stamp}`, 'raw', { contentType: 'text/plain' });
    const meta = await getMetadata(probeRef);
    const probeUrl = await getDownloadURL(probeRef);
    steps.push({
      name: '2. Test File Upload & Metadata',
      ok: meta.fullPath === probePath && Number(meta.size) > 0,
      detail: `Uploaded ${probePath} (${meta.size} bytes) to ${bucket}`,
      downloadUrl: probeUrl,
    });

    // Test 2: Sample binary GLB upload & worker download verification
    // Minimal 20-byte glTF 2.0 binary header + empty JSON chunk header
    const minimalGlbJson = new TextEncoder().encode('{"asset":{"version":"2.0"}}   ');
    const totalLen = 12 + 8 + minimalGlbJson.byteLength;
    const glbBytes = new Uint8Array(totalLen);
    const dv = new DataView(glbBytes.buffer);
    glbBytes.set([0x67, 0x6c, 0x54, 0x46], 0); // "glTF"
    dv.setUint32(4, 2, true); // version 2
    dv.setUint32(8, totalLen, true);
    dv.setUint32(12, minimalGlbJson.byteLength, true);
    glbBytes.set([0x4a, 0x53, 0x4f, 0x4e], 16); // "JSON"
    glbBytes.set(minimalGlbJson, 20);

    const glbPath = `render-inputs/_storage-verify/v1/probe-${stamp}.glb`;
    const glbRef = ref(storage, glbPath);
    await uploadBytes(glbRef, glbBytes, { contentType: 'model/gltf-binary' });
    const glbUrl = await getDownloadURL(glbRef);

    const workerGlbResp = await fetch('/api/render/verify-worker-download', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ downloadUrl: glbUrl, expectedKind: 'glb' }),
    });
    const workerGlbData = await workerGlbResp.json().catch(() => ({}));
    if (!workerGlbResp.ok || !workerGlbData?.ok) {
      throw new Error(workerGlbData?.error || `Worker GLB download verification returned HTTP ${workerGlbResp.status}`);
    }
    steps.push({
      name: '3. Sample GLB Upload & Worker Download',
      ok: true,
      detail: `Uploaded ${glbPath} (${glbBytes.byteLength}B); worker downloaded & verified glTF header`,
      downloadUrl: glbUrl,
    });

    // Test 3: Test PNG upload & authenticated ERP retrieval
    const tinyPngBase64 =
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=';
    const pngBinary = Uint8Array.from(atob(tinyPngBase64), (c) => c.charCodeAt(0));
    const pngPath = `design-studio/_storage-verify/probe-${stamp}.png`;
    const pngRef = ref(storage, pngPath);
    await uploadBytes(pngRef, pngBinary, { contentType: 'image/png' });
    const pngUrl = await getDownloadURL(pngRef);

    const pngCheck = await fetch(pngUrl);
    if (!pngCheck.ok) {
      throw new Error(`ERP PNG retrieval failed with HTTP ${pngCheck.status}`);
    }
    steps.push({
      name: '4. Test PNG Upload & ERP Display URL',
      ok: true,
      detail: `Uploaded ${pngPath} (${pngBinary.byteLength}B) and verified PNG download URL`,
      downloadUrl: pngUrl,
    });

    // Best-effort cleanup of diagnostic test files
    await Promise.allSettled([deleteObject(probeRef), deleteObject(glbRef), deleteObject(pngRef)]);

    return { ok: true, bucket, steps };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    steps.push({ name: 'Roundtrip Error', ok: false, detail: msg });
    return { ok: false, bucket, steps, error: msg };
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

  // Stage 3: Verify configured Firebase Storage bucket exists before continuing workflow
  updateStage('firebase_upload', 'running', 'Verifying configured Firebase Storage bucket & uploading GLB...');
  const versionSegment = `v${designVersion}`;
  const glbStoragePath = `render-inputs/${projectId}/${versionSegment}/kitchen-scene.glb`;
  const manifestStoragePath = `render-inputs/${projectId}/${versionSegment}/scene-manifest.json`;
  const manifestStr = JSON.stringify(manifest, null, 2);

  const bucketName = (storage.app.options.storageBucket || configuredStorageBucket || '').trim();
  const fbProjectId = (storage.app.options.projectId || 'civic-period-58kj5').trim();
  const consoleUrl = `https://console.firebase.google.com/project/${encodeURIComponent(fbProjectId)}/storage`;

  if (!bucketName) {
    const errMsg = `No Firebase Storage bucket configured in environment or firebase-applet-config.json for project "${fbProjectId}".`;
    updateStage('firebase_upload', 'failed', 'Firebase Storage bucket is not configured', errMsg);
    throw new FirebaseStorageNotProvisionedError(errMsg, {
      bucketName: '(unconfigured)',
      projectId: fbProjectId,
      consoleUrl,
      stages: stages.map((s) => ({ ...s })),
    });
  }

  const idToken = await currentUser.getIdToken();

  // Verify bucket actually exists & is writable using Admin SDK health endpoint (never assume bucket exists)
  try {
    const storageHealth = await checkFirebaseStorageReadiness();
    if (!storageHealth.bucketExists || storageHealth.httpStatus === 404) {
      const msg =
        storageHealth.error ||
        `Firebase Storage bucket "${storageHealth.bucket || bucketName}" not found (HTTP 404). Workflow stopped.`;
      updateStage(
        'firebase_upload',
        'failed',
        `Firebase Storage bucket "${storageHealth.bucket || bucketName}" not found (HTTP 404). Workflow stopped.`,
        msg
      );
      throw new FirebaseStorageNotProvisionedError(msg, {
        bucketName: storageHealth.bucket || bucketName,
        projectId: storageHealth.projectId || fbProjectId,
        consoleUrl: storageHealth.consoleUrl || consoleUrl,
        stages: stages.map((s) => ({ ...s })),
      });
    }
    if (!storageHealth.success) {
      const errMsg =
        storageHealth.error ||
        `Storage health check failed (HTTP ${storageHealth.httpStatus}, status=${storageHealth.status}).`;
      updateStage(
        'firebase_upload',
        'failed',
        `Storage health check failed (HTTP ${storageHealth.httpStatus}). Workflow stopped.`,
        errMsg
      );
      throw new Error(errMsg);
    }
  } catch (err) {
    if (err instanceof FirebaseStorageNotProvisionedError) {
      throw err;
    }
    const msg = err instanceof Error ? err.message : String(err);
    updateStage('firebase_upload', 'failed', 'Firebase Storage readiness check failed', msg);
    throw err;
  }

  // Perform real Firebase Storage upload via Firebase Web SDK
  try {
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

    updateStage(
      'firebase_upload',
      'success',
      `Uploaded GLB & manifest to gs://${bucketName}/${glbStoragePath}`
    );
  } catch (err: any) {
    const errCode = err?.code || '';
    const errMsg = err instanceof Error ? err.message : String(err);
    const isBucketMissing =
      errCode === 'storage/bucket-not-found' ||
      /404|bucket.*not.*exist|not found/i.test(errMsg);
    updateStage(
      'firebase_upload',
      'failed',
      isBucketMissing
        ? `Firebase Storage bucket "${bucketName}" does not exist (HTTP 404). Workflow stopped.`
        : `Firebase Storage upload failed (${errCode || 'upload_error'})`,
      errMsg
    );
    if (isBucketMissing) {
      throw new FirebaseStorageNotProvisionedError(
        `Firebase Storage bucket "${bucketName}" returned 404. Create the bucket in Firebase Console (${consoleUrl}) on the Blaze plan before rendering.`,
        {
          bucketName,
          projectId: fbProjectId,
          consoleUrl,
          stages: stages.map((s) => ({ ...s })),
        }
      );
    }
    throw err;
  }

  // Also stage binary GLB & manifest on ERP server so local headless Blender CPU worker can execute directly when CLOUD_FUNCTION_DISPATCH_URL is unset
  try {
    await fetch('/api/render/upload-inputs', {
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
  } catch {
    // Non-fatal if Cloud Run dispatcher handles inputs directly from Firebase Storage
  }

  // Stage 4: Create Firestore renderJobs document with genuine server timestamps & resolved bucket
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
    storageBucket: bucketName,
    glbStoragePath,
    manifestStoragePath,
    qualityPreset: req.qualityPreset,
    resolution: { width, height },
    samples,
    cameraPreset: req.cameraPreset,
    lightingPreset: req.lightingPreset,
    status: 'queued' as const,
    progressPct: 10,
    statusMessage: 'GLB & scene manifest uploaded to Firebase Storage. Dispatching Blender Cycles worker...',
    attempts: 0,
    dispatchState: 'awaiting_cloud_worker' as const,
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
