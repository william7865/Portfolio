"""Skin of the body, as heights: u around from the belly, v along (tail to head). One tile = pi radii long. Writes raw 8-bit greys."""
import numpy as np, sys
W, H = 1024, 512; Q = 3
S = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
u, v = np.meshgrid((np.arange(W * Q) + .5) / (W * Q), (np.arange(H * Q) + .5) / (H * Q)); v = 1 - v   # first row of the picture = top = v 1
th = (u - np.round(u)) * 360; a = np.abs(th); BEL = 50.
ROWS, N = 18, 26
def scale_field(u, w, rows):
    out = np.full(u.shape, -9.)
    x = -w * rows; row = np.floor(x)
    for k in (0, 1, 2):
        r = row - k; uu = u * N + .5 * (r % 2); du = uu - np.floor(uu) - .5; dv = x - r
        q = np.sqrt((du * 1.86) ** 2 + np.maximum(dv - .62, 0) ** 2); inside = 1 - S(q, .84, .90)
        h = .40 + .30 * dv - .20 * (du * 1.8) ** 2 + .10 * S(q, .60, .76) * (1 - S(q, .78, .86)) + .055 * np.exp(-(du / .05) ** 2) * S(dv, .4, .9) + .022 * np.cos(np.arctan2(du, .4 + dv * .3) * 26) * (1 - S(q, .5, .66))
        out = np.maximum(out, np.where(inside > 0, inside * h, -9))
    return np.maximum(out, 0)
side = scale_field(u, v, ROWS)
x = -(v * 9 - .20 * (a / BEL) ** 2); f = x - np.floor(x); plate = .22 + .46 * f ** .8 * (1 - S(f, .93, 1.)) + .10 * S(f, .70, .80) * (1 - S(f, .84, .94)) - .10 * (a / BEL) ** 2
m = S(a, BEL - 1.2, BEL + 1.2); h = plate * (1 - m) + side * m
h = np.maximum(h, .80 * np.exp(-((a - BEL) / 3.0) ** 2)); h *= 1 - .5 * np.exp(-((a - BEL - 7.5) / 1.6) ** 2)
h = h.reshape(H, Q, W, Q).mean((1, 3)); g = (np.clip(h, 0, 1) * 255).round().astype(np.uint8); print(g.min(), g.max()); g.tofile(sys.argv[1])
