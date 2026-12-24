"""What both side rooms are furnished with. `use(room)` first: everything is added to that room"""
from room import *; from kit import *
R = None
def use(room): global R; R = room

# ── Profiles (outward or forward, then up), matter on the right ──
FOOT = [(0, 0), (.06, 0), (.06, .13), (.045, .15), (.045, .165), (.02, .18), (0, .18)]
CASING = [(0, 0), (0, .05), (.012, .062), (.03, .062), (.038, .05), (.10, .05), (.108, .066), (.13, .072), (.15, .066), (.158, .04), (.158, 0)]
BEAD = [(0, 0), (0, .012), (.006, .02), (.014, .02), (.02, .012), (.02, 0)]

def place(m, x, z, ry, y=0., off=0.):
    """Puts something drawn facing z against a wall whose inside looks toward `ry`"""
    return m.at(0, y, off).at(x, 0, z, ry)

LEDGE = .26   # the black step the cloths lie on, as in the great hall
def folds(seed):
    """How far a cloth comes forward along its width, never twice the same; the same for two halves of one cloth"""
    r = random.Random(seed); w = [(k * r.uniform(.88, 1.14), a, r.random() * 6.28) for k, a in ((3.1, .020), (7.4, .034), (12.5, .038), (19., .024), (31., .008))]
    return lambda x: sum(a * np.sin(x * k + p + 1.2 * np.sin(x * k * .31)) for k, a, p in w)

def cloth(L, x, z, ry, top=8.2, seed=1, spread=.34, tie=0, gather=1., off=.10, light=.55, dense=21, y0=LEDGE):
    """Heavy silk from the dark above down to its step, where its foot spreads. `tie` (-1, 1): drawn aside toward that edge by a cord, one breath above the elbow.
    Its picture coordinates say how far each point is from the nearest edge, and from the hem"""
    nu, nv = max(8, round(L * dense)), 46 if tie else 24; s = np.linspace(-.5, .5, nu + 1); bend = 1.15; h = np.concatenate([bend * (1 - np.cos(np.linspace(0, math.pi / 2, 13))), bend + (top - y0 - bend) * np.linspace(0, 1, nv - 11)[1:] ** (1.9 if tie else 1.35)]); a = np.arccos(np.clip(1 - h / bend, 0, 1)); hem = np.concatenate([[0], np.cumsum(np.hypot(np.diff(h), np.diff(spread * (1 - np.sin(a)))))])
    tight = np.exp(-((h - 1.55) / (.50 + 1.0 * (h > 1.55))) ** 2) if tie else h * 0; w = L * (1 - .60 * tight - (.10 * (h < 1.55) if tie else 0)); q = folds(seed)(s * L * gather)[None] * (.62 + .38 * np.clip(h / 1.3, 0, 1))[:, None] * (.66 * w / L if tie else h * 0 + 1)[:, None]   # as shallow as the cloth is narrow: a steeper flank would be seen edge-on, a torn line
    X = s[None] * w[:, None] + tie * (L - w)[:, None] / 2; D = off + (spread * (1 - np.sin(a)))[:, None] + q + .05; Y = np.repeat((y0 + .012 + h)[:, None], nu + 1, 1) + np.clip(q + .05, 0, 1) * np.cos(a)[:, None] * .7
    P = np.stack([X, Y, np.maximum(D, .02)], -1); du, dv = np.gradient(P, axis=1), np.gradient(P, axis=0); n = np.cross(du, dv); n /= np.linalg.norm(n, axis=-1)[..., None] + 1e-9; edge = np.minimum(s + .5, .5 - s) * L; T = np.stack([np.repeat(edge[None], nv + 1, 0), np.repeat(hem[:, None], nu + 1, 1)], -1); from kit import _grid
    m = M(P.reshape(-1, 3), n.reshape(-1, 3), T.reshape(-1, 2), _grid(nv + 1, nu + 1)); i = m.f[0]; m.f = m.f if np.cross(m.p[i[1]] - m.p[i[0]], m.p[i[2]] - m.p[i[0]]) @ m.n[i[0]] > 0 else m.f[:, ::-1]; R.add('cloth', place(m, x, z, ry), light=light)
    if tie:
        cx = tie * L * .30; c = np.linspace(-1, 1, 15); R.add('plain:gold', place(tube(np.column_stack([cx + c * L * .21, y0 + 1.56 + .05 * c ** 2, off + .17 - .10 * c ** 2]), .017, 6), x, z, ry), place(join(lathe([(0, 0), (.03, .01), (.036, .05), (.02, .09), (.016, .10), (.03, .12), (.012, .15), (0, .15)][::1], 10).at(cx, y0 + 1.38, off + .19), lathe([(.030, -.26), (.026, 0), (0, .01)], 10).at(cx, y0 + 1.38, off + .19)), x, z, ry), light=.4)

