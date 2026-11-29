import bpy, subprocess, os, json, math, struct, sys

ROOT = r'R:/Progect DEV/DCL/sphere_198x'
BLENDER = bpy.app.binary_path

def run_script(name):
    print(f'--- running {name} ---')
    res = subprocess.run([BLENDER, '--background', '--python', os.path.join(ROOT, name)], capture_output=True, text=True)
    if res.stdout:
        print(res.stdout[-4000:])
    if res.returncode != 0:
        print('STDERR:', res.stderr[-4000:])
        raise RuntimeError(f'{name} failed with exit {res.returncode}')

def read_glb(path):
    with open(path, 'rb') as f:
        data = f.read()
    magic = data[:4]
    version = struct.unpack_from('<I', data, 4)[0]
    length = struct.unpack_from('<I', data, 8)[0]
    off = 12
    gltf_json = None
    while off < length:
        chunk_len = struct.unpack_from('<I', data, off)[0]
        chunk_type = data[off+4:off+8].decode('ascii')
        chunk_data = data[off+8:off+8+chunk_len]
        if chunk_type == 'JSON':
            gltf_json = json.loads(chunk_data.decode('utf-8'))
        off += 8 + chunk_len
    if gltf_json is None:
        raise RuntimeError('No JSON chunk')
    return gltf_json

def verify_glb(path, max_tris):
    rel = os.path.relpath(path, ROOT)
    gltf = read_glb(path)
    meshes = gltf.get('meshes') or []
    total_tris = 0
    total_verts = 0
    min_bounds = [math.inf, math.inf, math.inf]
    max_bounds = [-math.inf, -math.inf, -math.inf]
    for mi, mesh in enumerate(meshes):
        for prim in mesh.get('primitives', []):
            pos_acc = gltf['accessors'][prim['attributes'].get('POSITION')]
            count = pos_acc.get('count', 0)
            mode = prim.get('mode', 4)
            if mode == 4:
                total_tris += count // 3
            total_verts += count
            lo = pos_acc.get('min')
            hi = pos_acc.get('max')
            if lo and hi:
                for k in range(3):
                    min_bounds[k] = min(min_bounds[k], lo[k])
                    max_bounds[k] = max(max_bounds[k], hi[k])
                    if not (math.isfinite(lo[k]) and math.isfinite(hi[k])):
                        print(f'  FAIL {rel}: non-finite bounds in mesh {mi}')
                        return False
    size = [max_bounds[k] - min_bounds[k] for k in range(3)]
    ok = total_tris <= max_tris and total_tris > 0
    print(f'  {rel}: triangles={total_tris} (limit {max_tris}), bounds={[round(v,3) for v in min_bounds]}..{[round(v,3) for v in max_bounds]}, size={[round(v,3) for v in size]}')
    if not ok:
        print(f'  FAIL {rel}: triangle limit or empty mesh')
    return ok

def main():
    print('AUTO BUILD START')
    run_script('_process_assets.py')
    run_script('_build_ring_deck.py')
    # If present, run the per-turret color build
    turret_color_script = os.path.join(ROOT, '_build_colored_turrets.py')
    if os.path.exists(turret_color_script):
        run_script('_build_colored_turrets.py')

    print('--- verification ---')
    checks = {
        'assets/models/boss_sphere_core.glb': 12000,
        'assets/models/boss_shield_arc.glb': 12000,
        'assets/models/turret_modular.glb': 3500,
        'assets/models/orbital_ring_deck.glb': 120000
    }
    for i in range(1, 9):
        p = f'assets/models/turret_{i:02d}.glb'
        if os.path.exists(os.path.join(ROOT, p)):
            checks[p] = 3500

    all_ok = True
    for rel, limit in checks.items():
        p = os.path.join(ROOT, rel)
        if not os.path.exists(p):
            print(f'  MISSING {rel}')
            all_ok = False
            continue
        try:
            if not verify_glb(p, limit):
                all_ok = False
        except Exception as e:
            print(f'  ERROR {rel}: {e}')
            all_ok = False
    print('AUTO BUILD RESULT:', 'PASS' if all_ok else 'FAIL')
    if not all_ok:
        sys.exit(1)

main()