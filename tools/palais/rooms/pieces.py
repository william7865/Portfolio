"""What both side rooms are furnished with. `use(room)` first: everything is added to that room"""
from room import *; from kit import *
R = None
def use(room): global R; R = room

# ── Profiles (outward or forward, then up), matter on the right ──
CAP = [(0, 0), (.05, 0), (.075, .02), (.075, .045), (.055, .06), (.035, .066), (.035, .09), (0, .09)]
FOOT = [(0, 0), (.06, 0), (.06, .13), (.045, .15), (.045, .165), (.02, .18), (0, .18)]
CASING = [(0, 0), (0, .05), (.012, .062), (.03, .062), (.038, .05), (.10, .05), (.108, .066), (.13, .072), (.15, .066), (.158, .04), (.158, 0)]
BEAD = [(0, 0), (0, .012), (.006, .02), (.014, .02), (.02, .012), (.02, 0)]

def place(m, x, z, ry, y=0., off=0.):
    """Puts something drawn facing z against a wall whose inside looks toward `ry`"""
    return m.at(0, y, off).at(x, 0, z, ry)

def dado(L, x, z, ry, panels=None, rich=True):
    """Panelled wood up to the elbow: frame, sunk field, raised heart, gold thread"""
    n = panels or max(1, round(L / 1.12)); w = L / n; hp = .60; out = [plate(L, .98).at(0, .49, .006)]
    out += [rail(L, FOOT), rail(L, CAP).at(0, .90)]; gold_ = [rail(L, [(0, 0), (.012, 0), (.02, .008), (.012, .016), (0, .016)]).at(0, .862, .012)]
    for i in range(n + 1): out.append(box(.10, .70, .03, .006, 'zyY').at(-L / 2 + min(max(i * w, .05), L - .05), .52, .015))
    for y in (.2, .845): out.append(box(L, .07, .028, .006, 'zxX').at(0, y, .014))
    for i in range(n):
        x_ = -L / 2 + (i + .5) * w; pw, ph = w - .30, hp - .14; out.append(frame(pw, ph, [(0, .022), (-.0, .022), (.03, .008), (.055, .004), (.06, 0)][::1]).at(x_, .52)); out.append(plate(pw, ph).at(x_, .52, .022)); gold_.append(frame(pw - .05, ph - .05, [(0, 0), (.003, .006), (.009, .006), (.012, 0)]).at(x_, .52, .022))
        if rich: gold_.append(join(*[scrolls(pw * .30, ph * .62, 1, .013, d).at(d * pw * .26, 0) for d in (-1, 1)], ruyi(.17, fine=.55).at(0, -.10)).at(x_, .52, .022))
    R.add('wood', *[place(m, x, z, ry) for m in out]); R.add('plain:gold', *[place(m, x, z, ry) for m in gold_], light=.4, flat=ry)

def silk(L, x, z, ry, y0=.99, y1=4.42):
    """The silk above, stretched in a gilt frame"""
    h = y1 - y0; R.add('silk', place(plate(L, h).at(0, (y0 + y1) / 2, .002), x, z, ry)); R.add('wood', place(frame(L - .30, h - .30, [(0, 0), (0, .02), (.015, .03), (.05, .034), (.07, .045), (.10, .045), (.12, .03), (.15, .03), (.15, 0)]).at(0, (y0 + y1) / 2), x, z, ry)); R.add('plain:gold', place(join(frame(L - .33, h - .33, BEAD), frame(L - .50, h - .50, [(0, 0), (.002, .007), (.008, .007), (.01, 0)])).at(0, (y0 + y1) / 2, .003), x, z, ry), light=.3, flat=ry)

def column(x, z, r=.17):
    R.add('plain:stone', lathe([(r + .13, 0), (r + .14, .05), (r + .13, .10), (r + .07, .12), (r + .10, .17), (r + .09, .23), (r + .02, .27), (r, .27)], 18).at(x, 0, z)); R.add('wood', lathe([(r, .26), (r * .96, 4.8)], 18).uv(1, 1).at(x, 0, z))
    R.add('plain:gold', *[lathe([(r + a, y), (r + a + .018, y + .01), (r + a + .018, y + .03), (r + a, y + .04)], 18).at(x, 0, z) for y, a in ((.30, 0), (.62, 0), (3.98, -.004), (4.38, -.005))], light=.5); R.add('chased', lathe([(r + .006, .34), (r + .006, .62)], 18).at(x, 0, z), lathe([(r + .002, 4.02), (r + .002, 4.38)], 18).at(x, 0, z), light=.6)