def step(L, x, z, ry, deep=.62, lamps=True, power=9., gap=0.):
    """The black step along a wall, a thread of gold on its edge, and the lamps nobody sees that light the cloths from their feet"""
    R.add('wood', place(box(L, LEDGE, deep, .012, 'zy').at(0, LEDGE / 2, deep / 2), x, z, ry), light=.8); R.add('plain:gold', place(join(box(L, .012, .010, .002, 'z').at(0, LEDGE - .030, deep + .004), box(L, .008, .010, .002, 'z').at(0, .035, deep + .004)), x, z, ry), light=.4, flat=ry)
    if lamps: a = math.radians(ry); p = lambda d, y: (x + math.sin(a) * d, y, z + math.cos(a) * d); R.lamp('AREA', p(deep + .10, LEDGE + .05), power * (L - gap), (1, .66, .34), (max(.2, L - gap - .3), .10), p(.12, LEDGE + .55), hidden=True)

def lattice_wall(L, x, z, ry, top=6.2, y0=LEDGE, leaves=3):
    """Black leaves as tall as the room, their bars fine enough to let the night in whole"""
    w = L / leaves; wood = [box(L, .10, .14, .008, 'xX').at(0, y0 + .05), box(L, .14, .16, .008, 'xX').at(0, top)]; thin, gold_ = [], []
    for i in range(leaves + 1): wood.append(box(.07, top - y0, .12, .008, 'yY').at(-L / 2 + min(max(i * w, .035), L - .035), (y0 + top) / 2))
    for i in range(leaves):
        cx = -L / 2 + (i + .5) * w; b = w / 2 - .11; k = b * .42; hs = [y0 + .16, y0 + .62, y0 + 1.02, top - 1.5, top - .12]; seg = []
        for d in (-1, 1): seg += [(cx + d * b, hs[0], cx + d * b, hs[-1]), (cx + d * k, hs[1], cx + d * k, hs[-1])]
        for y in hs: seg.append((cx - b, y, cx + b, y))
        for y in np.arange(hs[2] + .55, hs[3] - .2, .78): seg += [(cx + d * k, y, cx + d * b, y) for d in (-1, 1)] + [(cx + d * k, y + .09, cx + d * b, y + .09) for d in (-1, 1)]
        thin.append(bars(seg, .016, .03)); gold_ += [ruyi(.15, fine=.5).at(cx, hs[1] + .15, .02), *[scrolls(b * .8, .16, 1, .010, d).at(cx + d * b * .5, y0 + .39, .02) for d in (-1, 1)]]
    R.add('wood', *[place(m, x, z, ry) for m in wood], light=.6); R.add('wood', *[place(m, x, z, ry) for m in thin], light=.6, flat=ry); R.add('plain:gold', *[place(m, x, z, ry) for m in gold_], light=.4, flat=ry)

def post(x, z, k=.52, top=8.4):
    """Where a bronze column of the great hall stands, smaller: the site puts it there, Blender only keeps its shadow"""
    R.add('wood', lathe([(.66 * k, 0), (.66 * k, .1), (.42 * k, .5 * k), (.38 * k, top)], 18).at(x, 0, z), ghost=True); POSTS.append((x, z, k))
POSTS = []

def wing(w=.62, h=.36):
    """Carved bracket under a beam, by a column (which stands at x = 0): cut-out scrolls in gold on a wooden edge"""
    t = .02; out = [ribbon(bez((.0, -h), (.06, -h * .5), (w * .30, -h * .62), (w * .42, -h * .30), (w * .72, -h * .34), (w, -.02), n=12), .03, .02, 3), ribbon(spiral(w * .19, -h * .36, h * .27, 1.4, 1.2, 1, 14, .15), np.linspace(.034, .02, 14), .026, 3), ribbon(spiral(w * .47, -h * .19, h * .17, 1.3, 2.4, -1, 12, .15), np.linspace(.028, .018, 12), .022, 2), ribbon(spiral(w * .69, -h * .14, h * .10, 1.1, 2., 1, 14, .2), .018, .016, 3), ribbon([(0, 0), (w, 0)], .03, .02, 3), ribbon([(.012, 0), (.012, -h)], .03, .02, 3)]
    return join(*out)

def vase(profile, seg=26): return lathe(profile, seg)
MEIPING = [(0, 0), (.085, 0), (.09, .015), (.085, .05), (.10, .16), (.15, .32), (.175, .44), (.165, .52), (.12, .57), (.055, .595), (.045, .62), (.06, .645), (.055, .65), (.035, .62), (.035, .5)]
YUHU = [(0, 0), (.07, 0), (.075, .02), (.062, .045), (.11, .10), (.135, .18), (.12, .26), (.07, .34), (.038, .42), (.036, .50), (.062, .575), (.058, .58), (.03, .50), (.03, .4)]

