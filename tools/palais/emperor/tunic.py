"""
The giant's clothes, as he sits in the great hall: elbows wide, fists on his knees. A tunic with
gathered sleeves, a panel over his lap, the tails of his coat, trousers and boots. The cloth is
simulated here; his head and his hands come from export.py, giant.py puts everything together.

    ./bl.sh tunic.py        (writes $PALAIS_WORK/body/out/tunic.npz and tunic.png)

Metres; x to the side, y up, z toward the hall, his feet at the origin. Blender: (x, -z, y).
"""
import bpy, bmesh, math, os, sys, time, random
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from drape import *

OUT = os.path.join(os.environ['PALAIS_WORK'], 'body', 'out')
for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
# ── Where his body is ──
HIP, KNEE, ANKLE = V(.12, .57, -.47), V(.335, .655, -.05), V(.325, .10, -.03)
SHOULDER, ELBOW, WRIST = V(.175, 1.055, -.525), V(.445, .905, -.50), V(.355, .800, -.265)
room = Space(V(-.66, -.02, -.80), [106, 104, 90], .0125)
bone, ball, shape, AX, gx, gy, gz = room.bone, room.ball, room.shape, room.ax, room.x, room.y, room.z

torso = blend(.07, ball(V(0, .60, -.50), (.20, .13, .16)), ball(V(0, .77, -.485), (.185, .17, .135)), ball(V(0, .97, -.51), (.19, .16, .125)), bone(V(.0, 1.02, -.53), V(0, 1.17, -.525), .10, .062))
arms = blend(.05, bone(V(.06, 1.075, -.53), SHOULDER, .072, .074), bone(SHOULDER, ELBOW, .068, .056), bone(ELBOW, WRIST, .052, .034))
legs = blend(.05, bone(HIP, KNEE, .098, .080), bone(KNEE, ANKLE, .070, .046))
inside = blend(.05, torso, arms)

# ── What the cloth meets ──
body = shape('body', blend(.03, inside, legs)); solid(body)
seat = shape('seat', np.maximum(np.maximum(AX - .62, gy - .455), np.maximum(gz + .16, -.78 - gz))); solid(seat)
# The panel lies on his trousers; between his knees nothing would hold it: the coat bunched under it does, in two rolls, and it sinks a little between them
worn = blend(.05, bone(HIP, KNEE, .118, .108), bone(KNEE, lerp(KNEE, ANKLE, .62), .104, .088))
rolls = np.exp(-((gx + .165) / .060) ** 2) + .8 * np.exp(-((gx - .195) / .075) ** 2)
bunch = shape('bunch', blend(.03, worn, np.maximum(np.maximum(np.abs(gx - .015) - .30, np.maximum(gy - .742 - .014 * rolls, .64 - gy)), np.maximum(gz - .010 - .026 * rolls, -.60 - gz)))); solid(bunch, 6.)
def against(o, *solids):
    """What this cloth meets, and nothing else."""
    c = bpy.data.collections.new('for ' + o.name); o.modifiers['cloth'].collision_settings.collection = c
    for s in solids: c.objects.link(s)

# ── The tunic: loose around the chest, full sleeves gathered above the bracers ──
CUFF = lerp(ELBOW, WRIST, .52)
chest = blend(.06, ball(V(0, .74, -.485), (.205, .20, .150)), ball(V(0, .96, -.50), (.215, .18, .155)), bone(V(.0, 1.04, -.53), V(0, 1.15, -.53), .105, .080))
full = blend(.05, bone(V(.05, 1.075, -.53), SHOULDER, .086, .094), bone(SHOULDER, ELBOW, .092, .078), bone(ELBOW, CUFF, .076, .052), bone(CUFF, WRIST, .046, .042))
axis = (WRIST - ELBOW) / np.linalg.norm(WRIST - ELBOW)
def kept(c):
    a = V(abs(c[0]), c[1], c[2])
    if (a - CUFF).dot(axis) > .012 and a[0] > .28: return False
    if c[1] < .70: return False
    if c[1] > 1.115 and math.hypot(c[0], c[2] + .525) < .092: return False
    # Open in a point on the chest
    return not (c[2] > -.50 and c[1] > 1.02 and abs(c[0]) < .085 * (c[1] - 1.02) / .115)
tunic = shape('tunic', blend(.045, chest, full), keep=kept)
def tidy(o, line):
    """Its open edges follow a clean line, not the steps of the grid."""
    bm = bmesh.new(); bm.from_mesh(o.data)
    for v in bm.verts:
        if v.is_boundary: v.co = bl(line(site(np.array(v.co[:]))))
    bm.to_mesh(o.data); bm.free()
