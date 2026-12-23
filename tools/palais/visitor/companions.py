"""
Everything the site needs of the two who go with the visitor: the child who walks ahead (his clothes twice,
once for each stride) and the old servant on his knees. Lightened, lit as pack.py lights the visitor, each alone.

    ../emperor/bl.sh ../visitor/companions.py [low]     (after child.py and servant.py; writes $PALAIS_WORK/visitor/out/companions[-low].bin)
    node publish.mjs                                    (from there to public/palais)

Metres; they face -z, their right is +x.
"""
import bpy, json, math, os, struct, sys, time
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'emperor'))
from drape import *
OUT = os.path.join(os.environ['PALAIS_WORK'], 'visitor', 'out'); LOW = 'low' in sys.argv; t0 = time.time()
KIND = {k: i for i, k in enumerate(('coat', 'cape', 'robe', 'collar', 'facing', 'sash', 'boot', 'sole', 'skin', 'hair', 'cord', 'gown', 'hat', 'belt'))}
B, C, H, S = (np.load(f'{OUT}/{n}.npz') for n in ('child-body', 'child-clothes', 'child-hair', 'servant'))
there = lambda p: np.asarray(p, float) * [-1, 1, -1]                     # they turn their back to us
tree_of = lambda p, t: BVHTree.FromPolygons([Vector(v) for v in p], [tuple(map(int, f)) for f in t])

def lightened(p, t, enough, keep=None):
    """The same shape with fewer points; first of all where `keep` is low, then everywhere."""
    if len(t) <= enough: return p, t
    me = bpy.data.meshes.new('l'); me.from_pydata([tuple(v) for v in p], [], [tuple(map(int, f)) for f in t]); o = bpy.data.objects.new('l', me); sc.collection.objects.link(o); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = enough / len(t)
    if keep is not None:
        g = o.vertex_groups.new(name='k'); [g.add([i], float(k), 'REPLACE') for i, k in enumerate(keep)]; m.vertex_group, m.invert_vertex_group, m.vertex_group_factor = 'k', True, 1.
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); p, t = np.array([v.co[:] for v in e.vertices]), tris([tuple(f.vertices) for f in e.polygons]); return (p, t) if keep is None else lightened(p, t, enough)
def carried(p, old, t, known):
    """What was known of a surface, on a lighter version of it."""
    tree = tree_of(old, t); out = np.zeros((len(p), known.shape[1]))
    for i, q in enumerate(p):
        c, _, f, _ = tree.find_nearest(Vector(q)); a, b, d = old[t[f]]; v0, v1, v2 = b - a, d - a, np.array(c) - a; d00, d01, d11, d20, d21 = v0 @ v0, v0 @ v1, v1 @ v1, v2 @ v0, v2 @ v1
        m = d00 * d11 - d01 * d01 or 1; v, w = (d11 * d20 - d01 * d21) / m, (d00 * d21 - d01 * d20) / m; out[i] = known[t[f]].T @ np.array([1 - v - w, v, w])
    return out
def crests(p, t, n):
    """-1..1: hollow of a fold .. its crest."""
    e = np.unique(np.sort(np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1), axis=0); d = p[e[:, 0]] - p[e[:, 1]]; l = np.maximum(1e-9, (d ** 2).sum(1)); deg = np.maximum(1, np.bincount(e.ravel(), minlength=len(p))); both = lambda a, b: np.bincount(e[:, 0], a, len(p)) + np.bincount(e[:, 1], b, len(p))
    h = np.clip(both((n[e[:, 0]] * d).sum(1) / l, -(n[e[:, 1]] * d).sum(1) / l) / deg * .04, -1, 1); return .5 * h + .5 * both(h[e[:, 1]], h[e[:, 0]]) / deg
