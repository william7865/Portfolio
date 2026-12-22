"""The head: skin baked to its own texture, hair strand by strand, eyelids that close. Args: preview(0/1) bake(0/1)"""
import bpy, bmesh, sys, math, random, time, numpy as np
import os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from mathutils.bvhtree import BVHTree
from mathutils import noise
argv = sys.argv[sys.argv.index('--') + 1:]; PREVIEW, BAKE = int(argv[0]), int(argv[1])
bpy.ops.wm.open_mainfile(filepath=S + '/out/body.blend')
from bl_ext.user_default.mpfb.services.humanservice import HumanService
from bl_ext.user_default.mpfb.services.targetservice import TargetService
import bl_ext.user_default.mpfb as mp, os
UNITS = os.path.dirname(mp.__file__) + '/data/targets/expression/units/asian/'
sc = bpy.context.scene; body = next(o for o in bpy.data.objects if o.type == 'MESH' and o.vertex_groups.get('hand_l'))
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE'); arm.data.pose_position = 'REST'
sc.frame_set(1)
for n in ('eye-left-closure', 'eye-right-closure'): TargetService.load_target(body, UNITS + n + '.target.gz', weight=0, name=n)
kb = body.data.shape_keys.key_blocks
print('keys', [k.name for k in kb if 'eye' in k.name])
for k in kb:
    if 'eye-height2' in k.name: k.value = 0
    if 'eyefold' in k.name: k.value *= .4
def ev():
    bpy.context.view_layer.update()
    m = bpy.data.meshes.new_from_object(body.evaluated_get(bpy.context.evaluated_depsgraph_get())); m.transform(body.matrix_world); return m
for n in ('eye-left-closure', 'eye-right-closure'): kb[n].slider_max = 1; kb[n].value = 1
shut = ev(); shut_co = np.array([v.co[:] for v in shut.vertices])
for n in ('eye-left-closure', 'eye-right-closure'): kb[n].value = 0
me = ev(); me.name = 'head'
gn = [g.name for g in body.vertex_groups]
groups = {}
for v in me.vertices:
    for g in v.groups:
        if g.weight > .3: groups.setdefault(gn[g.group], []).append(v.index)
co = np.array([v.co[:] for v in me.vertices])
if BAKE < 0: print(sorted(groups)); 
lips = co[groups['lips']] if 'lips' in groups else None
eyes_obj = HumanService.add_mhclo_asset(DATA + '/eyes/high-poly/high-poly.mhclo', body, asset_type='Eyes', subdiv_levels=0, material_type='MAKESKIN', set_up_rigging=False)
bpy.context.view_layer.update()
em = bpy.data.meshes.new_from_object(eyes_obj.evaluated_get(bpy.context.evaluated_depsgraph_get())); em.transform(eyes_obj.matrix_world)
ec = np.array([v.co[:] for v in em.vertices])
EYE = {d: Vector(((ec[ec[:, 0] * d > 0].max(0) + ec[ec[:, 0] * d > 0].min(0)) / 2).tolist()) for d in (1, -1)}
eye_r = float(np.ptp(ec[ec[:, 0] > 0][:, 2]) / 2)
face_ = co[(co[:, 2] > 1.45)]
NOSE = Vector(face_[face_[:, 1].argmin()].tolist())
LIP = Vector(((lips.max(0) + lips.min(0)) / 2).tolist()) if lips is not None else NOSE + Vector((0, .02, -.05))
LIPW = float(np.ptp(lips[:, 0]) / 2) if lips is not None else .026
mid = co[(abs(co[:, 0]) < .012) & (co[:, 2] > 1.42) & (co[:, 1] < -.06)]
TOPZ = co[:, 2].max()
front = lambda z: float(co[(abs(co[:, 0]) < .012) & (abs(co[:, 2] - z) < .008)][:, 1].min())
# chin: lowest point still in front
CHIN = min((Vector(p.tolist()) for p in mid if p[1] < LIP.y + .03), key=lambda p: p.z)
print('eye', [round(x, 3) for x in EYE[1]], 'r', round(eye_r, 4), 'nose', [round(x, 3) for x in NOSE], 'lip', [round(x, 3) for x in LIP], round(LIPW, 3), 'chin', [round(x, 3) for x in CHIN], 'top', round(TOPZ, 3))

