"""Everything the site needs, in one small file. Args: robe_name components"""
import bpy, sys, math, json, struct, pickle, numpy as np
import os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from mathutils.bvhtree import BVHTree
argv = sys.argv[sys.argv.index('--') + 1:]; NAME, KC = argv[0], int(argv[1])
bpy.ops.wm.open_mainfile(filepath=f'{S}/out/{NAME}.blend')
sc = bpy.context.scene
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE'); robe = bpy.data.objects['robe']
body = next(o for o in bpy.data.objects if o.type == 'MESH' and o.vertex_groups.get('hand_l') and o.name != 'hit')
rig = Rig(arm); Hd = rig.head
W = np.load(f'{S}/out/{NAME}.npy')[PRE:]                      # frames, verts, xyz (world)
NF = len(W); NV = W.shape[1]
C = Matrix(((1, 0, 0), (0, 0, 1), (0, -1, 0)))                 # Blender axes to the site's
Cn = np.array(C)
secs = [f / FPS for f in range(1, NF + 1)]
sol = [rig.solve(e, 0) for e in secs]
def bone(s, n):
    P, R, _ = s; m = R[n].to_4x4(); m.translation = P[n]; return m @ Matrix.Translation(-Hd[n])

# ── Cloth in his own frame ──
X = np.empty_like(W)
root = np.empty((NF, 3), np.float32)
for f, s in enumerate(sol):
    g, yaw = s[2]['root'], s[2]['yaw']; root[f] = (g[0], -g[1], yaw)
    r = np.array(turn(-yaw)); X[f] = ((W[f] - np.array([g[0], g[1], 0])) @ r.T) @ Cn.T
mean = X.mean(0); D = (X - mean).reshape(NF, -1)
U, sv, Vt = np.linalg.svd(D, full_matrices=False)
for k in (16, 24, 32, 40, 48, 64):
    e = np.linalg.norm((D - (U[:, :k] * sv[:k]) @ Vt[:k]).reshape(NF, NV, 3), axis=2); print('components', k, 'mean error', round(float(e.mean()) * 1000, 2), 'mm, 99%', round(float(np.quantile(e, .99)) * 1000, 1), 'mm')
coef = (U[:, :KC] * sv[:KC]); basis = Vt[:KC].reshape(KC, NV, 3)
amp = np.abs(basis).reshape(KC, -1).max(1); coef = coef * amp; basis = basis / amp[:, None, None]
BIG = 10
b16 = np.round(basis[:BIG] * 32767).astype(np.int16); b8 = np.round(basis[BIG:] * 127).astype(np.int8)
back = np.concatenate([b16 / 32767., b8 / 127.]).reshape(KC, -1)
e = np.linalg.norm((D - coef @ back).reshape(NF, NV, 3), axis=2); print('as stored', KC, 'mean', round(float(e.mean()) * 1000, 2), 'mm, 99%', round(float(np.quantile(e, .99)) * 1000, 1), 'mm, max', round(float(e.max()) * 1000, 1), 'mm')

out, meta = {}, {}
def put(name, a): out[name] = np.ascontiguousarray(a)
def q16(name, a):
    a = np.asarray(a, np.float64); s = float(np.abs(a).max()); put(name, np.round(a / s * 32767).astype(np.int16)); meta.setdefault('scale', {})[name] = s / 32767
q16('mean', mean); put('basis16', b16); put('basis8', b8); put('coef', coef.astype(np.float32)); put('root', root)

# ── The robe's own surface: cut along the texture seams ──
m = robe.data; ul = m.uv_layers[0]; key, src, uvs, tris = {}, [], [], {0: [], 1: [], 2: []}
m.calc_loop_triangles()
for t in m.loop_triangles:
    I = []
    for l, v in zip(t.loops, t.vertices):
        w = ul.data[l].uv; k = (v, t.material_index, round(w[0], 5), round(w[1], 5))
        if k not in key: key[k] = len(src); src.append(v); uvs.append((w[0], w[1]))
        I.append(key[k])
    tris[t.material_index].append(I)
