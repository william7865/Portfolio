"""
The visitor's hair: black, wet, combed up into a wound knot held by a gold ring, a pin and a silk ribbon,
loose below it over the nape and the collar; and what makes a face of his face: eyes, brows, a short beard.

A lock is a path over a surface, a width and a thickness. It is written as a few lines side by side, each
with the way its hair looks; the site opens every line into strands (components/palais/strands.ts).

    ../emperor/bl.sh ../visitor/hair.py        (after clothes.py and gear.py; writes $PALAIS_WORK/visitor/out/hair.npz)

Metres, as the site shows him: x to his right, y up, z toward whoever follows; written back in the room's axes.
"""
import bpy, math, os, random, sys
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from wearer import *
for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
C = {**np.load(OUT + '/cloak.npz'), **np.load(OUT + '/gear.npz')}
rnd = random.Random(5); R = rnd.random; among = lambda a, b: a + (b - a) * R(); rad = math.radians
SIDES = V(-.93, 1, -1); there = lambda p: np.asarray(p, float) * SIDES; room = lambda p: np.asarray(p, float) / SIDES
turn = B['lowered_turn_head']; AX = np.array([site(turn @ bl(V(*v))) for v in np.eye(3)]); O = site(B['lowered_at_head'])
out_ = lambda q: there(np.asarray(q, float) @ AX + O)         # from his head's own axes: left, up, front
in_ = lambda p: (room(p) - O) @ AX.T
way = lambda *v: unit(there(V(*v) @ AX))
tree_of = lambda p, t: BVHTree.FromPolygons([Vector(v) for v in p], [tuple(map(int, f)) for f in t])
HP, HT = there(site(B['lowered_head_p'])), B['lowered_head_t'].astype(int); Q = in_(HP); head = tree_of(HP, HT)
skull = Q[Q[:, 1] > .06]; TOP, BACK = skull[:, 1].max(), skull[:, 2].min(); NOSE = Q[(np.abs(Q[:, 0]) < .02) & (Q[:, 1] > -.02)][:, 2].max(); ny = Q[Q[:, 2].argmax()][1]; EYE = ny + .042
CHIN = Q[(np.abs(Q[:, 0]) < .012) & (Q[:, 2] > NOSE - .045)][:, 1].min(); MID = out_((0, TOP - .095, -.006))
FOOT = out_((0, TOP - .012, BACK + .070)); KNOT = V(.0560, 1.8250, -.128); STEM = unit(KNOT - FOOT); NAPE = there(neck)
SX = unit(np.cross(STEM, V(0, 0, 1))); SZ = np.cross(SX, STEM); RING = FOOT + STEM * .019
units = lambda a: a / np.maximum(1e-9, np.linalg.norm(a, axis=-1, keepdims=True))

# ── What loose hair lies on: around a line from the foot of the knot to the neck, how far out, by side (0 behind him, + his left) and height ──
heart = lambda h: NAPE + (FOOT - NAPE) * ((np.asarray(h, float) - NAPE[1]) / (FOOT[1] - NAPE[1]))[..., None]
facing = lambda a: np.stack([-np.sin(a), 0 * np.asarray(a, float), np.cos(a)], -1)
SIDE, HIGH = np.radians(np.arange(-180, 181, 4.)), np.arange(1.38, 1.8001, .006)
def outside(tree, far=.36):
    t = np.zeros((len(SIDE), len(HIGH)))
    for i, a in enumerate(SIDE):
        for j, h in enumerate(HIGH): d = facing(a); q = tree.ray_cast(Vector(heart(h) + d * far), Vector(-d), far); t[i, j] = far - q[3] if q[0] else 0
    return t
P, T, n = [], [], 0
for k in ('cloak', 'collar', 'collar_in', 'gathers'): P.append(there(C[k + '_p'])); T.append(C[k + '_t'].astype(int) + n); n += len(P[-1])
CLOTH, BONE = outside(tree_of(np.concatenate(P), np.concatenate(T))), outside(head); deg = np.degrees(SIDE)[:, None]
# The slope from knot to shoulder, measured on the film; behind him it comes back to the cloak
LEFT = np.interp(HIGH, [1.44, 1.52, 1.54, 1.56, 1.58, 1.60, 1.62, 1.64, 1.66, 1.68, 1.70, 1.72, 1.74, 1.76, 1.78, 1.79, 1.80], [.150, .162, .162, .157, .149, .140, .130, .119, .109, .100, .091, .083, .075, .062, .046, .038, .032])
REAR = np.where(HIGH > 1.62, LEFT, np.interp(HIGH, [1.38, 1.46, 1.48, 1.50, 1.52, 1.54, 1.56, 1.58, 1.60, 1.62], [.12, .140, .142, .144, .145, .148, .150, .147, .141, .130]))
slope = (REAR + (LEFT - REAR) * smooth(deg, 30, 75)) * smooth(deg, -78, -38) * (1 - smooth(deg, 118, 150))
OVER = np.maximum(np.maximum(slope, CLOTH + .005), np.where(BONE > 0, BONE + .006, 0) * (HIGH > 1.60))
for _ in range(3): OVER[:-1] = (np.roll(OVER[:-1], 1, 0) + 2 * OVER[:-1] + np.roll(OVER[:-1], -1, 0)) / 4; OVER[-1] = OVER[0]; OVER[:, 1:-1] = (OVER[:, :-2] + 2 * OVER[:, 1:-1] + OVER[:, 2:]) / 4; OVER = np.maximum(OVER, CLOTH + .004)
def read(table, a, h):
    a = (np.degrees(np.asarray(a, float)) + 180) % 360 / 4; h = np.clip((np.asarray(h, float) - HIGH[0]) / .006, 0, len(HIGH) - 1.001); i, j = a.astype(int) % 90, h.astype(int); u, v = a - np.floor(a), h - j
    return (table[i, j] * (1 - u) + table[i + 1, j] * u) * (1 - v) + (table[i, j + 1] * (1 - u) + table[i + 1, j + 1] * u) * v
