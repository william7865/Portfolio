"""A side room: pieces gathered by matter, lit by Cycles, written for the site.
Everything the visitor sees keeps two pictures: its matter, repeated or drawn, and the light that falls on it, computed here once."""
import sys, os, time, json, struct, math; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np
from mathutils import Matrix, Vector
from kit import M, join
WORK = os.environ['PALAIS_WORK'] + '/rooms/'; OUT = WORK + 'out/'; MODELS = WORK + 'models/'; T0 = time.time(); say = lambda *a: print(*a, f'({time.time() - T0:.0f} s)', flush=True)
UP = Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0))).to_4x4()   # site (x, y, z) -> blender (x, -z, y)

# ── Plain matters share one small picture: a square of colour each ──
#            colour (as seen)  roughness metal
PLAIN = dict(gold=((222, 164, 72), .30, 1), oldgold=((150, 98, 38), .48, 1), bronze=((74, 66, 44), .46, .9), iron=((26, 24, 24), .6, .4), jade=((96, 142, 112), .22, 0), celadon=((150, 178, 160), .12, 0), white=((226, 222, 210), .14, 0), oxblood=((92, 14, 12), .10, 0),
             bark=((46, 30, 24), .85, 0), petal=((236, 168, 176), .7, 0), petal2=((244, 214, 214), .7, 0), heart=((206, 160, 60), .7, 0), leaf=((52, 84, 40), .55, 0), paper=((228, 212, 176), .9, 0), wax=((214, 60, 40), .4, 0), ink=((10, 9, 10), .25, 0),
             red=((130, 18, 14), .7, 0), blue=((28, 44, 82), .8, 0), page=((198, 178, 138), .9, 0), stone=((112, 108, 102), .7, 0), bamboo=((150, 116, 62), .4, 0), hair=((38, 28, 24), .8, 0), cord=((160, 24, 18), .8, 0), black=((14, 10, 9), .18, 0),
             tian=((196, 138, 48), .24, 0), rose=((158, 72, 66), .26, 0), moss=((86, 110, 84), .24, 0), milk=((206, 196, 172), .24, 0))
CELLS = 8
def plain(name): i = list(PLAIN).index(name); return ((i % CELLS + .5) / CELLS, 1 - (i // CELLS + .5) / CELLS)
# Metres covered by one drawing of each repeated matter
SIZE = dict(wood=1.15, floor=3.2, silk=.62, plaster=1.3, chased=.62, planks=2.1)
# Places in the shared picture of the furniture, in quarters: x, y from the top, w, h
ATLAS = dict(chinese_console_table=(0, 0, 2, 2), chinese_chandelier=(2, 0, 2, 2), chinese_cabinet=(0, 2, 1, 2), chinese_armchair=(1, 2, 1, 2), chinese_screen_panels=(2, 2, 1, 1), antique_ceramic_vase_01=(3, 2, 1, 1), chinese_stool=(2, 3, 1, 1), chinese_tea_table=(3, 3, 1, 1))

lin = lambda c: tuple(((x / 255 + .055) / 1.055) ** 2.4 if x > 10 else x / 255 / 12.92 for x in c)

def prop(name, ratio=1.):
    """One of the Poly Haven models, turned to our axes, its picture coordinates moved to its place in the shared one"""
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'{MODELS}{name}/{name}.gltf'); new = [o for o in bpy.data.objects if o not in before]; out = []; bpy.context.view_layer.update()
    for o in new:
        if o.type != 'MESH': continue
        if ratio < 1: m = o.modifiers.new('d', 'DECIMATE'); m.ratio = ratio
        me = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); me.calc_loop_triangles(); W = np.array(UP.inverted() @ o.matrix_world); n = len(me.loops)
        v = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3) @ W[:3, :3].T + W[:3, 3]; lv = np.empty(n, int); me.loops.foreach_get('vertex_index', lv); nn = np.empty(n * 3); me.corner_normals.foreach_get('vector', nn); nn = nn.reshape(-1, 3) @ np.linalg.inv(W[:3, :3]); nn /= np.linalg.norm(nn, axis=1)[:, None] + 1e-12
        t = np.empty(n * 2); me.uv_layers.active.data.foreach_get('uv', t); f = np.empty(len(me.loop_triangles) * 3, int); me.loop_triangles.foreach_get('loops', f); out.append(M(v[lv], nn, t.reshape(-1, 2), f))
    [bpy.data.objects.remove(o) for o in new]; m = join(*out); x, y, w, h = ATLAS[name]; m.t = np.clip(m.t, .001, .999); m.t = np.column_stack([(x + m.t[:, 0] * w) / 4, 1 - (y + h - m.t[:, 1] * h) / 4]); return m

