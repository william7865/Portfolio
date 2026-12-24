"""
What the visitor wears over the clothes of clothes.py: a sash, a belt with its silver plaques, a
scabbard and its straps, wound bracers, three leather plates on his right shoulder, a collar with its
clasp, the edge of the cloak, cords and a tassel.

    ../emperor/bl.sh ../visitor/gear.py        (after clothes.py coat, then cloak; writes $PALAIS_WORK/visitor/out/gear.npz)

Each piece: points, faces, measures (metres: see `uv` below), and how freely it moves.
"""
import json, math, os, random, sys
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from wearer import *

CO = {k: v for f in ('coat', 'skirt', 'sleeves') for k, v in np.load(f'{OUT}/{f}.npz').items()}; CL = np.load(OUT + '/cloak.npz'); rnd = random.Random(5); R = rnd.random
UP = V(0, 1, 0); tree = lambda *ks: BVHTree.FromPolygons(*(lambda ps: ([Vector(v) for p, _, _ in ps for v in p], [tuple(int(i) + n for i in f) for _, t, n in ps for f in t]))([(CO[k + '_p'], CO[k + '_t'], sum(len(CO[j + '_p']) for j in ks[:i])) for i, k in enumerate(ks)]))
coat = {pose: tree('coat_' + pose, 'sleeve_' + pose) for pose in POSES}; bare = {pose: tree('coat_' + pose) for pose in POSES}; middle = tree('coat_lowered', 'coat_raised', 'skirt'); skirt = tree('skirt')
from_ = lambda a: V(math.sin(a), 0, -math.cos(a))                    # around him: 0 his back, toward his left when it grows
rad = math.radians

pieces = {}
def add(name, group, kind, p, t, uv, free=None):
    """`uv`, metres: along it, across it, to its nearest edge, and a mark of its own. `free`: how much it swings, and with what."""
    p, uv = np.asarray(p, float), np.asarray(uv, float); u = np.zeros((len(p), 4)); u[:, :uv.shape[1]] = uv
    w = np.zeros((len(p), 2)) if free is None else np.asarray(free, float) * np.ones((len(p), 2)); pieces[name] = dict(p=p, t=np.asarray(t, int), uv=u, free=w, group=group, kind=kind)
def joined(parts):
    """Several (points, faces, uv[, free]) as one."""
    P, T, n = [], [], 0
    for q in parts: P.append(q[0]); T.append(np.asarray(q[1], int) + n); n += len(q[0])
    return np.concatenate(P), np.concatenate(T), *(np.concatenate([np.asarray(q[i], float) for q in parts]) for i in range(2, len(parts[0])))
quads = lambda nj, ni: tris([(j * ni + i, j * ni + i + 1, (j + 1) * ni + i + 1, (j + 1) * ni + i) for j in range(nj - 1) for i in range(ni - 1)])
def rope(pts, r, sides=6, closed=False):
    """A cord along points. Its measures: how far along, and how far around (in turns)."""
    pts = np.asarray(pts, float); n = len(pts); r = np.broadcast_to(r, n)
    t = np.array([unit((pts[(i + 1) % n] if closed else pts[min(n - 1, i + 1)]) - (pts[i - 1] if closed else pts[max(0, i - 1)])) for i in range(n)]); x = unit(np.cross(t[0], V(.31, .2, .93))); l, P, U = 0., [], []; rows = n + 1 if closed else n
    for i in range(rows):
        k = i % n
        if i: l += np.linalg.norm(pts[k] - pts[i - 1])
        x = unit(x - t[k] * (x @ t[k])); y = np.cross(t[k], x)
        for s in range(sides + 1): a = s / sides * 2 * math.pi; P.append(pts[k] + (x * math.cos(a) + y * math.sin(a)) * r[k]); U.append((l, s / sides, 1, 0))
    return np.array(P), quads(rows, sides + 1), U
