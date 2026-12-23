"""
Everything the site needs of whoever comes before the giant: what each point is made of, where it is
on its cloth, how much it sees of what lights it, and how freely it moves. They stand against the light:
long rows of lamps at the foot of the cloths, on their left and on their right, the haze ahead.

    ../emperor/bl.sh ../visitor/pack.py [low]        (after hair.py; writes $PALAIS_WORK/visitor/out/visitor[-low].bin)
    node publish.mjs                                 (from there to public/palais)

Metres; they face -z, their right is +x.
"""
import bpy, json, math, os, struct, sys, time
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'emperor'))
from drape import *
OUT = os.path.join(os.environ['PALAIS_WORK'], 'visitor', 'out'); LOW = 'low' in sys.argv; LESS = .42 if LOW else 1
KIND = {k: i for i, k in enumerate(('cloak', 'mantle', 'coat', 'skin', 'hair', 'gold', 'belt', 'bracer', 'scabbard', 'boots', 'collar', 'lining', 'cord', 'silver', 'plates', 'sash', 'cuffs', 'tassel', 'stone', 'linen', 'face', 'eye'))}
B, H, C, G = (np.load(f'{OUT}/{k}.npz') for k in ('body', 'hair', 'coat', 'gear')); C = {**C, **{k: v for f in ('skirt', 'sleeves', 'cloak') for k, v in np.load(f'{OUT}/{f}.npz').items()}}
NARROW = .93                                                             # the film saw him a little thinner than he is
there = lambda p: np.asarray(p, float) * [-NARROW, 1, -1]                 # they turn their back to us
joint = lambda pose, n: there(site(B[f'{pose}_at_{n}']))
g = lambda k: (there(C[k + '_p']), C[k + '_t'].astype(int), C[k + '_uv'])
flesh = lambda k: (there(site(B[k + '_p'])), B[k + '_t'].astype(int), None)
hair_ = lambda k: (there(H[k + '_p']), H[k + '_t'].astype(int), H[k + '_uv'] if k + '_uv' in H else None)
# (group, what, geometry, how many triangles are enough, and how freely it moves when that is known)
PIECES = [('cloak', 'cloak', g('cloak'), 16000, None), ('body', 'coat', g('skirt'), 3200, None), ('body', 'face', flesh('lowered_head'), 3600 if LOW else 3800, None), ('body', 'hair', hair_('hair_mass'), 2400, None), ('body', 'gold', hair_('belt_ring'), 9999, None), ('body', 'eye', hair_('eyes'), 9999, None), ('body', 'boots', g('boots'), 700, None)]
for p in ('raised', 'lowered'): PIECES += [(p, 'coat', g('coat_' + p), 1500, None), (p, 'coat', g('sleeve_' + p), 4200, None), (p, 'skin', flesh(p + '_hand'), 1600, None)]
for k, (group, what) in json.loads(str(G['table'])).items(): PIECES.append((group, what, (there(G[k + '_p']), G[k + '_t'].astype(int), G[k + '_uv']), 700 if LOW else 9999, G[k + '_free']))
tree_of = lambda p, t: BVHTree.FromPolygons([Vector(v) for v in p], [tuple(map(int, f)) for f in t])
unit = lambda v: v / (np.linalg.norm(v) + 1e-9)
far_from_line = lambda p, *line: np.min([np.linalg.norm(p - a - np.clip((p - a) @ (b - a) / ((b - a) @ (b - a)), 0, 1)[:, None] * (b - a), axis=1) for a, b in zip(line[:-1], line[1:])], 0)

