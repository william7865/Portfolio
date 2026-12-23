"""
The visitor's clothes, simulated on the body made by body.py: a long coat and its fitted right sleeve,
cut in one piece for each pose of that arm, and a heavy cloak gathered at the neck, its right side drawn
back over the hip. What he wears on top of them is in gear.py.

    ../emperor/bl.sh ../visitor/clothes.py coat|skirt|sleeves|cloak [fine 0..1]

Each writes its own file in $PALAIS_WORK/visitor/out; the sleeves are sewn to the coat, and need it first.
"""
import bpy, bmesh, math, os, sys, time
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from wearer import *

PART, FINE, *_ = *sys.argv[sys.argv.index('--') + 1:], 1; FINE = float(FINE)
for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
STEP = .0125 if PART == 'cloak' else .0115 / FINE ** .5
room = Space(V(-.66, -.03, -.50), [round(k / STEP) for k in (1.35, 1.78, 1.05)], STEP)
him = Shapes(room); bone, ball, shape, gx, gy, gz = room.bone, room.ball, room.shape, room.x, room.y, room.z

pieces = {}
def add(name, p, t, uv=None):
    """`uv`: measures along the cloth, in metres: across, down, to its nearest side, to its hem."""
    u = np.zeros((len(p), 4))
    if uv is not None: uv = np.asarray(uv, float); u[:, :uv.shape[1]] = uv
    pieces[name] = dict(p=np.asarray(p, float), t=np.asarray(t, int), uv=u)
points = lambda o: site(np.array([v.co[:] for v in o.data.vertices]))
def hide(*os_):
    """What has fallen leaves the room, for the next ones."""
    for o in os_: bpy.data.objects.remove(o, do_unlink=True)

def the_coat():
    # Close at the chest, full above the belt; it stops under it, and at the armhole on the right
    end = waist[1] - .075
    for pose in POSES:
        t0 = time.time(); a, b, c = arm(pose); d = unit(b - a)
        skin = shape('skin', blend(.03, him.trunk(0), him.arm_l(0), him.legs, him.arm_r(pose)), heart=HEART); solid(skin)
        cloth_ = blend(.04, blend(.05, him.trunk(.016), him.across(waist + V(0, .105, 0), .176, .142, .10), him.arm_l(.010)), him.shoulder(pose))
        def kept(q): return not (q[1] < end or q[1] > L['neck_01'][1] - .055 and math.hypot(q[0] - L['neck_01'][0], q[2] - L['neck_01'][2]) < .075 or (q - a).dot(d) > .045 and far_from(q, a, b)[0] < .078)
        coat = shape('coat', cloth_, heart=HEART, keep=kept); belted = lambda q, h=.09: abs(q[1] - waist[1]) < h
        for v in coat.data.vertices:
            q = site(np.array(v.co[:])[None])[0]
            if belted(q): m = V(waist[0], q[1], waist[2]); v.co = Vector(bl(m + (q - m) * (1 - .13 * float(1 - smooth(abs(q[1] - waist[1]), .02, .09)))))
        rim = edge(coat, lambda q: True)
        cloth(coat, lambda q: 1. if tuple(np.round(q, 5)) in rim or belted(q, .03) else .55 * float(smooth(q[1], 1.38, 1.44)), .03, 40, mass=.42, bend=2.)
        last = played([coat], 40)['coat']; f = faces_of(coat); q = relax(last, f, 3); n = normals(q, tris(f)); crest = lambda v: (.5 + .5 * np.sin(v)) ** 1.7
        # Above the belt it is gathered into it
        w = np.arctan2(q[:, 0] - waist[0], waist[2] - q[:, 2]); q = q + n * (.0036 * (crest(17 * w + 2.2 * np.sin(4 * w)) - .4) * smooth(-q[:, 1], -waist[1] - .125, -waist[1] - .045))[:, None]
        add('coat_' + pose, relax(q, f, 1), tris(f)); hide(skin, coat); print(pose, len(q), 'points', round(time.time() - t0), 's')
    # Boots
    boots = blend(.03, *[b for s in 'lr' for b in (bone(lerp(L['calf_' + s], L['foot_' + s], .15), L['foot_' + s], .066, .052, 1), bone(L['foot_' + s] + V(0, -.04, -.03), L['foot_' + s] + V(-.012 if s == 'r' else .03, -.055, .15), .046, .036, 1))])
    b_ = shape('boots', np.maximum(boots, -gy + .004), heart=V(0, .2, 0)); fb = faces_of(b_); add('boots', relax(points(b_), fb, 2), tris(fb)); hide(b_)

