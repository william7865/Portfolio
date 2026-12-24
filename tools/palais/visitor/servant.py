"""
The old servant who waits on his knees at the foot of the stairs, seen from behind and from far away: a round
back, a bowed head under a hat, a right arm that lets the light through, a wide robe that trails.

    ../emperor/bl.sh ../visitor/servant.py [see]     (writes $PALAIS_WORK/visitor/out/servant.npz, servant-*.png)

Metres; x to his left, y up, z where he looks, the ground under him at the origin.
"""
import bpy, math, os, sys, time
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'emperor'))
from drape import *

OUT = os.path.join(os.environ['PALAIS_WORK'], 'visitor', 'out')
for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
made = {}
def add(name, p, t, uv=None): made[name] = dict(p=np.asarray(p, float), t=np.asarray(t, int), uv=np.zeros((len(p), 4)) if uv is None else np.asarray(uv, float))

def the_servant():
    t0 = time.time(); room = Space(V(-.52, -.02, -.62), [66, 62, 72], .016); bone, ball, gx, gy, gz = room.bone, room.ball, room.x, room.y, room.z; HEART = V(0, .5, 0)
    # ── How he kneels: heavy, his weight on his heels, his right shoulder lower ──
    KNEE, FOOT, HIP = V(.16, .07, .34), V(.10, .07, -.10), V(.09, .30, -.06); NECK, HEAD = V(.014, .925, .045), V(.018, 1.038, .080)
    SHOULDER, ELBOW, HAND = {1: V(.185, .815, .02), -1: V(-.180, .795, .02)}, {1: V(.240, .555, .04), -1: V(-.272, .535, .02)}, V(.05, .44, .26)
    trunk = lambda k: blend(.06, ball((0, .30, -.05), (.165 + k, .13, .15 + k)), ball((.026, .50, -.045), (.100 + k, .17, .100 + k)), ball((.012, .70, -.030), (.136 + k, .16, .108 + k)), bone(SHOULDER[-1] * [.86, 1, 1], SHOULDER[1] * [.86, 1, 1], .055 + k, .055 + k, 1), bone(V(.004, .81, -.015), NECK, .068 + k, .046 + k * .5, 1))
    arms = lambda k, wide: [b for s in (1, -1) for b in (bone(SHOULDER[s], ELBOW[s], .038 + k + (s > 0) * (k + .004), .030 + k + (s > 0) * (k * 1.8 + .005), 1), bone(ELBOW[s], HAND * [s, 1, 1], .034 + k * 1.2 + wide * .3, .034 + k + wide, 1))]
    legs = [bone(HIP, KNEE, .078, .066), bone(KNEE, FOOT, .062, .050)]
    body = room.shape('body', blend(.03, trunk(0), *arms(0, 0), *legs), heart=HEART); solid(body, 3., .006)
    me = bpy.data.meshes.new('ground'); me.from_pydata([(-2, -2, 0), (2, -2, 0), (2, 2, 0), (-2, 2, 0)], [], [(0, 1, 2, 3)]); me.update(); ground = bpy.data.objects.new('ground', me); sc.collection.objects.link(ground); solid(ground, 6., .008)

    # ── His robe: from a waist he still has to a wide foot, and further behind him ──
    turned = np.arctan2(gx, -gz); BELT = .47
    rows = [(.60, .150, .120, 0, -.03), (.50, .190, .140, 0, -.025), (.42, .222, .182, 0, 0), (.30, .272, .278, 0, .035), (.18, .325, .355, .008, .025), (.08, .372, .425, .012, -.005), (.0, .395, .470, .015, -.035)]
    h, a, b, x, z = (np.array(c) for c in zip(*sorted(rows))); A, D = np.interp(gy, h, a), np.interp(gy, h, b)
    skirt = np.maximum((np.sqrt(((gx - np.interp(gy, h, x)) / A) ** 2 + ((gz - np.interp(gy, h, z)) / D) ** 2) - 1) * np.minimum(A, D), gy - h[-1]) + .013 * np.sin(turned * 11 + .9) * smooth(-gy, -.40, -.05)
    robe = room.shape('robe', blend(.035, trunk(.020), *arms(.010, .036), skirt), heart=HEART, keep=lambda c: c[1] > .018 and not (c[1] > NECK[1] - .035 and math.hypot(c[0] - NECK[0], c[2] - NECK[2]) < .070))
    top = edge(robe, lambda q: q[1] > .7)
    for v in robe.data.vertices:
        q = site(np.array(v.co[:])[None])[0]; d = abs(q[1] - BELT)
        if d < .05 and math.hypot(q[0], q[2]) < .24: k = 1 - .035 * float(1 - smooth(d, 0, .05)); v.co = Vector(bl(q * [k, 1, k]))
    cut = site(np.array([v.co[:] for v in robe.data.vertices]))
    cloth(robe, lambda q: 1. if tuple(np.round(q, 5)) in top or abs(q[1] - BELT) < .010 and math.hypot(q[0], q[2]) < .24 else .35 * float(smooth(q[1], .74, .82)), .035, 60, mass=.5, bend=2.6)
    lies = played([robe], 60)['robe']; f = faces_of(robe); lies = relax(lies, f, 2); lies[:, 1] = np.maximum(lies[:, 1], .002)
    # Its foot spreads as wide as in the film
    h, wide = np.array([(0, .375), (.05, .378), (.10, .370), (.15, .335), (.20, .303), (.25, .277), (.30, .255), (.36, .228), (.42, 0)]).T
    for s in (1, -1): out = s * (lies[:, 0] - NECK[0]); now = np.array([out[np.abs(lies[:, 1] - y) < .02].max() for y in h]); lies[:, 0] += np.where(out > 0, s * out * (np.interp(lies[:, 1], h, np.where(wide > 0, wide / now, 1)) - 1), 0)
    add('gown', lies, tris(f), np.stack([np.arctan2(cut[:, 0], -cut[:, 2]) * .3, cut[:, 1], np.abs(cut[:, 0]), cut[:, 1]], 1)); on = BVHTree.FromPolygons([Vector(v) for v in lies], [tuple(t) for t in tris(f)])
    def outside(d, y): o = V(0, y, -.02); q = on.ray_cast(Vector(o + d * .6), Vector(-d), .6); return .6 - q[3] if q[0] else .15

    # ── A belt of silk, thick at the back ──
    N, prof = 40, [(-.022, -.004), (-.018, .006), (0, .008), (.018, .006), (.022, -.004)]; R = np.array([np.median([outside(V(math.sin(a), 0, -math.cos(a)), BELT + y) for y in (-.012, 0, .012)]) for a in (i / N * 2 * math.pi for i in range(N))]); R = np.minimum(R, np.median(R) * 1.25)
    for _ in range(3): R = (np.roll(R, 1) + 2 * R + np.roll(R, -1)) / 4
    add('belt', [V(math.sin(a) * (R[i] + l), BELT + y, -math.cos(a) * (R[i] + l) - .02) for y, l in prof for i, a in enumerate(i / N * 2 * math.pi for i in range(N))], tris([(j * N + i, j * N + (i + 1) % N, (j + 1) * N + (i + 1) % N, (j + 1) * N + i) for j in range(len(prof) - 1) for i in range(N)]))

    # ── His head, bowed; the hat stands higher behind than in front ──
    small = Space(V(-.12, .84, -.08), [40, 40, 46], .0065); bow = math.radians(10); up, fro = V(0, math.cos(bow), math.sin(bow)), V(0, -math.sin(bow), math.cos(bow)); left = V(1, 0, 0)
    skin = small.shape('head', blend(.02, small.ball(HEAD, (.078, .100, .090)), small.bone(NECK + V(0, -.03, -.01), HEAD + V(0, -.02, -.02), .055, .053, 1), *[small.ball(HEAD + V(s * .080, -.012, .004), (.010, .028, .017)) for s in (1, -1)]), heart=HEAD); f = faces_of(skin); add('skin', relax(site(np.array([v.co[:] for v in skin.data.vertices])), f, 1), tris(f))
    N, P = 16, []
    for y, r, back in ((-.012, .0890, 0), (.030, .0920, 0), (.066, .0915, .10), (.098, .0870, .85), (.106, .0600, 1)):
        for i in range(N): a = i / N * 2 * math.pi; c = -math.cos(a); rise = back * .058 * float(smooth(-c, -.2, .75)); P.append(HEAD + left * math.sin(a) * r + fro * (c * r * 1.08 - .006 - .014 * back) + up * (y - .022 * back * float(smooth(c, -.1, .9)) + rise))
    P.append(np.mean(P[-N:], 0) + up * .004); add('hat', P, tris([(j * N + i, j * N + (i + 1) % N, (j + 1) * N + (i + 1) % N, (j + 1) * N + i) for j in range(4) for i in range(N)] + [(4 * N + i, 4 * N + (i + 1) % N, 5 * N) for i in range(N)]))

    np.savez_compressed(OUT + '/servant.npz', **{f'{k}_{a}': v for k, g in made.items() for a, v in g.items()}, neck=NECK, head=HEAD); print({k: (len(g['p']), len(g['t'])) for k, g in made.items()}, round(time.time() - t0), 's')