def cut(q):
    a = V(abs(q[0]), q[1], q[2]); side = V(-1 if q[0] < 0 else 1, 1, 1)
    if a[0] > .28: return side * (a + axis * (.012 - (a - CUFF).dot(axis)))
    if a[1] < .75: return V(q[0], .70, q[2])
    if a[2] > -.50: y = max(1.02, a[1]); return side * V(.085 * (y - 1.02) / .115, y, a[2])
    k = .092 / math.hypot(a[0], a[2] + .525); return V(q[0] * k, q[1], (q[2] + .525) * k - .525)
tidy(tunic, cut)
trousers = shape('trousers', blend(.05, bone(HIP, KNEE, .116, .100), bone(KNEE, lerp(KNEE, ANKLE, .62), .096, .080), bone(lerp(KNEE, ANKLE, .62), ANKLE, .080, .05)), keep=lambda c: c[1] > .235)
tidy(trousers, lambda q: V(q[0], .235, q[2]) if q[1] < .30 else q)

rim = edge(tunic, lambda q: True)
yoke = lambda q: .9 * smooth(q[1], 1.075, 1.12) * (1 - smooth(abs(q[0]), .10, .17))
def sleeve(q):
    # The top of the sleeve stays on his arm, what hangs below is free
    a = V(abs(q[0]), q[1], q[2]); d = ELBOW - SHOULDER; t = np.clip((a - SHOULDER).dot(d) / d.dot(d), 0, 1)
    return .5 * smooth(q[1] - (SHOULDER + d * t)[1], .045, .08) * smooth(a[0], .16, .25)
cloth(tunic, lambda q: 1. if tuple(np.round(q, 5)) in rim else max(float(yoke(q)), float(sleeve(q))), .09, 46)
rim2 = edge(trousers, lambda q: q[1] < .30)
cloth(trousers, lambda q: 1. if tuple(np.round(q, 5)) in rim2 or q[2] < -.40 else 0., .09, 46)

# ── The panel across his lap, cut straight, and the coat on either side ──
LAP, FALLS = .385, .35
def panel_at(u, v):
    d = v * (LAP + FALLS); x = .015 + (u - .5) * .74
    bend = np.clip((d - LAP + .05) / .10, 0, 1) * math.pi / 2
    return V(x, .795 - max(0, d - LAP), -.335 + min(d, LAP) + .004 * math.sin(u * 40))
panel = sheet('panel', 60, 68, panel_at)
cloth(panel, lambda q: 1. if q[2] < -.328 else 0., .04, 60, mass=.45, bend=3.)
against(tunic, body, seat); against(trousers, body, seat); against(panel, bunch, seat)

t0 = time.time()
last = played((tunic, trousers, panel), 60)
print('cloth', round(time.time() - t0), 's', {k: (np.round(v.min(0), 2), np.round(v.max(0), 2)) for k, v in last.items()})

pieces = {}
LIGHT = {'robe': 8000, 'trousers': 2600, 'boots': 1500, 'panel': 5200, 'inner': 500, 'tailr': 1200, 'taill': 1000, 'bracers': 1600}
def add(name, p, t, uv=None): pieces[name] = dict(p=np.asarray(p, float), t=np.asarray(t, int), uv=np.zeros((len(p), 2)) if uv is None else np.asarray(uv, float))
ft = faces_of(tunic); p = relax(last['tunic'], ft, 2)
# Gathered above his bracers, his sleeves go in under their first ring
arm = p * np.where(p[:, :1] < 0, -1, 1) * [1, 0, 0] + p * [0, 1, 1]; t = (arm - ELBOW) @ axis; d = arm - ELBOW - t[:, None] * axis; t /= np.linalg.norm(WRIST - ELBOW); r = np.linalg.norm(d, axis=1)
round_ = np.arctan2(d @ np.cross(axis, V(0, 1, 0)), d[:, 1])
most = lerp(.095, .051, smooth(t, .34, .43)); gather = 1 + .055 * np.sin(round_ * 9 + np.sign(p[:, 0])) * smooth(t, .05, .30) * (1 - smooth(t, .36, .42))
d = d * (np.minimum(gather, most / np.maximum(r, 1e-6)) - 1)[:, None] * (arm[:, :1] > .30) * smooth(t, -.05, .1)[:, None]
p = p + d * np.where(p[:, :1] < 0, [-1, 1, 1], [1, 1, 1]); add('robe', p, tris(ft))
ft = faces_of(trousers); add('trousers', relax(last['trousers'], ft, 2), tris(ft))
ft = faces_of(panel); pp = relax(last['panel'], ft, 2).reshape(69, 61, 3); across = np.linspace(-.355, .385, 61); length = np.linspace(0, LAP + FALLS, 69)
# Its corners slip off his knees
pp[..., 1] -= .026 * smooth(np.abs(pp[..., 0] - .015), .27, .38) * smooth(pp[..., 1], .64, .73)
waves = lambda *ws: sum(a * np.sin(across * f + at) for a, f, at in ws)
def threads(rows, *more):
    """Where each thread of a hanging cloth passes at these heights (one row of them per line)."""
    return lambda ys: np.stack([[np.interp(-ys[:, i], -rows[:, i, 1], c[:, i]) for i in range(61)] for c in (rows[..., 0], rows[..., 1], rows[..., 2], *more)]).transpose(2, 1, 0)
