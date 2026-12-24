"""The courtier, for the site: his robe as an average shape and its deformations, what does not bend as parts that move. Args: robe_name"""
import bpy, bmesh, sys, os, math, json, struct, pickle, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
NAME = sys.argv[sys.argv.index('--') + 1:][0]
bpy.ops.wm.open_mainfile(filepath=f'{S}/out/{NAME}.blend')
sc = bpy.context.scene; robe = bpy.data.objects['robe']; arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
body = next(o for o in bpy.data.objects if o.type == 'MESH' and o.vertex_groups.get('hand_l') and o.name != 'hit')
rig = Rig(arm); Hd = rig.head; FACES = pickle.load(open(S + '/out/faces.pkl', 'rb'))
EVERY = 2; W = np.load(f'{S}/out/{NAME}.npy')[PRE:][EVERY - 1::EVERY]; NF, NV = W.shape[:2]; secs = [(k + 1) * EVERY / FPS for k in range(NF)]
W[..., 2] = np.maximum(W[..., 2], .004)
site = lambda a: np.asarray(a, float) @ np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0]], float).T
C4 = Matrix(((1, 0, 0), (0, 0, 1), (0, -1, 0))).to_4x4(); C4i = C4.inverted()
AW, AH = 2048, 1024
def box(x, y, w, h, m=3): return lambda uv: ((x + m + uv[0] * (w - 2 * m)) / AW, 1 - (y + m + (1 - uv[1]) * (h - 2 * m)) / AH)      # uv in a picture of the atlas (atlas.mjs), whose top left corner is at x, y
A_BODY, A_SLEEVE = box(0, 0, 1024, 1024, 0), box(1024, 512, 512, 512, 0)
A_FACE = [box(1024 + 341 * i, 0, 340, 512, 0) for i in range(3)]; A_HAND = box(1536, 512, 256, 256, 1)
SW = {k: box(x, y, 128, 128, 8) for k, (x, y) in dict(gauze=(1792, 512), ivory=(1920, 512), boot=(1792, 640), sole=(1920, 640), gold=(1792, 768), jade=(1920, 768), eye=(1792, 896), hair=(1920, 896), linen=(1536, 768), grey=(1664, 768)).items()}
meta = dict(fps=FPS / EVERY, frames=NF, kneel=KNEEL, bow=BOW, scale={}, parts=[]); files = {}

class Pack:
    def __init__(self): self.out = {}
    def put(self, n, a): self.out[n] = np.ascontiguousarray(a)
    def q16(self, n, a): a = np.asarray(a, float); s = float(np.abs(a).max()); self.put(n, np.round(a / s * 32767).astype(np.int16)); meta['scale'][n] = s / 32767

# ── Parts: where each is at every instant ──
sol = [rig.solve(e) for e in secs]
def world(s, n):
    if n == 'tablet':
        # Held upright by both hands; then laid on the ground, under his fingers
        P, R, i = s; g = smooth(i['lean'], .10, .95); mid = (P['hand_l'] + P['hand_r']) / 2; Rc = R['spine_03']
        a = Rc @ Vector((0, -.075, .06)) + mid; b = Vector((0, mid.y - .16, .012)); q = (Rc @ Matrix.Rotation(.10, 3, 'X')).to_quaternion().slerp(Matrix.Rotation(math.radians(90), 3, 'X').to_quaternion(), g)
        m = q.to_matrix().to_4x4(); m.translation = a.lerp(b, g); return m
    m = s[1][n].to_4x4(); m.translation = s[0][n]; return m
PARTS = ['head', 'spine_03', 'spine_01', 'hand_l', 'hand_r', 'foot_l', 'foot_r', 'tablet']; tr = np.empty((NF, len(PARTS), 7), np.float32)
for f, s in enumerate(sol):
    for i, n in enumerate(PARTS):
        M = C4 @ world(s, n) @ C4i; q = M.to_quaternion(); q = np.array([q.x, q.y, q.z, q.w])
        if f and q @ tr[f - 1, i, 3:] < 0: q = -q
        tr[f, i] = (*M.translation, *q)
J = {n: (Hd[n] if n in Hd else Vector()) for n in PARTS}
grip = np.array([smooth(s[2]['lean'], .10, .95) for s in sol], np.float32)

