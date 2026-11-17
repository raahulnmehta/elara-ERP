import {
  collection,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadString } from 'firebase/storage';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  removeUndefinedFields,
  storage,
} from '../../../firebase/config';
import { logAuditEvent } from '../../../services/erpDataService';
import { deriveStudioBoq } from '../boq/sceneToBoq';
import { DesignSceneV1, DesignStudioProject, DesignStudioRevision } from '../types/scene';
import { cloneScene } from '../utils/canonicalScene';

const COLLECTION_PROJECTS = 'designStudioProjects';
const ACTIVE_PROJECT_STORAGE_KEY = 'elara_design_studio_active_project_id';

export function getSavedActiveProjectId(): string | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage.getItem(ACTIVE_PROJECT_STORAGE_KEY) : null;
  } catch {
    return null;
  }
}

export function setSavedActiveProjectId(projectId: string | null): void {
  try {
    if (typeof window === 'undefined') return;
    if (projectId) {
      window.localStorage.setItem(ACTIVE_PROJECT_STORAGE_KEY, projectId);
    } else {
      window.localStorage.removeItem(ACTIVE_PROJECT_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota errors
  }
}

async function tryUploadSceneSnapshotToStorage(
  projectId: string,
  fileName: string,
  scene: DesignSceneV1
): Promise<string | undefined> {
  try {
    const bucketName = (storage.app.options.storageBucket || '').trim();
    if (!bucketName) {
      return undefined;
    }
    const token = await auth.currentUser?.getIdToken().catch(() => undefined);
    const preflight = await fetch(
      `https://firebasestorage.googleapis.com/v0/b/${encodeURIComponent(bucketName)}/o?maxResults=1`,
      token ? { headers: { Authorization: `Firebase ${token}` } } : undefined
    );
    if (preflight.status === 404) {
      return undefined;
    }
    const jsonString = JSON.stringify(scene, null, 2);
    const storageRef = ref(storage, `design-studio/${projectId}/${fileName}`);
    await uploadString(storageRef, jsonString, 'raw', {
      contentType: 'application/json',
    });
    return await getDownloadURL(storageRef);
  } catch (err) {
    // Non-blocking fallback: Firestore retains canonical JSON even if bucket CORS/rules block Storage in preview
    console.warn('Cloud Storage scene snapshot upload skipped/fallback:', err);
    return undefined;
  }
}

export async function listStudioProjects(storeFilter?: string): Promise<DesignStudioProject[]> {
  try {
    const q = query(collection(db, COLLECTION_PROJECTS), orderBy('updatedAt', 'desc'));
    const snap = await getDocs(q);
    const rows = snap.docs.map((d) => ({ ...d.data(), id: d.id } as DesignStudioProject));
    if (storeFilter && storeFilter !== 'all') {
      return rows.filter((r) => r.storeId === storeFilter);
    }
    return rows;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, COLLECTION_PROJECTS);
  }
}

export async function loadStudioProject(projectId: string): Promise<DesignStudioProject | null> {
  try {
    const docRef = doc(db, COLLECTION_PROJECTS, projectId);
    const snap = await getDoc(docRef);
    if (!snap.exists()) return null;
    const project = { ...snap.data(), id: snap.id } as DesignStudioProject;
    setSavedActiveProjectId(project.id);
    return project;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `${COLLECTION_PROJECTS}/${projectId}`);
  }
}