# Its hem is never quite straight: lower in the middle, and higher where the brown of the coat goes on beside the gold
hem = .426 + .016 * np.minimum(1, np.abs(across - .026) / .19) ** 2 + waves((.004, 23, .5), (.003, 51, 2.)) + .062 * smooth(-across, .165, .205) + .030 * smooth(across, .215, .255)
cut = threads(pp[40:], np.repeat(length[40:, None], 61, 1))(np.linspace(pp[40, :, 1], hem, 29))
short = np.concatenate([np.repeat(length[:40, None], 61, 1), cut[..., 3]]); lap = np.concatenate([pp[:40], cut[..., :3]])
add('panel', lap.reshape(-1, 3), tris(ft), np.stack([np.repeat(np.linspace(0, 1, 61)[None], 69, 0), short[-1] - short], -1).reshape(-1, 2))

# A second cloth, longer, shows below the first and hangs in loose folds of its own
goes_on = pp[-1:] + (pp[-1:] - pp[-9:-8]) * [.3, 1, .3]; t = np.linspace(0, 1, 13)[:, None]
under = threads(np.concatenate([pp[40:], goes_on]))(lerp(hem + .07, .336 - .010 * np.cos(across * 6) + waves((.004, 19, 0.), (.003, 43, 1.)), t))
under[..., 2] += -.022 + t * waves((.010, 17, 1.3), (.007, 31, .4), (.004, 57, 2.)); under[..., 0] = lerp(under[..., 0], .012, .04) + .007 * np.sin(6 * t + 4 * across)
add('under', under.reshape(-1, 3), tris([(j * 61 + i, j * 61 + i + 1, (j + 1) * 61 + i + 1, (j + 1) * 61 + i) for j in range(12) for i in range(60)]), [[i / 60, j / 12] for j in range(13) for i in range(61)])

# The tails of his coat come out from under his thighs, narrow, and open as they fall in a few heavy folds; the one on his right is broad and touches the ground, and a crease crosses it
def tail(side, start, wide, long, turns, swing, deep, crease):
    N, M = 44, 34; P = []
    for j in range(M + 1):
        t = j / M
        for i in range(N + 1):
            s = i / N; ph = math.pi * 2 * turns * (s + .09 * math.sin(5 * s)) + .7 * math.sin(2.6 * t + side) + 1.5 * t
            depth = .006 + deep * smooth(t, .05, .8); fold = (t - .30 - .18 * s) / .055
            x = start + .020 * smooth(t, 0, .3) + s * (wide * (.30 + .70 * smooth(t, -.10, .30)) + .016 * math.sin(9 * t + .6)) + depth * math.sin(ph + .5 * math.sin(ph)) * swing
            z = -.09 - .08 * s + depth * math.cos(ph) * .9 + .05 * t - .07 * (1 - smooth(t, 0, .25)) - crease * math.exp(-fold * fold)
            y = .750 - .02 * s - long * t * (1 - .10 * s) - .05 * (1 - smooth(t, 0, .3)) * s - .05 * s * t
            P.append((side * x, y, z))
    F = [(j * (N + 1) + i, j * (N + 1) + i + 1, (j + 1) * (N + 1) + i + 1, (j + 1) * (N + 1) + i) for j in range(M) for i in range(N)]
    return np.array(P), F
for k, how in enumerate(((-1, .415, .19, .69, 2.4, .35, .055, .035), (1, .416, .070, .70, 1.6, .06, .030, 0.))):
    P, F = tail(*how); add('tail' + 'rl'[k], P, tris(F), [[i / 44, j / 34] for j in range(35) for i in range(45)])