# ── Rigid geometry, in the frame of its part ──
class Mesh_:
    def __init__(self): self.co, self.no, self.uv, self.part, self.kind, self.tri, self.co2 = [], [], [], [], [], [], []
    def add(self, part, V, T, uv, kind=0, N=None, V2=None):
        """uv: one per corner (list of triples) or one per vertex. Vertices are split where their uv differs."""
        V = np.asarray(V, float) - np.array(J[part][:]); V2 = V if V2 is None else np.asarray(V2, float) - np.array(J[part][:])
        if N is None:
            N = np.zeros_like(V); a, b, c = (V[[t[i] for t in T]] for i in range(3)); fn = np.cross(b - a, c - a)
            for i in range(3): np.add.at(N, [t[i] for t in T], fn)
            N /= np.linalg.norm(N, axis=1)[:, None] + 1e-12
        key = {}
        for k, t in enumerate(T):
            r = []
            for j, v in enumerate(t):
                w = tuple(uv[k][j]) if len(uv) == len(T) and len(uv[0]) == 3 else tuple(uv[v]); q = (v, round(w[0], 4), round(w[1], 4))
                if q not in key: key[q] = len(self.co); self.co.append(V[v]); self.co2.append(V2[v]); self.no.append(N[v]); self.uv.append(w); self.part.append(PARTS.index(part)); self.kind.append(kind)
                r.append(key[q])
            self.tri.append(r)
def loft(rings, closed=True, cap0=False, cap1=False):
    """Rings of equal length → vertices, triangles."""
    n = len(rings[0]); V = [p for r in rings for p in r]; T = []
    for i in range(len(rings) - 1):
        for j in range(n if closed else n - 1): a, b = i * n + j, i * n + (j + 1) % n; T += [(a, b, a + n), (b, b + n, a + n)]
    for on, i in ((cap0, 0), (cap1, len(rings) - 1)):
        if on: V.append(np.mean(rings[i], 0)); c = len(V) - 1; T += [((i * n + (j + 1) % n, i * n + j, c) if i == 0 else (i * n + j, i * n + (j + 1) % n, c)) for j in range(n)]
    return V, T
def flat(V, sw, k=7.):
    V = np.asarray(V); return [SW[sw]((float(v[0] * k) % 1, float((v[2] + v[1]) * k) % 1)) for v in V]
def fine(level, hi, lo): return hi if level == 'high' else lo

def hat(m, level):
    """Wushamao: two tiers of black gauze, and two long wings."""
    F = FACES[0]; sk = np.array(F['skull']); ez, top = F['eye'][0][2], F['top']; z0 = ez + .034; n = fine(level, 28, 14)
    near = sk[np.abs(sk[:, 2] - (z0 + .012)) < .02]; a = near[:, 0].max() + .008; y0, y1 = near[:, 1].min() - .007, near[:, 1].max() + .008; cy, b = (y0 + y1) / 2, (y1 - y0) / 2
    ring = lambda z, ka, kb, dy=0.: [np.array((math.sin(t) * a * ka, cy + dy - math.cos(t) * b * kb, z + .010 * math.cos(t))) for t in np.linspace(0, 2 * math.pi, n, endpoint=False)]
    zt = top + .012
    V, T = loft([ring(z0, 1, 1), ring(z0 + .012, 1.015, 1.015), ring(lerp(z0, zt, .6), 1.0, 1.0), ring(zt - .010, .93, .93), ring(zt, .80, .80)], cap1=True); m.add('head', V, T, flat(V, 'gauze'))
    up = lambda z, k: ring(z, k * .96, k * .62, b * .33)
    V, T = loft([up(zt - .030, 1), up(zt + .030, 1.0), up(zt + .050, .95), up(zt + .058, .80)], cap1=True); m.add('head', V, T, flat(V, 'gauze'))
    V, T = loft([ring(z0 - .001, 1.03, 1.03), ring(z0 + .014, 1.03, 1.03)]); m.add('head', V, T, flat(V, 'boot'))
    for d in (1, -1):
        L = .30; k = fine(level, 8, 4); rows = []
        for i in range(k + 1):
            t = i / k; hw = lerp(.012, .030, smooth(t, 0, .75)) * (math.sqrt(max(0, 1 - ((t - .86) / .14) ** 2)) if t > .86 else 1) + .0004; x = d * (a * .55 + t * L); z = z0 + .030 + .014 * t * t; y = y1 - .004 - .012 * t
            rows.append([np.array((x, y - .0022, z - hw)), np.array((x, y - .0022, z + hw)), np.array((x, y + .0022, z + hw)), np.array((x, y + .0022, z - hw))])
        V, T = loft(rows, cap1=True); T = T if d < 0 else [t[::-1] for t in T]; m.add('head', V, T, flat(V, 'gauze'), kind=1)       # kind 1: only some wear the wings

