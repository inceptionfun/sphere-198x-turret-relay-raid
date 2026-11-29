import bpy, bmesh, math, os

ROOT = r'R:/Progect DEV/DCL/sphere_198x'
RAW = ROOT + '/assets/models/raw'
OUT = ROOT + '/assets/models'
TEX = ROOT + '/assets/textures'

def reset():
    if bpy.context.mode != 'OBJECT':
        bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    for m in list(bpy.data.materials):
        bpy.data.materials.remove(m)
    for mesh in list(bpy.data.meshes):
        bpy.data.meshes.remove(mesh)

def make_material(name, base, emit=None, alpha=1.0, metallic=0.3, rough=0.6):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (*base, alpha)
    bsdf.inputs['Alpha'].default_value = alpha
    if emit:
        bsdf.inputs['Emission'].default_value = (*emit, 1.0)
        bsdf.inputs['Emission Strength'].default_value = 2.5
    bsdf.inputs['Metallic'].default_value = metallic
    bsdf.inputs['Roughness'].default_value = rough
    return mat

def make_textured_material(name, texture_path, base, emit=None, alpha=1.0, metallic=0.3, rough=0.6):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    bsdf = nodes.get('Principled BSDF')

    img = bpy.data.images.load(texture_path, check_existing=True)
    try:
        img.pack()
    except Exception:
        pass

    tex = nodes.new('ShaderNodeTexImage')
    tex.image = img
    links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
    if alpha < 1.0:
        links.new(tex.outputs['Alpha'], bsdf.inputs['Alpha'])
        bsdf.inputs['Alpha'].default_value = alpha
        mat.blend_method = 'BLEND'
    if emit:
        bsdf.inputs['Emission'].default_value = (*emit, 1.0)
        bsdf.inputs['Emission Strength'].default_value = 2.5
    bsdf.inputs['Metallic'].default_value = metallic
    bsdf.inputs['Roughness'].default_value = rough
    return mat

def assign_material(obj, mat, slot=0):
    while len(obj.data.materials) <= slot:
        obj.data.materials.append(None)
    obj.data.materials[slot] = mat

def select_only(objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]

def export_glb(name, objs):
    select_only(objs)
    bpy.ops.export_scene.gltf(filepath=OUT + '\\' + name, export_format='GLB', use_selection=True)
    print('EXPORTED', name)

def apply_transform(obj):
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

def shade_smooth(obj):
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.shade_smooth()

def decimate_below(obj, max_faces):
    bpy.context.view_layer.objects.active = obj
    current = len(obj.data.polygons)
    if current <= max_faces:
        print('  decimate skip', obj.name, current)
        return
    bpy.ops.object.modifier_add(type='DECIMATE')
    mod = obj.modifiers[-1]
    mod.ratio = max_faces / current
    bpy.ops.object.modifier_apply(modifier=mod.name)
    print('  decimated', obj.name, 'from', current, 'to', len(obj.data.polygons))

def add_ink_outline(obj, thickness=-0.025, ink_slot=1):
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_add(type='SOLIDIFY')
    mod = obj.modifiers[-1]
    mod.name = 'InkOutline'
    mod.thickness = thickness
    mod.use_flip_normals = True
    mod.use_even_offset = True
    mod.material_offset = ink_slot
    bpy.ops.object.modifier_apply(modifier=mod.name)
    print('  ink outline added to', obj.name)

def process_boss():
    reset()
    bpy.ops.import_scene.gltf(filepath=RAW + '/boss_sphere_raw.glb')
    hull = bpy.context.selected_objects[0]
    hull.name = 'BossHull'
    apply_transform(hull)
    # Ensure outer hull radius = 2.8m
    xs = [v.co.x for v in hull.data.vertices]
    ys = [v.co.y for v in hull.data.vertices]
    zs = [v.co.z for v in hull.data.vertices]
    max_r = max(math.sqrt(x*x + y*y + z*z) for x, y, z in zip(xs, ys, zs))
    if abs(max_r) > 1e-6:
        scale = 2.8 / max_r
        bpy.context.view_layer.objects.active = hull
        bpy.ops.transform.resize(value=(scale, scale, scale))
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        print('  boss hull scaled to radius 2.8 from', round(max_r, 4))
    shade_smooth(hull)
    decimate_below(hull, 12000)
    hull_mat = make_textured_material('BossHull', TEX + '/bossArmor.png', (0.12, 0.14, 0.18), emit=(0.05, 0.03, 0.10), metallic=0.85, rough=0.3)
    ink_mat = make_material('BossInk', (0.0, 0.0, 0.0), emit=(0.0, 0.0, 0.0), metallic=0.0, rough=0.5)
    assign_material(hull, hull_mat, 0)
    assign_material(hull, ink_mat, 1)
    add_ink_outline(hull, -0.025, ink_slot=1)
    # Equatorial reactor lenses
    orange = make_material('LensOrange', (1.0, 0.451, 0.051), emit=(1.0, 0.451, 0.051), rough=0.2)
    cyan = make_material('LensCyan', (0.0, 0.898, 1.0), emit=(0.0, 0.898, 1.0), rough=0.2)
    lenses = []
    for pos, mat in [
        ((2.75, 0, 0), orange),
        ((-2.75, 0, 0), cyan),
        ((0, 2.75, 0), cyan),
        ((0, -2.75, 0), orange)
    ]:
        bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=8, radius=0.5, location=pos)
        lens = bpy.context.active_object
        lens.name = 'Lens'
        shade_smooth(lens)
        assign_material(lens, mat, 0)
        lenses.append(lens)
    export_glb('boss_sphere_core.glb', [hull] + lenses)

