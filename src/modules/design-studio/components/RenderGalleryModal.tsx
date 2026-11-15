import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Columns2,
  Download,
  ExternalLink,
  Image as ImageIcon,
  Loader2,
  Maximize2,
  RefreshCw,
  Sparkles,
  X,
} from 'lucide-react';
import { RenderJobRecord } from '../types/render';
import { downloadRenderedPng, formatRenderTimestamp, resolveRenderOutputUrl } from '../rendering/renderGallery';

interface RenderGalleryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenNewRender: () => void;
  projectJobs: RenderJobRecord[];
  allJobs: RenderJobRecord[];
  currentProjectName?: string;
}

export function RenderGalleryModal({
  isOpen,
  onClose,
  onOpenNewRender,
  projectJobs,
  allJobs,
  currentProjectName,
}: RenderGalleryModalProps) {
  const [scope, setScope] = useState<'project' | 'all'>('project');
  const [resolvedUrls, setResolvedUrls] = useState<Record<string, string>>({});
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [expandedDiagId, setExpandedDiagId] = useState<string | null>(null);
  const [previewJob, setPreviewJob] = useState<RenderJobRecord | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [showCompareView, setShowCompareView] = useState(false);

  const visibleJobs = scope === 'project' && projectJobs.length > 0 ? projectJobs : allJobs;

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;

    const loadUrls = async () => {
      const completed = visibleJobs.filter((j) => j.status === 'completed' && (j.outputDownloadUrl || j.outputStoragePath));
      for (const job of completed) {
        if (resolvedUrls[job.id]) continue;
        const url = await resolveRenderOutputUrl(job);
        if (!cancelled && url) {
          setResolvedUrls((prev) => ({ ...prev, [job.id]: url }));
        }
      }
    };

    loadUrls();
    return () => {
      cancelled = true;
    };
  }, [isOpen, visibleJobs, resolvedUrls]);

  const comparePair = useMemo(() => {
    if (compareIds.length !== 2) return null;
    const a = visibleJobs.find((j) => j.id === compareIds[0]);
    const b = visibleJobs.find((j) => j.id === compareIds[1]);
    return a && b ? ([a, b] as [RenderJobRecord, RenderJobRecord]) : null;
  }, [compareIds, visibleJobs]);

  if (!isOpen) return null;

  const toggleCompareSelection = (jobId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(jobId)) return prev.filter((id) => id !== jobId);
      if (prev.length >= 2) return [prev[1], jobId];
      return [...prev, jobId];
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-3 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center">
              <ImageIcon className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <h2 className="text-base font-bold">Photorealistic Cycles Render Gallery</h2>
              <p className="text-xs text-slate-300">
                {currentProjectName ? `Active Project: ${currentProjectName}` : 'All Studio Renders'} · Live Firestore Job Status &amp; High-Res PNGs
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex bg-slate-800 rounded-lg p-0.5 border border-slate-700 text-xs">
              <button
                onClick={() => setScope('project')}
                className={`px-3 py-1 rounded-md font-semibold ${
                  scope === 'project' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                Current Project ({projectJobs.length})
              </button>
              <button
                onClick={() => setScope('all')}
                className={`px-3 py-1 rounded-md font-semibold ${
                  scope === 'all' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                All Renders ({allJobs.length})
              </button>
            </div>

            {comparePair && (
              <button
                onClick={() => setShowCompareView((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-xs font-bold text-white"
              >
                <Columns2 className="w-3.5 h-3.5" />
                {showCompareView ? 'Back to Grid' : 'Compare Selected (2)'}
              </button>
            )}

            <button
              onClick={() => {
                onClose();
                onOpenNewRender();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
            >
              <Sparkles className="w-3.5 h-3.5" />
              New Render
            </button>

            <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 bg-slate-50">
          {showCompareView && comparePair ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {comparePair.map((item) => {
                const imgUrl = resolvedUrls[item.id] || item.outputDownloadUrl;
                return (
                  <div key={item.id} className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
                    <div className="p-3 bg-slate-900 text-white flex items-center justify-between text-xs">
                      <span className="font-bold">
                        {item.projectName} · v{item.designVersion}.0 ({item.qualityPreset.toUpperCase()})
                      </span>
                      <span className="font-mono text-amber-300">
                        {item.resolution.width}×{item.resolution.height} · {item.samples}s
                      </span>
                    </div>
                    <div className="aspect-video bg-slate-100 flex items-center justify-center">
                      {imgUrl ? (
                        <img src={imgUrl} alt={item.projectName} className="w-full h-full object-contain" />
                      ) : (
                        <span className="text-xs text-slate-500">Render image unavailable</span>
                      )}
                    </div>
                    <div className="p-3 text-xs text-slate-600 flex items-center justify-between">
                      <span>
                        {item.cameraPreset} · {item.lightingPreset}
                      </span>
                      <span>{formatRenderTimestamp(item.createdAt)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : visibleJobs.length === 0 ? (
            <div className="h-72 flex flex-col items-center justify-center text-center bg-white rounded-xl border border-dashed border-slate-300 p-8">
              <ImageIcon className="w-10 h-10 text-slate-300 mb-3" />
              <h3 className="text-sm font-bold text-slate-800">No Cycles Renders Submitted Yet</h3>
              <p className="text-xs text-slate-500 max-w-md mt-1">
                Click &ldquo;New Render&rdquo; to export the active Three.js scene to binary GLB, verify geometry bounds in metres,
                and dispatch a Blender Cycles render job.
              </p>
              <button
                onClick={() => {
                  onClose();
                  onOpenNewRender();
                }}
                className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
              >
                <Sparkles className="w-4 h-4" />
                Launch Cycles Render Studio
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {visibleJobs.map((job) => {
                const imgUrl = resolvedUrls[job.id] || job.outputDownloadUrl;
                const imgBroken = failedImages[job.id];
                const isSelectedForCompare = compareIds.includes(job.id);
                const statusColor =
                  job.status === 'completed'
                    ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                    : job.status === 'failed'
                      ? 'bg-rose-100 text-rose-800 border-rose-200'
                      : 'bg-amber-100 text-amber-900 border-amber-200';

                return (
                  <div
                    key={job.id}
                    className={`bg-white rounded-xl border overflow-hidden shadow-xs flex flex-col ${
                      isSelectedForCompare ? 'border-sky-500 ring-2 ring-sky-200' : 'border-slate-200'
                    }`}
                  >
                    {/* Preview Surface */}
                    <div className="aspect-video bg-slate-900 relative flex items-center justify-center overflow-hidden">
                      {job.status === 'completed' && imgUrl && !imgBroken ? (
                        <>
                          <img
                            src={imgUrl}
                            alt={job.projectName}
                            className="w-full h-full object-cover"
                            onError={() => setFailedImages((prev) => ({ ...prev, [job.id]: true }))}
                          />
                          <button
                            onClick={() => setPreviewJob(job)}
                            title="Open Full-Resolution Preview"
                            className="absolute bottom-2 right-2 p-1.5 rounded-md bg-slate-950/80 hover:bg-slate-900 text-white border border-slate-700"
                          >
                            <Maximize2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      ) : job.status === 'completed' && imgBroken ? (
                        <div className="p-4 text-center text-rose-300 text-xs space-y-1">
                          <AlertCircle className="w-6 h-6 mx-auto text-rose-400" />
                          <div className="font-bold">Output Image Unreachable</div>
                          <div className="text-[10px] font-mono text-rose-200/80 break-all">{imgUrl}</div>
                        </div>
                      ) : job.status === 'failed' ? (
                        <div className="p-4 text-center text-rose-300 text-xs space-y-1">
                          <AlertCircle className="w-6 h-6 mx-auto text-rose-400" />
                          <div className="font-bold">Render Failed</div>
                          <div className="text-[11px] text-rose-200/80 line-clamp-3">{job.errorDetails || job.statusMessage}</div>
                        </div>
                      ) : (
                        <div className="p-4 text-center text-slate-200 text-xs space-y-2">
                          <Loader2 className="w-6 h-6 mx-auto text-amber-400 animate-spin" />
                          <div className="font-semibold capitalize">{job.status.replace('_', ' ')}</div>
                          <div className="text-[11px] text-slate-400 line-clamp-2 max-w-xs">{job.statusMessage}</div>
                        </div>
                      )}

                      <span className={`absolute top-2 left-2 px-2 py-0.5 rounded border text-[10px] font-bold uppercase ${statusColor}`}>
                        {job.status.replace('_', ' ')}
                      </span>
                      <span className="absolute top-2 right-2 px-2 py-0.5 rounded bg-slate-950/80 text-white font-mono text-[10px]">
                        v{job.designVersion}.0 · {job.resolution.width}×{job.resolution.height}
                      </span>
                    </div>

                    {/* Metadata */}
                    <div className="p-3.5 flex-1 flex flex-col justify-between gap-2 text-xs">
                      <div>
                        <div className="font-bold text-slate-900 truncate">{job.projectName}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {job.qualityPreset.toUpperCase()} · {job.samples} samples · {job.cameraPreset.replace(/_/g, ' ')}
                        </div>
                        <div className="text-[10px] font-mono text-slate-400 mt-1">
                          {job.renderJobId} · {formatRenderTimestamp(job.createdAt)}
                        </div>
                      </div>

                      {expandedDiagId === job.id && job.diagnostics && (
                        <div className="p-2 rounded bg-slate-950 text-slate-200 text-[10px] font-mono space-y-1 max-h-40 overflow-y-auto">
                          {job.diagnostics.map((d) => (
                            <div key={d.id} className="flex items-start justify-between gap-2">
                              <span className="truncate">{d.label}</span>
                              <span
                                className={
                                  d.status === 'success'
                                    ? 'text-emerald-400'
                                    : d.status === 'warning'
                                      ? 'text-amber-300'
                                      : d.status === 'failed'
                                        ? 'text-rose-400'
                                        : 'text-slate-400'
                                }
                              >
                                {d.status.toUpperCase()}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                        {job.status === 'completed' && imgUrl && !imgBroken ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => downloadRenderedPng(job, imgUrl)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-semibold"
                            >
                              <Download className="w-3 h-3" /> PNG
                            </button>
                            <button
                              onClick={() => toggleCompareSelection(job.id)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border text-[11px] font-semibold ${
                                isSelectedForCompare
                                  ? 'bg-sky-600 border-sky-600 text-white'
                                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                              }`}
                            >
                              <Columns2 className="w-3 h-3" /> {isSelectedForCompare ? 'Selected' : 'Compare'}
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-500 flex items-center gap-1">
                            <RefreshCw className="w-3 h-3" />
                            {job.dispatchState === 'dispatched' ? 'Worker Dispatched' : 'Queued in Firestore'}
                          </span>
                        )}

                        <div className="flex items-center gap-2">
                          {job.diagnostics && job.diagnostics.length > 0 && (
                            <button
                              onClick={() => setExpandedDiagId((cur) => (cur === job.id ? null : job.id))}
                              className="text-[10px] font-semibold text-slate-500 hover:text-slate-900 underline"
                            >
                              {expandedDiagId === job.id ? 'Hide Stages' : 'Stages'}
                            </button>
                          )}
                          {job.renderDurationSec ? (
                            <span className="text-[11px] font-mono text-emerald-700 font-semibold">
                              {job.renderDurationSec}s ({job.workerDevice || 'CPU'})
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Full-Resolution Modal Lightbox */}
      {previewJob && (
        <div className="fixed inset-0 z-[60] bg-black/90 flex flex-col p-4">
          <div className="flex items-center justify-between text-white pb-3">
            <div className="text-sm font-bold">
              {previewJob.projectName} — {previewJob.resolution.width}×{previewJob.resolution.height} ({previewJob.samples} Cycles samples)
            </div>
            <div className="flex items-center gap-2">
              {(resolvedUrls[previewJob.id] || previewJob.outputDownloadUrl) && (
                <button
                  onClick={() =>
                    downloadRenderedPng(
                      previewJob,
                      (resolvedUrls[previewJob.id] || previewJob.outputDownloadUrl) as string
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
                >
                  <ExternalLink className="w-3.5 h-3.5" /> Download Full PNG
                </button>
              )}
              <button
                onClick={() => setPreviewJob(null)}
                className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
          <div className="flex-1 flex items-center justify-center min-h-0">
            <img
              src={resolvedUrls[previewJob.id] || previewJob.outputDownloadUrl}
              alt={previewJob.projectName}
              className="max-w-full max-h-full object-contain rounded-lg"
            />
          </div>
        </div>
      )}
    </div>
  );
}