export async function createStudioProject(input: {
  name: string;
  description?: string;
  storeId: string;
  storeName?: string;
  customerId?: string;
  customerName?: string;
  leadId?: string;
  leadName?: string;
  erpProjectId?: string;
  erpProjectCode?: string;
  designProjectId?: string;
  designerId?: string;
  designerName: string;
  scene: DesignSceneV1;
  thumbnailDataUrl?: string;
}): Promise<DesignStudioProject> {
  const now = new Date().toISOString();
  const id = `ds_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const codeSuffix = String(Math.floor(100 + Math.random() * 900));
  const projectCode = `EL-3D-${new Date().getFullYear()}-${codeSuffix}`;
  const boq = deriveStudioBoq(input.scene);
  const storageJsonUrl = await tryUploadSceneSnapshotToStorage(id, 'scene-latest.json', input.scene);

  const project: DesignStudioProject = {
    id,
    projectCode,
    name: input.name.trim(),
    description: input.description?.trim(),
    spaceType: input.scene.metadata.spaceType || 'modular_kitchen',
    storeId: input.storeId || 'store_blr',
    storeName: input.storeName,
    customerId: input.customerId,
    customerName: input.customerName,
    leadId: input.leadId,
    leadName: input.leadName,
    erpProjectId: input.erpProjectId,
    erpProjectCode: input.erpProjectCode,
    designProjectId: input.designProjectId,
    designerId: input.designerId,
    designerName: input.designerName,
    status: 'draft',
    currentRevisionNumber: 1,
    storageJsonUrl,
    thumbnailDataUrl: input.thumbnailDataUrl,
    boqEstimatePaise: boq.grandTotalPaise,
    scene: cloneScene(input.scene),
    createdAt: now,
    updatedAt: now,
    createdBy: auth.currentUser?.email || 'designer@elaraliving.in',
  };

  try {
    await setDoc(doc(db, COLLECTION_PROJECTS, id), removeUndefinedFields(project));
    // Also record initial Rev 1.0 snapshot in subcollection
    await createRevisionRecord(id, 1, 'Initial 3D Kitchen Layout', project.scene, project.designerName, storageJsonUrl, input.thumbnailDataUrl);
    await logAuditEvent('CREATE', 'designStudioProjects', id, `Created 3D kitchen design project "${project.name}" (${projectCode})`, project.storeId);
    setSavedActiveProjectId(id);
    return project;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${COLLECTION_PROJECTS}/${id}`);
  }
}

