"""
The child who walks ahead of the visitor, seen from behind: a boy of ten in a coat cut for a man. Under it
a robe, over it a short cape, a collar too wide for his neck, a sash, boots, hair tied in a hurry.

    ../emperor/bl.sh ../visitor/child.py body            (writes $PALAIS_WORK/visitor/out/child-body.npz)
    ../emperor/bl.sh ../visitor/child.py clothes [.75]   (child-clothes.npz: every cloth twice, once for each stride; 1 is finer cloth)
    ../emperor/bl.sh ../visitor/child.py hair            (child-hair.npz)
    ../emperor/bl.sh ../visitor/child.py see [stride]    (child-*.png: from the film, in black, then from around)

Metres; x to his left, y up, z where he looks, the ground under him at the origin.
"""
import bpy, math, os, random, sys, time
import numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'emperor'))
from drape import *

OUT = os.path.join(os.environ['PALAIS_WORK'], 'visitor', 'out')
STAGE, *MORE = sys.argv[sys.argv.index('--') + 1:]
for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
STRIDES = ('left', 'right')                                   # which foot is ahead
TALL, STEP, SMALL = 1.40, .22, .92                            # the top of his skull; how far a foot goes, ahead and behind; the size of his head against the kit's

def the_body():
    from common import Rig, two_bone, rot_between, turn
    from bl_ext.user_default.mpfb.services.humanservice import HumanService
    from bl_ext.user_default.mpfb.services.targetservice import TargetService
    body = HumanService.create_human(macro_detail_dict=dict(gender=.6, age=.20, muscle=.42, weight=.42, proportions=.5, height=.5, cupsize=.5, firmness=.5, race=dict(asian=1., caucasian=0., african=0.)))
    for n, w in {'neck-scale-horiz-decr': .55, 'neck-scale-depth-decr': .35, 'l-ear-wing-incr': .55, 'r-ear-wing-incr': .55, 'l-ear-scale-incr': .25, 'r-ear-scale-incr': .25, 'head-round': .3}.items():
        p = TargetService.target_full_path(n)
        if p: TargetService.load_target(body, p, weight=w, name=n)
        else: print('no', n)
    HumanService.add_builtin_rig(body, 'game_engine')
    arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE'); bpy.context.view_layer.update()
    rig = Rig(arm); H = rig.head; gn = {g.index: g.name for g in body.vertex_groups}
    rx, ry = (lambda a: Matrix.Rotation(a, 3, 'X')), (lambda a: Matrix.Rotation(a, 3, 'Y'))
    mix = lambda A, B, t: A.to_quaternion().slerp(B.to_quaternion(), t).to_matrix()
    def now():
        me = bpy.data.meshes.new_from_object(body.evaluated_get(bpy.context.evaluated_depsgraph_get())); me.transform(body.matrix_world); return me
    me = now(); rest = [v.co.copy() for v in me.vertices]; ofhead = {v.index for v in me.vertices for g in v.groups if gn[g.group] == 'head' and g.weight > .5}
    crown = max((rest[i] for i in ofhead), key=lambda c: c.z)

    def pose(ahead, K):
        """Every bone's rotation and place, in the kit's own size: K times smaller than he will be."""
        m = lambda *v: Vector(v) / K; P, R = {}, {}; hip = (H['thigh_l'] + H['thigh_r']) / 2
        # A small weight on the shoulders, the right one lower; the neck reaches forward, the head stays level
        Rp, Rc = rx(.01), rx(.05) @ ry(-.012); Rn, Rh = rx(.085) @ ry(.07), turn(.02) @ rx(.02)
        R['Root'] = Matrix.Identity(3); R['pelvis'] = Rp; R['spine_01'] = mix(Rp, Rc, .35); R['spine_02'] = mix(Rp, Rc, .7); R['spine_03'] = Rc; R['neck_01'] = Rn; R['head'] = Rh
        P['Root'] = Vector((0, 0, 0)); l1, l2 = (H['calf_l'] - H['thigh_l']).length, (H['foot_l'] - H['calf_l']).length
        # As high as his legs let him, one foot before the other
        P['pelvis'] = Vector((.014 / K, 0, math.sqrt(((l1 + l2) * .985) ** 2 - (STEP / K) ** 2) + H['foot_l'].z)) + Rp @ (H['pelvis'] - hip)
        def follow(n): q = rig.parent[n]; P[n] = P[q] + R[q] @ (H[n] - H[q])
        for n in ('spine_01', 'spine_02', 'spine_03', 'neck_01', 'head', 'thigh_l', 'thigh_r', 'clavicle_l', 'clavicle_r'): follow(n)
        for sfx, d in (('_l', 1), ('_r', -1)):
            first = d == ahead; pitch = -.20 if first else .50; Rf = turn(d * .14) @ rx(pitch)      # heel first, toes last
            ankle = Vector((d * .062 / K, (-STEP if first else STEP) / K, H['foot' + sfx].z + (.004 if first else .052) / K)); fp = Vector((0, -1, 0)); pole = turn(d * .14) @ fp
            knee, ankle = two_bone(P['thigh' + sfx], ankle, l1, l2, pole)
            R['thigh' + sfx] = rot_between(H['calf' + sfx] - H['thigh' + sfx], fp, knee - P['thigh' + sfx], pole); R['calf' + sfx] = rot_between(H['foot' + sfx] - H['calf' + sfx], fp, ankle - knee, pole)
            P['calf' + sfx] = knee; P['foot' + sfx] = ankle; R['foot' + sfx] = R['ball' + sfx] = Rf; follow('ball' + sfx)
            # Elbows out, hands in the opposite sleeves
            R['clavicle' + sfx] = Rc @ ry(d * .06); follow('upperarm' + sfx); sh = P['upperarm' + sfx]; L1, L2 = (H['lowerarm' + sfx] - H['upperarm' + sfx]).length, (H['hand' + sfx] - H['lowerarm' + sfx]).length
            elbow, hand = two_bone(sh, m(d * .055, -.155, .83), L1, L2, Rc @ Vector((d * .62, .55, -.55)))
            R['upperarm' + sfx] = rot_between(H['lowerarm' + sfx] - H['upperarm' + sfx], Vector((0, 1, 0)), elbow - sh, Vector((d, .5, -.5))); R['lowerarm' + sfx] = R['hand' + sfx] = rot_between(H['hand' + sfx] - H['lowerarm' + sfx], Vector((0, 1, 0)), hand - elbow, Vector((d, .5, -.5)))
            P['lowerarm' + sfx], P['hand' + sfx] = elbow, hand
        for n in rig.order:
            if n not in R: R[n] = R[rig.parent[n]]; follow(n)
        return P, R

    K = 1.
    for _ in range(6): P, R = pose(1, K); K = TALL / (P['head'] + R['head'] @ (crown - H['head']) * SMALL).z
    out = {}
    for f, (name, ahead) in enumerate(zip(STRIDES, (1, -1)), 1):
        P, R = pose(ahead, K)
        for n in P: out[f'{name}_at_{n}'] = site(np.array(P[n]) * K)
        out[f'{name}_turn_head'] = np.array(R['head'])
        if f > 1: continue
        rig.apply(P, R, f); sc.frame_set(f); bpy.context.view_layer.update(); me = now(); co = np.array([v.co[:] for v in me.vertices]) * K; w = np.zeros((len(co), 2))
        for v in me.vertices:
            for g in v.groups:
                n = gn[g.group]
                if n == 'head': w[v.index, 0] += g.weight
                elif n == 'neck_01' or n in ('spine_03', 'clavicle_l', 'clavicle_r') and co[v.index, 2] > P['neck_01'].z * K - .025: w[v.index, 1] += g.weight
        co += np.clip(w[:, :1], 0, 1) * (SMALL - 1) * (co - np.array(P['head']) * K)
        F = [tuple(p.vertices) for p in me.polygons]; root_ = np.array(P['neck_01']) * K
        # The biggest shell only: no teeth, no inside of the mouth
        link = np.arange(len(co))
        def root(i):
            while link[i] != i: link[i] = link[link[i]]; i = link[i]
            return i
        for p in F:
            for a in p[1:]: link[root(p[0])] = root(a)
        roots = np.array([root(i) for i in range(len(co))]); big = np.bincount(roots).argmax()
        keep = [p for p in F if roots[p[0]] == big and all(w[i].sum() > .4 and (w[i, 0] > .3 or co[i, 2] > root_[2] + .035 or np.hypot(*(co[i, :2] - root_[:2])) < .055) for i in p)]; ids = sorted({i for p in keep for i in p}); at = {i: k for k, i in enumerate(ids)}
        out['head_p'], out['head_t'] = site(co[ids]), np.array([(at[p[0]], at[p[i]], at[p[i + 1]]) for p in keep for i in range(1, len(p) - 1)])
        whole = site(co)[roots == big]; band = lambda y, k=.006: whole[np.abs(whole[:, 1] - y) < k]
        for y in (1.38, 1.33, 1.28, 1.25, 1.22, 1.19, 1.16, 1.12, 1.05): q = band(y); q = q[np.abs(q[:, 0]) < .3]; print(f'  h {y}: {np.ptp(q[:, 0]):.3f} wide, {np.ptp(q[:, 2]):.3f} deep')
        out['whole_p'], out['whole_t'] = site(co), np.array([(p[0], p[i], p[i + 1]) for p in F if roots[p[0]] == big for i in range(1, len(p) - 1)])
    np.savez_compressed(OUT + '/child-body.npz', **out)
    for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
    print('chin', round(float(site(co)[w[:, 0] > .5][:, 1].min()), 3)); print('scale', round(K, 3), 'head', len(out['head_p']), len(out['head_t']), {n: np.round(out['left_at_' + n], 3).tolist() for n in ('head', 'neck_01', 'spine_03', 'spine_01', 'upperarm_l', 'lowerarm_l', 'hand_l', 'upperarm_r', 'lowerarm_r', 'thigh_l', 'calf_l', 'foot_l', 'ball_l', 'calf_r', 'foot_r', 'ball_r')})


