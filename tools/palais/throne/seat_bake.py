"""Throne: details of the fine version kept in pictures on the light one. Args: size samples. Writes seat-*.png and throne.bin"""
import sys, time, json, struct, math; import os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np
from mathutils import Matrix
from show import *; import seat
OUT = seat.OUT; argv = sys.argv[sys.argv.index('--') + 1:]; SIZE, SAMP = int(argv[0]), int(argv[1]); T0 = time.time(); say = lambda *a: print(*a, f'({time.time() - T0:.0f} s)', flush=True)
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
sc = bpy.context.scene; AO = .10; CAGE = .020
# ── High ──
G = {}
def paint(name, kind):
    """What each matter shows in the pictures: colour with its patina, then (occlusion, roughness, metal)"""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; L = nt.links; N.clear(); out = N.new('ShaderNodeOutputMaterial'); em = N.new('ShaderNodeEmission'); L.new(em.outputs[0], out.inputs[0])
    ao = N.new('ShaderNodeAmbientOcclusion'); ao.samples = 16; ao.inputs['Distance'].default_value = AO
    M = lambda op, a, b=0., c=0.: (lambda n: (setattr(n, 'operation', op), [L.new(x, n.inputs[i]) if hasattr(x, 'links') else setattr(n.inputs[i], 'default_value', x) for i, x in enumerate((a, b, c))], n.outputs[0])[2])(N.new('ShaderNodeMath'))
    geo = N.new('ShaderNodeNewGeometry'); pt = M('MULTIPLY_ADD', geo.outputs['Pointiness'], 14., -7.1); a2 = M('POWER', ao.outputs['AO'], 1.25)
    shine = M('MAXIMUM', M('MINIMUM', M('ADD', M('MULTIPLY', a2, .92), M('MULTIPLY', pt, .55)), 1.), 0.); G.setdefault('nodes', []).append((nt, em, out))
    def mixc(f, c0, c1):
        r = N.new('ShaderNodeMix'); r.data_type = 'RGBA'; L.new(f, r.inputs[0]) if hasattr(f, 'links') else setattr(r.inputs[0], 'default_value', f)
        for k, x in ((6, c0), (7, c1)): L.new(x, r.inputs[k]) if hasattr(x, 'links') else setattr(r.inputs[k], 'default_value', (*x, 1))
        return r.outputs[2]
    comb = lambda r, g, b: (lambda n: ([L.new(x, n.inputs[i]) if hasattr(x, 'links') else setattr(n.inputs[i], 'default_value', x) for i, x in enumerate((r, g, b))], n.outputs[0])[1])(N.new('ShaderNodeCombineColor'))
    lin = lambda c: tuple(((x / 255 + .055) / 1.055) ** 2.4 for x in c)
    occ = M('MULTIPLY_ADD', ao.outputs['AO'], .6, .4)
    if kind in ('gold', 'silk'):
        col = mixc(shine, lin((84, 46, 12)), lin((255, 208, 116))); rough = M('MULTIPLY_ADD', shine, -.34, .60); orm = comb(occ, rough, 1.)
        at = N.new('ShaderNodeVertexColor'); at.layer_name = 'red'; col = mixc(at.outputs[0], col, mixc(a2, *((lin((52, 4, 4)), lin((132, 15, 10))) if kind == 'silk' else (lin((26, 2, 2)), lin((112, 11, 7)))))); orm = mixc(at.outputs[0], orm, comb(occ, .62 if kind == 'silk' else .30, 0.))
    else:
        lo, hi, ro = dict(ivory=((120, 84, 44), (246, 228, 188), .32), red=((70, 6, 5), (190, 26, 16), .28), white=((150, 128, 92), (240, 230, 204), .12), amber=((90, 20, 2), (226, 112, 16), .10), black=((4, 3, 3), (8, 6, 6), .06))[kind]
        col = mixc(a2, lin(lo), lin(hi)); orm = comb(occ, ro, 0.)
    G['nodes'][-1] += (col, orm); return m
mats = {k: paint(k, k) for k in ('gold', 'silk')}

H = []
for kind in ('gold', 'silk'):   # one object per matter: every object baked costs a full set-up of the scene
    vs, fs, rs, o_ = [], [], [], 0
    for p in seat.PIECES:
        if p['mat'] == kind: v, f, r, _ = seat.build(p, False); vs.append(v); fs.append(f + o_); rs.append(r); o_ += len(v)
    o = obj('high', np.concatenate(vs), np.concatenate(fs), mats[kind]); r = np.concatenate(rs); assert len(o.data.vertices) == len(r); a = o.data.color_attributes.new('red', 'FLOAT_COLOR', 'POINT'); q = np.ones((len(r), 4), np.float32); q[:, :3] = r[:, None]; a.data.foreach_set('color', q.ravel()); H.append(o)
    c = bpy.data.objects.new('m', o.data); sc.collection.objects.link(c); c.matrix_world = o.matrix_world @ Matrix.Diagonal((-1, 1, 1, 1))   # the other half, for its shadows
