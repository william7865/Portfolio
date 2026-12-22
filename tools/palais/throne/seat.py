"""The throne, half of it (x >= 0; three.js axes, metres, origin on the ground under the seat).
Every surface is a sheet: a smooth shape, and heights carved on it. The fine version carries the carving, the light one only the shape."""
import numpy as np, math, os
from clay import catmull
OUT = os.environ['PALAIS_WORK'] + '/dragon/out/'
sm = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
SKY = np.fromfile(OUT + 'clouds.raw', np.uint8).reshape(512, 512) / 255.
def sky(x, y, tile):
    """Heights of the carved clouds (0 on the ground), and how much of it is ground"""
    u, v = np.asarray(x) / tile * 512 % 512, -np.asarray(y) / tile * 512 % 512; i, j = np.floor(u).astype(int), np.floor(v).astype(int); f, g = u - i, v - j; i1, j1 = (i + 1) % 512, (j + 1) % 512; i, j = i % 512, j % 512
    h = (SKY[j, i] * (1 - f) + SKY[j, i1] * f) * (1 - g) + (SKY[j1, i] * (1 - f) + SKY[j1, i1] * f) * g; return np.clip(h - .17, 0, 1) / .63, 1 - sm(h, .20, .30)
def one(name):
    w, h = dict(cloud=(512, 192), curl=(192, 160))[name]; a = np.fromfile(OUT + name + '.raw', np.uint8).reshape(h, w, 2) / 255.
    def f(x, y, size, turn=0.):
        """x, y from the middle of the figure, `size` wide"""
        c, s = math.cos(turn), math.sin(turn); x, y = c * x + s * y, -s * x + c * y; u = np.clip((x / size + .5) * w - .5, 0, w - 1.001); v = np.clip((.5 - y / size * w / h) * h - .5, 0, h - 1.001); i, j = u.astype(int), v.astype(int); p, q = u - i, v - j; q_ = lambda k: (a[j, i, k] * (1 - p) + a[j, i + 1, k] * p) * (1 - q) + (a[j + 1, i, k] * (1 - p) + a[j + 1, i + 1, k] * p) * q
        al = q_(1) * ((np.abs(x) < size / 2) & (np.abs(y) < size * h / w / 2)); return al * np.clip(q_(0) - .2, 0, 1) / .6, al
    return f
cloud, curl = one('cloud'), one('curl')

PIECES = []
def sheet(shape, U, V, lu, lv, carve=None, mat='gold', w=1., fine=.0019, flip=False, close=False):
    """shape(u, v) -> points; U, V: true extents (m); lu, lv: where the light version is cut (0..1); carve(x, y) -> (height, red) in metres"""
    PIECES.append(dict(shape=shape, U=U, V=V, lu=np.asarray(lu, float), lv=np.asarray(lv, float), carve=carve, mat=mat, w=w, fine=fine, flip=flip))
def normals(p, flip):
    a, b = np.gradient(p, axis=0), np.gradient(p, axis=1); n = np.cross(a, b); n /= np.linalg.norm(n, axis=2)[..., None] + 1e-12; return -n if flip else n
def quads(a, b, flip):
    i = np.arange((a - 1) * b).reshape(a - 1, b)[:, :-1].ravel(); f = np.stack([i, i + b, i + b + 1, i + 1], 1); return f[:, ::-1] if flip else f
def build(p, light):
    if light:
        u, v = p['lu'], p['lv']; e = 1e-3; g = lambda x, y: np.asarray(p['shape'](*np.meshgrid(x, y, indexing='ij'))); P = g(u, v)
        du = g(np.clip(u + e, 0, 1), v) - g(np.clip(u - e, 0, 1), v); dv = g(u, np.clip(v + e, 0, 1)) - g(u, np.clip(v - e, 0, 1)); n = np.cross(du, dv); n /= np.linalg.norm(n, axis=2)[..., None] + 1e-15; n = -n if p['flip'] else n
        uv = np.stack(np.meshgrid(u * p['U'] * p['w'], v * p['V'] * p['w'], indexing='ij'), -1); return P.reshape(-1, 3), quads(len(u), len(v), p['flip']), n.reshape(-1, 3), uv.reshape(-1, 2)
    a, b = max(3, int(p['U'] / p['fine'])), max(3, int(p['V'] / p['fine'])); U, V = np.meshgrid(np.linspace(0, 1, a), np.linspace(0, 1, b), indexing='ij'); P = np.asarray(p['shape'](U, V)); red = np.zeros((a, b))
    if p['carve']: h, red = p['carve'](U * p['U'], V * p['V']); P = P + normals(P, p['flip']) * np.asarray(h)[..., None]; red = np.broadcast_to(red, (a, b))
    return P.reshape(-1, 3), quads(a, b, p['flip']), red.reshape(-1).astype(np.float32), None

