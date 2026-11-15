"""Physically plausible Cycles lighting setup for all 6 Elara Living presets."""

from __future__ import annotations

from typing import Any, Dict, Tuple

import bpy
from mathutils import Euler


def _kelvin_to_linear_rgb(kelvin: int) -> Tuple[float, float, float]:
    """Approximates blackbody color temperature in linear RGB."""
    k = max(2000, min(9000, kelvin))
    if k <= 3200:
        return (1.0, 0.72, 0.45)
    if k <= 4200:
        return (1.0, 0.86, 0.68)
    if k <= 5200:
        return (1.0, 0.94, 0.88)
    return (0.98, 0.99, 1.0)


def _ensure_world(scene: bpy.types.Scene, bg_strength: float, use_sky: bool = False) -> None:
    if not scene.world:
        scene.world = bpy.data.worlds.new("ElaraCyclesWorld")
    world = scene.world
    world.use_nodes = True
    nt = world.node_tree
    nodes = nt.nodes
    links = nt.links
    nodes.clear()

    out = nodes.new("ShaderNodeOutputWorld")
    out.location = (400, 0)
    bg = nodes.new("ShaderNodeBackground")
    bg.location = (180, 0)
    bg.inputs["Strength"].default_value = bg_strength
    links.new(bg.outputs["Background"], out.inputs["Surface"])

    if use_sky:
        sky = nodes.new("ShaderNodeTexSky")
        sky.location = (-120, 0)
        sky.sky_type = "NISHITA"
        sky.sun_disc = True
        sky.sun_elevation = 0.68
        sky.sun_rotation = 0.75
        sky.air_density = 1.15
        links.new(sky.outputs["Color"], bg.inputs["Color"])
    else:
        bg.inputs["Color"].default_value = (0.86, 0.89, 0.94, 1.0)


def _add_area_light(
    scene: bpy.types.Scene,
    name: str,
    location: Tuple[float, float, float],
    rotation_deg: Tuple[float, float, float],
    energy: float,
    size_x: float,
    size_y: float,
    color_rgb: Tuple[float, float, float],
) -> bpy.types.Object:
    light_data = bpy.data.lights.new(name=name, type="AREA")
    light_data.shape = "RECTANGLE"
    light_data.size = size_x
    light_data.size_y = size_y
    light_data.energy = energy
    light_data.color = color_rgb

    obj = bpy.data.objects.new(name=name, object_data=light_data)
    obj.location = location
    import math

    obj.rotation_euler = Euler(
        (math.radians(rotation_deg[0]), math.radians(rotation_deg[1]), math.radians(rotation_deg[2])),
        "XYZ",
    )
    scene.collection.objects.link(obj)
    return obj


def _add_under_cabinet_led_strips(scene: bpy.types.Scene, manifest: Dict[str, Any]) -> int:
    """Places 3000K warm linear LED area lights underneath wall cabinets."""
    count = 0
    warm_rgb = _kelvin_to_linear_rgb(3000)
    for obj in manifest.get("objects", []):
        if obj.get("category") != "wall_cabinet":
            continue
        dims = obj.get("dimensionsMm", {})
        pos_three = obj.get("positionMeters", [0.0, 1.48, -0.74])
        # Convert Three.js Y-up to Blender Z-up
        bx = float(pos_three[0])
        by = -float(pos_three[2])
        bz = float(pos_three[1]) - 0.015  # 15mm beneath wall cabinet bottom
        width_m = max(0.35, float(dims.get("width", 600)) * 0.001 - 0.06)

        _add_area_light(
            scene=scene,
            name=f"ElaraUnderCabLED_{count + 1}",
            location=(bx, by, bz),
            rotation_deg=(0.0, 0.0, 0.0),  # Faces straight -Z onto quartz worktop
            energy=34.0,
            size_x=width_m,
            size_y=0.04,
            color_rgb=warm_rgb,
        )
        count += 1
    return count


def _add_ceiling_downlights(scene: bpy.types.Scene, L: float, W: float, H: float, kelvin: int = 4000) -> None:
    rgb = _kelvin_to_linear_rgb(kelvin)
    z_pos = max(2.1, H - 0.04)
    xs = [-L * 0.30, 0.0, L * 0.30]
    ys = [-W * 0.10, W * 0.25]
    idx = 0
    for lx in xs:
        for ly in ys:
            idx += 1
            spot_data = bpy.data.lights.new(name=f"ElaraCeilingSpot_{idx}", type="SPOT")
            spot_data.energy = 85.0
            spot_data.color = rgb
            spot_data.spot_size = 1.35
            spot_data.spot_blend = 0.65
            spot_data.shadow_soft_size = 0.09
            spot_obj = bpy.data.objects.new(name=f"ElaraCeilingSpot_{idx}", object_data=spot_data)
            spot_obj.location = (lx, ly, z_pos)
            scene.collection.objects.link(spot_obj)