def without(p, t, hidden): ids, new = np.unique(t[~hidden[t].all(1)], return_inverse=True); return p[ids], new.reshape(-1, 3), ids
MASS = tree_of(*hair_('hair_mass')[:2]); buried = lambda p: np.array([(lambda c, n, *_: (Vector(q) - c).dot(n) < -.0025)(*MASS.find_nearest(Vector(q))) for q in p])
def bared(p, t, enough):
    """His head: what lies under the hair is dropped, his right ear and his profile stay as they were cut; on phones they only go last."""
    p, t, _ = without(p, t, buried(p) | (p[:, 1] < 1.50))
    whole = (np.linalg.norm(p - there(H['ear']), axis=1) < .046) | (far_from_line(p, *there(H['profile'])) < .017); me = bpy.data.meshes.new('h'); me.from_pydata([tuple(v) for v in p], [], [tuple(map(int, f)) for f in t]); o = bpy.data.objects.new('h', me); bpy.context.scene.collection.objects.link(o)
    w = o.vertex_groups.new(name='w'); w.add(np.nonzero(~whole)[0].tolist(), 1., 'REPLACE'); LOW and w.add(np.nonzero(whole)[0].tolist(), .3, 'REPLACE'); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, enough / len(t)); m.vertex_group = 'w'; e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); return np.array([v.co[:] for v in e.vertices]), tris([tuple(f.vertices) for f in e.polygons])
def carried(p, old, t, known):
    """What was known of a surface, on a lighter version of it."""
    tree = tree_of(old, t); out = np.zeros((len(p), known.shape[1]))
    for i, q in enumerate(p):
        c, _, f, _ = tree.find_nearest(Vector(q)); a, b, d = old[t[f]]; v0, v1, v2 = b - a, d - a, np.array(c) - a
        d00, d01, d11, d20, d21 = v0 @ v0, v0 @ v1, v1 @ v1, v2 @ v0, v2 @ v1; m = d00 * d11 - d01 * d01 or 1; v, w = (d11 * d20 - d01 * d21) / m, (d00 * d21 - d01 * d20) / m; out[i] = known[t[f]].T @ np.array([1 - v - w, v, w])
    return out
def welded(p, t):
    """A tube closed on itself: two points at the same place are one, or lightening it would open cracks along its seam."""
    at = {}; root = np.array([at.setdefault(tuple(k), i) for i, k in enumerate(np.round(p, 6))]); ids, new = np.unique(root[t], return_inverse=True); new = new.reshape(-1, 3)
    return p[ids], new[(new[:, 0] != new[:, 1]) & (new[:, 1] != new[:, 2]) & (new[:, 2] != new[:, 0])], ids
def edges(t): e = np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]); return np.unique(np.sort(e, 1), axis=0)
def blurred(w, t, n):
    e = edges(t); deg = np.maximum(1, np.bincount(e.ravel(), minlength=len(w)))
    for _ in range(n): s = np.bincount(e[:, 0], w[e[:, 1]], len(w)) + np.bincount(e[:, 1], w[e[:, 0]], len(w)); w = .5 * w + .5 * s / deg
    return w
def crests(p, t, n):
    """-1..1: hollow of a fold .. its crest."""
    e = edges(t); d = p[e[:, 0]] - p[e[:, 1]]; l = np.maximum(1e-9, (d ** 2).sum(1)); deg = np.maximum(1, np.bincount(e.ravel(), minlength=len(p)))
    h = (np.bincount(e[:, 0], (n[e[:, 0]] * d).sum(1) / l, len(p)) - np.bincount(e[:, 1], (n[e[:, 1]] * d).sum(1) / l, len(p))) / deg
    return blurred(np.clip(h * .04, -1, 1), t, 1)