put('src', np.array(src, np.uint16)); put('uv', np.array(uvs, np.float32))
for k, n in ((0, 'body'), (1, 'right'), (2, 'left')): put('tri_' + n, np.array(tris[k], np.uint16))
simtri = np.array([t.vertices[:] for t in m.loop_triangles], np.uint16); put('simtri', simtri)
mats = np.array([t.material_index for t in m.loop_triangles])
print('robe', NV, 'cloth points', len(src), 'drawn', len(simtri), 'triangles')

# Reference: the moment he sets off
F0 = 0; Y = X[F0]                                              # site axes
def bvh_of(tr): return BVHTree.FromPolygons([Vector(p) for p in Y.tolist()], [tuple(int(i) for i in t) for t in tr])
torso = simtri[mats == 0]; bt = bvh_of(torso)
fn = np.zeros((NV, 3)); a, b, c = (Y[simtri[:, i].astype(int)] for i in range(3)); n = np.cross(b - a, c - a)
for i in range(3): np.add.at(fn, simtri[:, i].astype(int), n)
fn /= np.linalg.norm(fn, axis=1)[:, None] + 1e-9
wv = [i for i in range(NV) if .9 < Y[i, 1] < 1.0 and mean[i, 1] > .5]
print('outward?', round(float(np.mean([fn[i] @ np.array([Y[i, 0], 0, Y[i, 2]]) / (np.hypot(Y[i, 0], Y[i, 2]) + 1e-6) for i in wv if abs(Y[i, 0]) < .3])), 2))
# breathing: the chest of the torso only
bw = np.zeros(NV); used = set(torso.ravel().tolist())
for i in used: bw[i] = math.exp(-((Y[i, 1] - 1.28) / .13) ** 2)
put('breath', np.round(bw * 255).astype(np.uint8))

trims = {k: dict(idx=[], w=[], uv=[], tri=[]) for k in ('band', 'apron')}
def bind(p):
    """Site-axis point to (three cloth points, weights, height along the normal)."""
    co, nn, fi, d = bt.find_nearest(p)
    t = torso[fi].astype(int); A, B, Cc = (Vector(Y[i].tolist()) for i in t)
    n = (B - A).cross(Cc - A).normalized(); q = p - n * (p - A).dot(n)
    v0, v1, v2 = B - A, Cc - A, q - A
    d00, d01, d11, d20, d21 = v0.dot(v0), v0.dot(v1), v1.dot(v1), v2.dot(v0), v2.dot(v1); den = d00 * d11 - d01 * d01
    v = max(-1.5, min(2.5, (d11 * d20 - d01 * d21) / den)); w = max(-1.5, min(2.5, (d00 * d21 - d01 * d20) / den))
    return t, (1 - v - w, v, w), (p - A).dot(n)
def grid(kind, rows, uv_rows, flip=False):
    T = trims[kind]; o = len(T['idx']); nr, nc = len(rows), len(rows[0])
    for r, ur in zip(rows, uv_rows):
        for p, u in zip(r, ur):
            t, w, h = bind(p); T['idx'].append(t); T['w'].append((w[1], w[2], h)); T['uv'].append(u)
    for i in range(nr - 1):
        for j in range(nc - 1):
            a = o + i * nc + j; q = [(a, a + 1, a + nc), (a + 1, a + nc + 1, a + nc)]; T['tri'] += [t[::-1] for t in q] if flip else q
def spline(pts, n):
    P = [2 * pts[0] - pts[1]] + pts + [2 * pts[-1] - pts[-2]]; res = []
    for k in range(n):
        t = k / (n - 1) * (len(pts) - 1); i = min(len(pts) - 2, int(t)); u = t - i; p0, p1, p2, p3 = P[i:i + 4]
        res.append(.5 * ((2 * p1) + (p2 - p0) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (3 * p1 - p0 - 3 * p2 + p3) * u ** 3))
    return res
