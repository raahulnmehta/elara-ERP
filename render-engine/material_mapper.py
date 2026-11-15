"""PBR Cycles ShaderNodeTree builder for Elara Living kitchen materials.

Supports all 12 specified architectural material classes plus brass, terrazzo, and plaster:
1. beige_high_gloss_acrylic
2. matte_acrylic
3. laminate
4. pu
5. veneer
6. woodgrain
7. quartz
8. marble
9. glass
10. aluminium
11. stainless_steel
12. chrome
(+ brass architectural trim & procedural floor/wall patterns)
"""

from __future__ import annotations

from typing import Any, Dict, Tuple

import bpy


def _hex_to_linear_rgba(hex_color: str, alpha: float = 1.0) -> Tuple[float, float, float, float]:
    h = (hex_color or "#cccccc").lstrip("#")
    if len(h) == 3:
        h = "".join(c * 2 for c in h)
    if len(h) != 6:
        return (0.7, 0.7, 0.7, alpha)
    r_s, g_s, b_s = int(h[0:2], 16) / 255.0, int(h[2:4], 16) / 255.0, int(h[4:6], 16) / 255.0

    def srgb_to_linear(c: float) -> float:
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

    return (srgb_to_linear(r_s), srgb_to_linear(g_s), srgb_to_linear(b_s), alpha)


def _set_input_safe(node: bpy.types.Node, names: Tuple[str, ...], value: Any, socket_type: str | None = None) -> None:
    if socket_type is not None:
        for sock in node.inputs:
            if sock.name in names and sock.type == socket_type:
                sock.default_value = value
                return
    for name in names:
        if name in node.inputs:
            node.inputs[name].default_value = value
            return


def _find_input_socket(node: bpy.types.Node, name: str, socket_type: str | None = None) -> Any:
    if socket_type is not None:
        for sock in node.inputs:
            if sock.name == name and sock.type == socket_type:
                return sock
    if name in node.inputs:
        return node.inputs[name]
    return None


def _find_output_socket(node: bpy.types.Node, name: str, socket_type: str | None = None) -> Any:
    if socket_type is not None:
        for sock in node.outputs:
            if sock.name == name and sock.type == socket_type:
                return sock
    if name in node.outputs:
        return node.outputs[name]
    return None


