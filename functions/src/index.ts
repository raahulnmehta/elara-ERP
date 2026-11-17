import { onRequest } from 'firebase-functions/v2/https';
import * as logger from 'firebase-functions/logger';
import { readFileSync } from 'fs';
import * as path from 'path';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import { CloudTasksClient } from '@google-cloud/tasks';
import { GoogleAuth } from 'google-auth-library';

function readProjectAppletConfig(): { projectId?: string; firestoreDatabaseId?: string; storageBucket?: string } {
  const candidates = [
    path.resolve(process.cwd(), 'firebase-applet-config.json'),
    path.resolve(process.cwd(), '..', 'firebase-applet-config.json'),
  ];
  for (const cfgPath of candidates) {
    try {
      return JSON.parse(readFileSync(cfgPath, 'utf-8'));
    } catch {
      // Try next path
    }
  }
  return {};
}

const appletConfig = readProjectAppletConfig();
const PROJECT_ID = process.env.FIREBASE_PROJECT_ID || process.env.GCLOUD_PROJECT || appletConfig.projectId || 'civic-period-58kj5';
const FIRESTORE_DB_ID =
  process.env.FIRESTORE_DATABASE_ID ||
  appletConfig.firestoreDatabaseId ||
  'ai-studio-elaralivingerp-433b0c09-94ae-46bf-bf85-a3c86ecc69d9';
const STORAGE_BUCKET = (
  process.env.FIREBASE_STORAGE_BUCKET ||
  process.env.STORAGE_BUCKET ||
  appletConfig.storageBucket ||
  ''
)
  .trim()
  .replace(/^gs:\/\//, '');
const REGION = process.env.GCP_REGION || 'asia-south1';
const TASKS_QUEUE = process.env.CLOUD_TASKS_QUEUE || 'elara-cycles-render-queue';
const CLOUD_RUN_JOB_CPU = process.env.CLOUD_RUN_RENDER_JOB_CPU || 'elara-cycles-render-cpu';
const CLOUD_RUN_JOB_GPU = process.env.CLOUD_RUN_RENDER_JOB_GPU || 'elara-cycles-render-gpu';
const TASKS_OIDC_SA =
  process.env.CLOUD_TASKS_OIDC_SERVICE_ACCOUNT ||
  `elara-cycles-dispatcher@${PROJECT_ID}.iam.gserviceaccount.com`;

if (getApps().length === 0) {
  initializeApp({
    projectId: PROJECT_ID,
    ...(STORAGE_BUCKET ? { storageBucket: STORAGE_BUCKET } : {}),
  });
}

const db = getFirestore(FIRESTORE_DB_ID);
const tasksClient = new CloudTasksClient();
const googleAuth = new GoogleAuth({
  scopes: ['https://www.googleapis.com/auth/cloud-platform'],
});

interface DispatchPayload {
  renderJobId: string;
  qualityPreset?: 'draft' | 'professional' | 'ultra';
}

async function verifyFirebaseBearer(authHeader?: string) {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new Error('Missing Firebase Authorization Bearer token');
  }
  const token = authHeader.slice(7).trim();
  return getAuth().verifyIdToken(token);
}

/**
 * Step 1: Authenticated HTTPS endpoint called by ERP backend proxy (/api/render/dispatch).
 * Enforces idempotency via Firestore transaction and enqueues a Cloud Task with retries.
 */
