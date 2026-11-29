from __future__ import annotations

import math
import os
from dataclasses import dataclass
from pathlib import Path
from typing import Dict, Iterable, List, Optional, Tuple

import bpy
from mathutils import Vector

# ==============================================================================
# CONFIG
# ==============================================================================

PROJECT_ROOT = Path(__file__).resolve().parent
REFERENCE_IMAGE_PATH = PROJECT_ROOT / "assets" / "ref" / "sphere_198x_ref.png"
RAW_MODELS_DIR = PROJECT_ROOT / "assets" / "models" / "raw"
OUT_MODELS_DIR = PROJECT_ROOT / "assets" / "models"

MAX_TRIS_PER_ASSET = 25_000
MAX_DIMENSION_METERS = 60.0

TURRET_PALETTE: Dict[str, Tuple[float, float, float, float]] = {
    "emp": (0.08, 0.88, 1.00, 1.0),
    "plasma": (1.00, 0.36, 0.08, 1.0),
    "autocannon": (1.00, 0.82, 0.12, 1.0),
}

GUNMETAL_COLOR = (0.11, 0.13, 0.17, 1.0)
SHIELD_CYAN_COLOR = (0.10, 0.92, 1.00, 1.0)
OUTLINE_DARK_COLOR = (0.02, 0.025, 0.035, 1.0)


@dataclass
class VerificationReport:
    asset_name: str
    triangle_count: int
    dimensions: Tuple[float, float, float]
    has_non_finite: bool
    warnings: List[str]

    @property
    def passed(self) -> bool:
        return (
            not self.has_non_finite
            and self.triangle_count <= MAX_TRIS_PER_ASSET
            and max(self.dimensions) <= MAX_DIMENSION_METERS
        )


# ==============================================================================
# SCENE UTILS AND REFERENCE SAMPLING
# ==============================================================================

def clear_scene() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)


def load_reference_image(path: Path) -> Optional[bpy.types.Image]:
    if not path.exists():
        return None
    img = bpy.data.images.load(str(path), check_existing=True)
    try:
        img.pack()
    except Exception:
        pass
    return img


def sample_reference_color(
    img: Optional[bpy.types.Image],
    u: float,
    v: float,
    fallback: Tuple[float, float, float, float] = GUNMETAL_COLOR,
) -> Tuple[float, float, float, float]:
    if img is None or img.size[0] == 0 or img.size[1] == 0:
        return fallback
    width, height = img.size[0], img.size[1]
    pixels = img.pixels
    if not pixels:
        return fallback

    px = min(max(int(u * (width - 1)), 0), width - 1)
    py = min(max(int(v * (height - 1)), 0), height - 1)
    idx = (py * width + px) * 4

    if idx + 3 >= len(pixels):
        return fallback

    r = float(pixels[idx])
    g = float(pixels[idx + 1])
    b = float(pixels[idx + 2])
    a = float(pixels[idx + 3])
    if not (math.isfinite(r) and math.isfinite(g) and math.isfinite(b) and math.isfinite(a)):
        return fallback
    return (r, g, b, a)


def apply_scale_and_pivot(
    obj: bpy.types.Object,
    pivot_mode: str = "ORIGIN",
    target_size: Optional[float] = None,
) -> None:
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)

    if target_size is not None:
        max_dim = max(obj.dimensions)
        if max_dim > 1e-6:
            scale_factor = target_size / max_dim
            obj.scale = (scale_factor, scale_factor, scale_factor)
            bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)

    if pivot_mode == "ORIGIN":
        bbox_corners = [obj.matrix_world @ Vector(corner) for corner in obj.bound_box]
        center = sum(bbox_corners, Vector()) / 8.0
        for v in obj.data.vertices:
            v.co -= center
        obj.location = (0.0, 0.0, 0.0)
    elif pivot_mode == "FLOOR_ZERO":
        bbox_corners = [obj.matrix_world @ Vector(corner) for corner in obj.bound_box]
        min_x = min(c.x for c in bbox_corners)
        max_x = max(c.x for c in bbox_corners)
        min_y = min(c.y for c in bbox_corners)
        max_y = max(c.y for c in bbox_corners)
        min_z = min(c.z for c in bbox_corners)

        cx = 0.5 * (min_x + max_x)
        cy = 0.5 * (min_y + max_y)
        offset = Vector((cx, cy, min_z))
        for v in obj.data.vertices:
            v.co -= offset
        obj.location = (0.0, 0.0, 0.0)

    obj.data.update()
    obj.select_set(False)


# ==============================================================================
# MATERIALS (1980s CEL/AO + TEX IMAGE + INVERTED OUTLINE)
# ==============================================================================