def combed(t):
    """The same faces, each next to the one before; and the points in the order they are met: neighbours pack tight."""
    share = {}; side = lambda f: [(min(a, b), max(a, b)) for a, b in ((f[0], f[1]), (f[1], f[2]), (f[2], f[0]))]
    for i, f in enumerate(t):
        for e in side(f): share.setdefault(e, []).append(i)
    seen, order = np.zeros(len(t), bool), []
    for start in range(len(t)):
        stack = [start]
        while stack:
            i = stack.pop()
            if seen[i]: continue
            seen[i] = True; order.append(i); stack += [k for e in side(t[i]) for k in share[e] if not seen[k]]
    t = t[order]; first, at = np.unique(t.ravel(), return_index=True); ids = first[np.argsort(at)]; new = np.zeros(t.max() + 1, int); new[ids] = np.arange(len(ids)); return ids, new[t]

# ── What each of them is made of: (kind, geometry, how many triangles are enough, on a phone) ──
def of(N, k, far=None): p = there(N[k + '_p']); n = len(p); return dict(p=p, q=there(N[k + '_q']) if k + '_q' in N.files else p, t=N[k + '_t'].astype(int), uv=N[k + '_uv'] if k + '_uv' in N.files else np.zeros((n, 4)), free=N[k + '_free'] if k + '_free' in N.files else np.zeros(n))
def only(g, faces): t = g['t'][faces]; ids, t = combed(t); return dict(t=t, **{k: v[ids] for k, v in g.items() if k != 't'})
mass = of(H, 'hair_mass'); scalp = tree_of(mass['p'], mass['t']); heart = mass['p'].mean(0)
def inside(q): c, n, _, _ = scalp.find_nearest(Vector(q)); n = np.array(n); c = np.array(c); n = n if n @ (c - heart) > 0 else -n; return (q - c) @ n < -.004
head = dict(p=there(B['head_p']), t=B['head_t'].astype(int)); n = normals(head['p'], head['t']); n = n if ((head['p'] - head['p'].mean(0)) * n).sum(1).mean() > 0 else -n; flesh = tree_of(head['p'], head['t']); under = np.array([inside(q) for q in head['p']])
# Skin does not hang: what `free` holds there is how thin it is, 6 mm and light goes through, 20 and none does
deep = np.array([flesh.ray_cast(Vector(q - u * 5e-4), Vector(-u), .03)[3] or .03 for q, u in zip(head['p'], n)]); head = dict(head, q=head['p'], uv=np.zeros((len(head['p']), 4)), free=1 - smooth(deep, .006, .020))
robe = of(C, 'robe'); behind = lambda g, a=.02, b=.14: 1 - .9 * smooth(-g['p'][:, 2], a, b); coat = of(C, 'coat')
CHILD = [('coat', coat, 2900, 1100, behind(coat)), ('cape', of(C, 'cape'), 900, 340), ('robe', only(robe, (robe['p'][:, 1][robe['t']] < .43).any(1)), 900, 300), ('collar', of(C, 'collar'), 999, 130), ('facing', of(C, 'facing'), 999, 130), *[('sash', of(C, k), 999, e) for k, e in (('sash', 170), ('sash_knot', 70), ('sash_long', 60), ('sash_short', 60))],
         *[(k, of(C, f'{n}_{s}'), a, b) for s in 'lr' for k, n, a, b in (('boot', 'boot', 220, 96), ('sole', 'sole', 999, 60))], ('skin', only(head, ~under[head['t']].all(1)), 900, 330), ('hair', mass, 520, 240), ('cord', of(H, 'cord'), 200, 60)]
SERVANT = [('gown', of(S, 'gown'), 1500, 560), ('belt', of(S, 'belt'), 160, 60), ('skin', of(S, 'skin'), 420, 110), ('hat', of(S, 'hat'), 144, 70)]