def ribbon(pts, across, wide, thick, uv_from=0.):
    """A strap: four sides, flat."""
    pts = np.asarray(pts, float); n = len(pts); across = np.broadcast_to(across, (n, 3)); l = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]); P, U = [], []
    for i in range(n):
        t = unit(pts[min(n - 1, i + 1)] - pts[max(0, i - 1)]); w = unit(across[i] - t * (across[i] @ t)); o = np.cross(t, w)
        for a, b in ((-1, 0), (-.86, 1), (.86, 1), (1, 0), (.86, -1), (-.86, -1), (-1, 0)): P.append(pts[i] + w * wide / 2 * a + o * thick / 2 * b); U.append((uv_from + l[i], a * wide / 2, wide / 2 * (1 - abs(a)), 0))
    return np.array(P), quads(n, 7), U
def torus(c, axis, ref, big, small, n=20, k=6): axis = unit(axis); x = unit(ref - axis * (ref @ axis)); y = np.cross(axis, x); return rope([c + (x * math.cos(a) + y * math.sin(a)) * big for a in np.arange(n) / n * 2 * math.pi], small, k, True)

# ── Around the waist: a sash, a belt over it, plaques on the belt ──
def lies(c, d, tr, reach, back=.0):
    """How far a surface is from `c` in a direction."""
    h = tr.ray_cast(Vector(c + d * reach), Vector(-d), reach); return reach - h[3] if h[0] else back
A = np.linspace(-math.pi, math.pi, 97); lean = lambda a: -.013 * np.exp(-((a + 1.45) / .9) ** 2)          # the sword pulls it down
def measured(ys):
    r = np.array([max(lies(waist + V(0, y, 0), from_(a), middle, .215) for y in ys) for a in A[:-1]]); r = np.maximum.reduce([np.roll(r, k) for k in (-1, 0, 1)])
    for _ in range(5): r = (np.roll(r, 1) + 2 * r + np.roll(r, -1)) / 4
    return np.append(r, r[0])
flat, foot_, head_ = measured((-.02, 0, .02)), measured((-.060, -.048, -.035)), measured((.040, .050)); foot_, head_ = np.maximum(foot_, flat), np.minimum(head_, flat)
wide = lambda a: np.interp((a + math.pi) % (2 * math.pi) - math.pi, A, flat); arc = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(np.array([from_(a) * r for a, r in zip(A, flat)]), axis=0), axis=1))])
def band(prof, lift, mark=0.):
    P, U = [], []; low, high = min(y for y, _ in prof), max(y for y, _ in prof)
    for a, r, r_, h_, s in zip(A, flat, foot_, head_, arc):
        for y, o in prof: P.append(waist + V(0, y + lean(a), 0) + from_(a) * (lerp(lerp(r, r_, float(smooth(-y, .022, .040))), h_, float(smooth(y, .024, .044))) + lift + (o(a) if callable(o) else o))); U.append((s, y, min(y - low, high - y), mark))
    return np.array(P), quads(len(A), len(prof))[:, ::-1], U
# (its wrinkles run a little slanted, never parallel)
rows = np.concatenate([np.linspace(-.056, -.020, 9), np.linspace(.020, .046, 7)]); fold = lambda y: lambda a: .0046 * (.5 + .5 * math.sin(2 * math.pi * (y / .0175 + .30 * math.sin(a * 2 + 1) + .12 * math.sin(a * 7)))) ** 1.6 * float(smooth(min(y + .056, .046 - y), -.002, .012))
add('sash', 'body', 'sash', *band([(rows[0], -.006)] + [(y, fold(y)) for y in rows] + [(rows[-1], -.006)], .003))
add('belt', 'body', 'belt', *band([(-.021, -.004), (-.021, .0045), (-.0195, .006), (0, .0064), (.0195, .006), (.021, .0045), (.021, -.004)], .0065))
def on_belt(a, up=0., out=0.): return waist + V(0, lean(a) + up, 0) + from_(a) * (wide(a) + .0128 + out)
def plate(c, o, w, h, d, mark):
    """A small box with its edges filed down; measures from its middle."""
    o = unit(o); x = unit(np.cross(UP, o)); y = np.cross(o, x); P, U = [], []
    for s, z in ((1, 0), (1, .7), (.88, 1)):
        for i in range(12):
            a = (i + .5) / 12 * 2 * math.pi; m = max(abs(math.cos(a)), abs(math.sin(a))); k = lerp(1 / m, 1.06, .12); u, v = math.cos(a) * k * s * w / 2, math.sin(a) * k * s * h / 2; P.append(c + x * u + y * v + o * d * z); U.append((u, v, min(w / 2 - abs(u), h / 2 - abs(v)), mark))
    P.append(c + o * d * 1.05); U.append((0, 0, w / 2, mark)); f = [(j * 12 + i, j * 12 + (i + 1) % 12, (j + 1) * 12 + (i + 1) % 12, (j + 1) * 12 + i) for j in range(2) for i in range(12)] + [(24 + i, 24 + (i + 1) % 12, 36) for i in range(12)]
    return np.array(P), tris(f), U