def around(p, t, axis, ref):
    """Metres around a limb, then along it. Its seam, opposite `ref`, is cut open: nothing is smeared across it."""
    axis = np.array(axis, float); best = np.full(len(p), 9.); along, ang = np.zeros(len(p)), np.zeros(len(p)); done = 0
    for a, b in zip(axis[:-1], axis[1:]):
        d = b - a; l = np.linalg.norm(d); d = d / l; k = np.clip((p - a) @ d, 0, l); o = p - a - k[:, None] * d; r = np.linalg.norm(o, axis=1); x = unit(ref - d * (ref @ d)); y = np.cross(d, x)
        near = r < best; best = np.where(near, r, best); along = np.where(near, done + (p - a) @ d, along); ang = np.where(near, np.arctan2(o @ y, o @ x), ang); done += l
    wide = float(np.median(best)); t = t.copy(); P, A, L, src = list(p), list(ang), list(along), list(range(len(p))); twin = {}
    for f in np.nonzero(np.ptp(ang[t], axis=1) > math.pi)[0]:
        for k in range(3):
            i = t[f, k]
            if ang[i] < 0:
                if i not in twin: twin[i] = len(P); P.append(p[i]); A.append(ang[i] + 2 * math.pi); L.append(along[i]); src.append(i)
                t[f, k] = twin[i]
    return np.array(src), t, np.stack([np.array(A) * wide, np.array(L)], 1)
def combed(p, t, *more):
    """The same faces, each next to the one before, and points numbered as they are met: neighbours pack tight."""
    share = {}
    for f, (a, b, c) in enumerate(t):
        for e in ((a, b), (b, c), (c, a)): share.setdefault((min(e), max(e)), []).append(f)
    seen, order = np.zeros(len(t), bool), []
    for start in range(len(t)):
        if seen[start]: continue
        stack = [start]
        while stack:
            f = stack.pop()
            if seen[f]: continue
            seen[f] = True; order.append(f); a, b, c = t[f]
            for e in ((a, b), (b, c), (c, a)): stack += [k for k in share[(min(e), max(e))] if not seen[k]]
    t = t[order]; first, at = np.unique(t.ravel(), return_index=True); ids = first[np.argsort(at)]; new = np.zeros(len(p), int); new[ids] = np.arange(len(ids))
    return (p[ids], new[t], *(m[ids] for m in more))