def ready(pieces):
    out, flip = [], False
    for kind, g, enough, few, *keep in pieces:
        p, t = g['p'], g['t']; n = normals(p, t); known = np.concatenate([g['uv'], g['free'][:, None], crests(p, t, n)[:, None] * (kind in ('coat', 'cape', 'robe', 'gown', 'skin')), g['q'] - p], 1)
        a, s = lightened(p, t, few if LOW else enough, *keep); known = known if a is p else carried(a, p, t, known); ids, s = combed(s); a, known = a[ids], known[ids]; n = normals(a, s)
        # Every face looks outward
        middle = a.mean(0) * [1, 0, 1] + [0, 1, 0] * a if kind in ('coat', 'cape', 'robe', 'gown', 'collar', 'facing', 'sash', 'belt') and len(a) > 60 else a.mean(0)
        if kind != 'facing': flip = ((a - middle) * n).sum(1).mean() < 0            # the lining is sewn like the collar before it
        if flip: s, n = s[:, ::-1], -n
        out.append(dict(kind=kind, p=a, d=known[:, 6:], n=n, o=normals(a + known[:, 6:], s) - n if np.abs(known[:, 6:]).max() > 1e-4 else n * 0, uv=known[:, :4], free=known[:, 4], crest=known[:, 5], t=s))
    return out
child, servant = ready(CHILD), ready(SERVANT)
# ── What lies over the coat stays over it, lightened or not, on both strides ──
coat, cape, sash = (next(g for g in child if g['kind'] == k) for k in ('coat', 'cape', 'sash')); NECK = there(B['left_at_neck_01']); SPOTS = np.array([(1, 0, 0), (0, 1, 0), (0, 0, 1), (.5, .5, 0), (0, .5, .5), (.5, 0, .5), (1 / 3, 1 / 3, 1 / 3)])
def draped(over, k):
    """How far a point is above the cape, and which way is out."""
    top = tree_of(over['p'] + k * over['d'], over['t'])
    def of_(q):
        c, n, _, d = top.find_nearest(Vector(q), .05)
        if not c: return None
        c, n = np.array(c), np.array(n); n = n if n @ (c - NECK + [0, .12, 0]) > 0 else -n; h = (q - c) @ n; return (h, n) if d * d - h * h < 2.5e-5 else None
    return of_
def tied(over, k):
    """The same for the sash, straight out from the middle of him."""
    top = tree_of(over['p'] + k * over['d'], over['t'])
    def of_(q): r = math.hypot(q[0], q[2]); n = q * [1, 0, 1] / r; d = top.ray_cast(Vector(n * .5 + [0, q[1], 0]), Vector(-n), .5)[3]; return None if d is None or r - .5 + d > .04 else (r - .5 + d, n)
    return of_
def under(above, gap, lo, hi, k):
    """The coat goes in until none of it shows through what lies `above`."""
    for _ in range(5):
        P = coat['p'] + k * coat['d']; T = coat['t'][((P[coat['t']][:, :, 1] > lo) & (P[coat['t']][:, :, 1] < hi)).any(1)]; far, way = np.zeros(len(P)), np.zeros((len(P), 3))
        for f in T:
            for w in SPOTS:
                m = above(w @ P[f])
                if m and m[0] > -gap:
                    for i in f[w > 0]:
                        if gap + m[0] > far[i]: far[i], way[i] = gap + m[0], m[1]
        if not far.any(): break
        move = -way * far[:, None]; coat['d' if k else 'p'] += move
        if not k: coat['d'] -= move
def wrapped(g, whole):
    """The sash as far from the lightened coat as it was from the whole one."""
    for k in (0, 1):
        old, new = (tree_of(c['p'] + k * (c['q'] - c['p'] if 'q' in c else c['d']), c['t']) for c in (whole, coat)); P = g['p'] + k * g['d']; d = P * [1, 0, 1]; r = np.linalg.norm(d, axis=1); d /= r[:, None]
        for i, (q, u) in enumerate(zip(P, d)):
            h = [t.ray_cast(Vector(u * .5 + [0, q[1], 0]), Vector(-u), .5)[3] for t in (old, new)]
            if None not in h: move = u * (h[0] - h[1]); g['d' if k else 'p'][i] += move; g['d'][i] -= move * (1 - k)