# ── Keep the head and neck ──
bm = bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table()
orig = bm.verts.layers.int.new('orig')
for v in bm.verts: v[orig] = v.index
bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < 1.44 or (v.co.z < 1.52 and abs(v.co.x) > .088)], context='VERTS')
# drop loose bits (inside of the mouth stays: it is attached)
bm.to_mesh(me); head_orig = [v[orig] for v in bm.verts]; bm.free()
for p in me.polygons: p.use_smooth = True
shut_h = shut_co[head_orig]; open_h = np.array([v.co[:] for v in me.vertices])
blink = shut_h - open_h; bi = np.where(np.linalg.norm(blink, axis=1) > 2e-4)[0]
print('head verts', len(me.vertices), 'faces', len(me.polygons), 'blink verts', len(bi), 'max', round(float(np.linalg.norm(blink, axis=1).max()), 4))
me.materials.clear()
head = bpy.data.objects.new('head', me); sc.collection.objects.link(head)
# Texture space: the face upright, cropped to the head
ul = me.uv_layers[0]; uv = np.empty(len(me.loops) * 2, np.float32); ul.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
sel = uv[:, 0] > .63
U0, V0 = uv[sel].min(0); U1, V1 = uv[sel].max(0); print('uv box', U0, V0, U1, V1)
web = me.uv_layers.new(name='web')
nu = np.stack([(uv[:, 1] - V0) / (V1 - V0), 1 - (uv[:, 0] - U0) / (U1 - U0)], 1)
nu = np.clip(nu * .984 + .008, 0, 1); web.data.foreach_set('uv', nu.astype(np.float32).ravel())
# mirrored? the visitor's left must stay at the left
bvh = BVHTree.FromObject(head, bpy.context.evaluated_depsgraph_get())

# ── Hair ──
random.seed(7)
def surf(p, inside=False):
    c, n, i, d = bvh.find_nearest(p); return c, n
def cast(x, z, y0=-.4):
    h = bvh.ray_cast(Vector((x, y0, z)), Vector((0, 1, 0))); return h[0], h[1]
strands = []      # (kind, points, radius)
def grow(kind, root, n, d0, length, steps, r, gravity=0., cling=0., wave=.0, lift=.0015, pull=None):
    p = root + n * .0002; pts = [p.copy()]; d = d0.normalized(); s = length / steps
    ph = random.random() * 6.28; ax = Vector((1, 0, 0))
    for i in range(steps):
        t = (i + 1) / steps
        d = (d + Vector((0, 0, -1)) * gravity * s * 30).normalized()
        if pull: d = (d + pull(p, t) * s * 30).normalized()
        p = p + d * s
        if wave: p = p + ax * math.sin(ph + t * 7) * wave * s
        c, nn = surf(p); hgt = (p - c).dot(nn); want = lift * (1 + 2 * t)
        if cling:
            p = p.lerp(c + nn * want, cling)
        elif hgt < want: p = c + nn * want
        pts.append(p.copy())
    strands.append((kind, pts, r))
R = random.random
# Eyebrows: straight and full at the nose, rising outward to a point
for d in (1, -1):
    for i in range(300):
        t = R() ** .9; w = (R() + R() - 1) * lerp(.0062, .0018, t ** 1.3) * lerp(.6, 1, smooth(t, 0, .15))
        x = d * lerp(.0135, .0535, t); z = EYE[d].z + .0120 + .0068 * math.sin(t * 1.9) - .0030 * smooth(t, .74, 1) + w
        c, n = cast(x, z)
        if not c: continue
        dr = Vector((d, 0, lerp(.75, .22, smooth(t, 0, .35)) - .75 * smooth(t, .55, 1) - w * 55))
        grow('brow', c, n, dr, lerp(.007, .011, R()) * lerp(1, .8, t), 3, .00024, cling=.85, lift=.0006)
# Moustache: close to the lip, then falling past the corners of the mouth
for d in (1, -1):
    for i in range(210):
        t = R() ** .8; x = d * (.0012 + t * LIPW * .92); z = lerp(LIP.z + .0092, NOSE.z - .0145, R() * lerp(1, .35, t)) - t * t * .0065
        c, n = cast(x, z)
        if not c: continue
        out = smooth(t, .45, 1)
        L = lerp(.013, .072, out ** 1.6) * lerp(.65, 1.1, R())
        grow('beard', c, n, Vector((d * lerp(.9, .75, t), -.06, lerp(-.45, -.8, t))), L, 8, .00033, gravity=.30, cling=lerp(.55, 0, out), wave=.05, lift=.0012,
             pull=lambda p, u, d=d: Vector((-d * .36 * smooth(u, .1, .8), .02, 0)))