at_ = lambda a, h, up=0.: heart(h) + facing(a) * np.asarray(read(OVER, a, h) + up)[..., None]
looks = lambda a, h: units(np.cross(at_(a + .06, h) - at_(a - .06, h), at_(a, h - .010) - at_(a, h + .010)))

# ── The black under the locks ──
G = Space(V(-.16, 1.46, -.30), [100, 104, 100], .004); shape_ = G.x.shape; grid = np.stack([G.x, G.y, G.z], -1).reshape(-1, 3); own = in_(grid); near = np.full(len(grid), .05)
for i in np.nonzero(np.linalg.norm((own - V(0, .045, 0)) / V(.12, .15, .17), axis=1) < 1)[0]:
    p = Vector(grid[i]); c, nn, _, d = head.find_nearest(p); near[i] = d if (p - c).dot(nn) > 0 else -d
# The hairline: up from the ear to the temple, then across the brow
brow = lambda y: np.interp(y, [CHIN, EYE - .055, EYE - .02, EYE + .02, EYE + .045, EYE + .062, TOP + .1], [BACK + .055, BACK + .075, BACK + .098, NOSE - .072, NOSE - .054, NOSE - .038, NOSE + .1])
ears = lambda q: np.min([np.linalg.norm((q - V(s * .080, .028, .002)) / V(1.1, 1.05, .85), axis=-1) for s in (1, -1)], 0)
o = grid - heart(grid[:, 1]); far, a, h = np.hypot(o[:, 0], o[:, 2]), np.arctan2(-o[:, 0], o[:, 2]), grid[:, 1]
cap = np.max([near - .003, own[:, 2] - brow(own[:, 1] + .0055 * np.cos(own[:, 0] * 75)) + .004, .038 - ears(own), np.where((h > 1.60) & (h < 1.74), far - read(OVER, a, h) + .003, -1)], 0).reshape(shape_)
under = np.minimum(read(slope, a, h) - .006, read(CLOTH, a, h) + np.interp(h + .026 * np.sin(a * 9 + 1) + .015 * np.sin(a * 17), [1.500, 1.532, 1.575, 1.605], [-.03, -.006, .022, .2])); mane = np.max([far - under, h - FOOT[1] + .004, 1.470 - h, .038 - ears(own)], 0).reshape(shape_)
mass = G.shape('mass', blend(.007, cap, mane, G.bone(FOOT - STEM * .02, FOOT + STEM * .03, .036, .026, 1), G.ball(KNOT, (.0415, .0325, .0405))) + .001, heart=V(.06, 1.68, -.11)); mp = relax(site(np.array([v.co[:] for v in mass.data.vertices])), faces_of(mass), 3); mt = tris(faces_of(mass))
# (one piece: crumbs beside it have no side to show)
root = list(range(len(mp)))
def top(i):
    while root[i] != i: root[i] = root[root[i]]; i = root[i]
    return i
for a, b, c in mt.tolist(): root[top(a)] = top(b); root[top(b)] = top(c)
of = np.array([top(i) for i in range(len(mp))]); mt = mt[of[mt[:, 0]] == np.bincount(of).argmax()]; ids, mt = np.unique(mt, return_inverse=True); mp, mt = mp[ids], mt.reshape(-1, 3)
print('foot', FOOT.round(3), 'knot', KNOT, 'eyes at', round(EYE, 3), 'mass', len(mt))

# ── Locks ──
COMBED, KNOTTED, MANE, CREST, LOOSE, FUZZ, BEARD, BROW, SILK = range(9)
KEEP = [7, 11, 9, 7, 9, 4, 5, 3, 10]                           # points a line keeps, by family
lines, clumps = [], 0                                          # (family, clump, points, way they look, half the room each has, where it is across its lock, how deep, how white)
def write(family, p, n, half, across=0., deep=3, white=0., keep=0):
    p, n = np.asarray(p, float), np.asarray(n, float); s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]); t = np.linspace(0, s[-1], keep or KEEP[family]); p, n = (np.stack([np.interp(t, s, x[:, k]) for k in range(3)], 1) for x in (p, n))
    lines.append((family, clumps, p, units(n), half, across, deep, white))