add('plaques', 'body', 'silver', *joined([plate(on_belt(rad(a)), from_(rad(a)), .037, .035, .0036, 1) for a in (-49, -66, -83, -100, -117, -134)]))
# One end of the belt hangs, weighted with silver
a = rad(-107); line = [on_belt(a, .019, .001), on_belt(a, .002, .0045), on_belt(a, -.019, .003)] + [waist + V(0, y, 0) + from_(a - .02 * k) * (max(lies(waist + V(0, y, 0), from_(a), skirt, .3), wide(a)) + .007) for k, y in enumerate((-.045, -.075, -.105, -.135))]
line = curve(line, 15); w = np.repeat(smooth(np.arange(15) / 14, .25, 1), 7); add('strap', 'hip', 'belt', *ribbon(line, np.cross(UP, from_(a)), .015, .003), np.stack([w * .6, w * 0], 1))
add('strap_tip', 'hip', 'silver', *ribbon(line[-3:] + from_(a) * .0004, np.cross(UP, from_(a)), .0165, .0045), (.6, 0))

# ── The scabbard: black lacquer, a silver throat, two bands joined by a bar, and what it hangs from ──
long = np.linalg.norm(TIP - HANG); o = unit(V(-.80, .05, -.60)); o = unit(o - BLADE * (o @ BLADE)); w_ = unit(np.cross(BLADE, o)); w_ = w_ if w_[1] > 0 else -w_       # flat side outward, one edge up
spine = lambda l: HANG + BLADE * l - w_ * .016 * math.sin(math.pi * min(1, max(0, l / long)))
def tube(rows, n=16):
    P, U = [], []
    for l, w, d in rows:
        for i in range(n + 1): th = i / n * 2 * math.pi; e = 2 / 2.6; c, s = math.cos(th), math.sin(th); P.append(spine(l) + w_ * w * math.copysign(abs(c) ** e, c) + o * d * math.copysign(abs(s) ** e, s)); U.append((l, i / n, .5, 0))
    return np.array(P), quads(len(rows), n + 1), U
W, D = lambda l: lerp(.0215, .0175, l / long), lambda l: lerp(.0135, .0105, l / long)
rigid = (1, 1)
add('scabbard', 'hip', 'scabbard', *tube([(l, W(l), D(l)) for l in np.linspace(.03, long - .05, 16)]), rigid)
def ferrule(a, b, grooves, more=.0026):
    rows = [(a, W(a) - .001, D(a) - .001), (a, W(a) + more, D(a) + more)]
    for k in range(1, grooves + 1): m = lerp(a, b, k / (grooves + 1)); rows += [(m - .0012, W(m) + more, D(m) + more), (m, W(m) + more * .25, D(m) + more * .25), (m + .0012, W(m) + more, D(m) + more)]
    return tube(rows + [(b, W(b) + more, D(b) + more), (b, W(b) - .001, D(b) - .001)])