# Boots with a raised toe, and bracers of lacquered leather
toe = ANKLE + V(.012, -.045, .19)
boot = blend(.035, bone(lerp(KNEE, ANKLE, .60), ANKLE + V(0, .01, 0), .068, .056), bone(ANKLE + V(0, -.045, -.04), toe, .052, .036), bone(toe, toe + V(0, .035, .035), .036, .018))
boot = np.minimum(np.maximum(boot, -gy + .004), np.maximum(blend(.02, bone(ANKLE + V(0, -.085, -.05), toe + V(0, -.04, .0), .056, .046)), np.abs(gy - .012) - .012))
b = shape('boots', boot, keep=lambda c: c[1] > .0); fb = faces_of(b); add('boots', relax(site(np.array([v.co[:] for v in b.data.vertices])), fb, 2), tris(fb))
P, F, U = [], [], []
for side in (-1, 1):
    base = len(P); a, w = lerp(ELBOW, WRIST, .42), WRIST + axis * .012
    u1 = np.cross(axis, V(0, 1, 0)); u1 /= np.linalg.norm(u1); u2 = np.cross(u1, axis)
    for j in range(23):
        t = j / 22; r = lerp(.058, .046, t) + .006 * (j in (1, 2, 20, 21)) + .0016 * (j % 4 == 0)
        for i in range(29):
            th = i / 28 * 2 * math.pi; q = lerp(a, w, t) + (u1 * math.cos(th) + u2 * math.sin(th)) * r; P.append((side * q[0], q[1], q[2])); U.append((i / 28, t))
    for j in range(22):
        for i in range(28):
            f = (base + j * 29 + i, base + j * 29 + i + 1, base + (j + 1) * 29 + i + 1, base + (j + 1) * 29 + i); F.append(f if side > 0 else f[::-1])
add('bracers', P, tris(F), U)

# What one sees in the opening of the collar
ins = shape('inner', inside - .006, keep=lambda c: c[1] > .93 and abs(c[0]) < .13 and c[1] < 1.19); fi = faces_of(ins); add('inner', site(np.array([v.co[:] for v in ins.data.vertices])), tris(fi))

# ── The collar: it stands around his neck and closes in a point on his chest, his left side over the right; a second one, red, shows inside ──
rob = pieces['robe']
tree = BVHTree.FromPolygons([Vector(v) for v in rob['p']], [tuple(t) for t in rob['t']])
def along(way, n):
    out = []
    for i in range(n + 1):
        t = i / n * (len(way) - 1); k = min(int(t), len(way) - 2); t -= k
        p0, p1, p2, p3 = way[max(0, k - 1)], way[k], way[k + 1], way[min(len(way) - 1, k + 2)]
        out.append(.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3))
    return out
def on_robe(q, lift):
    hit, no, *_ = tree.find_nearest(Vector(q)); no = np.array(no); return np.array(hit) + no * lift
def calm(g, k):
    for _ in range(k): g[1:-1] = .5 * g[1:-1] + .25 * (g[:-2] + g[2:])
    return g
n, m = 36, 8
top = along([V(0, 1.205, -.632), V(.074, 1.206, -.600), V(.106, 1.198, -.530), V(.088, 1.156, -.450), V(.048, 1.096, -.398), V(.010, 1.046, -.368), V(0, 1.030, -.360)], n)
foot = along([V(0, 1.160, -.645), V(.082, 1.160, -.612), V(.116, 1.152, -.535), V(.110, 1.114, -.452), V(.072, 1.058, -.398), V(.028, 1.000, -.364), V(0, .972, -.350)], n)
P, F, U = [], [], []
for side in (1, -1):
    base = len(P); band = np.zeros((n + 1, m + 1, 3))
    for i, (e, f) in enumerate(zip(top, foot)):
        lies = smooth(i / n, .42, .66); f = lerp(on_robe(f, .004), f, .4 * (1 - lies))
        for j in range(2, m + 1):
            u = (j - 2) / (m - 2); q = lerp(e, f, u); band[i, j] = lerp(q + V(0, 0, .005 * math.sin(math.pi * u)), on_robe(q, .010 + (.004 if side > 0 else 0)), lies)
    band = calm(band, 4)
    for i in range(n + 1):
        away = band[i, 2] - band[i, 4]; away /= np.linalg.norm(away)
        for j in (0, 1): band[i, j] = band[i, 2] + away * (.012, .004)[j] + V(0, -.004, -.011) * (1, .8)[j]
        for j in range(m + 1):
            q = band[i, j]; q[0] = max(0, q[0]) if i < n else -.003; P.append((side * q[0], q[1], q[2])); U.append((j / m, i / n))
    for i in range(n):
        for j in range(m):
            f = (base + i * (m + 1) + j, base + i * (m + 1) + j + 1, base + (i + 1) * (m + 1) + j + 1, base + (i + 1) * (m + 1) + j); F.append(f if side > 0 else f[::-1])
