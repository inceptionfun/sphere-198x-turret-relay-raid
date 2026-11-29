import bpy, os

ROOT = r'R:/Progect DEV/DCL/sphere_198x'
RAW = ROOT + '/assets/models/raw'
OUT = ROOT + '/assets/models'

HEX_COLORS = ['#00ff44', '#ffee00', '#00e5ff', '#ff8800', '#cc44ff', '#ff8800', '#00e5ff', '#ffee00']
LABELS = ['FLAK_GREEN', 'KINETIC_YELLOW', 'EMP_CYAN', 'PLASMA_ORANGE', 'RAILGUN_PURPLE', 'PLASMA_ORANGE2', 'EMP_CYAN2', 'KINETIC_YELLOW2']

def reset():
    if bpy.context.mode != 'OBJECT':
        bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    for m in list(bpy.data.materials):
        bpy.data.materials.remove(m)
    for mesh in list(bpy.data.meshes):
        bpy.data.meshes.remove(mesh)

def make_material(name, base, emit=None, alpha=1.0, metallic=0.5, rough=0.35):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (*base, alpha)
    bsdf.inputs['Alpha'].default_value = alpha
    if emit:
        bsdf.inputs['Emission'].default_value = (*emit, 1.0)
        bsdf.inputs['Emission Strength'].default_value = 2.0
    bsdf.inputs['Metallic'].default_value = metallic
    bsdf.inputs['Roughness'].default_value = rough
    return mat

def assign_material(obj, mat, slot=0):
    while len(obj.data.materials) <= slot:
        obj.data.materials.append(None)
    obj.data.materials[slot] = mat

def add_ink_outline(obj, thickness=-0.012):
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_add(type='SOLIDIFY')
    mod = obj.modifiers[-1]
    mod.name = 'InkOutline'
    mod.thickness = thickness
    mod.use_flip_normals = True
    mod.use_even_offset = True
    mod.material_offset = 1
    bpy.ops.object.modifier_apply(modifier=mod.name)

def shade_smooth(obj):
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.shade_smooth()

def hex_to_rgb(hx):
    hx = hx.lstrip('#')
    return tuple(int(hx[i:i+2], 16) / 255.0 for i in (0, 2, 4))

def export_selected(name, obj):
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.export_scene.gltf(filepath=OUT + '\\' + name, export_format='GLB', use_selection=True)
    print('EXPORTED', name)

def build_base_turret():
    reset()
    bpy.ops.import_scene.gltf(filepath=RAW + '/turret_raw.glb')
    objs = list(bpy.context.selected_objects)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    turret = bpy.context.active_object
    turret.name = 'TurretBase'
    bpy.context.view_layer.objects.active = turret
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    zs = [v.co.z for v in turret.data.vertices]
    min_z = min(zs)
    max_z = max(zs)
    current_h = max_z - min_z
    if current_h > 1e-6:
        scale = 1.45 / current_h
        bpy.ops.transform.resize(value=(scale, scale, scale))
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    zs = [v.co.z for v in turret.data.vertices]
    min_z = min(zs)
    bpy.ops.transform.translate(value=(0, 0, -min_z))
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    bpy.context.scene.cursor.location = (0, 0, 0)
    bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
    shade_smooth(turret)
    return turret

build_base_turret()

for i, (label, hx) in enumerate(zip(LABELS, HEX_COLORS), start=1):
    base = bpy.data.objects['TurretBase']
    bpy.context.view_layer.objects.active = base
    bpy.ops.object.select_all(action='DESELECT')
    base.select_set(True)
    bpy.ops.object.duplicate()
    dup = bpy.context.active_object
    dup.name = f'Turret_{i:02d}'
    shade_smooth(dup)

    rgb = hex_to_rgb(hx)
    accent = make_material(f'Accent_{label}', rgb, emit=rgb, metallic=0.5, rough=0.35)
    ink = make_material(f'Ink_{label}', (0, 0, 0), emit=(0, 0, 0), metallic=0.0, rough=0.5)
    assign_material(dup, accent, 0)
    assign_material(dup, ink, 1)
    add_ink_outline(dup, -0.012)

    export_selected(f'turret_{i:02d}.glb', dup)

    bpy.ops.object.select_all(action='DESELECT')
    dup.select_set(True)
    bpy.ops.object.delete(use_global=False)

print('COLORED_TURRETS_DONE')