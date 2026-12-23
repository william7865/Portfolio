"""The three paintings, in the manner of the court's gilded screens: peaks of azurite and night on squares of gold leaf, traced in ink and pale gold.
Args: names (map, vigour, feast). Writes painting-<name>.png"""
import sys, os, math; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np
W, H = 2048, 1280; OUT = os.environ['PALAIS_WORK'] + '/rooms/out/'
SILK, INK, AZURE, GREEN, OCHRE, GOLD, RED, WHITE, SKIN = (np.array(c) / 255 for c in ((214, 157, 70), (11, 13, 24), (20, 50, 108), (22, 74, 98), (112, 74, 36), (255, 216, 132), (166, 40, 20), (246, 226, 176), (216, 160, 98)))
# Vermilion is kept for what guides the eye: a sun, pennants, a sash
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); smooth = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def noise(x, y, seed, octaves=4, fall=.5):
    g = np.random.default_rng(seed).random((256, 256)).astype(np.float32); out = 0; amp = 1
    for o in range(octaves):
        u, v = x * 2 ** o + 17 * o, y * 2 ** o + 31 * o; i, j = np.floor(u).astype(int), np.floor(v).astype(int); f, h = u - i, v - j; f, h = f * f * (3 - 2 * f), h * h * (3 - 2 * h); q = lambda a, b: g[(i + a) % 256, (j + b) % 256]; out = out + amp * ((q(0, 0) * (1 - f) + q(1, 0) * f) * (1 - h) + (q(0, 1) * (1 - f) + q(1, 1) * f) * h - .5); amp *= fall
    return out

