"""Joinery and ornament for the side rooms, as plain arrays in the axes of the site: x right, y up, z toward the gate, in metres.

A piece is an `M`: points, normals, picture coordinates in metres (u along the grain) and triangles.
Points are already doubled wherever an edge is sharp, exactly as the graphics card wants them."""
import math, random
import numpy as np

class M:
    __slots__ = ('p', 'n', 't', 'f')
    def __init__(s, p, n, t, f): s.p, s.n, s.t, s.f = np.asarray(p, float).reshape(-1, 3), np.asarray(n, float).reshape(-1, 3), np.asarray(t, float).reshape(-1, 2), np.asarray(f, int).reshape(-1, 3)
    def at(s, x=0., y=0., z=0., ry=0., k=1., rx=0., rz=0.):
        """Turned (degrees: around z, then x, then y), scaled (a number or three) and moved"""
        k = np.ones(3) * k; a, b, c = (math.radians(v) for v in (rx, ry, rz)); ca, sa, cb, sb, cc, sc = math.cos(a), math.sin(a), math.cos(b), math.sin(b), math.cos(c), math.sin(c)
        r = np.array([[cb, 0, sb], [0, 1, 0], [-sb, 0, cb]]) @ np.array([[1, 0, 0], [0, ca, -sa], [0, sa, ca]]) @ np.array([[cc, -sc, 0], [sc, cc, 0], [0, 0, 1]])
        n = (s.n / k) @ r.T; n /= np.linalg.norm(n, axis=1)[:, None] + 1e-12
        return M((s.p * k) @ r.T + [x, y, z], n, s.t, s.f[:, ::-1] if k.prod() < 0 else s.f)
    def uv(s, su=1., sv=1., u=0., v=0.): return M(s.p, s.n, s.t * [su, sv] + [u, v], s.f)

def join(*ms):
    ms = [m for m in ms if m is not None and len(m.f)]; o = np.cumsum([0] + [len(m.p) for m in ms[:-1]])
    return M(*(np.concatenate([getattr(m, k) for m in ms]) for k in 'pnt'), np.concatenate([m.f + i for m, i in zip(ms, o)]))

rng = random.Random(7)

# ── Boxes ──
FACES = {'x': (0, -1), 'X': (0, 1), 'y': (1, -1), 'Y': (1, 1), 'z': (2, -1), 'Z': (2, 1)}
def box(w, h, d, b=.005, omit='', grain=None):
    """Chamfered. `omit`: faces nobody sees, e.g. 'zy' for the back and the underside (capital: positive side)"""
    s = np.array([w, h, d]) / 2; b = min(b, s.min() * .6); g = 'xyz'.index(grain) if grain else int(np.argmax(s)); P, N, T, F, at = [], [], [], [], {}
    cut = lambda ax, sg: 0 if 'xyz'[ax] in omit and sg < 0 or 'XYZ'[ax] in omit and sg > 0 else b
    ou, ov = rng.random(), rng.random()
    for k, (a, sg) in FACES.items():
        if k in omit: continue
        i, j = [c for c in range(3) if c != a]
        if j == g or (i != g and s[j] > s[i]): i, j = j, i
        o = len(P)
        for si, sj in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            p = np.zeros(3); p[a] = sg * s[a]; p[i] = si * (s[i] - cut(i, si)); p[j] = sj * (s[j] - cut(j, sj)); n = np.zeros(3); n[a] = sg
            sig = [0, 0, 0]; sig[a] = sg; sig[i] = si; sig[j] = sj; at[k, tuple(sig)] = len(P); P.append(p); N.append(n); T.append((p[i] + ou, p[j] + ov))
        F += [(o, o + 1, o + 2), (o, o + 2, o + 3)]
    if b > 0:
        ks = [k for k in FACES if k not in omit]
        for x, k in enumerate(ks):
            for l in ks[x + 1:]:
                (a, sa), (c, sc) = FACES[k], FACES[l]
                if a == c: continue
                e = 3 - a - c; q = []
                for se in (-1, 1): sig = [0, 0, 0]; sig[a] = sa; sig[c] = sc; sig[e] = se; q.append((at[k, tuple(sig)], at[l, tuple(sig)]))
                F += [(q[0][0], q[0][1], q[1][1]), (q[0][0], q[1][1], q[1][0])]
        for sx in (-1, 1):
            for sy in (-1, 1):
                for sz in (-1, 1):
                    t = [at.get((('x', 'X')[sx > 0], (sx, sy, sz))), at.get((('y', 'Y')[sy > 0], (sx, sy, sz))), at.get((('z', 'Z')[sz > 0], (sx, sy, sz)))]
                    if None not in t: F.append(tuple(t))
    P, N, F = np.array(P), np.array(N), np.array(F); c = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); turn = (c * N[F].sum(1)).sum(1) < 0; F[turn] = F[turn][:, ::-1]
    return M(P, N, T, F)