def lock(family, wide, thick, many, place, lean=1.0, uneven=.12, deep=3, white=0., ends=.86, keep=0):
    """
    `many` lines side by side along a path; `place(k, u)`: where the hair is `u` metres beside its k-th point, how it
    looks there, and which way is beside. `deep`: 3 on top .. 1 under, 0 held where it starts; `white`: once struck by lightning, above
    a half even when all the rest has gone black.
    """
    global clumps
    for j in range(many):
        u = ((j + .5) / many * 2 - 1) * (1 - .5 / many) + (R() - .5) * uneven; p, n = [], []
        for k in range(len(wide) if many < 3 or abs(u) < .4 else int(len(wide) * among(ends, 1.))): q, nn, side = place(k, u * wide[k] / 2); p.append(q + nn * thick[k] * (1 - u * u)); n.append(nn + side * u * lean)
        write(family, p, n, max(wide) / many * .55, u, deep, white * (1 - .22 * ((j * .618 + clumps * .37) % 1)), keep)
    clumps += 1

# Struck by lightning, three broad bands turn to light and what lies between them stays black: one along each side of him, and the hank that crosses his back
band = lambda x, middle, half: 1 - smooth(abs(x - middle), half, half * 1.4)
def step(a, h, ds, b):
    """A little lower on what loose hair lies on, `b` radians off straight down."""
    r = float(read(OVER, a, h)); steep = (float(read(OVER, a, h - .006)) - r) / .006; return a + ds * math.sin(b) / max(r, .03), h - ds * math.cos(b) / math.sqrt(1 + min(steep * steep, 30))
def falls(a, h, low, wide, many, share=1., sway=.16, wave=.14, lift=lambda s: 0., thick=.004, tip=.10, steps=48, deep=3, drift=0., white=None):
    """A lock that goes down over the back of his head as low as `low`, or a `share` of the way, and lies where it lands; `drift`: how much of it goes to his left."""
    turns, s, path, long, b, g = R() * 6.28, np.linspace(0, 1, steps + 1), [], 0, a, h; white = band(math.degrees(a), 74, 12) if white is None else white
    while g > low and long < .42: b, g = step(b, g, .004, 0); long += .004
    long *= share
    for k in s: path.append((a, h)); a, h = step(a, h, long / steps, drift * smooth(k, .22, .72) + sway * math.sin(turns + k * long / wave * 6.28) * (.35 + k))
    path = np.array(path); mid = np.array([at_(*q) for q in path]); down = units(np.gradient(mid, axis=0))
    def place(k, u): a, h = path[k]; a = a + u / float(read(OVER, a, h)); n = looks(a, h); return at_(a, h, lift(s[k])), n, unit(np.cross(down[k], n))
    lock(MANE, wide * np.interp(s, [0, .10, .5, .72, .9, 1], [.45, .55, 1, .92, .5, tip]), thick * np.interp(s, [0, .2, .7, 1], [.5, 1, 1, .3]), many, place, deep=deep, white=white, ends=.91, keep=15 if drift else 0)
# Below: wide and flat, side by side, so that nothing shows between the ones above
for a in np.linspace(-46, 138, 17): falls(rad(a + among(-3, 3)), 1.775, among(1.455, 1.535), among(.030, .042), 3, sway=.10, lift=lambda s: -.004 + .003 * s, thick=.002, tip=.40, deep=1)
# Then those that come out from between them, lower and lower
for a in (*np.linspace(-66, -44, 5), *np.linspace(-32, 128, 11)): dip = among(.002, .004); falls(rad(a + among(-5, 5)), among(1.66, 1.725), among(1.485, 1.55), among(.018, .030), 3, sway=.18, lift=lambda s: -.008 + (.008 + dip) * min(1, s / .22), thick=.0035, deep=2)
# The ones one sees: uneven, from under the ring to the cloak
a = -44
while a < 122:
    w = among(.013, .028); half = math.degrees(w / 2 / .115); mid = a + half; up = among(.000, .003)
    falls(rad(mid), 1.788, among(1.465, 1.53) + .02 * smooth(abs(mid - 25), 45, 80), w, 4 if w > .018 else 3, share=.75 if R() < .12 else 1, sway=among(.12, .26), wave=among(.15, .23), lift=lambda s: up * (1 - s) + .001 - .004 * (1 - min(1, s / .1)), thick=among(.0035, .006), deep=2 if mid > 96 else 3); a = mid + half + among(.5, 4)
for a in (-30, 38, 60, 84, 112): falls(rad(a + among(-7, 7)), among(1.70, 1.76), among(1.45, 1.52), .007, 2, sway=.34, wave=.17, lift=lambda s: .004 + .003 * math.sin(s * 3.1), thick=.002, tip=.05)

