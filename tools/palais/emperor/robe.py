"""The robe: cut, put on, and simulated from the fitting to the throne. Args: quality(0..2) last_second out_name"""
import bpy, bmesh, sys, math, time, numpy as np
import os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from mathutils.bvhtree import BVHTree
argv = sys.argv[sys.argv.index('--') + 1:]
Q = int(argv[0]); LAST = float(argv[1]); OUT = argv[2]
OPT = dict(a.split('=') for a in argv[3:])
opt = lambda k, d: float(OPT.get(k, d))
bpy.ops.wm.open_mainfile(filepath=S + '/out/body.blend')
sc = bpy.context.scene
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
body = next(o for o in bpy.data.objects if o.type == 'MESH')
rig = Rig(arm)
Hd = rig.head

# ── Who the cloth touches: a light copy of the body, in boots ──
def collider(o, dist, fric):
    m = o.modifiers.new('hit', 'COLLISION')
    o.collision.thickness_outer = dist; o.collision.thickness_inner = .04; o.collision.cloth_friction = fric; o.collision.damping = .4
    o.collision.use_culling = True; o.collision.use_normal = False
deps = bpy.context.evaluated_depsgraph_get()
arm.data.pose_position = 'REST'; bpy.context.view_layer.update()
me = bpy.data.meshes.new_from_object(body.evaluated_get(bpy.context.evaluated_depsgraph_get()))
arm.data.pose_position = 'POSE'
hit = bpy.data.objects.new('hit', me); sc.collection.objects.link(hit); hit.matrix_world = body.matrix_world
for g in body.vertex_groups: hit.vertex_groups.new(name=g.name) if g.name not in hit.vertex_groups else None
me.update()
z_boot = .30
for v in me.vertices:
    if v.co.z < z_boot:
        v.co += v.normal * .013
        v.co.z = max(v.co.z, .0)
# Without hands, and without legs above the boots: an invisible underskirt replaces them
names = [g.name for g in hit.vertex_groups]
def main(v): return names[max(v.groups, key=lambda g: g.weight).group] if v.groups else ''
bm = bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table()
RIGN = set(rig.head)
def bone_of(v):
    w = [(g.weight, names[g.group]) for g in v.groups if names[g.group] in RIGN]
    return max(w)[1] if w else ''
kill = [v.index for v in me.vertices if (lambda n: n[:-2] in ('hand', 'index_01', 'index_02', 'index_03', 'middle_01', 'middle_02', 'middle_03', 'ring_01', 'ring_02', 'ring_03', 'pinky_01', 'pinky_02', 'pinky_03', 'thumb_01', 'thumb_02', 'thumb_03') or (n[:-2] in ('calf', 'thigh') and .24 < v.co.z < .84))(bone_of(v))]
bmesh.ops.delete(bm, geom=[bm.verts[i] for i in kill], context='VERTS'); bm.to_mesh(me); bm.free()
dm = hit.modifiers.new('few', 'DECIMATE'); dm.ratio = .22
bpy.context.view_layer.objects.active = hit
for o in bpy.context.selected_objects: o.select_set(False)
hit.select_set(True); bpy.ops.object.modifier_apply(modifier='few')
am = hit.modifiers.new('arm', 'ARMATURE'); am.object = arm
collider(hit, .008, opt('fbody', .6))
print('collider', len(hit.data.vertices), 'verts')
import struct
RT, RP = 22, 14
def under(P):
    out = []
    for i in range(RT + 1):
        t = i / RT * 2
        cs_ = []
        for sfx in ('_l', '_r'):
            a, b, c = P['thigh' + sfx], P['calf' + sfx], P['foot' + sfx]
            # rounded at the knee
            p = a.lerp(b, t) if t <= 1 else b.lerp(c, t - 1)
            u = 1 - min(1, abs(t - 1) / .22)
            if u > 0: p = p.lerp((a.lerp(b, .82) + b.lerp(c, .18)) / 2, .35 * u * u)
            cs_.append(p)
        l, r_ = cs_
        d1 = ((P['calf_l'] - P['thigh_l']) + (P['calf_r'] - P['thigh_r'])).normalized(); d2 = ((P['foot_l'] - P['calf_l']) + (P['foot_r'] - P['calf_r'])).normalized()
        T_ = d1.lerp(d2, smooth(t, .78, 1.22)).normalized()
        A_ = (l - r_); A_ = (A_ - T_ * A_.dot(T_)).normalized(); N_ = T_.cross(A_).normalized()
        r = float(np.interp(t, [0, .5, 1, 1.4, 2], [.092, .092, .074, .066, .060]))
        for c, base in ((l, -90), (r_, 90)):
            for j in range(RP):
                f = math.radians(base + 180 * j / (RP - 1)); out.append(c + (A_ * math.cos(f) + N_ * math.sin(f)) * r)
    return out