def strip(surface, guide, n, width, off, across=4):
    """A band laid on a surface along a guide."""
    P = []; Nn = []
    for p in spline(guide, n):
        co, nn, _, _ = surface.find_nearest(p); 
        if nn.dot(p - Vector((0, p.y, -.01))) < 0: nn = -nn
        P.append(co); Nn.append(nn)
    for _ in range(3):
        P = [P[0]] + [(P[i - 1] + 2 * P[i] + P[i + 1]) / 4 for i in range(1, n - 1)] + [P[-1]]
        Nn = [Nn[0]] + [((Nn[i - 1] + 2 * Nn[i] + Nn[i + 1]) / 4).normalized() for i in range(1, n - 1)] + [Nn[-1]]
    rows, uvr, L = [], [], 0
    for i in range(n):
        T = (P[min(n - 1, i + 1)] - P[max(0, i - 1)]).normalized(); S_ = T.cross(Nn[i]).normalized()
        if i: L += (P[i] - P[i - 1]).length
        row, ur = [], []
        for j in range(across + 1):
            u = j / across - .5; row.append(P[i] + S_ * u * width + Nn[i] * (off - .010 * (2 * u) ** 2 * .6)); ur.append((u + .5, L))
        rows.append(row); uvr.append(ur)
    return rows, [[(a, b / L) for a, b in r] for r in uvr], L
def G(pts, d): return [Vector((d * x, z, -y)) for x, y, z in pts]
outer = [(0, .10, 1.525), (.075, .06, 1.52), (.108, .0, 1.505), (.092, -.06, 1.46), (.045, -.11, 1.385), (-.02, -.14, 1.29), (-.085, -.15, 1.19), (-.125, -.15, 1.105)]
for d, off in ((-1, .012), (1, .019)):
    rows, uvr, L = strip(bt, G(outer, d), 40, .062, off); grid('band', rows, uvr); meta['bandLength'] = L
# Apron and its two side ribbons follow the cloth itself, by its pattern: they stay flat on it in every fold
rest = np.array([v.co[:] for v in m.vertices]); fu, fv = [], []
for t in m.loop_triangles:
    if t.material_index == 0:
        w = [tuple(ul.data[l].uv) for l in t.loops]
        if all(.24 < x[0] < .76 for x in w): fu.append(w); fv.append(t.vertices[:])
fu, fv = np.array(fu), np.array(fv)
A_, B_, C_ = fu[:, 0], fu[:, 1], fu[:, 2]; det = (B_[:, 0] - A_[:, 0]) * (C_[:, 1] - A_[:, 1]) - (C_[:, 0] - A_[:, 0]) * (B_[:, 1] - A_[:, 1])
def at_uv(u, v):
    px, py = u - A_[:, 0], v - A_[:, 1]
    w1 = (px * (C_[:, 1] - A_[:, 1]) - (C_[:, 0] - A_[:, 0]) * py) / det; w2 = ((B_[:, 0] - A_[:, 0]) * py - px * (B_[:, 1] - A_[:, 1])) / det
    i = int(np.argmax(np.minimum(np.minimum(w1, w2), 1 - w1 - w2))); return fv[i], (1 - w1[i] - w2[i], w1[i], w2[i])
def rest_at(u, v): t, w = at_uv(u, v); return sum(rest[t[i]] * w[i] for i in range(3))
us_ = np.linspace(.5, .74, 25)
def reach(v):
    P = np.array([rest_at(u, v) for u in us_]); return np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])
def panel(kind, x0, w0, w1, top, bot, off, nu, nv, x1=None):
    T = trims[kind]; o = len(T['idx'])
    for i in range(nv + 1):
        t = i / nv; v = (lerp(top, bot, t) - .07) / (1.485 - .07); L = reach(v)
        for j in range(nu + 1):
            x = lerp(x0, x0 if x1 is None else x1, t) + (j / nu - .5) * lerp(w0, w1, t)
            u = .5 + math.copysign(float(np.interp(abs(x), L, us_)) - .5, x)
            tr_, w = at_uv(u, v); T['idx'].append(tr_); T['w'].append((w[1], w[2], off)); T['uv'].append((j / nu, i / nv))
    nc = nu + 1
    T['tri'] += [q for i in range(nv) for j in range(nu) for a in (o + i * nc + j,) for q in ((a, a + nc, a + 1), (a + 1, a + nc, a + nc + 1))]
