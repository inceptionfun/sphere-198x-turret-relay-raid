import bpy, math

ROOT = r'R:/Progect DEV/DCL/sphere_198x'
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

def make_material(name, base, emit=None, alpha=1.0, metallic=0.6, rough=0.5):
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

def make_textured_material(name, texture_path, base, emit=None, alpha=1.0, metallic=0.6, rough=0.5):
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
        bsdf.inputs['Emission Strength'].default_value = 2.0
    bsdf.inputs['Metallic'].default_value = metallic
    bsdf.inputs['Roughness'].default_value = rough
    return mat

def assign_material(obj, mat, slot=0):
    while len(obj.data.materials) <= slot:
        obj.data.materials.append(None)
    obj.data.materials[slot] = mat

def add_ink_outline(obj, thickness=-0.015):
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

def select_only(objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]

def export_glb(name, objs):
    select_only(objs)
    bpy.ops.export_scene.gltf(filepath=OUT + '\\' + name, export_format='GLB', use_selection=True)
    print('EXPORTED', name)

reset()

gunmetal = make_textured_material('Gunmetal', TEX + '/deckAtlas.png', (0.08, 0.10, 0.13), metallic=0.8, rough=0.35)
dark_metal = make_material('DarkMetal', (0.04, 0.05, 0.06), metallic=0.7, rough=0.5)
ink = make_material('InkBlack', (0.0, 0.0, 0.0), emit=(0.0, 0.0, 0.0), metallic=0.0, rough=0.5)
green_emit = make_material('RadarGreen', (0.0, 1.0, 0.25), emit=(0.0, 1.0, 0.25), metallic=0.0, rough=0.2)
steel = make_textured_material('Steel', TEX + '/deckAtlas.png', (0.2, 0.22, 0.26), metallic=0.85, rough=0.3)

# 1. Ring deck via boolean difference of two cylinders
bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=7.8, depth=0.25, location=(0, 0, -0.125))
outer = bpy.context.active_object
outer.name = 'RingDeckOuter'
bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=4.6, depth=0.35, location=(0, 0, -0.15))
inner = bpy.context.active_object
inner.name = 'RingDeckCutter'
mod = outer.modifiers.new(name='CutHole', type='BOOLEAN')
mod.operation = 'DIFFERENCE'
mod.object = inner
bpy.context.view_layer.objects.active = outer
bpy.ops.object.modifier_apply(modifier='CutHole')
bpy.ops.object.select_all(action='DESELECT')
inner.select_set(True)
bpy.ops.object.delete(use_global=False)
shade_smooth(outer)
assign_material(outer, gunmetal, 0)
assign_material(outer, ink, 1)
add_ink_outline(outer, -0.015)
print('  deck faces', len(outer.data.polygons))

# 2. Recessed floor grates (24 dark panels on the deck surface)
grate_objs = []
for i in range(24):
    ang = (i / 24) * math.pi * 2
    x = math.sin(ang) * 6.2
    y = math.cos(ang) * 6.2
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, -0.015))
    grate = bpy.context.active_object
    grate.name = 'FloorGrate'
    grate.scale = (0.55, 0.8, 0.012)
    grate.rotation_euler = (0, 0, -ang)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    assign_material(grate, dark_metal, 0)
    grate_objs.append(grate)

# 3. Inner and outer railings (posts + horizontal rail rings)
post_objs = []
rail_objs = []
for radius in [4.6, 7.8]:
    for i in range(24):
        ang = (i / 24) * math.pi * 2
        x = math.sin(ang) * radius
        y = math.cos(ang) * radius
        bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.05, depth=1.0, location=(x, y, 0.5))
        post = bpy.context.active_object
        post.name = 'RailPost'
        assign_material(post, steel, 0)
        post_objs.append(post)
    for z in [0.35, 0.85]:
        bpy.ops.mesh.primitive_torus_add(major_radius=radius, minor_radius=0.04, location=(0, 0, z))
        ring = bpy.context.active_object
        ring.name = 'RailRing'
        ring.rotation_euler = (math.pi / 2, 0, 0)
        shade_smooth(ring)
        assign_material(ring, steel, 0)
        rail_objs.append(ring)

