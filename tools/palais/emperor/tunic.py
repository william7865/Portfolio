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
# Between his knees nothing would hold the panel: the coat bunched under it does
bunch = shape('bunch', blend(.05, legs, np.maximum(np.maximum(np.abs(gx - .015) - .36, np.abs(gy - .60) - .118 + .25 * (gx * gx - .05) * -1.2), np.maximum(gz - .035, -.60 - gz)))); solid(bunch, 6.)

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
trousers = shape('trousers', blend(.05, bone(HIP, KNEE, .116, .100), bone(KNEE, lerp(KNEE, ANKLE, .62), .096, .080), bone(lerp(KNEE, ANKLE, .62), ANKLE, .080, .05)), keep=lambda c: c[1] > .235)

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
    d = v * (LAP + FALLS); x = .015 + (u - .5) * .70
    bend = np.clip((d - LAP + .05) / .10, 0, 1) * math.pi / 2
    return V(x, .795 - max(0, d - LAP), -.335 + min(d, LAP) + .004 * math.sin(u * 40))
panel = sheet('panel', 60, 68, panel_at)
cloth(panel, lambda q: 1. if q[2] < -.328 else 0., .03, 60, mass=.45, bend=2.5)

t0 = time.time()
last = played((tunic, trousers, panel), 60)
print('cloth', round(time.time() - t0), 's', {k: (np.round(v.min(0), 2), np.round(v.max(0), 2)) for k, v in last.items()})

pieces = {}
LIGHT = {'robe': 8000, 'trousers': 2600, 'boots': 1500, 'panel': 5200, 'inner': 500, 'tailr': 1200, 'taill': 1000, 'bracers': 1600}
def add(name, p, t, uv=None): pieces[name] = dict(p=np.asarray(p, float), t=np.asarray(t, int), uv=np.zeros((len(p), 2)) if uv is None else np.asarray(uv, float))
ft = faces_of(tunic); p = relax(last['tunic'], ft, 2); add('robe', p, tris(ft))
ft = faces_of(trousers); add('trousers', relax(last['trousers'], ft, 2), tris(ft))
ft = faces_of(panel); pp = relax(last['panel'], ft, 1); nu = 61
add('panel', pp, tris(ft), [[i / 60, j / 68] for j in range(69) for i in range(61)])

# A second panel, longer, shows below the first: it goes on where that one ends
rows = pp.reshape(69, 61, 3); a0, b0 = rows[-14], rows[-1]
down = (b0 - a0); down[:, 1] = np.minimum(down[:, 1], -.05); down[:, 0] *= .4; down[:, 2] *= .5; down /= np.linalg.norm(down, axis=1, keepdims=True)
under = []
for j in range(13):
    t = j / 12; row = lerp(a0, b0, np.clip(t * 1.6, 0, 1)) + down * (.105 * max(0, t - .625) / .375) + V(0, 0, -.014)
    row[:, 0] *= 1.02; row[:, 2] += .008 * np.sin(np.linspace(0, 26, 61)) * t; row[:, 1] -= .012 * np.sin(np.linspace(0, 3.1, 61)) * (t > .63); under.append(row)
add('under', np.array(under).reshape(-1, 3), tris([(j * 61 + i, j * 61 + i + 1, (j + 1) * 61 + i + 1, (j + 1) * 61 + i) for j in range(12) for i in range(60)]), [[i / 60, j / 12] for j in range(13) for i in range(61)])

# The tails of his coat fall on either side of his knees, in long pleats, the one on his right down to the ground
def tail(side, wide, long):
    N, M = 44, 34; P = []
    for j in range(M + 1):
        t = j / M
        for i in range(N + 1):
            s = i / N; ph = s * math.pi * 2 * 3.6
            depth = .006 + .040 * smooth(t, .05, .8)
            x = .40 + .05 * smooth(t, 0, .3) + wide * s * (.35 + .65 * smooth(t, 0, .7)) + depth * math.sin(ph) * .5
            z = -.16 - .30 * s + depth * math.cos(ph) * 1.4 + .05 * t
            y = .70 - .02 * s - long * t * (1 - .10 * s) - .05 * (1 - smooth(t, 0, .25)) * s
            P.append((side * x, y, z))
    F = [(j * (N + 1) + i, j * (N + 1) + i + 1, (j + 1) * (N + 1) + i + 1, (j + 1) * (N + 1) + i) for j in range(M) for i in range(N)]
    return np.array(P), F
for k, (side, wide, long) in enumerate(((-1, .15, .60), (1, .07, .50))):
    P, F = tail(side, wide, long); add('tail' + 'rl'[k], P, tris(F), [[i / 44, j / 34] for j in range(35) for i in range(45)])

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
        t = j / 22; r = lerp(.058, .046, t) + .006 * (j in (1, 2, 20, 21)) + .0035 * (j % 4 == 0)
        for i in range(29):
            th = i / 28 * 2 * math.pi; q = lerp(a, w, t) + (u1 * math.cos(th) + u2 * math.sin(th)) * r; P.append((side * q[0], q[1], q[2])); U.append((i / 28, t))
    for j in range(22):
        for i in range(28):
            f = (base + j * 29 + i, base + j * 29 + i + 1, base + (j + 1) * 29 + i + 1, base + (j + 1) * 29 + i); F.append(f if side > 0 else f[::-1])
add('bracers', P, tris(F), U)

# What one sees in the opening of the collar
ins = shape('inner', inside - .006, keep=lambda c: c[1] > .93 and abs(c[0]) < .13 and c[1] < 1.19); fi = faces_of(ins); add('inner', site(np.array([v.co[:] for v in ins.data.vertices])), tris(fi))

# ── The collar: two bands that cross, laid on the tunic ──
rob = pieces['robe']
tree = BVHTree.FromPolygons([Vector(v) for v in rob['p']], [tuple(t) for t in rob['t']])
P, F, U = [], [], []
for side in (1, -1):
    way = [V(0, 1.165, -.605), V(.052, 1.163, -.592), V(.083, 1.155, -.535), V(.080, 1.140, -.475), V(.055, 1.095, -.42), V(.020, 1.045, -.385), V(-.022, .995, -.36), V(-.05, .955, -.35)]
    n = 40; pts = []
    for i in range(n + 1):
        t = i / n * (len(way) - 1); k = min(int(t), len(way) - 2); t -= k
        p0, p1, p2, p3 = way[max(0, k - 1)], way[k], way[k + 1], way[min(len(way) - 1, k + 2)]
        pts.append(.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3) * V(side, 1, 1))
    base = len(P)
    for i, q in enumerate(pts):
        d = pts[min(n, i + 1)] - pts[max(0, i - 1)]; d /= np.linalg.norm(d)
        out = q - V(0, q[1] - .02, -.52); out[1] = .25 * np.linalg.norm(out); out /= np.linalg.norm(out)
        across = np.cross(d, out) * side; across /= np.linalg.norm(across)
        for j in range(7):
            v = j / 6; r = q + across * (-.002 - .036 * v)
            hit, no, _, dist = tree.find_nearest(Vector(r))
            lift = .010 + .004 * math.sin(v * math.pi) + (.004 if side < 0 else 0)
            r2 = np.array(hit) + out * lift if dist < .05 and v > .3 else r + out * .006
            P.append(tuple(lerp(r, r2, smooth(v, .1, .5)))); U.append((v, i / n))
    for i in range(n):
        for j in range(6):
            f = (base + i * 7 + j, base + i * 7 + j + 1, base + (i + 1) * 7 + j + 1, base + (i + 1) * 7 + j); F.append(f)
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
