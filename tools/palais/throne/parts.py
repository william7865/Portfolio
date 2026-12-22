"""The dragon's parts, sculpted. Head: looks along +z, y up, neck of radius .52 leaving at z = -1.1."""
import numpy as np, math
from clay import Clay, catmull, rot
S = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def lock(pts, w, th, side, n=48, m=28, grooves=3, deep=.22, belly=.28, tipw=0.):
    """A flame of hair or fire: wide, thin, grooved lengthwise, ending in a point."""
    P = catmull(pts, n); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; side = np.array(side, float); V, F = [], []
    for i in range(n + 1):
        t = i / n; s = side - T[i] * (side @ T[i]); s /= np.linalg.norm(s) + 1e-9; u = np.cross(T[i], s); side = s
        k = (S(t, -.12, belly) if t < belly else (1 - ((t - belly) / (1 - belly)) ** 1.6)) ** .9 if t < 1 else 0; k = max(k, tipw)
        for j in range(m):
            a = 2 * math.pi * j / m; g = 1 + deep * (abs(math.cos(a * grooves / 1. * .5 + math.pi / 2)) ** .7 - .75) * min(1, 4 * t) if grooves else 1
            x = math.cos(a) * w * k; y = math.sin(a) * th * (.25 + .75 * k) * k ** .35 * (1 + deep * 2.2 * (abs(math.sin(math.cos(a) * math.pi * grooves / 2)) - .6)) if grooves else math.sin(a) * th * (.25 + .75 * k) * k ** .35
            V.append(P[i] + s * x + u * y)
        if i: F += [((i - 1) * m + j, (i - 1) * m + (j + 1) % m, i * m + (j + 1) % m, i * m + j) for j in range(m)]
    V += [P[0], P[-1]]; a, b = len(V) - 2, len(V) - 1
    F += [(a, (j + 1) % m, j, j) for j in range(m)] + [(b, n * m + j, n * m + (j + 1) % m, n * m + (j + 1) % m) for j in range(m)]
    V, F = np.array(V), np.array(F); a, b, c = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]; o = V.mean(0)
    return V, F if np.einsum('ij,ij', a - o, np.cross(b - o, c - o)) > 0 else F[:, ::-1]
def strip(v, m):
    """Unwraps a lock (or anything made of rings of m points): one rectangle, true to size. Four corners per face."""
    n = (len(v) - 2) // m - 1; R = v[:(n + 1) * m].reshape(n + 1, m, 3); per = np.linalg.norm(R - np.roll(R, 1, 1), axis=2).sum(1).max() * .8; C = R.mean(1); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))])
    def uv(f):
        out = np.zeros((len(f), 4, 2)); ring, col = np.minimum(f // m, n), f % m; cap0, cap1 = f == len(v) - 2, f == len(v) - 1; ring[cap0] = 0; ring[cap1] = n
        real = ~(cap0 | cap1); lo = np.where(real, col, 99).min(1); hi = np.where(real, col, -1).max(1); wrap = (hi - lo) > 1; c = np.where(wrap[:, None] & (col == 0), m, col).astype(float); mid = np.where(real, c, 0).sum(1) / real.sum(1)
        c = np.where(real, c, mid[:, None]); out[..., 0] = c / m * per; out[..., 1] = L[ring]; out[..., 1] += np.where(cap1, per * .06, 0) - np.where(cap0, per * .06, 0); return out
    return uv
def tri(F):
    F = np.asarray(F); a = F[:, [0, 1, 2]]; b = F[:, [0, 2, 3]]; T = np.concatenate([a, b]); return T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]
def join(items):
    V, F, o = [], [], 0
    for v, f in items: V.append(v); F.append(np.asarray(f) + o); o += len(v)
    return np.concatenate(V), np.concatenate(F)
def both(items):
    out = []
    for v, f in items: out += [(v, f), (v * np.array([-1, 1, 1]), np.asarray(f)[:, ::-1])]
    return out