# ── Lighter pieces, with what is known of them ──
S, E, W = {}, {}, {}
for q in ('raised', 'lowered'): S[q], E[q], W[q] = (joint(q, n + '_r') for n in ('upperarm', 'lowerarm', 'hand'))
hips = joint('lowered', 'pelvis'); under = tree_of(*(lambda a, b: (np.concatenate([a[0], b[0]]), np.concatenate([a[1], b[1] + len(a[0])])))(g('coat_lowered'), g('skirt')))
off = lambda q, a, b: np.linalg.norm(q - a - np.clip((q - a) @ (b - a) / ((b - a) @ (b - a)), 0, 1)[:, None] * (b - a), axis=1)
made, t0 = [], time.time()
for group, what, (p, t, uv), enough, free in PIECES:
    if what == 'coat' and group in S and free is None: p, t, ids = welded(p, t); uv = uv[ids]
    n = normals(p, t); cloth_ = what in ('cloak', 'coat', 'skin', 'face') and free is None; known = np.zeros((len(p), 7)); known[:, 4] = crests(p, t, n) if cloth_ else 0
    if uv is not None: known[:, :4] = uv
    if free is not None: known[:, 5:] = free
    # The collar behind his neck is never seen, under his hair and his cloak; but the lightning would draw it through them, and the top of the cloak through his hair
    if what == 'cloak' and free is None: p, t, ids = without(p, t, buried(p)); known = known[ids]
    if free is not None and group == 'cloak' and what != 'cloak': o = p - joint('lowered', 'neck_01'); a = np.degrees(np.arctan2(-o[:, 0], o[:, 2])); p, t, ids = without(p, t, (np.hypot(o[:, 0], o[:, 2]) < .17) & (o[:, 1] > -.09) & (a > -34) & (a < 116)); known = known[ids]
    q, enough = p, max(260, enough * LESS)
    if len(t) > enough: q, s = bared(p, t, enough) if what == 'face' else lighter(p, t, enough / len(t)); known = carried(q, p, t, known); t = s
    if what == 'coat' and group in S and free is None:
        # Its weave follows the arm on the arm, his body on the rest
        near = np.minimum(off(q, S[group], E[group]), off(q, E[group], W[group])) < .11; side_ = near[t].sum(1) >= 2; parts = []
        for mask, axis, ref in ((side_, [S[group], E[group], W[group]], V(1, .3, 0)), (~side_, [V(hips[0], 1.6, hips[2]), V(hips[0], 0, hips[2])], V(0, 0, 1))):
            ids, new = np.unique(t[mask], return_inverse=True); src, tt, u = around(q[ids], new.reshape(-1, 3), axis, ref); k = known[ids][src]; k[:, :2] = u; parts.append((q[ids][src], tt, k))
        t = np.concatenate([parts[0][1], parts[1][1] + len(parts[0][0])]); q, known = np.concatenate([parts[0][0], parts[1][0]]), np.concatenate([parts[0][2], parts[1][2]])
    q, t, known = combed(q, t, known); n = normals(q, t)
    # (a seam in the measures is not a seam in the cloth: both of its sides look the same way)
    at = {}; twin = np.array([at.setdefault(tuple(k), i) for i, k in enumerate(np.round(q, 5))]); m = np.zeros_like(n); np.add.at(m, twin, n); n = m[twin]; n /= np.maximum(1e-9, np.linalg.norm(n, axis=1, keepdims=True))
    # Every face looks outward: cloth has two sides, and the one that is seen is that one
    if what == 'cloak' and free is None and ((q - q.mean(0) * [1, 0, 1] - V(0, 1, 0) * q[:, 1:2]) * n).sum(1).mean() < 0: t, n = t[:, ::-1], -n
    # How freely it moves
    m = known[:, 5:].copy(); y = q[:, 1]
    if what == 'cloak' and free is None: m[:, 0] = blurred(np.array([under.find_nearest(Vector(v))[3] for v in q]).clip(0, .06) / .06 * smooth(-y, -1.44, -1.15), t, 8); hung = tree_of(q, t); loose = (q, t, m[:, :1].copy())
    elif group == 'cloak' and what in ('lining', 'cord') and y.min() < 1.2: m[:, :1] = carried(q, loose[0], loose[1], loose[2])
    elif group in S and free is None:
        a, b, c = S[group], E[group], W[group]; d = unit(b - a); m[:, 0] = smooth((q - a) @ d, -.02, .14) * smooth(-np.minimum(off(q, a, b), off(q, b, c)), -.15, -.09); m[:, 1] = smooth(off(q, a, b) - off(q, b, c), -.04, .04); m = np.ones_like(m) if what != 'coat' else m
    elif what == 'coat' and free is None: m[:, 0] = .5 * smooth(-y, -1.02, -.6)
    elif what in ('face', 'hair'): m[:, 1] = smooth(y, *((1.46, 1.58) if what == 'hair' else (1.44, 1.56)))
    elif what in ('gold', 'eye'): m[:, 1] = 1
    made.append([group, what, q, t, n, known, m])
print('lighter', round(time.time() - t0), 's'); t0 = time.time()

def scene_of(groups):
    P, T, n = [], [], 0
    for grp, _, p, t, *_ in made:
        if grp in groups: P.append(p); T.append(t + n); n += len(p)
    return tree_of(np.concatenate(P), np.concatenate(T))