chape = [(long - .075, W(long) - .001, D(long) - .001), (long - .075, W(long) + .003, D(long) + .003), (long - .03, W(long) + .003, D(long) + .003), (long - .012, W(long) + .001, D(long) + .001), (long - .002, W(long) * .7, D(long) * .7), (long, .0005, .0005)]
fit = [ferrule(-.004, .046, 2), ferrule(.082, .104, 1), ferrule(.190, .212, 1), tube(chape)]
bar = [spine(l) + w_ * (W(l) + .0055) for l in np.linspace(.080, .214, 6)]; fit.append(ribbon(bar, o, .010, .005))
for l in (.093, .201): c = spine(l) + o * (D(l) + .0024); q = plate(c, o, .024, .030, .0032, 1); fit.append(q)
add('fittings', 'hip', 'silver', *joined(fit), rigid)
ring = on_belt(rad(-71), -.016, .006); hung = []
for l in (.093, .201):
    e = spine(l) + o * (D(l) + .0075); r0 = ring + unit(e - ring) * .013; m = lerp(r0, e, .5) + o * .010 + V(0, -.006, 0); q = ribbon(curve([r0, m, e], 11), unit(np.cross(e - ring, o)), .016, .0032); k = np.repeat(np.linspace(0, 1, 11), 7); hung.append((*q, np.stack([k, np.ones_like(k)], 1)))
P, T, U, f = joined(hung); add('slings', 'hip', 'belt', P, T, U, f)
add('sling_ring', 'body', 'silver', *torus(ring, from_(rad(-71)), UP, .015, .0032, 18))

# ── The forearm: bands of cloth wound in a spiral, leather at both ends, the wrist closed ──
for pose in POSES:
    a, b, c = arm(pose); d = unit(c - b); x = unit(np.cross(d, V(0, 1, .2))); y = np.cross(x, d); NU, NV = 30, 66; P, U = [], []; b0 = lerp(b, c, .12); size = np.linalg.norm(c - b0); sect = lambda q, r, th: q + (x * math.cos(th) + y * math.sin(th) * .92) * r
    for j in range(NV + 1):
        t = j / NV; r = lerp(.050, .0365, t ** .8)
        for i in range(NU + 1):
            th = i / NU * 2 * math.pi; q = th / (2 * math.pi); f = (t * 10 + 3 * q) % 1
            # Two narrow straps, crossed over the bands of cloth
            x1, x2 = (abs(((t * 3 + g * q) % 1) - .5) for g in (1, -1)); over = float(1 - smooth(min(x1, x2), .035, .055))
            lift = .0026 * (1 - abs(2 * f - 1) ** 6) + .0030 * over; P.append(sect(lerp(b0, c, t), r + lift, th)); U.append((f, t, .1, over))
    add('bracer_' + pose, pose, 'bracer', P, quads(NV + 1, NU + 1), U, (1, 1))
    cuffs = []
    for t0, t1, r0 in ((0, .018, .050), (size - .020, size, .0365)):
        P, U = [], []
        for l, h in ((t0, -.003), (t0, .0052), (t0 + .002, .0066), (t1 - .002, .0066), (t1, .0052), (t1, -.003)):
            for i in range(NU + 1): th = i / NU * 2 * math.pi; P.append(sect(b0 + d * l, r0 + h, th)); U.append((th * r0, l - t0, min(l - t0, t1 - l), 0))
        cuffs.append((np.array(P), quads(6, NU + 1), U))
    # The hand goes into it: two rings turned inward
    P, U = [], []
    for l, r in ((size - .001, .0385), (size - .003, .033), (size - .009, .0285)):
        for i in range(NU + 1): th = i / NU * 2 * math.pi; P.append(sect(b0 + d * l, r, th)); U.append((th * r, 0, .01, 0))
    cuffs.append((np.array(P), quads(3, NU + 1), U)); add('cuffs_' + pose, pose, 'cuffs', *joined(cuffs), (1, 1))
    studs = []
    for l, r0, n in ((.009, .0566, 10), (size - .010, .0431, 8)):
        for i in range(n): th = (i + .5) / n * 2 * math.pi; q = sect(b0 + d * l, r0, th); out = unit(q - (b0 + d * l)); u_ = np.cross(out, d); P = [q + (u_ * math.cos(k * math.pi / 3) + d * math.sin(k * math.pi / 3)) * .0032 for k in range(6)] + [q + out * .0024]; studs.append((np.array(P), np.array([(k, (k + 1) % 6, 6) for k in range(6)]), [(0, 0, .003, 0)] * 7))
    add('studs_' + pose, pose, 'silver', *joined(studs), (1, 1))

