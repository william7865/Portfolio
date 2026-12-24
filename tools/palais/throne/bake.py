"""From the sculpture to the light version: fewer points, unwrapped, with the detail kept in pictures. Args: size samples"""
import sys, time, json, struct; import os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, bmesh, numpy as np, math
from mathutils import Vector
from parts import *; from show import *
OUT = os.environ['PALAIS_WORK'] + '/dragon/out/'; argv = sys.argv[sys.argv.index('--') + 1:]; SIZE, SAMP = int(argv[0]), int(argv[1]); T0 = time.time(); say = lambda *a: print(*a, f'({time.time() - T0:.0f} s)')
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
sc = bpy.context.scene
SMALL = .74; AT = dict(head=(0, 0, 0), leg=(6, 0, 0), tail=(12, 0, 0), fin=(16, 0, 0)); SC = dict(head=1, leg=SMALL, tail=SMALL * .8, fin=SMALL * .8)
place = lambda k, v: np.asarray(v) * SC[k] + np.array(AT[k])

def grad(c, P, blur=1):
    """Distance and direction of the surface at given points"""
    P = np.asarray(P); s = np.sign(P[:, 0]) if c.mirror else np.ones(len(P)); s[s == 0] = 1; Q = P.copy()
    if c.mirror: Q[:, 0] = np.abs(Q[:, 0])
    def val(q):
        g = (q - c.lo) / c.h; g = np.clip(g, 0, c.n - 1.001); i = g.astype(int); f = g - i; r = 0
        for a in (0, 1):
            for b in (0, 1):
                for e in (0, 1): r = r + c.d[i[:, 0] + a, i[:, 1] + b, i[:, 2] + e] * (f[:, 0] if a else 1 - f[:, 0]) * (f[:, 1] if b else 1 - f[:, 1]) * (f[:, 2] if e else 1 - f[:, 2])
        return r
    e = c.h * blur; G = np.stack([(lambda a, b: (val(a) - val(b)) / (2 * e))(np.abs(Q + E) if False else np.where([True, False, False], np.abs(Q + E), Q + E) if c.mirror else Q + E, np.where([True, False, False], np.abs(Q - E), Q - E) if c.mirror else Q - E) for E in np.eye(3) * e], 1)
    G /= np.linalg.norm(G, axis=1)[:, None] + 1e-9; G[:, 0] *= s; return val(Q), G

def light_core(c, step, target, half):
    p, q = c.mesh(step); o = obj('low', p, q); o.matrix_world.identity(); bpy.context.view_layer.objects.active = o
    if half:
        bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 0), plane_no=(1, 0, 0), clear_inner=True, dist=1e-5); bm.to_mesh(o.data); bm.free()
    # only the outer skin: bubbles left inside are dropped
    bm = bmesh.new(); bm.from_mesh(o.data); left = set(bm.verts); best = []
    while left:
        st = [left.pop()]; isl = list(st)
        while st:
            v = st.pop()
            for e in v.link_edges:
                w = e.other_vert(v)
                if w in left: left.discard(w); st.append(w); isl.append(w)
        best.append(isl)
    best.sort(key=len); [bmesh.ops.delete(bm, geom=i, context='VERTS') for i in best[:-1]]; bmesh.ops.triangulate(bm, faces=bm.faces[:]); bm.to_mesh(o.data); bm.free()
    m = o.modifiers.new('d', 'DECIMATE'); m.ratio = target / len(o.data.polygons); m.use_collapse_triangulate = True; me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o)
    v = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3); f = np.array([t.vertices[:] for t in me.polygons])
    edge = np.zeros(len(v), bool)
    if half:
        from collections import Counter
        cnt = Counter(tuple(sorted((int(a), int(b)))) for t in f for a, b in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0]))); edge[[i for e, n in cnt.items() if n == 1 for i in e]] = True; edge &= np.abs(v[:, 0]) < .06; v[edge, 0] = 0
    for _ in range(4): d, g = grad(c, v, 2); v -= g * d[:, None] * .8; v[edge, 0] = 0
    d, g = grad(c, v, 3); g[edge, 0] = 0; g /= np.linalg.norm(g, axis=1)[:, None]; return v, f, g

def lnorm(v, f):
    f = np.asarray(f); n = np.zeros_like(v); a = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    for k in range(3): np.add.at(n, f[:, k], a)
    return n / (np.linalg.norm(n, axis=1)[:, None] + 1e-12)

