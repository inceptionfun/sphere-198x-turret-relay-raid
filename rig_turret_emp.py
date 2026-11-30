from __future__ import annotations

import math
from pathlib import Path
from typing import Dict, List, Optional, Tuple

import bpy
from mathutils import Vector

PROJECT_ROOT = Path(__file__).resolve().parent
RAW_GLB_PATH = PROJECT_ROOT / "ref" / "white_mesh" / "white_mesh.glb"
OUT_GLB_PATH = PROJECT_ROOT / "assets" / "models" / "turret_emp_rigged.glb"
OUT_BASE_PATH = PROJECT_ROOT / "assets" / "models" / "turret_emp_base.glb"
OUT_YAW_PATH = PROJECT_ROOT / "assets" / "models" / "turret_emp_yaw.glb"
OUT_PITCH_PATH = PROJECT_ROOT / "assets" / "models" / "turret_emp_pitch.glb"

TARGET_MAX_TRIS = 2200
TARGET_HEIGHT_METERS = 1.8

# оли высоты турели (от 0.0 на полу до 1.0 в верхней точке) для разделения узлов
BASE_MAX_Z_RATIO = 0.28   # еподвижное основание (пивот на полу Z=0)
YAW_MAX_Z_RATIO = 0.62    # оворотная башня (пивот на оси вращения по Y)
# сё, что выше YAW_MAX_Z_RATIO, уходит в Turret_Pitch (наклон ствола/блока)

EMISSIVE_COLOR: Tuple[float, float, float, float] = (0.15, 0.92, 1.0, 1.0)
EMISSIVE_STRENGTH = 2.4
BRIGHTNESS_THRESHOLD = 0.72


def clear_scene() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)


def import_glb(filepath: Path) -> List[bpy.types.Object]:
    if not filepath.exists():
        raise FileNotFoundError(f"е найден входной файл: {filepath}")
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(filepath))
    after = set(bpy.data.objects)
    imported = [obj for obj in (after - before) if obj.type == "MESH"]
    if not imported:
        raise RuntimeError(f" файле {filepath} нет меш-объектов")
    return imported


def count_tris(obj: bpy.types.Object) -> int:
    return sum(max(0, len(p.vertices) - 2) for p in obj.data.polygons)


def join_and_clean_meshes(meshes: List[bpy.types.Object], name: str = "Turret_Source") -> bpy.types.Object:
    bpy.ops.object.select_all(action="DESELECT")
    for obj in meshes:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    if len(meshes) > 1:
        bpy.ops.object.join()

    obj = bpy.context.active_object
    obj.name = name
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)

    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.remove_doubles(threshold=0.0005)
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode="OBJECT")
    return obj


def decimate_to_budget(obj: bpy.types.Object, max_tris: int) -> None:
    current_tris = count_tris(obj)
    if current_tris <= max_tris or current_tris == 0:
        return
    # The source can be ~500k tris; do not clamp the ratio too high or the
    # resulting mesh will still be far above the DCL budget.
    ratio = max(0.0001, min(0.99, (max_tris / current_tris) * 0.96))
    mod = obj.modifiers.new(name="DCL_Decimate", type="DECIMATE")
    mod.decimate_type = "COLLAPSE"
    mod.ratio = ratio
    mod.use_collapse_triangulate = True
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=mod.name)


def normalize_source_scale_and_floor(obj: bpy.types.Object, target_height: float) -> None:
    bbox = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
    min_z, max_z = min(c.z for c in bbox), max(c.z for c in bbox)

    height = max_z - min_z
    if height > 1e-5 and target_height > 0:
        scale_factor = target_height / height
        obj.scale = obj.scale * scale_factor
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)

    bbox = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
    center_x = 0.5 * (min(c.x for c in bbox) + max(c.x for c in bbox))
    center_y = 0.5 * (min(c.y for c in bbox) + max(c.y for c in bbox))
    min_z = min(c.z for c in bbox)

    obj.location += Vector((-center_x, -center_y, -min_z))
    bpy.ops.object.transform_apply(location=True, rotation=False, scale=False)


def find_source_image(obj: bpy.types.Object) -> Optional[bpy.types.Image]:
    for mat in obj.data.materials:
        if mat and mat.use_nodes and mat.node_tree:
            for node in mat.node_tree.nodes:
                if node.type == "TEX_IMAGE" and node.image is not None:
                    return node.image
    return None


def resize_image_if_needed(img: Optional[bpy.types.Image], max_dim: int = 512) -> Optional[bpy.types.Image]:
    if img is None:
        return None
    w, h = img.size
    if max(w, h) > max_dim and w > 0 and h > 0:
        scale = max_dim / max(w, h)
        img.scale(max(1, int(w * scale)), max(1, int(h * scale)))
    try:
        img.pack()
    except Exception:
        pass
    return img


