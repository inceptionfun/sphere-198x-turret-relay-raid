import bpy
from mathutils import Vector

SRC = r'R:/Progect DEV/DCL/sphere_198x/ref/turnaround.glb'
OUT = r'R:/Progect DEV/DCL/sphere_198x/assets/models'
TARGET_HEIGHT = 1.45
TARGET_HORIZONTAL = 1.40

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)

# separate all disconnected parts
meshes = [o for o in bpy.context.selected_objects if o.type == 'MESH']
for o in meshes:
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.separate(type='LOOSE')
    bpy.ops.object.mode_set(mode='OBJECT')

parts = [o for o in bpy.data.objects if o.type == 'MESH']
groups = {'left': [], 'center': [], 'right': []}
for o in parts:
    bb = [o.matrix_world @ Vector(c) for c in o.bound_box]
    cx = (min(v.x for v in bb) + max(v.x for v in bb)) * 0.5
    if cx < -0.2:
        groups['left'].append(o)
    elif cx > 0.2:
        groups['right'].append(o)
    else:
        groups['center'].append(o)

def normalize_object(obj):
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    bb = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
    min_x = min(v.x for v in bb); max_x = max(v.x for v in bb)
    min_y = min(v.y for v in bb); max_y = max(v.y for v in bb)
    min_z = min(v.z for v in bb); max_z = max(v.z for v in bb)
    w = max(1e-6, max_x - min_x); d = max(1e-6, max_y - min_y); h = max(1e-6, max_z - min_z)
    sxy = TARGET_HORIZONTAL / max(w, d)
    sz = TARGET_HEIGHT / h
    obj.scale = (sxy, sxy, sz)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)

    bb = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
    min_x = min(v.x for v in bb); max_x = max(v.x for v in bb)
    min_y = min(v.y for v in bb); max_y = max(v.y for v in bb)
    min_z = min(v.z for v in bb)
    cx = (min_x + max_x) * 0.5
    cy = (min_y + max_y) * 0.5
    for v in obj.data.vertices:
        v.co.x -= cx
        v.co.y -= cy
        v.co.z -= min_z
    obj.location = (0, 0, 0)
    obj.data.update()

    bpy.context.scene.cursor.location = (0, 0, 0)
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.origin_set(type='ORIGIN_CURSOR')

    # texture normalization: pack image and set sRGB color space
    for mat in obj.data.materials:
        if not mat or not mat.use_nodes:
            continue
        for node in mat.node_tree.nodes:
            if node.type == 'TEX_IMAGE' and node.image:
                node.image.colorspace_settings.name = 'sRGB'
                try:
                    node.image.pack()
                except Exception:
                    pass

    return tuple(round(x, 4) for x in obj.dimensions)

def join_group(name, objs):
    if not objs:
        return None
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    obj = bpy.context.active_object
    obj.name = name
    return obj

for key, filename in [('left', 'turret_ref_left.glb'), ('center', 'turret_ref_center.glb'), ('right', 'turret_ref_right.glb')]:
    obj = join_group('TurretRef_' + key, groups[key])
    if not obj:
        print('MISSING', key)
        continue
    dims = normalize_object(obj)
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.export_scene.gltf(
        filepath=OUT + '/' + filename,
        export_format='GLB',
        use_selection=True,
        export_apply=True,
        export_yup=True
    )
    print('EXPORTED', filename, 'polys', len(obj.data.polygons), 'dims', dims)