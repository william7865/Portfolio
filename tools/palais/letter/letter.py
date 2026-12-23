"""
What the letter to the emperor is made of: the gold seal that closes it, the lacquer rollers, the indigo paper.

    ./bl.sh letter.py [samples]     (after ../throne/skin.py; writes $PALAIS_WORK/letter/*.png, then node publish.mjs)
"""
import sys, os, importlib.util; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE + '/../throne')
from coiled import *
spec = importlib.util.spec_from_file_location('turned', HERE + '/../rooms/kit.py'); turned = importlib.util.module_from_spec(spec); spec.loader.exec_module(turned); box, lathe = turned.box, turned.lathe   # the rooms' kit: the throne has one of its own, by the same name
SAMP = int(argv[0]) if argv else 96; DIR = os.environ['PALAIS_WORK'] + '/letter/'; os.makedirs(DIR, exist_ok=True)
rnd = np.random.default_rng(8)
sc = bpy.context.scene

def shoot(name, w, h, cam, place, aim):
    sc.render.resolution_x, sc.render.resolution_y = w, h; sc.render.film_transparent = True; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; o = bpy.data.objects.new('c', cam); sc.collection.objects.link(o); o.location = UP @ Vector(place); o.rotation_euler = (UP @ (Vector(aim) - Vector(place))).to_track_quat('-Z', 'Y').to_euler(); sc.camera = o; sc.render.filepath = DIR + name + '.png'; bpy.ops.render.render(write_still=True); print(name, round(time.time() - t0), 's')
def clear():
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
def mesh(name, m, mat): return obj(name, m.p, m.f, mat, False)

# ── The seal, seen from above: its square block, a string of pearls around the top, the dragon asleep on it ──
clear(); stage((0, 0, 0), 1.7, (900, 900), SAMP); g = gold(); W = 1.24
def plinth(half, z0, z1, b): m = box(half * 2, half * 2, z1 - z0, b); o = mesh('block', m.at(0, 0, (z0 + z1) / 2), g); s = o.modifiers.new('b', 'BEVEL'); s.width = b * .5; s.segments = 3; return o
plinth(W, -.95, -.16, .05); plinth(W - .07, -.20, -.06, .03)
for a in range(4):   # a raised lip, so that the dragon lies in a tray
    c, s = math.cos(a * math.pi / 2), math.sin(a * math.pi / 2); L = W - .12; m = box(2 * L + .1, .10, .14, .03).at(0, L, 0); m.p = np.stack([m.p[:, 0] * c - m.p[:, 1] * s, m.p[:, 0] * s + m.p[:, 1] * c, m.p[:, 2]], 1); mesh('lip', m, g)
k = np.linspace(-1, 1, 24)[:-1] * (W - .04); ring = np.concatenate([np.stack([k, np.full_like(k, W - .04)], 1), np.stack([np.full_like(k, W - .04), -k], 1), np.stack([-k, np.full_like(k, -W + .04)], 1), np.stack([np.full_like(k, -W + .04), k], 1)])
for x, y in ring: v, f = ball(np.array([x, y, -.10]), .042, 12, 16); obj('pearl', v, tri(f) if f.shape[1] == 4 else f, g)
for what, _, v, f in items: v = v * [.93, 1.06, 1.] + [0, -.06, .02]; obj(what, v, tri(f) if f.shape[1] == 4 else f, g)
cam = bpy.data.cameras.new('c'); cam.lens = 85; shoot('seal', 840, 840, cam, (.9, 1.5, 8.3), (.03, -.06, -.3))