def _build_cycles_shader(mat: bpy.types.Material, spec: Dict[str, Any]) -> None:
    mat.use_nodes = True
    nt = mat.node_tree
    nodes = nt.nodes
    links = nt.links
    nodes.clear()

    out_node = nodes.new("ShaderNodeOutputMaterial")
    out_node.location = (620, 0)

    bsdf = nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (280, 0)
    links.new(bsdf.outputs["BSDF"], out_node.inputs["Surface"])

    pbr_class = spec.get("pbrClass", "laminate")
    pattern = spec.get("proceduralPattern", "solid")

    base_rgb = spec.get("baseColorLinear")
    if isinstance(base_rgb, (list, tuple)) and len(base_rgb) >= 3:
        primary_rgba = (float(base_rgb[0]), float(base_rgb[1]), float(base_rgb[2]), 1.0)
    else:
        primary_rgba = _hex_to_linear_rgba(spec.get("baseColorHex", "#dcd6cc"))

    secondary_rgba = _hex_to_linear_rgba(spec.get("secondaryHex", "#a89f92"))

    # Texture coordinates in Object space (scale-invariant metres)
    tex_coord = nodes.new("ShaderNodeTexCoord")
    tex_coord.location = (-780, 0)

    # Set core physically based defaults from manifest
    _set_input_safe(bsdf, ("Base Color",), primary_rgba)
    _set_input_safe(bsdf, ("Metallic",), float(spec.get("metallic", 0.0)))
    _set_input_safe(bsdf, ("Roughness",), float(spec.get("roughness", 0.4)))
    _set_input_safe(bsdf, ("IOR",), float(spec.get("ior", 1.48)))
    _set_input_safe(bsdf, ("Coat Weight", "Clearcoat"), float(spec.get("coatWeight", 0.0)))
    _set_input_safe(bsdf, ("Coat Roughness", "Clearcoat Roughness"), float(spec.get("coatRoughness", 0.08)))
    _set_input_safe(bsdf, ("Transmission Weight", "Transmission"), float(spec.get("transmissionWeight", 0.0)))

    # Subtle micro-noise node reused for realistic surface breakup
    noise = nodes.new("ShaderNodeTexNoise")
    noise.location = (-480, -160)
    links.new(tex_coord.outputs["Object"], noise.inputs["Vector"])

    # Class-specific PBR shading realism
    if pbr_class == "beige_high_gloss_acrylic":
        _set_input_safe(bsdf, ("Roughness",), 0.07)
        _set_input_safe(bsdf, ("Metallic",), 0.02)
        _set_input_safe(bsdf, ("IOR",), 1.49)
        _set_input_safe(bsdf, ("Coat Weight", "Clearcoat"), 0.96)
        _set_input_safe(bsdf, ("Coat Roughness", "Clearcoat Roughness"), 0.03)
        _set_input_safe(bsdf, ("Specular IOR Level", "Specular"), 0.58)

    elif pbr_class == "matte_acrylic":
        _set_input_safe(bsdf, ("Roughness",), 0.56)
        _set_input_safe(bsdf, ("Coat Weight", "Clearcoat"), 0.04)
        noise.inputs["Scale"].default_value = 180.0
        ramp = nodes.new("ShaderNodeValToRGB")
        ramp.location = (-200, -160)
        ramp.color_ramp.elements[0].color = (0.50, 0.50, 0.50, 1.0)
        ramp.color_ramp.elements[1].color = (0.62, 0.62, 0.62, 1.0)
        links.new(noise.outputs["Fac"], ramp.inputs["Fac"])
        links.new(ramp.outputs["Color"], bsdf.inputs["Roughness"])

    elif pbr_class == "pu":
        _set_input_safe(bsdf, ("Roughness",), 0.36)
        _set_input_safe(bsdf, ("Coat Weight", "Clearcoat"), 0.16)
        _set_input_safe(bsdf, ("Coat Roughness", "Clearcoat Roughness"), 0.28)

    elif pbr_class == "laminate":
        _set_input_safe(bsdf, ("Roughness",), 0.52)
        _set_input_safe(bsdf, ("Coat Weight", "Clearcoat"), 0.04)
        if pattern == "terrazzo_tile":
            voronoi = nodes.new("ShaderNodeTexVoronoi")
            voronoi.location = (-480, 140)
            voronoi.inputs["Scale"].default_value = 34.0
            links.new(tex_coord.outputs["Object"], voronoi.inputs["Vector"])
            mix = nodes.new("ShaderNodeMix")
            mix.data_type = "RGBA"
            mix.location = (-120, 140)
            fac_sock = _find_input_socket(mix, "Factor", "VALUE")
            a_sock = _find_input_socket(mix, "A", "RGBA")
            b_sock = _find_input_socket(mix, "B", "RGBA")
            res_sock = _find_output_socket(mix, "Result", "RGBA")
            if fac_sock is not None:
                fac_sock.default_value = 0.25
                links.new(voronoi.outputs["Distance"], fac_sock)
            if a_sock is not None:
                a_sock.default_value = primary_rgba
            if b_sock is not None:
                b_sock.default_value = secondary_rgba
            if res_sock is not None:
                links.new(res_sock, bsdf.inputs["Base Color"])
        elif pattern == "matte_plaster":
            noise.inputs["Scale"].default_value = 28.0
            bump = nodes.new("ShaderNodeBump")
            bump.location = (-80, -240)
            bump.inputs["Strength"].default_value = 0.04
            links.new(noise.outputs["Fac"], bump.inputs["Height"])
            links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    elif pbr_class in ("veneer", "woodgrain"):
        mapping = nodes.new("ShaderNodeMapping")
        mapping.location = (-620, 160)
        mapping.inputs["Scale"].default_value = (1.5, 1.5, 12.0 if pbr_class == "veneer" else 9.0)
        links.new(tex_coord.outputs["Object"], mapping.inputs["Vector"])

        wave = nodes.new("ShaderNodeTexWave")
        wave.location = (-400, 160)
        wave.wave_type = "BANDS"
        wave.bands_direction = "X"
        wave.wave_profile = "SIN"
        wave.inputs["Scale"].default_value = 6.5
        wave.inputs["Distortion"].default_value = 7.2
        wave.inputs["Detail"].default_value = 4.5
        links.new(mapping.outputs["Vector"], wave.inputs["Vector"])

        mix = nodes.new("ShaderNodeMix")
        mix.data_type = "RGBA"
        mix.location = (-120, 160)
        fac_sock = _find_input_socket(mix, "Factor", "VALUE")
        a_sock = _find_input_socket(mix, "A", "RGBA")
        b_sock = _find_input_socket(mix, "B", "RGBA")
        res_sock = _find_output_socket(mix, "Result", "RGBA")
        if a_sock is not None:
            a_sock.default_value = primary_rgba
        if b_sock is not None:
            b_sock.default_value = secondary_rgba
        if fac_sock is not None:
            links.new(wave.outputs["Fac"], fac_sock)
        if res_sock is not None:
            links.new(res_sock, bsdf.inputs["Base Color"])

        bump = nodes.new("ShaderNodeBump")
        bump.location = (-80, -200)
        bump.inputs["Strength"].default_value = 0.06 if pbr_class == "woodgrain" else 0.03
        links.new(wave.outputs["Fac"], bump.inputs["Height"])
        links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

        _set_input_safe(bsdf, ("Roughness",), 0.44 if pbr_class == "veneer" else 0.54)
        _set_input_safe(bsdf, ("Coat Weight", "Clearcoat"), 0.22 if pbr_class == "veneer" else 0.08)

    elif pbr_class in ("quartz", "marble"):
        noise.inputs["Scale"].default_value = 3.2 if pbr_class == "marble" else 14.0
        noise.inputs["Detail"].default_value = 8.0
        noise.inputs["Roughness"].default_value = 0.62

        wave = nodes.new("ShaderNodeTexWave")
        wave.location = (-420, 140)
        wave.inputs["Scale"].default_value = 1.8 if pbr_class == "marble" else 4.2
        wave.inputs["Distortion"].default_value = 9.0 if pbr_class == "marble" else 3.5
        wave.inputs["Detail"].default_value = 6.0
        links.new(tex_coord.outputs["Object"], wave.inputs["Vector"])

        vein_ramp = nodes.new("ShaderNodeValToRGB")
        vein_ramp.location = (-200, 140)
        vein_ramp.color_ramp.elements[0].position = 0.0
        vein_ramp.color_ramp.elements[0].color = primary_rgba
        vein_ramp.color_ramp.elements[1].position = 0.88 if pbr_class == "quartz" else 0.72
        vein_ramp.color_ramp.elements[1].color = secondary_rgba
        links.new(wave.outputs["Fac"], vein_ramp.inputs["Fac"])
        links.new(vein_ramp.outputs["Color"], bsdf.inputs["Base Color"])

        _set_input_safe(bsdf, ("Roughness",), 0.13)
        _set_input_safe(bsdf, ("IOR",), 1.54 if pbr_class == "quartz" else 1.50)
        _set_input_safe(bsdf, ("Coat Weight", "Clearcoat"), 0.75)
        _set_input_safe(bsdf, ("Coat Roughness", "Clearcoat Roughness"), 0.06)

    elif pbr_class == "glass":
        _set_input_safe(bsdf, ("Roughness",), 0.05)
        _set_input_safe(bsdf, ("Metallic",), 0.0)
        _set_input_safe(bsdf, ("IOR",), 1.52)
        _set_input_safe(bsdf, ("Transmission Weight", "Transmission"), 0.84)
        _set_input_safe(bsdf, ("Coat Weight", "Clearcoat"), 0.85)
        if pattern == "fluted_glass":
            wave = nodes.new("ShaderNodeTexWave")
            wave.location = (-360, -180)
            wave.bands_direction = "X"
            wave.inputs["Scale"].default_value = 32.0
            links.new(tex_coord.outputs["Object"], wave.inputs["Vector"])
            bump = nodes.new("ShaderNodeBump")
            bump.location = (-80, -200)
            bump.inputs["Strength"].default_value = 0.25
            links.new(wave.outputs["Fac"], bump.inputs["Height"])
            links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    elif pbr_class in ("aluminium", "stainless_steel", "chrome", "brass"):
        _set_input_safe(bsdf, ("Metallic",), 0.96 if pbr_class == "chrome" else 0.92)
        if pbr_class == "chrome":
            _set_input_safe(bsdf, ("Roughness",), 0.04)
            _set_input_safe(bsdf, ("Anisotropic",), 0.05)
        elif pbr_class == "stainless_steel":
            _set_input_safe(bsdf, ("Roughness",), 0.24)
            _set_input_safe(bsdf, ("Anisotropic",), 0.45)
        elif pbr_class == "aluminium":
            _set_input_safe(bsdf, ("Roughness",), float(spec.get("roughness", 0.26)))
            _set_input_safe(bsdf, ("Anisotropic",), 0.35)
        elif pbr_class == "brass":
            _set_input_safe(bsdf, ("Roughness",), 0.26)
            _set_input_safe(bsdf, ("Anisotropic",), 0.30)


