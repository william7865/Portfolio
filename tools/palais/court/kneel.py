"""
One of the court, forehead to the ground, as he is seen from behind in the great hall: a round back,
a belt with plaques of silver, wide sleeves, the soles of his boots upright. He never moves: the
cloth is simulated once, and his likeness is kept fine for those close by, light for the others.

    ./bl.sh kneel.py public/palais/kneel.bin        (and a picture of it, $PALAIS_WORK/body/out/kneel-*.png)

Metres; x to the side, y up, z where he bows to, the middle of him at the origin.
"""
import bpy, bmesh, json, math, os, struct, sys, time
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'emperor'))
from drape import *

DEST = os.path.abspath(sys.argv[sys.argv.index('--') + 1])
OUT = os.path.join(os.environ['PALAIS_WORK'], 'body', 'out')
for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
room = Space(V(-.72, -.03, -.72), [104, 62, 116], .014)
bone, ball, shape, ax, gx, gy, gz = room.bone, room.ball, room.shape, room.ax, room.x, room.y, room.z
HEART = np.array([0, .25, 0])

# ── Where his body is ──
KNEE, FOOT, TOE = V(.17, .075, .04), V(.115, .10, -.42), V(.115, .03, -.47)
HIP, CHEST, NECK, HEAD = V(.09, .47, -.16), V(0, .46, .16), V(0, .34, .40), V(0, .13, .52)
SHOULDER, ELBOW, HAND = V(.19, .37, .33), V(.40, .16, .22), V(.36, .035, .46)
back = blend(.08, bone(HIP, V(.05, .50, 0), .155, .15), bone(V(0, .52, -.02), CHEST, .165, .17), bone(CHEST, NECK, .165, .09), ball(HEAD, (.09, .10, .11)))
legs = blend(.05, bone(HIP, KNEE, .115, .075), bone(KNEE, FOOT, .072, .05))
arms = blend(.05, bone(V(.08, .40, .32), SHOULDER, .09, .085), bone(SHOULDER, ELBOW, .07, .055), bone(ELBOW, HAND, .05, .035))
body = shape('body', blend(.04, back, legs, arms), heart=HEART); solid(body)
ground = sheet('ground', 2, 2, lambda u, v: V(4 * u - 2, 0, 2 - 4 * v)); solid(ground, 6.)

# ── His robe: close over the back, wide over the legs, sleeves that reach the ground ──
over = blend(.07, bone(HIP, V(.05, .52, 0), .178, .172), bone(V(0, .54, -.02), CHEST, .188, .190), bone(CHEST, NECK, .185, .12))
skirt = blend(.06, bone(V(.14, .38, -.13), V(.235, .05, -.12), .16, .17), bone(V(.12, .36, -.12), V(.13, .14, -.34), .16, .115))
sleeve = blend(.05, bone(V(.10, .42, .30), SHOULDER, .12, .13), bone(SHOULDER, ELBOW, .125, .13), bone(ELBOW, V(.47, .03, .10), .12, .10), bone(ELBOW, HAND, .11, .075))
robe = shape('robe', blend(.05, over, skirt, sleeve), heart=HEART, keep=lambda c: c[1] > .022 and not (c[2] < -.40 and c[1] < .15))
BELT = V(0, .52, -.035); LEAN = V(0, .10, 1.); LEAN /= np.linalg.norm(LEAN)
def held(q):
    d = abs((q - BELT).dot(LEAN))
    if q[1] > .30 and d < .02: return 1.
    return .8 * smooth(q[1], .60, .68) if q[2] > 0 else 0.
# The belt is drawn tight before the cloth falls
for v in robe.data.vertices:
    q = site(np.array(v.co[:])[None])[0]; d = abs((q - BELT).dot(LEAN))
    if q[1] > .27: c = V(0, .42, q[2]); q = c + (q - c) * (1 - .075 * float(1 - smooth(d, .0, .075)) * float(smooth(q[1], .27, .40))); v.co = Vector(bl(q))
cloth(robe, held, .13, 50, mass=.4, bend=1.2)
t0 = time.time(); last = played((robe,), 50); print('cloth', round(time.time() - t0), 's')
faces = faces_of(robe); rp = relax(last['robe'], faces, 2); rp[:, 1] = np.maximum(rp[:, 1], .004)