def fitted():
    """Lightened, its bulges are shaved: back to the outline of the film, below the cape."""
    e = np.unique(np.sort(np.concatenate([coat['t'][:, [0, 1]], coat['t'][:, [1, 2]], coat['t'][:, [2, 0]]]), 1), axis=0)
    for _ in range(3):
        r, h = seen(there(coat['p'])); move = 0; a, b = h[e[:, 0]], h[e[:, 1]]
        for side, rows in ((-1, C['outline_left']), (1, C['outline_right'])):
            rows = np.array(sorted(q for q in rows.tolist() if q[0] < .98)); now = []
            for y in rows[:, 0]: k = np.nonzero((a - y) * (b - y) <= 0)[0]; t = (y - a[k]) / np.where(np.abs(b[k] - a[k]) < 1e-9, 1, b[k] - a[k]); now.append((side * (r[e[k, 0]] + t * (r[e[k, 1]] - r[e[k, 0]]))).max(initial=0))
            now = np.array(now); move = move + side * np.interp(h, rows[:, 0], np.clip(rows[:, 1] - now, -.006, .006)) / .95 * smooth(side * r / np.interp(h, rows[:, 0], np.maximum(now, .05)), .20, .90)
        coat['p'][:, 0] += move * (1 - smooth(coat['p'][:, 1], .93, 1.0))
def seen(p):
    """As in child.py: where the film sees a point at 17.5 s, metres to the right of his feet and above them."""
    l, u = math.radians(23.2), math.radians(1.21); d = np.array([math.sin(l) * math.cos(u), math.sin(u), math.cos(l) * math.cos(u)]); r = np.array([-math.cos(l), 0, math.sin(l)]); q = p - [-1.343, 1.82, -4.176]; z = q @ d
    return (786 + 797.3 * (q @ r) / z - 861.4) / 182, (712 - 360 + 797.3 * (q @ np.cross(r, d)) / z) / 182
fitted(); wrapped(sash, CHILD[0][1])
for k in (0, 1): under(draped(cape, k), .006, .90, 1.3, k); under(tied(sash, k), .003, .76, .84, k)
for g in (coat, sash): g['n'] = normals(g['p'], g['t']); g['o'] = normals(g['p'] + g['d'], g['t']) - g['n']
print('lighter', round(time.time() - t0), 's'); t0 = time.time()

# ── Light: as pack.py measures it, the lamps on the left, on the right, the haze ahead, the air around ──
LAMPS = [cone((-1, .10, .15), .80, 28), cone((1, .10, .15), .80, 28), cone((0, .5, -1), .55, 14)]; SHINES = [cone((-1, .12, -.32), .42, 22), cone((1, .12, -.32), .42, 22), LAMPS[2]]; ALL = cone((0, 1, 0), 1.5, 18) + cone((0, -.15, 1), 1.2, 14)
def lit_at(tree, p, n, away=.005, lamps=LAMPS):
    out = np.zeros((len(p), 4))
    for i, (a, b) in enumerate(zip(p, n)):
        a, b = Vector(a), Vector(b)
        for k, L in enumerate(lamps): o = a + b * away + L[0] * .004; out[i, k] = sum(1 for d in L if not tree.ray_cast(o, d, 2.5)[0]) / len(L)
        up = [d for d in ALL if d.dot(b) > .05]; o = a + b * (away + .001); out[i, 3] = sum(1 for d in up if not tree.ray_cast(o, d, .4)[0]) / max(1, len(up))
    return out
def scene_of(parts): base = np.cumsum([0] + [len(g['p']) for g in parts]); return tree_of(np.concatenate([g['p'] for g in parts]), np.concatenate([g['t'] + b for g, b in zip(parts, base)]))