BUILTIN_FALLBACK_SPECS: Dict[str, Dict[str, Any]] = {
    "builtin_appliance_steel": {
        "pbrClass": "stainless_steel",
        "baseColorHex": "#2c323b",
        "roughness": 0.28,
        "metallic": 0.82,
    },
    "builtin_glass_dark": {
        "pbrClass": "glass",
        "baseColorHex": "#11161d",
        "roughness": 0.06,
        "coatWeight": 0.95,
        "transmissionWeight": 0.55,
    },
    "builtin_accent_amber": {
        "pbrClass": "brass",
        "baseColorHex": "#c8a35a",
        "roughness": 0.30,
        "metallic": 0.88,
    },
}


def apply_pbr_materials(manifest: Dict[str, Any]) -> int:
    """Upgrades imported GLB materials to full Cycles PBR node trees using manifest specs."""
    mat_specs: Dict[str, Dict[str, Any]] = manifest.get("materials", {})
    converted = 0

    for mat in bpy.data.materials:
        mat_name = mat.name
        # Strip Blender's .001 deduplication suffix when matching manifest material IDs
        base_id = mat_name.split(".")[0]
        spec = mat_specs.get(mat_name) or mat_specs.get(base_id) or BUILTIN_FALLBACK_SPECS.get(base_id)

        if not spec:
            # Try substring match against known materialIds
            for mid, cand in mat_specs.items():
                if base_id == mid or mid in mat_name:
                    spec = cand
                    break

        if spec:
            _build_cycles_shader(mat, spec)
            converted += 1

    return converted