def tablet(m):
    w, h, n = .034, .20, 6; rows = []
    for z, k in ((-h, .82), (-h * .3, .92), (h * .6, 1), (h * .94, .96), (h, .80)):
        f = [np.array((x * w * k, .010 * x * x - .0035, z)) for x in np.linspace(-1, 1, n)]; rows.append(f + [p + np.array((0, .007, 0)) for p in f[::-1]])
    V, T = loft(rows, cap0=True, cap1=True); m.add('tablet', V, T, flat(V, 'ivory', 2.5))

def tube(L, r, n, w=1.):
    L = [np.array(p) for p in L]; R = []
    for i, p in enumerate(L):
        t = L[(i + 1) % len(L)] - L[i - 1]; t /= np.linalg.norm(t); up = np.array((0, 0, 1.)); s = np.cross(t, up); s /= np.linalg.norm(s) + 1e-9; u = np.cross(s, t)
        R.append([p + (s * math.cos(q) + u * math.sin(q) * w) * r for q in np.linspace(0, 2 * math.pi, n, endpoint=False)])
    R.append(R[0]); return loft(R)
def around(P, c, n):
    """Outline of a cloud of points, seen from above: n points at equal angles."""
    q = np.arctan2(P[:, 0] - c[0], -(P[:, 1] - c[1])); r = np.hypot(P[:, 0] - c[0], P[:, 1] - c[1]); A = np.linspace(-math.pi, math.pi, n, endpoint=False); o = []
    for a in A: d = np.abs((q - a + math.pi) % (2 * math.pi) - math.pi); i = d < math.pi / 10; o.append((a, r[i].max() if i.any() else 0, np.median(P[i, 2]) if i.any() else 0))
    return o