def the_sleeves():
    """The right sleeve: a straight tube of cloth, longer than the arm it is pulled on. It has to fold."""
    CT = np.load(OUT + '/coat.npz')
    for pose in POSES:
        t0 = time.time(); a, b, c = arm(pose); d1, d2 = unit(b - a), unit(c - b); cuff = lerp(b, c, CUFF); inn = unit(side - d1 * (side @ d1)); bent = unit(unit(a - b) + unit(c - b))
        near = Space(np.minimum.reduce([a, b, c]) - .20, [round((k + .40) / .010) for k in np.ptp([a, b, c], axis=0)], .010); him_ = Shapes(near); skin = near.shape('skin', blend(.03, him_.trunk(0), him_.arm_r(pose)), heart=(a + b) / 2); solid(skin, 3., .004)
        tree = BVHTree.FromPolygons([Vector(v) for v in CT[f'coat_{pose}_p']], [tuple(map(int, t)) for t in CT[f'coat_{pose}_t']]); nu, nv = 60, round(64 * FINE ** .5); hole, hx, hy, hr = armhole(pose, tree, nu)
        # Its heart: from the armhole down the arm, round the elbow, to the bracer
        way = curve([hole, lerp(a, b, .22) + inn * .012, lerp(a, b, .52) + inn * .008, lerp(a, b, .80), b - bent * .010, cuff], 200); l = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(way, axis=0), axis=1))]); at = lambda s: np.array([np.interp(s, l, way[:, k]) for k in range(3)]); long = l[-1]
        P = np.empty((nv + 1, nu, 3)); size = []; w0 = np.cross(hx, hy); x = hx; th = np.arange(nu) / nu * 2 * math.pi
        for j in range(nv + 1):
            s = long * j / nv; q = at(s); t = unit(at(min(long, s + .012)) - at(max(0, s - .012))); t = unit(lerp(w0, t, float(smooth(s, 0, .07)))); x = unit(x - t * (x @ t)); y = np.cross(t, x); o = np.outer(np.cos(th), x) + np.outer(np.sin(th), y)
            r = np.interp(s / long, [.12, .35, .62, .84, .93, 1], [.080, .074, .067, .062, .054, .0455]); size.append(r); r = r + .022 * np.maximum(0, o @ inn) ** 2 * float(smooth(-s, -.7 * long, -.1 * long)) * float(smooth(s, .02, .06))
            # Folded, the inside of the elbow has no room
            r = r * (1 - .62 * float(smooth(-np.linalg.norm(q - b), -.075, -.02)) * np.maximum(0, o @ bent) * float(smooth(-(d1 @ d2), -.75, .2))); P[j] = q + o * lerp(hr + .0015, r, float(smooth(s, 0, .06)))[:, None]
        f = [(j * nu + i, j * nu + (i + 1) % nu, (j + 1) * nu + (i + 1) % nu, (j + 1) * nu + i) for j in range(nv) for i in range(nu)]; me = bpy.data.meshes.new('sleeve'); me.from_pydata([tuple(v) for v in bl(P.reshape(-1, 3))], [], f); me.update(); o_ = bpy.data.objects.new('sleeve', me); sc.collection.objects.link(o_)
        # As it was cut: straight, and longer
        LONG = 1.20 if pose == 'lowered' else 1.10; o_.shape_key_add(name='Basis'); cut = o_.shape_key_add(name='cut'); cut.value = 0; size[0] = size[1] = hr.mean()
        for j in range(nv + 1):
            for i in range(nu): cut.data[j * nu + i].co = (math.cos(th[i]) * size[j] * 1.02, math.sin(th[i]) * size[j] * 1.02, -long * LONG * j / nv)
        cloth(o_, lambda q: 0., .0, 60, mass=.34, bend=1.2); s = o_.modifiers['cloth'].settings; s.rest_shape_key = cut; s.quality = 12; o_.vertex_groups['pin'].add([*range(2 * nu), *range((nv - 1) * nu, (nv + 1) * nu)], 1., 'REPLACE'); o_.modifiers['cloth'].collision_settings.distance_min = .003
        q = played([o_], 60)['sleeve']; q = relax(q, f, 1); G = q.reshape(nv + 1, nu, 3); G = np.concatenate([G, G[:, :1]], 1)
        U = [(i / nu * 2 * math.pi * size[j], long * LONG * j / nv, .1, .1) for j in range(nv + 1) for i in range(nu + 1)]; quads = [(j * (nu + 1) + i, j * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i) for j in range(nv) for i in range(nu)]
        t = tris(quads); n = normals(G.reshape(-1, 3), t); mid = np.repeat(np.array([at(long * j / nv) for j in range(nv + 1)]), nu + 1, 0); t = t if ((G.reshape(-1, 3) - mid) * n).sum() > 0 else t[:, ::-1]
        add('sleeve_' + pose, G.reshape(-1, 3), t, U); hide(skin, o_); print('sleeve', pose, nu, nv, round(time.time() - t0), 's')

