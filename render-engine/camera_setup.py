"""Architectural camera setup for all 6 Elara Living Cycles presets.

Coordinate note:
- Three.js / scene-manifest uses +Y up, +Z toward viewer, -Z toward back wall.
- Blender glTF importer converts to +Z up, -Y toward viewer, +Y toward back wall:
  (x_blender, y_blender, z_blender) = (x_three, -z_three, y_three)
"""

from __future__ import annotations

from typing import Any, Dict, Tuple

import bpy
from mathutils import Vector


def three_to_blender(pos: Tuple[float, float, float] | list[float]) -> Vector:
    x, y, z = float(pos[0]), float(pos[1]), float(pos[2])
    return Vector((x, -z, y))


def _compute_preset_pose(manifest: Dict[str, Any], preset: str) -> tuple[Vector, Vector, float, float]:
    room = manifest.get("roomMeters", {})
    L = float(room.get("length", 3.658))
    W = float(room.get("width", 1.829))
    H = float(room.get("height", 2.743))

    # Room back wall sits near Blender y = +W / 2; front open edge sits near y = -W / 2
    if preset == "full_kitchen_wide":
        loc = Vector((L * 0.42, -max(2.9, W * 1.58), min(H * 0.68, 1.85)))
        tgt = Vector((0.0, W * 0.22, 1.05))
        lens = 24.0
        fstop = 8.0
    elif preset == "front_perspective":
        loc = Vector((0.0, -max(3.1, W * 1.68), 1.38))
        tgt = Vector((0.0, W * 0.28, 1.12))
        lens = 32.0
        fstop = 8.0
    elif preset == "corner_perspective":
        loc = Vector((L * 0.52, -max(2.5, W * 1.38), 1.62))
        tgt = Vector((-L * 0.12, W * 0.26, 1.02))
        lens = 35.0
        fstop = 6.3
    elif preset == "island_perspective":
        loc = Vector((-L * 0.36, -max(2.3, W * 1.25), 1.32))
        tgt = Vector((0.15, W * 0.24, 0.92))
        lens = 38.0
        fstop = 5.6
    elif preset == "cabinet_closeup":
        loc = Vector((0.55, -1.05, 1.22))
        tgt = Vector((0.12, W * 0.28, 0.88))
        lens = 50.0
        fstop = 4.0
    elif preset == "hardware_closeup":
        loc = Vector((0.38, -0.35, 0.94))
        tgt = Vector((0.03, W * 0.20, 0.78))
        lens = 65.0
        fstop = 2.8
    else:
        cam_meta = manifest.get("camera", {})
        pos_m = cam_meta.get("positionMeters", [2.45, 2.15, 3.15])
        tgt_m = cam_meta.get("targetMeters", [0.05, 0.92, -0.28])
        loc = three_to_blender(pos_m)
        tgt = three_to_blender(tgt_m)
        lens = float(cam_meta.get("focalLengthMm", 32.0))
        fstop = 7.1

    return loc, tgt, lens, fstop


def setup_cycles_camera(scene: bpy.types.Scene, manifest: Dict[str, Any]) -> bpy.types.Object:
    """Creates architectural camera with Track-To constraint & realistic focal/DOF settings."""
    cam_meta = manifest.get("camera", {})
    preset = cam_meta.get("preset", "front_perspective")
    loc, tgt, focal_mm, fstop = _compute_preset_pose(manifest, preset)

    # Create target empty
    target_empty = bpy.data.objects.new("ElaraCameraTarget", None)
    target_empty.location = tgt
    scene.collection.objects.link(target_empty)

    cam_data = bpy.data.cameras.new("ElaraArchitecturalCamera")
    cam_data.lens = float(cam_meta.get("focalLengthMm", focal_mm))
    cam_data.sensor_width = 36.0
    cam_data.clip_start = 0.05
    cam_data.clip_end = 100.0
    cam_data.dof.use_dof = preset in ("cabinet_closeup", "hardware_closeup")
    cam_data.dof.focus_object = target_empty
    cam_data.dof.aperture_fstop = fstop

    cam_obj = bpy.data.objects.new("ElaraArchitecturalCamera", cam_data)
    cam_obj.location = loc
    scene.collection.objects.link(cam_obj)

    track = cam_obj.constraints.new(type="TRACK_TO")
    track.target = target_empty
    track.track_axis = "TRACK_NEGATIVE_Z"
    track.up_axis = "UP_Y"

    scene.camera = cam_obj
    return cam_obj