def build_cel_material(
    name: str,
    base_color: Tuple[float, float, float, float],
    ref_img: Optional[bpy.types.Image],
    emission_color: Tuple[float, float, float, float] = (0.0, 0.0, 0.0, 1.0),
    emission_strength: float = 0.0,
    use_ref_texture: bool = True,
) -> bpy.types.Material:
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    nodes.clear()

    out = nodes.new("ShaderNodeOutputMaterial")
    out.location = (600, 0)

    bsdf = nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (260, 0)
    bsdf.inputs["Roughness"].default_value = 0.45
    if "Emission Strength" in bsdf.inputs:
        bsdf.inputs["Emission"].default_value = emission_color
        bsdf.inputs["Emission Strength"].default_value = emission_strength

    ao = nodes.new("ShaderNodeAmbientOcclusion")
    ao.location = (-420, 180)
    ao.samples = 8
    ao.inputs["Distance"].default_value = 0.4

    ramp = nodes.new("ShaderNodeValToRGB")
    ramp.location = (-160, 180)
    ramp.color_ramp.interpolation = "CONSTANT"
    ramp.color_ramp.elements[0].position = 0.35
    ramp.color_ramp.elements[0].color = (0.45, 0.45, 0.45, 1.0)
    ramp.color_ramp.elements[1].position = 0.75
    ramp.color_ramp.elements[1].color = (1.0, 1.0, 1.0, 1.0)

    mix_shade = nodes.new("ShaderNodeMixRGB")
    mix_shade.blend_type = "MULTIPLY"
    mix_shade.inputs["Fac"].default_value = 0.65
    mix_shade.location = (60, 120)

    if use_ref_texture and ref_img is not None:
        tex_coord = nodes.new("ShaderNodeTexCoord")
        tex_coord.location = (-680, -120)

        tex_img = nodes.new("ShaderNodeTexImage")
        tex_img.location = (-420, -120)
        tex_img.image = ref_img

        mix_ref = nodes.new("ShaderNodeMixRGB")
        mix_ref.blend_type = "MIX"
        mix_ref.inputs["Fac"].default_value = 0.25
        mix_ref.location = (-160, -120)
        mix_ref.inputs["Color1"].default_value = base_color

        links.new(tex_coord.outputs["UV"], tex_img.inputs["Vector"])
        links.new(tex_img.outputs["Color"], mix_ref.inputs["Color2"])
        links.new(mix_ref.outputs["Color"], mix_shade.inputs["Color1"])
    else:
        mix_shade.inputs["Color1"].default_value = base_color

    links.new(ao.outputs["AO"], ramp.inputs["Fac"])
    links.new(ramp.outputs["Color"], mix_shade.inputs["Color2"])
    links.new(mix_shade.outputs["Color"], bsdf.inputs["Base Color"])
    links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    return mat


def build_outline_material(name: str = "Mat_1980s_Outline") -> bpy.types.Material:
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    nodes.clear()

    out = nodes.new("ShaderNodeOutputMaterial")
    out.location = (300, 0)

    bsdf = nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (0, 0)
    bsdf.inputs["Base Color"].default_value = OUTLINE_DARK_COLOR
    bsdf.inputs["Roughness"].default_value = 0.9

    mat.node_tree.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def attach_outline_shell(
    obj: bpy.types.Object,
    outline_mat: bpy.types.Material,
    thickness: float = -0.015,
) -> None:
    if obj.type != "MESH":
        return

    if outline_mat.name not in [m.name for m in obj.data.materials]:
        obj.data.materials.append(outline_mat)
    outline_idx = len(obj.data.materials) - 1

    mod = obj.modifiers.new(name="Outline_Solidify", type="SOLIDIFY")
    mod.thickness = thickness
    mod.offset = 1.0
    mod.use_flip_normals = True
    mod.material_offset = outline_idx
    mod.material_offset_rim = outline_idx


# ==============================================================================
# MESH GENERATION / IMPORT
# ==============================================================================

def try_import_raw_glb(raw_path: Path) -> Optional[bpy.types.Object]:
    if not raw_path.exists():
        return None
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(raw_path))
    imported = [o for o in bpy.data.objects if o not in before and o.type == "MESH"]
    if not imported:
        return None
    if len(imported) == 1:
        return imported[0]
    bpy.context.view_layer.objects.active = imported[0]
    for o in imported:
        o.select_set(True)
    bpy.ops.object.join()
    joined = bpy.context.active_object
    for o in bpy.data.objects:
        o.select_set(False)
    return joined


def build_boss_sphere(ref_img: Optional[bpy.types.Image], outline_mat: bpy.types.Material) -> bpy.types.Object:
    obj = try_import_raw_glb(RAW_MODELS_DIR / "boss_sphere_raw.glb")
    if obj is None:
        bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=20, radius=3.5, location=(0, 0, 0))
        obj = bpy.context.active_object
        obj.name = "BossSphere"

    apply_scale_and_pivot(obj, pivot_mode="ORIGIN", target_size=7.0)

    gunmetal_sample = sample_reference_color(ref_img, 0.2, 0.5, GUNMETAL_COLOR)
    core_sample = sample_reference_color(ref_img, 0.5, 0.5, (1.0, 0.55, 0.15, 1.0))

    main_mat = build_cel_material(
        name="Mat_BossSphere_Armor",
        base_color=gunmetal_sample,
        ref_img=ref_img,
        emission_color=core_sample,
        emission_strength=1.2,
    )
    obj.data.materials.clear()
    obj.data.materials.append(main_mat)
    attach_outline_shell(obj, outline_mat, thickness=-0.025)
    return obj