# The coat is open on his right side, the back over the front, with four pleats behind the opening
OPEN, PLEATS, FACE, UNDER = -100, 4, 14., 9.
def the_skirt():
    t0 = time.time(); body = shape('body', blend(.04, blend(.05, him.trunk(0), him.legs), ball(waist + V(0, -.04, 0), (.152, .10, .124))), heart=HEART); solid(body)
    # Columns of cloth: where each one is around him, in degrees from his back toward his left, and how far out
    cols = [(OPEN - 1.5, .006), (OPEN, .007)]
    for k in range(PLEATS):
        s = OPEN + 8 + k * FACE; cols += [(lerp(s, s + FACE, i / 7), lerp(-.005, .007, i / 7)) for i in range(8)] + [(lerp(s + FACE, s + FACE - UNDER, i / 5), lerp(.007, .001, i / 5)) for i in range(1, 6)] + [(lerp(s + FACE - UNDER, s + FACE, i / 5), lerp(.001, -.005, i / 5)) for i in range(1, 5)]
    s = OPEN + 8 + PLEATS * FACE; last = 360 + OPEN + 26; m = round((last - s) / 2.6); cols += [(lerp(s, last, i / m), lerp(-.005, 0, min(1, i / 5)) - .013 * float(smooth(i / m, .80, .93))) for i in range(m + 1)]
    cols = np.array(cols); nu, nv, top, low = len(cols) - 1, max(24, round(56 * FINE ** .5)), waist[1] + .02, .30
    def at(u, v):
        a, o = cols[round(u * nu)]; a = math.radians(a); y = lerp(top, low, v); t = lerp(0, 1, float(smooth(v, -.25, 1.05)))
        # As wide as his hips, then as his steps; the rest of him turns a little to his right
        c = lerp(waist * [1, 0, 1], V(hips[0] - .01, 0, hips[2] - .015), min(1, v * 2)); w, d = lerp(.151, .262, t), lerp(.127, .250, t); w = max(w, .186 * float(smooth(v, .02, .16)) if v < .4 else 0); d = max(d, .158 * float(smooth(v, .02, .16)) if v < .4 else 0)
        n = side * math.sin(a) * w - front * math.cos(a) * d; r = np.linalg.norm(n * [1, 0, 1]); n = n * [1, 0, 1] / r
        return c + n * (r + o * lerp(1, 1.7, v) + .012 * float(smooth(v, .1, .8)) * math.sin(a * 7 + 1) * (1 if s < math.degrees(a) else 0)) + V(0, y, 0)
    o = sheet('skirt', nu, nv, at); cloth(o, lambda q: 1. if q[1] > waist[1] - .012 else 0., .0, 50, mass=.4, bend=3.5); o.modifiers['cloth'].collision_settings.self_distance_min = .0025
    q = played([o], 50)['skirt']; f = faces_of(o); q = relax(q, f, 1); G = q.reshape(nv + 1, nu + 1, 3)
    row = np.concatenate([np.zeros((nv + 1, 1)), np.cumsum(np.linalg.norm(np.diff(G, axis=1), axis=2), 1)], 1); down = np.concatenate([np.zeros((1, nu + 1)), np.cumsum(np.linalg.norm(np.diff(G, axis=0), axis=2), 0)], 0)
    add('skirt', q, tris(f), np.stack([row, down, np.minimum(row, row[:, -1:] - row), down[-1:] - down], -1).reshape(-1, 4)); hide(body, o); print('skirt', nu, nv, round(time.time() - t0), 's')

