"""
Whoever comes before the giant, seen from behind: the body, in the two poses of the film. Leaning
forward, turned to their right, the left hand on the hilt; the right one at the chin, then hanging.

    ../emperor/bl.sh ../visitor/body.py        (writes $PALAIS_WORK/visitor/out/body.npz and body-*.png)

Metres, Blender axes; he faces -y. Only what no cloth hides is kept: head, neck and the right hand.
"""
import bpy, bmesh, sys, os, math
import numpy as np
from mathutils import Vector, Matrix
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'emperor'))
from common import Rig, two_bone, rot_between, turn, smooth, lerp
from bl_ext.user_default.mpfb.services.humanservice import HumanService
from bl_ext.user_default.mpfb.services.targetservice import TargetService
OUT = os.path.join(os.environ['PALAIS_WORK'], 'visitor', 'out')

for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
body = HumanService.create_human(macro_detail_dict=dict(gender=1., age=.52, muscle=.78, weight=.52, proportions=.85, height=.66, cupsize=.5, firmness=.5, race=dict(asian=1., caucasian=0., african=0.)))
for n, w in {'head-rectangular': .3, 'l-cheek-bones-incr': .3, 'r-cheek-bones-incr': .3, 'chin-prominent-incr': .35, 'nose-scale-depth-incr': .35, 'nose-hump-incr': .2, 'chin-jaw-drop-incr': .1}.items():
    p = TargetService.target_full_path(n)
    if p: TargetService.load_target(body, p, weight=w, name=n)
HumanService.add_builtin_rig(body, 'game_engine')
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE'); bpy.context.view_layer.update()
rig = Rig(arm); H = rig.head
rx = lambda a: Matrix.Rotation(a, 3, 'X')
ry = lambda a: Matrix.Rotation(a, 3, 'Y')
mix = lambda A, B, t: A.to_quaternion().slerp(B.to_quaternion(), t).to_matrix()