def build_turret(
    turret_type: str,
    ref_img: Optional[bpy.types.Image],
    outline_mat: bpy.types.Material,
) -> bpy.types.Object:
    obj = try_import_raw_glb(RAW_MODELS_DIR / "turret_raw.glb")
    if obj is None:
        bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.65, depth=1.2, location=(0, 0, 0.6))
        obj = bpy.context.active_object

    obj.name = f"Turret_{turret_type.capitalize()}"
    apply_scale_and_pivot(obj, pivot_mode="FLOOR_ZERO", target_size=1.8)

    accent = TURRET_PALETTE.get(turret_type, TURRET_PALETTE["emp"])
    mat = build_cel_material(
        name=f"Mat_Turret_{turret_type}",
        base_color=accent,
        ref_img=ref_img,
        emission_color=accent,
        emission_strength=0.8,
    )
    obj.data.materials.clear()
    obj.data.materials.append(mat)
    attach_outline_shell(obj, outline_mat, thickness=-0.012)
    return obj


# ==============================================================================
# SDK7 VERIFICATION AND EXPORT
# ==============================================================================

def verify_for_sdk7(obj: bpy.types.Object, floor_expected: bool = False) -> VerificationReport:
    warnings: List[str] = []
    has_non_finite = False
    total_tris = 0

    meshes: List[bpy.types.Mesh] = []
    if obj.type == "MESH":
        meshes.append(obj.data)
    for child in obj.children_recursive:
        if child.type == "MESH":
            meshes.append(child.data)

    for m in meshes:
        for v in m.vertices:
            if not (math.isfinite(v.co.x) and math.isfinite(v.co.y) and math.isfinite(v.co.z)):
                has_non_finite = True
                break
        total_tris += sum(max(0, len(p.vertices) - 2) for p in m.polygons)

    if has_non_finite:
        warnings.append("Non-finite vertex coordinates detected.")

    if total_tris > MAX_TRIS_PER_ASSET:
        warnings.append(f"Triangle limit exceeded: {total_tris} > {MAX_TRIS_PER_ASSET}.")

    bbox = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
    dims = (
        max(c.x for c in bbox) - min(c.x for c in bbox),
        max(c.y for c in bbox) - min(c.y for c in bbox),
        max(c.z for c in bbox) - min(c.z for c in bbox),
    )
    if max(dims) > MAX_DIMENSION_METERS:
        warnings.append(f"Large asset dimensions: {[round(d, 2) for d in dims]} m.")

    if floor_expected:
        min_z = min(c.z for c in bbox)
        if abs(min_z) > 1e-3:
            warnings.append(f"Floor plane is not at Z=0 (min_z={min_z:.4f}).")

    return VerificationReport(
        asset_name=obj.name,
        triangle_count=total_tris,
        dimensions=dims,
        has_non_finite=has_non_finite,
        warnings=warnings,
    )


def export_glb(obj: bpy.types.Object, out_path: Path) -> None:
    out_path.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    for child in obj.children_recursive:
        child.select_set(True)

    bpy.ops.export_scene.gltf(
        filepath=str(out_path),
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_yup=True,
    )


def run_pipeline(assets_to_build: Iterable[str] = ("boss_sphere", "turrets")) -> List[VerificationReport]:
    clear_scene()
    ref_img = load_reference_image(REFERENCE_IMAGE_PATH)
    outline_mat = build_outline_material()
    reports: List[VerificationReport] = []

    selected = set(assets_to_build)

    if "boss_sphere" in selected:
        boss = build_boss_sphere(ref_img, outline_mat)
        rep = verify_for_sdk7(boss, floor_expected=False)
        reports.append(rep)
        if rep.passed:
            export_glb(boss, OUT_MODELS_DIR / "boss_sphere.glb")

    if "turrets" in selected:
        for t_type in TURRET_PALETTE.keys():
            turret = build_turret(t_type, ref_img, outline_mat)
            rep = verify_for_sdk7(turret, floor_expected=True)
            reports.append(rep)
            if rep.passed:
                export_glb(turret, OUT_MODELS_DIR / f"turret_{t_type}.glb")

    return reports


if __name__ == "__main__":
    results = run_pipeline()
    for r in results:
        status = "OK" if r.passed else "FAIL"
        print(
            f"[{status}] {r.asset_name}: tris={r.triangle_count}, "
            f"dims={[round(x, 2) for x in r.dimensions]}, warnings={r.warnings}"
        )