# 4. Two angled glowing green radar consoles
console_objs = []
for ang in [math.radians(115), math.radians(295)]:
    x = math.sin(ang) * 6.2
    y = math.cos(ang) * 6.2
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, 0.55))
    cabinet = bpy.context.active_object
    cabinet.name = 'RadarConsole'
    cabinet.scale = (0.8, 0.5, 1.1)
    cabinet.rotation_euler = (0, 0, -ang)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    assign_material(cabinet, gunmetal, 0)
    assign_material(cabinet, ink, 1)
    add_ink_outline(cabinet, -0.012)
    # glowing screen
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x + math.sin(ang) * 0.1, y + math.cos(ang) * 0.1, 1.15))
    screen = bpy.context.active_object
    screen.name = 'RadarScreen'
    screen.scale = (0.65, 0.06, 0.4)
    screen.rotation_euler = (0.35, 0, -ang)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    assign_material(screen, green_emit, 0)
    console_objs.append(cabinet)
    console_objs.append(screen)

# 5. Left elevated steel scaffold watchtower (Y = 9.5m relative to deck)
tower_objs = []
tx, ty = -6.2, 0.0
half = 1.1
post_positions = [(-half, -half), (-half, half), (half, -half), (half, half)]
for (px, py) in post_positions:
    bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=0.08, depth=9.5, location=(tx + px, ty + py, 4.75))
    post = bpy.context.active_object
    post.name = 'TowerPost'
    assign_material(post, steel, 0)
    tower_objs.append(post)
# cross beams every 1.9m
for z in [1.9, 3.8, 5.7, 7.6]:
    for (p1, p2) in [(0, 1), (1, 3), (3, 2), (2, 0)]:
        x1, y1 = tx + post_positions[p1][0], ty + post_positions[p1][1]
        x2, y2 = tx + post_positions[p2][0], ty + post_positions[p2][1]
        mx, my = (x1 + x2) / 2, (y1 + y2) / 2
        length = math.hypot(x2 - x1, y2 - y1)
        ang = math.atan2(y2 - y1, x2 - x1)
        bpy.ops.mesh.primitive_cube_add(size=1, location=(mx, my, z))
        beam = bpy.context.active_object
        beam.name = 'TowerBeam'
        beam.scale = (length / 2, 0.06, 0.06)
        beam.rotation_euler = (0, 0, ang)
        bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
        assign_material(beam, steel, 0)
        tower_objs.append(beam)
# tower platform at top
bpy.ops.mesh.primitive_cube_add(size=1, location=(tx, ty, 9.5))
plat = bpy.context.active_object
plat.name = 'TowerPlatform'
plat.scale = (1.4, 1.4, 0.12)
bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
assign_material(plat, gunmetal, 0)
assign_material(plat, ink, 1)
add_ink_outline(plat, -0.012)
tower_objs.append(plat)
# tower railings
for (px, py) in post_positions:
    bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.04, depth=1.0, location=(tx + px * 0.85, ty + py * 0.85, 10.0))
    rpost = bpy.context.active_object
    rpost.name = 'TowerRailPost'
    assign_material(rpost, steel, 0)
    tower_objs.append(rpost)
for z in [10.35, 10.85]:
    bpy.ops.mesh.primitive_torus_add(major_radius=1.0, minor_radius=0.03, location=(tx, ty, z))
    rring = bpy.context.active_object
    rring.name = 'TowerRailRing'
    rring.rotation_euler = (math.pi / 2, 0, 0)
    shade_smooth(rring)
    assign_material(rring, steel, 0)
    tower_objs.append(rring)

all_objs = [outer] + grate_objs + post_objs + rail_objs + console_objs + tower_objs
export_glb('orbital_ring_deck.glb', all_objs)
print('RING_DECK_DONE')