# ── Mouldings: a profile carried along something ──
def strips(profile, angle=38):
    """Cuts a profile where it turns sharply. Points go round with the matter on their right: normals point left."""
    q = np.asarray(profile, float); d = np.diff(q, axis=0); L = np.linalg.norm(d, axis=1); n = np.column_stack([-d[:, 1], d[:, 0]]) / L[:, None]; v = np.concatenate([[0], np.cumsum(L)]); out, i = [], 0
    while i < len(d):
        j = i
        while j + 1 < len(d) and n[j] @ n[j + 1] > math.cos(math.radians(angle)): j += 1
        m = np.array([n[i]] + [n[k] + n[k + 1] for k in range(i, j)] + [n[j]]); m /= np.linalg.norm(m, axis=1)[:, None]; out.append((q[i:j + 2], m, v[i:j + 2])); i = j + 1
    return out
def _grid(rows, cols, o=0, flip=False):
    a = np.arange(rows * cols).reshape(rows, cols) + o; q = np.stack([a[:-1, :-1], a[1:, :-1], a[1:, 1:], a[:-1, 1:]], -1).reshape(-1, 4); q = q[:, ::-1] if flip else q; return np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]])
def _outward(m):
    c = np.cross(m.p[m.f[:, 1]] - m.p[m.f[:, 0]], m.p[m.f[:, 2]] - m.p[m.f[:, 0]]); m.f = m.f[np.linalg.norm(c, axis=1) > 1e-10]; c = np.cross(m.p[m.f[:, 1]] - m.p[m.f[:, 0]], m.p[m.f[:, 2]] - m.p[m.f[:, 0]]); t = (c * m.n[m.f].sum(1)).sum(1) < 0; m.f[t] = m.f[t][:, ::-1]; return m
def rail(length, profile, u=None):
    """A moulding along x, centred; the profile is (z forward, y up)"""
    out = []; u = rng.random() if u is None else u
    for q, n, v in strips(profile):
        k = len(q); p = np.concatenate([np.column_stack([np.full(k, x), q[:, 1], q[:, 0]]) for x in (-length / 2, length / 2)]); nn = np.tile(np.column_stack([np.zeros(k), n[:, 1], n[:, 0]]), (2, 1))
        out.append(M(p, nn, np.column_stack([np.repeat([u, u + length], k), np.tile(v, 2)]), _grid(2, k)))
    m = join(*out); mid = m.p.mean(0); m.n *= np.sign(((m.p - mid) * m.n).sum() or 1); return _outward(m)
def frame(w, h, profile, closed=True, sides='bltr'):
    """Mitred frame facing z around an opening w × h centred on the origin; the profile is (outward, forward), from the inner edge"""
    out = []; H = [(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)]
    for s, name in enumerate('brtl'):
        if name not in sides: continue
        a, b = np.array(H[s]), np.array(H[(s + 1) % 4]); d = (b - a) / np.linalg.norm(b - a); o = np.array([d[1], -d[0]]); L = np.linalg.norm(b - a); u0 = rng.random()
        for q, n, v in strips(profile):
            k = len(q); pts = []; uv = []
            for e, c in ((-1, a), (1, b)):
                xy = c + q[:, :1] * o + q[:, :1] * d * e; pts.append(np.column_stack([xy, q[:, 1]])); uv.append(np.column_stack([u0 + (0 if e < 0 else L) + q[:, 0] * e, v]))
            out.append(M(np.concatenate(pts), np.tile(np.column_stack([n[:, :1] * o, n[:, 1]]), (2, 1)), np.concatenate(uv), _grid(2, k)))
    m = join(*out)
    # the profile rises out of the wall: normals look forward on average
    if m.n[:, 2].sum() < 0: m.n = -m.n
    return _outward(m)