# ── Curves ──
class Line:
    """A curve through points, measured: at(t) for t in 0..1"""
    def __init__(s, pts, n=200, straight=False):
        s.p = np.asarray(pts, float) if straight else catmull(pts, n); s.l = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(s.p, axis=0), axis=1))]); s.L = s.l[-1]
    def at(s, t): return np.stack([np.interp(np.asarray(t) * s.L, s.l, s.p[:, k]) for k in range(s.p.shape[1])], -1)
    def knots(s, k): return np.linspace(0, 1, k)
class Skirt:
    """Around the front corner of a rectangle: x = 0 on the front, then the side toward the back. From arc length s0 to s1."""
    def __init__(s, A, F, B, r): s.A, s.F, s.B, s.r = A, F, B, r; s.a = A - r; s.c = math.pi / 2 * r; s.L = s.a + s.c + (F - r - B)
    def at(s, l):
        k = np.clip((l - s.a) / s.c, 0, 1); th = k * math.pi / 2; nx, nz = np.sin(th), np.cos(th); x = np.where(l < s.a, l, s.a + s.r * nx); z = np.where(l > s.a + s.c, s.F - s.r - (l - s.a - s.c), s.F - s.r + s.r * nz); return x, z, nx, nz
def skirt(sk, prof, carve=None, lv=5, w=(1., .62), n=80, **k):
    """A moulding run along a skirt; prof: (outward, height) points"""
    q = Line(prof, n)
    for a, b, wt in ((0, sk.a + sk.c, w[0]), (sk.a + sk.c, sk.L, w[1])):
        def shape(u, v, a=a, b=b): x, z, nx, nz = sk.at(a + u * (b - a)); o = q.at(v); return np.stack([x + nx * o[..., 0], o[..., 1], z + nz * o[..., 0]], -1)
        lu = np.concatenate([[0], np.linspace(sk.a, b, 6)]) / b if a == 0 else [0, 1]
        sheet(shape, b - a, q.L, lu, np.linspace(0, 1, lv) if np.isscalar(lv) else lv, (lambda x, y, a=a, end=sk.a: carve(x + a, y)) if carve else None, w=wt, **k)
def tube(pts, rad, lu=20, lv=8, n=1400, side=(0, 0, 1), flat=1., carve=None, straight=False, **k):
    """rad(t); flat: thickness toward `side` compared with the width"""
    q = Line(pts, n, straight); R = rad if callable(rad) else (lambda t: np.full(np.shape(t), float(rad))); side = np.array(side, float)
    def shape(u, v):
        p = q.at(u); T = q.at(np.clip(u + .004, 0, 1)) - q.at(np.clip(u - .004, 0, 1)); T /= np.linalg.norm(T, axis=-1)[..., None] + 1e-12; s = side - T * (T @ side)[..., None]; s /= np.linalg.norm(s, axis=-1)[..., None] + 1e-12; b = np.cross(s, T); a = v * 2 * math.pi; r = R(u)[..., None]
        return p + r * (np.cos(a)[..., None] * b - np.sin(a)[..., None] * s * flat)
    r = float(np.max(R(np.linspace(0, 1, 50)))); per = 2 * math.pi * r * (1 + flat) / 2; sheet(shape, q.L, per, np.linspace(0, 1, lu + 1), np.linspace(0, 1, lv + 1), carve, flip=True, **k); return q