def on(d, up=0.):
    """His head in a direction from its middle, and how it looks there."""
    d = unit(d); q = head.ray_cast(Vector(MID + d * .3), Vector(-d), .3); n = unit(there(((in_(MID + d) - in_(MID)) / V(.0784, .103, .107) ** 2) @ AX)); return (np.array(q[0]) if q[0] else MID + d * .1) + n * up, n
def combed(root, w0, w1, many, sag=0., thick=.003, up=.0045, steps=22, deep=3, white=0.):
    """A lock combed along the skull, from its root to the foot of the knot and into the ring."""
    d0, d1, s = unit(root - MID), unit(FOOT - MID), np.linspace(0, 1, steps + 1); path = [unit(unit(d0 * (1 - k) + d1 * k) - V(0, 1, 0) * sag * math.sin(math.pi * k ** .8)) for k in s]; mid = np.array([on(d)[0] for d in path]); along = units(np.gradient(mid, axis=0)); rise = up * smooth(s, -.04, .30) + .0002
    def place(k, u):
        side = unit(np.cross(along[k], on(path[k])[1])); q, n = on(mid[k] + side * u - MID, rise[k])
        if s[k] > .80: g = smooth(s[k], .80, 1.); o = q - FOOT; o = unit(o - STEM * (o @ STEM)); q = lerp(q, FOOT + o * .030 + STEM * .020 * g, g); n = unit(lerp(n, o, g))
        return q, n, side
    lock(COMBED, w0 + (w1 - w0) * s ** .8, thick * np.sin(np.pi * np.clip(s * .9 + .08, 0, 1)) ** .6 * smooth(s, 0, .3), many, place, deep=deep, white=white)
# Where his hair starts, from his right ear over the brow to his left ear
roots = []
for th in np.linspace(-104, 104, 209):
    for e in np.arange(85, -5, -.5):
        q = in_(on(way(math.sin(rad(th)) * math.cos(rad(e)), math.sin(rad(e)), math.cos(rad(th)) * math.cos(rad(e))))[0])
        if q[2] > brow(q[1] + .0055 * math.cos(q[0] * 75) + .002 * math.sin(q[0] * 210)) or ears(q) < .042: break
    roots.append(out_(q))
roots = np.array(roots)
for _ in range(4): roots[1:-1] = (roots[:-2] + 2 * roots[1:-1] + roots[2:]) / 4
run = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(roots, axis=0), axis=1))]); start = lambda x: np.array([np.interp(x, run, roots[:, k]) for k in range(3)]); print('hairline', run[-1].round(3), 'm', in_(roots[[0, 52, 104, 156, 208]]).round(3).tolist())
# First those that cover the skull behind that line, then the uneven ones one can follow
for th in np.linspace(-150, 150, 20): combed(on(way(math.sin(rad(th)), .55, math.cos(rad(th))))[0], .034, .012, 2, up=.0025, thick=.001, deep=1)
x = .002
while x < run[-1] - .004:
    w = min(among(.009, .020), run[-1] - x); mid = x + w / 2; combed(start(mid), w * 1.15, w * .46, 4 if w > .013 else 3, sag=.10 * smooth(abs(mid / run[-1] * 2 - 1), .3, .9) + among(-.03, .03), thick=among(.002, .0042), white=band(mid, .082, .018), deep=1 if mid > .24 else 3); x += w * .96
# The down along that line
for i in range(34):
    x = run[-1] * (i + R()) / 34; p, n = on(start(x) - MID, .0004); t = FOOT - p; t = unit(t - n * (t @ n)); b = np.cross(n, t) * rnd.gauss(0, .35); p = p - t * among(.002, .007); l = among(.012, .028); q = [on(p + (t + b * k) * l * k - MID, .0004 + .0016 * k)[0] for k in np.linspace(0, 1, 5)]; q = [x for x in q if np.linalg.norm(x - p) < .05]
    if len(q) == 5 and ears(in_(p)) > .040: write(FUZZ, q, [n] * 5, .001, deep=0)

# ── The knot: bands wound over one another ──
ROUND = V(.0445, .0350, .0430); s = np.linspace(0, 1, 41); turned = lambda v: SX * v[0] + STEM * v[1] + SZ * v[2]
for y0, y1, tilt, toward, a0, turns, w, many, over in ((-.024, -.018, .10, 0, .4, 1.15, .017, 4, 0), (-.010, -.004, -.30, .6, 2.2, 1.1, .018, 4, .002), (.006, .010, .34, 1.4, 4.4, 1.15, .018, 5, .003), (.020, .031, .12, 2., .9, 1.5, .013, 4, .004), (-.012, .006, -.55, 3.6, .2, .9, .014, 4, .004), (-.006, .012, .62, 4.4, 5.4, .66, .012, 4, .006), (.030, .0345, 0, 0, 3., 1.1, .007, 3, .003)):
    def place(k, u): a = a0 + turns * 6.2832 * s[k]; y = np.clip((lerp(y0, y1, s[k]) + math.tan(tilt) * .04 * math.sin(a - toward) + u) / ROUND[1], -.97, .97); c = math.sqrt(1 - y * y); e = V(math.cos(a) * c, y, math.sin(a) * c); return KNOT + turned(e * (ROUND + over)), turned(unit(e / ROUND)), STEM
    lock(KNOTTED, w * np.interp(s, [0, .1, .85, 1], [.6, 1, 1, .35]), np.full(41, .0035), many, place, lean=.9)