def stand(x, z, h=.78, r=.21, ry=0.):
    """A tall pedestal for a vase: waisted top, four curved legs, a ring below"""
    q = [box(r * 2, .035, r * 2, .008).at(0, h - .018), box(r * 1.72, .05, r * 1.72, .006, 'yY').at(0, h - .06), box(r * 1.95, .03, r * 1.95, .008).at(0, h - .1)]
    for a in (0, 90, 180, 270):
        q.append(tube(np.column_stack([bez((r * .86, h - .1), (r * 1.06, h - .24), (r * .70, h * .3), (r * .98, .02), n=9)[:, 0]] * 1 + [bez((r * .86, h - .1), (r * 1.06, h - .24), (r * .70, h * .3), (r * .98, .02), n=9)[:, 1], bez((r * .86, h - .1), (r * 1.06, h - .24), (r * .70, h * .3), (r * .98, .02), n=9)[:, 0]]), np.linspace(.026, .02, 9), 6).at(ry=a)); q.append(box(r * 1.55, .10, .016, .004).at(0, h - .165, r * .86).at(ry=a)); q.append(box(r * 1.5, .022, .022, .004).at(0, h * .26, r * .74).at(ry=a))
    q.append(box(r * 2.1, .03, r * 2.1, .008).at(0, .015)); R.add('wood', join(*q).at(x, 0, z, ry), light=.8); R.add('plain:gold', *[join(scrolls(r * 1.3, .07, 1, .010)).at(0, h - .165, r * .86 + .009).at(ry=a).at(x, 0, z, ry) for a in (0, 90, 180, 270)], light=.3)
    return h

def flowers(x, y, z, h, seed, ry=0., n=70):
    b, p, c = plum(h, seed, n); go = lambda m: m.at(x, y, z, ry); k = len(p.f) // 50 * 25; [R.add(w, go(m), light=.3, flat=FACE.get(seed, 90)) for w, m in (('plain:bark', b), ('plain:petal', M(p.p, p.n, p.t, p.f[:k])), ('plain:petal2', M(p.p, p.n, p.t, p.f[k:])), ('plain:heart', c))]
FACE = {5: 0, 8: 0}   # the branches seen from the south; the others are seen from the east

FLAMES, SMOKE = [], []
BURNER = [(0, .20), (.13, .20), (.20, .25), (.215, .33), (.185, .40), (.165, .42), (.20, .44), (.20, .46), (.165, .46), (.155, .43)]
def burner(x, y, z, k=1., ry=0.):
    """Bronze incense burner on three feet, with its pierced lid"""
    q = [lathe(BURNER, 28), lathe([(.17, .455), (.16, .50), (.10, .57), (.05, .60), (.045, .62), (.06, .645), (.03, .69), (0, .70)], 28)]
    for a in (60, 180, 300): q.append(tube([(0, .24, .13), (0, .18, .19), (0, .10, .185), (0, .03, .17), (0, 0, .20)], [.05, .045, .03, .026, .034], 7).at(ry=a))
    for d in (-1, 1): c = through([(d * .20, .40, 0, .022), (d * .27, .44, 0, .020), (d * .285, .53, 0, .018), (d * .25, .58, 0, .016), (d * .215, .55, 0, .014)], 18); q.append(tube(c[:, :3], c[:, 3], 8))
    R.add('plain:bronze', join(*q).at(x, y, z, ry, k)); R.add('plain:oldgold', join(*[lathe([(r, h_), (r + .008, h_ + .006), (r, h_ + .012)], 28) for r, h_ in ((.213, .30), (.213, .345), (.172, .465))], *[ruyi(.10, fine=.6).at(0, .345, .205).at(ry=a) for a in range(0, 360, 45)]).at(x, y, z, ry, k), light=.6); SMOKE.append((x, y + .72 * k, z, k))

def candle(x, y, z, h=.34, k=1.):
    """Bronze candlestick with a red candle"""
    R.add('plain:oldgold', lathe([(.075, 0), (.078, .012), (.05, .03), (.018, .055), (.016, .10), (.03, .12), (.016, .14), (.016, .19), (.058, .215), (.06, .225), (0, .225)], 18).at(x, y, z, k=k), light=.6); R.add('plain:wax', lathe([(.021, .22), (.019, .22 + h * .6), (.012, .225 + h * .6), (0, .222 + h * .6)], 10).at(x, y, z, k=k), light=.6); FLAMES.append((x, y + (.235 + h * .6) * k, z)); R.lamp('POINT', (x, y + (.29 + h * .6) * k, z), 22, (1, .52, .2), .025)

def table(i, ry, x, z):
    """Altar table under a painting"""
    R.add('props', TABLE.at(k=1.28).at(x, 0, z, ry)); return .66 * 1.28


TABLE = prop('chinese_console_table', .38); BLUE = prop('antique_ceramic_vase_01', .16)
for m in (TABLE, BLUE): lo, hi = m.p.min(0), m.p.max(0); m.p -= [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2]