# ── Three plain plates of leather on the right shoulder, laced together ──
for pose in POSES:
    a, b, c = arm(pose); d = unit(b - a); out = unit(-side - d * (-side @ d)); up_ = np.cross(out, d); up_ = up_ if up_ @ (UP - side * .3) > 0 else -up_; tr = coat[pose]; NA = 23
    def place(s, f, lift):
        """On the sleeve: `s` metres from the shoulder point along the arm (over the shoulder when it is negative), `f` radians around it."""
        r = out * math.cos(f) + up_ * math.sin(f)
        if s < 0: k = min(1.3, -s / .075); r = unit(r * math.cos(k) - d * math.sin(k)); q = a
        else: q = a + d * s
        return q, r
    S_ = np.linspace(-.092, .120, 22); F_ = np.linspace(rad(-100), rad(100), NA); H_ = np.array([[lies(*place(s, f, 0), tr, .16, .075) for f in F_] for s in S_])
    for _ in range(4): H_[1:-1] = (H_[:-2] + 2 * H_[1:-1] + H_[2:]) / 4; H_[:, 1:-1] = (H_[:, :-2] + 2 * H_[:, 1:-1] + H_[:, 2:]) / 4
    def at_(s, f, lift): q, r = place(s, f, 0); i, j = np.interp(s, S_, range(22)), np.interp(f, F_, range(NA)); i0, j0 = min(20, int(i)), min(NA - 2, int(j)); u, v = i - i0, j - j0; h = (H_[i0, j0] * (1 - v) + H_[i0, j0 + 1] * v) * (1 - u) + (H_[i0 + 1, j0] * (1 - v) + H_[i0 + 1, j0 + 1] * v) * u; return q + r * (h + lift)
    plates, laces = [], []; TOPS = (-.052, -.004, .040) if pose == 'lowered' else (-.088, -.036, .010); TALL = .058
    for k, top in enumerate(TOPS):
        P, U = [], []; base = .005 + .0022 * k
        for v, lift in ((0, 0), (.02, .0012), (.35, .0022), (.70, .0036), (.90, .0050), (.95, .0072), (.99, .0066), (1., .0030), (.985, -.001)):
            for f in F_: e = abs(f) / rad(100); P.append(at_(top + TALL * v * lerp(1, .74, e ** 3), f, base + lift - .003 * float(smooth(e, .93, 1)))); U.append((f * .08, v * TALL, min((1 - v) * TALL, v * TALL, (1 - e) * .14), k))
        plates.append((np.array(P), quads(9, NA), U))
        if k:
            for f in (-38, 30):
                for g in (-.055, .055): laces.append(rope([at_(top + s, rad(f) + g, base + h) for s, h in ((-.008, -.001), (-.002, .0045), (.006, .0075), (.013, .0045), (.018, .0012))], .0019, 5))
    add('plates_' + pose, pose, 'plates', *joined(plates), (1, 0)); add('laces_' + pose, pose, 'cord', *joined(laces), (1, 0))
    # What closes them, under the arm
    under = [a + d * .062 + r * (max(.05, lies(a + d * .062, r, tr, .115, .07)) + .004) for r in (out * math.cos(f) + up_ * math.sin(f) for f in np.linspace(rad(92), rad(268), 14))]; under = np.array(under)
    for _ in range(2): under[1:-1] = (under[:-2] + 2 * under[1:-1] + under[2:]) / 4
    add('closing_' + pose, pose, 'belt', *ribbon(under, d, .019, .003), (1, 0))