def hoop(r, profile, a0=0., a1=360., seg=64):
    """The same moulding around a round opening, facing z: the profile is (outward, forward) from the edge"""
    out = []; a = np.radians(np.linspace(a0, a1, seg + 1)); c, s_ = np.cos(a), np.sin(a); u0 = rng.random()
    for q, n, v in strips(profile):
        k = len(q); R = r + q[:, :1]; p = np.stack([R * c, R * s_, np.repeat(q[:, 1:], seg + 1, 1)], -1); nn = np.stack([n[:, :1] * c, n[:, :1] * s_, np.repeat(n[:, 1:], seg + 1, 1)], -1); out.append(M(p.reshape(-1, 3), nn.reshape(-1, 3), np.stack([np.repeat(a[None] * r + u0, k, 0), np.repeat(v[:, None], seg + 1, 1)], -1).reshape(-1, 2), _grid(k, seg + 1)))
    m = join(*out)
    if m.n[:, 2].sum() < 0: m.n = -m.n
    return _outward(m)
def disc(r, seg=48):
    """Flat and round, facing z, wearing one whole picture"""
    a = np.linspace(0, 2 * math.pi, seg + 1)[:-1]; p = np.vstack([[0, 0, 0], np.column_stack([r * np.cos(a), r * np.sin(a), a * 0])]); return M(p, np.tile([0, 0, 1.], (seg + 1, 1)), p[:, :2] / (2 * r) + .5, [(0, 1 + i, 1 + (i + 1) % seg) for i in range(seg)])
def lathe(profile, seg=24, turn=1.):
    """(radius, height) from the bottom up, outside on the right"""
    out = []; a = np.linspace(0, 2 * math.pi * turn, seg + 1)
    for q, n, v in strips(profile):
        k = len(q); r = max(q[:, 0].max(), .02); p = np.stack([q[:, :1] * np.sin(a), np.repeat(q[:, 1:], seg + 1, 1), q[:, :1] * np.cos(a)], -1); nn = np.stack([-n[:, :1] * np.sin(a), np.repeat(-n[:, 1:], seg + 1, 1), -n[:, :1] * np.cos(a)], -1)
        t = np.stack([np.repeat(a[None] * r, k, 0), np.repeat(v[:, None], seg + 1, 1)], -1); out.append(M(p.reshape(-1, 3), nn.reshape(-1, 3), t.reshape(-1, 2), _grid(k, seg + 1)))
    return _outward(join(*out))
def tube(path, r, seg=6, cap=True, flat=1.):
    """A round (or flattened) strand along points; `r` a number or one per point"""
    p = np.asarray(path, float); k = len(p); r = np.ones(k) * r; d = np.gradient(p, axis=0); d /= np.linalg.norm(d, axis=1)[:, None] + 1e-12; ref = np.array([0, 0, 1.]) if abs(d[0][2]) < .9 else np.array([0, 1., 0]); U = []; x = ref
    for i in range(k): x = x - d[i] * (x @ d[i]); x /= np.linalg.norm(x) + 1e-12; U.append(x)
    U = np.array(U); W = np.cross(d, U); a = np.linspace(0, 2 * math.pi, seg + 1); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
    n = np.cos(a)[None, :, None] * U[:, None] / flat + np.sin(a)[None, :, None] * W[:, None]; n /= np.linalg.norm(n, axis=2)[..., None]; q = p[:, None] + r[:, None, None] * (np.cos(a)[None, :, None] * U[:, None] * flat + np.sin(a)[None, :, None] * W[:, None])
    t = np.stack([np.repeat(L[:, None], seg + 1, 1), np.repeat((a * r.mean())[None], k, 0)], -1); m = M(q.reshape(-1, 3), n.reshape(-1, 3), t.reshape(-1, 2), _grid(k, seg + 1)); out = [m]
    if cap:
        for e in (0, k - 1): c = np.vstack([p[e], q[e, :-1]]); nn = np.tile(d[e] * (1 if e else -1), (seg + 1, 1)); out.append(M(c, nn, np.zeros((seg + 1, 2)), [(0, 1 + i, 1 + (i + 1) % seg) for i in range(seg)]))
    return _outward(join(*out))