def pale(m, name):
    """Splits a model in two: its pale silk, which light goes through, and the rest"""
    im = bpy.data.images.load(f'{MODELS}{name}/textures/{name}_diff_2k.jpg'); W, H = im.size; px = np.empty(W * H * 4, np.float32); im.pixels.foreach_get(px); px = px.reshape(H, W, 4)[..., :3]; x, y, w, h = ATLAS[name]
    c = m.t[m.f].mean(1); u = (c[:, 0] * 4 - x) / w; v = ((c[:, 1] - 1) * 4 + y + h) / h; q = px[np.clip((v * H).astype(int), 0, H - 1), np.clip((u * W).astype(int), 0, W - 1)]; on = (q.min(1) > .40) & (q.max(1) - q.min(1) < .10)
    return M(m.p, m.n, m.t, m.f[on]), M(m.p, m.n, m.t, m.f[~on])

class Room:
    def __init__(s, name): s.name, s.parts, s.lamps = name, [], []
    def add(s, matter, *ms, light=1., ghost=False, flat=None):
        """`plain:gold`, `wood`, `props`... `light`: how finely its light is kept (0: none). `ghost`: only there for its light and shadow, never leaves Blender. `flat`: what lies against a wall looking toward this angle takes its light as one sheet"""
        m = join(*ms); kind, _, colour = matter.partition(':')
        if colour: m = M(m.p, m.n, np.tile(plain(colour), (len(m.p), 1)), m.f)
        elif kind in SIZE: m = M(m.p, m.n, m.t / SIZE[kind], m.f)
        s.parts.append((kind + '*' * (ghost or kind == 'mask'), m, 0 if ghost else light, flat)); return m
    def lamp(s, kind, pos, power, colour, size=.1, aim=None, **k): s.lamps.append((kind, pos, power, colour, size, aim, k))

    # ── Into Blender ──
    def build(s, matters):
        [bpy.data.objects.remove(o) for o in list(bpy.data.objects)]; s.names = []; V, F, N, T, mat, weight, sheet, o = [], [], [], [], [], [], [], 0; s.flats = []
        for kind, m, light, flat in s.parts:
            if kind not in s.names: s.names.append(kind)
            q, inv = np.unique(np.round(m.p * 2e4).astype(int), axis=0, return_inverse=True); inv = inv.reshape(-1); f = inv[m.f]; ok = (f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2]); first = np.zeros(len(q), int); first[inv] = np.arange(len(inv)); V.append(m.p[first]); F.append(f[ok] + o); o += len(q); c = m.f[ok].ravel(); N.append(m.n[c]); T.append(m.t[c])
            mat.append(np.full(ok.sum(), s.names.index(kind))); weight.append(np.full(ok.sum(), light)); sheet.append(np.full(ok.sum(), len(s.flats) if flat is not None and light else -1)); s.flats += [flat] if flat is not None and light else []
        V, F, N, T, s.mat, s.weight, s.sheet = map(np.concatenate, (V, F, N, T, mat, weight, sheet)); me = bpy.data.meshes.new(s.name); me.vertices.add(len(V)); me.vertices.foreach_set('co', V.astype(np.float32).ravel()); me.loops.add(F.size); me.loops.foreach_set('vertex_index', F.astype(np.int32).ravel()); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.arange(0, F.size, 3, dtype=np.int32)); me.polygons.foreach_set('material_index', s.mat.astype(np.int32)); me.update(calc_edges=True)
        me.uv_layers.new(name='matter').data.foreach_set('uv', T.astype(np.float32).ravel()); me.shade_smooth(); me.normals_split_custom_set(N.tolist()); o = s.o = bpy.data.objects.new(s.name, me); bpy.context.scene.collection.objects.link(o); o.matrix_world = UP
        for k in s.names: me.materials.append(matters(k.rstrip('*')))
        s.V, s.F, s.N, s.T = V, F, N, T; say(s.name, len(V), 'points', len(F), 'triangles', {k: int((s.mat == i).sum()) for i, k in enumerate(s.names)})
        for kind, pos, power, colour, size, aim, k in s.lamps:
            l = bpy.data.lights.new('l', kind); l.energy = power; l.color = colour; ob = bpy.data.objects.new('l', l); bpy.context.scene.collection.objects.link(ob); ob.location = UP @ Vector(pos)
            if kind == 'SUN': l.angle = size
            elif kind == 'AREA': l.shape = 'RECTANGLE'; l.size, l.size_y = size
            else: l.shadow_soft_size = size
            for a, b in k.items(): setattr(l, a, b)
            if aim: ob.rotation_euler = ((UP @ Vector(aim)) - ob.location).to_track_quat('-Z', 'Y').to_euler()

    # ── The light, in one picture ──
    def unwrap(s, margin=.0009, shape='CONCAVE'):
        """Unfolds what each matter has to keep, lays it side by side. What is flat against a wall stands in as one rectangle"""
        o = s.o; own = (s.weight > 0) & (s.sheet < 0); e = lambda uv: np.abs((uv[:, 1, 0] - uv[:, 0, 0]) * (uv[:, 2, 1] - uv[:, 0, 1]) - (uv[:, 1, 1] - uv[:, 0, 1]) * (uv[:, 2, 0] - uv[:, 0, 0])) / 2; F, w = s.F[own], s.weight[own]; A3 = np.linalg.norm(np.cross(s.V[F[:, 1]] - s.V[F[:, 0]], s.V[F[:, 2]] - s.V[F[:, 0]]), axis=1) / 2
        flat, rects = [], []
        for i, ry in enumerate(s.flats): a = math.radians(ry); f = s.sheet == i; p = s.V[s.F[f]]; q = np.stack([p[..., 0] * math.cos(a) - p[..., 2] * math.sin(a), p[..., 1]], -1); lo, hi = q.reshape(-1, 2).min(0) - .01, q.reshape(-1, 2).max(0) + .01; k = s.weight[f][0]; flat.append((f, q, lo, hi)); rects.append((k * (hi - lo)))
        n = len(s.V); R = np.array(rects).reshape(-1, 2); P = np.concatenate([s.V] + [np.array([(i, -50, 0), (i + .5, -50, 0), (i + .5, -50, .5), (i, -50, .5)], float) for i in range(len(R))]); Q = np.concatenate([F] + [n + 4 * i + np.array([(0, 1, 2), (0, 2, 3)]) for i in range(len(R))]).astype(np.int32); me = bpy.data.meshes.new('unwrap'); me.vertices.add(len(P)); me.vertices.foreach_set('co', P.astype(np.float32).ravel()); me.loops.add(Q.size); me.loops.foreach_set('vertex_index', Q.ravel()); me.polygons.add(len(Q)); me.polygons.foreach_set('loop_start', np.arange(0, Q.size, 3, dtype=np.int32)); me.update(calc_edges=True); t = bpy.data.objects.new('unwrap', me); bpy.context.scene.collection.objects.link(t); me.uv_layers.new(name='light'); [x.select_set(False) for x in bpy.context.selected_objects]; t.select_set(True); bpy.context.view_layer.objects.active = t; bpy.context.scene.tool_settings.mesh_select_mode = (False, False, True)
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(64), island_margin=0., area_weight=0., correct_aspect=False, scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT'); say('unwrapped')
        uv = np.empty(len(Q) * 6, np.float32); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 3, 2); m = len(F); uv[:m] *= (np.sqrt(A3.sum() / e(uv[:m]).sum()) * w)[:, None, None]
        for i, (x, y) in enumerate(R): c = np.array([(0, 0), (x, 0), (x, y), (0, y)]); uv[m + 2 * i], uv[m + 2 * i + 1] = c[[0, 1, 2]], c[[0, 2, 3]]
        uv /= 60; me.uv_layers[0].data.foreach_set('uv', uv.astype(np.float32).ravel()); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True, rotate_method='CARDINAL', margin_method='FRACTION', margin=margin, shape_method=shape, scale=True); bpy.ops.object.mode_set(mode='OBJECT'); q = np.empty(len(Q) * 6, np.float32); me.uv_layers[0].data.foreach_get('uv', q); q = q.reshape(-1, 3, 2)
        s.L = np.zeros((len(s.F), 3, 2)); s.L[own] = q[:m]
        for i, (f, p, lo, hi) in enumerate(flat): c = q[m + 2 * i]; d = (p - lo) / (hi - lo); s.L[f] = c[0] + d[..., :1] * (c[1] - c[0]) + d[..., 1:] * (c[2] - c[1])
        bpy.data.objects.remove(t); s.o.data.uv_layers.new(name='light').data.foreach_set('uv', s.L.astype(np.float32).ravel()); say('packed: filled', round(float(e(q).sum()), 2), 'dots per metre at 2048:', round(2048 * math.sqrt(e(q[:m]).sum() / (A3 * w ** 2).sum())))
    def bake(s, size, samples):
        """Measured on the graphics card, then cleaned of its grain"""
        gpu(); sc = bpy.context.scene; me = s.o.data; im = bpy.data.images.new('light', size, size, float_buffer=True); im.colorspace_settings.name = 'Linear Rec.709'; me.uv_layers.active = me.uv_layers['light']; me.uv_layers['light'].active_render = True
        for m in me.materials: n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.image = im; n.name = 'bake'; m.node_tree.nodes.active = n
        for o in bpy.context.selected_objects: o.select_set(False)
        s.o.select_set(True); bpy.context.view_layer.objects.active = s.o; b = sc.render.bake; b.use_pass_direct = b.use_pass_indirect = True; b.use_pass_color = False; b.margin = 6; b.margin_type = 'EXTEND'; sc.cycles.samples = samples; sc.cycles.use_adaptive_sampling = True; sc.cycles.adaptive_threshold = .02; sc.cycles.max_bounces = 7; sc.cycles.diffuse_bounces = 5; sc.cycles.sample_clamp_indirect = 6; sc.cycles.caustics_reflective = sc.cycles.caustics_refractive = False
        bpy.ops.object.bake(type='DIFFUSE'); say('baked'); im.filepath_raw = OUT + s.name + '-raw.exr'; im.file_format = 'OPEN_EXR'; im.save(); px = clean(s.name, im.filepath_raw, size); np.save(OUT + s.name + '-light.npy', px.astype(np.float16)); say('light kept')

    # ── For the site ──
    def write(s, **more):
        chunks, arrays, meta, at = [], {}, {}, 0; W = s.V[np.unique(s.F[np.isin(s.mat, [i for i, k in enumerate(s.names) if k[-1] != '*'])])]; mid = (W.max(0) + W.min(0)) / 2; s0 = float(np.abs(W - mid).max()) / 32767; W = s.V # float(np.abs(W - W.mean(0)).max()) / 32767; mid = W.mean(0)
        for i, k in enumerate(s.names):
            if k[-1] == '*': continue
            on = s.mat == i; f = s.F[on].ravel(); n = np.round(s.N.reshape(-1, 3, 3)[on].reshape(-1, 3) * 127).astype(np.int8); t = s.T.reshape(-1, 3, 2)[on].reshape(-1, 2); l = s.L[on].reshape(-1, 2) if hasattr(s, 'L') else t * 0; tm = (t.max(0) + t.min(0)) / 2; ts = max(float(np.abs(t - tm).max()), 1e-6) / 32767; p = np.round((W[f] - mid) / s0).astype(np.int16); t = np.round((t - tm) / ts).astype(np.int16); l = np.round(np.clip(l, 0, 1) * 65535).astype(np.uint16)
            key = np.column_stack([p, n, t, l.astype(int)]); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); order = np.argsort(first); rank = np.empty_like(order); rank[order] = np.arange(len(order)); first = first[order]; idx = rank[inv.reshape(-1)]
            meta[k] = dict(uv=[ts, float(tm[0]), float(tm[1])], n=len(first))
            for name, x in ((k + '_p', p[first]), (k + '_n', n[first]), (k + '_t', t[first]), (k + '_l', l[first]), (k + '_i', idx.astype(np.uint16 if len(first) < 65536 else np.uint32))): b = x.tobytes(); b += b'\0' * (-len(b) % 4); arrays[name] = [{'int16': 'i2', 'uint16': 'u2', 'int8': 'i1', 'uint32': 'u4'}[x.dtype.name], at, x.size]; chunks.append(b); at += len(b)
        head = json.dumps(dict(meta=dict(scale=s0, mid=mid.tolist(), matters=meta, plain=[[*c, r, m] for c, r, m in PLAIN.values()], **more), arrays=arrays)).encode(); head += b' ' * (-len(head) % 4); open(OUT + s.name + '.bin', 'wb').write(struct.pack('<I', len(head)) + head + b''.join(chunks)); say(s.name + '.bin', sum(m['n'] for m in meta.values()), 'points', (len(head) + at) // 1024, 'KB')

def clean(name, path, size):
    """The grain of the calculation, taken off by the denoiser Cycles uses for its pictures"""
    sc = bpy.data.scenes.new('clean'); t = bpy.data.node_groups.new('clean', 'CompositorNodeTree'); sc.compositing_node_group = t; t.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor'); i, d, o = t.nodes.new('CompositorNodeImage'), t.nodes.new('CompositorNodeDenoise'), t.nodes.new('NodeGroupOutput'); i.image = bpy.data.images.load(path); i.image.colorspace_settings.name = 'Linear Rec.709'; t.links.new(i.outputs[0], d.inputs[0]); t.links.new(d.outputs[0], o.inputs[0])
    sc.render.resolution_x = sc.render.resolution_y = size; sc.render.resolution_percentage = 100; sc.view_settings.view_transform = 'Raw'; sc.camera = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(sc.camera); sc.render.image_settings.file_format = 'OPEN_EXR'; sc.render.image_settings.color_depth = '16'; sc.render.filepath = OUT + name + '-light.exr'; bpy.ops.render.render(write_still=True, scene=sc.name); r = bpy.data.images.load(sc.render.filepath); r.colorspace_settings.name = 'Linear Rec.709'; px = np.empty(size * size * 4, np.float32); r.pixels.foreach_get(px); return np.clip(px.reshape(size, size, 4)[..., :3], 0, None)

def gpu():
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'METAL'; pr.get_devices()
    for d in pr.devices: d.use = d.type == 'METAL'
    sc.cycles.device = 'GPU'; sc.cycles.use_denoising = True

def matters(strength, pictures={}):
    """What things are made of, near enough for the light to bounce and for a trial picture"""
    made = {}; img = lambda path, data=False: (lambda i: (setattr(i.colorspace_settings, 'name', 'Non-Color' if data else 'sRGB'), i)[1])(bpy.data.images.load(path, check_existing=True))
    def make(k):
        if k in made: return made[k]
        m = made[k] = bpy.data.materials.new(k); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; uv = nt.nodes.new('ShaderNodeUVMap'); uv.uv_map = 'matter'
        def tex(im, to, interp='Linear', out='Color'): n = nt.nodes.new('ShaderNodeTexImage'); n.image = im; n.interpolation = interp; nt.links.new(uv.outputs[0], n.inputs[0]); [nt.links.new(n.outputs[out], t) for t in to]; return n
        def tint(im, colour):
            n = tex(im, []); x = nt.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs[0].default_value = 1; nt.links.new(n.outputs[0], x.inputs[6]); x.inputs[7].default_value = (*colour, 1); nt.links.new(x.outputs[2], b.inputs['Base Color'])
        flat = dict(silk=((30, 92, 96), .6, 0), plaster=((196, 176, 140), .9, 0), chased=((196, 138, 54), .4, 1), painted=((58, 54, 44), .5, .3), coffer=((70, 66, 44), .5, .4), runner=((24, 30, 66), .9, 0), carpet=((88, 22, 18), .9, 0), brocade=((150, 104, 52), .6, 0), seals=((130, 26, 18), .6, 0), tags=((30, 20, 14), .4, 0), couplet=((206, 184, 140), .9, 0), scroll=((214, 194, 150), .9, 0), mask=((8, 6, 6), 1, 0))
        if k == 'wood': tint(img(WORK + 'wood/dark_wood_Diffuse.jpg'), strength.get('wood', (.62, .5, .5))); b.inputs['Roughness'].default_value = .36
        elif k == 'floor': tint(img(SITE + 'large_floor_tiles_02_diffuse.jpg'), strength.get('floor', (.34, .33, .34))); b.inputs['Roughness'].default_value = .24
        elif k == 'planks': tint(img(SITE + 'dark_wooden_planks_diffuse.jpg'), strength.get('planks', (.6, .42, .32))); b.inputs['Roughness'].default_value = .35
        elif k == 'plain':
            im = bpy.data.images.new('plain', CELLS, CELLS); im2 = bpy.data.images.new('plain2', CELLS, CELLS); im2.colorspace_settings.name = 'Non-Color'; a = np.ones((CELLS, CELLS, 4), np.float32); c = a.copy()
            for i, (rgb, r, me) in enumerate(PLAIN.values()): y, x = CELLS - 1 - i // CELLS, i % CELLS; a[y, x, :3] = np.array(rgb) / 255; c[y, x, :3] = (1, r, me)
            im.pixels.foreach_set(a.ravel()); im2.pixels.foreach_set(c.ravel()); tex(im, [b.inputs['Base Color']], 'Closest'); n = tex(im2, [], 'Closest'); sp = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(n.outputs[0], sp.inputs[0]); nt.links.new(sp.outputs[1], b.inputs['Roughness']); nt.links.new(sp.outputs[2], b.inputs['Metallic'])
        elif k == 'props': tex(img(WORK + 'out/props-map.png'), [b.inputs['Base Color']]); n = tex(img(WORK + 'out/props-orm.png', True), []); sp = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(n.outputs[0], sp.inputs[0]); nt.links.new(sp.outputs[1], b.inputs['Roughness']); nt.links.new(sp.outputs[2], b.inputs['Metallic'])
        elif len(strength.get(k, ())) == 2:
            nt.nodes.remove(b); e = nt.nodes.new('ShaderNodeEmission'); nt.links.new(e.outputs[0], nt.nodes['Material Output'].inputs[0]); c, e.inputs[1].default_value = strength[k]
            if k in pictures or k == 'glow':
                n = tex(img(pictures.get(k, WORK + 'out/props-map.png')), []); x = nt.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs[0].default_value = 1; nt.links.new(n.outputs[0], x.inputs[6]); x.inputs[7].default_value = (*c, 1); nt.links.new(x.outputs[2], e.inputs[0])
            else: e.inputs[0].default_value = (*c, 1)
            lp = nt.nodes.new('ShaderNodeLightPath')
            if k == 'glow': f = nt.nodes.new('ShaderNodeMapRange'); nt.links.new(lp.outputs['Is Camera Ray'], f.inputs[0]); f.inputs[3].default_value = e.inputs[1].default_value; f.inputs[4].default_value = 4; nt.links.new(f.outputs[0], e.inputs[1])
            if k in ('night', 'garden'): t = nt.nodes.new('ShaderNodeBsdfTransparent'); x = nt.nodes.new('ShaderNodeMixShader'); nt.links.new(lp.outputs['Is Shadow Ray'], x.inputs[0]); nt.links.new(e.outputs[0], x.inputs[1]); nt.links.new(t.outputs[0], x.inputs[2]); nt.links.new(x.outputs[0], nt.nodes['Material Output'].inputs[0])
        elif k in pictures: tex(img(pictures[k]), [b.inputs['Base Color']]); b.inputs['Roughness'].default_value = .8
        else: c, r, me = flat.get(k, ((190, 170, 130), .8, 0)); b.inputs['Base Color'].default_value = (*lin(c), 1); b.inputs['Roughness'].default_value = r; b.inputs['Metallic'].default_value = me
        if k in ('scroll', 'roller', 'brush'):   # they move: what is underneath must know the light too
            lp, t, x, y = nt.nodes.new('ShaderNodeLightPath'), nt.nodes.new('ShaderNodeBsdfTransparent'), nt.nodes.new('ShaderNodeMixShader'), nt.nodes.new('ShaderNodeMath'); y.operation = 'MAXIMUM'; nt.links.new(lp.outputs['Is Shadow Ray'], y.inputs[0]); nt.links.new(lp.outputs['Is Diffuse Ray'], y.inputs[1]); nt.links.new(y.outputs[0], x.inputs[0]); nt.links.new(b.outputs[0], x.inputs[1]); nt.links.new(t.outputs[0], x.inputs[2]); nt.links.new(x.outputs[0], nt.nodes['Material Output'].inputs[0])
        return m
    return make
SITE = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../public/palais')) + '/'

def view(path, x, z, yaw, y=2.25, pitch=1., fov=43, shift=.17, res=(960, 540), samples=40, exposure=0.):
    """As the visitor sees it: `shift` moves the subject to the right"""
    gpu(); sc = bpy.context.scene; c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); sc.collection.objects.link(o); a, b = math.radians(yaw), math.radians(pitch); v = Vector((-math.sin(a) * math.cos(b), math.sin(b), -math.cos(a) * math.cos(b))); o.location = UP @ Vector((x, y, z)); o.rotation_euler = (UP.to_3x3() @ v).to_track_quat('-Z', 'Y').to_euler(); c.sensor_fit = 'VERTICAL'; c.angle_y = math.radians(fov); c.clip_start = .05
    c.shift_x = -shift * res[0] / res[1] if shift else 0; sc.camera = o; sc.render.resolution_x, sc.render.resolution_y = res; sc.cycles.samples = samples; sc.cycles.use_adaptive_sampling = True; sc.cycles.max_bounces = 7; sc.cycles.sample_clamp_indirect = 6; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = exposure; sc.render.image_settings.file_format = 'JPEG'; sc.render.image_settings.quality = 90; sc.render.filepath = path; bpy.ops.render.render(write_still=True); say(os.path.basename(path))