def column(x, z, prof, lu=16, carve=None, arc=(-.75, .75), n=120, **k):
    """Turned on a lathe: prof (radius, height). Only the visible arc (in turns of pi, 0 = front)."""
    q = Line(prof, n); a0, a1 = arc[0] * math.pi, arc[1] * math.pi; r = max(p[0] for p in prof); L = (a1 - a0) * r
    def shape(u, v): a = a0 + u * (a1 - a0); o = q.at(v); return np.stack([x + np.sin(a) * o[..., 0], o[..., 1], z + np.cos(a) * o[..., 0]], -1)
    lv = k.pop('lv', 8); sheet(shape, L, q.L, np.linspace(0, 1, lu + 1), np.linspace(0, 1, lv + 1) if np.isscalar(lv) else lv, carve, **k)
def panel(o, du, dv, U, V, carve=None, lu=2, lv=2, **k):
    """Flat: from the corner o, along du and dv"""
    o, du, dv = (np.array(a, float) for a in (o, du, dv)); sheet(lambda u, v: o + du * (u * U)[..., None] + dv * (v * V)[..., None], U, V, np.linspace(0, 1, lu), np.linspace(0, 1, lv), carve, **k)

# ── Carvings ──
def petals(W, L, amp, tip=1, start=0.):
    """A row of lotus petals W wide on a moulding L high, others showing between them. tip = 1: they point toward the end of the profile"""
    def one_(x, v):
        w = np.maximum(.97 * (1 - sm(v, .42, 1.02) ** 1.5) * (.80 + .20 * sm(v, 0, .35)), 1e-3); q = 1 - np.abs(x) / w; ins = sm(q, 0, .10); d = np.minimum(q * w, (1 - v) * 1.3)
        h = ins * (.52 + .34 * np.sqrt(np.clip(d * 1.5, 0, 1)) + .26 * np.exp(-((d - .15) / .055) ** 2) - .20 * np.exp(-((d - .30) / .05) ** 2)); return h + ins * .34 * np.exp(-(x / .10) ** 2) * sm(v, .02, .2) * (1 - sm(v, .55, .72)) + ins * .4 * np.exp(-((x / .17) ** 2 + ((v - .70) / .07) ** 2))
    def f(x, y):
        v = y / L; v = v if tip == 1 else 1 - v; s = (x - start) / W; a = one_(2 * (s - np.floor(s)) - 1, v); b = one_(2 * (s + .5 - np.floor(s + .5)) - 1, np.clip(v * 1.0, 0, 1)) * .55; h = np.maximum(a, b); return amp * h, (1 - sm(h, .02, .2)) * .0
    return f
def beads(W, L, amp):
    def f(x, y): u = ((x / W) % 1 - .5) * W; v = y - L / 2; r = np.sqrt(u * u + v * v) / (W * .46); return amp * np.sqrt(np.clip(1 - r * r, 0, 1)), (1 - sm(1 - r, 0, .08)) * 0.
    return f
FRET = [(-.42, .28), (-.42, -.28), (.30, -.28), (.30, .14), (-.14, .14), (-.14, -.06), (.08, -.06)]
def seg(x, y, a, b): dx, dy = b[0] - a[0], b[1] - a[1]; t = np.clip(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy), 0, 1); return np.hypot(x - a[0] - t * dx, y - a[1] - t * dy)
def fret(W, L, amp, edge=.10):
    """Thunder pattern running along a band"""
    def f(x, y):
        u = ((x / W) % 1 - .5); v = (y / L - .5) * L / W; k = np.minimum.reduce([seg(u, v, a, b) for a, b in zip(FRET, FRET[1:])]); k = np.minimum(k, np.abs(v - .28)) if edge else k; h = 1 - sm(k, .045, .085); return amp * h, 0. * h
    return f
def field(U, V, tile, rim=.026, amp=.010, deep=.004, ox=0., oy=0., figure=None):
    """A framed panel: a raised double rim, then gold clouds on a red lacquer ground"""
    def f(x, y):
        e = np.minimum(np.minimum(x, U - x), np.minimum(y, V - y)); h, r = sky(x - U / 2 + ox, y - V / 2 + oy, tile) if figure is None else figure(x - U / 2, y - V / 2); ins = sm(e, rim, rim + .004)
        frame = .007 * (1 - sm(np.abs(e - rim * .42), rim * .26, rim * .42)) + .009 * np.exp(-((e - rim) / .0038) ** 2); return frame + ins * (h * amp - deep), ins * r
    return f