for y in np.linspace(-.029, .030, 5):
    a = np.linspace(0, 6.4, 25) + R() * 6; c = math.sqrt(1 - (y / ROUND[1]) ** 2); e = np.stack([np.cos(a) * c, np.full(25, y / ROUND[1]) + .04 * np.sin(a * 2), np.sin(a) * c], 1); write(KNOTTED, [KNOT + turned(q * (ROUND - .001)) for q in e], [turned(unit(q / ROUND)) for q in e], .0055, deep=1); clumps += 1
def free(family, pts, w, thick, many, look, steps=20, deep=0, white=0.):
    """A lock that lies on nothing; `look(q)`: which way it looks."""
    c = curve(pts, steps + 1); s = np.linspace(0, 1, steps + 1); along = units(np.gradient(c, axis=0))
    def place(k, u): n = look(c[k]); n = unit(n - along[k] * (n @ along[k])); side = unit(np.cross(along[k], n)); return c[k] + side * u, n, side
    lock(family, w * np.interp(s, [0, .3, .7, 1], [.7, 1, .8, .12]), thick * np.interp(s, [0, .5, 1], [1, 1, .2]), many, place, deep=deep, white=white)
# Its end, a wet brush thrown over his right: it follows the knot down, then flicks out to a point; two short ends that did not hold; and the loop that hangs on the left
away = lambda q: q - (KNOT - V(0, .05, 0))
for path, w, wide in ((((.016, .008), (.034, -.0050), (.0455, -.0190), (.058, -.0285), (.071, -.0330), (.084, -.0335)), .017, (-.002, .014, .026)),
                      (((.002, .023), (.028, .0125), (.045, -.0060), (.060, -.0185), (.078, -.0262), (.097, -.0300)), .019, (-.006, .010, .024)),
                      (((-.014, .029), (.012, .0350), (.034, .0165), (.052, -.0035), (.074, -.0190), (.101, -.0280)), .018, (-.010, .004, .017))):
    for z in wide: e = among(-.007, .003); free(CREST, [KNOT + V(x + e * smooth(x, .05, .1), y + among(-.001, .001), z * (1 if x < .08 else .6)) for x, y in path], w, .004, 4, away)
for v in (V(-.014, .033, .020), V(-.040, .020, .022)): free(CREST, [KNOT + v * .8, KNOT + v * 1.04, KNOT + v * 1.10 + V(.007, -.001, .001), KNOT + v * 1.08 + V(.016, -.007, .002)], .003, .001, 1, away)
free(CREST, [KNOT + V(*v) for v in ((-.034, .004, .016), (-.044, -.002, .018), (-.0495, -.014, .018), (-.046, -.027, .016), (-.036, -.035, .014), (-.024, -.036, .012))], .005, .001, 3, lambda q: V(0, 0, 1) + (q - KNOT) * 4)

# ── Before the ears, then the long ones that went their own way ──
level = lambda q: q - V(MID[0], q[1], MID[2])
for s in (-1, 1):
    for pts, w, m in ((((.060, .036, .056), (.072, .022, .043), (.0795, -.006, .036), (.0815, -.036, .044), (.0790, -.068, .050), (.0800, -.098, .042), (.0850, -.122, .033)), .008, 2), (((.056, .040, .062), (.069, .026, .054), (.0765, .002, .053), (.0760, -.022, .061), (.0735, -.044, .064), (.0745, -.062, .059)), .005, 1), (((.066, .038, .040), (.083, .030, .020), (.0935, .006, .010), (.0925, -.026, .006), (.0885, -.058, .012), (.0930, -.090, .016), (.0990, -.112, .010)), .004, 1)):
        free(LOOSE, [out_((s * x, EYE + y, z)) for x, y, z in pts], w * (1.4 if s < 0 else 1), .0015, m + (s < 0), level, white=1. * (s < 0))
# (from where, how long, how far off the others it ends up, how wide) First the two that hang apart, light between them and the mane:
# one where the film sees his left side end when it follows him, one where it ends when it comes round him; then a few tufts
for a, h, l, off, w, m in ((76, 1.718, .150, .030, .011, 3), (46, 1.718, .150, .030, .011, 3), (84, 1.672, .055, .036, .005, 2), (76, 1.640, .055, .015, .004, 2), (88, 1.625, .060, .029, .005, 2), (80, 1.585, .050, .024, .003, 1),
                           (-50, 1.655, .060, .014, .004, 2), (-56, 1.61, .050, .012, .004, 1)):
    a, sway, p = rad(a), among(-.25, .25) * (.2 if m > 2 else 1), []
    for k in np.linspace(0, 1, 9): p.append(at_(a, h, -.004 + (off + .004) * (smooth(k, 0, .40) + .35 * smooth(k, .75, 1) if m > 2 else k ** 1.5))); n = looks(a, h); a, h = step(a, h, l / 8, sway + (.1 * k + .4 * smooth(k, .6, 1) if m > 2 else .5 * k) * (1 if sway > 0 else -1))
    free(LOOSE, p, w, .001, m, level, deep=3, white=.6 * (a > 0))