class Painting:
    def __init__(s, seed): s.r = np.random.default_rng(seed); s.im = np.broadcast_to(SILK, (H, W, 3)).astype(np.float32).copy(); s.im *= (1 + .10 * noise(xx / 300, yy / 300, seed))[..., None]; s.leaf(1.)
    def lay(s, box, a, c): y0, y1, x0, x1 = box; v = s.im[y0:y1, x0:x1]; v += (c - v) * a[..., None]
    def box(s, x0, x1, y0, y1): return max(0, int(y0)), min(H, int(y1) + 1), max(0, int(x0)), min(W, int(x1) + 1)
    def lobe(s, c, top, w, h, k, far=0., lean=0.):
        """One swell of rock: blue or green above, earth below, lost in the mist at its foot"""
        b = s.box(c - w, c + w, top - h * .1, top + h * 1.7)
        if b[0] >= b[1] or b[2] >= b[3]: return
        x, y = xx[b[0]:b[1], b[2]:b[3]], yy[b[0]:b[1], b[2]:b[3]]; sd = int(s.r.integers(1e6)); line = noise(x[0] / 46, x[0] * 0, sd, 5, .6); t = np.clip(np.abs((x[0] - c) / w + lean * .2), 0, 1); up = top + h * t ** 1.9 * 1.15 - line * h * .17; d = y - up[None]
        side = (x - c) / w; vein = noise(x / 13 + side * d / 16, d / 60 + side * 2, sd + 1, 3); q = np.clip(d / h, 0, 1.6); hue = AZURE * k + GREEN * (1 - k); tone = q[..., None] * 1.15 + vein[..., None] * .35; col = np.where(tone < .55, hue * (1 - .0) + (hue * .55 + OCHRE * .45 - hue) * np.clip(tone / .55, 0, 1) ** 1.5, 0) + np.where(tone >= .55, (hue * .55 + OCHRE * .45) + (SILK * .97 - (hue * .55 + OCHRE * .45)) * np.clip((tone - .55) / .6, 0, 1), 0)
        col = col * (1 - .20 * smooth(side, -.1, .9) * (1 - q.clip(0, 1)))[..., None] * (1 - .26 * smooth(vein, .10, .34) * (1 - q * .7).clip(0, 1))[..., None]; col = col + (SILK - col) * far; foot = (1 - smooth(np.maximum(q, (y - top) / h * .86) + vein * .35, .62, 1.30)) * (1 - smooth(np.abs(side) + vein * .10, .80, .97))
        s.lay(b, smooth(d, -.7, .9) * foot, col); s.lay(b, np.exp(-((d - 1.2) / (1.5 + 1.1 * line[None].clip(0, 1))) ** 2) * (.85 - far * .7) * foot, INK); s.lay(b, np.exp(-((d - 5.2) / 1.2) ** 2) * (.62 - far * .5) * (1 - smooth(np.abs(side), .5, .95)), GOLD)
    def mountain(s, c, top, w, h, far=0., blue=.7, lobes=26, tall=1.):
        """Peak first, then swells coming down toward us"""
        r = s.r; s.lobe(c, top, w * .30, h * .62 * tall, blue, far)
        for i in range(lobes): t = (i + 1) / lobes; sp = w * (.16 + .62 * t); x = c + r.uniform(-1, 1) * sp; y = top + h * (t * .80 + abs(x - c) / w * .34) + r.uniform(-.03, .03) * h; s.lobe(x, y, w * r.uniform(.13, .27) * (1.15 - .2 * t), h * r.uniform(.20, .36), np.clip(blue + r.uniform(-.55, .3), 0, 1), far, r.uniform(-1, 1))
    def mist(s, y, h, a=.9, seed=1): v = np.exp(-(((yy - y) / h + noise(xx / 260, yy / 90, seed, 3) * .9) ** 2) * 1.6) * a; s.lay((0, H, 0, W), np.clip(v, 0, 1), SILK * 1.04)
    def stroke(s, pts, w, c=INK, a=.9, dry=0.):
        p = np.asarray(pts, np.float32); w = np.ones(len(p)) * w; m = w.max() + 3; b = s.box(p[:, 0].min() - m, p[:, 0].max() + m, p[:, 1].min() - m, p[:, 1].max() + m)
        if b[0] >= b[1] or b[2] >= b[3]: return
        x, y = xx[b[0]:b[1], b[2]:b[3]], yy[b[0]:b[1], b[2]:b[3]]; best = np.full(x.shape, 1e9, np.float32)
        for i in range(len(p) - 1): d = p[i + 1] - p[i]; L = d @ d + 1e-9; t = np.clip(((x - p[i, 0]) * d[0] + (y - p[i, 1]) * d[1]) / L, 0, 1); best = np.minimum(best, np.hypot(x - p[i, 0] - t * d[0], y - p[i, 1] - t * d[1]) - (w[i] + (w[i + 1] - w[i]) * t) / 2)
        v = 1 - smooth(best, -.8, .8)
        if dry: v = v * (1 - dry * smooth(noise(x / 5, y / 5, 5, 2), -.1, .25))
        s.lay(b, v * a, c)
    def poly(s, pts, c, a=1.):
        p = np.asarray(pts, np.float32); b = s.box(p[:, 0].min() - 2, p[:, 0].max() + 2, p[:, 1].min() - 2, p[:, 1].max() + 2)
        if b[0] >= b[1] or b[2] >= b[3]: return
        x, y = xx[b[0]:b[1], b[2]:b[3]], yy[b[0]:b[1], b[2]:b[3]]; ins = np.zeros(x.shape, bool); best = np.full(x.shape, 1e9, np.float32)
        for q, e in zip(p, np.roll(p, -1, 0)): d = e - q; t = np.clip(((x - q[0]) * d[0] + (y - q[1]) * d[1]) / (d @ d + 1e-9), 0, 1); best = np.minimum(best, np.hypot(x - q[0] - t * d[0], y - q[1] - t * d[1])); ins ^= ((q[1] > y) != (e[1] > y)) & (x < (e[0] - q[0]) * (y - q[1]) / (e[1] - q[1] + 1e-9) + q[0])
        s.lay(b, smooth(np.where(ins, best, -best), -.7, .7) * a, c)
    def curve(s, *c, n=24):
        c = [np.array(x, float) for x in c]; t = np.linspace(0, 1, n)[:, None]
        while len(c) > 1: c = [a * (1 - t) + b * t for a, b in zip(c, c[1:])]
        return c[0]

    # ── What lives in the landscape ──
    def pine(s, x, y, h, lean=0.):
        r = s.r; top = np.array([x + lean * h, y - h]); trunk = s.curve((x, y), (x + r.uniform(-.1, .1) * h, y - h * .35), (x + lean * h * 1.2, y - h * .6), top, n=12); s.stroke(trunk, np.linspace(h * .06, h * .018, 12), INK * 1.5, .95)
        for i in range(7):
            t = .38 + .62 * i / 6; q = trunk[int(t * 11)]; L = h * (.36 - .24 * t) * r.uniform(.8, 1.25)
            for d in (-1, 1): e = q + [d * L, r.uniform(-.02, .07) * h]; s.stroke([q, (q + e) / 2 + [0, h * .015], e], [h * .016, h * .012, h * .006]); [s.puff(q + (e - q) * k + [0, -h * .012], L * .34 * (1.15 - .4 * k), h * .052) for k in (.35, .68, 1.)]
        s.puff(top, h * .07, h * .045)
    def puff(s, p, w, h):
        """A pad of needles: dark below, malachite above"""
        b = s.box(p[0] - w - 2, p[0] + w + 2, p[1] - h - 2, p[1] + h + 2)
        if b[0] >= b[1] or b[2] >= b[3]: return
        x, y = (xx[b[0]:b[1], b[2]:b[3]] - p[0]) / w, (yy[b[0]:b[1], b[2]:b[3]] - p[1]) / h; d = np.hypot(x, y) + noise(x * 5, y * 2, int(p[0]), 3) * .5; c = GREEN * .55 + (INK * 1.1 - GREEN * .55) * smooth(y, -.6, .7)[..., None]; s.lay(b, (1 - smooth(d, .7, .95)) * .95, c)
    def wood(s, x, y, w, n, h): [s.pine(x + s.r.uniform(-1, 1) * w, y + s.r.uniform(-.2, .2) * h, h * s.r.uniform(.7, 1.2), s.r.uniform(-.12, .12)) for _ in range(n)]
    def ripples(s, x, y, w, h, n=16, a=.28):
        for i in range(n): c = x + s.r.uniform(-.6, .6) * w; L = w * s.r.uniform(.12, .42); t = np.linspace(-1, 1, 40); q = y + (i / n - .5) * h; s.stroke(np.column_stack([c + t * L, q + np.sin(t * 17 + i) * 2.1 * (1 - t ** 2)]), 1.8 * (1 - t ** 2) + .4, INK, a)
    def house(s, x, y, k=1., floors=1, lit=False):
        """An inn with a sweeping tiled roof: x, y at the middle of its foot"""
        w, h = 92 * k, 46 * k
        for f in range(floors):
            q = w * (1 - .22 * f); by = y - f * h * 1.42; s.poly([(x - q / 2, by), (x + q / 2, by), (x + q / 2, by - h * .8), (x - q / 2, by - h * .8)], WHITE if not lit else WHITE * .5 + GOLD * .5)
            for i in range(5): v = x - q / 2 + q * i / 4; s.stroke([(v, by), (v, by - h * .8)], 2.6 * k, RED * .8)
            s.stroke([(x - q / 2, by - h * .28), (x + q / 2, by - h * .28)], 1.6 * k, INK, .8); s.stroke([(x - q / 2, by), (x + q / 2, by)], 3 * k, INK, .8); e, t = by - h * .74, by - h * 1.5; o, i_ = q * .78, q * .40; L = s.curve((x - o, e - h * .10), (x - o * .72, e - h * .04), (x - i_, t), n=10); R = L[::-1] * [-1, 1] + [2 * x, 0]; s.poly(np.vstack([L, R]), np.array([17, 24, 46]) / 255 * (1.15 if not f % 2 else 1))
            for v in np.linspace(-.92, .92, 13): s.stroke([(x + v * i_, t + 2), (x + v * (i_ + o) / 2, (t + e) / 2 + h * .10), (x + v * o * .97, e - h * .05)], 1.1 * k, INK, .55)
            s.stroke(L, 3 * k, INK); s.stroke(R, 3 * k, INK); s.stroke([(x - i_ - 3 * k, t - 2 * k), (x + i_ + 3 * k, t - 2 * k)], 5 * k, INK); s.stroke([(x - i_, t - 5 * k), (x + i_, t - 5 * k)], 1.4 * k, GOLD, .9)
    def flag(s, x, y, k=1.):
        """The pennant of an inn"""
        s.stroke([(x, y), (x + 1, y - 92 * k)], 2.8 * k); q = lambda u, v: (x + 2 + u * 46 * k, y - 90 * k + v * 26 * k + math.sin(u * 4) * 4 * k); s.poly([q(u, 0) for u in np.linspace(0, 1, 9)] + [q(.78, .5)] + [q(u, 1) for u in np.linspace(1, 0, 9)], RED); s.stroke([q(u, 0) for u in np.linspace(0, 1, 9)], 1.6 * k, INK, .7)
    def boat(s, x, y, k=1., flip=1):
        q = lambda *p: [(x + flip * a * k, y + b * k) for a, b in p]; s.poly(q((-86, -14), (-60, 4), (52, 6), (92, -20), (54, -5), (-58, -5)), INK * 1.6); s.poly(q(*[(-34 + 58 * u, -6 - 30 * math.sin(u * math.pi) ** .6) for u in np.linspace(0, 1, 14)]), OCHRE * .8); [s.stroke(q((-30 + i * 10, -8), (-26 + i * 9, -34)), 1.2 * k, INK, .5) for i in range(1, 5)]
        s.stroke(q((52, -8), (55, -34)), [13 * k, 9 * k], INK * 2.2); s.stroke(q((55, -40), (55, -42)), 9 * k, WHITE * .85); s.poly(q((41, -43), (69, -43), (55, -56)), OCHRE * .7); s.stroke(q((62, -30), (100, 10)), 2 * k); s.ripples(x, y + 12 * k, 150 * k, 16 * k, 6, .4)
    def lantern(s, x, y, k=1.):
        b = s.box(x - 50 * k, x + 50 * k, y - 50 * k, y + 50 * k); d = np.hypot(xx[b[0]:b[1], b[2]:b[3]] - x, yy[b[0]:b[1], b[2]:b[3]] - y); s.lay(b, np.exp(-(d / (24 * k)) ** 2) * .45, np.array([.95, .55, .2])); t = np.linspace(0, 2 * math.pi, 22); s.stroke([(x, y - 22 * k), (x, y + 24 * k)], 1.6 * k, RED * .6); s.poly(np.column_stack([x + 10 * k * np.cos(t), y + 13 * k * np.sin(t)]), RED * 1.08); [s.stroke([(x - 8 * k, y + v * 11 * k), (x + 8 * k, y + v * 11 * k)], 2.4 * k, GOLD) for v in (-1, 1)]
    def fighter(s, x, y, k, pose, sash=RED):
        """A student of the staff, in a few brushstrokes. Joints as seen from the feet's middle, y up, a head being about 13"""
        J = {n: np.array([x + a * k, y - b * k]) for n, (a, b) in pose.items()}; ro = INK * 1.9; leg = lambda a, b, c: s.stroke([J[a], J[b], J[c]], [17 * k, 15 * k, 8 * k], ro, .96); arm = lambda a, b, c: (s.stroke([J[a], J[b], J[c]], [12 * k, 12 * k, 9 * k], ro, .96), s.stroke([J[c], J[c] + (J[c] - J[b]) * .12], 6 * k, SKIN * .95))
        if 'st0' in J: s.stroke([J['st0'], J['st1']], 3.4 * k, OCHRE * .55)
        leg('hip', 'kn0', 'ft0'); leg('hip', 'kn1', 'ft1')
        for f in ('ft0', 'ft1'): s.stroke([J[f], J[f] + [9 * k * np.sign(J[f][0] - J['hip'][0] + .01), 1 * k]], 7 * k, INK)
        s.stroke([J['neck'], (J['neck'] + J['hip']) / 2, J['hip']], [22 * k, 21 * k, 19 * k], ro, .97); arm('neck', 'el0', 'ha0'); arm('neck', 'el1', 'ha1'); d = J['hip'] - J['neck']; w = J['hip'] - d * .16; s.stroke([w - [11 * k, 0], w + [11 * k, 0]], 6 * k, sash); s.stroke(s.curve(w, w + [-14 * k, 6 * k], w + [-20 * k, 26 * k], w + [-34 * k, 30 * k], n=10), np.linspace(5 * k, 2 * k, 10), sash)
        s.stroke([J['neck'], J['head']], 7 * k, SKIN * .95); s.stroke([J['head'] - [0, 2.5 * k], J['head'] + [0, 2.5 * k]], 12.5 * k, SKIN); q = J['head'] - [0, 5 * k]; s.stroke([q - [4 * k, 0], q + [4 * k, -.5 * k]], 7.5 * k, INK); s.stroke([q - [0, 5 * k], q - [0, 7 * k]], 5.5 * k, INK)
    def crane(s, x, y, k, flip=1):
        q = lambda *p: np.array([(x + flip * a * k, y + b * k) for a, b in p]); s.poly(np.vstack([s.curve(*q((-4, 0), (-30, -34), (-74, -30)), n=12), s.curve(*q((-74, -30), (-34, -10), (6, 6)), n=12)]), WHITE); s.poly(np.vstack([s.curve(*q((4, 0), (10, -40), (44, -62)), n=12), s.curve(*q((44, -62), (30, -22), (16, 6)), n=12)]), WHITE); s.stroke(s.curve(*q((-74, -30), (-46, -18), (-24, -10)), n=8), 4 * k); s.stroke(s.curve(*q((44, -62), (36, -36), (26, -20)), n=8), 4 * k); s.stroke(s.curve(*q((-16, 4), (4, 6), (22, 2), (48, -8)), n=12), np.linspace(11 * k, 2.6 * k, 12), WHITE); s.stroke(q((48, -8), (62, -9)), [2.6 * k, 1.2 * k]); s.stroke(q((-18, 5), (-44, 12)), 1.8 * k); s.stroke(q((47, -10), (50, -10)), 3 * k, RED)
    def disc(s, x, y, r, c, a): d = np.hypot(xx - x, yy - y); s.lay((0, H, 0, W), (1 - smooth(d, r - 1.2, r + 1.2)) * a * (1 + .25 * noise(xx / 40, yy / 40, 8)).clip(0, 1), c); s.lay((0, H, 0, W), np.exp(-(d / (r * 1.9)) ** 2) * .22 * a, c)
    def leaf(s, k):
        """The squares of gold leaf: each took the light its own way, and shows where it laps over the next"""
        side = 148; r = np.random.default_rng(77); row = np.floor(yy / side).astype(int); x = xx + (r.random(16) * 26)[row] + noise(yy / 90, yy * 0, 12, 2) * 3; col = np.floor(x / side).astype(int); y = yy + noise(xx / 90, xx * 0, 13, 2) * 3; tone = r.random((16, 24))[row % 16, col % 24] - .5; lap = np.maximum(1 - np.abs(x % side - 3) / 3, 0) + np.maximum(1 - np.abs(y % side - 3) / 3, 0)
        s.im *= (1 + k * (.15 * tone + .085 * np.clip(lap, 0, 1) * (1 + 1.4 * noise(xx / 60, yy / 60, 15, 2)) + .12 * noise(xx / 46, yy / 46, 14, 4)))[..., None]
    def save(s, name):
        s.leaf(.45)
        weave = 1 + .03 * noise(xx / 3, yy / 160, 3, 2) + .03 * noise(xx / 160, yy / 3, 4, 2); im = s.im * weave[..., None]; edge = np.minimum(np.minimum(xx, W - xx) / W, np.minimum(yy, H - yy) / H); im *= (1 - .22 * (1 - smooth(edge, 0, .11)))[..., None] * np.array([1, .985, .95]); a = np.ones((H, W, 4), np.float32); a[..., :3] = np.clip(im, 0, 1)[::-1]
        b = bpy.data.images.new(name, W, H); b.pixels.foreach_set(a.ravel()); b.filepath_raw = OUT + f'painting-{name}.png'; b.file_format = 'PNG'; b.save(); print(name, 'ok', flush=True)