# ── The seat ──
sk = Skirt(1.20, .40, -.93, .035)
W1 = (sk.a + sk.c / 2) / 11
skirt(sk, [(.150, 0), (.163, .006), (.165, .025), (.165, .046)], fret(.058, .046, .0045), lv=4, n=30)
skirt(sk, [(.165, .046), (.162, .053), (.150, .056)], lv=3, w=(.6, .4), n=20)
q = [(.148, .056), (.152, .072), (.138, .092), (.105, .108), (.062, .118), (.040, .124)]; skirt(sk, q, petals(W1, Line(q, 80).L, .015, -1), lv=8)
skirt(sk, [(.034, .122), (.044, .128), (.044, .138), (.030, .144)], beads(.0165, .026, .007), lv=4, n=30, fine=.0012)
WAIST = (.140, .318); HW = WAIST[1] - WAIST[0]
POSTS = [0.40, .80, sk.a + sk.c / 2, 1.62, 2.02]
def waist(x, y):
    k = [0.] + POSTS + [sk.L + .3]; h = 0. * x; r = 0. * x
    for a, b in zip([-.40] + POSTS, POSTS + [2.44]):
        c = (a + b) / 2; U = b - a - .055; m = (x >= a) & (x < b); u, v = x - c + U / 2, y - .012; V = HW - .024; e = np.minimum(np.minimum(u, U - u), np.minimum(v, V - v)); ins = sm(e, .013, .016)
        g, al = cloud(x - c, y - HW / 2, .30); g2 = sum(np.maximum(curl(x - c - d * .137, y - HW / 2 + .001, .062, 0)[0], 0) for d in (-1, 1)); g = np.maximum(g, g2); r1 = 1 - sm(g, .03, .16)
        h = np.where(m, .008 * (1 - sm(np.abs(e - .006), .003, .007)) * (e > -.002) + ins * (.0115 * g - .004) + np.where(e < -.002, .006, 0.), h); r = np.where(m, ins * r1, r)
        for p in (a, b): d = np.abs(x - p); h = np.where(d < .027, .012 * sm(.027 - d, 0, .006) - .006 * np.exp(-((d - .012) / .003) ** 2), h); r = np.where(d < .027, 0, r)
    return h, r
skirt(sk, [(0, WAIST[0]), (0, WAIST[0] + HW * .5), (0, WAIST[1])], waist, lv=2, w=(1.15, .75), fine=.0015)
skirt(sk, [(.012, .316), (.028, .321), (.028, .331), (.018, .336)], beads(.0165, .024, .006), lv=4, n=30, fine=.0012)
q = [(.018, .334), (.034, .342), (.058, .358), (.078, .380), (.084, .402)]; skirt(sk, q, petals(W1, Line(q, 80).L, .010, 1, W1 / 2), lv=7)
skirt(sk, [(.080, .400), (.096, .406), (.099, .414)], lv=3, w=(.6, .4), n=20)
skirt(sk, [(.099, .414), (.100, .432), (.099, .448)], fret(.045, .034, .0035), lv=3, n=30)
skirt(sk, [(.099, .448), (.092, .457), (.06, .459)], lv=4, w=(.7, .4), n=20)
skirt(sk, [(.06, .459), (.01, .4592), (-.034, .4594)], lambda x, y: (0 * x, sm(y, .012, .016)), lv=2, w=(.7, .5), n=20, fine=.003)
panel((0, .4594, .3661), (1, 0, 0), (0, 0, -1), 1.1661, 1.2961, lambda x, y: (0 * x, 0 * x + 1), w=.4, fine=.004)

# Cushion: silk, a corded seam, gold clouds
cu = Skirt(.80, .385, -.80, .07)
q = Line([(.035, .460), (.066, .468), (.082, .495), (.080, .525), (.055, .552), (.0, .567), (-.05, .571)], 80)
def silk(x, y):
    c = np.abs(y - .062); h, r = curl(((x / .104) % 1 - .5) * .104, (y - .062), .040); return np.where(c < .024, .0022 * h, 0) + .0065 * np.sqrt(np.clip(1 - ((y - .020) / .0062) ** 2, 0, 1)) + .0065 * np.sqrt(np.clip(1 - ((y - .104) / .0062) ** 2, 0, 1)), 1 - np.maximum(np.where(c < .024, sm(h, .05, .2), 0), np.maximum(1 - sm(np.abs(y - .020), .005, .0065), 1 - sm(np.abs(y - .104), .005, .0065)))