def the_clothes():
    fine = float(MORE[0]) if MORE else .75; t0 = time.time()
    B = np.load(OUT + '/child-body.npz'); at = lambda n, stride='left': B[f'{stride}_at_{n}']
    room = Space(V(-.40, .02, -.42), [round(k / (.0125 / fine)) for k in (.80, 1.28, .84)], .0125 / fine); bone, ball, gx, gy, gz = room.bone, room.ball, room.x, room.y, room.z
    HEART = V(0, .8, 0); J = {n: at(n) for n in ('neck_01', 'spine_03', 'thigh_l', 'thigh_r', *(k + s for k in ('upperarm', 'lowerarm', 'hand') for s in ('_l', '_r')))}
    J['upperarm_l'], J['upperarm_r'] = J['upperarm_l'] * [.80, 1, 1], J['upperarm_r'] * [.92, 1, 1]      # drawn in, as when one is cold
    neck = J['neck_01'] + V(0, .005, -.012); hips = (J['thigh_l'] + J['thigh_r']) / 2; SASH = .80
    # ── Where he is under them ──
    trunk = lambda k: blend(.05, ball((0, 1.0, .0), (.122 + k, .15, .088 + k)), ball((0, .82, 0), (.108 + k, .15, .086 + k)), ball(hips + V(0, .02, -.012), (.122 + k, .12, .104 + k)),
                             bone(J['upperarm_r'] * [.86, 1, 1], J['upperarm_l'] * [.86, 1, 1], .050 + k, .050 + k, 1), bone((J['upperarm_r'] + J['upperarm_l']) / 2 + V(0, .015, -.02), neck, .062 + k, .042 + k * .6, 1))
    arms = lambda k, more=0: [b for s in ('_l', '_r') for b in (bone(J['upperarm' + s], J['lowerarm' + s], .042 + k, .036 + k, 1), bone(J['lowerarm' + s], J['hand' + s], .036 + k + more, .034 + k + more, 1))] + [bone(J['hand_l'], J['hand_r'], .036 + k + more, .036 + k + more, 1)]
    body = room.shape('body', blend(.03, trunk(0), *arms(0)), heart=HEART); solid(body, 2., .005)
    def limb(name, ends, r0, r1):
        """A round piece of leg: rigid, it goes from where the first stride has it to where the second one does."""
        l = np.linalg.norm(ends[0][1] - ends[0][0]); P, F, N = [], [], 14; prof = [(-r0 * math.cos(a), r0 * math.sin(a)) for a in (.35, .8, 1.25)] + [(l * t, lerp(r0, r1, t)) for t in (0, .25, .5, .75, 1)] + [(l + r1 * math.sin(a), r1 * math.cos(a)) for a in (.35, .8, 1.25)]
        for z, r in prof: P += [(r * math.cos(i / N * 2 * math.pi), r * math.sin(i / N * 2 * math.pi), z) for i in range(N)]
        for j in range(len(prof) - 1): F += [(j * N + i, j * N + (i + 1) % N, (j + 1) * N + (i + 1) % N, (j + 1) * N + i) for i in range(N)]
        me = bpy.data.meshes.new(name); me.from_pydata(P, [], F + [tuple(range(N))[::-1], tuple((len(prof) - 1) * N + i for i in range(N))]); me.update(); o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); o.rotation_mode = 'QUATERNION'
        for f, (a, b) in zip((SETTLES, SETTLES + PASSES), ends):
            a, b = Vector(bl(a)), Vector(bl(b)); o.location = a; o.rotation_quaternion = (b - a).to_track_quat('Z', 'Y'); o.keyframe_insert('location', frame=f); o.keyframe_insert('rotation_quaternion', frame=f)
        solid(o, 1., .005)
    for s in ('_l', '_r'):
        both = lambda a, b, da=V(0, 0, 0), db=V(0, 0, 0): [(at(a + s, k) + da, at(b + s, k) + db) for k in STRIDES]
        limb('thigh' + s, both('thigh', 'calf'), .072, .050); limb('calf' + s, both('calf', 'foot'), .060, .058); limb('foot' + s, both('foot', 'ball', V(0, -.005, 0)), .042, .034)

    # ── How they are cut ──
    def tube(rows):
        """A garment by its heights: half width, half depth, middle."""
        h, a, b, x, z = (np.array(c) for c in zip(*sorted(rows))); A, D = np.interp(gy, h, a), np.interp(gy, h, b); return np.maximum((np.sqrt(((gx - np.interp(gy, h, x)) / A) ** 2 + ((gz - np.interp(gy, h, z)) / D) ** 2) - 1) * np.minimum(A, D), gy - h[-1])
    turned = np.arctan2(gx, -gz)                               # 0 behind him, growing toward his left
    # It hangs askew: a clean corner on his right, higher across his back, a long tail on his left
    around = lambda q: np.arctan2(q[..., 0], -q[..., 2]) * .225                                      # metres of cloth from the middle of his back, growing toward his left
    hem = lambda q: .346 + .046 * smooth(around(q), -.39, -.16) - .285 * smooth(around(q), -.05, .21); HEM = .150
    def piece(name, field, low, open_):
        """The mesh of a garment, cut clean at its hem."""
        o = room.shape(name, field, heart=HEART, keep=lambda c: c[1] > low(c) and not open_(c)); rim = edge(o, lambda q: q[1] < low(q) + .7 * room.step)
        for v in o.data.vertices:
            q = site(np.array(v.co[:])[None])[0]
            if tuple(np.round(q, 5)) in rim: q[1] = low(q); v.co = Vector(bl(q))
        return o
    robe = piece('robe', tube([(.62, .125, .115, .010, 0), (.45, .132, .158, .014, 0), (.30, .132, .205, .018, 0), (.10, .124, .245, .018, 0)]) + .008 * np.sin(turned * 9 + .6) * smooth(-gy, -.55, -.25), lambda q: HEM, lambda c: abs(c[0]) < .009 and c[2] < 0 and c[1] < .20)
    skirt = tube([(.92, .215, .150, 0, .02), (.80, .240, .162, -.002, .012), (.70, .238, .172, .010, 0), (.60, .226, .180, .010, -.01), (.47, .234, .192, .012, -.02), (.34, .245, .205, .024, -.03), (.18, .262, .222, .040, -.05), (.05, .268, .235, .046, -.06)]) + (.007 * np.sin(turned * 7 + 1.2) + .005 * np.sin(turned * 12)) * smooth(-gy, -.74, -.35)
    coat = piece('coat', blend(.035, trunk(.024), *arms(.022, .016), skirt), hem, lambda c: c[1] > neck[1] - .035 and math.hypot(c[0] - neck[0], c[2] - neck[2]) < .062 or c[2] > .02 and c[1] < .76 and abs(c[0]) < .16)
    cut = {o.name: site(np.array([v.co[:] for v in o.data.vertices])) for o in (robe, coat)}
    # The sash is drawn before the cloth falls: across his back only, or he would have a waist
    for v in coat.data.vertices:
        q = site(np.array(v.co[:])[None])[0]; d = abs(q[1] - SASH)
        if d < .07 and q[2] < 0: q[2] += .026 * float((1 - smooth(d, 0, .06)) * (1 - smooth(abs(q[0]), .08, .19))); v.co = Vector(bl(q))
    top = edge(coat, lambda q: q[1] > 1.)
    def held(q):
        if tuple(np.round(q, 5)) in top or abs(q[1] - SASH) < .6 * room.step + .004 and q[2] < .10: return 1.
        # Both sides keep the line they were cut to: weight in the hem
        return max(.6 * float(smooth(q[1], 1.03, 1.10)), float(smooth(abs(q[0]), .15, .24) * (1 - smooth(q[1], .60, .80))) * (.30 if q[0] > 0 else .22))
    cloth(robe, lambda q: 1. if q[1] > .585 else 0., .02, LAST, mass=.30, bend=1.0); solid(robe, 1., .004)
    cloth(coat, held, .05, LAST, mass=.45, bend=2.0)
    lies = both_strides([robe, coat]); print('robe and coat', len(cut['robe']), len(cut['coat']), 'points', round(time.time() - t0), 's')
    made = {}
    def add(name, p, t, q=None, uv=None, free=0.): made[name] = dict(p=np.asarray(p, float), q=np.asarray(p if q is None else q, float), t=np.asarray(t, int), uv=np.zeros((len(p), 4)) if uv is None else np.asarray(uv, float), free=np.zeros(len(p)) + free)
    for o in (robe, coat):
        f = faces_of(o); c = cut[o.name]; low = c[:, 1] - (hem(c) if o is coat else HEM)
        # Metres of cloth: around from the middle of his back, height, and to its hem
        add(o.name, relax(lies[o.name][0], f, 2), tris(f), relax(lies[o.name][1], f, 2), np.stack([around(c), c[:, 1], np.abs(c[:, 0]), low], 1))
    # ── Its outline is the film's, measured at 17.5 s: metres to each side of his feet, by height ──
    def fit(name, left, right):
        for _ in range(3):
            r, h = seen(made[name]['p']); move = 0
            for side, rows in ((-1, left), (1, right)):
                H, W = np.array(sorted(rows), float).T; now_ = np.array([max((side * r)[np.abs(h - y) < .7 * room.step + .003], default=.2) for y in H]); W = np.where(np.isnan(W), now_, W)
                move = move - side * np.interp(h, H, W - now_) / .95 * smooth(side * r / np.interp(h, H, now_), .25, .95)
            made[name]['p'][:, 0] += move; made[name]['q'][:, 0] += move
    # Under the cape and the sash, a little less
    COAT = [(1.15, None), (1.10, .175), (1.05, .200), (1., .211), (.93, .236), (.87, .253), (.80, .234), (.70, .247), (.60, .234), (.47, .249), (.37, .266), (.30, .277), (.24, .287), (.18, .303), (.14, .311), (.10, .326)], [(1.15, None), (1.10, .185), (1.05, .203), (1., .200), (.93, .220), (.87, .242), (.80, .240), (.70, .227), (.60, .216), (.47, .226), (.37, .227), (.32, .227)]
    fit('coat', *COAT)
    fit('robe', [(.40, None), (.24, .19), (.17, .165)], [(.40, None), (.31, .158), (.27, .152), (.24, .146), (.18, .131), (.14, .123)])
    hide(*[o for o in bpy.data.objects])
    CP, CQ, CT = (made['coat'][k] for k in 'pqt'); on_coat = BVHTree.FromPolygons([Vector(v) for v in CP], [tuple(t) for t in CT])
    def goes(p):
        """Where what lies on the coat is, on the second stride."""
        out = []
        for q in np.asarray(p, float):
            c, _, f, _ = on_coat.find_nearest(Vector(q)); w = weights(np.array(c), *CP[CT[f]]); out.append(q + w @ (CQ - CP)[CT[f]])
        return np.array(out)
    def outside(d, y, far=.5, c=None):
        """How far the coat goes in a direction, seen from the outside."""
        o = (V(0, 0, 0) if c is None else c) * [1, 0, 1] + V(0, y, 0); h = on_coat.ray_cast(Vector(o + d * far), Vector(-d), far); return far - h[3] if h[0] else 0.
    ang = lambda a: V(math.sin(a), 0, -math.cos(a))              # 0 behind him, growing toward his left

    # ── The cape: from the neck over the shoulders, its ends in front ──
    mesh = bpy.data.meshes.new('coat'); mesh.from_pydata([tuple(v) for v in bl(CP)], [], [tuple(map(int, f)) for f in CT]); mesh.update(); under = bpy.data.objects.new('coat', mesh); sc.collection.objects.link(under); solid(under, 4., .006)
    nu, nv, wide = round(110 * fine), round(26 * fine), math.radians(134); grid = np.empty((nv + 1, nu + 1, 3)); down = np.empty((nv + 1, nu + 1))
    for i in range(nu + 1):
        a = lerp(-wide, wide, i / nu); d = ang(a); far = [max(outside(d, y, c=neck), .05) + .012 for y in np.linspace(1.17, .98, 12)]; far = np.maximum.accumulate(far); long = .240 + .034 * math.sin(a) ** 2; r, y, path = .060, neck[1] + .022 - .008 * math.cos(a), []
        for k in range(121):
            path.append((r, y)); R = float(np.interp(neck[1] - y, neck[1] - np.linspace(1.17, .98, 12), far)); steep = lerp(.30, 1.50, float(smooth(r / R, .78, 1.02))); r += math.cos(steep) * long / 120; y -= math.sin(steep) * long / 120
        for j in range(nv + 1): t = j / nv; r, y = path[round(t * 120)]; grid[j, i] = neck * [1, 0, 1] + d * (r + .010 * float(smooth(t, .1, .8)) * math.sin(i / nu * 2 * math.pi * 7 + .8)) + V(0, y, 0); down[j, i] = t * long
    cape = sheet('cape', nu, nv, lambda u, v: grid[round(v * nv), round(u * nu)]); first = {tuple(np.round(q, 5)) for q in grid[:2].reshape(-1, 3)}
    cloth(cape, lambda q: 1. if tuple(np.round(q, 5)) in first else 0., .0, 45, mass=.5, bend=2.2); lies = played([cape], 45)['cape']; f = faces_of(cape); p = relax(lies, f, 1).reshape(nv + 1, nu + 1, 3)
    for _ in range(round(4 * fine)): p[:, 1:-1] = (p[:, :-2] + 2 * p[:, 1:-1] + p[:, 2:]) / 4             # no fold narrower than a thumb
    p = p.reshape(-1, 3)
    u = np.concatenate([np.zeros((nv + 1, 1)), np.cumsum(np.linalg.norm(np.diff(grid, axis=1), axis=2), 1)], 1); u -= u[:, nu // 2:nu // 2 + 1]
    add('cape', p, tris(f), uv=np.stack([u, down, down * 0 + 1, down[-1:] - down], -1).reshape(-1, 4), free=smooth(down, .10, .25).ravel()); hide(under, cape)

    # ── The collar: too wide, it leans away from his neck; a pale lining looks over its edge ──
    lean, N = math.radians(12), 26; mid = neck + V(0, .008, -.008)
    def band(name, prof):
        P = [mid + V(0, y * math.cos(lean), -y * math.sin(lean)) + V(math.sin(a) * r * 1.02, -math.cos(a) * r * math.sin(lean), -math.cos(a) * r) for y, r in prof for a in (i / N * 2 * math.pi for i in range(N))]
        add(name, P, tris([(j * N + i, j * N + (i + 1) % N, (j + 1) * N + (i + 1) % N, (j + 1) * N + i) for j in range(len(prof) - 1) for i in range(N)]))
    band('collar', [(-.022, .078), (-.008, .067), (.012, .0635), (.027, .063), (.030, .061), (.029, .058)]); band('facing', [(.020, .0585), (.034, .0590), (.0405, .0577), (.0415, .0555), (.036, .0540), (.010, .0545)])

    # ── The sash across his back, its knot a little to the left, two tails ──
    A = np.linspace(-1.95, 1.95, 27); prof = [(-.026, -.005), (-.023, .003), (-.006, .005), (.003, .0015), (.021, .004), (.026, -.005)]
    slim = 1 - .34 * smooth(np.abs(A), .25, 1.3)              # wound tight: narrower at his sides, and it bites into the coat there
    R = np.array([[outside(ang(a), SASH + z * k) for z, _ in prof] for a, k in zip(A, slim)]); M = np.median(R, 1, keepdims=True) - .008 * smooth(np.abs(A), .8, 1.3)[:, None]; R = np.clip(R, M - .004, M + .003)
    for _ in range(4): R[1:-1] = (R[:-2] + 2 * R[1:-1] + R[2:]) / 4
    P = np.array([[ang(a) * (R[i, j] + l) + V(0, SASH + z * slim[i] + .003 * math.sin(a * 5), 0) for j, (z, l) in enumerate(prof)] for i, a in enumerate(A)]).reshape(-1, 3); n = len(prof)
    add('sash', P, tris([(i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j) for i in range(len(A) - 1) for j in range(n - 1)]), goes(P))
    KNOT = V(.040, SASH - .002, 0); KNOT[2] = -outside(ang(math.atan2(.040, .16)), SASH) * math.cos(math.atan2(.040, .16)) - .012
    P, F = [], []
    for turn_, (w, h, d) in ((.55, (.036, .015, .013)), (-.6, (.033, .016, .012)), (0., (.013, .021, .017))):
        b, m_, n_ = len(P), 4, 7
        for j in range(m_ + 1):
            for i in range(n_): e, a = (j / m_ - .5) * math.pi, i / n_ * 2 * math.pi; x, y, z = w * math.sin(e), h * math.cos(e) * math.cos(a), d * math.cos(e) * math.sin(a); P.append(KNOT + V(x * math.cos(turn_) - y * math.sin(turn_), x * math.sin(turn_) + y * math.cos(turn_), z))
        F += [(b + j * n_ + i, b + j * n_ + (i + 1) % n_, b + (j + 1) * n_ + (i + 1) % n_, b + (j + 1) * n_ + i) for j in range(m_) for i in range(n_)]
    add('sash_knot', P, tris(F), goes(P))
    for name, long, x0, x1, w in (('sash_long', .31, .034, .010, .038), ('sash_short', .24, .046, .078, .036)):
        P, U, m_ = [], [], 10; line = []
        for j in range(m_ + 1): t = j / m_; y = SASH - .010 - long * t; x = lerp(x0, x1, t ** .8) + .004 * math.sin(t * 7); line.append((x, y, max(outside(V(0, 0, -1), y, c=V(x + e, 0, 0)) for e in (-.03, -.015, 0, .015, .03))))
        z = np.array([l[2] for l in line]); z = np.maximum(z, np.convolve(np.pad(z, 1, 'edge'), [.3, .4, .3], 'valid')); z[0] = -KNOT[2] - .004
        for j, (x, y, _) in enumerate(line):
            t = j / m_; w_ = w * (.55 + .45 * float(smooth(t, 0, .25)))
            for i in range(4): e = i / 3 - .5; P.append(V(x + e * w_, y, -z[j] - .007 - .004 * math.cos(e * 6.28 + name.count('o')))); U.append((e * w_, t * long, 0, (1 - t) * long))
        add(name, P, tris([(j * 4 + i, j * 4 + i + 1, (j + 1) * 4 + i + 1, (j + 1) * 4 + i) for j in range(m_) for i in range(3)]), goes(P), U, free=np.repeat(np.arange(m_ + 1) / m_, 4))

    # ── His boots, as he stands: the site makes them walk, each about its own ankle ──
    for s, d in (('l', 1), ('r', -1)):
        out_ = d * .14; way, side = V(math.sin(out_), 0, math.cos(out_)), V(math.cos(out_), 0, -math.sin(out_)); ankle = V(d * .064, .064, 0); small = Space(V(ankle[0] - .09, -.01, -.11), [round(k / .0085) for k in (.18, .30, .30)], .0085); b_ = small.bone
        foot = blend(.022, b_(ankle + V(0, .19, -.008), ankle + V(0, .01, -.006), .047, .040, 1), b_(ankle - way * .030 + V(0, -.020, 0), ankle + way * .055 + V(0, -.024, 0), .036, .036, 1), b_(ankle + way * .055 + V(0, -.026, 0), ankle + way * .112 + V(0, -.028, 0), .036, .027, 1))
        o = small.shape('boot', np.maximum(foot, .014 - small.y), heart=ankle + V(0, .05, 0), keep=lambda c: c[1] < .245); f = faces_of(o); add('boot_' + s, relax(site(np.array([v.co[:] for v in o.data.vertices])), f, 2), tris(f)); hide(o)
        # The sole, a pale slab a little wider than the foot
        N = 14; ring = [ankle + way * ((.041 + .098 * math.cos(a)) if math.cos(a) > 0 else (.041 + .092 * math.cos(a))) + side * (.040 - .006 * (math.cos(a) < 0)) * np.sign(math.sin(a)) * abs(math.sin(a)) ** .8 for a in (i / N * 2 * math.pi for i in range(N))]; c = np.mean(ring, 0)
        P = [np.array([*(c + (q - c) * k)]) * [1, 0, 1] + V(0, y, 0) for k, y in ((.93, .017), (1., .015), (1., .003), (.95, 0)) for q in ring]; add('sole_' + s, P + [c * [1, 0, 1]], tris([(j * N + i, j * N + (i + 1) % N, (j + 1) * N + (i + 1) % N, (j + 1) * N + i) for j in range(3) for i in range(N)] + [(3 * N + i, 3 * N + (i + 1) % N, 4 * N) for i in range(N)]))

    np.savez_compressed(OUT + '/child-clothes.npz', **{f'{k}_{a}': v for k, g in made.items() for a, v in g.items()}, neck=neck, knot=KNOT, outline_left=np.array(COAT[0], float), outline_right=np.array(COAT[1], float))
    print({k: (len(g['p']), len(g['t'])) for k, g in made.items()}, round(time.time() - t0), 's')

def seen(p):
    """Where the film sees a point at 17.5 s: metres to the right of his feet, and above them."""
    l, u = math.radians(23.2), math.radians(1.21); d = V(math.sin(l) * math.cos(u), math.sin(u), math.cos(l) * math.cos(u)); r = V(-math.cos(l), 0, math.sin(l)); q = p - V(-1.343, 1.82, -4.176); z = q @ d
    return (786 + 797.3 * (q @ r) / z - 861.4) / 182, (712 - 360 + 797.3 * (q @ np.cross(r, d)) / z) / 182

def the_hair():
    """Tied in a hurry: a round head, a low knot, ends everywhere, the nape bare."""
    rnd = random.Random(5); R, gauss = rnd.random, rnd.gauss; B, C = np.load(OUT + '/child-body.npz'), np.load(OUT + '/child-clothes.npz')
    AX = np.array([site(B['left_turn_head'] @ bl(V(*v))) for v in ((1, 0, 0), (0, 1, 0), (0, 0, 1))]); O = B['left_at_head']
    out_ = lambda q: np.asarray(q) @ AX + O                  # from his head's own axes (left, up, front) to the room
    HP, HT = B['head_p'], B['head_t']; Q = (HP - O) @ AX.T; skull = Q[Q[:, 1] > .055]; TOP = skull[:, 1].max(); BACK = skull[:, 2].min(); WIDE = np.abs(skull[skull[:, 1] > .085][:, 0]).max()
    nose = Q[Q[:, 2].argmax()]; NOSE, EYE = nose[2], nose[1] + .036; ear = Q[np.abs(Q[:, 0]) > np.abs(Q[:, 0]).max() - .012]; print('head: top', round(TOP, 3), 'nose', np.round(nose[1:], 3), 'back', round(BACK, 3), 'half width', round(WIDE, 3), 'ears', np.round([*np.ptp(ear, 0), *ear.mean(0)], 3))
    room = Space(V(-.13, -.10, -.15), [87, 90, 97], .003); ball, bone, gy, gz = room.ball, room.bone, room.y, room.z
    MID = V(0, TOP - .052, (BACK + NOSE - .024) / 2); DEEP = (NOSE - .024 - BACK) / 2; KNOT = V(-.006, TOP + .013, BACK + .056); FOOT = KNOT - V(0, .014, 0)
    mass = blend(.022, ball(MID, (WIDE + .0145, .063, DEEP + .009)), ball(V(0, EYE + .012, BACK + .046), (WIDE + .004, .044, .050)), ball(KNOT, (.030, .017, .026)))
    # Off the face, over the ears; at the back it stops where the neck begins
    line = np.interp(gy, [EYE - .030, EYE - .012, EYE + .002, EYE + .014, EYE + .030, EYE + .050, TOP + .1], [BACK + .034, BACK + .056, BACK + .080, NOSE - .070, NOSE - .050, NOSE - .034, NOSE + .1])
    cap = room.shape('cap', -blend(.010, -mass, line - gz), heart=MID); cp = relax(site(np.array([v.co[:] for v in cap.data.vertices])), faces_of(cap), 3); ct = tris(faces_of(cap)); hide(cap)
    hull = BVHTree.FromPolygons([Vector(v) for v in cp], [tuple(t) for t in ct])
    def on(d, lift=0., c=MID):
        """The surface of the hair in a direction."""
        d = Vector(d).normalized(); h = hull.ray_cast(Vector(c) + d * .3, -d, .3); return np.array(h[0]) + np.array(h[1]) * lift if h[0] else np.array(c)
    P, T, n = [], [], 0
    for p, t in [(HP, HT), (out_(cp), ct)] + [(C[k + '_p'], C[k + '_t']) for k in ('coat', 'cape', 'collar', 'facing')]: P.append(p); T.append(t + n); n += len(p)
    rest = BVHTree.FromPolygons([Vector(v) for v in np.concatenate(P)], [tuple(map(int, t)) for t in np.concatenate(T)]); hc = out_(MID)
    locks = []                                               # (points in the room, radius, how many points are enough)
    # Combed up to the knot, from all around, none quite like its neighbour
    for i in range(90):
        a = (i + R() * .9) / 90 * 2 * math.pi; f = math.cos(a); e = (.42 if f > .5 else .12 if f > 0 else -.34) + .22 * (R() - .5); d0 = unit(V(math.sin(a), e, f)); d1 = unit(FOOT - MID); w = gauss(0, .10); loose = .0006 + .0055 * R() ** 3; pts = []
        for k in range(9): t = k / 8; p = on(d0 * (1 - t) + d1 * t + V(math.cos(a), 0, -math.sin(a)) * w * math.sin(t * math.pi), .0014 + loose * math.sin(t * math.pi)); pts.append(lerp(p, FOOT + (p - FOOT) * .7 + V(0, .006, 0), .5) if t > .9 else p)
        locks.append((out_(pts), .0046 + .0022 * R(), 5))
    # The knot, wound once, already coming undone
    for i in range(12):
        a0, h, tilt = R() * 6.28, (i % 4 - 1.5) * .009, gauss(0, .30); r = .034 * math.sqrt(max(.2, 1 - (h / .021) ** 2)); locks.append((out_([KNOT + V(math.cos(a) * r, h + tilt * .022 * math.sin(a + i) + (k / 9 - .5) * .008, math.sin(a) * r * .84) for k in range(10) for a in [a0 + k / 9 * (2.6 + R() * .1)]]), .0052 + .0020 * R(), 7))
    for i in range(14):
        # Its ends fall to his left and behind; three of them go their own way
        a = gauss(1.0, .5) if i > 2 else R() * 6.28; l = .030 + .028 * R(); d = V(math.sin(a), 0, -math.cos(a)); w = gauss(0, .012); locks.append((out_([KNOT + d * (.022 + l * t ** .9) + V(d[2], 0, -d[0]) * w * t + V(0, .004 + .010 * math.sin(min(1, t * 1.6) * 1.7) - (.030 + .030 * (i % 3) / 2) * t * t, 0) for t in (k / 6 for k in range(7))]), .0032 + .0014 * R(), 4))
    DOWN = V(0, -1, 0)
    def falls(p, d, length, r, few, n=8, wave=0., stiff=.55, drift=V(0, 0, 0), lift=.003):
        """A lock let go: gravity takes it, what is under it holds it up."""
        s = length / n; pts = [np.array(p)]; ph = R() * 6.28; sway = unit(np.cross(d, DOWN)); d = unit(d)
        for k in range(n):
            t = (k + 1) / n; d = unit(d * stiff + DOWN * (1 - stiff) + drift * t + sway * wave * math.sin(ph + t * 6.)); q = pts[-1] + d * s
            for _ in range(2):
                c, nn, _, dist = rest.find_nearest(Vector(q)); c, nn = np.array(c), np.array(nn); h = (q - c) @ nn
                if dist < .025 and h < lift + r: q = q + nn * (lift + r - h)
            d = unit(q - pts[-1]); pts.append(q)
        locks.append((np.array(pts), r, few))
    # Over the nape, short: under them his neck is bare
    for i in range(45):
        u = R() + R() - 1; d = V(math.sin(u * 1.25), lerp(-.10, -.52, R()), -math.cos(u * 1.25)); o = out_(on(d, .001 + .004 * R())); away = unit((o - hc) * [1, 0, 1]); long = lerp(.050, .090, R()) if i > 5 else .10; low = C['neck'][1] + .092 + .016 * R() - (.030 if i < 5 else 0)
        falls(o, DOWN * .9 + away * .34, max(.026, min(long, o[1] - low)), .0030 + .0022 * R(), 4, wave=.16, drift=away * .06 + V(gauss(0, .10), 0, 0), lift=.001 + .006 * R())
    # Before the ears, down to the jaw, with light between them and his neck
    for s in (-1, 1):
        for i in range(5): o = out_(on((s, .10 + .14 * R(), .30 + .22 * R()), .002)); falls(o, AX[0] * s * .55 + DOWN * .6, .088 + .040 * R() + (.018 if i == 0 else 0), .0015 + .0010 * R(), 6, wave=.16, stiff=.62, drift=AX[0] * s * .05, lift=.006)
    # Short ones that never lie down
    for i in range(30):
        a, e = R() * 6.28, lerp(-.35, .95, R()); d = V(math.sin(a), e, math.cos(a))
        if d[2] > .5 and e < .4: d[2] *= -1
        p = on(d, .001); o = out_(p); nn = unit(out_(on(d, .02)) - o); t = unit(np.cross(nn, V(0, 1, 0))); falls(o, nn * (.45 + .5 * R()) + t * gauss(0, .5) + (DOWN if e < .3 else -DOWN * .2) * .6, .018 + .026 * R(), .0009 + .0006 * R(), 3, n=6, wave=.3, stiff=.88)
    # A cord around the foot of the knot, its two ends to his left
    P, F = [], []
    def rope(line, r, shut=False):
        b, n, N = len(P), len(line), 5
        for i, q in enumerate(line):
            t = unit(line[(i + 1) % n if shut else min(n - 1, i + 1)] - line[i - 1 if shut or i else 0]); u = unit(np.cross(t, V(.2, 1, .1))); w = np.cross(t, u); P.extend(q + (u * math.cos(k / N * 6.2832) + w * math.sin(k / N * 6.2832)) * r for k in range(N))
            if i or shut: j = b + ((i - 1) % n) * N; F.extend((j + k, j + (k + 1) % N, b + i * N + (k + 1) % N, b + i * N + k) for k in range(N))
    for y in (-.0035, .0025): rope([FOOT + V(math.sin(a) * .0335, y + .002 * math.sin(a * 2 + y * 900), -math.cos(a) * .029) for a in (i / 16 * 6.2832 for i in range(16))], .0030, True)
    for x, z, l in ((.018, -.006, .060), (.004, -.014, .058)):
        o = out_(FOOT + V(.028, 0, -.020)); line = [o]; d = unit(AX[0] * (.6 + x * 12) - AX[2] * .5 + V(0, .10, 0))
        for k in range(6):
            q = line[-1] + d * l / 6; c, nn, _, _ = rest.find_nearest(Vector(q)); h = (q - np.array(c)) @ np.array(nn); q = q + np.array(nn) * max(0, .0045 - h); d = unit(d + DOWN * .5); line.append(q)
        rope(line, .0026)
    hp, ht = [], []
    for pts, r, _ in locks:
        b, n = len(hp), len(pts)
        for i in range(n):
            t = unit(pts[min(n - 1, i + 1)] - pts[max(0, i - 1)]); a = unit(np.cross(t, V(.3, .1, 1))); c = np.cross(t, a); hp += [pts[i] + (a * math.cos(k * 2.0944) + c * math.sin(k * 2.0944)) * r * .8 * (1 - .85 * (i / (n - 1)) ** 2) for k in range(3)]
            if i: ht += [(b + (i - 1) * 3 + k, b + (i - 1) * 3 + (k + 1) % 3, b + i * 3 + (k + 1) % 3, b + i * 3 + k) for k in range(3)]
    np.savez_compressed(OUT + '/child-hair.npz', hair_locks_p=np.array(hp), hair_locks_t=tris(ht), hair_mass_p=out_(cp), hair_mass_t=ct, cord_p=out_(np.array(P[:160])).tolist() + np.array(P[160:]).tolist(), cord_t=tris(F), line=np.concatenate([p for p, *_ in locks]), count=np.array([len(p) for p, *_ in locks]), thick=np.array([r for _, r, _ in locks]), few=np.array([k for *_, k in locks]))
    print(len(locks), 'locks', sum(k - 1 for *_, k in locks) * 6, 'triangles of three strands each; mass', len(cp), len(ct))

unit = lambda v: np.asarray(v, float) / (np.linalg.norm(v) + 1e-9)
def weights(p, a, b, c):
    """A point of a triangle, by its three corners."""
    u, v, w = b - a, c - a, p - a; uu, uv, vv, wu, wv = u @ u, u @ v, v @ v, w @ u, w @ v; m = uu * vv - uv * uv or 1; j, k = (vv * wu - uv * wv) / m, (uu * wv - uv * wu) / m; return np.array([1 - j - k, j, k])
SETTLES, PASSES, LAST = 45, 24, 81                            # frames: the first stride, the way to the second, and until it hangs there
def both_strides(objects):
    """Lets them fall on the first stride, then follow the legs to the second one."""
    sc.frame_start, sc.frame_end = 1, LAST; out = {o.name: [] for o in objects}
    for f in range(1, LAST + 1):
        sc.frame_set(f)
        if f in (SETTLES, LAST):
            for o in objects: e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); m = e.to_mesh(); out[o.name].append(site(np.array([v.co[:] for v in m.vertices]))); e.to_mesh_clear()
    return out