def pose(raised):
    """Every bone's rotation and place. A negative yaw turns him to his right."""
    P, R = {}, {}
    hip = (H['thigh_l'] + H['thigh_r']) / 2; lean = .18
    Rp, Rc = turn(-.12) @ ry(.03) @ rx(.04), turn(-.34) @ ry(-.05) @ rx(lean)
    Rh = turn(-.75) @ rx(.16)
    R['Root'] = Matrix.Identity(3); R['pelvis'] = Rp
    R['spine_01'] = mix(Rp, Rc, .35); R['spine_02'] = mix(Rp, Rc, .7); R['spine_03'] = Rc
    R['neck_01'] = mix(Rc, Rh, .45) @ rx(.12); R['head'] = Rh
    P['Root'] = Vector((0, 0, 0)); P['pelvis'] = Vector((0, 0, hip.z - .018)) + Rp @ (H['pelvis'] - hip)
    def follow(n):
        q = rig.parent[n]; P[n] = P[q] + R[q] @ (H[n] - H[q])
    for n in ('spine_01', 'spine_02', 'spine_03', 'neck_01', 'head', 'thigh_l', 'thigh_r', 'clavicle_l', 'clavicle_r'): follow(n)
    for sfx, d in (('_l', 1), ('_r', -1)):
        # One foot before the other
        l1, l2 = (H['calf' + sfx] - H['thigh' + sfx]).length, (H['foot' + sfx] - H['calf' + sfx]).length
        ankle = Vector((d * .115, .10 if d > 0 else -.10, H['foot' + sfx].z)); fp = Vector((0, -1, 0)); pole = turn(-.1 + d * .2) @ fp
        knee, ankle = two_bone(P['thigh' + sfx], ankle, l1, l2, pole)
        R['thigh' + sfx] = rot_between(H['calf' + sfx] - H['thigh' + sfx], fp, knee - P['thigh' + sfx], pole); R['calf' + sfx] = rot_between(H['foot' + sfx] - H['calf' + sfx], fp, ankle - knee, pole)
        P['calf' + sfx] = knee; P['foot' + sfx] = ankle; R['foot' + sfx] = turn(-.1 + d * .25); R['ball' + sfx] = R['foot' + sfx]; follow('ball' + sfx)
        # Arms
        up = raised and d < 0
        R['clavicle' + sfx] = Rc @ ry(d * (-.10 if up else .05)); follow('upperarm' + sfx)
        # What is worn makes his right shoulder wider than it is
        if d < 0: P['upperarm_r'] = P['upperarm_r'] + Rc @ Vector((-.012 if raised else -.022, 0, 0))
        sh = P['upperarm' + sfx]; L1, L2 = (H['lowerarm' + sfx] - H['upperarm' + sfx]).length, (H['hand' + sfx] - H['lowerarm' + sfx]).length
        chin = P['head'] + Rh @ Vector((0, -.085, -.035))
        # Folded close against the chest; or along the body; the other one under the cloak, on the hilt
        if up: hand, pole_a = chin + Rc @ Vector((-.07, -.07, -.085)), Vector((-.15, -.3, -1))
        elif d < 0: hand, pole_a = sh + turn(-.34) @ Vector((-.072, -.105, -(L1 + L2) * .90)), turn(-.34) @ Vector((-.5, 1, 0))
        else: hand, pole_a = P['spine_01'] + Rp @ Vector((.175, -.16, -.01)), Vector((.5, .9, -.3))
        elbow, hand = two_bone(sh, hand, L1, L2, pole_a)
        u0, v0, back = H['lowerarm' + sfx] - H['upperarm' + sfx], H['hand' + sfx] - H['lowerarm' + sfx], Vector((0, 1, 0))
        R['upperarm' + sfx] = rot_between(u0, back, elbow - sh, pole_a); P['lowerarm' + sfx] = elbow; P['hand' + sfx] = hand
        h0 = (H['middle_01' + sfx] - H['hand' + sfx]).normalized(); across = (H['index_01' + sfx] - H['pinky_01' + sfx]).normalized()
        n0 = h0.cross(across).normalized() * d
        if n0.z < 0: n0 = -n0
        # Where the fingers point, and where the back of the hand looks
        if up: hd, nn = Rc @ Vector((.15, -.20, .95)), Rc @ Vector((-.55, -.70, .10))
        elif d < 0: hd, nn = turn(-.34) @ Vector((.02, -.22, -1)), turn(-.34) @ Vector((-1, -.25, .0))
        else: hd, nn = Rp @ Vector((-.35, -1, -.2)), Rp @ Vector((.5, -.3, 1))
        R['hand' + sfx] = rot_between(h0, n0, hd.normalized(), nn)
        R['lowerarm' + sfx] = mix(rot_between(v0, back, hand - elbow, pole_a), rot_between(v0, n0, hand - elbow, nn), .55)
        axis = h0.cross(n0).normalized(); curl = {'index': (.55, .9, .5), 'middle': (.8, 1.1, .6), 'ring': (.95, 1.2, .6), 'pinky': (1.05, 1.2, .6), 'thumb': (.2, .35, .3)} if up else {'index': (1.15, 1.45, .8), 'middle': (1.22, 1.5, .8), 'ring': (1.25, 1.5, .85), 'pinky': (1.45, 1.6, .9), 'thumb': (.2, .5, .6)}
        for name, c in curl.items():
            prev = R['hand' + sfx]
            for j in (1, 2, 3):
                n = f'{name}_0{j}{sfx}'
                bend = Matrix.Rotation(-c[j - 1], 3, axis)
                if name == 'thumb': bend = Matrix.Rotation(-c[j - 1] * .35, 3, axis) @ Matrix.Rotation(-c[j - 1], 3, n0)
                prev = prev @ bend; R[n] = prev; follow(n)
        if d < 0 and not raised:
            # Fist closed: the thumb lies across the fingers
            goal = P['middle_02_r'].lerp(P['middle_03_r'], .3) + (R['hand_r'] @ -n0) * .010; tip = P['thumb_03_r'] + R['thumb_03_r'] @ (rig.tail['thumb_03_r'] - H['thumb_03_r'])
            q = (tip - P['thumb_01_r']).rotation_difference(goal - P['thumb_01_r']).to_matrix()
            for j in (1, 2, 3): n = f'thumb_0{j}_r'; R[n] = q @ R[n]; follow(n)
    for n in rig.order:
        if n not in R: q = rig.parent[n]; R[n] = R[q]; follow(n)
    return P, R