# ── A roller: black lacquer that the night runs along, two turned ends of gold ──
clear(); stage((0, 0, 0), 2.2, (640, 170), SAMP); g = gold(); lac = flat_mat('lacquer', (.020, .016, .030), .16); lac.node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value = 1
rod = lathe([(0, -1.9), (.50, -1.9), (.50, 1.9), (0, 1.9)], 96); END = [(0, 1.62), (.60, 1.62), (.64, 1.66), (.64, 1.74), (.58, 1.79), (.54, 1.82), (.60, 1.88), (.74, 2.02), (.78, 2.18), (.76, 2.34), (.66, 2.48), (.56, 2.54), (.60, 2.58), (.60, 2.64), (.52, 2.68), (.40, 2.72), (.30, 2.82), (.16, 2.88), (0, 2.90)]
side = lambda m, d: type(m)(np.stack([m.p[:, 1] * d, m.p[:, 0], m.p[:, 2]], 1), m.n, m.t, m.f if d < 0 else m.f[:, ::-1])
o = mesh('rod', side(rod, 1), lac); o.data.shade_smooth()
for d in (-1, 1): o = mesh('end', side(lathe(END, 96), d), g); o.data.shade_smooth()
cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = 6.0; shoot('roller', 600, 170, cam, (0, 0, 9), (0, 0, 0))

# ── The paper: dyed with indigo, long fibres in it, gold leaf blown over it. It repeats without a seam ──
n = 640; fx_ = np.fft.fftfreq(n)[:, None] * n; fy_ = np.fft.fftfreq(n)[None] * n; fr = np.hypot(fx_, fy_)
def grain(lo, hi): z = np.fft.fft2(rnd.standard_normal((n, n))) * np.exp(-(fr / hi) ** 2) * (1 - np.exp(-(fr / lo) ** 2)); z = np.fft.ifft2(z).real; return z / z.std()
tone = .050 * grain(1, 5) + .035 * grain(8, 40) + .030 * grain(60, 300)
fibre = np.zeros((n, n))
for _ in range(420):
    x, y, a = *rnd.uniform(0, n, 2), rnd.uniform(0, 6.28); bend = rnd.normal(0, .02); w = rnd.uniform(.25, 1)
    for _ in range(int(rnd.uniform(25, 110))): x += math.cos(a); y += math.sin(a); a += bend + rnd.normal(0, .03); fibre[int(y) % n, int(x) % n] = max(fibre[int(y) % n, int(x) % n], w)
paper = np.array([.066, .118, .285])[None, None] * (1 + tone + .16 * fibre)[..., None]
Y, X = np.mgrid[0:n, 0:n]
for _ in range(15):
    x, y, r, a = *rnd.uniform(0, n, 2), rnd.uniform(.8, 3.2) ** 1.25, rnd.uniform(0, 6.28); dx, dy = (X - x + n / 2) % n - n / 2, (Y - y + n / 2) % n - n / 2; ok = np.ones((n, n), bool)
    for t in np.sort(rnd.uniform(0, 6.28, 5)): ok &= dx * math.cos(t) + dy * math.sin(t) < r * rnd.uniform(.5, 1.)
    paper[ok & (np.hypot(dx, dy) < r * 2)] = np.array([.72, .54, .24]) * rnd.uniform(.35, .7)
im = bpy.data.images.new('paper', n, n); im.pixels.foreach_set(np.concatenate([paper.clip(0, 1), np.ones((n, n, 1))], -1).astype(np.float32).ravel()); im.filepath_raw = DIR + 'paper.png'; im.file_format = 'PNG'; im.save(); print('paper', round(time.time() - t0), 's')

# ── The print it leaves: where the red paste has not taken, along the edges and in the middle of the strokes ──
n = 320; fr = np.hypot(np.fft.fftfreq(n)[:, None] * n, np.fft.fftfreq(n)[None] * n); fine, wide = grain(20, 90), grain(3, 14)
Y, X = np.mgrid[0:n, 0:n] / (n - 1) * 2 - 1; edge = 1 - np.maximum(np.abs(X), np.abs(Y)); ink = .94 - .10 * np.clip(wide, 0, 2) - .9 * (fine > 2.25 - .35 * wide) - 1.2 * (edge < .035 + .022 * wide + .014 * fine) - .35 * np.clip(fine - 1.2, 0, 1)
im = bpy.data.images.new('worn', n, n, alpha=True); im.pixels.foreach_set(np.stack([np.ones((n, n))] * 3 + [ink.clip(0, 1)], -1).astype(np.float32).ravel()); im.filepath_raw = DIR + 'worn.png'; im.file_format = 'PNG'; im.save(); print('worn', round(time.time() - t0), 's')