pieces = {'robe': (rp, tris(faces))}
def take(name, o): pieces[name] = (site(np.array([v.co[:] for v in o.data.vertices])), tris(faces_of(o)))
# Boots with their toes to the ground: from behind one sees their soles, thick and pale-edged
boots = blend(.03, bone(V(.12, .085, -.30), FOOT + V(0, .03, 0), .062, .058), bone(FOOT + V(0, .05, -.01), TOE + V(0, .0, .02), .056, .046))
take('boots', shape('boots', np.maximum(boots, -gy + .004), heart=HEART))
P, F = [], []
for side in (-1, 1):
    base = len(P); N = 28; outline = []
    for i in range(N):
        a = i / N * 2 * math.pi; w = .055 * (1 + .10 * math.sin(a)); outline.append((side * .115 + w * np.sign(math.cos(a)) * abs(math.cos(a)) ** .6, .135 + .132 * np.sign(math.sin(a)) * abs(math.sin(a)) ** .75))
    for k, (dz, s) in enumerate(((0, 1.), (.012, 1.04), (.034, 1.04), (.040, .98))):
        for x, y in outline: P.append((side * .115 + (x - side * .115) * s, .135 + (y - .135) * s, -.482 - .10 * (y - .0) * -.45 - .04 + dz - .02))
    for k in range(3):
        for i in range(N): F.append((base + k * N + i, base + k * N + (i + 1) % N, base + (k + 1) * N + (i + 1) % N, base + (k + 1) * N + i))
    F.append(tuple(base + i for i in range(N))[::-1]); F.append(tuple(base + 3 * N + i for i in range(N)))
pieces['soles'] = (np.array(P), tris(F))
# The belt lies on the robe; its plaques on the belt
tree = BVHTree.FromPolygons([Vector(v) for v in rp], [tuple(t) for t in pieces['robe'][1]])
side_v, up_v = V(1, 0, 0), np.cross(LEAN, V(1, 0, 0)); up_v = up_v if up_v[1] > 0 else -up_v
def ring(a, lift, along):
    d = side_v * math.sin(a) + up_v * math.cos(a); o = V(0, .40, -.035) + LEAN * along
    hit = tree.ray_cast(Vector(o + d * .6), Vector(-d), .6)[0]
    return (np.array(hit) if hit else o + d * .2) + d * lift
P, F = [], []; N = 60; A = np.linspace(-1.9, 1.9, N + 1); prof = [(-.024, .001), (-.022, .009), (.022, .009), (.024, .001)]
R = np.array([[ring(a, l, z) for z, l in prof] for a in A]); 
for _ in range(3): R[1:-1] = (R[:-2] + 2 * R[1:-1] + R[2:]) / 4
P = R.reshape(-1, 3); F = [(i * 4 + j, i * 4 + j + 1, (i + 1) * 4 + j + 1, (i + 1) * 4 + j) for i in range(N) for j in range(3)]
pieces['belt'] = (P, tris(F))
P, F = [], []
for i, a in enumerate(np.linspace(-1.35, 1.35, 9)):
    k = (a + 1.9) / 3.8 * N; i0 = int(k); c = lerp(R[i0], R[i0 + 1], k - i0); m = (c[1] + c[2]) / 2; u = R[i0 + 1][1] - R[i0][1]; u /= np.linalg.norm(u); w = c[2] - c[1]; w /= np.linalg.norm(w); n = np.cross(w, u); n = n if n.dot(m - V(0, .4, -.035)) > 0 else -n
    b = len(P); big = .034 if i == 4 else .021
    for l, s in ((.0, 1.), (.007, .92), (.009, .7)):
        for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1)): P.append(m + u * x * big * s + w * y * .019 * s + n * (l + .001))
    for l in range(2):
        for j in range(4): F.append((b + l * 4 + j, b + l * 4 + (j + 1) % 4, b + (l + 1) * 4 + (j + 1) % 4, b + (l + 1) * 4 + j))
    F.append((b + 8, b + 9, b + 10, b + 11))
pieces['plaques'] = (np.array(P), tris(F))
take('skin', shape('skin', blend(.03, ball(HEAD, (.085, .095, .105)), bone(HAND, HAND + V(-.02, -.01, .10), .034, .022)), heart=np.array(HEAD)))