# Tuft under the lip, and the long beard drawn to a point
for i in range(60):
    c, n = cast((R() - .5) * .014, LIP.z - .0135 - R() * .006)
    if c: grow('beard', c, n, Vector((0, -.15, -1)), lerp(.010, .018, R()), 4, .0003, cling=.4, lift=.001)
for i in range(620):
    a = (R() + R() - 1); q = R(); x = a * .029; z = lerp(CHIN.z - .002, LIP.z - .021, q * (1 - .75 * abs(a)))
    c, n = cast(x, z)
    if not c: continue
    L = lerp(.150, .035, abs(a) ** .9) * lerp(.35, 1.05, R() ** .6) * lerp(1, .8, q)
    grow('beard', c, n, n * .45 + Vector((a * .10, .05, -1)), L, 9, .00036, gravity=.55, wave=.10, lift=.0015,
         pull=lambda p, u: Vector((-p.x * 8 * u, (CHIN.y - .004 - p.y) * 7 * u, 0)))
# Along the jaw: short, lying on the skin
for d in (1, -1):
    for i in range(300):
        t = R() ** .8
        tgt = Vector((d * lerp(.022, .066, t ** .8), float(np.interp(t, [0, .65, 1], [CHIN.y + .010, -.058, -.070])) + (R() - .5) * .010, float(np.interp(t, [0, .35, .65, 1], [CHIN.z + .003, CHIN.z + .012, CHIN.z + .045, EYE[d].z - .018])) + (R() - .5) * .016))
        dr_ = Vector((d * .75, -.65, -.1)).normalized(); h = bvh.ray_cast(tgt + dr_ * .15, -dr_)
        if not h[0]: continue
        grow('beard', h[0], h[1], Vector((-d * .25, -.3, -1)), lerp(.015, .010, t) * lerp(.7, 1.2, R()), 3, .00026, cling=.8, lift=.0006)
# Hair: from the hairline up and back into the cap
def hairline(p):
    e = EYE[1].z
    return float(np.interp(p.y, [-.125, -.108, -.092, -.078, -.066, -.058, -.050, -.024, -.012, .02, .06], [e + .068, e + .054, e + .034, e + .010, e - .020, e - .010, e + .030, e + .030, e - .018, e - .052, e - .074]))
def ear(p): return abs(p.x) > .070 and -.061 < p.y < -.014 and p.z < EYE[1].z + .027
for i in range(2600):
    a = R() * 2 * math.pi - math.pi
    dirv = Vector((math.sin(a), -math.cos(a), 0)); o = Vector((0, -.045, 0)); z = hairline(o + dirv * .085) + R() ** 1.3 * .055
    h = bvh.ray_cast(o + Vector((0, 0, z)) + dirv * .3, -dirv)
    if not h[0] or ear(h[0]) or h[0].z < hairline(h[0]): continue
    f = math.cos(a)
    grow('hair', h[0], h[1], Vector((0, lerp(.35, .55, abs(math.sin(a))) if f > -.2 else 0, 1)), lerp(.035, .055, R()), 5, .00055, cling=.85, lift=.0012)
print('strands', {k: sum(1 for s in strands if s[0] == k) for k in ('brow', 'beard', 'hair')})

# ── Skin ──
IM = DATA + '/skins/old_asian_male/old_lightskinned_male_diffuse2.png'
mat = bpy.data.materials.new('skin'); mat.use_nodes = True; nt = mat.node_tree; N = nt.nodes; Lk = nt.links; N.clear()
def node(t, **k):
    n = N.new(t)
    for a, b in k.items(): setattr(n, a, b)
    return n