def build_retro_hull_material(img: Optional[bpy.types.Image], name: str = "Mat_198X_Hull") -> bpy.types.Material:
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    nodes.clear()

    out = nodes.new("ShaderNodeOutputMaterial")
    out.location = (560, 0)

    bsdf = nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (240, 0)
    bsdf.inputs["Roughness"].default_value = 0.85
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.15

    if img is not None:
        tex_coord = nodes.new("ShaderNodeTexCoord")
        tex_coord.location = (-440, 0)

        tex_img = nodes.new("ShaderNodeTexImage")
        tex_img.location = (-160, 0)
        tex_img.image = img

        links.new(tex_coord.outputs["UV"], tex_img.inputs["Vector"])
        links.new(tex_img.outputs["Color"], bsdf.inputs["Base Color"])
    else:
        bsdf.inputs["Base Color"].default_value = (0.14, 0.17, 0.21, 1.0)

    links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def build_emissive_material(name: str = "Mat_198X_Emissive") -> bpy.types.Material:
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    nodes.clear()

    out = nodes.new("ShaderNodeOutputMaterial")
    out.location = (320, 0)

    bsdf = nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (40, 0)
    bsdf.inputs["Base Color"].default_value = EMISSIVE_COLOR
    bsdf.inputs["Roughness"].default_value = 0.25
    if "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = EMISSIVE_COLOR
        bsdf.inputs["Emission Strength"].default_value = EMISSIVE_STRENGTH

    links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def apply_materials_to_object(
    obj: bpy.types.Object,
    img: Optional[bpy.types.Image],
    hull_mat: bpy.types.Material,
    emissive_mat: bpy.types.Material,
    threshold: float = BRIGHTNESS_THRESHOLD,
) -> int:
    obj.data.materials.clear()
    obj.data.materials.append(hull_mat)
    obj.data.materials.append(emissive_mat)

    emissive_faces = 0
    has_img = img is not None and len(img.pixels) > 0 and img.size[0] > 0 and img.size[1] > 0
    has_uv = obj.data.uv_layers.active is not None

    if has_img and has_uv:
        pixels = img.pixels
        w, h = img.size
        uv_layer = obj.data.uv_layers.active.data

        for poly in obj.data.polygons:
            uvs = [uv_layer[loop_idx].uv for loop_idx in poly.loop_indices]
            if not uvs:
                continue
            u = sum(v.x for v in uvs) / len(uvs)
            v = sum(v.y for v in uvs) / len(uvs)
            px = min(w - 1, max(0, int((u % 1.0) * w)))
            py = min(h - 1, max(0, int((v % 1.0) * h)))
            idx = (py * w + px) * 4
            if idx + 2 < len(pixels):
                luma = 0.2126 * pixels[idx] + 0.7152 * pixels[idx + 1] + 0.0722 * pixels[idx + 2]
                if luma >= threshold:
                    poly.material_index = 1
                    emissive_faces += 1
                else:
                    poly.material_index = 0

    for vert in obj.data.vertices:
        if not (math.isfinite(vert.co.x) and math.isfinite(vert.co.y) and math.isfinite(vert.co.z)):
            vert.co = Vector((0.0, 0.0, 0.0))

    return emissive_faces


def create_part_from_faces(
    source_obj: bpy.types.Object,
    part_name: str,
    face_indices: List[int],
    pivot_world: Vector,
) -> bpy.types.Object:
    mesh_copy = source_obj.data.copy()
    mesh_copy.name = f"{part_name}_Mesh"
    part_obj = bpy.data.objects.new(part_name, mesh_copy)
    bpy.context.collection.objects.link(part_obj)

    target_set = set(face_indices)
    bpy.context.view_layer.objects.active = part_obj
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_mode(type="FACE")
    bpy.ops.mesh.select_all(action="DESELECT")
    bpy.ops.object.mode_set(mode="OBJECT")

    for poly in part_obj.data.polygons:
        if poly.index not in target_set:
            poly.select = True

    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.delete(type="FACE")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode="OBJECT")

    # станавливаем пивот части в заданную мировую точку без сдвига геометрии
    part_obj.location = pivot_world
    for v in part_obj.data.vertices:
        v.co = v.co - pivot_world

    return part_obj