export const dispatchRenderJob = onRequest({ region: REGION, cors: false }, async (req, res) => {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  try {
    const decoded = await verifyFirebaseBearer(req.headers.authorization);
    const { renderJobId } = (req.body || {}) as DispatchPayload;
    if (!renderJobId || typeof renderJobId !== 'string') {
      res.status(400).json({ error: 'renderJobId is required' });
      return;
    }

    const jobRef = db.collection('renderJobs').doc(renderJobId);
    const preSnap = await jobRef.get();
    if (!preSnap.exists) {
      res.status(404).json({ dispatched: false, error: `Render job '${renderJobId}' not found.` });
      return;
    }
    const targetBucket = String(preSnap.data()?.storageBucket || STORAGE_BUCKET || '').trim();
    if (!targetBucket) {
      res.status(500).json({
        dispatched: false,
        error: 'FIREBASE_STORAGE_BUCKET is not configured on backend or renderJobs document.',
      });
      return;
    }

    const [bucketExists] = await getStorage().bucket(targetBucket).exists();
    if (!bucketExists) {
      res.status(404).json({
        dispatched: false,
        error: `Firebase Storage bucket "${targetBucket}" does not exist (HTTP 404). Create the bucket in Firebase Console before dispatching renders.`,
      });
      return;
    }

    const txResult = await db.runTransaction(async (tx) => {
      const snap = await tx.get(jobRef);
      if (!snap.exists) {
        return { ok: false, code: 404, reason: `Render job '${renderJobId}' not found.` };
      }
      const data = snap.data() || {};
      const activeStatuses = ['preparing_scene', 'rendering', 'uploading', 'completed'];
      if (activeStatuses.includes(data.status)) {
        return {
          ok: false,
          code: 409,
          reason: `Job already in status '${data.status}'; duplicate execution blocked.`,
        };
      }

      tx.update(jobRef, {
        status: 'queued',
        dispatchState: 'dispatched',
        storageBucket: targetBucket,
        statusMessage: `Queued in Cloud Tasks by ${decoded.email || decoded.uid}.`,
        updatedAt: FieldValue.serverTimestamp(),
      });

      return { ok: true, qualityPreset: data.qualityPreset || 'draft' };
    });

    if (!txResult.ok) {
      res.status(txResult.code || 409).json({ dispatched: false, message: txResult.reason });
      return;
    }

    const executeTaskUrl =
      process.env.EXECUTE_RENDER_TASK_URL ||
      `https://${REGION}-${PROJECT_ID}.cloudfunctions.net/executeRenderTask`;

    const queuePath = tasksClient.queuePath(PROJECT_ID, REGION, TASKS_QUEUE);
    const taskPayload = Buffer.from(
      JSON.stringify({
        renderJobId,
        qualityPreset: txResult.qualityPreset,
      })
    ).toString('base64');

    const [createdTask] = await tasksClient.createTask({
      parent: queuePath,
      task: {
        httpRequest: {
          httpMethod: 'POST',
          url: executeTaskUrl,
          headers: { 'Content-Type': 'application/json' },
          body: taskPayload,
          oidcToken: {
            serviceAccountEmail: TASKS_OIDC_SA,
            audience: executeTaskUrl,
          },
        },
      },
    });

    logger.info('Enqueued Cloud Task for Blender Cycles job', {
      renderJobId,
      taskName: createdTask.name,
    });

    res.status(200).json({
      dispatched: true,
      renderJobId,
      taskName: createdTask.name,
      message: 'Cloud Task created; triggering Cloud Run Blender Cycles worker.',
    });
  } catch (err: any) {
    logger.error('dispatchRenderJob error', err);
    res.status(500).json({
      dispatched: false,
      error: err?.message || 'Failed to enqueue Cloud Task',
    });
  }
});

/**
 * Step 2: Cloud Tasks HTTP target that triggers the Google Cloud Run Job for Blender Cycles.
 */
export const executeRenderTask = onRequest({ region: REGION, cors: false }, async (req, res) => {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const { renderJobId, qualityPreset } = (req.body || {}) as DispatchPayload;
  if (!renderJobId) {
    res.status(400).json({ error: 'renderJobId is required' });
    return;
  }

  const jobRef = db.collection('renderJobs').doc(renderJobId);
  const useGpuJob = qualityPreset === 'professional' || qualityPreset === 'ultra';
  const targetJobName = useGpuJob ? CLOUD_RUN_JOB_GPU : CLOUD_RUN_JOB_CPU;

  try {
    const snap = await jobRef.get();
    if (!snap.exists) {
      res.status(404).json({ error: `Render job ${renderJobId} does not exist.` });
      return;
    }

    const currentStatus = snap.data()?.status;
    if (currentStatus === 'completed' || currentStatus === 'rendering') {
      res.status(200).json({ skipped: true, reason: `Already ${currentStatus}` });
      return;
    }

    const client = await googleAuth.getClient();
    const runEndpoint = `https://run.googleapis.com/v2/projects/${PROJECT_ID}/locations/${REGION}/jobs/${targetJobName}:run`;

    const response = await client.request({
      url: runEndpoint,
      method: 'POST',
      data: {
        overrides: {
          containerOverrides: [
            {
              args: [`--job-id=${renderJobId}`],
            },
          ],
        },
      },
    });

    await jobRef.update({
      statusMessage: `Cloud Run Job (${targetJobName}) execution started.`,
      updatedAt: FieldValue.serverTimestamp(),
    });

    res.status(200).json({
      started: true,
      cloudRunJob: targetJobName,
      operation: response.data,
    });
  } catch (err: any) {
    logger.error('executeRenderTask Cloud Run launch error', err);
    await jobRef.update({
      status: 'failed',
      dispatchState: 'failed',
      statusMessage: `Cloud Run Job launch error: ${err?.message || 'unknown error'}`.slice(0, 300),
      errorDetails: String(err?.message || err).slice(0, 2000),
      updatedAt: FieldValue.serverTimestamp(),
    });
    res.status(500).json({ error: err?.message || 'Failed to run Cloud Run Job' });
  }
});