def setup_cycles_lighting(scene: bpy.types.Scene, manifest: Dict[str, Any]) -> str:
    """Builds physically calibrated lighting for the requested manifest lighting preset."""
    lighting_meta = manifest.get("lighting", {})
    preset = lighting_meta.get("preset", "daylight")
    room = manifest.get("roomMeters", {})
    L = float(room.get("length", 3.658))
    W = float(room.get("width", 1.829))
    H = float(room.get("height", 2.743))

    if preset == "daylight":
        _ensure_world(scene, bg_strength=1.1, use_sky=True)
        # Architectural window fill from front-right
        _add_area_light(
            scene,
            "DaylightWindowKey",
            location=(L * 0.55, -W * 1.45, H * 0.65),
            rotation_deg=(65.0, 0.0, 22.0),
            energy=340.0,
            size_x=1.8,
            size_y=1.4,
            color_rgb=_kelvin_to_linear_rgb(5600),
        )
        # Soft opposite bounce fill
        _add_area_light(
            scene,
            "DaylightBounceFill",
            location=(-L * 0.65, -W * 1.15, H * 0.55),
            rotation_deg=(72.0, 0.0, -32.0),
            energy=140.0,
            size_x=2.2,
            size_y=1.6,
            color_rgb=(0.90, 0.94, 1.0),
        )

    elif preset == "hdri_environment":
        _ensure_world(scene, bg_strength=1.35, use_sky=True)
        _add_area_light(
            scene,
            "HDRISoftRim",
            location=(0.0, -W * 1.5, H * 0.78),
            rotation_deg=(58.0, 0.0, 0.0),
            energy=220.0,
            size_x=3.0,
            size_y=1.2,
            color_rgb=_kelvin_to_linear_rgb(5200),
        )

    elif preset == "area_lights":
        _ensure_world(scene, bg_strength=0.45, use_sky=False)
        _add_area_light(
            scene,
            "StudioKeySoftbox",
            location=(L * 0.45, -W * 1.35, H * 0.75),
            rotation_deg=(62.0, 0.0, 20.0),
            energy=420.0,
            size_x=2.0,
            size_y=1.5,
            color_rgb=_kelvin_to_linear_rgb(4800),
        )
        _add_area_light(
            scene,
            "StudioFillSoftbox",
            location=(-L * 0.45, -W * 1.25, H * 0.68),
            rotation_deg=(68.0, 0.0, -24.0),
            energy=240.0,
            size_x=2.4,
            size_y=1.5,
            color_rgb=(0.94, 0.96, 1.0),
        )
        _add_area_light(
            scene,
            "StudioOverheadDiffuser",
            location=(0.0, 0.0, H - 0.12),
            rotation_deg=(0.0, 0.0, 0.0),
            energy=180.0,
            size_x=L * 0.75,
            size_y=W * 0.75,
            color_rgb=_kelvin_to_linear_rgb(5000),
        )

    elif preset == "under_cabinet_led":
        _ensure_world(scene, bg_strength=0.85, use_sky=True)
        _add_area_light(
            scene,
            "DaylightKeyAmbient",
            location=(L * 0.40, -W * 1.45, H * 0.68),
            rotation_deg=(64.0, 0.0, 18.0),
            energy=250.0,
            size_x=2.0,
            size_y=1.4,
            color_rgb=_kelvin_to_linear_rgb(5400),
        )
        _add_under_cabinet_led_strips(scene, manifest)

    elif preset == "ceiling_lights":
        _ensure_world(scene, bg_strength=0.35, use_sky=False)
        _add_ceiling_downlights(scene, L, W, H, kelvin=4000)
        _add_area_light(
            scene,
            "CeilingRoomBounce",
            location=(0.0, -W * 1.2, 1.4),
            rotation_deg=(78.0, 0.0, 0.0),
            energy=130.0,
            size_x=2.4,
            size_y=1.2,
            color_rgb=_kelvin_to_linear_rgb(4200),
        )

    else:  # warm_ambient
        _ensure_world(scene, bg_strength=0.22, use_sky=False)
        _add_under_cabinet_led_strips(scene, manifest)
        _add_ceiling_downlights(scene, L, W, H, kelvin=3200)
        _add_area_light(
            scene,
            "WarmEveningKey",
            location=(L * 0.35, -W * 1.35, H * 0.65),
            rotation_deg=(65.0, 0.0, 16.0),
            energy=180.0,
            size_x=2.0,
            size_y=1.4,
            color_rgb=_kelvin_to_linear_rgb(3200),
        )

    return preset
