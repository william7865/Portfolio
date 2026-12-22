"""What the windows open on: the roofs of the palace asleep, peaks rising from the mist, the moon. Writes night.png"""
import sys, os, math; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np
W, H = 3072, 704; OUT = os.environ['PALAIS_WORK'] + '/rooms/out/'; r = np.random.default_rng(12); X = np.arange(W) / W * 48.; Y = 9.5 - (np.arange(H) + .5) / H * 11.   # metres along the backdrop, metres up
lin = lambda *c: np.array([((x / 255 + .055) / 1.055) ** 2.4 for x in c]); smooth = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def noise(x, seed, octaves=5, fall=.5):
    g = np.random.default_rng(seed); out = 0
    for o in range(octaves): n = g.random(4096); q = x * 2 ** o + 100 * o; i = np.floor(q).astype(int); f = q - i; f = f * f * (3 - 2 * f); out = out + (n[i % 4096] * (1 - f) + n[(i + 1) % 4096] * f - .5) * fall ** o
    return out
y = Y[:, None]; sky = lin(9, 16, 40) + (lin(64, 98, 150) - lin(9, 16, 40)) * (smooth(-y, -9, -1.2) ** 1.5)[..., None]; im = np.broadcast_to(sky, (H, W, 3)).copy()
x2, y2 = np.meshgrid(X, Y); cl = noise(x2 * .22 + 3, 5, 4) + noise(y2 * .9 + x2 * .06, 9, 4); im += (np.clip(cl, 0, 1) ** 1.4 * .035 * smooth(y2, 1, 6))[..., None] * lin(150, 178, 225) * 2.4
for _ in range(420): i, j = int(r.integers(0, H * .55)), int(r.integers(0, W)); im[i, j] += r.random() ** 3 * .8
MX, MY, MR = 17.4, 5.3, .62; d = np.hypot(x2 - MX, y2 - MY); im += (np.exp(-d / 1.1) * .30 + np.exp(-d / 4.) * .10)[..., None] * lin(170, 200, 255); disc = smooth(-d, -MR - .016, -MR + .016); spots = 1 - .16 * np.clip(noise(x2 * 2.3, 21, 4) + noise(y2 * 2.3 + x2, 22, 4) + .1, 0, 1); im = im * (1 - disc[..., None]) + disc[..., None] * (np.array([1., .97, .88]) * 1.35 * spots[..., None])
def layer(top, near, mist, thick, ripple=.02, mask=None):
    """Fills under a ridge; the mist rises from its foot"""
    global im
    k = np.exp(-np.linspace(-3, 3, 161) ** 2); calm = np.convolve(np.pad(np.maximum(top, -2), 80, 'edge'), k / k.sum(), 'valid'); a = smooth(top[None] - y2, -ripple, ripple) if mask is None else mask; h = np.clip((calm[None] - y2) / thick, 0, 1) ** .8; im = im * (1 - a[..., None]) + a[..., None] * (near * (1 - h[..., None]) + mist * h[..., None])
def peaks(seed, n, hi, w, base):
    g = np.random.default_rng(seed); t = np.full(W, base, float)
    for _ in range(n): c, h, s = g.random() * 48, hi * g.uniform(.45, 1), w * g.uniform(.5, 1.3); q = np.abs(X - c) / s; t = np.maximum(t, base + h * np.exp(-q ** 2.6) * (1 - .25 * q.clip(0, 1)))
    return t + noise(X * 1.7, seed + 50, 6, .55) * hi * .16
for i, (seed, n, hi, w, base) in enumerate(((1, 16, 4.6, 1.5, .6), (2, 15, 3.6, 1.7, .2), (3, 13, 2.7, 2.1, -.1))): k = i / 2; layer(peaks(seed, n, hi, w, base), lin(52, 82, 128) * (1 - k) + lin(22, 40, 74) * k, lin(96, 130, 180) * (1 - k * .35), 2.6)
t = .55 + noise(X * .8, 71, 5) * .5; pine = np.zeros(W); g = np.random.default_rng(4)
for _ in range(90): c, h, w = g.random() * 48, g.uniform(.5, 1.25), g.uniform(.14, .26); q = np.abs(X - c) / w; pine = np.maximum(pine, h * np.clip(1 - q, 0, 1) ** 1.3 * (1 + .25 * np.sin(q * 26)))
layer(t + pine * .9, lin(15, 28, 54), lin(70, 100, 150), 1.6, .01)
def roof(c, w, e, h):
    """Concave slopes, eaves curling up at their tips, walls standing back underneath"""
    q = np.abs(x2 - c) / w; edge = lambda v: smooth(v, -.012, .012); f = np.where(q < .5, 1 + .07 * smooth(q, .43, .5), (1 - np.clip((q - .5) / .54, 0, 1)) ** 1.9); curl = .20 * h * smooth(q, .70, 1.06) ** 1.6
    return np.maximum(edge(e + h * f * .96 + curl + .03 - y2) * edge(y2 - e - curl) * (q < 1.06), edge(e + .05 - y2) * smooth(-q, -.78, -.76))
lights = []; halls = np.zeros((H, W))
for c, w, e, h in ((3, 2.6, .15, .85), (8.4, 1.9, -.2, .7), (12.9, 3.1, .3, 1.), (21.5, 2.3, .0, .8), (26.1, 1.7, -.3, .65), (30.9, 3.3, .35, 1.05), (36.8, 2.1, -.1, .75), (41.5, 2.8, .2, .9), (46.3, 1.6, -.2, .7)):
    halls = np.maximum(halls, roof(c, w, e, h))
    if w > 2.4: halls = np.maximum(halls, roof(c, w * .66, e + h * 1.12, h * .8)); lights += [(c + k * w * .16, e + h * 1.02) for k in (-1, 0, 1)]
    lights += [(c + k * w * .24, e - .26) for k in range(-2, 3) if g.random() < .8]
wall = -.80 + .05 * smooth(np.abs((X % 1.1) - .55), .2, .25); halls = np.maximum(halls, smooth(wall[None] - y2, -.01, .01)); layer(np.full(W, .6), lin(7, 12, 27), lin(18, 30, 56), 2.2, .008, halls)
for c, h in lights: a = smooth(.13 - np.abs(x2 - c), 0, .02) * smooth(.10 - np.abs(y2 - h), 0, .02); im += a[..., None] * np.array([1., .42, .10]) * .75; im += (np.exp(-np.hypot(x2 - c, y2 - h) / .22) * .10)[..., None] * np.array([1., .42, .12])
for c, h in ((15.2, 6.7), (19.6, 7.6), (28.4, 6.2), (33, 7.4), (24, 5.4), (38.7, 6.6)): d = np.hypot((x2 - c) / .085, (y2 - h) / .12); im += np.exp(-d ** 4)[..., None] * np.array([1., .48, .12]) * .9 + (np.exp(-d / 3) * .10)[..., None] * np.array([1., .5, .2])
im = np.clip(im, 0, 1); im = np.where(im > .0031308, 1.055 * im ** (1 / 2.4) - .055, im * 12.92) + (r.random((H, W, 1)) - .5) / 255; a = np.ones((H, W, 4), np.float32); a[..., :3] = im[::-1]; b = bpy.data.images.new('night', W, H); b.pixels.foreach_set(a.ravel()); b.filepath_raw = OUT + 'night.png'; b.file_format = 'PNG'; b.save(); print('night ok')
