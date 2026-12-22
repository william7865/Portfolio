"""Writes the parts for the site: dragon.bin (full) and dragon-low.bin (for phones)"""
import sys, pickle, json, struct; import os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np
from show import obj
OUT = os.environ['PALAIS_WORK'] + '/dragon/out/'; D = pickle.load(open(OUT + 'light.pkl', 'rb')); V, F, N, uv, own, sym = (D[k] for k in ('V', 'F', 'N', 'uv', 'own', 'sym'))
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
# The eyeball was modelled inside out
E = np.array([.405, .50, .60]) * D['sc']['head'] + D['at']['head']; ball = np.abs(np.linalg.norm(V - E, axis=1) - .155) < 2e-3; b = ball[F].all(1) & (own == 'head'); c = V[F[b]]; out = np.einsum('ij,ij->i', np.cross(c[:, 1] - c[:, 0], c[:, 2] - c[:, 0]), c.mean(1) - E); print('eye', b.sum(), 'faces, facing out:', (out > 0).sum())
if (out > 0).mean() < .5: F = F.copy(); N = N.copy(); F[b] = F[b][:, ::-1]; uv = uv.copy(); uv[b] = uv[b][:, ::-1]; N[np.unique(F[b])] *= -1
def write(path, ratio):
    chunks, arrays, meta, at = [], {}, {}, 0
    def put(name, a):
        nonlocal at
        k = {'int16': 'i2', 'uint16': 'u2', 'int8': 'i1'}[a.dtype.name]; b = a.tobytes(); b += b'\0' * (-len(b) % 4); arrays[name] = [k, at, a.size]; chunks.append(b); at += len(b)
    tot = 0
    for k in ('head', 'leg', 'tail', 'fin'):
        P, NO, T, I, o_, half = [], [], [], [], 0, 0
        for s in (True, False):
            sel = (own == k) & (sym == s)
            if not sel.any(): continue
            f = F[sel]; used, inv = np.unique(f, return_inverse=True); inv = inv.reshape(-1, 3); v = (V[used] - np.array(D['at'][k])) / D['sc'][k]; o = obj('x', v, inv); o.matrix_world.identity(); me = o.data; ul = me.uv_layers.new(name='uv'); ul.data.foreach_set('uv', uv[sel].astype(np.float32).ravel()); me.normals_split_custom_set_from_vertices(N[used].tolist())
            if ratio < 1: m = o.modifiers.new('d', 'DECIMATE'); m.ratio = ratio; m.use_collapse_triangulate = True; me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
            n = len(me.loops); q = np.empty(n * 2, np.float32); me.uv_layers[0].data.foreach_get('uv', q); no = np.empty(n * 3, np.float32); me.corner_normals.foreach_get('vector', no); vi = np.empty(n, np.int32); me.loops.foreach_get('vertex_index', vi); co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co)
            q = np.round(np.clip(q.reshape(-1, 2), 0, 1) * 65535).astype(np.uint16); no = np.round(no.reshape(-1, 3) * 127).astype(np.int8); co = co.reshape(-1, 3)
            key = np.column_stack([vi, q, no.astype(np.int32)]); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); P.append(co[vi[first]]); NO.append(no[first]); T.append(q[first]); I.append(inv.reshape(-1) + o_); o_ += len(first)
            if s: half = [len(first), n]
        P, NO, T, I = map(np.concatenate, (P, NO, T, I)); sc = float(np.abs(P).max()) / 32767; assert o_ < 65536
        put(k + '_p', np.round(P / sc).astype(np.int16)); put(k + '_n', NO); put(k + '_t', T); put(k + '_i', I.astype(np.uint16)); meta[k] = dict(scale=sc, mirrored=half or [0, 0]); tot += len(I) // 3; print(k, o_, 'points', len(I) // 3, 'triangles stored')
    head = json.dumps(dict(meta=meta, arrays=arrays)).encode(); head += b' ' * (-len(head) % 4); open(path, 'wb').write(struct.pack('<I', len(head)) + head + b''.join(chunks)); print(path.split('/')[-1], round((4 + len(head) + at) / 1024), 'KB')
write(OUT + 'dragon.bin', 1.); write(OUT + 'dragon-low.bin', .42)
