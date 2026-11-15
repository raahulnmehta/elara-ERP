"""Main headless Blender Cycles entrypoint invoked by Cloud Run Jobs or local ERP worker.

Usage (Cloud Run):
  blender --background --python-exit-code 1 --python /app/render.py -- --job-id=<RENDER_JOB_ID>

Usage (Local CPU ERP Worker):
  blender --background --python-exit-code 1 --python render-engine/render.py -- \
    --job-id=<RENDER_JOB_ID> --glb-file=<PATH> --manifest-file=<PATH> --output-png=<PATH>
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import tempfile
import time
import traceback
from typing import Any, Dict, Optional

import bpy

# Ensure render-engine directory is on sys.path inside Blender's isolated Python runtime
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from camera_setup import setup_cycles_camera
from lighting_setup import setup_cycles_lighting
from material_mapper import apply_pbr_materials
from scene_builder import import_kitchen_glb, reset_empty_cycles_scene


def parse_cli_args() -> argparse.Namespace:
    argv = sys.argv
    if "--" in argv:
        argv = argv[argv.index("--") + 1 :]
    else:
        argv = []

    parser = argparse.ArgumentParser(description="Elara Living Blender Cycles Worker")
    parser.add_argument("--job-id", required=False, default="local_render", help="Firestore renderJobs document ID")
    parser.add_argument("--glb-file", required=False, default="", help="Local GLB binary path")
    parser.add_argument("--manifest-file", required=False, default="", help="Local scene-manifest.json path")
    parser.add_argument("--output-png", required=False, default="", help="Local PNG output path")
    parser.add_argument("--status-file", required=False, default="", help="Optional JSON telemetry output file")
    return parser.parse_args(argv)


def _write_local_status(status_file: str, payload: Dict[str, Any]) -> None:
    if not status_file:
        return
    try:
        os.makedirs(os.path.dirname(os.path.abspath(status_file)), exist_ok=True)
        with open(status_file, "w", encoding="utf-8") as fh:
            json.dump(payload, fh, indent=2)
    except Exception:
        pass


def configure_cycles_quality(scene: bpy.types.Scene, manifest: dict, job: dict) -> tuple[int, int, int]:
    """Applies exact requested resolution and sample counts without upscaling."""
    render_cfg = manifest.get("renderSettings", {})
    job_res = job.get("resolution", {})

    width = int(render_cfg.get("width") or job_res.get("width") or 1280)
    height = int(render_cfg.get("height") or job_res.get("height") or 720)
    samples = int(render_cfg.get("samples") or job.get("samples") or 32)
    denoising = bool(render_cfg.get("denoising", True))

    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.resolution_percentage = 100  # Always 100% — never upscale low-res renders
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.image_settings.color_depth = "8"

    scene.cycles.samples = samples
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.015 if samples >= 128 else 0.03
    scene.cycles.use_denoising = denoising
    if hasattr(scene.cycles, "denoiser"):
        scene.cycles.denoiser = "OPENIMAGEDENOISE"
    scene.cycles.max_bounces = 8
    scene.cycles.diffuse_bounces = 4
    scene.cycles.glossy_bounces = 4
    scene.cycles.transmission_bounces = 6
    scene.cycles.transparent_max_bounces = 6

    return width, height, samples


def main() -> int:
    args = parse_cli_args()
    job_id = args.job_id.strip() or "local_render"
    local_mode = bool(args.glb_file and args.manifest_file and args.output_png)
    requested_device = os.environ.get("RENDER_DEVICE", "CPU")
    start_ts = time.time()

    storage_svc: Optional[Any] = None

    try:
        if local_mode:
            local_glb = os.path.abspath(args.glb_file)
            local_manifest = os.path.abspath(args.manifest_file)
            output_png = os.path.abspath(args.output_png)
            if not os.path.exists(local_glb):
                raise FileNotFoundError(f"Local GLB input missing: {local_glb}")
            if not os.path.exists(local_manifest):
                raise FileNotFoundError(f"Local manifest missing: {local_manifest}")

            with open(local_manifest, "r", encoding="utf-8") as fh:
                manifest = json.load(fh)
            job = {
                "renderJobId": job_id,
                "resolution": manifest.get("renderSettings", {}),
                "samples": manifest.get("renderSettings", {}).get("samples", 32),
            }

            _write_local_status(args.status_file, {
                "jobId": job_id,
                "status": "preparing_scene",
                "progressPct": 20,
                "blenderVersion": bpy.app.version_string,
                "message": "Importing binary GLB into Blender Cycles scene...",
            })

            scene = reset_empty_cycles_scene(render_device=requested_device)
            active_device = "OPTIX" if scene.cycles.device == "GPU" and requested_device.upper() == "OPTIX" else (
                "CUDA" if scene.cycles.device == "GPU" else "CPU"
            )

            imported_meshes = import_kitchen_glb(local_glb, manifest)
            converted_mats = apply_pbr_materials(manifest)
            cam_obj = setup_cycles_camera(scene, manifest)
            lighting_preset = setup_cycles_lighting(scene, manifest)
            width, height, samples = configure_cycles_quality(scene, manifest, job)

            os.makedirs(os.path.dirname(output_png), exist_ok=True)
            scene.render.filepath = output_png

            _write_local_status(args.status_file, {
                "jobId": job_id,
                "status": "rendering",
                "progressPct": 50,
                "blenderVersion": bpy.app.version_string,
                "workerDevice": active_device,
                "importedMeshes": len(imported_meshes),
                "convertedMaterials": converted_mats,
                "camera": cam_obj.name,
                "lightingPreset": lighting_preset,
                "resolution": {"width": width, "height": height},
                "samples": samples,
                "message": f"Rendering {width}x{height} ({samples} Cycles samples, {active_device}, {converted_mats} PBR shaders, {len(imported_meshes)} meshes)...",
            })

            bpy.ops.render.render(write_still=True)

            if not os.path.exists(output_png) or os.path.getsize(output_png) < 1024:
                raise RuntimeError(f"Blender finished without producing a valid PNG at {output_png}")

            duration_sec = round(time.time() - start_ts, 2)
            png_bytes = os.path.getsize(output_png)
            _write_local_status(args.status_file, {
                "jobId": job_id,
                "status": "completed",
                "progressPct": 100,
                "blenderVersion": bpy.app.version_string,
                "workerDevice": active_device,
                "importedMeshes": len(imported_meshes),
                "convertedMaterials": converted_mats,
                "resolution": {"width": width, "height": height},
                "samples": samples,
                "outputPng": output_png,
                "pngBytes": png_bytes,
                "renderDurationSec": duration_sec,
                "message": f"Cycles {active_device} render completed in {duration_sec}s ({width}x{height}, {png_bytes} bytes).",
            })
            print(f"[RenderWorker] Local CPU Cycles render completed in {duration_sec}s -> {output_png} ({png_bytes} bytes)")
            return 0

        # Cloud Run Jobs + GCS + Firestore Mode
        from storage_service import RenderStorageService
        from google.cloud import firestore as gc_firestore

        storage_svc = RenderStorageService()
        job = storage_svc.get_render_job(job_id)

        if job.get("status") == "completed" and job.get("outputStoragePath"):
            print(f"[RenderWorker] Job {job_id} already completed; skipping duplicate run.")
            return 0

        storage_svc.increment_attempts(job_id)
        storage_svc.update_job_status(
            job_id=job_id,
            status="preparing_scene",
            progress_pct=15,
            message="Downloading GLB scene & applying Cycles PBR shaders...",
        )

        glb_path = job["glbStoragePath"]
        manifest_path = job["manifestStoragePath"]
        project_id = job["projectId"]
        design_version = int(job.get("designVersion", 1))

        with tempfile.TemporaryDirectory(prefix=f"elara_{job_id}_") as work_dir:
            local_glb, manifest = storage_svc.download_scene_inputs(
                glb_path, manifest_path, work_dir
            )

            scene = reset_empty_cycles_scene(render_device=requested_device)
            active_device = "OPTIX" if scene.cycles.device == "GPU" and requested_device.upper() == "OPTIX" else (
                "CUDA" if scene.cycles.device == "GPU" else "CPU"
            )

            import_kitchen_glb(local_glb, manifest)
            converted_mats = apply_pbr_materials(manifest)
            setup_cycles_camera(scene, manifest)
            setup_cycles_lighting(scene, manifest)
            width, height, samples = configure_cycles_quality(scene, manifest, job)

            output_png = os.path.join(work_dir, f"{job_id}.png")
            scene.render.filepath = output_png

            storage_svc.update_job_status(
                job_id=job_id,
                status="rendering",
                progress_pct=45,
                message=f"Rendering {width}x{height} ({samples} Cycles samples, {active_device}, {converted_mats} PBR shaders)...",
                extra_fields={"workerDevice": active_device},
            )

            bpy.ops.render.render(write_still=True)

            storage_svc.update_job_status(
                job_id=job_id,
                status="uploading",
                progress_pct=90,
                message="Uploading PNG output to Firebase Storage...",
            )

            out_storage_path, out_download_url = storage_svc.upload_rendered_png(
                output_png, project_id, design_version, job_id
            )

            duration_sec = round(time.time() - start_ts, 2)

            storage_svc.update_job_status(
                job_id=job_id,
                status="completed",
                progress_pct=100,
                message=f"Photorealistic Cycles render completed in {duration_sec}s ({width}x{height}).",
                extra_fields={
                    "outputStoragePath": out_storage_path,
                    "outputDownloadUrl": out_download_url,
                    "renderDurationSec": duration_sec,
                    "completedAt": gc_firestore.SERVER_TIMESTAMP,
                },
            )

            print(f"[RenderWorker] Job {job_id} succeeded in {duration_sec}s -> {out_storage_path}")
            return 0

    except Exception as exc:
        err_trace = traceback.format_exc()
        print(f"[RenderWorker] Job {job_id} failed:\n{err_trace}", file=sys.stderr)
        if local_mode and args.status_file:
            _write_local_status(args.status_file, {
                "jobId": job_id,
                "status": "failed",
                "errorDetails": f"{exc}",
                "traceback": err_trace[-1500:],
            })
        elif storage_svc is not None:
            try:
                storage_svc.mark_failed(job_id, f"{exc}")
            except Exception:
                pass
        return 1


if __name__ == "__main__":
    sys.exit(main())
