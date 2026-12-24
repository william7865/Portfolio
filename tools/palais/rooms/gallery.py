"""The gallery: three gilded screens to be met one by one, between cloths lit from their feet and tall windows open on the night. Args: trial | bake size samples"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pieces; from pieces import *
X0, X1, Z0, Z1, H = -19.9, -11.9, -25., -6., 8.6; CX = (X0 + X1) / 2
COLS = [-6.42, -10.55, -15.05, -19.75, -24.58]; OFF = .36
PAINT = [(X0 + OFF, -17.4, 90), (X0 + OFF, -8.3, 90), (-15.9, Z0 + OFF, 0)]   # in the order one meets them (PAINTINGS, lib/palais/rooms.ts)
PW, PH, PY = 3.2, 2., 2.55
DOOR, TOP = -23., 6.4
R = Room('gallery'); pieces.use(R)

def hang(i):
    """The painting in its frame: gold leaf, a mount of midnight brocade, black lacquer with carved corners"""
    x, z, ry = PAINT[i]; w, h = PW + .30, PH + .30; put = lambda *ms: [place(m, x, z, ry, PY) for m in ms]
    R.add('wood', *put(plate(w + .3, h + .3).at(ry=180), frame(w, h, [(0, 0), (0, .055), (.012, .07), (.03, .074), (.045, .062), (.06, .058), (.10, .075), (.13, .098), (.155, .098), (.17, .085), (.17, 0)]))); R.add('plain:gold', *put(frame(w - .035, h - .035, [(0, .02), (.002, .05), (.012, .058), (.02, .05), (.02, .02)]), frame(w + .10, h + .10, [(0, .055), (.004, .068), (.012, .068), (.016, .055)]), frame(PW, PH, [(0, .02), (.003, .031), (.012, .031), (.016, .02)])), light=.5, flat=ry)
    R.add('brocade', *put(plate(w, h).at(0, 0, .018))); R.add(f'picture{i + 1}', *put(picture(PW, PH).at(0, 0, .028)))
    for a in (-1, 1):
        for b in (-1, 1): R.add('plain:gold', *put(join(ruyi(.24).at(rz=-45).at(.0, .0), *[ribbon(spiral(-.19 if k else -.03, -.03 if k else -.19, .055, 1.2, 0, 1 if k else -1, 14, .2), .016, .016, 3) for k in (0, 1)]).at(-.10, -.10).at(a * (w / 2 + .085), b * (h / 2 + .085), .085, k=(a, b, 1))), light=.6, flat=ry)
    # The cords it hangs by, from the dark
    R.add('plain:cord', *put(*[tube([(a * .9, h / 2 + .16, .04), (a * .9, TOP + 1.4 - PY, .02)], .009, 5) for a in (-1, 1)]), light=.4, flat=ry)

# ── The walls ──
bay = lambda a, b: ((a + b) / 2, abs(a - b))
for k, (a, b) in enumerate(zip(COLS, COLS[1:])):
    z, L = bay(a, b); L -= .10
    if k % 2: lattice_wall(L, X0, z, 90, TOP, leaves=4); step(L, X0, z, 90, lamps=False); [(cloth(1.15, X0, z - d * (L / 2 - .56), 90, seed=20 + k * 3 + d, tie=-d, gather=1.15, dense=46, off=.16), R.lamp('AREA', (X0 + .74, LEDGE + .05, z - d * (L / 2 - .7)), 8, (1, .66, .34), (.8, .10), (X0 + .16, LEDGE + .55, z - d * (L / 2 - .7)), hidden=True)) for d in (-1, 1)]
    else: cloth(L, X0, z, 90, seed=3 + k); step(L, X0, z, 90)
for z, L in ((-7.9, 3.7), (-12.8, 4.4), (-17.4, 4.6), (-20.65, 1.7)): cloth(L, X1, z, -90, seed=round(-z)); step(L + .1, X1, z, -90, power=5.)
cloth(7.8, CX, Z1, 180, seed=9); step(8., CX, Z1, 180, power=4.)
cloth(4.7, CX, Z0, 0, seed=12); step(8., CX, Z0, 0, gap=3.2, power=10.)
for d in (-1, 1): lattice_wall(1.5, CX + d * 3.2, Z0, 0, TOP, leaves=1)
for z in COLS: [post(x, z) for x in (X0 + .36, X1 - .36) if x < CX or abs(z - DOOR) > 1.7]
for d in (-1, 1): post(CX + d * 2.42, Z0 + .36)
# The way back to the great hall
R.add('wood', place(frame(2.44, 3.92 * 2, CASING, sides='trl'), X1, DOOR, -90), place(plate(4., H - 3.9).at(0, (H + 3.9) / 2, .001), X1, DOOR, -90), *[place(plate(.8, 4.).at(d * 1.62, 2., .001), X1, DOOR, -90) for d in (-1, 1)]); R.add('plain:gold', place(join(frame(2.40, 3.90 * 2, BEAD, sides='trl').at(0, 0, .03), ruyi(.5).at(0, 4.08, .03), *[scrolls(.9, .22, 2, .02, d).at(d * .8, 4.2, .02) for d in (-1, 1)]), X1, DOOR, -90), light=.4, flat=-90)
# Black beams far above, a thread of gold on each
for z in COLS[1:4]: R.add('wood', box(X1 - X0, .5, .36, .02, 'xX').at(CX, TOP + .5, z), light=.4); R.add('plain:gold', *[box(X1 - X0, .02, .37, .002, 'xX').at(CX, TOP + .5 + e * .17, z) for e in (-1, 1)], light=.3)
for x, s in ((X0, 1), (X1, -1)): R.add('wood', box(.30, .5, Z1 - Z0, .02, 'zZ').at(x + s * .15, TOP + .5, (Z0 + Z1) / 2), light=.4); R.add('plain:gold', *[box(.31, .02, Z1 - Z0, .002, 'zZ').at(x + s * .155, TOP + .5 + e * .17, (Z0 + Z1) / 2) for e in (-1, 1)], light=.3)
for z, s in ((Z0, 1), (Z1, -1)): R.add('wood', box(X1 - X0, .5, .30, .02, 'xX').at(CX, TOP + .5, z + s * .15), light=.4); R.add('plain:gold', *[box(X1 - X0, .02, .31, .002, 'xX').at(CX, TOP + .5 + e * .17, z + s * .155) for e in (-1, 1)], light=.3)
R.add('wood', plate(X1 - X0, Z1 - Z0).at(rx=90).at(CX, H, (Z0 + Z1) / 2), *[place(plate(L, y1 - TOP).at(0, (y1 + TOP) / 2, .001), x, z, ry) for L, y1, x, z, ry in ((Z1 - Z0, H, X0, (Z0 + Z1) / 2, 90), (Z1 - Z0, H, X1, (Z0 + Z1) / 2, -90), (X1 - X0, H, CX, Z0, 0), (X1 - X0, H, CX, Z1, 180))], light=.25)
R.add('floor', plate(X1 - X0 + .45, Z1 - Z0).at(rx=-90).at(CX + .225, 0, (Z0 + Z1) / 2))
# The carpet runs from one end to the other, its braids on either side
R.add('runner', plate(2.1, 17.).at(rx=-90).at(-15.6, .014, -15.5), light=.6); m = plate(.17, 17.); m.t = m.t / [.17, .68]; R.add('braid', *[m.at(rx=-90).at(-15.6 + d * 1.13, .017, -15.5) for d in (-1, 1)], light=.6)

# ── What stands in it ──
for i in range(3): hang(i)
T = 1.02   # the tables stand clear of the step
# First painting: candles and a vase of cobalt
t = table(0, 90, X0 + T, PAINT[0][1]); [candle(X0 + T, t, PAINT[0][1] + d * .72, .36) for d in (-1, 1)]; R.add('plain:celadon', vase(YUHU).at(X0 + T, t, PAINT[0][1], k=.92)); flowers(X0 + T, t + .42, PAINT[0][1], .55, 11, 200, 22)
# Second: blue-and-white porcelain around the incense
t = table(1, 90, X0 + T, PAINT[1][1]); [R.add('props', BLUE.at(X0 + T, t, PAINT[1][1] + d * .78, 40 * d, 1.05), light=.8) for d in (-1, 1)]; burner(X0 + T, t, PAINT[1][1], .62, 90)
# Third, seen in the middle: two great vases of plum in flower
t = table(2, 0, CX, Z0 + T); burner(CX, t, Z0 + T, .70); [candle(CX + d * .76, t, Z0 + T, .40) for d in (-1, 1)]
for d, s in ((-1, 5), (1, 8)): h = stand(CX + d * 2.42, Z0 + 1.12, .62, .23); R.add('plain:celadon', vase(MEIPING).at(CX + d * 2.42, h, Z0 + 1.12, k=1.12)); flowers(CX + d * 2.42, h + .62, Z0 + 1.12, 1.75, s, 90 - d * 60, 95)
# Before the windows
h = stand(X0 + 1.02, -11.75, .50, .30); R.add('plain:celadon', vase(MEIPING).at(X0 + 1.02, h, -11.75, k=1.25)); flowers(X0 + 1.02, h + .68, -11.75, 1.9, 21, 110, 110)
h = stand(X0 + 1.15, -13.35, .42, .34); burner(X0 + 1.15, h, -13.35, 1.35, 60)
h = stand(X0 + 1.0, -21.3, .55, .28); R.add('plain:white', vase(YUHU).at(X0 + 1.0, h, -21.3, k=1.5)); flowers(X0 + 1.0, h + .72, -21.3, 1.8, 34, 60, 100); h = stand(X0 + 1.0, -23.2, .80, .24); R.add('props', BLUE.at(X0 + 1.0, h, -23.2, 0, 1.5))
# ── The night outside, and what keeps it there ──
def backdrop():
    """A curved wall far behind the windows: along the west side, then behind the north one"""
    a = np.radians(np.linspace(180, 270, 17)); q = np.vstack([[(-36, 14)], np.column_stack([-28 + 8 * np.cos(a), -29 + 8 * np.sin(a)]), [(-11.97, -37), (-11.97, -25.3)]]); L = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(q, axis=0).T))]); d = np.gradient(q, axis=0); n = np.column_stack([-d[:, 1], d[:, 0]]); n /= np.hypot(*n.T)[:, None]; k = len(q)
    p = np.concatenate([np.column_stack([q[:, 0], np.full(k, y), q[:, 1]]) for y in (-2.6, 13.4)]); m = M(p, np.tile(np.column_stack([n[:, 0], np.zeros(k), n[:, 1]]), (2, 1)), np.column_stack([np.tile(L / L[-1], 2), np.repeat([0, 1], k)]), np.concatenate([[(i, i + 1, k + i + 1), (i, k + i + 1, k + i)] for i in range(k - 1)])); toward = M(p, [CX, 2, -15.5] - p, m.t, m.f); from kit import _outward; return _outward(toward)
R.add('night', backdrop(), light=0)
R.add('mask', *[box(.02, H + 1, L, 0).at(X0 - .22, H / 2, z) for z, L in ((-8.3, 4.6), (-17.4, 4.7), (-24.95, .8))], *[box(.02, LEDGE + .5, L, 0).at(X0 - .22, LEDGE / 2 - .25, z) for z, L in ((-12.8, 4.6), (-22.2, 5.))], *[box(.02, 3., L, 0).at(X0 - .22, TOP + 1.5, z) for z, L in ((-12.8, 4.6), (-22.2, 5.))], box(9, .02, 20, 0).at(CX, H + .02, -15.5), box(.02, 10, 20, 0).at(X1 + .35, 4.4, -15.5), box(9, 10, .02, 0).at(CX, 4.4, Z1 + .25), box(4.9, 10, .02, 0).at(CX, 4.4, Z0 - .22), *[box(1.9, LEDGE + .5, .02, 0).at(CX + d * 3.2, LEDGE / 2 - .25, Z0 - .22) for d in (-1, 1)], *[box(1.9, 3., .02, 0).at(CX + d * 3.2, TOP + 1.5, Z0 - .22) for d in (-1, 1)], light=0)
R.lamp('SUN', (0, 0, 0), 5, (.36, .56, 1.), .012, (18, -15.5, -2.))
R.lamp('AREA', (CX, H - .3, -15.5), 90, (.16, .34, 1.), (6, 17), (CX, 0, -15.5), hidden=True)
R.lamp('AREA', (X1 - .02, 1.9, DOOR), 30, (.30, .5, 1.), (2.2, 3.6), (X0, 1.2, DOOR), hidden=True)
for i, (x, z, ry) in enumerate(PAINT): a = math.radians(ry); R.lamp('SPOT', (x + math.sin(a) * 2.5, 4.75, z + math.cos(a) * 2.5), 150, (1, .84, .62), .12, (x, PY - .1, z), spot_size=1.02, spot_blend=.8)

if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--') + 1:] + ['trial']; w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True; bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (.03, .075, .22, 1); bg.inputs[1].default_value = .25
    R.build(matters(dict(night=((.45, .62, .95), .75), wood=(.075, .085, .12), floor=(.045, .055, .085)), dict(night=OUT + 'night.png', picture1=OUT + 'painting-map.png', picture2=OUT + 'painting-vigour.png', picture3=OUT + 'painting-feast.png')))
    if a[0] == 'trial':
        V = dict(p1=(-13., -17.35, 90), p2=(-13., -8.3, 90), p3=(-15.9, -17.9, 0), walk=(-13.5, -12.4, 58), entry=(-11.6, -23., 90)); names = a[1].split(',') if len(a) > 2 else list(V)
        for n in names: view(OUT + f'g-{n}.jpg', *V[n], samples=int(a[2]) if len(a) > 3 else 40)
    else: R.unwrap(); R.write(posts=pieces.POSTS, flames=pieces.FLAMES, smoke=pieces.SMOKE); R.bake(int(a[1]), int(a[2]))