# ── One mesh, fine or light; what each point is made of, and how open it is to the sky ──
KIND = {'robe': 0, 'boots': 1, 'soles': 2, 'belt': 1, 'plaques': 3, 'skin': 4}
SKY = cone((0, 1, 0), 1.45, 40)
head, blobs, at = {}, [], 0
def put(name, a, kind):
    global at
    a = np.asarray(a).ravel(); b = a.astype({'i2': '<i2', 'u2': '<u2', 'i1': 'i1', 'u1': 'u1'}[kind]).tobytes(); b += b'\0' * (-len(b) % 4)
    head[name] = [kind, at, int(a.size)]; blobs.append(b); at += len(b)
UNIT = 1 / 16000; show = {}
for lod, wanted in (('fine', 9000), ('light', 1500)):
    total = sum(len(t) for _, t in pieces.values()); P, N, K, T, base = [], [], [], [], 0
    for name, (p, t) in pieces.items():
        r = {'fine': {'robe': 7000, 'boots': 700, 'skin': 500}, 'light': {'robe': 1150, 'boots': 90, 'soles': 60, 'belt': 80, 'plaques': 54, 'skin': 60}}[lod].get(name, len(t)) / len(t)
        if r < 1: p, t = lighter(p, t, r)
        n = normals(p, t); out = p - np.array([0, .20 if name in ('robe', 'belt', 'plaques') else p[:, 1].mean(), 0]) * [1, 1, 1]
        if name == 'soles': out = p - np.where(p[:, :1] > 0, 1, -1) * V(.115, 0, 0) - V(0, .135, p[:, 2].mean())
        if name == 'boots': out = p - np.where(p[:, :1] > 0, 1, -1) * V(.115, 0, 0) - V(0, .06, -.38)
        if (n * out).sum() < 0: t = t[:, ::-1]; n = -n
        P.append(p); N.append(n); K += [KIND[name]] * len(p); T.append(t + base); base += len(p)
    P, N, T = np.concatenate(P), np.concatenate(N), np.concatenate(T)
    scene = BVHTree.FromPolygons([Vector(v) for v in P] + [Vector((-3, 0, -3)), Vector((3, 0, -3)), Vector((3, 0, 3)), Vector((-3, 0, 3))], [tuple(map(int, t)) for t in T] + [(base, base + 1, base + 2), (base, base + 2, base + 3)])
    ao = [sum(1 for d in SKY if not scene.ray_cast(Vector(p) + Vector(n) * .008, d, 1.)[0]) / len(SKY) for p, n in zip(P, N)]
    put(lod + '_p', np.round(P / UNIT), 'i2'); put(lod + '_n', np.round(np.clip(N, -1, 1) * 127), 'i1'); put(lod + '_k', K, 'u1'); put(lod + '_a', np.round(np.array(ao) * 255), 'u1'); put(lod + '_i', T, 'u2')
    show[lod] = (P, T); print(lod, len(P), 'points', len(T), 'triangles', np.round(P.min(0), 2), np.round(P.max(0), 2))
h = json.dumps({'meta': {'unit': UNIT}, 'arrays': head}, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4)
open(DEST, 'wb').write(struct.pack('<I', len(h)) + h + b''.join(blobs)); print(DEST, 4 + len(h) + at, 'bytes')

for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
for x, (P, T) in zip((-.62, .62), show.values()):
    me = bpy.data.meshes.new('k'); me.from_pydata([tuple(v) for v in bl(P + V(x, 0, 0))], [], [tuple(map(int, t)) for t in T]); me.update()
    for f in me.polygons: f.use_smooth = True
    sc.collection.objects.link(bpy.data.objects.new('k', me))
sc.render.engine = 'BLENDER_WORKBENCH'; sc.display.shading.light = 'STUDIO'; sc.display.shading.show_cavity = True
sc.render.resolution_x, sc.render.resolution_y = 900, 420
cam = bpy.data.cameras.new('c'); cam.lens = 60; co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co
for k, at_ in enumerate(((0, .9, -3.8), (-3.2, 1.3, -1.8))):
    co.location = bl(V(*at_)); co.rotation_euler = (Vector(bl(V(0, .3, 0))) - co.location).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = f'{OUT}/kneel-{k}.png'; bpy.ops.render.render(write_still=True)
