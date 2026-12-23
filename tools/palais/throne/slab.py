"""
The marble slab in the middle of the giant's stairs: a dragon that faces whoever comes, coiled among clouds above the
sea. Carved for real and lit here, seen as the visitor sees it (the slab leans away: it looks almost square).

    ./bl.sh slab.py [height] [samples]     (after skin.py and clouds.py; writes $PALAIS_WORK/dragon/out/slab.png)

Red: what the moon lights. Green: what the open sky lights. Blue: what the gold of the giant's lap lights, from above.
Square roots, to keep the shadows.
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from art import *
TALL, SAMP = (int(argv[0]) if argv else 664), (int(argv[1]) if len(argv) > 1 else 96)
WIDE = 1.156                                                      # half its width, for half its height of 1
rnd = np.random.default_rng(5)
unit = lambda v: np.asarray(v, float) / np.linalg.norm(v)

# ── The dragon: a coil around the slab, tail first, that turns in on itself and comes toward us ──
R = .112
pts = [(1.06, -.20, .02), (.98, -.44, .03), (.72, -.63, .05), (.30, -.72, .07), (-.20, -.71, .09), (-.64, -.58, .10), (-.94, -.27, .11), (-1.00, .14, .12), (-.84, .53, .13), (-.46, .78, .14),
       (.04, .84, .15), (.52, .76, .16), (.86, .50, .17), (.95, .12, .18), (.80, -.20, .20), (.50, -.33, .23), (.24, -.20, .26), (.10, .04, .24)]
items = [i for i in dragon(pts, R, [], .25, 1., 1.75, crest=(1.1, .72)) if i[0] not in ('head', 'mane')]
# Its legs lie flat, so that their five claws show: two raised beside its head, two below
LEG = join([leg_core(.02).mesh()] + leg_soft())
def leg(x, y, z, turn, s, side, lift=.12):
    """From (x, y), its knee toward `turn`; `side` -1 for its mirror image."""
    v, f = LEG; c, n = math.cos(turn), math.sin(turn); a, b = v[:, 0] * side, v[:, 1]; up = (v[:, 2] * .8 + .30) * np.clip(.30 + .9 * np.hypot(v[:, 0], v[:, 1]), 0, 1) - .30     # its shoulder sinks in the body
    items.append(('leg', .5, np.stack([a * c - b * n, a * n + b * c, up + np.hypot(a, b) * lift], 1) * s + [x, y, z], f if side == 1 else f[:, ::-1]))
leg(-1.0, .24, .09, math.pi + .42, .215, -1, .15); leg(-.90, -.36, .08, .35, .205, 1, .15); leg(.93, .40, .13, math.pi - .30, .200, 1, .13)
def head(p, ahead, up, s):
    T = unit(ahead); U = np.asarray(up, float); U = unit(U - T * (U @ T)); Sd = np.cross(U, T); put = lambda what, v, f: items.append((what, 1, (v[:, :1] * Sd + v[:, 1:2] * U + v[:, 2:] * T) * s + p, f))
    hc = head_core(.012); put('head', *hc.mesh()); sd, md = head_soft(); put('mane', *join(both(sd) + md)); put('head', *join(both(teeth()) + [tongue()]))
    v, f = ball(EYE, EYE_R, 80, 120); d = unit([.45, -.05, .9]); an = np.arccos(np.clip((v - EYE) @ d / EYE_R, -1, 1)); v = EYE + (v - EYE) * (1 - .16 * np.exp(-((an - .66) / .10) ** 2) - .30 * (an < .26))[:, None]; put('head', *join(both([(v, f)])))
head(np.array([0, .07, .22]), (0, -.16, 1), (0, 1, 0), .47)

# ── Behind it: clouds, and the sea at its feet ──
nx, ny = 1500, 1300; X, Y = np.meshgrid(np.linspace(-WIDE - .02, WIDE + .02, nx), np.linspace(-1.02, 1.02, ny)); H = .012 * np.sin(X * 23 + 3 * np.sin(Y * 11)) * np.sin(Y * 19)
S_ = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
curl = np.fromfile(OUT + 'curl.raw', np.uint8).reshape(160, 192, 2).astype(float) / 255
def cloud(x, y, wide, turn=0., flip=1, up=.05):
    global H
    dx, dy = X - x, Y - y; p = (dx * math.cos(turn) + dy * math.sin(turn)) * flip / wide + .5; q = -(-dx * math.sin(turn) + dy * math.cos(turn)) / wide * 1.2 + .5; i, j = p * 191, q * 159; ok = (i > 0) & (i < 190) & (j > 0) & (j < 158)
    i0, j0 = np.floor(i[ok]).astype(int), np.floor(j[ok]).astype(int); fx, fy = i[ok] - i0, j[ok] - j0; v = curl[j0, i0] * ((1 - fx) * (1 - fy))[:, None] + curl[j0, i0 + 1] * (fx * (1 - fy))[:, None] + curl[j0 + 1, i0] * ((1 - fx) * fy)[:, None] + curl[j0 + 1, i0 + 1] * (fx * fy)[:, None]
    new = H[ok]; k = v[:, 1] > .5; new[k] = up + .16 * wide * 4 * (v[k, 0] - .35); H[ok] = new
def trail(x, y, long, turn, thick=.030, up=.03, wave=.05):
    """A streamer of cloud, thinning as it goes."""
    global H
    dx, dy = X - x, Y - y; u = (dx * math.cos(turn) + dy * math.sin(turn)) / long; v = -dx * math.sin(turn) + dy * math.cos(turn) - wave * np.sin(u * 7.5); w = thick * np.clip(1 - u, 0, 1) ** .6; ok = (u > 0) & (u < 1); e = np.abs(v) / np.maximum(w, 1e-4); h = up + .07 * np.sqrt(np.clip(1 - e * e, 0, 1)); m = ok & (e < 1); H = np.where(m, np.maximum(H, h), H)
for x in np.arange(-1.1, 1.2, .29):
    for j, y in enumerate(np.arange(-.55, 1.1, .27)):
        a = rnd.uniform(-.5, .5); cloud(x + (j % 2) * .145 + rnd.uniform(-.03, .03), y + rnd.uniform(-.03, .03), rnd.uniform(.20, .27), a, 1 if rnd.random() < .5 else -1, .03 + .02 * rnd.random()); trail(x + (j % 2) * .145, y - .08, .30, a + (math.pi if rnd.random() < .5 else 0), .022)
for x, y, w, a in ((-.98, .92, .34, .3), (.99, .93, .34, -.3), (-.98, -.58, .30, 1.1), (1.0, -.62, .30, -1.1), (.60, .30, .27, -.4), (-.60, .22, .27, .5), (-.50, -.26, .25, -.3)): cloud(x, y, w, a, 1, .07)
# and large ones inside its ring: from the gate, the whole slab must look alive
for x, y, w, a, flip in ((-.46, .52, .34, .2, 1), (.42, .56, .34, -.3, -1), (-.66, -.02, .34, -.5, -1), (.60, .06, .34, .4, 1), (-.10, -.46, .36, .3, 1), (.96, -.72, .36, -.2, -1), (-.98, .90, .36, .5, 1), (.98, .88, .36, -.4, -1)): cloud(x, y, w, a, flip, .10); trail(x, y - w * .28, .34, a + (0 if flip > 0 else math.pi), .034, .09)
# Three rows of waves, one before the other, and rocks that stand in them
for k, (base, r) in enumerate(((-.66, .20), (-.78, .19), (-.90, .18))):
    step = r * 1.55; c = (np.round((X + (k % 2) * step / 2) / step) * step - (k % 2) * step / 2); d = np.hypot(X - c, (Y - base + r * .9) * 1.05) / r; h = .12 + .06 * k + .034 * np.cos(d * 15.7) * (d > .10); H = np.where(d < 1, np.maximum(h + .02 * (1 - d), 0), np.where(Y < base - r * .5, .08 + .06 * k, H))
# The pearl it plays with, on fire
PEARL = (-.40, -.36)
for turn, long in ((1.1, .18), (1.7, .24), (2.3, .26), (2.9, .20)): trail(PEARL[0] + .04 * math.cos(turn), PEARL[1] + .04 * math.sin(turn), long, turn, .034, .22, .016)
i, j = np.meshgrid(np.arange(ny - 1), np.arange(nx - 1), indexing='ij'); ground = (np.stack([X, Y, H], -1).reshape(-1, 3), np.stack([i * nx + j, i * nx + j + 1, (i + 1) * nx + j + 1, (i + 1) * nx + j], -1).reshape(-1, 4))
v, f = ball(np.array([*PEARL, .36]), .075, 48, 64); items.append(('pearl', 0, v, f))

# White where hands and rain have polished it, grey in the hollows
white = flat_mat('marble', (.86, .86, .86), .42); worn = flat_mat('worn', (.5, .5, .5), .7); nt = worn.node_tree; a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'a'; nt.links.new(a.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Base Color'])
for what, _, v, f in items: obj(what, v, tri(f) if f.shape[1] == 4 else f, white)
m = obj('ground', *ground, worn).data.attributes.new('a', 'FLOAT_COLOR', 'POINT'); m.data.foreach_set('color', np.repeat((.055 + .60 * S_(H, .02, .13) + .17 * S_(H, .14, .22)).ravel()[:, None], 4, 1).astype(np.float32).ravel())
# The frame it is sunk in keeps the light from its edges
for x, y, w, h in ((0, 1.12, 3, .24), (0, -1.12, 3, .24), (-WIDE - .12, 0, .24, 3), (WIDE + .12, 0, .24, 3)):
    q = np.array([[a * w / 2 + x, b * h / 2 + y, z] for z in (-.1, .20) for b in (-1, 1) for a in (-1, 1)]); obj('frame', q, np.array([[0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]]), white, False)
print('built', round(time.time() - t0), 's')

gpu(); sc = bpy.context.scene; sc.cycles.samples = SAMP; sc.cycles.max_bounces = 3; sc.view_settings.view_transform = 'Raw'; sc.render.film_transparent = False
cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = 2 * WIDE; o = bpy.data.objects.new('c', cam); sc.collection.objects.link(o); o.location = (0, -5, 0); o.rotation_euler = (math.pi / 2, 0, 0); sc.camera = o
sc.render.resolution_x, sc.render.resolution_y = round(TALL * WIDE), TALL; sc.render.image_settings.file_format = 'OPEN_EXR'; sc.render.image_settings.color_mode = 'RGB'
w = bpy.data.worlds.new('w'); w.use_nodes = True; sc.world = w; sky = w.node_tree.nodes['Background'].inputs
l = bpy.data.lights.new('l', 'SUN'); lamp = bpy.data.objects.new('l', l); sc.collection.objects.link(lamp)
def seen(name, open_sky, power, way=(0, 0, 1), soft=5.):
    sky['Color'].default_value = (1, 1, 1, 1); sky['Strength'].default_value = open_sky; l.energy = power; l.angle = math.radians(soft); lamp.rotation_euler = (UP @ Vector(way)).to_track_quat('Z', 'Y').to_euler()
    sc.render.filepath = OUT + 'slab.exr'; bpy.ops.render.render(write_still=True); im = bpy.data.images.load(OUT + 'slab.exr'); im.colorspace_settings.name = 'Non-Color'; px = np.empty(im.size[0] * im.size[1] * 4, np.float32); im.pixels.foreach_get(px); out = px.reshape(im.size[1], im.size[0], 4)[..., 1].copy(); bpy.data.images.remove(im); os.remove(OUT + 'slab.exr'); print(name, round(float(out.mean()), 3), round(float(np.quantile(out, .99)), 3), round(time.time() - t0), 's'); return out
moon = seen('moon', 0, 3.4, (-.44, .60, .67), 7); dome = seen('sky', 1, 0); gold = seen('gold', 0, 3.4, (.05, .86, .42), 24)
out = np.sqrt(np.stack([moon, dome, gold, np.ones_like(moon)], -1).clip(0, 1)); im = bpy.data.images.new('slab', out.shape[1], out.shape[0]); im.colorspace_settings.name = 'Non-Color'; im.pixels.foreach_set(out.astype(np.float32).ravel()); im.filepath_raw = OUT + 'slab.png'; im.file_format = 'PNG'; im.save(); print('slab', out.shape, round(time.time() - t0), 's')