rm = robe.data; X0 = W[2]                                                                                          # the robe while he stands
iS1, iS3 = (world(sol[2], n) @ Matrix.Translation(-Hd[n]) for n in ('spine_01', 'spine_03'))
back1, back3 = np.array(iS1.inverted()), np.array(iS3.inverted()); h_ = lambda M, P: np.c_[P, np.ones(len(P))] @ M.T[:, :3]
def belt(m, level):
    P = h_(back1, X0); P = P[(np.abs(P[:, 2] - 1.075) < .05) & (np.hypot(P[:, 0], P[:, 1]) < .24)]; c = (P.max(0) + P.min(0)) / 2; n = fine(level, 40, 18)
    R = around(P, c, n); r = np.array([x[1] for x in R]); r = np.array([max(r[(i + j) % n] for j in (-1, 0, 1)) for i in range(n)]) + .010; r = (np.roll(r, 1) + r + np.roll(r, -1)) / 3
    L = [np.array((c[0] + math.sin(a) * k, c[1] - math.cos(a) * k, 1.072 - .022 * math.cos(a))) for (a, _, _), k in zip(R, r)]
    V, T = tube(L, .0085, 6, 2.6); m.add('spine_01', V, T, flat(V, 'boot'))
    k = fine(level, 11, 7)
    for i in range(k):       # plates of jade in gold, in front
        a = (i / (k - 1) - .5) * 2.1; j = int((a + math.pi) / (2 * math.pi) * n) % n; p = L[j]; o = np.array((math.sin(a), -math.cos(a), 0)); t = np.array((math.cos(a), math.sin(a), 0)); w = .020 if i != k // 2 else .030
        for s, off, sw in ((1., .011, 'gold'), (.74, .0135, 'jade')):
            q = [p + o * off + t * w * s * x + np.array((0, 0, .021 * s * z)) for x, z in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; q += [v - o * .008 for v in q]
            m.add('spine_01', q, [(0, 1, 2), (0, 2, 3), (0, 4, 5), (0, 5, 1), (1, 5, 6), (1, 6, 2), (2, 6, 7), (2, 7, 3), (3, 7, 4), (3, 4, 0)], flat(q, sw))
def collar(m, level):
    e = {}
    for p in rm.polygons:
        for a, b in p.edge_keys: e[(a, b)] = e.get((a, b), 0) + 1
    P0 = np.array([v.co[:] for v in rm.vertices]); rim = {v for (a, b), n in e.items() if n == 1 for v in (a, b)}; P = h_(back3, X0)
    nk = np.array([P[v] for v in rim if P[v][2] > 1.30 and np.hypot(P[v][0], P[v][1]) < .16]); c = (nk.max(0) + nk.min(0)) / 2; n = fine(level, 30, 16); R = around(nk, c, n)
    L = [np.array((c[0] + math.sin(a) * r, c[1] - math.cos(a) * r, z + .002)) for a, r, z in R]; L = [(L[i - 1] + 2 * L[i] + L[(i + 1) % n]) / 4 for i in range(n)]
    V, T = tube(L, .010, 6); m.add('spine_03', V, T, flat(V, 'boot'))
    inn = lambda k, dz: [np.array((c[0] + (p[0] - c[0]) * k, c[1] + .006 + (p[1] - c[1]) * k, p[2] + dz)) for p in L]
    V, T = loft([inn(1.0, -.004), inn(.90, .014), inn(.86, .026), inn(.80, .024)]); m.add('spine_03', V, T, flat(V, 'linen'))

arm.data.pose_position = 'REST'; body.hide_viewport = False; bpy.context.view_layer.update()
base = bpy.data.meshes.new_from_object(body.evaluated_get(bpy.context.evaluated_depsgraph_get())); base.transform(body.matrix_world); gn = [g.name for g in body.vertex_groups]; bones = set(Hd)
def main(v): w = [(g.weight, gn[g.group]) for g in v.groups if gn[g.group] in bones]; return max(w)[1] if w else ''
mb = [main(v) for v in base.vertices]
def cut(keep, ratio, grow=0.):
    """A lighter copy of a region of the body."""
    b = base.copy(); o = bpy.data.objects.new('cut', b); sc.collection.objects.link(o); bm = bmesh.new(); bm.from_mesh(b); bm.verts.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[bm.verts[i] for i in range(len(bm.verts)) if i not in keep], context='VERTS'); bm.to_mesh(b); bm.free()
    if grow:
        for v in b.vertices: v.co += v.normal * grow
    d = o.modifiers.new('d', 'DECIMATE'); d.ratio = ratio; bpy.context.view_layer.update(); m = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); m.calc_loop_triangles(); bpy.data.objects.remove(o); return m
FING = ('index', 'middle', 'ring', 'pinky', 'thumb'); HB = None
posed = {}
for lab, e in (('a', 1.), ('b', END_ - .1)):
    arm.data.pose_position = 'POSE'; sc.frame_set(PRE + round(e * FPS)); m_ = bpy.data.meshes.new_from_object(body.evaluated_get(bpy.context.evaluated_depsgraph_get())); m_.transform(body.matrix_world); posed[lab] = (rig.solve(e), np.array([v.co[:] for v in m_.vertices]))