n1 = 2 * RP
us = bpy.data.meshes.new('under')
cache = [[tuple(v) for v in under(rig.solve(second(f), 1 - smooth(f, 6, 40))[0])] for f in range(1, FRAMES + 1)]
us.from_pydata(cache[0], [], [(i * n1 + j, i * n1 + (j + 1) % n1, (i + 1) * n1 + (j + 1) % n1, (i + 1) * n1 + j) for i in range(RT) for j in range(n1)])
us.update()
ub = bmesh.new(); ub.from_mesh(us)
co_ = ub.faces[:] ; ub.faces.ensure_lookup_table()
fc = ub.faces[len(ub.faces) // 2]; ctr = sum((v.co for v in ub.verts), Vector()) / len(ub.verts)
flip = fc.normal.dot(fc.calc_center_median() - ctr) < 0
if flip: bmesh.ops.reverse_faces(ub, faces=ub.faces)
ub.to_mesh(us); ub.free()
uo = bpy.data.objects.new('under', us); sc.collection.objects.link(uo)
with open(S + f'/out/{OUT}-under.pc2', 'wb') as fh:
    fh.write(struct.pack('<12siiffi', b'POINTCACHE2\0', 1, len(us.vertices), 1., 1., FRAMES)); fh.write(np.array(cache, np.float32).tobytes())
mc = uo.modifiers.new('cache', 'MESH_CACHE'); mc.cache_format = 'PC2'; mc.filepath = S + f'/out/{OUT}-under.pc2'; mc.frame_start = 1; mc.forward_axis = 'POS_Y'; mc.up_axis = 'POS_Z'
collider(uo, .014, opt('fleg', .3))
body.hide_render = body.hide_viewport = True

def box(x, y0, y1, z0, z1, r):
    bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.object
    o.scale = (x, y1 - y0, z1 - z0); o.location = (0, (y0 + y1) / 2, (z0 + z1) / 2)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    if r: b = o.modifiers.new('b', 'BEVEL'); b.width = r; b.segments = 3; bpy.ops.object.modifier_apply(modifier='b')
    collider(o, .008, 6.); return o
if THRONE:
    box(1.7, -SEAT_FRONT, -CUSHION_BACK, .30, SEAT_TOP, .04)
    box(2.0, -.44, .5, -.05, .10, .01)
    box(1.95, -.375, .5, .05, .34, .01)
bpy.ops.mesh.primitive_plane_add(size=16); floor = bpy.context.object; collider(floor, .006, opt('ffloor', 2.))

# ── The cut ──
NC = [30, 38, 56][Q]; K = [13, 16, 24][Q]; NB = [44, 54, 80][Q]; NS = [18, 21, 32][Q]
ARM = .255; END = .755; TAN = math.tan(SLOPE); TOP = 1.485; PIT = TOP - .33; HEM = .07; WAIST = 1.075
def prof(z, pts): return float(np.interp(-z, [-p[0] for p in pts], [p[1] for p in pts]))
A = [(TOP, .265), (PIT, .255), (WAIST, .235), (.92, .30), (.5, .415), (0, .53)]
Bf = [(TOP, .165), (PIT, .175), (WAIST, .165), (.92, .225), (.5, .32), (0, .42)]
verts, index = [], {}
def V_(key, co):
    if key not in index: index[key] = len(verts); verts.append(co)
    return index[key]
def ztop(x, side):
    ax = abs(x)
    base = TOP + .030 * (1 - smooth(ax, .06, .16)) - .050 * smooth(ax, .10, .265)
    if ax < .088:
        c = math.sqrt(1 - (ax / .088) ** 2)
        return base - (.125 if side == 0 else -.004) * c
    return base - drop(x)
def drop(x): return max(0, abs(x) - .20) * TAN
def neck_y(x): return .078 * math.sqrt(max(0, 1 - (x / .088) ** 2))
ARML = (Hd['lowerarm_l'] - Hd['upperarm_l']).length + (Hd['hand_l'] - Hd['lowerarm_l']).length
S0 = Vector((prof(TOP, A), 0, ztop(prof(TOP, A), 0)))          # top of the armhole
SLEN = Hd['upperarm_l'].x / math.cos(SLOPE) - .255 / math.cos(SLOPE) + ARML + opt('past', .06)
def sleeve(t):
    H = lerp(S0.z - PIT, opt('drop', .70), smooth(t, 0, .85)) - .04 * smooth(t, .92, 1)
    return H, lerp(.085, .06, t)
def lens(z, zt, H, D):
    q = (zt - z) / H * 2 - 1
    return D * math.sqrt(max(0, 1 - q * q))
faces, uvs, mats = [], [], []
rows = K + NB
def zrow(k, zt):
    return lerp(zt, PIT, k / K) if k <= K else lerp(PIT, HEM, ((k - K) / NB) ** 1.0)
def body_v(i, k, side):
    s = i / NC * 2 - 1
    x0 = math.sin(s * math.pi / 2)
    a0 = prof(TOP, A)
    edge = i in (0, NC)
    if k >= K:
        z = zrow(k, 0); a = prof(z, A); b = prof(z, Bf)
        key = ('b', i, k, 0 if edge else side)
        pl = 1 + .035 * smooth(WAIST - z, -.02, .5) * math.cos(s * math.pi * 9)
        return V_(key, (a * x0 * pl, (-1 if side == 0 else 1) * b * math.cos(s * math.pi / 2) * pl, z))
    x = lerp(a0, prof(PIT, A), k / K) * x0
    zt = ztop(x, side); z = zrow(k, zt)
    d = zt - z
    ramp = math.sqrt(1 - (1 - min(d / .15, 1)) ** 2)
    y = prof(z, Bf) * max(0, math.cos(s * math.pi / 2)) ** .8 * ramp
    H, D = sleeve(0)
    y = max(y, lens(TOP - H * k / K, TOP, H, D) if abs(x0) > .5 else 0, neck_y(x))
    merged = k == 0 and abs(x) >= .088
    if merged: y = 0
    return V_(('b', i, k, 0 if merged else side), (x, (-1 if side == 0 else 1) * y, z))
def a_arm(k): return prof(TOP, A)
def sleeve_v(d, j, k, side):
    if j == 0: return body_v(NC if d > 0 else 0, k, side)
    t = j / NS; H, D = sleeve(t)
    f = SLOPE * smooth(t, 0, .5); h = H * k / K
    x = S0.x + t * SLEN * math.cos(SLOPE) - h * math.sin(f)
    z = S0.z - t * SLEN * math.sin(SLOPE) - h * math.cos(f)
    y = lens(TOP - h, TOP, H, D)
    m = k in (0, K)
    return V_(('s', d, j, k, 0 if m else side), (d * x, 0 if m else (-1 if side == 0 else 1) * y, z))
def quad(ids, uv, m, flip):
    if len(set(ids)) < 3: return
    if flip: ids, uv = ids[::-1], uv[::-1]
    seen, I, U = set(), [], []
    for q, w in zip(ids, uv):
        if q not in seen: seen.add(q); I.append(q); U.append(w)
    faces.append(I); uvs.append(U); mats.append(m)
Ltot = TOP - HEM
def buv(i, k, side):
    s = i / NC * 2 - 1
    x = prof(TOP, A) * math.sin(s * math.pi / 2)
    z = zrow(k, ztop(x, side)) if k < K else zrow(k, 0)
    u = .5 + s * .25 if side == 0 else (1 - s * .25) % 1.0 if s != 0 else None
    return (u, (z - HEM) / Ltot)
for side in (0, 1):
    for i in range(NC):
        for k in range(rows):
            c = [(i, k), (i, k + 1), (i + 1, k + 1), (i + 1, k)]
            uv = []
            for (a, b) in c:
                s = a / NC * 2 - 1; mid = (i + .5) / NC * 2 - 1
                if side == 0: u = .5 + s * .25
                else: u = (1 - s * .25) if mid > 0 else (0 - s * .25)
                uv.append((u, buv(a, b, side)[1]))
            quad([body_v(a, b, side) for a, b in c], uv, 0, side == 1)
    for d in (-1, 1):
        for j in range(NS):
            for k in range(K):
                c = [(j, k), (j, k + 1), (j + 1, k + 1), (j + 1, k)]
                uv = [((b / K * .5) if side == 0 else 1 - b / K * .5, a / NS) for a, b in c]
                quad([sleeve_v(d, a, b, side) for a, b in c], uv, 1 if d < 0 else 2, (side == 1) ^ (d < 0))
JC = round((SLEN - opt('past', .06) - .03) / SLEN * NS)
JE = round((Hd['upperarm_l'].x / math.cos(SLOPE) - .255 / math.cos(SLOPE) + (Hd['lowerarm_l'] - Hd['upperarm_l']).length) / SLEN * NS)
print('elbow', JE, 'cuff column', JC, 'of', NS)
print('robe', len(verts), 'verts', len(faces), 'faces')

mesh = bpy.data.meshes.new('robe'); mesh.from_pydata(verts, [], faces); mesh.update()
ul = mesh.uv_layers.new(name='uv')
for p, U, m in zip(mesh.polygons, uvs, mats):
    p.material_index = m; p.use_smooth = True
    for li, w in zip(p.loop_indices, U): ul.data[li].uv = w
robe = bpy.data.objects.new('robe', mesh); sc.collection.objects.link(robe)

# Rest position to the fitting pose is one rigid move for the whole robe; then push it clear of the body
sc.frame_set(1)
deps = bpy.context.evaluated_depsgraph_get()
poses = [rig.solve(second(f), 1 - smooth(f, 6, 40)) for f in range(1, FRAMES + 1)]
def bone(f, n):
    P, R, _ = poses[f - 1]; m = R[n].to_4x4(); m.translation = P[n]
    return m @ Matrix.Translation(-Hd[n])
M1 = bone(1, 'spine_02')
bvh = BVHTree.FromObject(hit, deps)
X = [M1 @ v.co for v in mesh.vertices]
moved = 0
for it in range(3):
    for i, w in enumerate(X):
        co, n, _, dist = bvh.find_nearest(w)
        if (w - co).dot(n) < .014 and dist < .09: X[i] = co + n * .016; moved += 1
print('pushed out', moved)
for v, w in zip(mesh.vertices, X): v.co = w
mesh.update()

# Belt, collar and cuffs are held; the belt gathers the cloth while he puts it on
zs = [zrow(k, 0) for k in range(K, rows + 1)]
kb = K + int(np.argmin([abs(z - WAIST) for z in zs]))
M1i = M1.inverted()
# outline of the waist, measured on the body
wc = Vector((0, .01, WAIST)); NA = 72; waist = []
for q in range(NA):
    th = q / NA * 2 * math.pi; best = 0
    for dz in (-.05, -.025, 0, .025, .05):
        d = (M1.to_3x3() @ Vector((math.sin(th), -math.cos(th), 0)))
        o = M1 @ (wc + Vector((0, 0, dz)))
        h = bvh.ray_cast(o + d * .5, -d)
        if h[0]: best = max(best, .5 - h[3])
    waist.append(best or .15)
waist = [max(waist[(q + j) % NA] for j in range(-3, 4)) for q in range(NA)]
waist = [sum(waist[(q + j) % NA] for j in range(-5, 6)) / 11 for q in range(NA)]
print('waist', round(max(waist), 3), round(min(waist), 3))
def girth(th):
    q = (th / (2 * math.pi) * NA) % NA; i = int(q); return lerp(waist[i], waist[(i + 1) % NA], q - i)
held = {}
for (kd, *rest), vi in index.items():
    if kd == 'b':
        i, k, side = rest
        if abs(k - kb) <= [1, 1, 2][Q]:
            co = M1i @ X[vi]; th = math.atan2(co.x, -(co.y - wc.y))
            r = girth(th) + .016 + .009 * math.cos(th * [13, 21, 29][Q])
            held[vi] = ('belt', co, Vector((math.sin(th) * r, wc.y - math.cos(th) * r, co.z)))
        elif k <= 1 and (abs((M1i @ X[vi]).x) < .16 or (k == 0 and abs((M1i @ X[vi]).x) < .23)):
            held[vi] = ('neck', M1i @ X[vi])
    else:
        d, j, k, side = rest
        jc = JC
        if -1 <= j - jc <= 0 and k <= [1, 2, 3][Q]:
            held[vi] = ('cuff', '_l' if d > 0 else '_r', d, (j - jc), k * (-1 if side == 0 else 1), X[vi].copy())
        elif j == JE and k <= [1, 1, 2][Q]:
            held[vi] = ('elbow', '_l' if d > 0 else '_r', d, 0, k * (-1 if side == 0 else 1), X[vi].copy())
pin = robe.vertex_groups.new(name='pin'); pin.add(list(held), 1, 'REPLACE')
pc = np.tile(np.array([tuple(w) for w in X], np.float32)[None], (FRAMES, 1, 1))
dj = SLEN / NS
for f in range(1, FRAMES + 1):
    P_, R_, info = poses[f - 1]
    Mb, Mn = bone(f, 'spine_01'), bone(f, 'spine_03'); g = smooth(f, 2, 26)
    for vi, h in held.items():
        if h[0] == 'belt': w = Mb @ h[1].lerp(h[2], g)
        elif h[0] == 'neck': w = Mn @ h[1]
        elif h[0] == 'elbow':
            _, sfx, d, a_, b_, w0 = h
            el, sh_, wr = P_['lowerarm' + sfx], P_['upperarm' + sfx], P_['hand' + sfx]
            ax = ((el - sh_).normalized() + (wr - el).normalized()).normalized()
            top = R_['spine_03'] @ Vector((d * .85, .25, .55)); top = (top - ax * top.dot(ax)).normalized(); sd = ax.cross(top)
            if sd.dot(R_['spine_03'] @ Vector((0, -1, 0))) < 0: sd = -sd
            ang = -b_ / [1, 1, 2][Q] * .8
            w = el + (top * math.cos(ang) + sd * math.sin(ang)) * .062
            w = w0.lerp(w, smooth(f, 1, 30))
        else:
            _, sfx, d, a_, b_, w0 = h
            wr, el = P_['hand' + sfx], P_['lowerarm' + sfx]
            ax = (wr - el).normalized(); up = Vector((0, 0, 1)); up = (up - ax * up.dot(ax)).normalized(); sd = ax.cross(up) * 1.0
            sd = sd * -d         # the front of the sleeve, arms spread; it turns with the forearm, or the sleeve would stay twisted
            ang = -b_ / [1, 2, 3][Q] * 1.15
            w = wr - ax * .035 + ax * a_ * dj + (up * math.cos(ang) + sd * math.sin(ang)) * .040
            w = w0.lerp(w, smooth(f, 1, 16))
        pc[f - 1, vi] = tuple(w)
def pc2(path, arr):
    with open(path, 'wb') as fh:
        fh.write(struct.pack('<12siiffi', b'POINTCACHE2\0', 1, arr.shape[1], 1., 1., arr.shape[0])); fh.write(arr.astype(np.float32).tobytes())
pc2(f'{S}/out/{OUT}-pins.pc2', pc)
mc = robe.modifiers.new('pins', 'MESH_CACHE'); mc.cache_format = 'PC2'; mc.filepath = f'{S}/out/{OUT}-pins.pc2'; mc.frame_start = 1; mc.forward_axis = 'POS_Y'; mc.up_axis = 'POS_Z'

cm = robe.modifiers.new('cloth', 'CLOTH'); c = cm.settings
c.quality = int(opt('steps', [8, 11, 12][Q])); c.mass = opt('mass', .35)
c.tension_stiffness = c.compression_stiffness = opt('tension', 25)
c.shear_stiffness = opt('shear', 8); c.bending_stiffness = opt('bend', 8)
c.tension_damping = c.compression_damping = 8; c.shear_damping = 5; c.bending_damping = opt('bdamp', 1.)
c.air_damping = opt('air', 1.2)
c.vertex_group_mass = 'pin'; c.pin_stiffness = 1
cs = cm.collision_settings
cs.collision_quality = int(opt('cq', 3)); cs.distance_min = .006; cs.use_collision = True
cs.use_self_collision = bool(opt('self', 1)); cs.self_distance_min = .006; cs.self_friction = opt('sfric', 3)
cm.point_cache.frame_start = 1; cm.point_cache.frame_end = FRAMES

last = PRE + round(LAST * FPS); last = min(last, FRAMES)
P = np.zeros((last, len(mesh.vertices), 3), np.float32); t0 = time.time()
for f in range(1, last + 1):
    sc.frame_set(f)
    e = robe.evaluated_get(bpy.context.evaluated_depsgraph_get()); m = e.to_mesh()
    a = np.empty(len(m.vertices) * 3, np.float32); m.vertices.foreach_get('co', a); P[f - 1] = a.reshape(-1, 3); e.to_mesh_clear()
    if f % 30 == 0: print('frame', f, 'of', last, round(time.time() - t0), 's', 'span', np.round(np.ptp(P[f-1], axis=0), 2), flush=True)
np.save(f'{S}/out/{OUT}.npy', P)
bpy.data.objects.remove(floor)
# Keep the mesh (topology, uv, materials) and the scene; the motion is in the .npy
robe.modifiers.clear()
bpy.ops.wm.save_as_mainfile(filepath=f'{S}/out/{OUT}.blend')
print('done in', round(time.time() - t0), 's')