# Where the round dragon is sewn, between his shoulder blades, and how wide it is
DISC, WIDE = V(.045, 1.25, -.18), .34
def the_cloak():
    # It starts as a bell around everything it must go over
    t0 = time.time()
    over = np.minimum(blend(.05, him.trunk(.024), him.arm_l(.022)), blend(.05, bone(waist, V(hips[0] + .03, .06, hips[2] - .05), .16, .23, 1), bone(waist, V(hips[0] + .07, .06, hips[2] + .03), .16, .23, 1)))
    under = shape('under', over, heart=HEART); solid(under, 3., .008)
    sword = shape('sword', bone(HANG - BLADE * .02, TIP, .022, .016, 1), heart=(HANG + TIP) / 2); solid(sword, 4., .006)
    tree = BVHTree.FromObject(under, bpy.context.evaluated_depsgraph_get()); ground = neck * [1, 0, 1]
    ang = lambda a: side * math.sin(a) - front * math.cos(a)           # 0: his back; toward his left when it grows
    FROM, TO = math.radians(-58), math.radians(158)
    A_ = np.linspace(FROM, TO, 60); far = []
    for a in A_:
        d = ang(a); hits = [tree.ray_cast(Vector(bl(ground + V(0, y, 0) + d * .75)), Vector(bl(-d)), .75) for y in np.linspace(.5, 1.5, 21)]; far.append(max(max(0, .75 - h[3]) if h[0] else 0 for h in hits))
    far = np.array(far) + .025
    for _ in range(12): far[1:-1] = (far[:-2] + 2 * far[1:-1] + far[2:]) / 4
    nu, nv = (max(12, round(k * FINE)) for k in (200, 124)); long, r0, top, fold, WAVES, DRAWN = 2.2, .088, neck[1] + .046, .036, 14, math.radians(64)
    v = DISC - ground; mid = math.atan2(v @ side, -(v @ front))
    P = np.empty((nv + 1, nu + 1, 3)); Q = np.empty((nv + 1, nu + 1))
    paths = []
    for a in A_:
        # Straight down from the shoulder, never flat
        R = float(np.interp(a, A_, far)) + .012; r, y = r0, top; path = [(r, y)]
        while y > .055:
            slope = lerp(.55, math.pi / 2, float(smooth(r / R, .62, 1.))); r += math.cos(slope) * .0055; y -= math.sin(slope) * .0055; path.append((r, y))
        paths.append(path)
    for i in range(nu + 1):
        for j in range(nv + 1):
            t = j / nv; a = lerp(FROM + DRAWN * float(smooth(t, .15, .50)), TO, i / nu)
            k = (a - A_[0]) / (A_[1] - A_[0]); k0 = min(len(A_) - 2, int(k)); (r, y) = (lerp(np.array(paths[k0][round(t * (len(paths[k0]) - 1))]), np.array(paths[k0 + 1][round(t * (len(paths[k0 + 1]) - 1))]), k - k0))
            # Its gathers part around the patch
            Q[j, i] = math.hypot((a - mid) * r, y - DISC[1]); w = WAVES * i / nu * 2 * math.pi
            r += fold * float(smooth(t, .03, .55)) * lerp(.35, 1, float(smooth(Q[j, i], .13, .31))) * (math.sin(w) + .35 * math.sin(w * 1.7 + 1)); P[j, i] = ground + ang(a) * r + V(0, y, 0)
    cloak = sheet('cloak', nu, nv, lambda u, v: P[round(v * nv), round(u * nu)])
    neck_ = {tuple(np.round(q, 5)) for q in P[:2].reshape(-1, 3)}
    cloth(cloak, lambda q: 1. if tuple(np.round(q, 5)) in neck_ else 0., .0, 76, mass=.6, bend=2.4)
    # Heavy with metal thread, the patch folds less than the wool around it
    g = cloak.vertex_groups.new(name='patch')
    for i, k in enumerate(Q.reshape(-1)): 
        if k < .25: g.add([i], float(1 - smooth(k, .13, .25)), 'REPLACE')
    s = cloak.modifiers['cloth'].settings; s.vertex_group_bending = 'patch'; s.bending_stiffness_max = 14
    last = played([cloak], 76)['cloak']; print('cloak', nu, nv, round(time.time() - t0), 's')
    f = faces_of(cloak); q = relax(last, f, 2); away = np.linalg.norm(q - q[np.linalg.norm(q - DISC, axis=1).argmin()], axis=1)
    q = relax(q, f, 6, keep=away > .21); q = relax(q, f, 12, keep=away > .175); q[:, 1] = np.maximum(q[:, 1], .012)
    # Measured as it lies: the drawing on it, its weave and its borders all follow from there
    G = q.reshape(nv + 1, nu + 1, 3); row = np.concatenate([np.zeros((nv + 1, 1)), np.cumsum(np.linalg.norm(np.diff(G, axis=1), axis=2), 1)], 1); down = np.concatenate([np.zeros((1, nu + 1)), np.cumsum(np.linalg.norm(np.diff(G, axis=0), axis=2), 0)], 0)
    j0, i0 = np.unravel_index(np.linalg.norm(G - DISC, axis=2).argmin(), G.shape[:2]); print('the patch lies at', np.round(G[j0, i0], 3))
    add('cloak', q, tris(f), np.stack([row - row[:, i0:i0 + 1], down - down[j0:j0 + 1], np.minimum(row, row[:, -1:] - row), down[-1:] - down], -1).reshape(-1, 4))
    pieces['cloak']['grid'] = np.array([nv + 1, nu + 1])
    for h in (1.40, 1.28, 1.14, 1.05, .85): j = np.abs(G[:, 0, 1] - h).argmin(); print('right edge at', h, np.round(G[j, 0], 3))
    for h in (1.50, 1.40, 1.31, 1.20, 1.0): m = np.abs(q[:, 1] - h) < .012; print('left outline at', h, round(float(q[m][:, 0].max()), 3))

{'coat': the_coat, 'skirt': the_skirt, 'sleeves': the_sleeves, 'cloak': the_cloak}[PART]()
np.savez_compressed(OUT + f'/{PART}.npz', **{f'{k}_{a}': v for k, q in pieces.items() for a, v in q.items()})
print({k: (len(q['p']), len(q['t'])) for k, q in pieces.items()})