EYE = np.array([.405, .50, .60]); EYE_R = .155
def head_core(h=.012):
    c = Clay((0, -1.45, -1.45), (1.12, 2.05, 2.15), h)
    # neck, skull, cheeks
    c.tube([(0, -.10, -1.42), (0, -.02, -.9), (0, .10, -.3)], lambda t: .50 + .06 * t, .1)
    c.ell((0, .30, -.12), (.56, .46, .66), .2)
    c.ell((.40, .08, .10), (.27, .33, .42), .16)
    c.ell((0, .66, .10), (.24, .16, .40), .14)
    # muzzle: a square box of bone, low bridge, then the bulb of the nose
    c.tube([(.17, .20, .25), (.19, .20, .9), (.165, .235, 1.45)], lambda t: .25 - .035 * t, .16)
    c.tube([(0, .52, .30), (0, .46, .80), (0, .47, 1.40)], lambda t: .155 - .015 * t, .14)
    c.ell((0, .50, 1.60), (.215, .185, .20), .08)
    c.ell((.205, .435, 1.62), (.165, .15, .185), .05, rot(0, .35, -.25))
    c.cutell((.215, .425, 1.775), (.072, .055, .13), .05, rot(-.25, .30, .35))
    # the curl of the nostril, like a cloud head
    a = np.linspace(0, 1, 26); c.tube([(.235 + .125 * (1 - .55 * t) * math.cos(-1.1 + 5.0 * t), .435 + .115 * (1 - .55 * t) * math.sin(-1.1 + 5.0 * t), 1.735 - .05 * math.cos(-1.1 + 5. * t) - .02 * t) for t in a], lambda t: .034 * (1 - .35 * t), .022, 40)
    # upper lip: thick, wavy, turned up at the front
    lip = [(.52, -.20, .02), (.505, -.045, .30), (.455, .045, .62), (.425, .01, .92), (.395, .075, 1.22), (.33, .115, 1.50), (.19, .20, 1.72), (0, .235, 1.80)]
    c.tube(lip, lambda t: .062 + .022 * math.sin(math.pi * min(1, t * 1.05)), .07, 44)
    # jaws apart: hollow, then the lower jaw
    c.cutell((0, -.13, .92), (.33, .20, .92), .07, rot(-.06))
    c.cutell((0, -.30, 1.0), (.42, .20, .95), .05, rot(.16))
    J = [(.30, -.30, .05), (.29, -.47, .45), (.25, -.60, .85), (.185, -.66, 1.18), (.07, -.645, 1.36)]
    c.tube(J, lambda t: .150 - .035 * t, .10)
    c.ell((0, -.62, .72), (.24, .085, .62), .12, rot(.27))
    c.cutell((0, -.40, .82), (.185, .13, .56), .06, rot(.27))
    c.tube([(.40, -.27, .12), (.375, -.37, .45), (.325, -.475, .82), (.245, -.535, 1.14), (.10, -.52, 1.37), (0, -.505, 1.40)], .048, .05, 40)
    c.ell((0, -.70, 1.28), (.13, .11, .13), .08)
    # muscle at the corner of the mouth
    c.ell((.47, -.18, .10), (.15, .22, .22), .1)
    # eyes: socket, lids, brow
    c.cutell(EYE + (.02, 0, .05), (.17, .165, .17), .05)
    e = lambda a, r=1.0, up=0: EYE + np.array([.60 * r * .175 * math.cos(a) + .045 * r * math.sin(a) * 0, r * .165 * math.sin(a) + up, -.80 * r * .175 * math.cos(a)]) + np.array([.80, .10, .60]) * .085
    c.tube([e(x, 1.04, .012) for x in np.linspace(-.25, math.pi + .25, 12)], .044, .03, 30)
    c.tube([e(x, 1.04, -.008) for x in np.linspace(math.pi - .1, 2 * math.pi + .1, 12)], .032, .03, 30)
    c.tube([(.13, .60, .92), (.22, .73, .80), (.38, .77, .68), (.55, .72, .47), (.66, .60, .22)], lambda t: .062 + .045 * math.sin(math.pi * t), .06, 30)
    c.tube([(.10, .63, .86), (.13, .76, .60), (.19, .84, .30), (.24, .86, .02)], lambda t: .05 + .02 * math.sin(math.pi * t), .06, 24)
    # horns and ears
    c.tube([(.23, .70, .02), (.33, .98, -.14), (.50, 1.20, -.42), (.62, 1.36, -.78), (.64, 1.62, -1.08), (.60, 1.96, -1.22)], lambda t: .150 * (1 - t) ** .7 + .012, .10, 44)
    c.tube([(.55, 1.26, -.54), (.76, 1.42, -.56), (.90, 1.64, -.62), (.93, 1.88, -.74)], lambda t: .095 * (1 - t) ** .75 + .008, .06, 26)
    c.tube([(.46, 1.17, -.38), (.42, 1.38, -.30), (.44, 1.58, -.32)], lambda t: .070 * (1 - t) ** .75 + .006, .05, 18)
    c.ell((.80, .58, -.34), (.30, .155, .085), .05, rot(.05, .62, .30)); c.cutell((.835, .595, -.265), (.235, .098, .075), .04, rot(.05, .62, .30))
    # eyelids: the upper one falls toward the nose, which gives the glare
    def lids(X, Y, Z):
        x, y, z = X - EYE[0], Y - EYE[1], Z - EYE[2]; q = np.sqrt(x * x + y * y + z * z); shell = np.abs(q - EYE_R * 1.10) - .024
        up = np.maximum(shell, .098 - (y * .92 + z * .30 - x * .12)); lo = np.maximum(shell, .118 + (y * .97 - x * .1)); return up, lo
    sl, X, Y, Z = c.win(EYE - .32, EYE + .32); up, lo = lids(X, Y, Z); c.d[sl] = c.smin(c.smin(c.d[sl], up.astype(np.float32), .035), lo.astype(np.float32), .035)
    # spikes of the jaw, sweeping back
    for y, z, l, dy in ((-.02, -.12, .50, .10), (-.20, -.08, .56, -.10), (-.36, .02, .46, -.26)):
        c.tube([(.46, y, z), (.66, y + dy * .4, z - l * .35), (.80, y + dy, z - l * .8), (.80, y + dy * 1.1, z - l * 1.15)], lambda t: .105 * (1 - t) ** .8 + .006, .06, 24, ((.3, 1, 0), .5))
    # ── engraving ──
    for i in range(6):   # folds across the bridge
        z = .74 + i * .125; c.line([(-.02, .655 - .012 * i, z + .02), (.10, .63 - .012 * i, z), (.22, .55 - .012 * i, z - .05), (.33, .42 - .01 * i, z - .09)], .020, .030)
    for i in range(4):   # folds of the lip
        z = .45 + i * .24; c.line([(.49 - .02 * i, .13 + .01 * i, z), (.43 - .012 * i, .26 + .01 * i, z + .10), (.34, .36, z + .13)], .018, .026)
    for i in range(3): c.line([(.30 + .02 * i, .70 + .035 * i, .84 - .03 * i), (.45, .84 + .02 * i, .62 - .06 * i), (.62, .74 + .03 * i, .36 - .06 * i)], .014, .020)
    for i in range(3): c.line([(.58, .40 - .07 * i, .66 - .02 * i), (.60, .33 - .08 * i, .45 - .04 * i), (.62, .36 - .09 * i, .22 - .06 * i)], .016, .022)
    def rings(X, Y, Z):   # horns: rings at the root, grooves above
        along = (Y - .72) * .55 - (Z + .02) * .83; m = S(Y - .45 * -Z, .78, .92) * S(along, .06, .16); return m * (.010 * np.sin(along * 46) * (1 - S(along, .35, .9)) + .007 * np.sin(np.arctan2(X - .42, Y + Z * .4 - .95) * 9))
    c.warp((0, .8, -1.45), (1.1, 2.05, .06), rings)
    # the whorl of the cheek, and small scales around it
    cy, cz = .10, .16
    sp = [(cy + (.20 * (1 - t) + .018) * math.sin(4.0 + 9.2 * t), cz + (.22 * (1 - t) + .018) * math.cos(4.0 + 9.2 * t)) for t in np.linspace(0, 1, 34)]
    c.line([(c.onx(y, z, .6), y, z) for y, z in sp], .026, -.030, 70)
    for k in range(3):
        fl = [(cy - .20 - .035 * k + .10 * t * t - .04 * k * t, cz + .10 - .42 * t - .03 * k) for t in np.linspace(0, 1, 9)]; c.line([(c.onx(y, z, .5), y, z) for y, z in fl], .020, -.022, 20)
    def small(X, Y, Z):
        p = .066; v = (-Z * .94 + Y * .2) / p; w = (Y * .94 + Z * .2) / (p * 1.08); row = np.floor(v); out = np.full(np.broadcast(X, Y, Z).shape, -9., np.float32)
        for k in (0, 1, 2):
            r_ = row - k; u = w + .5 * (r_ % 2); du = u - np.floor(u) - .5; dv = v - r_; q = np.sqrt((du * 1.75) ** 2 + np.maximum(dv - .55, 0) ** 2); out = np.maximum(out, (1 - S(q, .78, .92)) * (.35 + .32 * dv))
        e = np.sqrt(((Y - cy) / .26) ** 2 + ((Z - cz) / .27) ** 2); m = S(e, 1., 1.15) * (1 - S(Z, .30, .50)) * S(Z, -.34, -.22) * S(X, .30, .42) * S(Y, -.36, -.26) * (1 - S(Y, .34, .46)); return -.030 * m * out
    c.warp((.25, -.45, -.4), (.95, .55, .55), small)
    def scales(X, Y, Z):   # neck and cheeks: overlapping scales
        p = .115; ang = np.arctan2(X, -(Y - .1)) * .56; best = 0
        v = -Z / p; row = np.floor(v); out = np.full(np.broadcast(X, Y, Z).shape, -9., np.float32)
        for k in (0, 1, 2):
            r = row - k; u = ang / (p * 1.05) + .5 * (r % 2); du = u - np.floor(u) - .5; dv = v - r; q = np.sqrt((du * 1.75) ** 2 + (np.maximum(dv - .55, 0) * 1.0) ** 2); hgt = (1 - S(q, .78, .92)) * (.35 + .32 * dv) - .10 * np.abs(du) ; out = np.maximum(out, hgt)
        m = (1 - S(Z, -.42, -.22)) * S(np.sqrt(X * X + (Y - .05) ** 2), .3, .4) * (1 - S(np.sqrt(X * X + (Y - .05) ** 2), .60, .68)); return -.036 * m * out
    c.warp((0, -.75, -1.45), (.75, .75, -.15), scales)
    return c