arrays, blobs, size = {}, [], 0
def put(name, a, kind):
    global size
    a = np.asarray(a).ravel(); b = a.astype({'i2': '<i2', 'u2': '<u2', 'i1': 'i1', 'u1': 'u1'}[kind]).tobytes(); b += b'\0' * (-len(b) % 4); arrays[name] = [kind, size, int(a.size)]; blobs.append(b); size += len(b)
UNIT = 1 / 16000; byte = lambda x: np.round(np.clip(x, 0, 1) * 255)
top, low = NECK[1] + .055, NECK[1] - .01
for name, parts in (('child', child), ('servant', servant)):
    # Standing, his feet are not where they are when he walks: his boots give no shade
    tree = scene_of([g for g in parts if g['kind'] not in ('boot', 'sole')]); P, D, N, O, U, F, W = (np.concatenate([g[k] for g in parts]) for k in ('p', 'd', 'n', 'o', 'uv', 'free', 'crest')); kind = np.concatenate([np.full(len(g['p']), KIND[g['kind']]) for g in parts])
    turns = np.where(np.isin(kind, [KIND['hair'], KIND['cord']]), 1, np.where(kind == KIND['skin'], smooth(P[:, 1], low, top), 0)) if name == 'child' else P[:, 0] * 0
    put(name + '_p', np.round(P / UNIT), 'i2'); put(name + '_n', np.round(np.clip(N, -1, 1) * 127), 'i1'); put(name + '_l', byte(lit_at(tree, P, N)), 'u1')
    # How freely it hangs (skin: how thin it is), how much it follows his head, the crest of a fold, and what it is
    put(name + '_m', np.concatenate([byte(np.stack([F, turns, W * .5 + .5], 1)), kind[:, None]], 1), 'u1')
    # Millimetres of cloth: around from the middle of his back, up, to its slit, to its hem
    put(name + '_u', np.round(np.clip(U, -30, 30) * 1000), 'i2'); put(name + '_i', np.concatenate([g['t'] + b for g, b in zip(parts, np.cumsum([0] + [len(g['p']) for g in parts]))]), 'u2')
    # From the first stride to the second: how far each point goes, and half of what its normal gains
    if name == 'child': put('child_q', np.round(D / UNIT), 'i2'); put('child_o', np.round(np.clip(O * .5, -1, 1) * 127), 'i1')
    print(name, len(P), 'points', sum(len(g['t']) for g in parts), 'triangles', {k: sum(len(g['t']) for g in parts if g['kind'] == k) for k in dict.fromkeys(g['kind'] for g in parts)})

# ── His hair, as lines the site opens into strands ──
line, at, keep, count, thick = there(H['line']), 0, [], [], []
for i, c in enumerate(H['count']):
    if not LOW or i % 2 == 0: k = max(3, int(H['few'][i]) - LOW); keep.append(at + np.round(np.linspace(0, c - 1, k)).astype(int)); count.append(k); thick.append(H['thick'][i] * (1.35 if LOW else 1))
    at += c
L = line[np.concatenate(keep)]; away = L - heart; away /= np.linalg.norm(away, axis=1, keepdims=True); tree = scene_of([g for g in child if g['kind'] not in ('boot', 'sole')])
put('locks_p', np.round(L / UNIT), 'i2'); put('locks_n', count, 'u1'); put('locks_r', np.round(np.array(thick) * 1e6), 'u2'); put('locks_l', byte(lit_at(tree, L, away, .004, SHINES)), 'u1'); print('light', round(time.time() - t0), 's')
meta = dict(unit=UNIT, neck=NECK.round(4).tolist(), kinds=list(KIND)); h = json.dumps({'meta': meta, 'arrays': arrays}, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4)
open(f'{OUT}/companions{"-low" if LOW else ""}.bin', 'wb').write(struct.pack('<I', len(h)) + h + b''.join(blobs)); print(meta, (4 + len(h) + size) // 1024, 'KB before packing', len(count), 'locks', sum(k - 1 for k in count) * 2, 'triangles a strand each')