skirt(cu, q.p[::4], silk, lv=9, w=(.8, .5), mat='silk')
def plush(x, y):
    X, Z = x, y; g, al = sky(X, Z, .46); r2 = np.hypot(X, Z - .60); ring = 1 - sm(np.abs(r2 - .30), .004, .007); inside = sm(.30 - r2, 0, .01); return .0014 * np.maximum(g, ring), np.clip(sm(1 - np.maximum(sm(g, .05, .2), ring), 0, 1), 0, 1)
sheet(lambda u, v: np.stack([u * .765, .5705 + .010 * np.sin(np.pi * np.clip(.5 + u * .5, 0, 1)) * np.sin(np.pi * v), -.80 + v * 1.145], -1), .765, 1.145, np.linspace(0, 1, 5), np.linspace(0, 1, 6), plush, 'silk', .55, .0026, True)

# ── The arms ──
AX = 1.08; Z0, Z1, Y0, Y1 = -.745, .365, .459, .862
for s, w in ((-1, .9), (1, .75)):
    U, V = Z1 - Z0, Y1 - Y0; panel((AX + s * .036, Y0, Z0 if s < 0 else Z1), (0, 0, -s), (0, 1, 0), U, V, field(U, V, .40, .030, .012, .005, 0, .05), w=w)
# front post: four faces and rounded edges
def boxed(cx, cz, hx, hz, y0, y1, r, carve, w=1., **k):
    q = Line([(cx - hx, cz - hz), (cx - hx, cz + hz - r)] + [(cx - hx + r - r * math.cos(a), cz + hz - r + r * math.sin(a)) for a in np.linspace(.15, 1.42, 6)] + [(cx - hx + r, cz + hz), (cx + hx - r, cz + hz)] + [(cx + hx - r + r * math.sin(a), cz + hz - r + r * math.cos(a)) for a in np.linspace(.15, 1.42, 6)] + [(cx + hx, cz + hz - r), (cx + hx, cz - hz)], straight=True)
    def shape(u, v): p = q.at(u); return np.stack([p[..., 0], y0 + v * (y1 - y0), p[..., 1]], -1)
    side, front = 2 * hz - r, 2 * (hx - r); arc = (q.L - 2 * side - front) / 2; lu = np.concatenate([[0], np.linspace(side, side + arc, 4), np.linspace(side + arc + front, q.L - side, 4), [q.L]]) / q.L; sheet(shape, q.L, y1 - y0, lu, [0, 1], carve(side, front, arc, y1 - y0, q.L), w=w, **k)
def post(side, front, arc, H, L):
    c = [(0, side + arc * .5), (side + arc * .5, side + arc * 1.5 + front), (side + arc * 1.5 + front, L)]
    def f(x, y):
        h, r = 0 * x, 0 * x
        for a, b in c:
            U = b - a; m = (x >= a) & (x < b); e = np.minimum(np.minimum(x - a, b - x), np.minimum(y, H - y)); ins = sm(e, .020, .023); X, Y = x - (a + b) / 2, y - H / 2; g = np.maximum(np.maximum(curl(X, Y - H * .235, .074)[0], curl(X, Y + H * .235, .074, math.pi)[0]), np.maximum(curl(X, Y - H * .02 - .012, .05, math.pi)[0], curl(X, Y + H * .02 + .012, .05)[0]))
            h = np.where(m, .0065 * np.exp(-((e - .017) / .0036) ** 2) + ins * (.010 * g - .005), h); r = np.where(m, ins * (1 - sm(g, .04, .16)), r)
        return h, r
    return f
boxed(AX, .415, .066, .062, .459, .80, .014, post, 1.15, fine=.0014)
# rail, ending in a scroll
C = (.455, .800); RS = .086; tt = np.linspace(0, 1, 60); rail = [(-.76, .886), (-.3, .886), (.10, .886), (.36, .886)] + [(C[0] + RS * (1 - .68 * t) * math.sin(t * 2.7 * math.pi), C[1] + RS * (1 - .68 * t) * math.cos(t * 2.7 * math.pi)) for t in tt]
Q = Line(rail, 400)
def bar(hw, th):
    """Section of the rail: flat, rounded sides. a = angle"""
    def f(a): c, s = np.cos(a), np.sin(a); return hw * np.sign(c) * np.abs(c) ** .35, th * np.sign(s) * np.abs(s) ** .7
    return f