def map_():
    """圖, the map: a river, its inns, and the way from one to the next"""
    p = Painting(21); [p.mountain(c, t, w, h, .62, .9, 9) for c, t, w, h in ((260, 210, 260, 260), (700, 250, 220, 220), (1240, 190, 300, 280), (1800, 230, 280, 260))]; p.mist(480, 90, .95, 2)
    p.mountain(1500, 190, 430, 470, .10, .85, 34, 1.1); p.mountain(330, 330, 380, 380, .14, .7, 28); p.mist(730, 70, .9, 3); p.ripples(1000, 640, 900, 120, 18); p.mountain(980, 520, 230, 200, .06, .4, 14); p.mountain(1890, 600, 300, 290, .0, .45, 18); p.ripples(900, 860, 1500, 240, 30)
    p.mountain(120, 800, 380, 280, 0, .25, 20); p.mountain(690, 960, 460, 230, 0, .3, 20); p.mountain(1520, 930, 470, 260, 0, .2, 22); p.wood(80, 850, 70, 4, 120); p.wood(1130, 600, 50, 3, 62); p.wood(1900, 760, 60, 4, 100); p.wood(520, 1090, 40, 3, 120)
    inns = [(250, 930, .95, 1), (560, 700, .62, 1), (985, 640, .58, 2), (1330, 745, .66, 1), (1700, 830, .82, 2), (1360, 1080, 1.1, 1), (800, 1100, 1.05, 2)]; q = np.array([(x + 60 * k, y + 12 * k) for x, y, k, _ in inns]); way = np.vstack([p.curve(a, a + [(b - a)[0] * .3, 60], b - [(b - a)[0] * .3, -50], b, n=40)[:-1] for a, b in zip(q, q[1:])]); L = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(way, axis=0).T))])
    for d in np.arange(0, L[-1], 21): e = np.array([np.interp(v, L, way[:, i]) for v in (d, d + 9) for i in (0, 1)]).reshape(2, 2); p.stroke(e, 4.6, RED, .9)
    for x, y, k, f in inns: p.house(x, y, k, f); p.flag(x + 66 * k, y + 6, k * 1.05)
    p.boat(1010, 830, .95); p.boat(1130, 930, 1.25, -1); p.boat(690, 800, .7, -1); p.save('map')

