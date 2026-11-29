from __future__ import annotations

import math
from pathlib import Path
from typing import List, Optional, Tuple

import bpy
from mathutils import Vector

PROJECT_ROOT = Path(__file__).resolve().parent
REFERENCE_IMAGE_PATH = PROJECT_ROOT / "assets" / "ref" / "sphere_198x_ref.png"
OUT_GLB_PATH = PROJECT_ROOT / "assets" / "models" / "orbital_deck.glb"

INNER_RADIUS = 6.2
OUTER_RADIUS = 10.4
DECK_THICKNESS = 0.65
SEGMENTS = 48
MAX_TRIS = 30_000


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
    fallback: Tuple[float, float, float, float] = (0.16, 0.18, 0.22, 1.0),
) -> Tuple[float, float, float, float]:
    if img is None or img.size[0] == 0 or img.size[1] == 0 or not img.pixels:
        return fallback
    w, h = img.size[0], img.size[1]
    px = min(max(int(u * (w - 1)), 0), w - 1)
    py = min(max(int(v * (h - 1)), 0), h - 1)
    idx = (py * w + px) * 4
    if idx + 3 >= len(img.pixels):
        return fallback
    rgba = tuple(float(img.pixels[idx + i]) for i in range(4))
    return rgba if all(math.isfinite(c) for c in rgba) else fallback


def build_ring_deck_mesh(name: str = "OrbitalDeck") -> bpy.types.Object:
    mesh = bpy.data.meshes.new(f"{name}_Mesh")
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)

    verts: List[Tuple[float, float, float]] = []
    faces: List[Tuple[int, ...]] = []

    for i in range(SEGMENTS):
        ang = (2.0 * math.pi * i) / SEGMENTS
        ca, sa = math.cos(ang), math.sin(ang)
        verts.append((INNER_RADIUS * ca, INNER_RADIUS * sa, 0.0))
        verts.append((OUTER_RADIUS * ca, OUTER_RADIUS * sa, 0.0))
        verts.append((INNER_RADIUS * ca, INNER_RADIUS * sa, -DECK_THICKNESS))
        verts.append((OUTER_RADIUS * ca, OUTER_RADIUS * sa, -DECK_THICKNESS))

    for i in range(SEGMENTS):
        nxt = (i + 1) % SEGMENTS
        b0, b1 = i * 4, nxt * 4
        t_in_a, t_out_a, bot_in_a, bot_out_a = b0, b0 + 1, b0 + 2, b0 + 3
        t_in_b, t_out_b, bot_in_b, bot_out_b = b1, b1 + 1, b1 + 2, b1 + 3

        faces.append((t_in_a, t_out_a, t_out_b, t_in_b))
        faces.append((bot_in_b, bot_out_b, bot_out_a, bot_in_a))
        faces.append((t_out_a, bot_out_a, bot_out_b, t_out_b))
        faces.append((bot_in_a, t_in_a, t_in_b, bot_in_b))

    mesh.from_pydata(verts, [], faces)
    mesh.update()

    bbox = [Vector(c) for c in obj.bound_box]
    max_z = max(c.z for c in bbox)
    for v in mesh.vertices:
        v.co.z -= max_z
    mesh.update()
    return obj


def attach_deck_materials_and_outline(
    obj: bpy.types.Object,
    ref_img: Optional[bpy.types.Image],
) -> None:
    deck_color = sample_reference_color(ref_img, 0.35, 0.25, (0.16, 0.18, 0.22, 1.0))

    mat_deck = bpy.data.materials.new("Mat_OrbitalDeck_Steel")
    mat_deck.use_nodes = True
    nodes, links = mat_deck.node_tree.nodes, mat_deck.node_tree.links
    nodes.clear()

    out = nodes.new("ShaderNodeOutputMaterial")
    bsdf = nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = 0.55

    ao = nodes.new("ShaderNodeAmbientOcclusion")
    ao.samples = 8
    ramp = nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.interpolation = "CONSTANT"
    ramp.color_ramp.elements[0].position = 0.35
    ramp.color_ramp.elements[0].color = (0.4, 0.4, 0.4, 1.0)
    ramp.color_ramp.elements[1].position = 0.75
    ramp.color_ramp.elements[1].color = (1.0, 1.0, 1.0, 1.0)

    mix_ao = nodes.new("ShaderNodeMixRGB")
    mix_ao.blend_type = "MULTIPLY"
    mix_ao.inputs["Fac"].default_value = 0.7

    if ref_img is not None:
        tex_coord = nodes.new("ShaderNodeTexCoord")
        tex_img = nodes.new("ShaderNodeTexImage")
        tex_img.image = ref_img
        mix_ref = nodes.new("ShaderNodeMixRGB")
        mix_ref.blend_type = "MIX"
        mix_ref.inputs["Fac"].default_value = 0.2
        mix_ref.inputs["Color1"].default_value = deck_color
        links.new(tex_coord.outputs["Generated"], tex_img.inputs["Vector"])
        links.new(tex_img.outputs["Color"], mix_ref.inputs["Color2"])
        links.new(mix_ref.outputs["Color"], mix_ao.inputs["Color1"])
    else:
        mix_ao.inputs["Color1"].default_value = deck_color

    links.new(ao.outputs["AO"], ramp.inputs["Fac"])
    links.new(ramp.outputs["Color"], mix_ao.inputs["Color2"])
    links.new(mix_ao.outputs["Color"], bsdf.inputs["Base Color"])
    links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    mat_outline = bpy.data.materials.new("Mat_Deck_Outline")
    mat_outline.use_nodes = True
    o_nodes = mat_outline.node_tree.nodes
    o_nodes.clear()
    o_out = o_nodes.new("ShaderNodeOutputMaterial")
    o_bsdf = o_nodes.new("ShaderNodeBsdfPrincipled")
    o_bsdf.inputs["Base Color"].default_value = (0.02, 0.025, 0.035, 1.0)
    mat_outline.node_tree.links.new(o_bsdf.outputs["BSDF"], o_out.inputs["Surface"])

    obj.data.materials.clear()
    obj.data.materials.append(mat_deck)
    obj.data.materials.append(mat_outline)

    mod = obj.modifiers.new("Deck_Outline", type="SOLIDIFY")
    mod.thickness = -0.015
    mod.offset = 1.0
    mod.use_flip_normals = True
    mod.material_offset = 1
    mod.material_offset_rim = 1


def verify_and_export(obj: bpy.types.Object, out_path: Path) -> None:
    tris = sum(max(0, len(p.vertices) - 2) for p in obj.data.polygons)
    non_finite = any(
        not (math.isfinite(v.co.x) and math.isfinite(v.co.y) and math.isfinite(v.co.z))
        for v in obj.data.vertices
    )
    bbox = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
    dims = (
        max(c.x for c in bbox) - min(c.x for c in bbox),
        max(c.y for c in bbox) - min(c.y for c in bbox),
        max(c.z for c in bbox) - min(c.z for c in bbox),
    )
    assert not non_finite, "NaN/Inf found in deck vertices"
    assert tris <= MAX_TRIS, f"Triangle limit exceeded: {tris} > {MAX_TRIS}"

    out_path.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=str(out_path),
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_yup=True,
    )
    print(f"[OK] Exported {out_path.name}: tris={tris}, dims={[round(d, 2) for d in dims]}")


if __name__ == "__main__":
    clear_scene()
    ref = load_reference_image(REFERENCE_IMAGE_PATH)
    deck = build_ring_deck_mesh()
    attach_deck_materials_and_outline(deck, ref)
    verify_and_export(deck, OUT_GLB_PATH)