tex = node('ShaderNodeTexImage'); tex.image = bpy.data.images.load(IM); um = node('ShaderNodeUVMap', uv_map=ul.name); Lk.new(um.outputs[0], tex.inputs[0])
# painted by hand, on the vertices: hairline, beard shadow, brow shadow, rosy parts
def paint(name, f):
    a = me.color_attributes.new(name, 'FLOAT_COLOR', 'POINT')
    for v in me.vertices:
        q = clamp(f(v.co, v.normal)); a.data[v.index].color = (q, q, q, 1)
    return node('ShaderNodeVertexColor', layer_name=name)
def g3(p, c, r): return math.exp(-((p.x - c[0]) ** 2 / r[0] ** 2 + (p.y - c[1]) ** 2 / r[1] ** 2 + (p.z - c[2]) ** 2 / r[2] ** 2))
def hairmask(p, n):
    if ear(p): return 0
    z = hairline(p); return smooth(p.z, z - .003, z + .008)
hm = paint('hairline', hairmask)
def beardmask(p, n):
    a = g3(p, (0, CHIN.y, CHIN.z + .008), (.034, .05, .017)) + .8 * g3(p, (0, LIP.y, LIP.z + .013), (.026, .03, .0055))
    a += .5 * smooth(p.z, CHIN.z - .03, CHIN.z) * (1 - smooth(p.z, LIP.z - .01, EYE[1].z - .01)) * smooth(abs(p.x), .045, .062) * (1 - smooth(p.y, -.02, .01))
    return a if p.y < .01 else 0
bmk = paint('beard', beardmask)
def browmask(p, n):
    a = abs(p.x); d = 1 if p.x > 0 else -1; t = (a - .0135) / .04
    if p.y > -.03 or not -.1 < t < 1.1: return 0
    zc = EYE[d].z + .0120 + .0068 * math.sin(clamp(t) * 1.9) - .0030 * smooth(t, .74, 1); h = lerp(.0052, .0022, clamp(t))
    return math.exp(-((p.z - zc) / h) ** 2) * smooth(t, -.1, .08) * (1 - smooth(t, .9, 1.1))
brk = paint('browpaint', browmask)
def lash(p, n):
    d = 1 if p.x > 0 else -1; v = p - EYE[d]; q = v.length / eye_r
    if v.y > -.2 * eye_r: return 0
    return (1 - smooth(q, 1.03, 1.135)) * (1 if v.z > -.12 * eye_r else .32)
lsh = paint('lash', lash)
def socket(p, n): return max(g3(p, (d * .034, EYE[d].y - .012, EYE[d].z + .0085), (.019, .03, .0065)) for d in (1, -1))
sok = paint('socket', socket)
def rosy(p, n): return max(.9 * g3(p, (0, NOSE.y, NOSE.z), (.014, .02, .012)), *[.7 * g3(p, (d * .042, -.09, NOSE.z + .004), (.02, .05, .016)) for d in (1, -1)])
rs = paint('rosy', rosy)
def old(p, n): return max(g3(p, (0, NOSE.y + .02, EYE[1].z + .045), (.035, .05, .018)), *[g3(p, (d * .06, -.08, EYE[1].z), (.014, .04, .014)) for d in (1, -1)])
ol = paint('old', old)
grade = node('ShaderNodeHueSaturation'); grade.inputs['Saturation'].default_value = .80; grade.inputs['Value'].default_value = .84; Lk.new(tex.outputs[0], grade.inputs['Color'])
def mix(a, bcol, fac, mode='MIX', k=1.):
    m = node('ShaderNodeMix', data_type='RGBA', blend_type=mode); mm = node('ShaderNodeMath', operation='MULTIPLY'); mm.inputs[1].default_value = k
    Lk.new(fac, mm.inputs[0]); Lk.new(mm.outputs[0], m.inputs[0]); Lk.new(a, m.inputs[6]); m.inputs[7].default_value = (*bcol, 1); return m.outputs[2]