export async function saveStudioProject(
  project: DesignStudioProject,
  updatedScene: DesignSceneV1,
  thumbnailDataUrl?: string
): Promise<DesignStudioProject> {
  const now = new Date().toISOString();
  const boq = deriveStudioBoq(updatedScene);
  const storageJsonUrl = await tryUploadSceneSnapshotToStorage(project.id, 'scene-latest.json', updatedScene);

  const nextProject: DesignStudioProject = {
    ...project,
    scene: cloneScene(updatedScene),
    boqEstimatePaise: boq.grandTotalPaise,
    storageJsonUrl: storageJsonUrl || project.storageJsonUrl,
    thumbnailDataUrl: thumbnailDataUrl || project.thumbnailDataUrl,
    updatedAt: now,
  };

  try {
    await updateDoc(
      doc(db, COLLECTION_PROJECTS, project.id),
      removeUndefinedFields({
        name: nextProject.name,
        description: nextProject.description,
        storeId: nextProject.storeId,
        status: nextProject.status,
        scene: nextProject.scene,
        boqEstimatePaise: nextProject.boqEstimatePaise,
        storageJsonUrl: nextProject.storageJsonUrl,
        thumbnailDataUrl: nextProject.thumbnailDataUrl,
        updatedAt: now,
      })
    );
    await logAuditEvent(
      'UPDATE',
      'designStudioProjects',
      project.id,
      `Saved 3D studio scene for "${project.name}" (${updatedScene.objects.length} modules, room ${updatedScene.room.lengthMm}×${updatedScene.room.widthMm}×${updatedScene.room.heightMm} mm)`,
      project.storeId
    );
    setSavedActiveProjectId(project.id);
    return nextProject;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${COLLECTION_PROJECTS}/${project.id}`);
  }
}

async function createRevisionRecord(
  projectId: string,
  revisionNumber: number,
  summaryNotes: string,
  scene: DesignSceneV1,
  createdByName: string,
  storageJsonUrl?: string,
  thumbnailDataUrl?: string
): Promise<DesignStudioRevision> {
  const revId = `rev_${revisionNumber}_${Date.now().toString(36)}`;
  const rev: DesignStudioRevision = {
    id: revId,
    projectId,
    revisionNumber,
    revisionLabel: `Rev ${revisionNumber}.0`,
    summaryNotes: summaryNotes.trim() || `Design Snapshot v${revisionNumber}.0`,
    scene: cloneScene(scene),
    storageJsonUrl,
    thumbnailDataUrl,
    createdAt: new Date().toISOString(),
    createdBy: auth.currentUser?.email || 'designer@elaraliving.in',
    createdByName,
  };

  await setDoc(
    doc(db, COLLECTION_PROJECTS, projectId, 'revisions', revId),
    removeUndefinedFields(rev)
  );
  return rev;
}

export async function saveStudioRevision(
  project: DesignStudioProject,
  updatedScene: DesignSceneV1,
  summaryNotes: string,
  createdByName: string,
  thumbnailDataUrl?: string
): Promise<{ project: DesignStudioProject; revision: DesignStudioRevision }> {
  const nextRevNum = (project.currentRevisionNumber || 0) + 1;
  const now = new Date().toISOString();
  const storageJsonUrl = await tryUploadSceneSnapshotToStorage(
    project.id,
    `revisions/rev-${nextRevNum}.json`,
    updatedScene
  );
  const boq = deriveStudioBoq(updatedScene);

  try {
    // First ensure parent project document is updated with latest scene & revision counter
    const updatedProject: DesignStudioProject = {
      ...project,
      currentRevisionNumber: nextRevNum,
      scene: cloneScene(updatedScene),
      boqEstimatePaise: boq.grandTotalPaise,
      storageJsonUrl: storageJsonUrl || project.storageJsonUrl,
      thumbnailDataUrl: thumbnailDataUrl || project.thumbnailDataUrl,
      updatedAt: now,
    };

    await updateDoc(
      doc(db, COLLECTION_PROJECTS, project.id),
      removeUndefinedFields({
        name: updatedProject.name,
        storeId: updatedProject.storeId,
        currentRevisionNumber: nextRevNum,
        scene: updatedProject.scene,
        boqEstimatePaise: updatedProject.boqEstimatePaise,
        storageJsonUrl: updatedProject.storageJsonUrl,
        thumbnailDataUrl: updatedProject.thumbnailDataUrl,
        updatedAt: now,
      })
    );

    const revision = await createRevisionRecord(
      project.id,
      nextRevNum,
      summaryNotes,
      updatedScene,
      createdByName,
      storageJsonUrl,
      thumbnailDataUrl
    );

    await logAuditEvent(
      'CREATE_REVISION',
      'designStudioProjects',
      project.id,
      `Saved ${revision.revisionLabel} for "${project.name}": ${revision.summaryNotes}`,
      project.storeId
    );

    return { project: updatedProject, revision };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${COLLECTION_PROJECTS}/${project.id}/revisions`);
  }
}

export async function listStudioRevisions(projectId: string): Promise<DesignStudioRevision[]> {
  try {
    const q = query(
      collection(db, COLLECTION_PROJECTS, projectId, 'revisions'),
      orderBy('revisionNumber', 'desc')
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...d.data(), id: d.id } as DesignStudioRevision));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `${COLLECTION_PROJECTS}/${projectId}/revisions`);
  }
}

export async function restoreStudioRevision(
  project: DesignStudioProject,
  revision: DesignStudioRevision
): Promise<DesignStudioProject> {
  const restored = await saveStudioProject(project, revision.scene, revision.thumbnailDataUrl);
  await logAuditEvent(
    'RESTORE_REVISION',
    'designStudioProjects',
    project.id,
    `Restored ${revision.revisionLabel} on "${project.name}"`,
    project.storeId
  );
  return restored;
}