def ribbon(path, w, h=None, seg=4):
    """Carved strand lying on a panel (facing z): rounded on top, open below. `w` full width, one or one per point"""
    p = np.asarray(path, float); k = len(p); w = np.ones(k) * w / 2; h = w * .9 if h is None else np.ones(k) * h; d = np.gradient(p, axis=0); d /= np.linalg.norm(d, axis=1)[:, None] + 1e-12; o = np.column_stack([d[:, 1], -d[:, 0]]); a = np.linspace(0, math.pi, seg + 1)
    q = np.concatenate([p[:, None] + (np.cos(a)[None, :, None] * w[:, None, None]) * o[:, None], (np.sin(a)[None] * h[:, None])[..., None]], -1); n = np.concatenate([np.cos(a)[None, :, None] * o[:, None] / np.maximum(w, 1e-4)[:, None, None], (np.sin(a)[None] / np.maximum(h, 1e-4)[:, None])[..., None]], -1); n /= np.linalg.norm(n, axis=2)[..., None] + 1e-12
    L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]); t = np.stack([np.repeat(L[:, None], seg + 1, 1), np.repeat((a * w.mean())[None], k, 0)], -1); return _outward(M(q.reshape(-1, 3), n.reshape(-1, 3), t.reshape(-1, 2), _grid(k, seg + 1)))
def plate(w, h, u=0., v=0., nx=1, ny=1):
    """A flat sheet facing z"""
    x, y = np.meshgrid(np.linspace(-w / 2, w / 2, nx + 1), np.linspace(-h / 2, h / 2, ny + 1), indexing='ij'); p = np.stack([x, y, x * 0], -1).reshape(-1, 3); return _outward(M(p, np.tile([0, 0, 1.], (len(p), 1)), p[:, :2] + [w / 2 + u, h / 2 + v], _grid(nx + 1, ny + 1)))
def picture(w, h):
    """The same, wearing one whole picture"""
    m = plate(w, h); m.t = m.t / [w, h]; return m

# ── Ornament ──
def spiral(cx, cy, r, turns=1.6, start=0., hand=1, n=26, end=.16):
    a = np.linspace(0, turns * 2 * math.pi, n); k = r * (1 - (1 - end) * (a / a[-1]) ** .8); return np.column_stack([cx + k * np.cos(start + hand * a), cy + k * np.sin(start + hand * a)])
def bez(*c, n=12):
    c = [np.array(x, float) for x in c]; t = np.linspace(0, 1, n)[:, None]
    while len(c) > 1: c = [a * (1 - t) + b * t for a, b in zip(c, c[1:])]
    return c[0]
def through(c, n=18):
    """A supple line that passes through every point given (a width may come with each)"""
    c = np.asarray(c, float); e = np.vstack([2 * c[0] - c[1], c, 2 * c[-1] - c[-2]]); u = np.linspace(0, len(c) - 1 - 1e-9, n); i = u.astype(int); t = (u - i)[:, None]; a, b, d, f = e[i], e[i + 1], e[i + 2], e[i + 3]
    return (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - f) * t ** 2 + (3 * b - a - 3 * d + f) * t ** 3) / 2
def ruyi(w, lift=1., fine=.7):
    """The cloud head seen everywhere in the palace: two curls under one lobe. `w` wide, hanging from the origin upward"""
    s = w / 2; k = lambda n: max(5, int(n * fine)); out = []
    for d in (-1, 1): c = np.vstack([bez((0, 1.28), (d * .55, 1.42), (d * 1.05, 1.12), (d * .97, .52), n=k(12))[:-1], spiral(d * .52, .46, .45, 1.35, 0 if d > 0 else math.pi, -d, k(20), .2)]); out.append(ribbon(c * s, s * np.linspace(.24, .15, len(c)), s * .16 * lift, 4 if fine > .7 else 2))
    out.append(ribbon(np.array([(0, .02), (0, .3)]) * s, s * .17, s * .14 * lift, 2)); out.append(ribbon(bez((-.3, .92), (0, 1.12), (.3, .92), n=k(7)) * s, s * .14, s * .12 * lift, 2)); return join(*out)