# ── The collar: raised, open in front, turned outward; its edges corded, its foot gathered ──
ang = lambda a: side * math.sin(a) - front * math.cos(a); FROM, TO = rad(-90), rad(178); NU = 60; foot = neck + V(0, .018, 0)
def turn_of(prof, mark=0, wave=None):
    P, U = [], []; l = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(np.array(prof), axis=0).T))])
    for (y, r), s in zip(prof, l):
        for i in range(NU + 1):
            u = i / NU; a = lerp(FROM, TO, u); ends = float(smooth(u, 0, .10) * (1 - smooth(u, .90, 1))); k = (1 + .02 * math.sin(a * 5) * (y < .05)) * (1.12 if abs(math.sin(a)) > .5 else lerp(1.06, 1.12, abs(math.sin(a)) * 2)); P.append(foot + V(0, y * lerp(.55, 1, ends) if y > 0 else y, 0) + ang(a) * (r * k + (wave(a) if wave else 0))); U.append((a * .1, s, min(s, l[-1] - s), mark))
    return np.array(P), quads(len(prof), NU + 1), U
OUTER = [(.056, .101), (.052, .1055), (.040, .1045), (.026, .0985), (.012, .0945), (-.006, .0960), (-.026, .1020), (-.045, .1095)]; INNER = [(-.030, .0985), (.0, .0790), (.024, .0785), (.042, .0850), (.054, .0955), (.056, .101)]
add('collar', 'cloak', 'collar', *turn_of(OUTER)); add('collar_in', 'cloak', 'lining', *turn_of(INNER))
line = lambda y, r: turn_of([(y, r)])[0][::2]
add('collar_cord', 'cloak', 'cord', *joined([rope(line(.0575, .1025), .0030, 5), rope(line(-.0465, .1105), .0030, 5)]))
gather = [(-.047, .1080), (-.050, .1135), (-.056, .1150), (-.062, .1140), (-.066, .1085)]; add('gathers', 'cloak', 'cloak', *turn_of(gather, 0, lambda a: .0022 * math.sin(a * 21) + .0012 * math.sin(a * 34 + 1)))
# A white edge under it
add('linen', 'cloak', 'linen', *(lambda P: (P, quads(3, 33), [(0, 0, .01, 0)] * len(P)))(np.array([L['neck_01'] + V(0, y, 0) + ang(a) * r * (1 if abs(math.sin(a)) < .7 else .96) + front * .006 for y, r in ((-.010, .080), (.026, .072), (.043, .071)) for a in np.linspace(rad(-150), rad(150), 33)])))
# The clasp at its right end, a blue stone between two cloud heads, and the cord that holds the cloak back
a = FROM + .10; c = foot + V(0, -.014, 0) + ang(a) * .117; o = unit(ang(a) - front * .35 + V(0, .18, 0)); x = unit(np.cross(UP, o)); y = np.cross(o, x); P2 = lambda u, v, h=0.: c + x * u + y * v + o * h
def cloud(s):
    """A curl of cloud, drawn as one line that winds in."""
    pts = [(.004, 0), (.010, .005), (.0155, .0045), (.0175, -.001), (.0140, -.0055), (.0100, -.0035), (.0105, .0002), (.0130, .0002)]; return rope(curve([P2(s * u, v, .003) for u, v in pts], 22), np.interp(np.arange(22), [0, 10, 21], [.0026, .0030, .0016]), 6)
beads = []
for u, v in ((-.020, .006), (.020, .006), (-.020, -.006), (.020, -.006)):
    q = P2(u, v, .002); P = [q + (x * math.cos(k * math.pi / 3) * math.cos(e) + y * math.sin(k * math.pi / 3) * math.cos(e) + o * math.sin(e)) * .0026 for e in (0, .8) for k in range(6)] + [q + o * .0026]; beads.append((np.array(P), tris([(k, (k + 1) % 6, 6 + (k + 1) % 6, 6 + k) for k in range(6)] + [(6 + k, 6 + (k + 1) % 6, 12) for k in range(6)]), [(0, 0, .003, 0)] * 13))