for v, l in ((V(-.6, .55, .3), .040), (V(.45, .75, .4), -.044), (V(-.35, .85, -.2), .034), (V(-.8, .1, .5), -.032), (V(.1, .9, .5), .038)): v = unit(v); b = KNOT + v * ROUND * .96; t = unit(np.cross(STEM, v)) * l; l = abs(l); free(LOOSE, [b, b + t * .4 + v * .04 * l, b + t * .75 + v * .16 * l, b + t + v * .36 * l], .002, 0, 1, lambda q: v)
# Fine ones that never lie down, along the others
for i in range(44):
    if i < 18: th = among(-2., 2.); p, n = on(way(math.sin(th), among(.35, .95), math.cos(th)), .004); q = in_(p); t = FOOT - p
    else: a, h = rad(among(-48, 132)), among(1.56, 1.76); p, n = at_(a, h, .002), looks(a, h); q = V(0, 9, -9); t = V(0, -1, 0)
    if q[2] > brow(q[1]) - .006: continue
    t = unit(t - n * (t @ n)); b = np.cross(n, t) * rnd.gauss(0, .2); l = among(.03, .06); free(FUZZ, [p, p + (t * .35 + n * .05 + b * .2) * l, p + (t * .7 + n * .10 + b * .6) * l, p + (t * .98 + n * among(.10, .20) + b * 1.1) * l], .001, 0, 1, lambda q: n, steps=8, deep=0 if i < 18 else 3)

# ── The face, in his head's own axes ──
def skin(x, y):
    a, b = out_((x, y, .3)), out_((x, y, 0)); q = head.ray_cast(Vector(a), Vector(unit(b - a)), .4); return (in_(np.array(q[0])), unit(in_(MID + np.array(q[1])) - in_(MID))) if q[0] else (V(x, y, 0), V(0, 0, 1))
fist = tree_of(there(site(B['raised_hand_p'])), B['raised_hand_t'].astype(int))
grown = lambda family, pts, w, look, many=1, thick=0.: free(family, [out_(p) for p in pts], w, thick, many, lambda q: look, steps=10)
# A beard kept short under the chin, thick, its ends uneven
for c in range(9):
    u = (c - 4) / 4
    for row in range(3):
        p, nn = skin(u * (.026 - .003 * row) + among(-.002, .002), CHIN + .004 + .011 * row + .010 * abs(u)); to = unit(V(-u * .012, -.034, .010 - .006 * abs(u))) * lerp(.040, .022, abs(u)) * among(.8, 1.12) * (1 - .16 * row)
        grown(BEARD, [p - nn * .001, p + to * .3 + V(0, 0, .006), p + to * .7 + V(0, 0, .006), p + to + V(among(-.003, .003), 0, among(-.002, .004))], .007, way(u * .8, 0, 1), 3 if abs(u) < .8 else 2, .001)