add('collar', P, tris(F), U)

# ── Normals, and how much of the lamp above him each point sees ──
allp, allt, base = [], [], 0
for q in pieces.values(): allp.append(q['p']); allt.append(q['t'] + base); base += len(q['p'])
# His head, his hat and his hands cast their shadow too
bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=12); s = bpy.context.object.data; sv = np.array([v.co[:] for v in s.vertices]); sf = tris([tuple(f.vertices) for f in s.polygons])
for c, r in ((V(0, 1.28, -.50), V(.095, .13, .115)), (V(0, 1.45, -.51), V(.095, .16, .10)), (V(.345, .785, -.18), V(.05, .035, .08)), (V(-.345, .785, -.18), V(.05, .035, .08))):
    allp.append(sv * r + c); allt.append(sf + base); base += len(sv)
allp, allt = np.concatenate(allp), np.concatenate(allt)
scene = BVHTree.FromPolygons([Vector(v) for v in allp], [tuple(t) for t in allt])
rnd = random.Random(4)
LAMP, SKY = cone((0, 1, .10), .40, 26), cone((0, 0, 1), 1.35, 30)
t0 = time.time()
for name, q in pieces.items():
    if name in LIGHT and len(q['t']) > LIGHT[name] and not q['uv'].any(): q['p'], q['t'] = lighter(q['p'], q['t'], LIGHT[name] / len(q['t'])); q['uv'] = np.zeros((len(q['p']), 2))
    n = normals(q['p'], q['t'])
    # Every face looks outward, whichever way it was sewn
    if name in ('panel', 'under', 'collar') or name.startswith('tail'):
        turn = {'panel': V(0, .7, .7), 'under': V(0, 0, 1), 'collar': None}.get(name, V(0, 0, 1))
        score = (n @ turn).sum() if turn is not None else (n * (q['p'] - V(0, 1.05, -.53))).sum()
        if score < 0: q['t'] = q['t'][:, ::-1]; n = -n
    # On what closes around a limb, outward is away from the middle of that limb
    if name in ('boots', 'bracers', 'trousers', 'inner'):
        way = np.concatenate([n[h] * (q['p'][h] - q['p'][h].mean(0)) * ([1, 1, 1] if name in ('boots', 'inner') else [1, 0, 1]) for h in (q['p'][:, 0] < 0, q['p'][:, 0] >= 0)])
        if way.sum() < 0: q['t'] = q['t'][:, ::-1]; n = -n; print(name, 'turned')
    q['n'] = n; lit, ao = [], []
    for a, b in zip(q['p'], n):
        o = Vector(a) + Vector(b) * .006
        lit.append(sum(1 for d in LAMP if not scene.ray_cast(o, d, 2.)[0]) / len(LAMP))
        ao.append(sum(1 for d in SKY if d.dot(Vector(b)) > .02 and not scene.ray_cast(o, d, .5)[0]) / max(1, sum(1 for d in SKY if d.dot(Vector(b)) > .02)))
    q['l'] = np.stack([lit, ao], 1)
    print(name, len(q['p']), 'points', np.round(q['p'].min(0), 2), np.round(q['p'].max(0), 2), 'lit', round(float(np.mean(lit)), 2))
print('light', round(time.time() - t0), 's')
np.savez_compressed(OUT + '/tunic.npz', **{f'{k}_{a}': v for k, q in pieces.items() for a, v in q.items()}, wrist=WRIST, shoulder=SHOULDER)

# A look at it
for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
for name, q in pieces.items():
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in bl(q['p'])], [], [tuple(map(int, t)) for t in q['t']]); me.update()
    for f in me.polygons: f.use_smooth = True
    sc.collection.objects.link(bpy.data.objects.new(name, me))
sc.render.engine = 'BLENDER_WORKBENCH'; sc.display.shading.light = 'STUDIO'; sc.display.shading.color_type = 'RANDOM'; sc.display.shading.show_cavity = True
sc.render.resolution_x, sc.render.resolution_y = 620, 760
cam = bpy.data.cameras.new('c'); cam.lens = 85; co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co
for k, (at, to) in enumerate((((0, .35, 5.2), (0, .66, -.3)), ((2.6, 1.5, 3.4), (0, .66, -.3)))):
    co.location = bl(V(*at)); co.rotation_euler = (Vector(bl(V(*to))) - co.location).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = f'{OUT}/tunic-{k}.png'; bpy.ops.render.render(write_still=True)