back_ = plate(c - o * .002, o, .046, .022, .0035, 0)
add('clasp', 'cloak', 'silver', *joined([back_, cloud(1), cloud(-1), torus(c + o * .003, o, x, .0072, .0014, 14, 5), *beads]))
P = [P2(math.cos(k / 10 * 2 * math.pi) * .0062 * math.cos(e), math.sin(k / 10 * 2 * math.pi) * .0062 * math.cos(e), .003 + .0050 * math.sin(e)) for e in (0, .5, 1.) for k in range(10)] + [P2(0, 0, .0080)]
add('stone', 'cloak', 'stone', P, tris([(j * 10 + k, j * 10 + (k + 1) % 10, (j + 1) * 10 + (k + 1) % 10, (j + 1) * 10 + k) for j in range(2) for k in range(10)] + [(20 + k, 20 + (k + 1) % 10, 30) for k in range(10)]), [(0, 0, .005, 0)] * 31)
for pose in POSES:
    s0 = arm(pose)[0]; pts = []
    for t in np.linspace(0, 1, 9):
        q = lerp(P2(-.020, -.004, .002), s0 + V(-.02, .062, .035), t); h = coat[pose].find_nearest(Vector(q + V(0, .03, .01))); pts.append(q if t < .15 else lerp(q, np.array(h[0]) + np.array(h[1]) * .0055 * (1 if h[1].y > 0 else -1), float(smooth(t, .1, .4))))
    add('holding_' + pose, pose, 'cord', *rope(curve(pts, 21), .0040, 6))
    # The seam of the armhole
    c_, x_, y_, r = armhole(pose, bare[pose], 40); add('armhole_' + pose, pose, 'coat', *rope([c_ + (x_ * math.cos(th) + y_ * math.sin(th)) * (k + .0012) for th, k in zip(np.arange(40) / 40 * 2 * math.pi, r)], .0026, 5, True))

# ── The free edge of the cloak: folded back on its red lining, a twisted cord along the fold ──
nv, nu = CL['cloak_grid']; G = CL['cloak_p'].reshape(nv, nu, 3); N = normals(CL['cloak_p'], CL['cloak_t']).reshape(nv, nu, 3); mid_ = np.array([waist[0], 0, waist[2]])
if ((G - mid_) * [1, 0, 1] * N).sum(-1).mean() < 0: N = -N
rows = [j for j in range(nv) if G[j, 0, 1] < neck[1] - .030]; P, U, E = [], [], []; down = 0
for q, j in enumerate(rows):
    row, n0 = G[j], N[j, :4].mean(0); n0 = unit(n0); s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(row, axis=0), axis=1))]); on = lambda d_: np.array([np.interp(d_, s, row[:, k]) for k in range(3)]); t_ = unit(on(.02) - on(0)); down += np.linalg.norm(G[j, 0] - G[rows[q - 1], 0]) if q else 0; roll = float(smooth(q, 0, 5)); wob = 1 + .10 * math.sin(q * .9) + .07 * math.sin(q * .37 + 1)
    E.append(on(0) - t_ * .003 + n0 * .002)
    for d_, h in ((.004, -.003), (-.004, .000), (-.0045, .0050), (.003, .0072), (.014 * wob, .0056), (.0225 * wob, .0040), (.0235 * wob, .0012)): P.append(on(max(0, d_ * roll)) + t_ * min(0, d_) * roll + n0 * h); U.append((down, d_, min(d_ + .0045, .0235 - d_), 0))
add('lining', 'cloak', 'lining', P, quads(len(rows), 7), U); add('edge_cord', 'cloak', 'cord', *rope(np.array(E), .0040, 6))