from mathutils.kdtree import KDTree
def hands(m, level):
    global HB
    regions = {}
    for sfx in ('_l', '_r'):
        wr, el = np.array(Hd['hand' + sfx][:]), np.array(Hd['lowerarm' + sfx][:]); ax_ = (wr - el) / np.linalg.norm(wr - el)
        keep = {i for i, v in enumerate(base.vertices) if mb[i].endswith(sfx) and (mb[i][:-2] == 'hand' or mb[i][:-5] in FING or (mb[i][:-2] == 'lowerarm' and (np.array(v.co[:]) - wr) @ ax_ > -.06))}
        regions[sfx] = (keep, cut(keep, fine(level, .34, .14)))
    own = {}
    for q in base.polygons:
        for l, v in zip(q.loop_indices, q.vertices): own.setdefault(v, base.uv_layers[0].data[l].uv[:])
    palm = {i for i in range(len(mb)) if mb[i][:-2] == 'hand' or mb[i][:-5] in FING}; al = np.array([own[i] for i in palm]); HB = HB or (np.quantile(al, .01, 0) - .012, np.quantile(al, .99, 0) + .012); lo, hi = HB; palm = {i for i in palm if (own[i] > lo).all() and (own[i] < hi).all()}; print('  hands in their picture', lo, hi)
    for sfx, (keep, me) in regions.items():
        kd = KDTree(len(keep)); [kd.insert(base.vertices[i].co, i) for i in keep]; kd.balance(); near = [kd.find(v.co)[1] for v in me.vertices]; sh = {}; kp = KDTree(len(palm)); [kp.insert(base.vertices[i].co, i) for i in palm]; kp.balance(); own_ = [own[kp.find(v.co)[1]] for v in me.vertices]
        for lab, (s, P) in posed.items(): M = (world(s, 'hand' + sfx) @ Matrix.Translation(-Hd['hand' + sfx])).inverted(); sh[lab] = np.array([(M @ Vector(P[i].tolist()))[:] for i in near])
        ul = me.uv_layers[0]
        def skin(l, v): w = np.array(ul.data[l].uv[:]); w = w if (w > lo).all() and (w < hi).all() else np.array(own_[v]); return A_HAND(tuple((w - lo) / (hi - lo)))      # the wrist is painted like the hand it belongs to
        m.add('hand' + sfx, sh['a'], [t.vertices[:] for t in me.loop_triangles], [[skin(l, v) for l, v in zip(t.loops, t.vertices)] for t in me.loop_triangles], V2=sh['b'])
def boots(m, level):
    for sfx in ('_l', '_r'):
        me = cut({i for i, v in enumerate(base.vertices) if mb[i].endswith(sfx) and mb[i][:-2] in ('foot', 'ball', 'calf') and v.co.z < .13}, fine(level, .14, .05), .010); V = np.array([v.co[:] for v in me.vertices])
        m.add('foot' + sfx, V, [t.vertices[:] for t in me.loop_triangles], [[(SW['sole'] if V[list(t.vertices)][:, 2].max() < .022 else SW['boot'])((.5, .5))] * 3 for t in me.loop_triangles])
def head(m, level, i):
    F = FACES[i]; L = F['levels'][level]; m.add('head', L['co'], L['tri'], [[A_FACE[i](w) for w in t] for t in L['uv']], N=L['no'])
    n, k = fine(level, 10, 6), fine(level, 6, 4)
    for c in F['eye']:       # the front of each eye, looking down
        V, r = [], F['er'] * .985; g = Matrix.Rotation(.30, 3, 'X'); uv = []
        for a in range(k + 1):
            for b in range(n): t = a / k * 1.15; q = b / n * 2 * math.pi; p = g @ Vector((math.sin(t) * math.sin(q), -math.cos(t), math.sin(t) * math.cos(q))); V.append(np.array(c) + np.array(p[:]) * r); s = min(1, a / k); uv.append(SW['eye']((.5 + .5 * s * math.sin(q), .5 + .5 * s * math.cos(q))))
        T = [t for a in range(k) for b in range(n) for t in ((a * n + b, a * n + (b + 1) % n, (a + 1) * n + b), (a * n + (b + 1) % n, (a + 1) * n + (b + 1) % n, (a + 1) * n + b))]; m.add('head', V, [t[::-1] for t in T], uv)
    for l in F['locks']: V = np.array(l); m.add('head', V, [t for j in range(len(l) // 2 - 1) for t in ((j * 2, j * 2 + 1, j * 2 + 2), (j * 2 + 1, j * 2 + 3, j * 2 + 2))], flat(V, 'grey' if F['grey'] else 'hair', 20), kind=2)

# ── The robe ──
site3 = lambda P: P @ np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]], float)
assert np.allclose(site3(np.array([[1., 2, 3]])), site(np.array([[1., 2, 3]])))
def cloth(p, level, K, BIG):
    ul = rm.uv_layers[0]; rm.calc_loop_triangles(); X = site3(W)
    def corner(l, mi): w = ul.data[l].uv; return A_BODY((w[0], w[1])) if mi == 0 else A_SLEEVE((w[0], w[1]))
    if level == 'high': tri = [(t.vertices[:], [corner(l, t.material_index) for l in t.loops]) for t in rm.loop_triangles]; use = np.arange(NV)
    else:
        rm.vertices.foreach_set('co', W[2].astype(np.float32).ravel()); rm.update(); o = robe; d = o.modifiers.new('d', 'DECIMATE'); d.ratio = .24; bpy.context.view_layer.update()
        m = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); o.modifiers.clear(); m.calc_loop_triangles(); kd = KDTree(NV); [kd.insert(Vector(q.tolist()), i) for i, q in enumerate(W[2])]; kd.balance(); near = [kd.find(v.co)[1] for v in m.vertices]; u2 = m.uv_layers[0]
        use = np.array(sorted(set(near))); at = {v: i for i, v in enumerate(use)}
        tri = [([at[near[v]] for v in t.vertices], [(A_BODY if t.material_index == 0 else A_SLEEVE)(tuple(u2.data[l].uv)) for l in t.loops]) for t in m.loop_triangles]; tri = [t for t in tri if len(set(t[0])) == 3]
    X = X[:, use]; mean = X.mean(0); D = (X - mean).reshape(NF, -1); U, sv, Vt = np.linalg.svd(D, full_matrices=False); coef = U[:, :K] * sv[:K]; B = Vt[:K]; amp = np.abs(B).max(1); coef = coef * amp; B = B / amp[:, None]
    b16 = np.round(B[:BIG] * 32767).astype(np.int16); b8 = np.round(B[BIG:] * 127).astype(np.int8); e = np.linalg.norm((D - coef @ np.concatenate([b16 / 32767., b8 / 127.])).reshape(NF, -1, 3), axis=2)
    print(level, 'robe', len(use), 'points', len(tri), 'triangles; as stored, mean', round(float(e.mean()) * 1000, 2), 'mm, 99%', round(float(np.quantile(e, .99)) * 1000, 1), 'mm')
    p.q16('mean', mean); p.put('basis16', b16); p.put('basis8', b8); p.put('coef', coef.astype(np.float32)); key, src, uv, idx = {}, [], [], []
    for vs, us in tri:
        for v, w in zip(vs, us):
            k = (int(v), round(w[0], 4), round(w[1], 4))
            if k not in key: key[k] = len(src); src.append(k[0]); uv.append(w)
            idx.append(key[k])
    p.put('robe_v', np.array(src, np.uint16)); p.put('robe_uv', np.round(np.array(uv) * 65535).clip(0, 65535).astype(np.uint16)); p.put('robe_i', np.array(idx, np.uint16)); return dict(k=K, big=BIG, verts=len(use))