def scrolls(w, h, n=2, thick=.022, hand=1):
    """Running foliage: curls thrown left and right of a wave"""
    x = np.linspace(-w / 2, w / 2, 9 * n + 1); y = np.sin((x / w + .5) * math.pi * n) * h * .28 * hand; out = [ribbon(np.column_stack([x, y]), thick, thick * .8, 2)]
    for i in range(n):
        s = (1 if i % 2 == 0 else -1) * hand; c = -w / 2 + (i + .5) * w / n
        for d in (-1, 1): out.append(ribbon(spiral(c + d * w / n * .2, -s * h * .1, h * .3, 1.2, math.pi / 2 * s, d * s, 12, .15), np.linspace(thick, thick * .55, 12), thick * .75, 2))
    return join(*out)
def bars(segs, w, d, wood=True):
    """Thin lattice bars (x0, y0, x1, y1) facing z: front and sides only"""
    out = []
    for x0, y0, x1, y1 in segs:
        L = math.hypot(x1 - x0, y1 - y0)
        if L < 1e-4: continue
        out.append(box(L, w, d, 0, 'zxX', 'x').at((x0 + x1) / 2, (y0 + y1) / 2, d / 2, rz=math.degrees(math.atan2(y1 - y0, x1 - x0))))
    return join(*out)
def ice(w, h, seed=3, size=.42):
    """Cracked ice: every shard breaks again until it is small"""
    r = random.Random(seed); segs = []
    def cut(poly):
        p = np.array(poly); d = np.roll(p, -1, 0) - p; L = np.hypot(*d.T); area = abs(np.sum(p[:, 0] * np.roll(p[:, 1], -1) - np.roll(p[:, 0], -1) * p[:, 1])) / 2
        if area < size * size * r.uniform(.45, 1.1): return
        i = int(np.argmax(L)); others = [j for j in range(len(p)) if j != i and (j - i) % len(p) not in (1, len(p) - 1)] or [(i + 1) % len(p)]; j = max(others, key=lambda q: L[q]); a = p[i] + d[i] * r.uniform(.32, .68); b = p[j] + d[j] * r.uniform(.3, .7); segs.append((*a, *b)); i, j = sorted((i, j)); a, b = (a, b) if np.allclose(np.cross(np.append(d[i], 0), np.append(a - p[i], 0)), 0) else (b, a)
        cut([*p[:i + 1], a, b, *p[j + 1:]]); cut([a, *p[i + 1:j + 1], b])
    cut([(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)]); return segs
def clip(segs, inside):
    """Keeps what is inside a region, cutting bars finely where they cross its edge"""
    out = []
    for x0, y0, x1, y1 in segs:
        n = max(2, int(math.hypot(x1 - x0, y1 - y0) / .01)); t = np.linspace(0, 1, n); ok = np.array([inside(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k) for k in t]); i = 0
        while i < n:
            if not ok[i]: i += 1; continue
            j = i
            while j + 1 < n and ok[j + 1]: j += 1
            if j > i + 1: out.append((x0 + (x1 - x0) * t[i], y0 + (y1 - y0) * t[i], x0 + (x1 - x0) * t[j], y0 + (y1 - y0) * t[j]))
            i = j + 1
    return out

# ── Branches in flower ──
def _petal():
    """One round petal, hollow as a spoon, its lip turned back: 1 long, foot at the origin"""
    rim = [(0, 0), (.38, .36), (.47, .70), (.22, .98), (-.22, .98), (-.47, .70), (-.38, .36)]
    return M([(x, y, .34 * y ** 1.6 + .55 * x * x - (.10 if y > .9 else 0)) for x, y in rim], [(-x * 1.1, -.25 - .35 * y, 1) for x, y in rim], np.zeros((7, 2)), [(0, i, i + 1) for i in range(1, 6)])
def _heart():
    """The gold in the middle: seven threads that lean out, wider at their grain"""
    p, n, f = [(0, 0, .06)], [(0, 0, 1)], []
    for i in range(7):
        a = i * 2 * math.pi / 7 + .3 * math.sin(i * 2.4); L = .44 + .08 * math.sin(i * 3.1); c, s = math.cos(a), math.sin(a); k = len(p)
        p += [(c * L + s * .055, s * L - c * .055, .42), (c * L - s * .055, s * L + c * .055, .42)]; n += [(c * .3, s * .3, 1)] * 2; f.append((0, k, k + 1))
    return M(p, n, np.zeros((len(p), 2)), f)
