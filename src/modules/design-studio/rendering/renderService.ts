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
  RenderCameraPreset,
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
}

export interface SubmitRenderResult {
  job: RenderJobRecord;
  manifest: SceneManifestV2;
  glbBytes: number;
  dispatchNotice?: string;
}

export async function submitBlenderRenderJob(req: SubmitRenderRequest): Promise<SubmitRenderResult> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Authentication required before submitting a Blender Cycles render job.');
  }

  const projectId = req.project?.id || `adhoc_${Date.now().toString(36)}`;
  const projectName = req.project?.name || 'Kitchen 3D Study';
  const designVersion = req.project?.currentRevisionNumber || 1;
  const presetCfg = RENDER_QUALITY_PRESETS[req.qualityPreset];

  const width = Math.max(640, Math.min(3840, Math.round(req.width ?? presetCfg.width)));
  const height = Math.max(360, Math.min(2160, Math.round(req.height ?? presetCfg.height)));
  const samples = Math.max(16, Math.min(1024, Math.round(req.samples ?? presetCfg.samples)));

  // Step 1: Export & validate binary GLB (metres, zero double-conversion)
  const { glbBuffer, validation } = await exportSceneToGlb(req.threeScene, req.designScene);

  // Step 2: Generate scene-manifest.json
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

  // Step 3: Upload GLB & manifest to Firebase Storage
  const versionSegment = `v${designVersion}`;
  const glbStoragePath = `render-inputs/${projectId}/${versionSegment}/kitchen-scene.glb`;
  const manifestStoragePath = `render-inputs/${projectId}/${versionSegment}/scene-manifest.json`;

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
    await uploadString(manifestRef, JSON.stringify(manifest, null, 2), 'raw', {
      contentType: 'application/json',
    });
  } catch (err) {
    throw new Error(
      `Firebase Storage upload failed for ${glbStoragePath}. Ensure Firebase Storage rules allow authenticated writes under render-inputs/. Details: ${
        err instanceof Error ? err.message : String(err)
      }`
    );
  }

  // Step 4: Create Firestore renderJobs document with server timestamps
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
    progressPct: 0,
    statusMessage: 'GLB & scene manifest uploaded. Dispatching Blender Cycles worker...',
    attempts: 0,
    dispatchState: 'awaiting_cloud_worker' as const,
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
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `${COLLECTION_RENDER_JOBS}/${renderJobId}`);
  }

  // Step 5: Invoke authenticated backend dispatcher (never exposes service credentials in React)
  let dispatchNotice: string | undefined;
  try {
    const idToken = await currentUser.getIdToken();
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
      }),
    });
    const data = await resp.json().catch(() => ({}));

    if (resp.ok && data.dispatched) {
      await updateDoc(doc(db, COLLECTION_RENDER_JOBS, renderJobId), {
        dispatchState: 'dispatched',
        statusMessage: data.message || 'Cloud Run Blender Cycles job execution queued.',
        updatedAt: serverTimestamp(),
      });
    } else {
      dispatchNotice =
        data.message ||
        'Render inputs uploaded & job queued. Configure Cloud Functions / Cloud Run Jobs dispatcher to execute Blender Cycles.';
      await updateDoc(doc(db, COLLECTION_RENDER_JOBS, renderJobId), {
        dispatchState: 'awaiting_cloud_worker',
        statusMessage: dispatchNotice,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    dispatchNotice =
      'Render job queued in Firestore; cloud worker dispatcher unreachable from current environment.';
  }

  return {
    job: {
      ...(jobDocPayload as unknown as RenderJobRecord),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    manifest,
    glbBytes: glbBuffer.byteLength,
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