# ── At his right hip: two loops of cord, a knot, a ring, a tassel ──
o = unit(V(-1, 0, -.35)); knot = on_belt(rad(-90), -.026, .010); hangs, shift = [], knot - V(-.200, 1.060, -.060); shift = V(shift[0], shift[1], shift[2]); W_ = []
LOOP = np.array([(-.200, 1.060, -.060), (-.219, .985, -.070), (-.247, .915, -.080), (-.254, .868, -.084), (-.234, .872, -.086), (-.212, .960, -.076), (-.200, 1.060, -.062)])
for k, (dx, low) in enumerate(((0, 0), (-.016, .058))):
    q = LOOP + shift * [1, 1, 1]; q = q + np.outer(smooth(-q[:, 1], -knot[1], -knot[1] + .15), V(dx, 0, -.012 * k)); q[:, 1] = knot[1] + (q[:, 1] - knot[1]) * (1 - low / .19 * 1.); pts = curve(q, 34); hangs.append(rope(pts, .0031, 6)); W_.append(np.repeat(np.sin(math.pi * np.arange(34) / 33), 7))
P, T, U = joined(hangs); add('loops', 'hip', 'cord', P, T, U, np.stack([np.concatenate(W_), np.zeros(len(P))], 1))
x = unit(np.cross(UP, o)); tre = [knot + (x * math.cos(t) + UP * math.sin(t)) * (.0085 + .0060 * math.cos(3 * t)) + o * (.002 + .003 * math.sin(6 * t)) for t in np.arange(36) / 36 * 2 * math.pi]
add('knot', 'body', 'cord', *rope(tre, .0030, 5, True))
ring_c = knot + V(-.012, -.112, .016); fall = curve([knot, knot + V(-.005, -.040, .004), knot + V(-.009, -.075, .010), ring_c + V(0, .013, 0)], 12); add('fall', 'hip', 'cord', *rope(fall, .0028, 6), np.stack([np.repeat(np.linspace(0, .72, 12), 7), np.zeros(84)], 1))
add('ring', 'hip', 'silver', *torus(ring_c, unit(V(-.5, 0, -1)), UP, .0135, .0029, 18, 6), (.78, 0))
head = ring_c + V(-.001, -.022, 0); P, U = [], []
for y, r in ((.009, .0015), (.008, .0050), (.004, .0078), (.0005, .0080), (-.001, .0092), (-.0025, .0080), (-.004, .0092), (-.0055, .0080), (-.007, .0092), (-.0085, .0078), (-.013, .0088)):
    for i in range(13): a = i / 12 * 2 * math.pi; P.append(head + V(math.cos(a) * r, y, math.sin(a) * r)); U.append((a * .01, y, .01, 0))
threads = [(np.array(P), quads(11, 13), U, np.tile([.86, 0], (len(P), 1)))]
for i in range(34):
    a = i / 34 * 2 * math.pi + R() * .2; r = .0045 + .0035 * R(); far = lerp(.010, .021, R()); long_ = .060 + .010 * R(); d = V(math.cos(a), 0, math.sin(a)); pts = [head + V(0, -.010, 0) + d * lerp(r, far, (k / 4) ** 1.4) + V(0, -long_ * k / 4, 0) for k in range(5)]
    t_ = unit(np.cross(d, UP) + d * (R() - .5)) * .0013; threads.append((np.array([q + t_ * s for q in pts for s in (-1, 1)]), quads(5, 2), [(k * .015, s * .0013, .001, 0) for k in range(5) for s in (-1, 1)], np.stack([np.repeat(np.linspace(.87, 1, 5), 2), np.zeros(10)], 1)))
add('tassel', 'hip', 'tassel', *joined(threads))

np.savez_compressed(OUT + '/gear.npz', **{f'{k}_{a}': v for k, q in pieces.items() for a, v in q.items() if a in 'ptuv' or a in ('uv', 'free')}, table=json.dumps({k: [q['group'], q['kind']] for k, q in pieces.items()}), hung=np.array([knot, HANG]), waist=waist, neck=neck)
for k, q in pieces.items(): assert np.isfinite(q['p']).all(), k
print({k: len(q['t']) for k, q in pieces.items()}); print('triangles', {g: sum(len(q['t']) for q in pieces.values() if q['group'] == g) for g in ('cloak', 'body', 'hip', 'raised', 'lowered')})