for s in (-1, 1):
    # Along the edge of the jaw, thinner and shorter to the ear
    for i in range(24): k = (i + R()) / 24; p, nn = skin(s * lerp(.026, .064, k), lerp(CHIN + .010, CHIN + .052, k ** 1.4) + among(-.007, .005)); l = lerp(.013, .005, k) * among(.7, 1.2); grown(BROW, [p, p + V(s * .1, -.6, .1) * l + nn * .0012, p + V(s * .1, -1, -.2) * l + nn * .0016], .002, way(s, 0, .4))
    # Over the lip: outward, then down
    for c, (x, l) in enumerate(((.004, .019), (.010, .022), (.017, .020))): p, nn = skin(s * x, ny - .018 - .002 * c); q = skin(s * (x + l * .55), ny - .026 - .003 * c)[0]; grown(BEARD, [p + nn * .0005, lerp(p, q, .5) + nn * .004, q + nn * .003, q + V(s * l * .25, -.013, -.001) + nn * .003], .006, way(s * .5, 0, 1), 3, .001)
    # On his cheeks and along his jaw it stands off, row over row, its ends uneven: from behind, past the corner of the jaw, it is what one sees of a face
    # (they stop before the hand he raises to his mouth)
    rows, across = (5, 8) if s < 0 else (2, 5)
    for row in range(rows):
        for c in range(across):
            k, low = (c + (row % 2) * .5 + .5 * R()) / across, row / (rows - 1); p, nn = skin(s * (lerp(.063, .028, k) - .012 * low), lerp(-.006, -.034, k) - .036 * low + among(-.003, .003)); d = unit(nn * .45 + V(s * .1, -.9, .2) + V(among(-.25, .25), 0, among(-.2, .2))); l = among(.014, .024) + .004 * low
            while l > .006 and fist.find_nearest(Vector(out_(p + nn * .008 + d * l)))[3] < .015: l -= .002
            grown(BEARD, [p - nn * .001, p + nn * .004 + d * l * .30, p + nn * .007 + d * l * .65, p + nn * among(.003, .010) + d * l], .008, way(*nn), 3 if s < 0 else 2, .001)
    # Where it meets the beard at the corner of his mouth, long ends that went outward
    for i in range(4 if s < 0 else 2):
        p, nn = skin(s * (.030 + .005 * i), -.018 - .005 * i); d = unit(V(s * .80, -.50, .30) + V(0, among(-.2, .2), among(-.15, .15))); l = among(.022, .034)
        while l > .006 and fist.find_nearest(Vector(out_(p + nn * .004 + d * l)))[3] < .015: l -= .002
        grown(BEARD, [p, p + nn * .004 + d * l * .4, p + nn * .006 + d * l * .75, p + nn * .004 + d * l + V(0, -.2 * l, 0)], .007, way(*nn), 3, .001)
    # Brows: up near the nose, flat toward the temple; then the lashes
    for i in range(30): k = (i + R() * .8) / 30; p, nn = skin(s * lerp(.013, .054, k), EYE + .018 + .010 * math.sin(k * 2.6) - .007 * k + among(-.003, .003)); e = lerp(1.05, -.25, k ** .7); d = V(s * math.cos(e), math.sin(e), -.55 * k) * among(.009, .013); grown(BROW, [p, p + d * .5 + nn * .0022, p + d + nn * .0012], .002, way(s * k, 0, 1))
    for i in range(10): k = (i + .5) / 10; p = skin(s * lerp(.020, .045, k), EYE + .0045 - .040 * (k - .45) ** 2)[0]; grown(BROW, [p + V(0, 0, .0005), p + V(s * (k - .4) * .003, .0002, .004), p + V(s * (k - .4) * .006, .0022, .007)], .001, V(0, 1, 0))

# And against the sky on his right: the crest ends in fingers, light between them; and one hair the comb did not hold
for path in (((.036, .0100, .012), (.056, -.0070, .012), (.076, -.0155, .010), (.099, -.0150, .008)), ((.046, -.0170, .014), (.059, -.0275, .013), (.070, -.0340, .012), (.082, -.0375, .011))): free(CREST, [KNOT + V(*q) for q in path], .006, .001, 2, away)
p = [on(V(.99 * math.cos(e), math.sin(e), -.12 * math.cos(e)), .003 + .021 * k ** 1.5)[0] for k, e in ((k, rad(22 + 40 * k)) for k in np.linspace(0, 1, 7))]; free(LOOSE, p, .0025, 0, 1, level)

# One hank goes over all the others, from under the ring to his left shoulder, a thin one beside it straight down; above them the last band of the knot, over its top
for a, w, low, drift, white in ((-24, .010, 1.480, .12, .5), (-9, .014, 1.475, .92, 1.), (-20, .015, 1.480, .80, 1.), (-14.5, .018, 1.455, .86, 1.)): falls(rad(a), 1.780, low, w, 4, sway=.05, wave=.2, lift=lambda s: .001 + .006 * math.sin(math.pi * min(1, s * 1.1)), thick=.005, drift=drift, white=white)
s, over = np.linspace(0, 1, 41), np.radians(np.linspace(-38, 205, 41))
def place(k, u): e = V((.017 - .009 * math.sin(over[k]) + u) / ROUND[0], 0, 0); c = math.sqrt(1 - e[0] ** 2); e += V(0, math.sin(over[k]) * c, math.cos(over[k]) * c); return KNOT + turned(e * (ROUND + .007)), turned(unit(e / ROUND)), SX
lock(KNOTTED, .016 * np.interp(s, [0, .15, .8, 1], [.8, 1, .9, .5]), np.full(41, .003), 4, place, lean=.7, white=1.)
# And a fourth brush behind the knot, thrown lower
for z, low, far in ((-.026, .013, .90), (-.040, .006, 1.), (-.054, .000, .94)): free(CREST, [KNOT + V(x * far, y - low * min(1, x / .05), z * (1 if x < .08 else .6)) for x, y in ((.014, .012), (.034, .004), (.050, -.006), (.066, -.014), (.082, -.019), (.098, -.020))], .016, .004, 4, lambda q: V(.4, .3, 1))

PROFILE = [(y, skin(0, y)[0][2]) for y in np.arange(CHIN + .004, EYE + .062, .008)]

# ── A silk ribbon wound under the ring; its two ends lie on the mane ──
for y, a0 in ((-.0125, .3), (-.0075, .8)): a = np.linspace(a0, a0 + 6.2832, 25); c = np.array([RING + STEM * (y + .001 * math.sin(2 * q)) + (SX * math.cos(q) + SZ * math.sin(q)) * (.0375 + .0006 * math.sin(5 * q)) for q in a]); write(SILK, c, c - RING, .0030, deep=0)
for a, l, sway in ((14, .150, -.16), (27, .205, .22)):
    a, h, p, n = rad(a), FOOT[1] + .008, [], []
    for s in np.linspace(0, 1, 40): p.append(at_(a, h, .0085 + .003 * math.sin(s * 11 + l * 40))); n.append(looks(a, h) + V(1, 0, 0) * .55 * math.sin(s * 8 + a * 9)); a, h = step(a, h, l / 39, sway * math.sin(s * 5.2 + .4))
    write(SILK, p, n, .0050)