def railing(u, v):
    p = Q.at(u); T = Q.at(np.clip(u + .003, 0, 1)) - Q.at(np.clip(u - .003, 0, 1)); T /= np.linalg.norm(T, axis=-1)[..., None] + 1e-12; k = 1 - .5 * sm(u, .60, 1.); x, y = bar(1, 1)(v * 2 * math.pi); x = x * (.083 + .006 * sm(u, .55, .8)); y = y * .027 * k
    return np.stack([AX + x, p[..., 1] + T[..., 0] * y, p[..., 0] - T[..., 1] * y], -1)
per = 2 * (.166 + .054)
def groove(x, y): v = y / per; h = 0 * x; e = [np.abs((v - c + .5) % 1 - .5) * per for c in (.115, .385)]; top = np.abs(v - .25) * per; g, _ = curl(((x / .088) % 1 - .5) * .088, y - .25 * per, .062, math.pi / 2); return -.004 * np.exp(-(e[0] / .003) ** 2) - .004 * np.exp(-(e[1] / .003) ** 2) + .0065 * g, h
u0 = 1.12 / Q.L; sheet(railing, Q.L, per, np.concatenate([[0], np.linspace(u0, 1, 34)]), np.linspace(0, 1, 13), groove, w=.9, fine=.0016)
for s in (-1, 1):   # the eye of the scroll
    r0 = .040; sheet(lambda u, v, s=s: np.stack([AX + s * (.072 + .024 * np.sqrt(np.clip(1 - v * v, 0, 1))), C[1] + v * r0 * np.cos(u * 2 * math.pi), C[0] + v * r0 * np.sin(u * 2 * math.pi)], -1), .20, r0, np.linspace(0, 1, 13), [.02, .4, .75, .95, 1], flip=s > 0, fine=.0014)

# ── The back ──
def turned(rings, y0, y1, r):
    """Red lacquer with gold clouds between the rings"""
    def f(x, y): g, a = sky(x, y, .30); m = 1.; h = 0 * x
    return f
def shaft(x, z, r, y0, y1, w=1.):
    H = y1 - y0
    def f(X, Y):
        g, a = sky(X + .03, Y, .262); e = np.minimum(Y, H - Y); mid = np.abs(Y - H * .52); cuff = 1 - sm(e, .085, .088); belt = 1 - sm(mid, .045, .048); red = np.clip(1 - cuff - belt, 0, 1); h = red * (.0075 * g - .004); p = petals(.052, .06, .006, 1)
        a1, a2 = p(X, np.clip(Y - .022, 0, .06))[0], p(X, np.clip(H - Y - .022, 0, .06))[0]; h = h + np.where((Y > .022) & (Y < .083), a1, 0) + np.where((H - Y > .022) & (H - Y < .083), a2, 0) + sum(.0055 * np.exp(-((e - c) / .0032) ** 2) for c in (.006, .015, .087)) + sum(.005 * np.exp(-((mid - c) / .0032) ** 2) for c in (.045, .036)); fr = fret(.033, .06, .0035)(X, np.clip(Y - H * .52 + .03, 0, .06))[0]
        return h + np.where(mid < .029, fr, 0), red * a
    column(x, z, [(r, y0), (r, (y0 + y1) / 2), (r, y1)], 14, f, lv=[0, 1], w=w, fine=.0014)
def knob(x, z, y, r):
    """Lotus cup, ball, flame"""
    q = [(.75 * r, y), (1.02 * r, y + .10 * r), (.80 * r, y + .22 * r), (.72 * r, y + .34 * r), (1.0 * r, y + .52 * r), (1.22 * r, y + .80 * r), (1.27 * r, y + 1.05 * r)]; column(x, z, q, 14, petals(2 * math.pi * 1.27 * r / 8, Line(q).L, .006, 1), lv=9, arc=(-1, 1), fine=.0014)
    b = [(1.12 * r * math.sin(a), y + (1.9 - 1.12 * math.cos(a)) * r) for a in np.linspace(.75, math.pi * .93, 14)] + [(.22 * r, y + 3.05 * r), (.16 * r, y + 3.2 * r), (.02 * r, y + 3.75 * r)]; column(x, z, b, 16, None, lv=16, arc=(-1, 1), w=.7, fine=.0022)