STAFF = [dict(ft0=(-34, 0), kn0=(-26, 30), hip=(-2, 46), kn1=(24, 34), ft1=(38, 0), neck=(4, 84), head=(8, 99), el0=(-16, 74), ha0=(-30, 88), el1=(26, 78), ha1=(42, 66), st0=(-84, 122), st1=(96, 28)),
         dict(ft0=(-30, 0), kn0=(-20, 28), hip=(-4, 50), kn1=(26, 58), ft1=(58, 66), neck=(-14, 88), head=(-14, 103), el0=(-36, 80), ha0=(-50, 96), el1=(8, 92), ha1=(26, 104)),
         dict(ft0=(-40, 0), kn0=(-34, 26), hip=(-6, 34), kn1=(22, 34), ft1=(30, 0), neck=(-2, 74), head=(2, 89), el0=(-24, 72), ha0=(-44, 60), el1=(24, 80), ha1=(48, 82)),
         dict(ft0=(-6, 0), kn0=(-6, 28), hip=(-2, 56), kn1=(22, 66), ft1=(10, 44), neck=(0, 96), head=(0, 111), el0=(-22, 108), ha0=(-30, 130), el1=(22, 108), ha1=(32, 128), st0=(-70, 132), st1=(76, 127))]
def vigour():
    """健, vigour: at sunrise, on a terrace above the clouds, students at their exercise"""
    p = Painting(34); p.disc(1480, 330, 128, RED * 1.12, .92); [p.mountain(c, t, w, h, .60, .9, 9) for c, t, w, h in ((980, 330, 260, 260), (1340, 420, 260, 220), (1900, 280, 300, 300))]; p.mist(590, 80, .95, 6); p.mountain(420, 110, 430, 640, .06, .85, 40, 1.15); p.mountain(1780, 520, 330, 300, .12, .6, 20); p.mist(800, 95, 1., 7); p.mist(720, 60, .7, 8)
    p.mountain(1120, 900, 1180, 330, 0, .22, 30); p.mountain(60, 860, 330, 330, 0, .35, 16); p.pine(210, 1010, 430, .22); p.pine(110, 1030, 300, -.12); p.wood(1920, 1010, 60, 3, 240)
    a = p.box(330, 1790, 960, 1200); y = yy[a[0]:a[1], a[2]:a[3]]; x = xx[a[0]:a[1], a[2]:a[3]]; t = np.abs((x - 1060) / 720); top = 1010 + 60 * t ** 4 + noise(x / 90, x * 0, 5) * 10; d = y - top; p.lay(a, smooth(d, -1, 1) * (1 - smooth(t, .92, 1.)) * (1 - smooth(d, 90, 170)), SILK * 1.16 + noise(x / 60, y / 9, 9)[..., None] * .08); p.lay(a, np.exp(-((d - 1) / 1.8) ** 2) * (1 - smooth(t, .9, 1.)) * .8, INK)
    for x, y, k, i, c in ((640, 1085, 1.75, 2, AZURE), (905, 1115, 2.0, 0, RED), (1205, 1088, 1.75, 1, GOLD), (1465, 1110, 1.95, 3, RED)): p.stroke([(x - 46 * k, y + 5), (x + 52 * k, y + 5)], 7 * k, INK, .16); p.fighter(x, y, k, STAFF[i], c)
    p.crane(1040, 250, 1.0); p.crane(1200, 190, .72); p.crane(880, 330, .6); p.save('vigour')