stand = {q: scene_of(('cloak', 'body', 'hip', q)) for q in ('lowered', 'raised')}
# The cloths light them from behind as much as from ahead
LAMPS = [cone((-1, .10, .15), .80, 28), cone((1, .10, .15), .80, 28), cone((0, .5, -1), .55, 14)]
ALL = cone((0, 1, 0), 1.5, 18) + cone((0, -.15, 1), 1.2, 14)
def lit_at(tree, p, n, away=.005):
    """What a point sees of the lamps on the left, on the right, of the haze ahead, and of the air around it."""
    out = np.zeros((len(p), 4))
    for i, (a, b) in enumerate(zip(p, n)):
        a, b = Vector(a), Vector(b)
        for k, L in enumerate(LAMPS): o = a + b * away + L[0] * .004; out[i, k] = sum(1 for d in L if not tree.ray_cast(o, d, 2.5)[0]) / len(L)
        up = [d for d in ALL if d.dot(b) > .05]; o = a + b * (away + .001); out[i, 3] = sum(1 for d in up if not tree.ray_cast(o, d, .4)[0]) / max(1, len(up))
    return out

def pieces(p, t):
    """Which piece of a whole each face belongs to: what holds together by its points."""
    at = {}; root = np.array([at.setdefault(tuple(k), i) for i, k in enumerate(np.round(p, 5))])
    while True:
        low = root[root[t]].min(1); new = root.copy(); np.minimum.at(new, root[t].ravel(), np.repeat(low, 3)); np.minimum.at(new, t.ravel(), np.repeat(low, 3)); new = new[new]
        if (new == root).all(): return root[t[:, 0]]
        root = new
SPHERE = [d for a in ((0, 1, 0), (0, -1, 0)) for d in cone(a, 1.57, 26)]
def outward(tree, p, t, n):
    """Each piece shows the side that sees the most of what is around it."""
    of, t, n, turned = pieces(p, t), t.copy(), n.copy(), 0
    for k in np.unique(of):
        mine = of == k; ids = np.unique(t[mine]); some = ids[np.linspace(0, len(ids) - 1, min(len(ids), 40)).astype(int)]; free = [0, 0]
        for i in some:
            for j, side in enumerate((1, -1)): b = Vector(n[i]) * side; o = Vector(p[i]) + b * .0025; free[j] += sum(1 for d in SPHERE if d.dot(b) > .1 and not tree.ray_cast(o, d, .5)[0])
        if free[1] > free[0]: t[mine] = t[mine][:, ::-1]; n[ids] *= -1; turned += mine.sum()
    return t, n, turned

head, blobs, n_ = {}, [], 0
def put(name, a, kind):
    global n_
    a = np.asarray(a).ravel(); b = a.astype({'i2': '<i2', 'u2': '<u2', 'i1': 'i1', 'u1': 'u1'}[kind]).tobytes(); b += b'\0' * (-len(b) % 4); head[name] = [kind, n_, int(a.size)]; blobs.append(b); n_ += len(b)
UNIT = 1 / 16000; byte = lambda x: np.round(np.clip(x, 0, 1) * 255)
groups = {}
# Hair weighs on what it lies on: a soft dark line around it, on cloth and on skin
def near_to(*families):
    who = H['own']; q = there(H['line'])[np.repeat(np.isin(who[:, 0], families) & ((who[:, 0] != 2) | (who[:, 3] > 1)), H['count'])]; k = KDTree(len(q)); [k.insert(Vector(v), i) for i, v in enumerate(q)]; k.balance(); return lambda p, soft: np.exp(-(np.array([k.find(Vector(v))[2] for v in p]) / soft) ** 2)
lain, grown = near_to(2), near_to(6, 7)
for group, what, p, t, n, known, m in made:
    around_ = stand['raised' if group == 'raised' else 'lowered']
    if what not in ('cloak', 'skin', 'hair', 'boots', 'face', 'eye'): t, n, turned = outward(around_, p, t, n); turned and print(group, what, turned, 'of', len(t), 'faces turned around')
    lit = lit_at(around_, p, n)
    if group == 'cloak': weighs = lain(p, .034); lit[:, :2] *= 1 - .5 * weighs[:, None]; lit[:, 3] *= 1 - .65 * weighs
    if what == 'face': lit *= 1 - .85 * np.maximum(grown(p, .004), np.exp(-(np.array([MASS.find_nearest(Vector(q))[3] for q in p]) / .010) ** 2))[:, None]
    # What no light ever reaches is never seen either
    if what in ('coat', 'boots', 'sash', 'belt'): seen = lit[t].max((1, 2)) > 0; ids, new = np.unique(t[seen], return_inverse=True); p, n, known, m, lit, t = p[ids], n[ids], known[ids], m[ids], lit[ids], new.reshape(-1, 3)
    groups.setdefault(group, []).append((p, n, known, m, lit, np.full(len(p), KIND[what]), t))