MX, OX, BZ = .716, 1.12, -.80
shaft(MX, BZ, .050, .459, 2.215, 1.1); shaft(OX, BZ, .046, .459, 1.90, 1.); knob(OX, BZ, 1.90, .062)
def beam(y, r, half, z, carve=None, w=1.): sheet(lambda u, v: np.stack([u * half, y + r * np.cos(np.pi * (v * 1.1 - .05)), z + r * .85 * np.sin(np.pi * (v * 1.1 - .05))], -1), half, math.pi * r * 1.02, [0, 1], np.linspace(0, 1, 8), carve, w=w, fine=.0015)
Lb = math.pi * .046 * 1.02; ln = lambda y, c, s=.003: np.exp(-((y - c) / s) ** 2)
beam(.655, .046, .68, -.775, lambda x, y: (np.where(np.abs(y - Lb / 2) < .026, fret(.045, .052, .004)(x, y - Lb / 2 + .026)[0], 0) + .004 * (ln(y, Lb / 2 - .032) + ln(y, Lb / 2 + .032)), 0 * x))
beam(2.225, .050, .70, -.785, lambda x, y: (np.where(np.abs(y - Lb / 2) < .026, fret(.045, .052, .004)(x, y - Lb / 2 + .026)[0], 0) + .004 * (ln(y, Lb / 2 - .032) + ln(y, Lb / 2 + .032)), 0 * x), .7)
# wings: lower, their top a wave that ends in a scroll
top = Line([(.755, 1.80), (.80, 1.79), (.845, 1.70), (.90, 1.62), (.97, 1.60), (1.035, 1.57), (1.075, 1.50)], 120)
xs = lambda u: .755 + u * .325
ty = lambda u: np.interp(xs(np.asarray(u)), top.p[:, 0], top.p[:, 1])
sheet(lambda u, v: np.stack([xs(u), .459 + v * (ty(u) - .459), BZ + .012 + 0 * u], -1), .325, 1.20, np.linspace(0, 1, 7), [0, 1], lambda x, y: (lambda e, g: (.007 * np.exp(-((e - .022) / .004) ** 2) + sm(e, .024, .028) * (.012 * g[0] - .005), sm(e, .024, .028) * g[1]))(np.minimum(np.minimum(x - .008, .325 - .012 - x), np.minimum(y, 1.20 - y) * (ty(x / .325) - .459) / 1.2), sky(x - .16, y * (ty(x / .325) - .459) / 1.2 + .06, .40)), w=1.05, fine=.0016)
spiral = lambda cx, cy, r, a0, turns, d, n=40, end=.24: [(cx + r * (1 - (1 - end) * t) * math.cos(a0 + d * turns * 2 * math.pi * t), cy + r * (1 - (1 - end) * t) * math.sin(a0 + d * turns * 2 * math.pi * t)) for t in np.linspace(0, 1, n)]
three = lambda pts, z: [(x, y, z) for x, y in pts]
tube(three([(.745, 1.845), (.785, 1.825), (.825, 1.755), (.875, 1.665), (.94, 1.632)] + spiral(.990, 1.575, .062, math.pi * .60, 1.25, -1, end=.30), BZ + .018), lambda t: .024 * (1 - .35 * sm(t, .5, 1)), 44, 8, side=(0, 0, 1), flat=1.35, fine=.0018)