sc = bpy.context.scene; out = {}
gn = {g.index: g.name for g in body.vertex_groups}
for f, (name, raised) in enumerate((('raised', True), ('lowered', False)), 1):
    P, R = pose(raised); rig.apply(P, R, f); sc.frame_set(f); bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(body.evaluated_get(bpy.context.evaluated_depsgraph_get())); me.transform(body.matrix_world)
    co = np.array([v.co[:] for v in me.vertices])
    w = {k: np.zeros(len(co)) for k in ('head', 'neck', 'hand')}
    for v in me.vertices:
        for g in v.groups:
            n = gn[g.group]
            if n == 'head': w['head'][v.index] += g.weight
            elif n == 'neck_01' or n in ('spine_03', 'clavicle_l', 'clavicle_r') and v.co.z > P['neck_01'].z - .03: w['neck'][v.index] += g.weight
            elif n in ('hand_r', 'lowerarm_r') or n.endswith('_r') and n[:-5] in ('thumb', 'index', 'middle', 'ring', 'pinky'): w['hand'][v.index] += g.weight
    F = [tuple(p.vertices) for p in me.polygons]
    # The biggest shell only: no teeth, no inside of the mouth
    link = np.arange(len(co))
    def root(i):
        while link[i] != i: link[i] = link[link[i]]; i = link[i]
        return i
    for p in F:
        for a in p[1:]: link[root(p[0])] = root(a)
    roots = np.array([root(i) for i in range(len(co))]); big = np.bincount(roots).argmax()
    def cut(mask):
        keep = [p for p in F if roots[p[0]] == big and all(mask[i] for i in p)]; ids = sorted({i for p in keep for i in p}); at = {i: k for k, i in enumerate(ids)}
        return co[ids], np.array([(at[p[0]], at[p[i]], at[p[i + 1]]) for p in keep for i in range(1, len(p) - 1)])
    # The hand, and five centimetres of wrist that go into the bracer
    wrist = np.array(P['hand_r']); arm_ = np.array((P['hand_r'] - P['lowerarm_r']).normalized())
    parts = {'hand': cut((w['hand'] > .5) & ((co - wrist) @ arm_ > -.05))}
    if not raised: parts['head'] = cut(w['head'] + w['neck'] > .4)
    for k, (p, t) in parts.items(): out[f'{name}_{k}_p'], out[f'{name}_{k}_t'] = p, t; print(name, k, len(p), len(t), np.round(p.min(0), 3), np.round(p.max(0), 3))
    for n in P: out[f'{name}_at_{n}'] = np.array(P[n]); out[f'{name}_turn_{n}'] = np.array(R[n])
    print(name, {n: [round(x, 2) for x in P[n]] for n in ('head', 'neck_01', 'spine_03', 'upperarm_r', 'lowerarm_r', 'hand_r', 'upperarm_l', 'lowerarm_l', 'hand_l', 'thigh_l', 'calf_l', 'foot_l')}, 'top', round(co[:, 2][w['head'] > .5].max(), 3))
np.savez_compressed(OUT + '/body.npz', **out)

# A look at it, from behind
sc.render.engine = 'BLENDER_WORKBENCH'; sc.display.shading.light = 'STUDIO'; sc.display.shading.show_cavity = True; sc.render.resolution_x = 420; sc.render.resolution_y = 560
cam = bpy.data.cameras.new('c'); cam.lens = 60; co_ = bpy.data.objects.new('c', cam); sc.collection.objects.link(co_); sc.camera = co_
i = 0
for f in (1, 2):
    sc.frame_set(f)
    for ang in (180, 215, 250):
        a = math.radians(ang); c = Vector((0, 0, .95)); co_.location = c + Vector((math.sin(a) * 3.6, -math.cos(a) * 3.6, .5)); co_.rotation_euler = (c - co_.location).to_track_quat('-Z', 'Y').to_euler()
        sc.render.filepath = f'{OUT}/body-{i}.png'; bpy.ops.render.render(write_still=True); i += 1