def feast():
    """膳, the feast: a pavilion by the lake, lanterns lit, guests on their way"""
    p = Painting(55); p.disc(560, 250, 92, WHITE * 1.08, .97); [p.mountain(c, t, w, h, .62, .9, 9) for c, t, w, h in ((200, 330, 280, 250), (820, 380, 260, 200), (1180, 330, 280, 240))]; p.mist(560, 80, .95, 6); p.mountain(1640, 130, 470, 560, .08, .8, 38, 1.1); p.mountain(90, 480, 330, 320, .10, .6, 20); p.mist(800, 80, .9, 9)
    p.ripples(700, 800, 1300, 260, 34); p.mountain(1480, 830, 640, 330, 0, .25, 30); p.mountain(180, 1080, 420, 220, 0, .3, 16); p.house(1700, 830, .85, 1, True); p.house(1270, 985, 2.15, 3, True); p.house(1620, 1010, 1.35, 2, True); p.wood(1880, 990, 70, 4, 190); p.pine(1010, 1040, 210, -.15); p.wood(150, 1130, 90, 3, 200); s = p
    rope = s.curve((1010, 770), (1100, 850), (1160, 800), n=14); [s.stroke(r_, 1.8, INK, .7) for r_ in (np.vstack([(900, 1010), s.curve((900, 860), (980, 910), (1090, 850), n=14)]), s.curve((1450, 850), (1530, 905), (1600, 880), n=14))]; s.stroke([(900, 1040), (900, 850)], 4)
    for x, y in ((915, 880), (965, 893), (1015, 889), (1062, 872), (1480, 880), (1530, 895), (1578, 892)): s.lantern(x, y, 1.05)
    for x in (1160, 1380): s.lantern(x, 908, 1.25)
    p.boat(560, 900, 1.5); p.boat(330, 790, .95); p.boat(800, 760, .7, -1); p.save('feast')
for n in (sys.argv[sys.argv.index('--') + 1:] or ['map', 'vigour', 'feast']): dict(map=map_, vigour=vigour, feast=feast)[n]()
