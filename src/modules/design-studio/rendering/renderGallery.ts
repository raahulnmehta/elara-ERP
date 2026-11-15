import { getDownloadURL, ref } from 'firebase/storage';
import { storage } from '../../../firebase/config';
import { RenderJobRecord } from '../types/render';

const resolvedUrlCache = new Map<string, string>();

export async function resolveRenderOutputUrl(job: RenderJobRecord): Promise<string | null> {
  if (job.outputDownloadUrl) return job.outputDownloadUrl;
  if (!job.outputStoragePath) return null;

  if (job.outputStoragePath.startsWith('/api/render/outputs/')) {
    return job.outputStoragePath;
  }

  const cached = resolvedUrlCache.get(job.outputStoragePath);
  if (cached) return cached;

  try {
    const url = await getDownloadURL(ref(storage, job.outputStoragePath));
    resolvedUrlCache.set(job.outputStoragePath, url);
    return url;
  } catch {
    return null;
  }
}

export async function downloadRenderedPng(job: RenderJobRecord, resolvedUrl: string): Promise<void> {
  const filename = `${(job.projectCode || job.projectId).toLowerCase()}-v${job.designVersion}-${job.qualityPreset}-${job.resolution.width}x${job.resolution.height}.png`;
  try {
    const resp = await fetch(resolvedUrl);
    const blob = await resp.blob();
    const objUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = objUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(objUrl);
  } catch {
    // Fallback link click without window.open popup blocking
    const a = document.createElement('a');
    a.href = resolvedUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }
}

export function formatRenderTimestamp(ts: RenderJobRecord['createdAt']): string {
  if (!ts) return 'Just now';
  if (typeof ts === 'string') return new Date(ts).toLocaleString('en-IN');
  if (typeof ts === 'object' && 'toDate' in ts && typeof ts.toDate === 'function') {
    return ts.toDate().toLocaleString('en-IN');
  }
  return 'Pending server timestamp';
}