PETAL, HEART = _petal(), _heart()

def plum(h=1.5, seed=1, blossoms=70, spread=.55):
    """An old plum branch for a vase: (bark, petals, hearts), foot at the origin"""
    r = random.Random(seed); bark, tips = [], []
    def grow(p, d, L, rad, depth):
        n = 7; pts = [np.array(p)]; v = np.array(d, float)
        for i in range(n): v = v + np.array([r.gauss(0, .2), r.gauss(.03, .13), r.gauss(0, .2)]); v /= np.linalg.norm(v); pts.append(pts[-1] + v * L / n)
        rr = np.linspace(rad, rad * .5, n + 1); bark.append(tube(pts, rr, 6 if depth < 2 else 4, False)); tips.extend((q, k) for q, k in zip(pts[2:], rr[2:]) if depth) if depth else None
        if depth >= 3: return
        for i in range(r.choice((2, 3)) if depth else 4):
            j = r.randint(2, n); s = np.array([r.gauss(0, 1), r.uniform(-.1, .9), r.gauss(0, 1)]); s = v * .75 + s * spread; grow(pts[j], s / np.linalg.norm(s), L * r.uniform(.42, .68), rr[j] * .72, depth + 1)
    grow((0, 0, 0), (.12, 1, .05), h * .62, .017, 0); petals, hearts = [], []
    for q, k in r.sample(tips, min(blossoms, len(tips))):
        a = np.array([r.gauss(0, 1), r.gauss(.2, 1), r.gauss(0, 1)]); a /= np.linalg.norm(a); s = r.uniform(.020, .031); m = []
        for i in range(5):
            m.append(PETAL.at(rz=i * 72 + r.uniform(-6, 6), rx=r.uniform(-9, 9)))
        ry, rx = math.degrees(math.atan2(a[0], a[2])), -math.degrees(math.asin(a[1])); at = q + a * k; petals.append(join(*m).at(*at, ry, s, rx)); hearts.append(HEART.at(*at, ry, s, rx, r.uniform(0, 60)))
    return join(*bark), join(*petals), join(*hearts)

def bamboo(h, r, lean=(.0, .0), seed=1, leaves=34):
    """One cane with its leaves: (cane, blades), foot at the origin"""
    g = random.Random(seed); n = int(h / .32); t = np.linspace(0, 1, n * 4 + 1); path = np.column_stack([lean[0] * h * t ** 2, h * t, lean[1] * h * t ** 2]); rad = r * (1 - .45 * t) * np.where(np.arange(len(t)) % 4 == 0, 1.16, .96); cane = tube(path, rad, 7, False); out = []
    for i in range(leaves):
        k = g.uniform(.32, 1.); p = np.array([np.interp(k, t, path[:, j]) for j in range(3)]); a = g.uniform(0, 360); reach = g.uniform(.08, .42); q = p + [math.sin(math.radians(a)) * reach, g.uniform(-.04, .12), math.cos(math.radians(a)) * reach]; out_ = tube([p, (p + q) / 2 + [0, .03, 0], q], .0035, 3, False); cane = join(cane, out_) if i % 2 == 0 else cane
        for j in range(4): L = g.uniform(.15, .27); w = L * .075; out.append(M([(0, 0, 0), (-w, -L * .35, .006), (0, -L * .4, .014), (w, -L * .35, .006), (0, -L, -.02)], [(0, 0, 1), (-.4, 0, 1), (0, 0, 1), (.4, 0, 1), (0, 0, 1)], np.zeros((5, 2)), [(0, 1, 2), (0, 2, 3), (1, 4, 2), (2, 4, 3)]).at(*q, a + g.uniform(-70, 70), 1, g.uniform(-50, 8), g.uniform(-35, 35)))
    return cane, join(*out)
def floret(r=.05):
    """Five carved petals"""
    return join(*[ribbon(np.array([(0, .12), (0, .55), (0, .98)]) * r, np.array([.42, .78, .30]) * r, np.array([.2, .34, .12]) * r, 3).at(rz=72 * i) for i in range(5)], lathe([(.26 * r, 0), (.22 * r, .3 * r), (0, .4 * r)], 6).at(rx=90))