# ── High ──
G = {}
def paint(name, kind):
    """What each matter shows in the pictures: colour with its patina, then (occlusion, roughness, metal)"""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; L = nt.links; N.clear(); out = N.new('ShaderNodeOutputMaterial'); em = N.new('ShaderNodeEmission'); L.new(em.outputs[0], out.inputs[0])
    ao = N.new('ShaderNodeAmbientOcclusion'); ao.samples = 16; ao.inputs['Distance'].default_value = .16
    M = lambda op, a, b=0., c=0.: (lambda n: (setattr(n, 'operation', op), [L.new(x, n.inputs[i]) if hasattr(x, 'links') else setattr(n.inputs[i], 'default_value', x) for i, x in enumerate((a, b, c))], n.outputs[0])[2])(N.new('ShaderNodeMath'))
    geo = N.new('ShaderNodeNewGeometry'); pt = M('MULTIPLY_ADD', geo.outputs['Pointiness'], 14., -7.1); a2 = M('POWER', ao.outputs['AO'], 1.25)
    shine = M('MAXIMUM', M('MINIMUM', M('ADD', M('MULTIPLY', a2, .92), M('MULTIPLY', pt, .55)), 1.), 0.); G.setdefault('nodes', []).append((nt, em, out))
    def mixc(f, c0, c1):
        r = N.new('ShaderNodeMix'); r.data_type = 'RGBA'; L.new(f, r.inputs[0]) if hasattr(f, 'links') else setattr(r.inputs[0], 'default_value', f)
        for k, x in ((6, c0), (7, c1)): L.new(x, r.inputs[k]) if hasattr(x, 'links') else setattr(r.inputs[k], 'default_value', (*x, 1))
        return r.outputs[2]
    comb = lambda r, g, b: (lambda n: ([L.new(x, n.inputs[i]) if hasattr(x, 'links') else setattr(n.inputs[i], 'default_value', x) for i, x in enumerate((r, g, b))], n.outputs[0])[1])(N.new('ShaderNodeCombineColor'))
    lin = lambda c: tuple(((x / 255 + .055) / 1.055) ** 2.4 for x in c)
    occ = M('MULTIPLY_ADD', ao.outputs['AO'], .6, .4)
    if kind == 'gold':
        col = mixc(shine, lin((84, 46, 12)), lin((255, 208, 116))); rough = M('MULTIPLY_ADD', shine, -.34, .60); orm = comb(occ, rough, 1.)
        at = N.new('ShaderNodeVertexColor'); at.layer_name = 'red'; col = mixc(at.outputs[0], col, mixc(a2, lin((40, 3, 3)), lin((168, 22, 14)))); orm = mixc(at.outputs[0], orm, comb(occ, .34, 0.))
    else:
        lo, hi, ro = dict(ivory=((120, 84, 44), (246, 228, 188), .32), red=((70, 6, 5), (190, 26, 16), .28), white=((150, 128, 92), (240, 230, 204), .12), amber=((90, 20, 2), (226, 112, 16), .10), black=((4, 3, 3), (8, 6, 6), .06))[kind]
        col = mixc(a2, lin(lo), lin(hi)); orm = comb(occ, ro, 0.)
    G['nodes'][-1] += (col, orm); return m
mats = {k: paint(k, k) for k in ('gold', 'ivory', 'red', 'white', 'amber', 'black')}
def high(k, v, f, mat, red=None):
    o = obj('high', place(k, v), f, mats[mat]); a = o.data.color_attributes.new('red', 'FLOAT_COLOR', 'POINT'); r = np.zeros((len(o.data.vertices), 4), np.float32); r[:, 3] = 1
    if red is not None: r[:, :3] = red[:, None]
    a.data.foreach_set('color', r.ravel()); return o
fine = head_core(.0085); p, q = fine.mesh()
x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]   # inside of the mouth
ell_ = lambda c, r, a: (lambda yy, zz: np.sqrt((x / r[0]) ** 2 + (yy / r[1]) ** 2 + (zz / r[2]) ** 2))((y - c[1]) * math.cos(a) + (z - c[2]) * math.sin(a), -(y - c[1]) * math.sin(a) + (z - c[2]) * math.cos(a))
red = (1 - S(np.minimum(np.minimum(ell_((0, -.13, .92), (.33, .20, .92), -.06), ell_((0, -.30, 1.), (.36, .20, .95), .16)), ell_((0, -.40, .82), (.185, .13, .56), .27)), 1.0, 1.06)) * S(z, .05, .15)
H = [high('head', p, q, 'gold', red)]; side, mid = head_soft(); v, f = join(both(side) + mid); H.append(high('head', v, tri(f), 'gold'))
v, f = join(both(teeth())); H.append(high('head', v, tri(f), 'ivory')); v, f = tongue(); H.append(high('head', v, tri(f), 'red'))
# the eye is one ball, painted in rings
v, f = join(both([ball(EYE, EYE_R, 120, 180)])); w = v * np.where(v[:, :1] < 0, [-1, 1, 1], [1, 1, 1]) - EYE; D = np.array([.70, -.12, .72]); D /= np.linalg.norm(D); an = np.arccos(np.clip((w @ D) / EYE_R, -1, 1)); tf = tri(f); fa = an[tf].mean(1)
for mt, a, b in (('white', .80, 9), ('black', .72, .80), ('amber', .36, .72), ('black', -1, .36)): g_ = tf[(fa >= a) & (fa < b)]; H.append(high('head', v, g_, mt))
lf = leg_core(.0115); p, q = lf.mesh(); H.append(high('leg', p, q, 'gold')); v, f = join(leg_soft()); H.append(high('leg', v, tri(f), 'gold'))
v, f = join(tail()); H.append(high('tail', v, tri(f), 'gold')); v, f = join(fin()); H.append(high('fin', v, tri(f), 'gold')); say('high', sum(len(o.data.polygons) for o in H), 'faces')

