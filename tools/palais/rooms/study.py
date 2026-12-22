"""The scholar's study: his seals in their cabinet, a round gate of cracked ice, his writing table before the moon. Args: trial | bake size samples"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pieces; from pieces import *
X0, X1, Z0, Z1, H = 11.9, 19.9, -34.5, -21.5, 5.4; CX, CZ = (X0 + X1) / 2, (Z0 + Z1) / 2; IN, OUTER, GATE = 90, -90, -28.
RACK, DESK, MOON = (19.62, -23.2), (15.9, -29.6), (15.9, 2.72, 1.28)
FAMILIES = ('Frontend', 'Backend', 'Database', 'Tools'); SKILLS = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../content/data/skills.json'))); ROWS = [[s['name'] for s in SKILLS if s['category'] == f] for f in FAMILIES]
R = Room('study'); pieces.use(R); r = random.Random(5)

def paper(L, x, z, ry, y0=.99, y1=4.42):
    """Oiled paper on the walls, in frames of dark wood"""
    R.add('plaster', place(plate(L, H - y0).at(0, (y0 + H) / 2, .002), x, z, ry)); R.add('wood', place(frame(L - .16, y1 - y0 - .16, [(0, 0), (0, .018), (.012, .028), (.05, .03), (.08, .03), (.08, 0)]).at(0, (y0 + y1) / 2), x, z, ry), light=.8)

# ── Walls ──
dado(Z1 - GATE - .1, X1, (Z1 + GATE) / 2, OUTER, rich=False); paper(Z1 - GATE, X1, (Z1 + GATE) / 2, OUTER); dado(GATE - Z0, X1, (GATE + Z0) / 2, OUTER, rich=False); paper(GATE - Z0, X1, (GATE + Z0) / 2, OUTER)
for a, b in ((-24.45, -27.9), (-28.1, -31.55)): dado(a - b, X0, (a + b) / 2, IN); paper(a - b, X0, (a + b) / 2, IN)
for z in (-23., -33.):
    R.add('wood', place(frame(2.44, 3.92 * 2, CASING, sides='trl'), X0, z, IN)); R.add('plain:gold', place(join(frame(2.40, 3.90 * 2, BEAD, sides='trl').at(0, 0, .03), ruyi(.5).at(0, 4.10, .02), *[scrolls(.9, .22, 2, .02, d).at(d * .8, 4.2, .02) for d in (-1, 1)]), X0, z, IN), light=.4, flat=IN)
R.add('plaster', *[place(plate(L, y1 - y0).at(0, (y0 + y1) / 2, .001), X0, z, IN) for L, y0, y1, z in ((2.44, 3.92, H, -23.), (2.44, 3.92, H, -33.), (.3, 0, H, -21.63), (.3, 0, H, -34.37))])
dado(8, CX, Z1, 180, rich=False); paper(8, CX, Z1, 180)
# The far wall, pierced by the moon
mx, my, mr = MOON
a = np.radians(np.linspace(0, 360, 97)); edge = lambda t: 1 / max(abs(math.cos(t)) / 4, abs(math.sin(t)) / (H - my if math.sin(t) > 0 else my)); ring_in = np.column_stack([np.cos(a), np.sin(a)]) * mr; ring_out = np.array([(math.cos(t) * edge(t), math.sin(t) * edge(t)) for t in a]); from kit import _grid, _outward
p = np.concatenate([ring_in, ring_out]); wall = _outward(M(np.column_stack([p, p[:, 0] * 0]), np.tile([0, 0, 1.], (len(p), 1)), p, _grid(2, len(a)))); R.add('plaster', wall.at(CX, my, Z0 + .002))
R.add('wood', hoop(mr - .01, [(0, -.30), (0, .07), (.02, .10), (.05, .11), (.075, .095), (.10, .085), (.17, .10), (.20, .12), (.235, .12), (.26, .09), (.26, 0)], seg=72).at(mx, my, Z0)); R.add('plain:gold', join(hoop(mr + .06, [(0, .09), (.004, .112), (.016, .112), (.022, .09)], seg=72), hoop(mr + .272, BEAD, seg=72), *[ruyi(.26).at(0, mr + .30).at(rz=90 * i) for i in range(4)]).at(mx, my, Z0), light=.4, flat=0)
for d in (-1, 1): dado(2.35, CX + d * 2.82, Z0, 0); R.add('wood', place(frame(2.0, 3.2, [(0, 0), (0, .018), (.012, .028), (.05, .03), (.06, .03), (.06, 0)]).at(CX + d * 2.85, 2.70), 0, Z0, 0), light=.7)
R.add('wood', rail(3.4, FOOT).at(CX, 0, Z0), light=.6)
# Two long scrolls beside it: 千里之行，始于足下
for d in (-1, 1):
    x = CX + d * 2.45; m = plate(.50, 2.5); m.t = np.column_stack([(m.t[:, 0] / .50 + (d < 0)) / 2, m.t[:, 1] / 2.5]); R.add('couplet', m.at(x, 2.62, Z0 + .05)); R.add('wood', *[lathe([(.0, -.30), (.022, -.30), (.022, .30), (0, .30)], 10).at(rz=90).at(x, 2.62 + e * 1.26, Z0 + .055) for e in (-1, 1)], light=.5); R.add('plain:jade', *[lathe([(.0, 0), (.032, .004), (.034, .035), (.02, .05), (0, .052)], 10).at(rz=-90 * f).at(x + f * .30, 2.62 - 1.26, Z0 + .055) for f in (-1, 1)], light=.4); R.add('plain:cord', tube([(x - .2, 3.89, Z0 + .04), (x, 4.10, Z0 + .03), (x + .2, 3.89, Z0 + .04)], .006, 4), light=.3)
for x, z in ((X0 + .10, Z0 + .15), (X1 - .10, Z0 + .15), (X0 + .10, Z1 - .15), (X1 - .10, Z1 - .15), (X0 + .10, GATE), (X1 - .10, GATE)): column(x, z)
for x, s in ((X0, 1), (X1, -1)): R.add('painted', painted(Z1 - Z0, .44, .16, 'yYxX').at(x + s * .05, 4.64, CZ, 90), light=.7)
for z, s in ((Z0, 1), (Z1, -1)): R.add('painted', painted(8, .44, .16, 'yYxX').at(CX, 4.64, z + s * .05), light=.7)
for z in (GATE, -24.6, -31.4): R.add('painted', painted(7.9, .42, .34, 'xX').at(CX, 4.93, z))
for z in (-24.6, -31.4): [R.add('chased', wing(.8, .42).at(x + d * .05, 4.71, z, k=(d, 1, 1.3)), light=.4, flat=0) for x, d in ((X0, 1), (X1, -1))]
# Ceiling of plain boards between battens
R.add('wood', plate(8, Z1 - Z0).at(rx=90).at(CX, H - .06, CZ), *[box(.07, .09, Z1 - Z0, .008, 'YzZ').at(X0 + i, H - .1, CZ) for i in range(1, 8)], *[box(8, .08, .07, .008, 'YxX').at(CX, H - .1, Z0 + .5 + i) for i in range(13)], light=.35)
R.add('planks', plate(8.45, Z1 - Z0).at(rx=-90).at(CX - .225, 0, CZ))

# ── The cabinet of seals ──
zc = RACK[1]; W, D = 3.24, .52; xf = X1 - D; y0, ROW = 1.12, .575; top = y0 + 4 * ROW; put = lambda *ms: [m.at(X1, 0, zc, OUTER) for m in ms]   # built facing z, its back on the wall
wood = [box(W, .10, D, .008, 'zy').at(0, .05, D / 2), box(W + .06, .05, D + .04, .01, 'z').at(0, y0 - .025, D / 2)]
for i in range(4):
    x = -W / 2 + (i + .5) * W / 4; w = W / 4; wood += [frame(w - .16, .72, [(0, 0), (0, .012), (.01, .02), (.07, .02), (.08, .016), (.08, 0)]).at(x, .58, D - .02), plate(w - .16, .72).at(x, .58, D - .022), frame(w - .30, .56, [(0, .010), (.004, .016), (.03, .004), (.034, 0)]).at(x, .58, D - .02)]
wood += [box(W, .98, D - .03, 0, 'zyYZ').at(0, .58, D / 2 - .02), *[box(.10, top - y0 + .02, D, .012, 'zyY').at(d * (W / 2 - .05), (y0 + top) / 2, D / 2) for d in (-1, 1)], *[box(W - .2, .040, D - .03, .008, 'zxX').at(0, y0 + i * ROW, D / 2 - .01) for i in range(1, 4)]]
wood += [box(W + .02, .09, D + .02, .01, 'z').at(0, top + .045, D / 2), rail(W + .10, [(D - .06, 0), (D + .02, 0), (D + .05, .03), (D + .05, .05), (D + .09, .08), (D + .09, .12), (D - .06, .12)]).at(0, top + .09)]
wood += [box(.02, .12, D, .004, 'zy').at(d * (W / 2 + .045), top + .15, D / 2) for d in (-1, 1)]
R.add('wood', *put(*wood)); R.add('brocade', *put(plate(W - .2, top - y0).at(0, (top + y0) / 2, .02)))
gold_ = [join(ruyi(.20).at(x, .50, 0), *[scrolls(.24, .16, 1, .012, d).at(x + d * .17, .62) for d in (-1, 1)]).at(0, 0, D - .02) for x in np.linspace(-W * .375, W * .375, 4)] + [rail(W - .2, [(0, 0), (.008, 0), (.012, .006), (.008, .012), (0, .012)]).at(0, y0 + i * ROW - .006, D - .025) for i in range(1, 4)] + [scrolls(1.3, .09, 5, .013, d).at(d * .85, top + .046, D + .012) for d in (-1, 1)] + [ruyi(.13).at(0, top + .005, D + .012)]
R.add('plain:gold', *put(*gold_), light=.4, flat=OUTER)
crest = join(*[wing(1.35, .42).at(0, 0, 0, k=(d, -1, 1.2)).at(d * .16, 0) for d in (-1, 1)], ruyi(.44).at(0, .04)); R.add('chased', *put(crest.at(0, top + .215, D - .05)), light=.4, flat=OUTER)
egg = lambda rx, ry, rz, x, y, z=0.: lathe([(math.sin(q), -math.cos(q)) for q in np.linspace(0, math.pi, 7)], 9).at(k=(rx, ry, rz)).at(x, y, z)
# A little lion lying on top of each seal, as its handle
BEAST = join(egg(.080, .040, .052, .0, .040), egg(.040, .046, .060, .055, .044), egg(.038, .050, .050, -.050, .052), egg(.040, .046, .050, -.062, .094), egg(.030, .028, .034, -.092, .096), *[egg(.030, .012, .013, -.088, .012, d * .034) for d in (-1, 1)], tube([(.088, .040, 0), (.112, .070, 0), (.100, .104, 0), (.076, .098, 0)], [.012, .016, .018, .012], 5))
STONES = ('tian', 'moss', 'rose', 'milk'); COLS_ = 6; pitch = .468
for f, row in enumerate(ROWS):
    y = top - (f + 1) * ROW + .020; n = len(row); step = pitch if n > 4 else .50
    for i, _ in enumerate(row):
        x = (i - (n - 1) / 2) * step; t = r.uniform(-5, 5); go = lambda m: m.at(0, 0, 0, t).at(x, y, D - .24); R.add('wood', *put(go(box(.40, .035, .36, .006, 'y').at(0, .0175, 0))), light=.7); R.add(f'plain:{STONES[f]}', *put(go(join(box(.365, .355, .32, .022, 'y').at(0, .035 + .1775, 0), box(.24, .022, .20, .008, 'y').at(0, .401, 0), BEAST.at(0, .410, 0, 0, .84))))); m = plate(.315, .305); m.t = np.column_stack([(i + .02 + m.t[:, 0] / .315 * .96) / COLS_, 1 - (f + .98 - m.t[:, 1] / .305 * .96) / 4]); R.add('seals', *put(go(m.at(0, .035 + .1775, .1615))))
    if n <= 4: [R.add('props', *put(BLUE.at(d * 1.32, y, .26, 30, .62)), light=.6) if f % 2 == 0 else R.add('plain:celadon', *put(lathe(YUHU, 16).at(d * 1.32, y, .26, 0, .62)), light=.6) for d in (-1, 1)]
    m = plate(.085, .20); m.t = np.column_stack([(f + m.t[:, 0] / .085) / 4, m.t[:, 1] / .20]); R.add('tags', *put(m.at(-W / 2 + .05, y + .27, D + .004))); R.lamp('AREA', (X1 - .30, y + ROW - .075, zc), 5.5, (1, .74, .42), (.10, 2.8), (X1 - .20, y, zc))
R.lamp('AREA', (X1 - 1.4, 4.5, zc), 34, (1, .72, .42), (.5, 2.2), (X1 - .4, 1.6, zc))

# ── The round gate of cracked ice ──
gx, gy, gr = 14.8, 2.0, 2.5; low = -math.degrees(math.asin(gy / gr)); ring = [(0, -.10), (0, .06), (.02, .085), (.06, .09), (.085, .075), (.11, .07), (.12, .045), (.12, -.10)]
R.add('wood', hoop(gr, ring, low, 180 - low, 88).at(gx, gy, GATE), box(7.8, .16, .20, .012, 'xX').at(CX, 4.50, GATE), *[box(.14, 4.42, .18, .012, 'yY').at(x, 2.21, GATE) for x in (X0 + .24, X1 - .24)], *[box(abs(b - a_), .16, .22, .012, 'yxX').at((a_ + b) / 2, .08, GATE) for a_, b in ((X0 + .3, gx - 1.5), (gx + 1.5, X1 - .3))])
segs = ice(7.4, 4.30, 9, .50); inside = lambda x, y: math.hypot(x + CX - gx, y + 2.30 - gy) > gr + .10; segs = clip(segs, inside); R.add('wood', bars(segs, .024, .05).at(CX, 2.30, GATE - .02), light=.8, flat=0)
R.add('plain:gold', join(hoop(gr + .035, [(0, .085), (.004, .10), (.016, .10), (.022, .085)], low, 180 - low, 72).at(gx, gy), *[floret(.062).at(x + CX, y + 2.30, .03, rz=r.uniform(0, 70)) for x, y in r.sample([(q[0], q[1]) for q in segs if inside(q[0] - .1, q[1]) and inside(q[0] + .1, q[1]) and abs(q[0]) < 3.5 and abs(q[1]) < 2.], 34)]).at(0, 0, GATE), light=.4, flat=0)

# ── The writing table ──
dx, dz = DESK; w, d, h = 3.4, 1.3, .95; wood = [box(w, .05, d, .012, 'y').at(0, h - .025, 0), frame(w - .10, d - .10, [(0, 0), (.05, 0), (.058, -.02), (.05, -.05), (.03, -.065), (0, -.065)]).at(rx=-90).at(0, h - .002, 0), box(w - .26, .07, d - .26, .006, 'yY').at(0, h - .10, 0)]
def apron(L, hh):
    """The carved board under a table top, its lower edge drawn like a cloud"""
    t = np.linspace(-1, 1, 61); e = np.abs(t); y = -hh * (.42 + .20 * np.cos(e * math.pi * 6) * (e < .92) + .55 * np.clip((e - .80) / .2, 0, 1) ** 2 + .30 * np.exp(-(t / .07) ** 2)); x = t * L / 2; p = np.concatenate([np.column_stack([x, x * 0, x * 0]), np.column_stack([x, y, x * 0])]); return _outward(M(p, np.tile([0, 0, 1.], (122, 1)), p[:, :2], _grid(2, 61))), np.column_stack([x, y])
for ry, L, off in ((0, w - .30, d / 2 - .13), (180, w - .30, d / 2 - .13), (90, d - .30, w / 2 - .13), (-90, d - .30, w / 2 - .13)):
    m, line = apron(L, .20); wood += [q.at(0, h - .135, off).at(ry=ry) for q in (m, ribbon(line, .018, .012, 3), join(m).at(z=-.03, k=(1, 1, -1)))]
    if ry == 0: g = join(scrolls(L * .80, .085, 9, .011), ruyi(.15).at(0, -.085)).at(0, h - .185, off + .004); R.add('plain:gold', g.at(dx, 0, dz), light=.4, flat=0)
for a_ in (-1, 1):
    for b in (-1, 1): c = bez((0, h - .13), (.05, h * .60), (-.06, h * .25), (.05, .03), n=10); wood.append(tube(np.column_stack([a_ * (w / 2 - .15 + c[:, 0]), c[:, 1], b * (d / 2 - .15 + c[:, 0] * .8)]), np.array([.062, .06, .054, .048, .043, .040, .040, .043, .052, .05]), 8))
R.add('wood', *[m.at(dx, 0, dz) for m in wood])
# The scroll, open, and what a scholar keeps at hand
sx, sz = dx - .22, dz + .10; m = plate(2.24, .74, nx=256); m.t = m.t / [2.24, .74]; R.add('scroll', m.at(rx=-90).at(sx, h + .006, sz)); ROLL = lathe([(0, -.44), (.022, -.44), (.022, -.375), (.040, -.37), (.040, .37), (.022, .375), (.022, .44), (0, .44)], 12).at(rx=90); R.add('wood', ROLL.at(sx - 1.13, h + .04, sz), light=.6); R.add('roller', ROLL.at(sx + 1.13, h + .04, sz), light=.6)
hold = lambda m: m.at(rx=-14, rz=-24).at(sx, h + .010, sz); R.add('brush:hair', hold(lathe([(0, 0), (.006, .014), (.013, .040), (.012, .062), (.009, .068)], 10)), light=.5); R.add('brush:bamboo', hold(lathe([(.010, .066), (.0105, .36), (.012, .372), (0, .376)], 10)), light=.5); R.add('brush:gold', hold(lathe([(.0125, .064), (.0130, .070), (.0125, .082), (.0105, .084)], 10)), light=.5)   # they move: the site puts them where the visit is
bx, bz = dx + 1.36, dz - .36   # brushes hanging from their rack
R.add('wood', box(.52, .03, .13, .008, 'y').at(bx, h + .015, bz), *[tube([(bx + e * .22, h + .03, bz), (bx + e * .235, h + .22, bz), (bx + e * .22, h + .40, bz)], .011, 7) for e in (-1, 1)], tube([(bx - .27, h + .425, bz), (bx - .22, h + .40, bz), (bx, h + .415, bz), (bx + .22, h + .40, bz), (bx + .27, h + .425, bz)], .012, 7), light=.6)
for i, c in enumerate(('bamboo', 'oxblood', 'bamboo', 'jade', 'black')): x = bx - .15 + i * .075; L = .20 + .03 * (i % 3); y = h + .385; R.add('plain:' + c, lathe([(0, 0), (.006, -.002), (.0065, -L), (.009, -L - .01)][::-1], 8).at(x, y, bz), light=.4); R.add('plain:hair' if i % 2 else 'plain:paper', lathe([(0, -.062), (.004, -.045), (.0095, -.02), (.008, 0)], 8).at(x, y - L - .01, bz), light=.4); R.add('plain:cord', tube([(x, y, bz), (x, y + .022, bz)], .0025, 3), light=.2)
R.add('plain:black', box(.30, .045, .21, .012, 'y').at(dx + 1.28, h + .022, dz + .18, 8), light=.7); R.add('plain:ink', disc(.075, 20).at(rx=-90, k=(1.15, 1, .9)).at(dx + 1.25, h + .0465, dz + .19), light=.5); R.add('plain:black', hoop(.075, [(0, 0), (.004, .007), (.014, .007), (.018, 0)], seg=20).at(rx=-90, k=(1.15, 1, 1)).at(dx + 1.25, h + .045, dz + .19), light=.5)
R.add('plain:white', lathe([(0, 0), (.07, 0), (.075, .01), (.078, .10), (.085, .15), (.078, .15), (.07, .02), (0, .02)], 20).at(dx + .98, h, dz - .42), light=.7)
for i in range(4): a_ = r.uniform(-.28, .28); R.add('plain:bamboo' if i % 2 else 'plain:oxblood', tube([(dx + .98, h + .03, dz - .42), (dx + .98 + a_ * .3, h + .30, dz - .42 + r.uniform(-.06, .06))], .006, 6), light=.4)
def volumes(x, y, z, n, ry=0., k=1.):
    """Thread-bound books in blue covers, lying in a pile"""
    for i in range(n): t = ry + r.uniform(-5, 5); hh = r.uniform(.026, .045) * k; R.add('plain:page', box(.262 * k, hh, .182 * k, 0, 'yY').at(x, y + hh / 2, z, t), light=.45); R.add('plain:blue' if r.random() < .8 else 'plain:red', box(.272 * k, .005, .192 * k, 0).at(x, y + hh, z, t), light=.45); y += hh + .003
    return y
y = volumes(dx - 1.40, h, dz - .34, 5, 8); R.add('plain:jade', lathe([(0, 0), (.045, 0), (.05, .012), (.03, .03), (.034, .05), (.018, .07), (0, .074)], 14).at(dx - 1.40, y, dz - .34), light=.5)
R.add('plain:oxblood', box(.07, .07, .07, .008, 'y').at(dx + .80, h + .035, dz + .42, 20), light=.4); R.add('plain:white', lathe([(0, 0), (.05, 0), (.055, .015), (.055, .035), (.048, .042), (0, .046)], 18).at(dx + .95, h, dz + .47), light=.5)
# A gauze lamp
lx, lz = dx - 1.02, dz - .44; R.add('wood', box(.21, .025, .21, .006, 'y').at(lx, h + .0125, lz), box(.21, .022, .21, .006).at(lx, h + .335, lz), *[box(.016, .30, .016, .003, 'yY').at(lx + a_ * .092, h + .175, lz + b * .092) for a_ in (-1, 1) for b in (-1, 1)], light=.5); R.add('shade', *[picture(.17, .30).at(0, h + .175, .088).at(ry=a_).at(lx, 0, lz) for a_ in (0, 90, 180, 270)], light=0); R.lamp('POINT', (lx, h + .62, lz + .05), 26, (1, .60, .26), .06)
CHAIR = prop('chinese_armchair'); CAB = prop('chinese_cabinet', .5); STOOL = prop('chinese_stool'); TEA = prop('chinese_tea_table'); BIRDS = prop('chinese_screen_panels')
for m in (CHAIR, CAB, STOOL, TEA, BIRDS): lo, hi = m.p.min(0), m.p.max(0); m.p -= [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2]
R.add('props', CHAIR.at(dx + .10, 0, dz - 1.22, 0))
m = plate(4.6, 3.3).at(rx=-90).at(dx, .012, dz - .15); m.t = m.t / [4.6, 3.3]; R.add('carpet', m)

# ── Shelves of books and rolls ──
def library(L, x, z, ry, h_=3.7, d_=.44, units=3, seed=1):
    q = random.Random(seed); g = lambda m: place(m, x, z, ry); uw = L / units; wood = [box(L, .12, d_, .008, 'zy').at(0, .06, d_ / 2), box(L + .06, .07, d_ + .04, .01, 'z').at(0, h_, d_ / 2), plate(L, h_).at(0, h_ / 2, .012)] + [box(.055, h_, d_, .006, 'zyY').at(-L / 2 + min(max(i * uw, .03), L - .03), h_ / 2, d_ / 2) for i in range(units + 1)]
    for u in range(units):
        ys = [.12, .82, 1.38, 1.92, 2.46, 3.02] if u % 2 == 0 else [.12, .72, 1.40, 2.0, 2.52, 3.06]; cx = -L / 2 + (u + .5) * uw
        for i, y in enumerate(ys):
            if i: wood.append(box(uw - .05, .035, d_ - .02, .006, 'zxX').at(cx, y - .018, d_ / 2))
            room_ = (ys + [h_ - .04])[i + 1] - y - .05; kind = q.choice(('books', 'rolls', 'books', 'rolls', 'vase')) if i < 5 else 'books'; x_ = cx - uw / 2 + .06; end = cx + uw / 2 - .06
            if kind == 'books':
                while x_ + .30 < end:
                    if q.random() < .84: n = q.randint(4, 9); [volumes_at(g, x_ + .145, y + e, d_ * .52, q, k) for e, k in stack(q, n, room_)]
                    x_ += .315
            elif kind == 'rolls':
                rr = .042; cols = int((end - x_) / (rr * 2.1))
                for j in range(3):
                    for k in range(cols - j):
                        if q.random() < .10 + j * .22: continue
                        c = (x_ + rr + (k + j * .5) * rr * 2.1, y + rr + j * rr * 1.82); R.add('plain:' + q.choice(('paper', 'page', 'page', 'paper', 'blue')), g(lathe([(rr * .8, 0), (rr * .8, .34)], 9).at(rx=90).at(c[0], c[1], .04)), light=.4); R.add('plain:' + q.choice(('bark', 'jade', 'white', 'oxblood')), g(lathe([(rr * .8, .34), (rr * .35, .342), (rr * .35, .37), (0, .372)], 9).at(rx=90).at(c[0], c[1], .04)), light=.4)
            else:
                k = min(room_ / .62, .95); R.add('plain:' + q.choice(('celadon', 'white', 'oxblood')), g(lathe(q.choice((YUHU, MEIPING)), 18).at(cx + q.uniform(-.1, .1), y, d_ * .5, 0, k)), light=.6)
                for e in (-1, 1): [volumes_at(g, cx + e * (uw / 2 - .24), y + b, d_ * .52, q, t) for b, t in stack(q, q.randint(3, 6), room_)]
    R.add('wood', *[g(m) for m in wood], light=.7); R.add('plain:gold', g(join(rail(L, [(0, 0), (.01, 0), (.014, .008), (.01, .016), (0, .016)]).at(0, h_ - .06, d_), *[ruyi(.16).at(-L / 2 + (u + .5) * uw, h_ - .10, d_) for u in range(units)])), light=.4, flat=ry)
def stack(q, n, room_):
    y = 0; out = []
    for _ in range(n):
        t = q.uniform(.03, .055)
        if y + t > room_: break
        out.append((y, t)); y += t + .003
    return out
def volumes_at(g, x, y, z, q, t): a_ = q.uniform(-3, 3); R.add('plain:page', g(box(.262, t, .30, 0, 'yYz').at(x, y + t / 2, z, a_)), light=.4); R.add('plain:blue' if q.random() < .8 else 'plain:red', g(box(.274, .006, .312, 0, 'z').at(x, y + t - .003, z, a_)), light=.4)
library(5.3, X1, -31.35, OUTER, seed=4)

# ── Around ──
hz = -29.95; m = picture(1.0, 2.05); R.add('hanging', place(m.at(0, 2.72, .034), X0, hz, IN)); R.add('brocade', place(plate(1.16, 2.62).at(0, 2.72, .028), X0, hz, IN)); R.add('wood', *[place(lathe([(0, -.68), (.026, -.68), (.026, .68), (0, .68)], 10).at(rz=90).at(0, 2.72 + e * 1.32, .04), X0, hz, IN) for e in (-1, 1)], light=.5); R.add('plain:jade', *[place(lathe([(0, 0), (.036, .004), (.038, .04), (.022, .06), (0, .062)], 10).at(rz=-90 * f).at(f * .68, 1.40, .04), X0, hz, IN) for f in (-1, 1)], light=.4); R.add('plain:cord', place(tube([(-.3, 4.05, .03), (0, 4.30, .02), (.3, 4.05, .03)], .007, 4), X0, hz, IN), light=.3)
R.add('props', CAB.at(X1 - .38, 0, -26.35, OUTER, 1.0))
shelf = lambda m: m.at(X1 - .38, 0, -26.35, OUTER); R.add('props', shelf(BLUE.at(-.30, 1.49, 0, 40, .85)), light=.6); R.add('plain:celadon', shelf(lathe(YUHU, 18).at(.02, 1.49, .02, 0, .72)), light=.6); R.add('plain:jade', shelf(lathe([(0, 0), (.09, 0), (.095, .015), (.15, .07), (.16, .10), (.15, .10), (.10, .05), (0, .04)], 20).at(-.22, 2.15, 0)), light=.5); R.add('plain:oxblood', shelf(lathe(MEIPING, 18).at(.27, 2.15, 0, 0, .78)), light=.6)
q_ = random.Random(3); [volumes_at(shelf, .33, 1.49 + y_, .02, q_, t_) for y_, t_ in stack(q_, 7, .5)]
R.add('props', TEA.at(17.75, 0, -26.5, 20, 1.05), STOOL.at(17.1, 0, -25.8, 40), STOOL.at(18.2, 0, -27.3, 200)); burner(17.75, .525, -26.5, .42)
lantern(18.3, 4.05, -25.4, ry=20, drop=.7); lantern(13.75, 3.72, -31.4, 1.0, 10, 1.0); lantern(18.15, 3.72, -31.4, 1.0, 35, 1.0); lantern(13.4, 4.05, -25.6, ry=0, drop=.7)
hh = stand(18.75, -33.95, .66, .22); R.add('plain:oxblood', lathe(MEIPING, 22).at(18.75, hh, -33.95, k=1.05)); flowers(18.75, hh + .58, -33.95, 1.5, 5, 200, 60)

# ── The garden under the moon ──
cane, blades = [], []
for i, (x, z, hgt, rad, lx_) in enumerate(((14.95, -35.3, 5.2, .042, .05), (15.25, -35.8, 5.6, .048, -.02), (16.75, -35.4, 4.9, .038, -.10), (17.1, -35.9, 5.5, .046, -.06), (14.6, -36.0, 5.0, .040, .10), (16.95, -35.15, 3.6, .026, -.16))): c, b = bamboo(hgt, rad, (lx_, .02), 40 + i, 30); cane.append(c.at(x, -.4, z)); blades.append(b.at(x, -.4, z))
R.add('plain:bamboo', *cane, light=.35, flat=0); R.add('plain:leaf', *blades, light=.35, flat=0); m = plate(9, 7).at(16.4, 2.9, -39.); m.t = np.column_stack([(m.p[:, 0] + .75) / 48, (m.p[:, 1] + 2.2 + 1.5) / 11]); R.add('garden', m, light=0)
R.add('mask', box(.02, 7, 14, 0).at(X1 + .22, 3, CZ), box(.02, 7, 14, 0).at(X0 - .45, 3, CZ), box(9, .02, 14, 0).at(CX, H + .02, CZ), box(9, 7, .02, 0).at(CX, 3, Z1 + .22), wall.at(CX, my, Z0 - .28), light=0)
R.lamp('SUN', (0, 0, 0), 5, (.42, .60, 1.), .010, (-1.4, -5.0, 13.)); R.lamp('AREA', (mx, my, Z0 - .4), 26, (.36, .56, 1.), (2.2, 2.2), (mx, 1.2, -28))
for z in (-23., -33.): R.lamp('AREA', (X0 + .02, 1.9, z), 60, (1, .52, .24), (2.2, 3.6), (X1, 1.2, z))

if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--') + 1:] + ['trial']; world = bpy.data.worlds.new('w'); bpy.context.scene.world = world; world.use_nodes = True; bg = world.node_tree.nodes['Background']; bg.inputs[0].default_value = (.035, .075, .20, 1); bg.inputs[1].default_value = .3
    R.build(matters(dict(glow=((1, .60, .27), 170.), garden=((1, 1, 1), 1.6), shade=((1, .58, .24), 9.), wood=(.60, .46, .44), planks=(.50, .36, .28)), dict(garden=OUT + 'night.png')))
    if a[0] == 'trial':
        V = dict(seals=dict(x=14.4, z=-23.18, yaw=-90), desk=dict(x=15.65, z=-26.6, yaw=0, y=2.55, pitch=-12.5), turn=dict(x=14.9, z=-24.4, yaw=-48), out=dict(x=13.4, z=-29., yaw=26, pitch=-1)); names = a[1].split(',') if len(a) > 2 else list(V)
        for n in names: view(OUT + f's-{n}.jpg', samples=int(a[2]) if len(a) > 3 else 32, **V[n])
    else: R.unwrap(); R.write(lanterns=pieces.LAMPS, flames=pieces.FLAMES, smoke=pieces.SMOKE); R.bake(int(a[1]), int(a[2]))
