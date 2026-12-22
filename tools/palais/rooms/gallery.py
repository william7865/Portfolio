"""The gallery: three paintings to be met one by one, between windows open on the night. Args: trial | bake size samples"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pieces; from pieces import *
X0, X1, Z0, Z1, H = -19.9, -11.9, -25., -6., 5.4; CX = (X0 + X1) / 2
COLS = [-6.17, -10.55, -15.05, -19.75, -24.8]
PAINT = [(-19.86, -8.3, 90), (-19.86, -17.4, 90), (-15.9, -24.96, 0)]; PW, PH, PY = 3.2, 2., 2.55
DOORS = [-8., -23.]
R = Room('gallery'); pieces.use(R)

def hang(i):
    """The painting in its frame: brocade, gold, rosewood with carved corners"""
    x, z, ry = PAINT[i]; w, h = PW + .30, PH + .30; put = lambda *ms: [place(m, x, z, ry, PY) for m in ms]
    R.add('wood', *put(frame(w, h, [(0, 0), (0, .055), (.012, .07), (.03, .074), (.045, .062), (.06, .058), (.10, .075), (.13, .098), (.155, .098), (.17, .085), (.17, 0)]))); R.add('plain:gold', *put(frame(w - .035, h - .035, [(0, .02), (.002, .05), (.012, .058), (.02, .05), (.02, .02)]), frame(w + .10, h + .10, [(0, .055), (.004, .068), (.012, .068), (.016, .055)]), frame(PW, PH, [(0, .02), (.003, .031), (.012, .031), (.016, .02)])), light=.5, flat=ry)
    R.add('brocade', *put(plate(w, h).at(0, 0, .018))); R.add(f'picture{i + 1}', *put(picture(PW, PH).at(0, 0, .028)))
    for a in (-1, 1):
        for b in (-1, 1): R.add('plain:gold', *put(join(ruyi(.24).at(rz=-45).at(.0, .0), *[ribbon(spiral(-.19 if k else -.03, -.03 if k else -.19, .055, 1.2, 0, 1 if k else -1, 14, .2), .016, .016, 3) for k in (0, 1)]).at(-.10, -.10).at(a * (w / 2 + .085), b * (h / 2 + .085), .085, k=(a, b, 1))), light=.6, flat=ry)
    # Cords and tassels it hangs by
    for a in (-1, 1): R.add('plain:cord', *put(tube([(a * .9, h / 2 + .16, .04), (a * .55, h / 2 + .62, .03)], .010, 5), tube([(a * .55, h / 2 + .62, .03), (a * .55, h / 2 + .70, .03)], .02, 6)), light=.4, flat=ry)


# ── The shell ──
bay = lambda a, b: ((a + b) / 2, abs(a - b))
for k, (a, b) in enumerate(zip(COLS, COLS[1:])):
    z, L = bay(a, b); L -= .30; dado(L, X0, z, 90)
    if k % 2: window(L, X0 - .04, z, 90)
    else: silk(L, X0, z, 90)
def inner(a, b): z, L = bay(a, b); dado(L, X1, z, -90, rich=False); silk(L, X1, z, -90)
for a, b in ((-9.45, -10.38), (-10.72, -14.88), (-15.22, -19.58), (-19.92, -21.55)): inner(a, b)
for z in DOORS:
    R.add('wood', place(frame(2.44, 3.92 * 2, CASING, sides='trl').at(0, 0), X1, z, -90), place(plate(3.0, .52).at(0, 4.18, .001), X1, z, -90)); R.add('plain:gold', place(join(frame(2.40, 3.90 * 2, BEAD, sides='trl').at(0, 0, .03), ruyi(.5).at(0, 4.08, .03), *[scrolls(.9, .22, 2, .02, d).at(d * .8, 4.2, .02) for d in (-1, 1)]), X1, z, -90), light=.4, flat=-90)
    for d in (-1, 1): R.add('chased', place(wing(.55, .34).at(d * 1.22, 3.92, .02, k=(-d, 1, 1)), X1, z, -90), light=.4, flat=-90)
R.add('silk', *[place(plate(L, 3.4).at(0, 2.7, .001), X1, z, -90) for z, L in ((-24.4, .6), (-6.5, .5))])
for z, ry, s in ((Z1, 180, 1), (Z0, 0, -1)):
    if s > 0: dado(7.6, CX, z, ry); silk(7.6, CX, z, ry)
    else:
        dado(7.6, CX, z, ry); silk(4.55, CX, z, ry)
        for d in (-1, 1): window(1.36, CX + d * 3.1, z, ry, leaves=1); R.add('wood', box(.16, 3.45, .12, .01, 'zyY').at(CX + d * 2.36, 2.7, z + .06))
for z in COLS: [column(x, z) for x in (X0 + .10, X1 - .10)]
for x in (X0, X1): R.add('painted', painted(Z1 - Z0, .44, .16, 'yYxX').at(x + (.05 if x == X0 else -.05), 4.64, (Z0 + Z1) / 2, 90), light=.7)
for z in (Z0, Z1): R.add('painted', painted(X1 - X0, .44, .16, 'yYxX').at(CX, 4.64, z + (.05 if z == Z0 else -.05)), light=.7)
for z in COLS[1:4]: R.add('painted', painted(X1 - X0 - .1, .42, .34, 'xX').at(CX, 4.93, z)); [R.add('chased', wing(.8, .42).at(x + d * .17, 4.71, z, k=(d, 1, 1.3)), light=.4, flat=0) for x, d in ((X0 + .1, 1), (X1 - .1, -1))]
for z in COLS: [R.add('chased', place(wing(.5, .30).at(d * .17, 4.42, .12, k=(d, 1, 1)), X0, z, 90), light=.4, flat=90) for d in (-1, 1) if Z0 < z + d * -.4 < Z1]
R.add('wood', *[box(X1 - X0, .12, .14, .01, 'zxXY').at(CX, 4.92, z + d * .10, 0 if d > 0 else 180) for z, d in ((Z0, 1), (Z1, -1))], *[box(Z1 - Z0, .12, .14, .01, 'zxXY').at(x + d * .10, 4.92, (Z0 + Z1) / 2, 90 * d) for x, d in ((X0, 1), (X1, -1))], light=.5)
c = plate(X1 - X0, Z1 - Z0).at(rx=90).at(CX, H - .06, (Z0 + Z1) / 2); c.t = c.t / .8; R.add('coffer', c, light=.6); R.add('wood', *[box(.07, .09, Z1 - Z0, .008, 'Yz Z').at(X0 + i * .8, H - .1, (Z0 + Z1) / 2) for i in range(11)], *[box(X1 - X0, .08, .07, .008, 'YxX').at(CX, H - .1, Z0 + .3 + i * .8) for i in range(24)], light=.35)
R.add('floor', plate(X1 - X0 + .45, Z1 - Z0).at(rx=-90).at(CX + .225, 0, (Z0 + Z1) / 2))
m = plate(2.5, 16.8).at(rx=-90).at(-15.6, .014, -15.5); m.t = np.column_stack([m.t[:, 0] / 2.5, m.t[:, 1] / 16.8 * 4]); R.add('runner', m); R.add('plain:blue', *[box(.02, .014, 16.8, 0, 'y').at(-15.6 + d * 1.255, .007, -15.5) for d in (-1, 1)], light=.3)

R.add('wood', *[place(plate(L, H - 4.40).at(0, (H + 4.40) / 2, .001), x, z, ry) for L, x, z, ry in ((Z1 - Z0, X0, (Z0 + Z1) / 2, 90), (Z1 - Z0, X1, (Z0 + Z1) / 2, -90), (X1 - X0, CX, Z0, 0), (X1 - X0, CX, Z1, 180))], light=.5)

# ── What stands in it ──
for i in range(3): hang(i)
for z in COLS[1:4]: lantern(X0 + 1.25, 4.05, z, ry=15, drop=.68)
for d in (-1, 1): lantern(CX + d * 3.0, 4.05, Z0 + 1.0, drop=1.2)
lantern(X1 - 1.25, 4.05, COLS[2], drop=.68)
# First painting: blue-and-white porcelain around the incense
t = table(0, 90, X0 + .34, PAINT[0][1]); [R.add('props', BLUE.at(X0 + .33, t, PAINT[0][1] + d * .78, 40 * d, 1.05), light=.8) for d in (-1, 1)]; burner(X0 + .34, t, PAINT[0][1], .62, 90)
# Second: candles and a jade-green vase
t = table(1, 90, X0 + .34, PAINT[1][1]); [candle(X0 + .34, t, PAINT[1][1] + d * .72, .36) for d in (-1, 1)]; R.add('plain:celadon', vase(YUHU).at(X0 + .33, t, PAINT[1][1], k=.92)); flowers(X0 + .33, t + .42, PAINT[1][1], .55, 11, 200, 22)
# Third, seen in the middle: two great vases of plum in flower
t = table(2, 0, CX, Z0 + .34); burner(CX, t, Z0 + .34, .70); [candle(CX + d * .76, t, Z0 + .34, .40) for d in (-1, 1)]
for d, s in ((-1, 5), (1, 8)): h = stand(CX + d * 2.55, Z0 + .52, .62, .23); R.add('plain:oxblood', vase(MEIPING).at(CX + d * 2.55, h, Z0 + .52, k=1.12)); flowers(CX + d * 2.55, h + .62, Z0 + .52, 1.75, s, 90 - d * 60, 95)
# Before the windows
h = stand(X0 + .62, -11.75, .50, .30); R.add('plain:celadon', vase(MEIPING).at(X0 + .62, h, -11.75, k=1.25)); flowers(X0 + .62, h + .68, -11.75, 1.9, 21, 110, 110)
h = stand(X0 + .95, -13.35, .42, .34); burner(X0 + .95, h, -13.35, 1.35, 60)
h = stand(X0 + .60, -21.3, .55, .28); R.add('plain:white', vase(YUHU).at(X0 + .60, h, -21.3, k=1.5)); flowers(X0 + .60, h + .72, -21.3, 1.8, 34, 60, 100); h = stand(X0 + .55, -23.6, .80, .24); R.add('props', BLUE.at(X0 + .55, h, -23.6, 0, 1.5))
h = stand(X0 + .75, Z1 - .62, .72, .25); R.add('plain:celadon', vase(MEIPING).at(X0 + .75, h, Z1 - .62, k=1.05)); 
# ── The night outside, and what keeps it there ──
def backdrop():
    """A curved wall far behind the windows: along the west side, then behind the north one"""
    a = np.radians(np.linspace(180, 270, 17)); q = np.vstack([[(-36, 14)], np.column_stack([-28 + 8 * np.cos(a), -29 + 8 * np.sin(a)]), [(-11.97, -37), (-11.97, -25.3)]]); L = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(q, axis=0).T))]); d = np.gradient(q, axis=0); n = np.column_stack([-d[:, 1], d[:, 0]]); n /= np.hypot(*n.T)[:, None]; k = len(q)
    p = np.concatenate([np.column_stack([q[:, 0], np.full(k, y), q[:, 1]]) for y in (-2.6, 13.4)]); m = M(p, np.tile(np.column_stack([n[:, 0], np.zeros(k), n[:, 1]]), (2, 1)), np.column_stack([np.tile(L / L[-1], 2), np.repeat([0, 1], k)]), np.concatenate([[(i, i + 1, k + i + 1), (i, k + i + 1, k + i)] for i in range(k - 1)])); toward = M(p, [CX, 2, -15.5] - p, m.t, m.f); from kit import _outward; return _outward(toward)
R.add('night', backdrop(), light=0)
R.add('mask', *[box(.02, H + 1, L, 0).at(X0 - .22, H / 2, z) for z, L in ((-8.3, 4.6), (-17.4, 4.5), (-25.3, .9))], *[box(.02, .98, L, 0).at(X0 - .22, .49, z) for z, L in ((-12.8, 4.6), (-22.4, 5.2))], *[box(.02, 1.6, L, 0).at(X0 - .22, 5.2, z) for z, L in ((-12.8, 4.6), (-22.4, 5.2))], box(9, .02, 20, 0).at(CX, H + .02, -15.5), box(.02, 7, 20, 0).at(X1 + .35, 3, -15.5), box(9, 7, .02, 0).at(CX, 3, Z1 + .25), box(6.1 - 1.4, 7, .02, 0).at(CX, 3, Z0 - .22), *[box(1.9, 1, .02, 0).at(CX + d * 3.2, .46, Z0 - .22) for d in (-1, 1)], *[box(1.9, 1.6, .02, 0).at(CX + d * 3.2, 5.24, Z0 - .22) for d in (-1, 1)], light=0)
R.lamp('SUN', (0, 0, 0), 30, (.42, .60, 1.), .012, (20 * .9, -15.5, -9.))
for z in DOORS: R.lamp('AREA', (X1 - .02, 1.9, z), 90, (1, .52, .24), (2.2, 3.6), (X0, 1.2, z))
for i, (x, z, ry) in enumerate(PAINT): a = math.radians(ry); R.lamp('SPOT', (x + math.sin(a) * 2.5, 4.75, z + math.cos(a) * 2.5), 130, (1, .80, .56), .12, (x, PY - .15, z), spot_size=1.15, spot_blend=.75)

if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--') + 1:] + ['trial']; w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True; bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (.035, .075, .20, 1); bg.inputs[1].default_value = .3
    R.build(matters(dict(glow=((1, .60, .27), 170.), night=((1, 1, 1), 1.6), wood=(.60, .46, .44), floor=(.30, .29, .31)), dict(night=OUT + 'night.png', picture1=OUT + 'painting-map.png', picture2=OUT + 'painting-vigour.png', picture3=OUT + 'painting-feast.png')))
    if a[0] == 'trial':
        V = dict(p1=(-13., -8.3, 90), p2=(-13., -17.35, 90), p3=(-15.9, -17.9, 0), walk=(-13.5, -12.4, 58), entry=(-11.4, -8.3, 88)); names = a[1].split(',') if len(a) > 2 else list(V)
        for n in names: view(OUT + f'g-{n}.jpg', *V[n], samples=int(a[2]) if len(a) > 3 else 40)
    else: R.unwrap(); R.write(lanterns=pieces.LAMPS, flames=pieces.FLAMES, smoke=pieces.SMOKE); R.bake(int(a[1]), int(a[2]))