def head_soft(n=48, m=28, g=3):
    """Flames of the brow, beard, mane. One side only (x > 0), and the middle ones apart."""
    side, mid = [], []
    L = lambda pts, w, th, s, **k: lock(pts, w, th, s, n, m, g, **k)
    # brows
    for i, (l, y, sp) in enumerate(((.62, .30, .20), (.56, .44, .08), (.44, .52, -.02))):
        side.append(L([(.44 - .06 * i, .76 + .03 * i, .62 - .10 * i), (.60 + sp * .3, .86 + y * .35, .42 - .1 * i), (.72 + sp, .84 + y * .7, .16 - l * .3), (.80 + sp, .92 + y, -l * .55)], .085, .040, (.2, .6, .5)))
    # mane: two rows sweeping back from cheek and nape
    for i in range(7):
        a = .30 + i * .36; x, y = math.sin(a), math.cos(a); r = .50; l = 1.25 - .06 * i
        side.append(L([(x * r, y * r + .10, -.42), (x * .86, y * .80 + .12, -.80), (x * 1.02, y * .92 + .26, -1.15 - .1 * l), (x * 1.00, y * .90 + .16, -1.45 - .25 * l), (x * 1.22, y * 1.05 + .34, -1.55 - .55 * l)], .155, .062, (y, -x, 0)))
    for i in range(6):
        a = .52 + i * .38; x, y = math.sin(a), math.cos(a); r = .55
        side.append(L([(x * r, y * r + .06, -.22), (x * .98, y * .92 + .04, -.52), (x * 1.20, y * 1.10 + .16, -.86), (x * 1.16, y * 1.08 + .06, -1.18), (x * 1.38, y * 1.24 + .20, -1.48)], .125, .055, (y, -x, 0)))
    # beard: flames under the chin, curling forward
    for i in range(3):
        d = i - 1; mid_ = []
    for x0, z0, l, w in ((.13, 1.12, .80, .085), (.21, .86, .72, .085), (.25, .55, .62, .08)):
        side.append(L([(x0, -.70 + (1.12 - z0) * .22, z0), (x0 * 1.5, -.92 + (1.12 - z0) * .15, z0 + .10), (x0 * 1.75, -1.08, z0 - .06), (x0 * 1.7, -1.08 - l * .28, z0 - .28), (x0 * 2.1, -1.12 - l * .52, z0 - .30)], w, .042, (0, .2, 1)))
    mid.append(L([(0, -.74, 1.28), (0, -.96, 1.42), (0, -1.16, 1.28), (0, -1.38, 1.08), (0, -1.66, 1.12)], .10, .05, (1, 0, 0)))
    # moustache curls and the two long whiskers
    side.append(L([(.36, .30, 1.62), (.56, .36, 1.74), (.72, .28, 1.60), (.80, .40, 1.40), (.92, .54, 1.36)], .050, .032, (0, 1, 0)))
    side.append(L([(.34, .22, 1.66), (.66, .06, 1.92), (1.04, .10, 1.86), (1.34, .34, 1.50), (1.56, .32, 1.02), (1.86, .10, .62), (2.20, .22, .22), (2.42, .46, -.02)], .046, .036, (0, 1, 0), belly=.08))
    # crest between the horns
    for z, l in ((.36, .30), (.12, .38), (-.14, .46), (-.40, .50)):
        mid.append(L([(0, .74 - max(0, -z) * .1, z + .1), (0, .92, z - .02), (0, .90 + l * .5, z - .22), (0, .92 + l * .85, z - .46)], .12, .042, (0, .55, .8)))
    return side, mid