def hide(*os_):
    for o in os_: bpy.data.objects.remove(o, do_unlink=True)


# ── What has been made so far, seen from the film and from around ──
SHADES = dict(coat=(.20, .24, .36), cape=(.30, .33, .42), robe=(.55, .56, .66), collar=(.42, .44, .52), cord=(.6, .12, .10), facing=(.85, .85, .9), sash=(.55, .16, .13), boot=(.13, .13, .16), sole=(.6, .62, .7), head=(.72, .52, .42), hair=(.05, .05, .06), whole=(.7, .5, .4))
def see(stride='left', only=''):
    B = np.load(OUT + '/child-body.npz'); parts = {}
    if os.path.exists(OUT + '/child-clothes.npz') and only != 'body':
        C = np.load(OUT + '/child-clothes.npz')
        for k in {k.rsplit('_', 1)[0] for k in C.files if k.endswith('_t')}: parts[k] = (C[k + '_p'] if stride == 'left' or k + '_q' not in C.files else C[k + '_q'], C[k + '_t'])
        parts['head'] = (B['head_p'], B['head_t'])
        for k in [k for k in parts if k.startswith(('boot', 'sole'))]:
            sfx = k[-2:]; a, b, c = (B[f'{stride}_at_{n}{sfx}'] for n in ('calf', 'foot', 'ball')); p = parts[k][0]; o = V((1 if sfx == '_l' else -1) * .064, .064, 0); first = (sfx == '_l') == (stride == 'left')
            def tilt(p, t): c_, s_ = math.cos(t), math.sin(t); q = p - o; return b + np.stack([q[:, 0], c_ * q[:, 1] + s_ * q[:, 2], c_ * q[:, 2] - s_ * q[:, 1]], 1)
            foot, shin = tilt(p, .20 if first else -.50), tilt(p, math.atan2(b[2] - a[2], a[1] - b[1])); w = smooth(p[:, 1:2], .07, .15); parts[k] = (foot * (1 - w) + shin * w, parts[k][1])
        if os.path.exists(OUT + '/child-hair.npz'):
            H = np.load(OUT + '/child-hair.npz')
            for k in {k.rsplit('_', 1)[0] for k in H.files if k.endswith('_t')}: parts[k] = (H[k + '_p'], H[k + '_t'])
    else: parts['whole'] = (B['whole_p'], B['whole_t'])
    for k, (p, t) in parts.items():
        me = bpy.data.meshes.new(k); me.from_pydata([tuple(v) for v in bl(p)], [], [tuple(map(int, f)) for f in t]); me.update(); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); o = bpy.data.objects.new(k, me); sc.collection.objects.link(o); o.color = (*SHADES.get(k.split('_')[0], (.4, .4, .4)), 1)
    sc.render.engine = 'BLENDER_WORKBENCH'; sh = sc.display.shading; sc.render.image_settings.file_format = 'PNG'; sc.view_settings.view_transform = 'Standard'
    cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co
    # Where the film stands at 17.5 s, then at 24: (his right, height, behind him), and how much it looks to its left and up
    sh.light = 'FLAT'; sh.color_type = 'SINGLE'; sh.single_color = (0, 0, 0); sh.background_type = 'VIEWPORT'; sh.background_color = (1, 1, 1); cam.sensor_fit = 'VERTICAL'; cam.angle = math.radians(48.6)
    sc.render.resolution_x, sc.render.resolution_y = 1572, 720
    for name, (r, h, b), left, up in (('17', (1.343, 1.82, 4.176), 23.2, 1.21), ('24', (.539, 1.67, 6.60), .4, 5.7)):
        co.location = bl(V(-r, h, -b)); l, u = math.radians(left), math.radians(up); co.rotation_euler = Vector(bl(V(math.sin(l) * math.cos(u), math.sin(u), math.cos(l) * math.cos(u)))).to_track_quat('-Z', 'Y').to_euler(); sc.render.filepath = f'{OUT}/child-film{name}.png'; bpy.ops.render.render(write_still=True)
    sh.light = 'STUDIO'; sh.color_type = 'OBJECT'; sh.show_cavity = True; sh.show_shadows = True; sh.background_color = (.35, .38, .45); cam.angle = math.radians(24); sc.render.resolution_x, sc.render.resolution_y = 520, 900
    for i, a in enumerate((0, 20, 75, 180)):
        a = math.radians(a); c = Vector(bl(V(0, .74, 0))); co.location = c + Vector(bl(V(-math.sin(a) * 3.7, .35, -math.cos(a) * 3.7))); co.rotation_euler = (c - co.location).to_track_quat('-Z', 'Y').to_euler(); sc.render.filepath = f'{OUT}/child-{i}.png'; bpy.ops.render.render(write_still=True)
    # His head: from the film, from straight behind, from his left
    cam.angle = math.radians(7.); sc.render.resolution_x, sc.render.resolution_y = 620, 620
    for i, at in enumerate((V(-1.343, 1.82, -4.176), V(-.2, 1.6, -4.3), V(3.2, 1.5, -2.9))):
        c = Vector(bl(V(0, 1.27, .02))); co.location = bl(at); co.rotation_euler = (c - co.location).to_track_quat('-Z', 'Y').to_euler(); sc.render.filepath = f'{OUT}/child-head{i}.png'; bpy.ops.render.render(write_still=True)


{'body': the_body, 'clothes': the_clothes, 'hair': the_hair, 'see': lambda: None}[STAGE]()
see(*(MORE if STAGE == 'see' else ()))