def painted(L, h, d, omit=''):
    """A beam wearing its whole painted pattern, as many times as it takes"""
    m = box(L, h, d, .008, omit, 'x'); n = max(1, round(L / (h * 6))); m.t = np.column_stack([(m.p[:, 0] / L + .5) * n, np.where(np.abs(m.n[:, 1]) > .5, m.p[:, 2] / d + .5, m.p[:, 1] / h + .5)]); return m

def wing(w=.62, h=.36):
    """Carved bracket under a beam, by a column (which stands at x = 0): cut-out scrolls in gold on a wooden edge"""
    t = .02; out = [ribbon(bez((.0, -h), (.06, -h * .5), (w * .30, -h * .62), (w * .42, -h * .30), (w * .72, -h * .34), (w, -.02), n=12), .03, .02, 3), ribbon(spiral(w * .19, -h * .36, h * .27, 1.4, 1.2, 1, 14, .15), np.linspace(.034, .02, 14), .026, 3), ribbon(spiral(w * .47, -h * .19, h * .17, 1.3, 2.4, -1, 12, .15), np.linspace(.028, .018, 12), .022, 2), ribbon(spiral(w * .69, -h * .14, h * .10, 1.1, 2., 1, 14, .2), .018, .016, 3), ribbon([(0, 0), (w, 0)], .03, .02, 3), ribbon([(.012, 0), (.012, -h)], .03, .02, 3)]
    return join(*out)

def window(L, x, z, ry, y0=.99, y1=4.42, leaves=4, seed=0):
    """Tall lattice leaves, open on the night"""
    top = .62; w = L / leaves; hl = y1 - y0 - top; wood, gold_, thin = [], [], []
    wood += [box(L, .09, .16, .008, 'xX').at(0, y0 + .045), box(L, .09, .16, .008, 'xX').at(0, y1 - .045), box(L, .08, .15, .008, 'xX').at(0, y1 - top)]
    for i in range(leaves + 1): wood.append(box(.09, y1 - y0, .15, .008, 'yY').at(-L / 2 + min(max(i * w, .045), L - .045), (y0 + y1) / 2))
    for i in range(leaves):
        cx = -L / 2 + (i + .5) * w; lw, lh = w - .19, hl - .20; cy = y0 + .10 + lh / 2 - .005; wood += [frame(lw - .10, lh - .10, [(0, 0), (0, .03), (.01, .038), (.04, .038), (.05, .03), (.05, 0)]).at(cx, cy, -.01)]; thin.append(bars([(a + cx, b + cy, c + cx, d + cy) for a, b, c, d in lantern_lattice(lw - .08, lh - .08, .092)], .014, .022).at(0, 0, -.005))
        for k in (-1, 1): gold_.append(ruyi(.12, fine=.5).at(cx, cy + k * (lh / 2 - .29) - .05, .02))
        tw, th = w - .15, top - .14; ty = y1 - top / 2 - .005; r = th / 2 - .02; thin += [bars([(cx - tw / 2, ty, cx - r, ty), (cx + r, ty, cx + tw / 2, ty)] + [(cx + k * (r + q), ty - th / 2, cx + k * (r + q), ty + th / 2) for k in (-1, 1) for q in (.05, .16)], .017, .022).at(0, 0, -.005), frame(tw - .03, th - .03, [(0, 0), (0, .025), (.03, .025), (.03, 0)]).at(cx, ty, -.01)]
        a = np.linspace(0, 2 * math.pi, 29); thin.append(ribbon(np.column_stack([cx + r * np.cos(a), ty + r * np.sin(a)]), .026, .03, 3)); gold_.append(ruyi(r * 1.35, fine=.6).at(cx, ty - r * .48, .0))
    R.add('wood', *[place(m, x, z, ry) for m in wood], light=.7); R.add('wood', *[place(m, x, z, ry) for m in thin], light=.7, flat=ry); R.add('plain:gold', *[place(m, x, z, ry) for m in gold_], light=.4, flat=ry)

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
    b, p, c = plum(h, seed, n); go = lambda m: m.at(x, y, z, ry); k = len(p.f) // 40 * 20; [R.add(w, go(m), light=.3, flat=FACE.get(seed, 90)) for w, m in (('plain:bark', b), ('plain:petal', M(p.p, p.n, p.t, p.f[:k])), ('plain:petal2', M(p.p, p.n, p.t, p.f[k:])), ('plain:heart', c))]