def cone(base, tip, r, bend=(0, 0, 0), n=10, m=12):
    b, t = np.array(base, float), np.array(tip, float); P = [b, (b + t) / 2 + np.array(bend), t]; return lock(P, r, r, (1, 0, .01), n, m, 0, belly=.05)
def teeth(n=10, m=12):
    out = [cone((.285, .06, 1.44), (.30, -.30, 1.50), .062, (.02, 0, .03), n, m), cone((.20, -.53, 1.20), (.235, -.20, 1.25), .052, (.02, 0, .03), n, m)]
    for i, z in enumerate((1.20, 1.03, .87, .72, .58)): out.append(cone((.335 + .012 * i, .00, z), (.33 + .012 * i, -.13 + .008 * i, z + .01), .040, (0, 0, 0), max(4, n // 2), m))
    for i, z in enumerate((1.00, .85, .70, .56)): out.append(cone((.255 + .022 * i, -.52 + .045 * i, z), (.262 + .022 * i, -.385 + .040 * i, z + .01), .036, (0, 0, 0), max(4, n // 2), m))
    for x in (.05, .15): out.append(cone((x, .13, 1.66 - x * .3), (x, .015, 1.67 - x * .3), .038, (0, 0, 0), max(4, n // 2), m)); out.append(cone((x, -.50, 1.35 - x * .4), (x, -.385, 1.36 - x * .4), .036, (0, 0, 0), max(4, n // 2), m))
    return out
def tongue(n=30, m=20):
    return lock([(0, -.40, .30), (0, -.42, .75), (0, -.36, 1.12), (0, -.27, 1.42), (0, -.33, 1.66), (0, -.22, 1.84)], .15, .045, (1, 0, 0), n, m, 0, belly=.45)
def ball(c, r, n=24, m=36):
    V = [np.array(c) + r * np.array([math.sin(math.pi * i / n) * math.cos(2 * math.pi * j / m), math.cos(math.pi * i / n), math.sin(math.pi * i / n) * math.sin(2 * math.pi * j / m)]) for i in range(n + 1) for j in range(m)]
    return np.array(V), np.array([(i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j) for i in range(n) for j in range(m)])[:, ::-1]

# ── The leg: hip at the origin, reaching out along +x, back of the hand up, toes toward +z. Body radius = 1.
ARM = [(.05, 0, .05), (.75, .16, -.38), (1.32, .20, -.72), (1.66, .16, -.22), (1.96, .02, .52), (2.08, -.04, .90)]
def limb_scales(c, pts, rad, p, depth, lo=.0, hi=1., n=40):
    P = catmull(pts, n); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]); m = max(rad(i / n) for i in range(n + 1)) + .15
    sl, X, Y, Z = c.win(P.min(0) - m, P.max(0) + m); shp = np.broadcast(X, Y, Z).shape; best = np.full(shp, 9., np.float32); s_ = np.zeros(shp, np.float32); ang = np.zeros(shp, np.float32); rr = np.zeros(shp, np.float32); up = np.array([0, 1., 0])
    for i in range(n):
        a, b = P[i], P[i + 1]; ba = b - a; l = np.linalg.norm(ba); T = ba / l; U = up - T * (up @ T); U /= np.linalg.norm(U); W = np.cross(T, U); x, y, z = X - a[0], Y - a[1], Z - a[2]
        t = np.clip((x * T[0] + y * T[1] + z * T[2]) / l, 0, 1); dx, dy, dz = x - ba[0] * t, y - ba[1] * t, z - ba[2] * t; q = np.sqrt(dx * dx + dy * dy + dz * dz); w = q < best
        best = np.where(w, q, best); s_ = np.where(w, L[i] + t * l, s_); ang = np.where(w, np.arctan2(dx * W[0] + dy * W[1] + dz * W[2], dx * U[0] + dy * U[1] + dz * U[2]), ang); rr = np.where(w, rad((i + .5) / n), rr)
    N = np.maximum(6, np.round(2 * math.pi * rr.mean() / (p * 1.05))); v = s_ / p; row = np.floor(v); out = np.full(shp, -9., np.float32)
    for k in (0, 1, 2):
        r_ = row - k; u = ang / (2 * math.pi) * N + .5 * (r_ % 2); du = u - np.floor(u) - .5; dv = v - r_; q = np.sqrt((du * 1.75) ** 2 + np.maximum(dv - .55, 0) ** 2); out = np.maximum(out, (1 - S(q, .78, .92)) * (.35 + .32 * dv))
    e = s_ / L[-1]; m = S(e, lo, lo + .08) * (1 - S(e, hi - .08, hi)) * (1 - S(np.abs(best - rr), .10, .18)) * S(np.cos(ang), -.55, -.15); c.d[sl] += (-depth * m * out).astype(np.float32)
def leg_core(h=.02):
    c = Clay((-1.1, -1.3, -1.6), (3.5, 1.2, 2.6), h, mirror=False); arm = lambda t: .60 - .16 * t - .06 * math.sin(math.pi * 2 * t) * (t > .5) - .10 * S(np.float64(t), .6, 1) + .02
    c.ell((-.05, -.02, .05), (.62, .74, .98), .2); c.tube(ARM[:3], lambda t: .64 - .24 * t, .22); c.tube(ARM[2:], lambda t: .40 + .045 * math.sin(math.pi * min(1, t * 1.6)) - .16 * t, .12, 24)
    c.ell((1.34, .24, -.80), (.24, .22, .26), .12)
    palm = np.array([2.12, -.04, 1.02]); c.ell(palm, (.36, .19, .34), .12)
    for i, a in enumerate((-.92, -.32, .28, .88)):
        D = np.array([math.sin(a + .28), 0, math.cos(a + .28)]); l = (.92, 1.06, 1.04, .90)[i]; q = lambda s, y: palm + D * s * l + np.array([0, y, 0])
        c.tube([q(.10, .02), q(.42, .17), q(.72, .08), q(.95, -.12)], lambda t: .150 - .035 * t + .022 * math.cos(t * math.pi * 4), .07, 24)
        c.ell(q(.95, -.10), (.125, .125, .125), .05); c.tube([q(.93, -.06), q(1.16, -.06), q(1.36, -.24), q(1.42, -.50)], lambda t: .098 * (1 - t) ** .65 + .006, .015, 22)
        c.line([q(1.02, -.0), q(1.06, -.10), q(1.05, -.20)], .02, .02)
        for s in (.34, .50, .66): X_ = np.cross(D, (0, 1, 0)); c.line([q(s, .30) + X_ * .12, q(s, .32), q(s, .30) - X_ * .12], .030, .035)
    D = np.array([-.80, 0, -.30]); D /= np.linalg.norm(D); q = lambda s, y: palm + D * s + np.array([0, y, .05])
    c.tube([q(.12, -.02), q(.40, .08), q(.66, -.10)], lambda t: .14 - .02 * t, .06, 18); c.tube([q(.62, -.05), q(.84, -.06), q(1.02, -.24), q(1.06, -.46)], lambda t: .092 * (1 - t) ** .65 + .006, .015, 20)
    limb_scales(c, ARM, lambda t: .60 - .24 * t, .17, .070, .10, .97)
    return c
def leg_soft(n=48, m=28, g=3):
    out = []; L = lambda pts, w, th, s, **k: lock(pts, w, th, s, n, m, g, **k)
    for i, (dy, dx, l) in enumerate(((.20, .10, 1.55), (.02, .26, 1.75), (-.16, .06, 1.35), (.34, -.12, 1.15))):   # elbow flames
        out.append(L([(1.34 + dx * .4, .20 + dy, -.72), (1.46 + dx, .24 + dy * 1.7, -1.05), (1.42 + dx * 1.6, .16 + dy * 2.2, -.80 - l * .5), (1.62 + dx * 1.9, .30 + dy * 2.6, -.80 - l * .85)], .20, .085, (.3, 1, 0)))
    for i, (y, l) in enumerate(((.42, 1.25), (.10, 1.45), (-.24, 1.25))):   # flames of the shoulder, lying back along the body
        out.append(L([(.30, y, .62), (.56, y * 1.15 + .06, .12), (.44, y * 1.3 - .04, -.40), (.34, y * 1.45 + .10, -.40 - l * .55), (.22, y * 1.5 + .04, -.42 - l * .95)], .22, .10, (0, 1, 0)))
    return out
def tail(n=48, m=28, g=3):
    """Flames of the tail: root at the origin, streaming toward -z"""
    out = []
    for a, l, w in ((0, 3.9, .30), (.42, 3.3, .27), (-.42, 3.3, .27), (.85, 2.5, .24), (-.85, 2.5, .24), (1.3, 1.6, .20), (-1.3, 1.6, .20)):
        for s in ((0,) if abs(a) < .1 else (.16, -.16) if abs(a) < .5 else (0,)):
            y, z = math.sin(a), -math.cos(a); k = 1 if a >= 0 else -1
            out.append(lock([(s * .4, 0, .15), (s, y * l * .22 + .05 * k, z * l * .25), (s * 1.6, y * l * .42 + .22 * k, z * l * .5), (s * 1.8, y * l * .55 + .02 * k, z * l * .78), (s * 2.2, y * l * .80 + .22 * k, z * l)], w, .11, (0, 1, .02), n, m, g))
    return out
def fin(n=36, m=20, g=3):
    """One flame of the crest: root at the origin, y up, leaning toward -z"""
    return [lock([(0, -.30, .30), (0, .22, .16), (0, .55, -.22), (0, .98, -.48)], .34, .10, (0, .5, .9), n, m, g, belly=.2)]