/**
 * Step 3: Safe retry endpoint for failed Cycles render jobs.
 */
export const retryFailedRenderJob = onRequest({ region: REGION, cors: false }, async (req, res) => {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  try {
    await verifyFirebaseBearer(req.headers.authorization);
    const { renderJobId } = (req.body || {}) as DispatchPayload;
    if (!renderJobId) {
      res.status(400).json({ error: 'renderJobId required' });
      return;
    }

    const jobRef = db.collection('renderJobs').doc(renderJobId);
    const snap = await jobRef.get();
    if (!snap.exists) {
      res.status(404).json({ error: 'Render job not found' });
      return;
    }

    const data = snap.data() || {};
    if (data.status !== 'failed') {
      res.status(409).json({ error: 'Only failed jobs can be retried.' });
      return;
    }

    await jobRef.update({
      status: 'queued',
      progressPct: 0,
      errorDetails: FieldValue.delete(),
      statusMessage: 'Re-queued manually for retry.',
      updatedAt: FieldValue.serverTimestamp(),
    });

    res.status(200).json({ requeued: true, renderJobId });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Retry failed' });
  }
});

/**
 * Step 4: Authenticated Firebase Storage Health Check Cloud Function.
 * Executes inside project civic-period-58kj5 with Admin SDK, performs controlled
 * write -> read -> content verification -> delete on a temporary object.
 */
export const storageHealth = onRequest({ region: REGION, cors: true }, async (req, res) => {
  if (req.method !== 'POST' && req.method !== 'GET') {
    res.status(405).json({ success: false, error: 'Method not allowed; use POST or GET.' });
    return;
  }

  let decoded: { uid: string; email?: string };
  try {
    decoded = await verifyFirebaseBearer(req.headers.authorization);
  } catch (authErr: any) {
    res.status(401).json({
      success: false,
      service: 'firebase-storage',
      bucket: STORAGE_BUCKET,
      write: false,
      read: false,
      delete: false,
      status: 'unauthorized',
      error: authErr?.message || 'Authentication required',
    });
    return;
  }

  if (!STORAGE_BUCKET) {
    res.status(404).json({
      success: false,
      service: 'firebase-storage',
      bucket: '',
      write: false,
      read: false,
      delete: false,
      status: 'bucket_not_configured',
      error: 'FIREBASE_STORAGE_BUCKET is not configured.',
    });
    return;
  }

  let writeOk = false;
  let readOk = false;
  let deleteOk = false;
  const nonce = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  const safeUid = decoded.uid.replace(/[^a-zA-Z0-9._-]/g, '_');
  const tempPath = `storage-health-check/${safeUid}/probe-${nonce}.txt`;
  const expectedBody = `elara-storage-health:${PROJECT_ID}:${nonce}`;

  try {
    const bucket = getStorage().bucket(STORAGE_BUCKET);
    const [exists] = await bucket.exists();
    if (!exists) {
      res.status(404).json({
        success: false,
        service: 'firebase-storage',
        bucket: STORAGE_BUCKET,
        write: false,
        read: false,
        delete: false,
        status: 'bucket_not_found',
        error: `Firebase Storage bucket "${STORAGE_BUCKET}" does not exist.`,
      });
      return;
    }

    const file = bucket.file(tempPath);
    try {
      await file.save(expectedBody, {
        resumable: false,
        contentType: 'text/plain; charset=utf-8',
        metadata: { cacheControl: 'no-store' },
      });
      writeOk = true;

      const [downloaded] = await file.download();
      if (downloaded.toString('utf-8') !== expectedBody) {
        throw new Error('Content verification mismatch on test read.');
      }
      readOk = true;
    } finally {
      if (writeOk) {
        await file.delete({ ignoreNotFound: true });
        deleteOk = true;
      }
    }

    res.status(200).json({
      success: true,
      service: 'firebase-storage',
      bucket: STORAGE_BUCKET,
      write: writeOk,
      read: readOk,
      delete: deleteOk,
      status: 'healthy',
    });
  } catch (err: any) {
    logger.error('storageHealth error', err);
    const code = Number(err?.code || err?.status || 0);
    const msg = String(err?.message || err || 'Internal storage error');
    const httpStatus =
      code === 404 || /does not exist|no such bucket|not found/i.test(msg)
        ? 404
        : code === 403 || /permission|forbidden|caller does not have|billing/i.test(msg)
          ? 403
          : 500;
    res.status(httpStatus).json({
      success: false,
      service: 'firebase-storage',
      bucket: STORAGE_BUCKET,
      write: writeOk,
      read: readOk,
      delete: deleteOk,
      status: httpStatus === 404 ? 'bucket_not_found' : httpStatus === 403 ? 'permission_denied' : 'error',
      error: msg.slice(0, 400),
    });
  }
});
