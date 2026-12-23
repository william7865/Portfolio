"""Three heads for the court: eyes lowered, hair drawn up under the hat, brows and beards painted. Saves out/faces.pkl and out/face-N.png"""
import bpy, bmesh, sys, os, math, pickle, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from bl_ext.user_default.mpfb.services.humanservice import HumanService
from bl_ext.user_default.mpfb.services.targetservice import TargetService
import bl_ext.user_default.mpfb as mp
UNITS = os.path.dirname(mp.__file__) + '/data/targets/expression/units/asian/'
SKINS = HOME + '/assets/skins/'
W_, H_ = 340, 512
FACES = [
    dict(skin='young_asian_male/young_lightskinned_male_diffuse3.png', lids=.50, beard=0, grey=0., tint=(1.02, .97, .92),
         t={'head-oval': .5, 'l-eye-epicanthus-in': .4, 'r-eye-epicanthus-in': .4, 'nose-scale-depth-decr': .3, 'chin-width-decr': .2}),
    dict(skin='middleage_asian_male/middleage_lightskinned_male_diffuse2.png', lids=.62, beard=1, grey=.0, tint=(1.0, .92, .84),
         t={'head-square': .5, 'head-fat-incr': .35, 'nose-scale-horiz-incr': .4, 'l-cheek-bones-incr': .4, 'r-cheek-bones-incr': .4, 'chin-width-incr': .4, 'mouth-angles-down': .3}),
    dict(skin='old_asian_male/old_lightskinned_male_diffuse2.png', lids=.72, beard=2, grey=.72, tint=(.98, .92, .86),
         t={'head-age-incr': .8, 'head-fat-decr': .5, 'head-rectangular': .5, 'nose-hump-incr': .5, 'nose-point-down': .4, 'l-cheek-inner-decr': .6, 'r-cheek-inner-decr': .6, 'eyebrows-trans-down': .3}),
]
out = []
sc = bpy.context.scene
for i, F in enumerate(FACES):
    bpy.ops.wm.open_mainfile(filepath=S + '/out/body.blend'); sc = bpy.context.scene
    body = next(o for o in bpy.data.objects if o.type == 'MESH' and o.vertex_groups.get('hand_l')); arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE'); arm.data.pose_position = 'REST'
    for n, w in F['t'].items(): TargetService.load_target(body, TargetService.target_full_path(n), weight=w, name=n)
    for n in ('eye-left-closure', 'eye-right-closure'): TargetService.load_target(body, UNITS + n + '.target.gz', weight=F['lids'], name=n)
    eyes = HumanService.add_mhclo_asset(DATA + '/eyes/high-poly/high-poly.mhclo', body, asset_type='Eyes', subdiv_levels=0, material_type='MAKESKIN', set_up_rigging=False)
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get()
    em = bpy.data.meshes.new_from_object(eyes.evaluated_get(dg)); em.transform(eyes.matrix_world); ec = np.array([v.co[:] for v in em.vertices])
    EYE = {d: (ec[ec[:, 0] * d > 0].max(0) + ec[ec[:, 0] * d > 0].min(0)) / 2 for d in (1, -1)}; er = float(np.ptp(ec[ec[:, 0] > 0][:, 2]) / 2)
    me = bpy.data.meshes.new_from_object(body.evaluated_get(dg)); me.transform(body.matrix_world)
    gn = [g.name for g in body.vertex_groups]; lip = [v.co[:] for v in me.vertices for g in v.groups if gn[g.group] == 'lips' and g.weight > .3]
    LIP = (np.max(lip, 0) + np.min(lip, 0)) / 2; LW = float(np.ptp(np.array(lip)[:, 0]) / 2)
    co = np.array([v.co[:] for v in me.vertices]); f_ = co[co[:, 2] > 1.3]; NOSE = f_[f_[:, 1].argmin()]; TOPZ = co[:, 2].max(); NECK = EYE[1][2] - .185
    # Only what the visitor sees: neither mouth nor gums, no back of the eye sockets
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < NECK or (v.co.z < NECK + .07 and abs(v.co.x) > .085)], context='VERTS')
    seen = set(); parts = []
    for v in bm.verts:
        if v in seen: continue
        st, comp = [v], []; seen.add(v)
        while st:
            a = st.pop(); comp.append(a)
            for e in a.link_edges:
                b = e.other_vert(a)
                if b not in seen: seen.add(b); st.append(b)
        parts.append(comp)
    big = max(parts, key=len); bmesh.ops.delete(bm, geom=[v for c in parts if c is not big for v in c], context='VERTS'); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = True
    me.materials.clear(); head = bpy.data.objects.new('head', me); sc.collection.objects.link(head)
    ul = me.uv_layers[0]; uv = np.empty(len(me.loops) * 2, np.float32); ul.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
    sel = uv[:, 0] > .63; lo, hi = uv[sel].min(0), uv[sel].max(0)
    web = me.uv_layers.new(name='web'); nu = np.stack([(uv[:, 1] - lo[1]) / (hi[1] - lo[1]), 1 - (uv[:, 0] - lo[0]) / (hi[0] - lo[0])], 1)
    web.data.foreach_set('uv', np.clip(nu * .984 + .008, 0, 1).astype(np.float32).ravel())
    # Three pictures: where each point is, its skin, its shade
    for o in list(bpy.data.objects): o.hide_render = o is not head
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 24; sc.cycles.device = 'CPU'; sc.render.bake.margin = 6
    mat = bpy.data.materials.new('m'); me.materials.append(mat); mat.use_nodes = True; nt = mat.node_tree; nt.nodes.clear()
    o_ = nt.nodes.new('ShaderNodeOutputMaterial'); emi = nt.nodes.new('ShaderNodeEmission'); nt.links.new(emi.outputs[0], o_.inputs[0])
    geo = nt.nodes.new('ShaderNodeNewGeometry'); tx = nt.nodes.new('ShaderNodeTexImage'); tx.image = bpy.data.images.load(SKINS + F['skin']); um = nt.nodes.new('ShaderNodeUVMap'); um.uv_map = ul.name; nt.links.new(um.outputs[0], tx.inputs[0])
    ao = nt.nodes.new('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value = .05; ao.samples = 8
    for o in bpy.context.selected_objects: o.select_set(False)
    head.select_set(True); bpy.context.view_layer.objects.active = head; web.active = True; web.active_render = True
    def bake(sock, name):
        im = bpy.data.images.new(name, W_ * 2, H_ * 2, float_buffer=True, is_data=True); n = nt.nodes.new('ShaderNodeTexImage'); n.image = im; nt.nodes.active = n
        for l in list(emi.inputs[0].links): nt.links.remove(l)
        nt.links.new(sock, emi.inputs[0]); bpy.ops.object.bake(type='EMIT'); a = np.empty(W_ * H_ * 16, np.float32); im.pixels.foreach_get(a); nt.nodes.remove(n); return a.reshape(H_ * 2, W_ * 2, 4)
    p = bake(geo.outputs['Position'], 'pos')[..., :3]; c = bake(tx.outputs[0], 'col')[..., :3]; sh = bake(ao.outputs['Color'], 'ao')[..., :1]
    ss = lambda v, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
    rng = np.random.default_rng(i); grain = rng.random(p.shape[:2]); grain = (grain + np.roll(grain, 1, 0) + np.roll(grain, 2, 0) + np.roll(grain, 3, 0)) / 4      # hairs run up and down the picture
    x, y, z = p[..., 0], p[..., 1], p[..., 2]; ax = np.abs(x); ez = EYE[1][2]; ex = EYE[1][0]
    c = c * np.array(F['tint']) * (.42 + .58 * sh)
    hair = np.array([.020, .016, .015]) * (1 - F['grey']) + np.array([.36, .34, .32]) * F['grey']
    def paint(m, k=.9): global c; m = np.clip(m * (.55 + .9 * grain), 0, 1)[..., None] * k; c = c * (1 - m) + hair * m
    # Hair drawn up: temples, behind the ears, the nape
    line = ez + .030 - .055 * ss(y, NOSE[1] + .085, NOSE[1] + .115) - .075 * ss(y, NOSE[1] + .150, NOSE[1] + .175)
    paint(ss(z, line - .006, line + .006) * ss(y, NOSE[1] + .062, NOSE[1] + .078), .96)
    t = (ax - .014) / .040; arch = ez + .0215 + .0065 * np.sin(np.clip(t, 0, 1) * 1.9) - .004 * ss(t, .7, 1)
    paint(np.exp(-((z - arch) / (.0042 - .0016 * np.clip(t, 0, 1))) ** 2) * ss(t, -.08, .1) * (1 - ss(t, .92, 1.1)) * (y < NOSE[1] + .075), .92)
    lash = np.exp(-(((ax - ex) ** 2) / .017 ** 2 + ((z - (ez - .0035 - .003 * F['lids'])) / .0022) ** 2)); paint(lash * (y < NOSE[1] + .06), .7)
    if F['beard']:
        mous = np.exp(-((z - (LIP[2] + .0125 - .35 * np.maximum(0, ax - .008))) / .0040) ** 2) * (1 - ss(ax, LW * .95, LW * 1.25)) * ss(ax, .0008, .004); paint(mous, .85)
        paint((1 - ss(z, LIP[2] - .020, LIP[2] - .012)) * (1 - ss(ax, .014, .024)) * (y < NOSE[1] + .075) * ss(z, LIP[2] - .062, LIP[2] - .05), .88)
    red = np.exp(-((x / LW) ** 2 + ((z - LIP[2]) / .008) ** 2))[..., None] * (y < NOSE[1] + .05)[..., None]; c = c * (1 - .22 * red * np.array([.2, 1, 1]))
    c = c.reshape(H_, 2, W_, 2, 3).mean((1, 3)); im = bpy.data.images.new('face', W_, H_); im.colorspace_settings.name = 'sRGB'
    s = np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-6) ** (1 / 2.4) - .055); im.pixels.foreach_set(np.concatenate([np.clip(s, 0, 1), np.ones((H_, W_, 1))], 2).astype(np.float32).ravel()); im.filepath_raw = f'{S}/out/face-{i}.png'; im.file_format = 'PNG'; im.save()
    # A true beard for the two who have one: a few flat locks
    locks = []
    if F['beard']:
        front = lambda xx, zz: float(co[(np.abs(co[:, 0] - xx) < .010) & (np.abs(co[:, 2] - zz) < .007)][:, 1].min())
        L = [.055, .135][F['beard'] - 1]; n = 11
        for k in range(n):
            u = k / (n - 1) * 2 - 1; x0 = u * .019; z0 = LIP[2] - .040 + .012 * u * u; y0 = front(x0, z0) - .001; l = L * (1 - .45 * abs(u)); w = .0055
            locks.append([(x0 + s_ * w * (1 - q) ** .7 - x0 * .55 * q, y0 - .006 * math.sin(q * 2.2) + .012 * q * q, z0 - l * q) for q in (0, .3, .65, 1) for s_ in (-1, 1)])
        for d in (1, -1):
            x0 = LW * .70; z0 = LIP[2] + .008; l = [.022, .065][F['beard'] - 1]
            locks.append([(d * (x0 + .012 * math.sin(q * 1.9) + s_ * .0035 * (1 - q)), front(d * x0, z0) - .0025 + .010 * q, z0 - l * q ** 1.2 - .001) for q in (0, .3, .65, 1) for s_ in (-1, 1)])
    levels = {}
    for lab, ratio in (('high', .32), ('low', .16)):
        o2 = head.copy(); o2.data = me.copy(); sc.collection.objects.link(o2); d_ = o2.modifiers.new('d', 'DECIMATE'); d_.ratio = ratio; bpy.context.view_layer.update()
        m2 = bpy.data.meshes.new_from_object(o2.evaluated_get(bpy.context.evaluated_depsgraph_get())); m2.calc_loop_triangles(); w2 = m2.uv_layers['web']
        levels[lab] = dict(co=np.array([v.co[:] for v in m2.vertices]), no=np.array([v.normal[:] for v in m2.vertices]), tri=[t.vertices[:] for t in m2.loop_triangles], uv=[[tuple(w2.data[l].uv) for l in t.loops] for t in m2.loop_triangles])
    out.append(dict(levels=levels, locks=locks, grey=F['grey'], eye=[EYE[1].tolist(), EYE[-1].tolist()], er=er, top=float(TOPZ), nose=NOSE.tolist(), skull=co[co[:, 2] > ez + .02].tolist()))
    print('face', i, 'verts', {k: len(v['co']) for k, v in levels.items()}, 'eye z', round(float(ez), 3), 'top', round(float(TOPZ), 3), 'nose', np.round(NOSE, 3), 'lip', np.round(LIP, 3))
pickle.dump(out, open(S + '/out/faces.pkl', 'wb'))