panel('apron', 0, .30, .36, 1.075, .155, .011, 14, 44)
for d in (-1, 1): panel('band', d * .225, .06, .06, 1.075, .30, .009, 4, 36, d * .265)
for k, T in trims.items():
    put(k + '_idx', np.array(T['idx'], np.uint16)); put(k + '_w', np.array(T['w'], np.float32)); put(k + '_uv', np.array(T['uv'], np.float32)); put(k + '_tri', np.array(T['tri'], np.uint16))
    print(k, len(T['idx']), 'points')

# ── Parts that do not bend: where each one is at every instant ──
PARTS = ['head', 'spine_03', 'spine_01', 'hand_l', 'hand_r', 'foot_l', 'foot_r']
C4 = C.to_4x4(); C4i = C4.inverted(); tr = np.empty((NF, len(PARTS), 7), np.float32)
for f, s in enumerate(sol):
    g, yaw = s[2]['root'], s[2]['yaw']; inv = (Matrix.Translation(Vector((g[0], g[1], 0))) @ turn(yaw).to_4x4()).inverted()
    for i, n in enumerate(PARTS):
        M = C4 @ inv @ bone(s, n) @ Matrix.Translation(Hd[n]) @ C4i; q = M.to_quaternion(); p = M.translation
        q = np.array([q.x, q.y, q.z, q.w])
        if f and q @ tr[f - 1, i, 3:] < 0: q = -q
        tr[f, i] = (*p, *q)
put('parts', tr); meta['parts'] = PARTS
grip = np.array([smooth(clamp((e - WALK - PAUSE) / SITTING), .18, .92) for e in secs], np.float32); put('grip', grip)
J = {n: C @ Hd[n] for n in PARTS}
site = lambda a: np.asarray(a) @ Cn.T

# White under-collars and yoke, on the chest
arm.data.pose_position = 'REST'; body.hide_viewport = False; body.modifiers.update() if False else None
bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get()
bm_ = bpy.data.meshes.new_from_object(body.evaluated_get(dg)); bm_.transform(body.matrix_world)
Bc = site(np.array([v.co[:] for v in bm_.vertices])); Bn = site(np.array([v.normal[:] for v in bm_.vertices])); bm_.calc_loop_triangles()
Btri = np.array([t.vertices[:] for t in bm_.loop_triangles]); bbody = BVHTree.FromPolygons([Vector(p) for p in Bc.tolist()], Btri.tolist())
names = [g.name for g in body.vertex_groups]; bones = set(Hd)
def main(v):
    w = [(g.weight, names[g.group]) for g in v.groups if names[g.group] in bones]; return max(w)[1] if w else ''
mb = [main(v) for v in bm_.vertices]
def rigid(name, pos, tri, joint, uv=None, normal=None):
    pos = np.asarray(pos) - np.array(J[joint][:]); q16(name + '_co', pos); put(name + '_tri', np.asarray(tri, np.uint16))
    if uv is not None: put(name + '_uv', np.asarray(uv, np.float32))
inner = [(0, .075, 1.545), (.050, .052, 1.548), (.069, .0, 1.535), (.060, -.05, 1.495), (.026, -.095, 1.425), (-.02, -.12, 1.345), (-.06, -.13, 1.28)]
co_, uv_, tri_ = [], [], []
for d, off in ((-1, .010), (1, .016)):
    rows, uvr, L = strip(bbody, G(inner, d), 34, .056, off); o = len(co_); nc = len(rows[0])
    for r, u in zip(rows, uvr): co_ += [p[:] for p in r]; uv_ += u
    tri_ += [t for i in range(len(rows) - 1) for j in range(nc - 1) for a in (o + i * nc + j,) for t in ((a, a + 1, a + nc), (a + 1, a + nc + 1, a + nc))]
