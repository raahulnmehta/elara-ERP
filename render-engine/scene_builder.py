"""Scene builder for headless Blender Cycles rendering of Three.js GLB kitchen exports."""

from __future__ import annotations

from typing import Any, Dict

import bpy


def reset_empty_cycles_scene(render_device: str = "CPU") -> bpy.types.Scene:
    """Clears Blender factory scene completely and prepares Cycles metric environment."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene

    # Strict architectural metres (1.0 unit = 1.0 metre) matching GLB + scene-manifest.json
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1.0
    scene.unit_settings.length_unit = "METERS"

    scene.render.engine = "CYCLES"

    # Prefer AgX in Blender 4.2+, fall back to Filmic cleanly
    try:
        scene.view_settings.view_transform = "AgX"
        scene.view_settings.look = "AgX - Medium High Contrast"
    except Exception:
        scene.view_settings.view_transform = "Filmic"
        try:
            scene.view_settings.look = "Medium Contrast"
        except Exception:
            pass

    scene.view_settings.exposure = 0.0
    scene.view_settings.gamma = 1.0

    configure_cycles_device(scene, render_device)
    return scene


def configure_cycles_device(scene: bpy.types.Scene, requested_device: str = "CPU") -> str:
    """Configures Cycles compute device safely (CPU or NVIDIA CUDA/OPTIX if available)."""
    device_upper = (requested_device or "CPU").upper()

    if device_upper in ("CUDA", "OPTIX", "GPU"):
        try:
            prefs = bpy.context.preferences.addons["cycles"].preferences
            target_backend = "OPTIX" if device_upper == "OPTIX" else "CUDA"
            prefs.compute_device_type = target_backend
            prefs.get_devices()
            gpu_devices = [d for d in prefs.devices if d.type in ("CUDA", "OPTIX")]
            if gpu_devices:
                for dev in prefs.devices:
                    dev.use = dev.type in ("CUDA", "OPTIX")
                scene.cycles.device = "GPU"
                return target_backend
        except Exception:
            # Fall back transparently to CPU if container lacks GPU driver
            pass

    scene.cycles.device = "CPU"
    return "CPU"


def import_kitchen_glb(local_glb_path: str, manifest: Dict[str, Any]) -> list[bpy.types.Object]:
    """Imports binary GLB produced by Three.js GLTFExporter without altering metric scale."""
    before_names = set(obj.name for obj in bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=local_glb_path)

    imported_objects = [obj for obj in bpy.data.objects if obj.name not in before_names]
    mesh_objects = [obj for obj in imported_objects if obj.type == "MESH"]

    if not mesh_objects:
        raise RuntimeError(
            f"GLB import produced 0 mesh objects from {local_glb_path}."
        )

    # Remove any accidental cameras/lights embedded inside GLB so lighting_setup & camera_setup own them
    for obj in list(imported_objects):
        if obj.type in ("CAMERA", "LIGHT"):
            bpy.data.objects.remove(obj, do_unlink=True)

    # Ensure smooth shading with sharp architectural edges on cylindrical handles / faucets
    for obj in mesh_objects:
        if obj.data and hasattr(obj.data, "polygons"):
            for poly in obj.data.polygons:
                poly.use_smooth = False

    # Validate manifest scale sanity
    unit = manifest.get("unit", "m")
    if unit != "m":
        raise ValueError(
            f"Unsupported manifest unit '{unit}'. Expected 'm' (metres) for GLB alignment."
        )

    return mesh_objects
