"""
The same dragon as a piece of embroidery, for something a hand wide seen from three metres: a thinner body, a bigger
head and bigger claws, and in place of small relief what a needle does. Round the shapes a cord of silver, on the
body rows of blue scales and a banded belly, silver for the crest, the claws and the head; clouds of blue silk and
the pearl it is after; two cords around it all.

    ./bl.sh sewn.py [size]     (after skin.py and clouds.py; writes $PALAIS_WORK/dragon/out/sewn.raw)

Three grey pictures side by side: how high the thread stands; what it is (0 bare satin, half blue silk, 1 silver);
how far along the dragon (0 its tail, 1 its head) and past it, the pearl.
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from art import *
SIZE = int(argv[0]) if argv else 512; BIG = SIZE * 4; HALF = 1.0
pts = []
for i in range(40):
    k = i / 39; a = -.20 * math.pi - k * 2.98 * math.pi; r = .70 + .075 * math.sin(k * 33 + 1.2) * (1 - .75 * sm(k, .6, .8)) - .47 * sm(k, .50, 1); pts.append((math.cos(a) * r, math.sin(a) * r, k * .5))
items = dragon(pts, .054, [(.22, 1), (.385, 1), (.56, 1), (.735, 1)], .12, 3.1, 2.0, .02, (1.8, 1.25))
WHAT = {k: i + 1 for i, k in enumerate(('body', 'fin', 'leg', 'tail', 'head', 'mane'))}
mat = bpy.data.materials.new('a'); mat.use_nodes = True; nt = mat.node_tree; nt.nodes.clear(); out = nt.nodes.new('ShaderNodeOutputMaterial'); em = nt.nodes.new('ShaderNodeEmission'); at = nt.nodes.new('ShaderNodeAttribute'); at.attribute_name = 'a'; nt.links.new(at.outputs['Color'], em.inputs[0]); nt.links.new(em.outputs[0], out.inputs[0])
form = bpy.data.materials.new('b'); form.use_nodes = True; nt = form.node_tree; nt.nodes.clear(); out = nt.nodes.new('ShaderNodeOutputMaterial'); em = nt.nodes.new('ShaderNodeEmission'); g = nt.nodes.new('ShaderNodeNewGeometry'); a = nt.nodes.new('ShaderNodeSeparateXYZ'); b = nt.nodes.new('ShaderNodeSeparateXYZ'); ao = nt.nodes.new('ShaderNodeAmbientOcclusion'); ao.samples = 16; ao.inputs['Distance'].default_value = .035; c = nt.nodes.new('ShaderNodeCombineXYZ')
for x, y in ((g.outputs['Position'], a.inputs[0]), (g.outputs['Normal'], b.inputs[0]), (a.outputs[1], c.inputs[0]), (b.outputs[1], c.inputs[1]), (ao.outputs['AO'], c.inputs[2]), (c.outputs[0], em.inputs[0]), (em.outputs[0], out.inputs[0])): nt.links.new(x, y)
for what, along, v, f in items:
    o = obj(what, v, tri(f) if f.shape[1] == 4 else f, mat); m = o.data.attributes.new('a', 'FLOAT_COLOR', 'POINT'); n = len(v); val = np.ones((n, 4), np.float32); val[:, 0] = along; val[:, 2] = WHAT[what]
    # across the body: -1 its belly .. 1 its back
    val[:, 1] = np.tile(np.sin(np.arange(288) / 288 * 2 * math.pi - math.pi / 2), n // 288) if what == 'body' else 0; m.data.foreach_set('color', val.ravel())
print('built', round(time.time() - t0), 's')
gpu(); sc = bpy.context.scene; sc.cycles.use_denoising = False; sc.render.film_transparent = True; sc.view_settings.view_transform = 'Raw'
cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = 2 * HALF; o = bpy.data.objects.new('c', cam); sc.collection.objects.link(o); o.location = (0, -5, 0); o.rotation_euler = (math.pi / 2, 0, 0); sc.camera = o
sc.render.resolution_x = sc.render.resolution_y = BIG; sc.render.image_settings.file_format = 'OPEN_EXR'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.image_settings.color_depth = '32'; sc.cycles.pixel_filter_type = 'BOX'; sc.cycles.filter_width = .01
def seen(name, samples, over=None):
    sc.cycles.samples = samples; bpy.context.view_layer.material_override = over; sc.render.filepath = OUT + name; bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(OUT + name); im.colorspace_settings.name = 'Non-Color'; px = np.empty(BIG * BIG * 4, np.float32); im.pixels.foreach_get(px); return px.reshape(BIG, BIG, 4)
a, b = seen('sewn-a.exr', 1)[::-1], seen('sewn-b.exr', 8, form)[::-1]; print('seen', round(time.time() - t0), 's')

# ── What a needle makes of it ──
CX, CY, FIT = .025, .105, .965                                     # where the dragon's middle is in its own picture, how much of the round it fills
u = (np.arange(BIG) + .5) / BIG * 2 - 1; X, Y = np.meshgrid(u, -u)                              # the round, y up
ix, iy = (np.clip(((v / FIT + c) * .5 + .5) * BIG, 0, BIG - 1).astype(int) for v, c in ((X, CX), (-Y, -CY)))
A, B_ = a[iy, ix], b[iy, ix]; on = A[..., 3] > .5; what = np.where(on, np.round(A[..., 2]).astype(int), 0); far = np.where(on, B_[..., 0], 9.); is_ = lambda *k: np.isin(what, [WHAT[x] for x in k])
S_ = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def spread(v, n, f=np.minimum):
    """The least (or the most) of what is around, n steps away."""
    for i in range(n):
        for ax in (0, 1):
            v = f(v, f(np.roll(v, 1, ax), np.roll(v, -1, ax)))
    return v
def soft(v, r):
    for _ in range(3):
        for ax in (0, 1): c = np.cumsum(np.pad(v, [(r + 1, r) if k == ax else (0, 0) for k in (0, 1)], mode='edge'), ax); v = (np.take(c, range(2 * r + 1, c.shape[ax]), ax) - np.take(c, range(0, c.shape[ax] - 2 * r - 1), ax)) / (2 * r + 1)
    return v
px = BIG / 1024
shade = (-B_[..., 1]).clip(0, 1) ** .8 * (.25 + .75 * B_[..., 2].clip(0, 1))
high, matter, along = np.zeros((BIG, BIG)), np.zeros((BIG, BIG)), np.where(on, A[..., 0], 0.)
def lay(mask, h, m): high[mask] = np.broadcast_to(h, mask.shape)[mask]; matter[mask] = np.broadcast_to(m, mask.shape)[mask]
# Crest, claws, head: silver, with their own relief; mane and tail of blue silk with silver tips
lay(is_('fin', 'leg', 'head'), .28 + .72 * shade, 1.); hair = is_('mane', 'tail'); lay(hair, .20 + .75 * shade, np.where(shade > .80, 1., .5))
# The body: a silver cord on both sides, scales on its back, bands on its belly
R, LONG = .054, 1.
s, c = A[..., 0], np.arcsin(A[..., 1].clip(-1, 1)) / (math.pi / 2); body = is_('body')
TURNS = 62; k = s * TURNS; rows = np.zeros_like(s); edge = np.full(s.shape, 9.)
for q, (at, wide) in enumerate(((-.02, .40), (.30, .40))):
    f = (k + .5 * q) % 1; d = np.hypot((f - .10) * 1.0, (c - at) / wide * .62); edge = np.minimum(edge, np.abs(d - .50) + 9 * (f < .10)); rows = np.maximum(rows, np.clip(1 - d / .62, 0, 1))
back = c > -.26; lay(body & back, .22 + .45 * rows, .5); lay(body & back & (edge < .085), .62, 1.)
band = (s * TURNS * 1.5) % 1; lay(body & ~back, .30 + .25 * np.sin(band * math.pi), .5); lay(body & ~back & (band < .26), .60, 1.)
rim = np.abs(A[..., 1]); lay(body & (rim > .80), .80, 1.)
# What is in front stands clear of what is behind
gap = on & (far - spread(far, round(5 * px)) > .030) & (what != 0); lay(gap, 0., 0.)
# Clouds of blue silk in the hollows, and the pearl
curl = np.fromfile(OUT + 'curl.raw', np.uint8).reshape(160, 192, 2).astype(float) / 255; free = spread(on.astype(float), round(7 * px), np.maximum) < .5
def cloud(x, y, wide, turn, flip=1):
    dx, dy = X - x, Y - y; p = (dx * math.cos(turn) + dy * math.sin(turn)) * flip / wide + .5; q = -(-dx * math.sin(turn) + dy * math.cos(turn)) / wide * 1.2 + .5
    i, j = p * 191, q * 159; ok = (i > 0) & (i < 190) & (j > 0) & (j < 158) & free; i0, j0 = np.floor(i[ok]).astype(int), np.floor(j[ok]).astype(int); fx, fy = i[ok] - i0, j[ok] - j0
    v = curl[j0, i0] * ((1 - fx) * (1 - fy))[:, None] + curl[j0, i0 + 1] * (fx * (1 - fy))[:, None] + curl[j0 + 1, i0] * ((1 - fx) * fy)[:, None] + curl[j0 + 1, i0 + 1] * (fx * fy)[:, None]
    h, m = np.zeros(X.shape), np.zeros(X.shape, bool); h[ok] = v[:, 0]; m[ok] = v[:, 1] > .5; lay(m, .15 + .5 * h, np.where(h > .70, .72, .42))
CLOUDS = [(.06, -.20, .30, .2), (.40, -.22, .24, -.5, -1), (-.10, .62, .22, .1), (.36, .52, .17, -.6), (-.62, -.02, .17, 1.2), (.62, .62, .26, -.9), (.76, -.42, .20, -1.9), (.30, -.77, .26, 3.0), (-.32, -.80, .24, 2.7), (-.77, -.50, .20, 2.2), (-.80, .42, .20, 1.0), (-.52, .74, .24, .7), (.10, .86, .18, 0)]
for q in CLOUDS: cloud(*q)
PEARL = (.33, .22); d = np.hypot(X - PEARL[0], Y - PEARL[1]); lay((d < .058) & free, .35 + .65 * np.sqrt(np.clip(1 - (d / .058) ** 2, 0, 1)), 1.); along[d < .16] = 1
for turn, long in ((.3, .13), (1.15, .16), (2.0, .13)):
    # (three tongues of fire on it)
    w = (X - PEARL[0]) * math.cos(turn) + (Y - PEARL[1]) * math.sin(turn); v = -(X - PEARL[0]) * math.sin(turn) + (Y - PEARL[1]) * math.cos(turn); t = (w - .066) / long; mid = .022 * np.sin(t * 5); lay((t > 0) & (t < 1) & (np.abs(v - mid) < .016 * (1 - t).clip(0) ** .7) & free, .7, 1.)
# Two cords around it, twisted
r, th = np.hypot(X, Y), np.arctan2(Y, X)
for at, wide, n in ((.962, .024, 130), (.912, .013, 170)):
    d = np.abs(r - at) / wide; lay(d < 1, (1 - d ** 2).clip(0, 1) ** .5 * (.55 + .45 * np.sin(th * n + (r - at) / wide * 2.4)), 1.)
lay(r > .99, 0., 0.)
# What is not the dragon takes fire with the part of it that is nearest
w = on.astype(float); near = along * w; full = np.zeros_like(near); has = np.zeros_like(near)
for q in (4, 10, 24, 60): g, m = soft(near, round(q * px)), soft(w, round(q * px)); new = (has < .5) & (m > .02); full[new] = (g / np.maximum(m, 1e-6))[new]; has[new] = 1
along = np.where(on | (np.hypot(X - PEARL[0], Y - PEARL[1]) < .16), along, full)
small = lambda v: v.reshape(SIZE, 4, SIZE, 4).mean((1, 3)); high, matter, along = small(high), small(matter), small(along)
np.round(np.concatenate([high, matter, along], 1).clip(0, 1) * 255).astype(np.uint8).tofile(OUT + 'sewn.raw'); print('sewn', SIZE, round(time.time() - t0), 's')