rigid('linen', co_, tri_, 'spine_03', uv_)
keep = [i for i in range(len(Bc)) if mb[i] in ('spine_03', 'spine_02', 'clavicle_l', 'clavicle_r', 'neck_01', 'upperarm_l', 'upperarm_r') and 1.26 < Bc[i, 1] < 1.50 and abs(Bc[i, 0]) < .155]
mp = {v: k for k, v in enumerate(keep)}
rigid('yoke', Bc[keep] + Bn[keep] * .001, [[mp[i] for i in t] for t in Btri.tolist() if all(i in mp for i in t)], 'spine_03')

# Hands: one shape joined, one shape resting; same points
hands = {}
buv = bm_.uv_layers[0]
HU = {}
for sfx in ('_l', '_r'):
    wr, el = np.array((C @ Hd['hand' + sfx])[:]), np.array((C @ Hd['lowerarm' + sfx])[:]); ax = (wr - el) / np.linalg.norm(wr - el)
    ok = {i for i in range(len(Bc)) if mb[i].endswith(sfx) and (mb[i][:-2] in ('hand',) or mb[i][:-5] in ('index', 'middle', 'ring', 'pinky', 'thumb') or (mb[i][:-2] == 'lowerarm' and (Bc[i] - wr) @ ax > -.05))}
    key, I = {}, []
    for t in bm_.loop_triangles:
        if all(v in ok for v in t.vertices):
            r = []
            for l, v in zip(t.loops, t.vertices):
                w = buv.data[l].uv; k = (v, round(w[0], 5), round(w[1], 5)); key.setdefault(k, len(key)); r.append(key[k])
            I.append(r)
    hands[sfx] = (list(key), I); HU[sfx] = np.array([k[1:] for k in key])
arm.data.pose_position = 'POSE'
shapes = {}
for lab, e in (('a', 1.5), ('b', WALK + PAUSE + SITTING + .8)):
    sc.frame_set(PRE + round(e * FPS)); dg = bpy.context.evaluated_depsgraph_get(); mm = bpy.data.meshes.new_from_object(body.evaluated_get(dg)); mm.transform(body.matrix_world)
    for sfx in ('_l', '_r'):
        P, R, _ = rig.solve(e, 0); M = bone((P, R, 0), 'hand' + sfx).inverted()
        shapes[lab + sfx] = site(np.array([(M @ mm.vertices[k[0]].co)[:] for k in hands[sfx][0]]))
allu = np.concatenate([HU['_l'], HU['_r']]); lo, hi = allu.min(0) - .004, allu.max(0) + .004; meta['handBox'] = [float(x) for x in (*lo, *hi)]
for sfx in ('_l', '_r'):
    n = 'hand' + sfx; rigid(n, shapes['a' + sfx], hands[sfx][1], n, (HU[sfx] - lo) / (hi - lo)); q16(n + '_co2', shapes['b' + sfx] - np.array(J[n][:]))
    print(n, len(hands[sfx][0]), 'points; shapes differ by', round(float(np.linalg.norm(shapes['a' + sfx] - shapes['b' + sfx], axis=1).max()), 3))

# Head
H = pickle.load(open(S + '/out/head.pkl', 'rb')); key, I = {}, []
for f_, l_ in zip(H['faces'], H['loops']):
    r = []
    for v, l in zip(f_, l_):
        k = (v, round(float(H['uv'][l][0]), 5), round(float(H['uv'][l][1]), 5)); key.setdefault(k, len(key)); r.append(key[k])
    I.append(r)
ks = list(key); vi = [k[0] for k in ks]
rigid('head', site(H['co'])[vi], I, 'head', [k[1:] for k in ks]); put('head_n', np.round(site(H['normals'])[vi] * 127).astype(np.int8))
bl = site(H['blink'])[vi]; bi = np.where(np.linalg.norm(bl, axis=1) > 2e-4)[0]; put('blink_i', bi.astype(np.uint16)); q16('blink_d', bl[bi])
E = H['eye']; key, I = {}, []
for f_, u_ in zip(E['faces'], E['uv']):
    if any(E['co'][v][0] < 0 for v in f_) or all(u[0] > .86 and u[1] < .14 for u in u_): continue      # the clear cornea
    r = []
    for v, u in zip(f_, u_): k = (v, round(u[0], 5), round(u[1], 5)); key.setdefault(k, len(key)); r.append(key[k])
    I.append(r)