def split_turret_into_3_nodes(source_obj: bpy.types.Object) -> Tuple[bpy.types.Object, bpy.types.Object, bpy.types.Object]:
    bbox = [source_obj.matrix_world @ Vector(c) for c in source_obj.bound_box]
    min_x = min(c.x for c in bbox)
    max_x = max(c.x for c in bbox)
    min_y = min(c.y for c in bbox)
    max_y = max(c.y for c in bbox)
    min_z = min(c.z for c in bbox)
    max_z = max(c.z for c in bbox)

    height = max(1e-4, max_z - min_z)
    z_base_cut = min_z + height * BASE_MAX_Z_RATIO
    z_yaw_cut = min_z + height * YAW_MAX_Z_RATIO

    cx = 0.5 * (min_x + max_x)
    cy = 0.5 * (min_y + max_y)

    base_faces: List[int] = []
    yaw_faces: List[int] = []
    pitch_faces: List[int] = []

    verts = source_obj.data.vertices
    for poly in source_obj.data.polygons:
        pts = [source_obj.matrix_world @ verts[idx].co for idx in poly.vertices]
        avg_z = sum(p.z for p in pts) / len(pts)
        if avg_z <= z_base_cut:
            base_faces.append(poly.index)
        elif avg_z <= z_yaw_cut:
            yaw_faces.append(poly.index)
        else:
            pitch_faces.append(poly.index)

    if not yaw_faces and pitch_faces:
        mid = max(1, len(pitch_faces) // 2)
        yaw_faces, pitch_faces = pitch_faces[:mid], pitch_faces[mid:]
    if not base_faces and yaw_faces:
        mid = max(1, len(yaw_faces) // 4)
        base_faces, yaw_faces = yaw_faces[:mid], yaw_faces[mid:]

    base_pivot = Vector((cx, cy, min_z))
    yaw_pivot = Vector((cx, cy, z_base_cut))
    pitch_pivot = Vector((cx, cy, z_yaw_cut))

    base_obj = create_part_from_faces(source_obj, "Turret_Base", base_faces, base_pivot)
    yaw_obj = create_part_from_faces(source_obj, "Turret_Yaw", yaw_faces, yaw_pivot)
    pitch_obj = create_part_from_faces(source_obj, "Turret_Pitch", pitch_faces, pitch_pivot)

    yaw_obj.parent = base_obj
    yaw_obj.matrix_parent_inverse = base_obj.matrix_world.inverted()

    pitch_obj.parent = yaw_obj
    pitch_obj.matrix_parent_inverse = yaw_obj.matrix_world.inverted()

    bpy.data.objects.remove(source_obj, do_unlink=True)
    return base_obj, yaw_obj, pitch_obj


def export_individual_part(part: bpy.types.Object, out_path: Path) -> None:
    clone = part.copy()
    clone.data = part.data.copy()
    bpy.context.collection.objects.link(clone)
    clone.parent = None
    clone.location = Vector((0.0, 0.0, 0.0))
    clone.rotation_euler = (0.0, 0.0, 0.0)
    clone.scale = (1.0, 1.0, 1.0)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    clone.select_set(True)
    bpy.context.view_layer.objects.active = clone
    bpy.ops.export_scene.gltf(
        filepath=str(out_path),
        export_format="GLB",
        use_selection=True,
        export_apply=False,
        export_yup=True,
    )
    bpy.data.objects.remove(clone, do_unlink=True)

def verify_and_export_rig(parts: List[bpy.types.Object], out_path: Path) -> Dict[str, object]:
    total_tris = 0
    for obj in parts:
        tris = count_tris(obj)
        total_tris += tris
        non_finite = any(
            not (math.isfinite(v.co.x) and math.isfinite(v.co.y) and math.isfinite(v.co.z))
            for v in obj.data.vertices
        )
        assert not non_finite, f"айдены NaN/Inf в вершинах {obj.name}"

    assert total_tris > 0, "тоговая турель не содержит треугольников"
    assert total_tris <= TARGET_MAX_TRIS * 1.05, f"ревышен бюджет: {total_tris} > {TARGET_MAX_TRIS}"

    out_path.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    for obj in parts:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]

    bpy.ops.export_scene.gltf(
        filepath=str(out_path),
        export_format="GLB",
        use_selection=True,
        export_apply=False,
        export_yup=True,
    )
    return {
        "file": out_path.name,
        "total_tris": total_tris,
        "nodes": [p.name for p in parts],
    }


if __name__ == "__main__":
    clear_scene()
    imported_meshes = import_glb(RAW_GLB_PATH)
    src_img = resize_image_if_needed(find_source_image(imported_meshes[0]), max_dim=512)

    source_asset = join_and_clean_meshes(imported_meshes, name="Turret_Source")
    decimate_to_budget(source_asset, TARGET_MAX_TRIS)
    normalize_source_scale_and_floor(source_asset, TARGET_HEIGHT_METERS)

    hull_mat = build_retro_hull_material(src_img)
    emissive_mat = build_emissive_material()
    glow_faces = apply_materials_to_object(source_asset, src_img, hull_mat, emissive_mat)

    base_node, yaw_node, pitch_node = split_turret_into_3_nodes(source_asset)
    report = verify_and_export_rig([base_node, yaw_node, pitch_node], OUT_GLB_PATH)
    export_individual_part(base_node, OUT_BASE_PATH)
    export_individual_part(yaw_node, OUT_YAW_PATH)
    export_individual_part(pitch_node, OUT_PITCH_PATH)
    print(f"[OK] {report} | emissive_faces={glow_faces}")