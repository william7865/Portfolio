"""Imperial clouds, one tile that repeats: heights, 8 bits. Args: out"""
import numpy as np, math, sys
W = 512; Q = 2; n = W * Q; S = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
H = np.full((n, n), .16)
def cr(P, k=14):
    P = np.array(P, float); P = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]]); o = []
    for i in range(len(P) - 3):
        a, b, c, d = P[i:i + 4]
        for j in range(k): t = j / k; o.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.array(o + [P[-2]])
def band(P, w, z, lines=1, tip=.25):
    """A rounded ribbon with a line engraved on each side; whatever it covers sinks beside it"""
    global H
    P = cr(P); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]); L /= L[-1]; ww = np.array([w(x) if callable(w) else w for x in L]); m = ww.max() * 1.6 + 6; lo = np.floor(P.min(0) - m).astype(int); hi = np.ceil(P.max(0) + m).astype(int)
    X, Y = np.meshgrid(np.arange(lo[0], hi[0]), np.arange(lo[1], hi[1])); best = np.full(X.shape, 1e9); wd = np.ones(X.shape)
    for i in range(len(P) - 1):
        a, b = P[i], P[i + 1]; d = b - a; t = np.clip(((X - a[0]) * d[0] + (Y - a[1]) * d[1]) / (d @ d + 1e-9), 0, 1); q = np.hypot(X - a[0] - d[0] * t, Y - a[1] - d[1] * t); r = ww[i] + (ww[i + 1] - ww[i]) * t; e = q / r; k = e < best; best = np.where(k, e, best); wd = np.where(k, r, wd)
    e = best; body = z + .30 * np.sqrt(np.clip(1 - e * e, 0, 1)); 
    if lines: body -= .085 * np.exp(-((e - .52) / .13) ** 2) * np.minimum(1, wd / 12)
    ix, iy = X % n, Y % n; cur = H[iy, ix]; sh = 1 - .55 * np.exp(-np.maximum((e - 1) * wd, 0) / 5.); new = np.where(e < 1, np.maximum(body, cur * .0 + body), cur * np.where(e < 1, 1, sh)); H[iy, ix] = new
def volute(c, r, a0, turns, d, k=22): return [(c[0] + r * (1 - .86 * t) * math.cos(a0 + d * turns * 2 * math.pi * t), c[1] + r * (1 - .86 * t) * math.sin(a0 + d * turns * 2 * math.pi * t)) for t in np.linspace(0, 1, k)]
def cloud(x, y, s, f, z, tails=True):
    """Ruyi: one ribbon parts at the crown and curls in on each side; streamers trail below, ending in small curls"""
    T = lambda pts: [(x + f * p[0] * s, y + p[1] * s) for p in pts]; tp = lambda a, b=.35: (lambda t: s * a * (b + (1 - b) * (1 - t) ** .7) + 1.)
    if tails:
        for d, l in ((1, 1.), (-1, .72)):
            e = 1.95 * l; band(T([(d * .1, .50), (d * .60 * l + .1 * d, .72), (d * 1.15 * l, .60), (d * 1.55 * l, .78)] + [(d * (e + p[0]), p[1]) for p in volute((0, .60), .25, math.pi * .55, 1.25, -1, 16)]), tp(.135), z - .09)
            band(T([(d * .55, .30), (d * 1.05 * l, .40), (d * 1.45 * l, .18), (d * 1.95 * l, .30), (d * 2.45 * l, .10)]), lambda t: s * .115 * (1 - t) ** .6 + 1.2, z - .13)
    for d in (-1, 1): band(T([(d * p[0], p[1]) for p in [(0, -.86), (.36, -.84), (.72, -.60), (.90, -.22)] + volute((.47, .03), .44, .0, 1.55, 1, 26)]), lambda t: s * (.165 - .055 * t), z + (.012 if d > 0 else 0))
    band(T([(-.30, -.42), (-.17, -.60), (.17, -.60), (.30, -.42)]), lambda t: s * (.05 + .05 * math.sin(math.pi * t)), z + .02, 0); band(T([(0, -.36), (0, -.20)]), lambda t: s * (.09 - .03 * t), z + .04, 0); band(T([(0, .40), (0, .52)]), s * .10, z + .02, 0)
R_, C_ = 4, 2; ch, cw = n / R_, n / C_
for j in range(R_):
    for i in range(C_):
        X = (i + .5 * (j % 2)) * cw; f = 1 if j % 2 else -1; cloud(X + cw * .52, (j + .22) * ch, ch * .27, -f, .26)
for j in range(R_):
    for i in range(C_): cloud((i + .5 * (j % 2)) * cw + cw * .02, (j + .50) * ch, ch * .425, 1 if j % 2 else -1, .50)
h = H.reshape(W, Q, W, Q).mean((1, 3)); g = (np.clip(h, 0, 1) * 255).round().astype(np.uint8); g.tofile(sys.argv[1]); print(g.min(), g.max(), g.mean())

# The same cloud on its own, on nothing: with its streamers, then the head alone
def alone(w, hgt, s_, cy, tails):
    global H, n
    n = 1024; H = np.zeros((n, n)); cloud(w * Q / 2, cy * Q, s_ * Q, 1, .50, tails); a = H[:hgt * Q, :w * Q]; m = (a > .30).astype(float); f = lambda x: x.reshape(hgt, Q, w, Q).mean((1, 3)); al = f(m); v = np.where(al > .02, f(a * m) / np.maximum(al, .02), .6); return (np.clip(np.stack([v, al], -1), 0, 1) * 255).round().astype(np.uint8)
alone(512, 192, 94, 94, True).tofile(sys.argv[1].replace('clouds', 'cloud')); alone(192, 160, 88, 84, False).tofile(sys.argv[1].replace('clouds', 'curl'))
