"""Clay: solids that melt into one another, on a grid of distances (three.js axes: x side, y up, z forward).
Everything is symmetrical: only x >= 0 is computed."""
import numpy as np, openvdb as vdb, math

def catmull(pts, n):
    P = np.asarray(pts, float); P = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]]); m = len(P) - 3
    out = []
    for i in range(n + 1):
        s = min(i / n * m, m - 1e-9); k = int(s); t = s - k; a, b, c, d = P[k:k + 4]
        out.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.array(out)

def rot(rx=0, ry=0, rz=0):
    cx, sx, cy, sy, cz, sz = math.cos(rx), math.sin(rx), math.cos(ry), math.sin(ry), math.cos(rz), math.sin(rz)
    return np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]) @ np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]]) @ np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])

class Clay:
    def __init__(s, lo, hi, h, mirror=True):
        s.lo = np.array(lo, float); s.h = h; s.mirror = mirror
        if mirror: s.lo[0] = 0
        s.n = np.ceil((np.array(hi, float) - s.lo) / h).astype(int) + 1
        s.ax = [(s.lo[i] + np.arange(s.n[i]) * h).astype(np.float32) for i in range(3)]
        s.d = np.full(s.n, .6, np.float32)
    def win(s, lo, hi):
        a = np.clip(np.floor((np.array(lo) - s.lo) / s.h).astype(int), 0, s.n); b = np.clip(np.ceil((np.array(hi) - s.lo) / s.h).astype(int) + 1, 0, s.n)
        sl = tuple(slice(int(x), int(y)) for x, y in zip(a, b)); X = s.ax[0][sl[0]][:, None, None]; Y = s.ax[1][sl[1]][None, :, None]; Z = s.ax[2][sl[2]][None, None, :]
        return sl, X, Y, Z
    def ok(s, sl): return all(q.stop > q.start for q in sl)
    @staticmethod
    def smin(a, b, k):
        if k <= 0: return np.minimum(a, b)
        h = np.maximum(k - np.abs(a - b), 0) / k; return np.minimum(a, b) - h * h * h * k / 6
    def _ell(s, c, r, R, pad):
        c = np.array(c, float); r = np.array(r, float); e = np.abs(R) @ r + pad if R is not None else r + pad
        sl, X, Y, Z = s.win(c - e, c + e)
        if not s.ok(sl): return sl, None
        x, y, z = X - c[0], Y - c[1], Z - c[2]
        if R is not None: x, y, z = (R[0, i] * x + R[1, i] * y + R[2, i] * z for i in range(3))
        k0 = np.sqrt((x / r[0]) ** 2 + (y / r[1]) ** 2 + (z / r[2]) ** 2); k1 = np.sqrt((x / r[0] ** 2) ** 2 + (y / r[1] ** 2) ** 2 + (z / r[2] ** 2) ** 2) + 1e-9
        return sl, (k0 * (k0 - 1) / k1).astype(np.float32)
    def _tube(s, pts, rad, n, pad, flat=None):
        """flat = (direction, factor): thinner along that direction"""
        P = catmull(pts, n) if n else np.asarray(pts, float); N = len(P) - 1
        r = np.array([rad(i / N) if callable(rad) else rad for i in range(N + 1)], float); m = r.max() + pad
        if flat is not None: q = np.array(flat[0], float); q /= np.linalg.norm(q); g = 1 / flat[1] - 1
        sl, X, Y, Z = s.win(P.min(0) - m, P.max(0) + m)
        if not s.ok(sl): return sl, None
        out = np.full([q_.stop - q_.start for q_ in sl], 1., np.float32); off = [q_.start for q_ in sl]
        for i in range(N):
            a, b = P[i], P[i + 1]; mm = max(r[i], r[i + 1]) + pad; w, x, y, z = s.win(np.minimum(a, b) - mm, np.maximum(a, b) + mm)
            w = tuple(slice(max(q_.start, t.start), min(q_.stop, t.stop)) for q_, t in zip(w, sl))
            if not s.ok(w): continue
            x = s.ax[0][w[0]][:, None, None] - a[0]; y = s.ax[1][w[1]][None, :, None] - a[1]; z = s.ax[2][w[2]][None, None, :] - a[2]; ba = b - a; L = ba @ ba + 1e-12
            t = np.clip((x * ba[0] + y * ba[1] + z * ba[2]) / L, 0, 1); dx, dy, dz = x - ba[0] * t, y - ba[1] * t, z - ba[2] * t
            if flat is not None: e = (dx * q[0] + dy * q[1] + dz * q[2]) * g; dx, dy, dz = dx + e * q[0], dy + e * q[1], dz + e * q[2]
            dd = np.sqrt(dx * dx + dy * dy + dz * dz) - (r[i] + (r[i + 1] - r[i]) * t); v = tuple(slice(q_.start - o, q_.stop - o) for q_, o in zip(w, off)); np.minimum(out[v], dd, out=out[v])
        return sl, out
    def add(s, sl, d, k):
        if d is not None: s.d[sl] = s.smin(s.d[sl], d, k)
    def sub(s, sl, d, k):
        if d is not None: s.d[sl] = -s.smin(-s.d[sl], d, k)
    def ell(s, c, r, k=.1, R=None): s.add(*s._ell(c, r, R, k + .05), k)
    def cutell(s, c, r, k=.05, R=None): s.sub(*s._ell(c, r, R, k + .05), k)
    def tube(s, pts, rad, k=.06, n=24, flat=None): s.add(*s._tube(pts, rad, n, k + .04, flat), k)
    def cuttube(s, pts, rad, k=.03, n=24, flat=None): s.sub(*s._tube(pts, rad, n, k + .04, flat), k)
    def line(s, pts, width, depth, n=24):
        """depth > 0 engraves, < 0 raises"""
        sl, d = s._tube(pts, 0., n, width * 2.6)
        if d is not None: s.d[sl] += depth * np.exp(-(np.maximum(d, 0) / width) ** 2)
    def warp(s, lo, hi, f):
        """f(X, Y, Z) added to the distances"""
        sl, X, Y, Z = s.win(lo, hi)
        if s.ok(sl): s.d[sl] += f(X, Y, Z).astype(np.float32)
    def onx(s, y, z, x0=None):
        """Where the surface is, coming from the side, at this height and depth"""
        j = int(round((y - s.lo[1]) / s.h)); k = int(round((z - s.lo[2]) / s.h)); r = s.d[:, j, k]; i = np.nonzero(r < 0)[0]
        return float(s.ax[0][i[-1]]) if len(i) else (x0 or 0.)
    def mesh(s, step=1, iso=0.):
        d = s.d[::step, ::step, ::step]; lo = s.lo.copy(); h = s.h * step
        if s.mirror: d = np.concatenate([d[:0:-1], d]); lo[0] = -h * (s.n[0] - 1) // 1 if False else -h * (d.shape[0] // 2)
        w = 3 * h; g = vdb.FloatGrid(w); g.copyFromArray(np.clip(d, -w, w).astype(np.float32), tolerance=0.); g.transform = vdb.createLinearTransform(h)
        p, q = g.convertToQuads(isovalue=iso); p = np.asarray(p, float) + lo; q = np.asarray(q); a, b, c = p[q[:, 0]], p[q[:, 1]], p[q[:, 2]]; return p, q if np.einsum('ij,ij', a, np.cross(b, c)) > 0 else q[:, ::-1]