# ── The ring, two beads around it, and the pin through it ──
def tube(rows, many, c, x, z, up):
    """Circles one after the other: (along, radius), the same all around or one to a point."""
    a = np.arange(many) / many * 2 * math.pi; p = np.concatenate([c + up * y + (x * np.cos(a)[:, None] + z * np.sin(a)[:, None]) * np.reshape(r, (-1, 1)) for y, r in rows]); return p, [(j * many + i, (j + 1) * many + i, (j + 1) * many + (i + 1) % many, j * many + (i + 1) % many) for j in range(len(rows) - 1) for i in range(many)]
def joined(*parts): P, F, n = [], [], 0; [(P.append(p), F.append(tris(f) + sum(len(x) for x in P[:-1]))) for p, f in parts]; return np.concatenate(P), np.concatenate(F)
d = unit(V(.88, .20, -.42)); u = unit(np.cross(d, V(0, 1, 0)))
leans = .47 * np.sin(np.arange(30) * .6283 + 1.75)  # (its band leans in and out three times around: a lamp catches it at one spot)
gold, goldt = joined(tube([(-.0045, .031), (-.0045, .0352), (-.0033, .0372), (-.0015, .0372), (-.0003, .0352), *((y, .0346 - leans * (y - .0065)) for y in (.0014, .0035, .0095, .0116)), (.0133, .0352), (.0145, .0372), (.0163, .0372), (.0175, .0352), (.0175, .031)], 30, RING, SX, SZ, STEM),
                     tube([(-.063, 0), (-.060, .0010), (-.040, .0019), (.032, .0021), (.0385, .0022), (.0405, .0036), (.043, .0024), (.0465, .0045), (.0505, .0050), (.0545, .0043), (.0575, .0024), (.0595, .0019), (.0605, 0)], 9, RING + STEM * .0065, u, np.cross(u, d), d))
# Eyes, almost black
balls = []
for s in (1, -1): z = max(skin(s * .032, EYE + y)[0][2] for y in (-.009, .009)); p, f = tube([(math.cos(e) * .0118, math.sin(e) * .0118) for e in np.linspace(math.pi, 0, 9)], 14, V(s * .032, EYE, z - .0105), V(1, 0, 0), V(0, -1, 0), V(0, 0, 1)); balls.append((out_(p), f))
eyes, eyest = joined(*balls); iris = np.tile(np.repeat(np.linspace(math.pi, 0, 9), 14) * .0118, 2)  # (metres from the middle of the iris)

# What is under is drawn first, what flies last; in the knot too, and its crest from the far side
rank = {MANE: 0, COMBED: 1, KNOTTED: 2, CREST: 3, BROW: 4, BEARD: 5, SILK: 6, LOOSE: 7, FUZZ: 8}; lines.sort(key=lambda l: (rank[SILK] + .5 if l[0] == MANE and l[7] > .7 else rank[l[0]], l[6] if l[0] == KNOTTED else l[2][:, 2].mean() if l[0] == CREST else 0))
def ribbons(items):
    P, F, b = [], [], 0
    for _, _, p, n, half, *_ in items: s = units(np.cross(np.gradient(p, axis=0), n)) * half; P.append(np.stack([p - s, p + s], 1).reshape(-1, 3)); F += [(b + 2 * i, b + 2 * i + 1, b + 2 * i + 3, b + 2 * i + 2) for i in range(len(p) - 1)]; b += 2 * len(p)
    return np.concatenate(P), tris(F)
lp, lt = ribbons(lines); names = ('combed', 'knotted', 'mane', 'crest', 'loose', 'fuzz', 'beard', 'brow', 'silk')
np.savez_compressed(OUT + '/hair.npz', hair_locks_p=room(lp), hair_locks_t=lt, hair_mass_p=room(mp), hair_mass_t=mt, belt_ring_p=room(gold), belt_ring_t=goldt, eyes_p=room(eyes), eyes_t=eyest, eyes_uv=np.stack([iris] + [iris * 0] * 3, 1), line=room(np.concatenate([l[2] for l in lines])), look=units(np.concatenate([l[3] for l in lines]) * SIDES),
                    count=np.array([len(l[2]) for l in lines]), thick=np.array([l[4] for l in lines]), own=np.array([(l[0], l[1], *l[5:]) for l in lines]), ring=room(RING), ear=room(out_((-.081, .029, .001))), profile=room([out_((0, y, z)) for y, z in PROFILE]))
print({n: sum(l[0] == i for l in lines) for i, n in enumerate(names)}, len(lines), 'lines', clumps, 'locks', sum(len(l[2]) for l in lines), 'points')