def process_shield():
    reset()
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=3.65, location=(0, 0, 0))
    cap = bpy.context.active_object
    cap.name = 'ShieldArc'
    shade_smooth(cap)
    bpy.ops.object.mode_set(mode='EDIT')
    bm = bmesh.from_edit_mesh(cap.data)
    bm.verts.ensure_lookup_table()
    bpy.ops.mesh.select_all(action='DESELECT')
    for v in bm.verts:
        r = v.co.length
        if r > 0.001:
            # Keep vertices within 60 degrees of Blender +Y. Blender +Y maps to glTF -Z,
            # so the exported dome faces the turret line (horizontal in DCL).
            if v.co.y / r < math.cos(math.radians(60)):
                v.select = True
    bm.select_flush(False)
    bpy.ops.mesh.delete(type='VERT')
    bm.free()
    bpy.ops.object.mode_set(mode='OBJECT')
    shield_mat = make_textured_material('ShieldArc', TEX + '/shieldHex.png', (0.0, 0.85, 1.0), emit=(0.0, 0.8, 1.0), alpha=0.35, metallic=0.0, rough=0.2)
    assign_material(cap, shield_mat, 0)
    # Bright rim (circle around the cap edge, in the plane perpendicular to Blender +Y)
    rim_radius = 3.65 * math.sin(math.radians(60))
    rim_y = 3.65 * math.cos(math.radians(60))
    bpy.ops.mesh.primitive_torus_add(major_radius=rim_radius, minor_radius=0.05, location=(0, rim_y, 0))
    rim = bpy.context.active_object
    rim.name = 'ShieldRim'
    rim.rotation_euler = (math.pi / 2, 0, 0)
    shade_smooth(rim)
    rim_mat = make_material('ShieldRim', (0.0, 0.9, 1.0), emit=(0.0, 0.9, 1.0), alpha=0.9, metallic=0.0, rough=0.1)
    assign_material(rim, rim_mat, 0)
    export_glb('boss_shield_arc.glb', [cap, rim])

def process_turret():
    reset()
    bpy.ops.import_scene.gltf(filepath=RAW + '/turret_raw.glb')
    objs = list(bpy.context.selected_objects)
    for o in objs:
        o.name = 'TurretPart'
    # Join all parts into one object
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    turret = bpy.context.active_object
    turret.name = 'TurretModular'
    apply_transform(turret)
    # Ground pivot at Z=0, total height 1.45m
    zs = [v.co.z for v in turret.data.vertices]
    min_z = min(zs)
    max_z = max(zs)
    current_h = max_z - min_z
    bpy.context.view_layer.objects.active = turret
    if current_h > 1e-6:
        scale = 1.45 / current_h
        bpy.ops.transform.resize(value=(scale, scale, scale))
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    zs = [v.co.z for v in turret.data.vertices]
    min_z = min(zs)
    # Shift so min Z = 0
    bpy.context.view_layer.objects.active = turret
    bpy.ops.transform.translate(value=(0, 0, -min_z))
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    # Origin to ground (0,0,0)
    bpy.context.scene.cursor.location = (0, 0, 0)
    bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
    shade_smooth(turret)
    decimate_below(turret, 3500)
    metal = make_material('TurretMetal', (0.2, 0.22, 0.26), metallic=0.6, rough=0.4)
    ink = make_material('TurretInk', (0.0, 0.0, 0.0), emit=(0.0, 0.0, 0.0), metallic=0.0, rough=0.5)
    assign_material(turret, metal, 0)
    assign_material(turret, ink, 1)
    add_ink_outline(turret, -0.012, ink_slot=1)
    export_glb('turret_modular.glb', [turret])

print('START PROCESSING')
process_boss()
process_shield()
process_turret()
print('DONE')