# ── Light ──
def pieces(kind):
    """(points, faces, normals, owner, unwrapped?)"""
    out = []; N_, M_ = (9, 6)
    def soft(k, items, sym, m=M_):
        for v, f in items:
            if m: u = strip(v, m)(f)
            else: u = None
            t = np.concatenate([f[:, [0, 1, 2]], f[:, [0, 2, 3]]]); keep = (t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2]); u = None if u is None else np.concatenate([u[:, [0, 1, 2]], u[:, [0, 2, 3]]])[keep]; f = t[keep]; out.append((v, f, lnorm(v, f), k, sym, u))
    v, f, n = light_core(fine, 4, 4300, True); out.append((v, f, n, 'head', True, None))
    s_, m_ = head_soft(N_, M_, 0); wh = head_soft(18, 5, 0)[0][-1]; soft('head', s_[:-1], True); soft('head', [wh], True, 5); soft('head', m_, False); soft('head', teeth(3, 5), True, 5); soft('head', [tongue(10, 8)], False, 8); soft('head', [ball(EYE, EYE_R, 9, 14)], True, 0)
    v, f, n = light_core(lf, 3, 3400, False); out.append((v, f, n, 'leg', False, None)); soft('leg', leg_soft(8, 6, 0), False); soft('tail', tail(9, 6, 0), False); soft('fin', fin(6, 5, 0), False, 5); return out
P_ = pieces(0); say('light', {k: sum(len(p[1]) * (2 if p[4] else 1) for p in P_ if p[3] == k) for k in AT})
V, F, NN, own, sym, o_ = [], [], [], [], [], 0; UV0, free = [], []
for v, f, n, k, s, w in P_: V.append(place(k, v)); F.append(np.asarray(f) + o_); NN.append(n); own += [k] * len(f); sym += [s] * len(f); o_ += len(v); UV0.append(np.zeros((len(f), 3, 2)) if w is None else w + [40 * len(UV0), 0]); free += [w is None] * len(f)
V, F, NN = np.concatenate(V), np.concatenate(F), np.concatenate(NN)
low = obj('light', V, F); assert len(low.data.vertices) == len(V) and len(low.data.polygons) == len(F), (len(low.data.polygons), len(F)); low.data.normals_split_custom_set_from_vertices(NN.tolist())
bpy.context.view_layer.objects.active = low; [o.select_set(False) for o in bpy.context.selected_objects]; low.select_set(True)
ul = low.data.uv_layers.new(name='uv'); ul.data.foreach_set('uv', np.concatenate(UV0).astype(np.float32).ravel()); low.data.polygons.foreach_set('select', np.array(free)); low.data.update()
sc.tool_settings.mesh_select_mode = (False, False, True)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.uv.smart_project(angle_limit=math.radians(76), island_margin=0., area_weight=.6); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(rotate=True, rotate_method='CARDINAL', margin_method='FRACTION', margin=.0016, shape_method='CONCAVE'); bpy.ops.object.mode_set(mode='OBJECT')
ul = low.data.uv_layers[0]; uv = np.empty(len(F) * 6, np.float32); ul.data.foreach_get('uv', uv); uv = uv.reshape(-1, 3, 2); a = uv[:, 1] - uv[:, 0]; b = uv[:, 2] - uv[:, 0]; say('unwrapped, filled', round(float(np.abs(a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]).sum() / 2), 2))
mt = bpy.data.materials.new('light'); mt.use_nodes = True; low.data.materials.append(mt); tn = mt.node_tree.nodes.new('ShaderNodeTexImage'); mt.node_tree.nodes.active = tn
gpu(); sc.render.bake.use_selected_to_active = True; sc.render.bake.cage_extrusion = .022; sc.render.bake.max_ray_distance = .06; sc.render.bake.margin = 6; [o.select_set(True) for o in H]; low.select_set(True); bpy.context.view_layer.objects.active = low
for nm, typ in (('map', 'EMIT'), ('orm', 'EMIT'), ('normal', 'NORMAL')):
    im = bpy.data.images.new(nm, SIZE, SIZE); im.colorspace_settings.name = 'sRGB' if nm == 'map' else 'Non-Color'; tn.image = im
    for nt, em, out, col, orm in G['nodes']:
        nt.links.new(col if nm == 'map' else orm, em.inputs[0])
        if typ == 'NORMAL': b = nt.nodes.new('ShaderNodeBsdfDiffuse'); nt.links.new(b.outputs[0], out.inputs[0])
    sc.cycles.samples = SAMP if typ == 'EMIT' else 8; bpy.ops.object.bake(type=typ); im.filepath_raw = OUT + f'kit-{nm}.png'; im.file_format = 'PNG'; im.save(); say('baked', nm)

# ── Written for the site: each part around its own origin, mirrored halves completed there ──
import pickle; pickle.dump(dict(V=V, F=F, N=NN, uv=uv, own=np.array(own), sym=np.array(sym), at=AT, sc=SC), open(OUT + 'light.pkl', 'wb')); bpy.ops.wm.save_as_mainfile(filepath=OUT + 'bake.blend'); say('done')