# ── The crest: a bank of clouds ──
def groove2(k=3): return lambda x, y: (0 * x, 0 * x)
def ruyi(cx, cy, s, z, half=False, r=.115, eye=True):
    """A cloud head s wide: an arch curling into two volutes. half: only its right side, for the one in the middle"""
    for d in ((1,) if half else (1, -1)):
        vx, vy, R = cx + d * .245 * s, cy - .10 * s, .215 * s; a0 = math.pi * .30
        sp = spiral(vx, vy, R, a0, 1.62, -1, 60, .20); arch = [(cx, cy + .335 * s), (cx + d * .10 * s, cy + .325 * s), (cx + d * .235 * s, cy + .255 * s), (cx + d * .355 * s, cy + .125 * s)]
        sp = spiral(vx, vy, R, a0 if d > 0 else math.pi - a0, 1.62, -d, 60, .20)
        tube(three(arch + sp[1:], z), lambda t: r * s * (.80 + .20 * sm(t, 0, .2)) * (1 - .52 * sm(t, .35, 1)), 46, 8, side=(0, 0, 1), flat=1.25, carve=lambda x, y, W=2 * math.pi * r * s * 1.12: (-.085 * r * s * (np.exp(-((y / W - .655) / .009) ** 2) + np.exp(-((y / W - .845) / .009) ** 2)), 0 * x), fine=.0018)
        if eye: e = .055 * s; sheet(lambda u, v, x0=vx, y0=vy: np.stack([x0 + e * v * np.cos(u * 2 * math.pi), y0 + e * v * np.sin(u * 2 * math.pi), z + .03 * s + e * 1.3 * np.sqrt(np.clip(1 - v * v, 0, 1))], -1), .15 * s * 2, .06 * s * 1.5, np.linspace(0, 1, 11), [.03, .5, .85, 1], flip=False, fine=.0016)
    # what is seen through it: a red ground
    a, b = .43 * s, .31 * s; u0, u1 = (-.5, .5) if half else (-1, 1)
    sheet(lambda u, v: np.stack([cx + a * v * np.sin((u0 + (u1 - u0) * u) * math.pi + (math.pi / 2 if half else 0)), cy + .0 * s + b * v * np.cos((u0 + (u1 - u0) * u) * math.pi + (math.pi / 2 if half else 0)), z - .02 + .010 * (1 - v)], -1), a * 2.4 * (1 if half else 2), a, np.linspace(0, 1, 9 if half else 15), [.02, 1], lambda x, y: (0 * x, 0 * x + 1), flip=False, w=.45, fine=.004)
ruyi(0, 2.44, .66, -.815, True); ruyi(.50, 2.335, .40, -.835); ruyi(.84, 2.17, .30, -.85)
# drops hanging in the middle, and streamers blown outward
tube([(0, 2.50, -.80), (.045, 2.495, -.80), (.085, 2.465, -.80), (.095, 2.43, -.80)], lambda t: .020 * (1 - .4 * t), 10, 7, flat=1.1)
tube(three([(.93, 2.12), (.99, 2.04), (1.04, 2.07), (1.09, 2.02)], -.86), lambda t: .022 * (1 - .85 * t) + .002, 16, 7, flat=1.1)
panel((0, .455, -.81), (1, 0, 0), (0, 1, 0), .70, .20, lambda x, y: (0 * x, 0 * x + 1), w=.35, fine=.004)

# ── Every sheet has to show its outside ──
def orient():
    out = []
    for i, p in enumerate(PIECES):
        P = np.asarray(p['shape'](*np.meshgrid(np.linspace(0, 1, 60), np.linspace(0, 1, 25), indexing='ij'))); n = normals(P, p['flip']); ring = np.linalg.norm(P[:, 0] - P[:, -1], axis=1).max() < 1e-4; fan = np.linalg.norm(P[0] - P[-1], axis=1).max() < 1e-4
        if ring: s = np.einsum('ijk,ijk->', n[2:-2], P[2:-2] - P[2:-2, :-1].mean(1, keepdims=True))   # a tube: away from its middle
        else: c = np.array([.0, 1.2, -.9]) if not fan else P.mean((0, 1)) - (np.array([0, 0, .2]) if P[..., 0].std() > 1e-2 else np.array([np.sign(P[..., 0].mean() - AX) * .2, 0, 0])); s = np.einsum('ijk,ijk->', n, P - c)
        out.append((i, ring, fan, float(np.sign(s)), n.mean((0, 1)).round(2).tolist(), P.mean((0, 1)).round(2).tolist()))
    return out
for p, r in zip(PIECES, orient()):
    if r[3] < 0 and (r[1] or r[2] or r[4][2] < -.3): p['flip'] = not p['flip']
assert all(r[3] > 0 for r in orient() if r[1] or r[2]) and all(r[4][2] > -.3 for r in orient())
