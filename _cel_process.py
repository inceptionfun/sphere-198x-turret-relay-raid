import bpy, math, os
ROOT = r'R:/Progect DEV/DCL/sphere_198x'
RAW = ROOT + '/assets/models/raw'
OUT = ROOT + '/assets/models'

def reset():
    if bpy.context.mode != 'OBJECT':
        bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    for m in list(bpy.data.materials):
        bpy.data.materials.remove(m)

def mat(name, base, emit=None, alpha=1.0, metallic=0.3, rough=0.6):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value = (*base, alpha)
    b.inputs['Alpha'].default_value = alpha
    if emit:
        b.inputs['Emission'].default_value = (*emit, 1.0)
        b.inputs['Emission Strength'].default_value = 2.5
    b.inputs['Metallic'].default_value = metallic
    b.inputs['Roughness'].default_value = rough
    return m

def assign(obj, m):
    if obj.data.materials:
        obj.data.materials[0] = m
    else:
        obj.data.materials.append(m)

def export(name, path):
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=path + '\\' + name, export_format='GLB', use_selection=True)

def add_ink_outline(obj, thickness=-0.025):
    mod = obj.modifiers.new(name='InkOutline', type='SOLIDIFY')
    mod.thickness = thickness
    mod.use_flip_normals = True
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier='InkOutline')

# RAW MESH GENERATION
def build_raw():
    reset()
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=2.8, location=(0,0,0))
    bpy.context.active_object.name = 'BossSphereRaw'
    export('boss_sphere_raw.glb', RAW)

    reset()
    metal = mat('RawMetal', (0.2,0.22,0.26))
    bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.55, depth=0.35, location=(0,0,0.175))
    assign(bpy.context.active_object, metal)
    bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.32, depth=0.55, location=(0,0,0.62))
    assign(bpy.context.active_object, metal)
    bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=0.12, depth=1.2, location=(0,0.05,1.25))
    b = bpy.context.active_object
    b.name = 'RawBarrel'
    b.rotation_euler = (math.radians(90), 0, 0)
    assign(b, metal)
    export('turret_raw.glb', RAW)

# FINAL PROCESSED ASSETS
def process_boss():
    reset()
    bpy.ops.import_scene.gltf(filepath=RAW + '/boss_sphere_raw.glb')
    hull = bpy.context.selected_objects[0]
    hull.name = 'BossHull'
    add_ink_outline(hull, -0.025)
    hull_mat = mat('BossHull', (0.12,0.14,0.18), (0.05,0.03,0.10))
    assign(hull, hull_mat)
    ink = mat('BossInk', (0.0,0.0,0.0), (0.0,0.0,0.0))
    for o in bpy.context.selected_objects:
        if o is not hull:
            assign(o, ink)
    orange = mat('LensOrange', (1.0,0.45,0.02), (1.0,0.45,0.02))
    cyan = mat('LensCyan', (0.0,0.9,1.0), (0.0,0.9,1.0))
    for pos, cmat in [((0,0,-2.7), orange), ((0,0,2.7), cyan), ((-2.7,0,0), cyan), ((2.7,0,0), orange)]:
        bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=0.55, location=pos)
        assign(bpy.context.active_object, cmat)
    export('boss_sphere_core.glb', OUT)

def process_turret():
    reset()
    bpy.ops.import_scene.gltf(filepath=RAW + '/turret_raw.glb')
    for o in bpy.context.selected_objects:
        add_ink_outline(o, -0.012)
        assign(o, mat('TurretMetal', (0.2,0.22,0.26)))
    export('turret_modular.glb', OUT)

def process_shield():
    reset()
    m = mat('ShieldArc', (0.0,0.85,1.0), (0.0,0.85,1.0), alpha=0.35, rough=0.2)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=3.65, location=(0,0,0))
    obj = bpy.context.active_object
    obj.name = 'ShieldArc'
    bpy.ops.object.mode_set(mode='EDIT')
    import bmesh
    bm = bmesh.from_edit_mesh(obj.data)
    for v in bm.verts:
        r = v.co.length
        if r > 0.001:
            cos_a = -v.co.z / r
            # Keep only vertices within 60 degrees of -Z (120 degree cap)
            if cos_a < math.cos(math.radians(60)):
                v.select = True
    bpy.ops.mesh.delete(type='VERT')
    bpy.ops.object.mode_set(mode='OBJECT')
    assign(obj, m)
    export('boss_shield_arc.glb', OUT)

build_raw()
process_boss()
process_shield()
process_turret()
print('CEL_ASSETS_DONE')
