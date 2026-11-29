import bpy, math, bmesh
OUT = r'R:/Progect DEV/DCL/sphere_198x/assets/models'
def reset():
    if bpy.context.mode != 'OBJECT': bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
    for m in list(bpy.data.materials): bpy.data.materials.remove(m)
reset()
bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=3.65, location=(0,0,0))
obj = bpy.context.active_object
obj.name = 'ShieldArc'
bpy.ops.object.mode_set(mode='EDIT')
bm = bmesh.from_edit_mesh(obj.data)
bm.faces.ensure_lookup_table()
for f in bm.faces:
    c = f.calc_center()
    r = c.length
    if r > 0.001:
        cos_a = -c.z / r
        if cos_a < math.cos(math.radians(60)):
            f.select = True
bm.select_flush(False)
bmesh.update_edit_mesh(obj.data)
bpy.ops.mesh.delete(type='FACE')
bpy.ops.object.mode_set(mode='OBJECT')
m = bpy.data.materials.new('ShieldArc'); m.use_nodes = True
b = m.node_tree.nodes.get('Principled BSDF')
b.inputs['Base Color'].default_value = (0.0,0.85,1.0,0.35)
b.inputs['Alpha'].default_value = 0.35
b.inputs['Emission'].default_value = (0.0,0.85,1.0,1.0)
b.inputs['Emission Strength'].default_value = 2.0
b.inputs['Metallic'].default_value = 0.0
b.inputs['Roughness'].default_value = 0.2
if obj.data.materials: obj.data.materials[0] = m
else: obj.data.materials.append(m)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=OUT + '\\boss_shield_arc.glb', export_format='GLB', use_selection=True)
print('SHIELD_FACE_DONE')