# ── Seen from the film at 31 s, in black, then from around ──
SHADES = dict(gown=(.22, .27, .40), hat=(.06, .06, .08), belt=(.6, .57, .62), skin=(.72, .52, .42))
def see():
    for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
    S = np.load(OUT + '/servant.npz')
    for k in SHADES:
        p, t = S[k + '_p'], S[k + '_t']; me = bpy.data.meshes.new(k); me.from_pydata([tuple(v) for v in bl(p)], [], [tuple(map(int, f)) for f in t]); me.update(); me.polygons.foreach_set('use_smooth', [True] * len(t)); o = bpy.data.objects.new(k, me); sc.collection.objects.link(o); o.color = (*SHADES[k], 1)
    sc.render.engine = 'BLENDER_WORKBENCH'; sh = sc.display.shading; sc.render.image_settings.file_format = 'PNG'; sc.view_settings.view_transform = 'Standard'; sh.background_type = 'VIEWPORT'
    cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co; cam.sensor_fit = 'VERTICAL'
    def shot(name, at, to, wide, w, h): c = Vector(bl(to)); co.location = bl(at); co.rotation_euler = (c - co.location).to_track_quat('-Z', 'Y').to_euler(); cam.angle = math.radians(wide); sc.render.resolution_x, sc.render.resolution_y = w, h; sc.render.filepath = f'{OUT}/servant-{name}.png'; bpy.ops.render.render(write_still=True)
    sh.light = 'FLAT'; sh.color_type = 'SINGLE'; sh.single_color = (0, 0, 0); sh.background_color = (1, 1, 1); shot('film', V(-.3, 1.6, -16.), V(0, .65, 0), 4.6, 600, 600)
    sh.light = 'STUDIO'; sh.color_type = 'OBJECT'; sh.show_cavity = True; sh.show_shadows = True; sh.background_color = (.35, .38, .45)
    for i, a in enumerate((0, 35, 90, 180)): a = math.radians(a); shot(str(i), V(-math.sin(a) * 4.5, 1.35, -math.cos(a) * 4.5), V(0, .62, 0), 19, 620, 620)

if 'see' not in sys.argv: the_servant()
see()