ks = list(key); print('eye', len(ks)); cL = np.array(E['c'][1]); q16('eye_co', site(np.array([E['co'][k[0]] for k in ks]) - cL)); put('eye_tri', np.array(I, np.uint16)); put('eye_uv', np.array([k[1:] for k in ks], np.float32))
meta['eyes'] = [[float(x) for x in (C @ Vector(E['c'][d]) - J['head'])] for d in (1, -1)]
meta['marks'] = {k: ([float(x) for x in (C @ Vector(v) - J['head'])] if isinstance(v, tuple) else float(v) - J['head'].y) for k, v in H['marks'].items()}
rng = np.random.default_rng(3); KEEP = dict(brow=.75, beard=.62, hair=.5); pts, cnt, rad, kind = [], [], [], []
for k, p, r in H['strands']:
    if rng.random() > KEEP[k]: continue
    pts += (site(np.array(p)) - np.array(J['head'][:])).tolist(); cnt.append(len(p)); rad.append(r * KEEP[k] ** -.45); kind.append(('brow', 'beard', 'hair').index(k))
q16('hair_co', pts); put('hair_n', np.array(cnt, np.uint8)); put('hair_r', np.array(rad, np.float32)); put('hair_k', np.array(kind, np.uint8)); print('strands', len(cnt), 'points', len(pts))
meta['foot'] = [float(Hd['foot_l'].z), float(Hd['ball_l'].y - Hd['foot_l'].y)]
meta.update(fps=FPS, frames=NF, k=KC, big=BIG, verts=NV, walk=WALK, pause=PAUSE, sitting=SITTING, waistY=1.075)
# waist outline for the belt, in the frame of spine_01
ring = [i for i in range(NV) if abs(Y[i, 1] - 1.075) < .045 and i in used]
P, R, _ = sol[F0]; print('ring', len(ring))
g, yaw = sol[F0][2]['root'], sol[F0][2]['yaw']; M = (C4 @ (Matrix.Translation(Vector((g[0], g[1], 0))) @ turn(yaw).to_4x4()).inverted() @ bone(sol[F0], 'spine_01') @ Matrix.Translation(Hd['spine_01']) @ C4i).inverted()
rp = np.array([(M @ Vector(Y[i].tolist()))[:] for i in ring]); bc = (rp.max(0) + rp.min(0)) / 2; NA = 64; rr = np.zeros(NA)
for p in rp:
    q = int((math.atan2(p[0] - bc[0], p[2] - bc[2]) / (2 * math.pi) * NA) % NA); rr[q] = max(rr[q], math.hypot(p[0] - bc[0], p[2] - bc[2]))
for _ in range(2): rr = np.array([max(rr[(i + j) % NA] for j in (-1, 0, 1)) for i in range(NA)])
rr = np.array([np.mean([rr[(i + j) % NA] for j in range(-3, 4)]) for i in range(NA)]); put('belt', rr.astype(np.float32)); meta['beltC'] = [float(x) for x in bc]

head, blobs, off = dict(meta=meta, arrays={}), [], 0
for k, a in out.items():
    b = a.tobytes(); pad = (-len(b)) % 4; head['arrays'][k] = [a.dtype.str[1:], off, a.size]; blobs.append(b + b'\0' * pad); off += len(b) + pad
h = json.dumps(head, separators=(',', ':')).encode(); h += b' ' * ((-len(h)) % 4)
open(S + '/out/emperor.bin', 'wb').write(struct.pack('<I', len(h)) + h + b''.join(blobs))
big = sorted(((a.nbytes, k) for k, a in out.items()), reverse=True)[:12]; print('total', round((off + len(h)) / 1024), 'KB', [(k, round(n / 1024)) for n, k in big])