FACE = {5: 0, 8: 0}   # the branches seen from the south; the others are seen from the east

FLAMES, SMOKE, LAMPS = [], [], []; LANTERN = 110.
BURNER = [(0, .20), (.13, .20), (.20, .25), (.215, .33), (.185, .40), (.165, .42), (.20, .44), (.20, .46), (.165, .46), (.155, .43)]
def burner(x, y, z, k=1., ry=0.):
    """Bronze incense burner on three feet, with its pierced lid"""
    q = [lathe(BURNER, 28), lathe([(.17, .455), (.16, .50), (.10, .57), (.05, .60), (.045, .62), (.06, .645), (.03, .69), (0, .70)], 28)]
    for a in (60, 180, 300): q.append(tube([(0, .24, .13), (0, .18, .19), (0, .10, .185), (0, .03, .17), (0, 0, .20)], [.05, .045, .03, .026, .034], 7).at(ry=a))
    for d in (-1, 1): q.append(tube([(d * .20, .40, 0), (d * .27, .44, 0), (d * .285, .53, 0), (d * .25, .58, 0), (d * .215, .55, 0)], [.022, .02, .018, .016, .014], 6))
    R.add('plain:bronze', join(*q).at(x, y, z, ry, k)); R.add('plain:oldgold', join(*[lathe([(r, h_), (r + .008, h_ + .006), (r, h_ + .012)], 28) for r, h_ in ((.213, .30), (.213, .345), (.172, .465))], *[ruyi(.10, fine=.6).at(0, .345, .205).at(ry=a) for a in range(0, 360, 45)]).at(x, y, z, ry, k), light=.6); SMOKE.append((x, y + .72 * k, z, k))

def candle(x, y, z, h=.34, k=1.):
    """Bronze candlestick with a red candle"""
    R.add('plain:oldgold', lathe([(.075, 0), (.078, .012), (.05, .03), (.018, .055), (.016, .10), (.03, .12), (.016, .14), (.016, .19), (.058, .215), (.06, .225), (0, .225)], 18).at(x, y, z, k=k), light=.6); R.add('plain:wax', lathe([(.021, .22), (.019, .22 + h * .6), (.012, .225 + h * .6), (0, .222 + h * .6)], 10).at(x, y, z, k=k), light=.6); FLAMES.append((x, y + (.235 + h * .6) * k, z)); R.lamp('POINT', (x, y + (.29 + h * .6) * k, z), 22, (1, .52, .2), .025)

def table(i, ry, x, z):
    """Altar table under a painting"""
    R.add('props', TABLE.at(k=1.28).at(x, 0, z, ry)); return .66 * 1.28


TABLE = prop('chinese_console_table', .38); LAMP = prop('chinese_chandelier'); BLUE = prop('antique_ceramic_vase_01', .16)
for m in (TABLE, LAMP, BLUE): lo, hi = m.p.min(0), m.p.max(0); m.p -= [(lo[0] + hi[0]) / 2, lo[1] if m is not LAMP else hi[1], (lo[2] + hi[2]) / 2]
SILK, FRAME = pale(LAMP, 'chinese_chandelier')
def lantern(x, y, z, k=1.15, ry=0., drop=.6):
    """Six-sided palace lantern, hung at `y`"""
    R.add('props', FRAME.at(x, y, z, ry, k), ghost=True); R.add('glow', SILK.at(x, y, z, ry, k), ghost=True); R.add('plain:oldgold', tube([(x, y - .02, z), (x, y + drop, z)], .008, 5), lathe([(.05, 0), (.055, .02), (.02, .05), (0, .05)], 12).at(x, y + drop - .04, z), light=.3); R.lamp('POINT', (x, y - .33 * k, z), LANTERN, (1, .60, .28), .10); LAMPS.append((x, y, z, ry, k))