for level, K, BIG in (('high', 22, 7), ('low', 14, 5)):
    meta['scale'] = {}; p = Pack(); info = cloth(p, level, K, BIG); p.put('parts', tr); p.put('grip', grip)
    sets = {'trim': lambda m: (hat(m, level), tablet(m), belt(m, level), collar(m, level), boots(m, level)), 'hands': lambda m: hands(m, level), **{f'head{i}': (lambda m, i=i: head(m, level, i)) for i in range(3)}}
    for n, make in sets.items():
        m = Mesh_(); make(m); p.q16(n + '_co', site(m.co)); p.put(n + '_n', np.round(site(m.no) * 127).astype(np.int8)); p.put(n + '_uv', np.round(np.clip(np.array(m.uv), 0, 1) * 65535).astype(np.uint16)); p.put(n + '_part', np.array(m.part, np.uint8)); p.put(n + '_kind', np.array(m.kind, np.uint8)); p.put(n + '_i', np.array(m.tri, np.uint16))
        if n == 'hands': p.q16(n + '_co2', site(m.co2))
        print(' ', n, len(m.co), 'points', len(m.tri), 'triangles')
    head_ = dict(meta=dict(meta, **info, partNames=PARTS), arrays={}); blobs, off = [], 0
    for k, a in p.out.items(): b = a.tobytes(); pad = (-len(b)) % 4; head_['arrays'][k] = [a.dtype.str[1:], off, a.size]; blobs.append(b + b'\0' * pad); off += len(b) + pad
    h = json.dumps(head_, separators=(',', ':')).encode(); h += b' ' * ((-len(h)) % 4); open(f'{S}/out/court{"" if level == "high" else "-low"}.bin', 'wb').write(struct.pack('<I', len(h)) + h + b''.join(blobs)); print(level, round((off + len(h)) / 1024), 'KB', NF, 'frames')
json.dump(dict(hand=[float(x) for x in (*HB[0], *HB[1])]), open(S + '/out/atlas.json', 'w'))