c = mix(grade.outputs[0], (.62, .16, .09), rs.outputs[0], 'MIX', .16)
c = mix(c, (.055, .036, .028), bmk.outputs[0], 'MIX', .62)
c = mix(c, (.012, .009, .008), hm.outputs[0], 'MIX', .97)
c = mix(c, (.13, .055, .032), sok.outputs[0], 'MIX', .38)
c = mix(c, (.022, .014, .011), brk.outputs[0], 'MIX', .62)
c = mix(c, (.014, .008, .007), lsh.outputs[0], 'MIX', .85)
ao = node('ShaderNodeAmbientOcclusion', samples=16); ao.inputs['Distance'].default_value = .022
aom = node('ShaderNodeMath', operation='POWER'); aom.inputs[1].default_value = 1.3; Lk.new(ao.outputs['AO'], aom.inputs[0])
mul = node('ShaderNodeMix', data_type='RGBA', blend_type='MULTIPLY'); mul.inputs[0].default_value = .75; Lk.new(c, mul.inputs[6])
tint = node('ShaderNodeValToRGB'); tint.color_ramp.elements[0].color = (.16, .05, .03, 1); tint.color_ramp.elements[1].color = (1, 1, 1, 1); Lk.new(aom.outputs[0], tint.inputs[0]); Lk.new(tint.outputs[0], mul.inputs[7])
color = mul.outputs[2]
# relief: the photograph itself, pores, and the lines of age across the brow
tc = node('ShaderNodeTexCoord')
bw = node('ShaderNodeRGBToBW'); Lk.new(tex.outputs[0], bw.inputs[0])
por = node('ShaderNodeTexVoronoi', feature='F1'); por.inputs['Scale'].default_value = 900; Lk.new(tc.outputs['Object'], por.inputs['Vector'])
mp_ = node('ShaderNodeMapping'); mp_.inputs['Scale'].default_value = (14, 14, 118); Lk.new(tc.outputs['Object'], mp_.inputs['Vector'])
wr = node('ShaderNodeTexNoise'); wr.inputs['Scale'].default_value = 1.; wr.inputs['Detail'].default_value = 3; wr.inputs['Distortion'].default_value = .4; Lk.new(mp_.outputs[0], wr.inputs['Vector'])
wm = node('ShaderNodeMath', operation='MULTIPLY'); Lk.new(wr.outputs[0], wm.inputs[0]); Lk.new(ol.outputs[0], wm.inputs[1])
def bump(h, dist, prev=None, s=1.):
    b = node('ShaderNodeBump'); b.inputs['Distance'].default_value = dist; b.inputs['Strength'].default_value = s; Lk.new(h, b.inputs['Height'])
    if prev: Lk.new(prev, b.inputs['Normal'])
    return b.outputs[0]
nr = bump(bw.outputs[0], .0022); nr = bump(por.outputs[0], .00010, nr); nr = bump(wm.outputs[0], .0042, nr)
bsdf = node('ShaderNodeBsdfPrincipled'); bsdf.inputs['Roughness'].default_value = .5; bsdf.inputs['Subsurface Weight'].default_value = .12; bsdf.inputs['Subsurface Radius'].default_value = (.012, .004, .002); bsdf.inputs['Subsurface Scale'].default_value = 1
Lk.new(color, bsdf.inputs['Base Color']); Lk.new(nr, bsdf.inputs['Normal'])
em_ = node('ShaderNodeEmission'); Lk.new(color, em_.inputs[0])
outn = node('ShaderNodeOutputMaterial'); Lk.new(bsdf.outputs[0], outn.inputs[0])
me.materials.append(mat)
body.hide_render = True; eyes_obj.hide_render = True

sc.render.engine = 'CYCLES'; pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'METAL'; pr.get_devices()
for dv in pr.devices: dv.use = dv.type == 'METAL'
sc.cycles.device = 'GPU'; sc.cycles.use_denoising = True
W_, H_ = 1536, 768
if BAKE > 0:
    for o in bpy.context.selected_objects: o.select_set(False)
    head.select_set(True); bpy.context.view_layer.objects.active = head; me.uv_layers.active = web
    sc.render.bake.margin = 12; sc.render.bake.use_clear = True
    for nm, typ, sock, cs in (('skin', 'EMIT', em_, 'sRGB'), ('skin-n', 'NORMAL', bsdf, 'Non-Color')):
        im = bpy.data.images.new(nm, W_, H_, float_buffer=False); im.colorspace_settings.name = cs
        ti = node('ShaderNodeTexImage'); ti.image = im; N.active = ti
        Lk.new(sock.outputs[0], outn.inputs[0]); sc.cycles.samples = 24 if typ == 'EMIT' else 8
        t0 = time.time(); bpy.ops.object.bake(type=typ, uv_layer='web'); im.filepath_raw = f'{S}/out/{nm}.png'; im.file_format = 'PNG'; im.save(); print('baked', nm, round(time.time() - t0, 1), 's')
    Lk.new(bsdf.outputs[0], outn.inputs[0])