obj('back', [(-.68, .68, -.77), (.68, .68, -.77), (.68, 2.24, -.77), (-.68, 2.24, -.77)], [(0, 1, 2, 3)], mats['gold']); say('high')
V, F, N, UV, o_ = [], [], [], [], 0
for i, p in enumerate(seat.PIECES): v, f, n, uv = seat.build(p, True); V.append(v); F.append(f + o_); N.append(n); UV.append(uv + [i * 5, 0]); o_ += len(v)
V, F, N, UV = map(np.concatenate, (V, F, N, UV)); T = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]); area = np.linalg.norm(np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]), axis=1); T = T[area > 1e-9]
low = obj('light', V, T); assert len(low.data.vertices) == len(V) and len(low.data.polygons) == len(T), (len(low.data.polygons), len(T)); low.data.normals_split_custom_set_from_vertices(N.tolist())
ul = low.data.uv_layers.new(name='uv'); ul.data.foreach_set('uv', UV[T].astype(np.float32).ravel()); bpy.context.view_layer.objects.active = low; [o.select_set(False) for o in bpy.context.selected_objects]; low.select_set(True)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True, rotate_method='CARDINAL', margin_method='FRACTION', margin=.0014, shape_method='AABB'); bpy.ops.object.mode_set(mode='OBJECT')
ul = low.data.uv_layers[0]; uv = np.empty(len(T) * 6, np.float32); ul.data.foreach_get('uv', uv); uv = uv.reshape(-1, 3, 2); a = uv[:, 1] - uv[:, 0]; b = uv[:, 2] - uv[:, 0]; k = np.abs(a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]).sum() / 2; say('packed: filled', round(float(k), 2), 'pixels per metre', round(math.sqrt(k / (np.abs(np.cross(UV[T[:, 1]] - UV[T[:, 0]], UV[T[:, 2]] - UV[T[:, 0]])).sum() / 2)) * SIZE))
mt = bpy.data.materials.new('light'); mt.use_nodes = True; low.data.materials.append(mt); tn = mt.node_tree.nodes.new('ShaderNodeTexImage'); mt.node_tree.nodes.active = tn
q = np.round(np.clip(uv.reshape(-1, 2), 0, 1) * 65535).astype(np.uint16); vi = T.ravel(); key = np.column_stack([vi, q]); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); P = V[vi[first]]; s = float(np.abs(P).max()) / 32767; assert len(first) < 65536
chunks, arrays, at = [], {}, 0
for name, x in (('throne_p', np.round(P / s).astype(np.int16)), ('throne_n', np.round(N[vi[first]] * 127).astype(np.int8)), ('throne_t', q[first]), ('throne_i', inv.reshape(-1).astype(np.uint16))): b = x.tobytes(); b += b'\0' * (-len(b) % 4); arrays[name] = [{'int16': 'i2', 'uint16': 'u2', 'int8': 'i1'}[x.dtype.name], at, x.size]; chunks.append(b); at += len(b)
head = json.dumps(dict(meta=dict(throne=dict(scale=s, mirrored=[len(first), len(vi)])), arrays=arrays)).encode(); head += b' ' * (-len(head) % 4); open(OUT + 'throne.bin', 'wb').write(struct.pack('<I', len(head)) + head + b''.join(chunks)); say('throne.bin', len(first), 'points', len(T), 'triangles (half)', (len(head) + at) // 1024, 'KB')
gpu(); sc.render.bake.use_selected_to_active = True; sc.render.bake.cage_extrusion = CAGE; sc.render.bake.max_ray_distance = .05; sc.render.bake.margin = 6; [o.select_set(True) for o in H]; low.select_set(True); bpy.context.view_layer.objects.active = low
for nm, typ in (('map', 'EMIT'), ('orm', 'EMIT'), ('normal', 'NORMAL')):
    im = bpy.data.images.new(nm, SIZE, SIZE); im.colorspace_settings.name = 'sRGB' if nm == 'map' else 'Non-Color'; tn.image = im
    for nt, em, out, col, orm in G['nodes']:
        nt.links.new(col if nm == 'map' else orm, em.inputs[0])
        if typ == 'NORMAL': b = nt.nodes.new('ShaderNodeBsdfDiffuse'); nt.links.new(b.outputs[0], out.inputs[0])
    sc.cycles.samples = SAMP if typ == 'EMIT' else 8; bpy.ops.object.bake(type=typ); im.filepath_raw = OUT + f'seat-{nm}.png'; im.file_format = 'PNG'; im.save(); say('baked', nm)

say('done')