for group, parts in groups.items():
    P, N, K, M, L, what, T = zip(*parts); base = np.cumsum([0] + [len(x) for x in P]); P, N, K, M, L, what = (np.concatenate(x) for x in (P, N, K, M, L, what))
    put(group + '_p', np.round(P / UNIT), 'i2'); put(group + '_n', np.round(np.clip(N, -1, 1) * 127), 'i1'); put(group + '_l', byte(L), 'u1')
    # Two freedoms, the crest of a fold, and what it is
    put(group + '_m', np.concatenate([byte(M), byte(K[:, 4:5] * .5 + .5), what[:, None]], 1), 'u1')
    # Millimetres of cloth: across, down, to its nearest side, to its hem
    put(group + '_u', np.round(np.clip(K[:, :4], -30, 30) * 1000), 'i2'); put(group + '_i', np.concatenate([x + b for x, b in zip(T, base)]), 'u2'); print(group, len(P), 'points', sum(len(x) for x in T), 'triangles')
# Hair, as lines the site opens into strands: where they go, how they look, and of each its family and how deep it lies, its lock, where it is across it, how white it turns
line, look, count, thick, own = there(H['line']), H['look'] / [-NARROW, 1, -1], H['count'], H['thick'], H['own']; look /= np.linalg.norm(look, axis=1, keepdims=True)
keep = [i for i in range(len(count)) if not LOW or i % 2 == 0 or own[i, 0] == 7]; cnt = [min(int(count[i]), 6 if LOW else 99) for i in keep]; at_ = np.cumsum([0, *count]); ids = np.concatenate([at_[i] + np.round(np.linspace(0, count[i] - 1, k)).astype(int) for i, k in zip(keep, cnt)]); own = own[keep]
lit = lit_at(stand['lowered'], line[ids], look[ids], .006) * np.repeat(np.array([1, .35, .6, 1])[own[:, 3].astype(int)], cnt)[:, None] * ([.6, .6, 1, 1] if LOW else 1)
put('locks_p', np.round(line[ids] / UNIT), 'i2'); put('locks_on', np.round(look[ids] * 127), 'i1'); put('locks_n', cnt, 'u1'); put('locks_r', np.round(thick[keep] * (1.35 if LOW else 1) * 1e6), 'u2'); put('locks_l', byte(lit), 'u1')
put('locks_m', np.stack([own[:, 0] + 16 * own[:, 3], own[:, 1] % 256, byte(own[:, 2] * .5 + .5), byte(own[:, 4])], 1), 'u1')
print('light', round(time.time() - t0), 's')
said = lambda v: np.asarray(v, float).round(4).tolist()
meta = dict(unit=UNIT, head=said(joint('lowered', 'head')), neck=said(joint('lowered', 'neck_01')), waist=said(there(G['waist'])), hung=[said(there(q)) for q in G['hung']], ring=said(there(H['ring'])), arms={q: [said(S[q]), said(E[q]), said(W[q])] for q in S}, kinds=list(KIND))
h = json.dumps({'meta': meta, 'arrays': head}, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4)
open(OUT + f'/visitor{"-low" if LOW else ""}.bin', 'wb').write(struct.pack('<I', len(h)) + h + b''.join(blobs)); print(meta, (4 + len(h) + n_) // 1024, 'KB before packing', len(cnt), 'locks')