# ── Save for the site ──
import pickle
me.calc_loop_triangles()
eyel = [i for i in range(len(ec)) if ec[i, 0] > 0]
em.calc_loop_triangles(); euv = em.uv_layers[0]
pickle.dump(dict(
    co=open_h, blink=blink, faces=[tuple(t.vertices) for t in me.loop_triangles], loops=[tuple(t.loops) for t in me.loop_triangles], uv=nu, normals=np.array([v.normal[:] for v in me.vertices]),
    eye=dict(co=ec, faces=[tuple(t.vertices) for t in em.loop_triangles], uv=[[tuple(euv.data[l].uv) for l in t.loops] for t in em.loop_triangles], c={k: tuple(v) for k, v in EYE.items()}, r=eye_r),
    strands=[(k, [tuple(p) for p in pts], r) for k, pts, r in strands], marks=dict(nose=tuple(NOSE), lip=tuple(LIP), chin=tuple(CHIN), top=float(TOPZ))), open(S + '/out/head.pkl', 'wb'))

if PREVIEW:
    def tubes(name, items, col, rough):
        V, F = [], []
        for pts, r in items:
            b0 = len(V); nseg = len(pts)
            for i, p in enumerate(pts):
                T = (pts[min(i + 1, nseg - 1)] - pts[max(0, i - 1)]).normalized(); A = T.orthogonal().normalized(); B = T.cross(A)
                rr = r * (1 - .85 * (i / (nseg - 1)) ** 2)
                for k in range(3): V.append(p + (A * math.cos(k * 2.0944) + B * math.sin(k * 2.0944)) * rr)
                if i: F += [(b0 + (i - 1) * 3 + k, b0 + (i - 1) * 3 + (k + 1) % 3, b0 + i * 3 + (k + 1) % 3, b0 + i * 3 + k) for k in range(3)]
        m = bpy.data.meshes.new(name); m.from_pydata(V, [], F); m.shade_smooth()
        mt = bpy.data.materials.new(name); mt.use_nodes = True; bs = mt.node_tree.nodes['Principled BSDF']; bs.inputs['Base Color'].default_value = (*col, 1); bs.inputs['Roughness'].default_value = rough; m.materials.append(mt)
        o = bpy.data.objects.new(name, m); sc.collection.objects.link(o)
    tubes('hairs', [(p, r) for k, p, r in strands], (.014, .010, .008), .42)
    eo = bpy.data.objects.new('eyes', em); sc.collection.objects.link(eo)
    cap = bpy.ops.mesh.primitive_cylinder_add(radius=.088, depth=.10, vertices=64, location=(0, .012, TOPZ - .012)); cap = bpy.context.object; cap.scale = (1, 1.16, 1)
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.05, .04, .03, 1)
    ctr = Vector((0, -.05, LIP.z + .03))
    for loc, pw, sz, cl in (((-1., -1.4, .9), 24, .6, (1, .84, .66)), ((1.3, -.8, .1), 7, 1., (1, .7, .5)), ((.6, 1.2, .9), 26, .5, (1, .8, .6))):
        l = bpy.data.lights.new('l', 'AREA'); l.energy = pw; l.size = sz; l.color = cl; o = bpy.data.objects.new('l', l); sc.collection.objects.link(o); o.location = ctr + Vector(loc); o.rotation_euler = (ctr - o.location).to_track_quat('-Z', 'Y').to_euler()
    sc.render.resolution_x = 640; sc.render.resolution_y = 760; sc.cycles.samples = 20
    for i, a in enumerate((0, 35, 90)):
        cam = bpy.data.cameras.new('c'); cam.lens = 85; cobj = bpy.data.objects.new('c', cam); sc.collection.objects.link(cobj)
        rr = .92; cobj.location = ctr + Vector((math.sin(math.radians(a)) * rr, -math.cos(math.radians(a)) * rr, .0)); cobj.rotation_euler = (ctr - cobj.location).to_track_quat('-Z', 'Y').to_euler(); sc.camera = cobj
        sc.render.filepath = f'{S}/out/head-{i}.png'; bpy.ops.render.render(write_still=True)
