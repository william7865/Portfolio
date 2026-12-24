"""The dragon in relief, seen from the front: white is high. Args: tall|round width samples"""
import sys, time; import os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np, math
from parts import *; from show import *
OUT = os.environ['PALAIS_WORK'] + '/dragon/out/'; argv = sys.argv[sys.argv.index('--') + 1:]; t0 = time.time()
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
sm = lambda x, a, b: float(S(np.float64(x), a, b)); girth = lambda t: .1 + .9 * sm(t, 0, .42) - .34 * sm(t, .74, .97)
SKIN = np.fromfile(OUT + 'skin.raw', np.uint8).reshape(512, 1024).astype(np.float32) / 255
def dragon(pts, R, legs, splay, head, legk, h=.015, crest=(1., .66)):
    """Same construction as on the site, with the full sculpture and real scales: (what, how far along the body, points, faces), the body first. `crest`: how big its fins are, how far apart."""
    N = 1800; M = 288; P = catmull(pts, 400); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]); Q = np.stack([np.interp(np.linspace(0, L[-1], N + 1), L, P[:, i]) for i in range(3)], 1)
    k = np.exp(-(np.arange(-40, 41) / 16.) ** 2); k /= k.sum(); Q = np.stack([np.convolve(np.pad(Q[:, i], 40, mode='reflect', reflect_type='odd'), k, 'valid') for i in range(3)], 1); T = np.gradient(Q, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]
    U = np.stack([-T[:, 1], T[:, 0], np.full(len(T), .3)], 1); U -= T * (U * T).sum(1)[:, None]; U /= np.linalg.norm(U, axis=1)[:, None]; Sd = np.cross(U, T); ln = L[-1]
    fr = lambda t: (lambda i: (Q[i], T[i], U[i], Sd[i]))(int(round(t * N))); items = []
    put = lambda what, at, v, f, p, F_, s, turn=0.: items.append((what, at, (lambda c, n: ((v[:, :1] * c - v[:, 1:2] * n) * F_[3] + (v[:, :1] * n + v[:, 1:2] * c) * F_[2] + v[:, 2:] * F_[1]) * s + p)(math.cos(turn), math.sin(turn)), f))
    t = np.linspace(0, 1, N + 1); r = R * np.array([girth(x) for x in t]); r *= np.prod([1 + .13 * np.exp(-(((t - a) * ln) / (R * 1.3)) ** 2) for a, _ in legs], axis=0); al = np.concatenate([[0], np.cumsum(ln / N / (math.pi * np.maximum(.3 * R, r[1:])))]); a = np.arange(M) / M * 2 * math.pi - math.pi / 2; c, s_ = np.cos(a), np.sin(a); s2 = np.where(s_ < 0, s_ * .86, s_ * 1.12)
    hh = SKIN[(511 - np.floor((al[:, None] % 1) * 512).astype(int)).clip(0, 511), (np.arange(M)[None] * 1024 // M)]; hh = (hh + np.roll(hh, 1, 0) + np.roll(hh, 1, 1)) / 3; k = r[:, None] * (1 + .11 * (hh - .4)); B_ = Q[:, None] + Sd[:, None] * (c * k)[..., None] + U[:, None] * (s2 * k)[..., None]
    i, j = np.meshgrid(np.arange(N), np.arange(M), indexing='ij'); q = np.stack([i * M + j, i * M + (j + 1) % M, (i + 1) * M + (j + 1) % M, (i + 1) * M + j], -1).reshape(-1, 4); items.append(('body', np.repeat(t, M), B_.reshape(-1, 3), q))
    fv, ff = join(fin()); x = R * .9
    while x < ln * .96: F_ = fr(x / ln); rr = R * girth(x / ln); put('fin', x / ln, fv, ff, F_[0] + F_[2] * rr * 1.06, F_, rr * .95 * crest[0]); x += rr * crest[1]
    lc = leg_core(.02); lp, lq = lc.mesh(); lv, lf = join([(lp, lq)] + [(v, f) for v, f in leg_soft()]); tilt = math.atan2(1.05 - splay, splay)
    for a_, side in legs: F_ = fr(a_); out = F_[3] * side * math.cos(tilt) - F_[2] * math.sin(tilt); put('leg', a_, lv * [side, 1, 1], lf if side == 1 else lf[:, ::-1], F_[0] + out * R * .42, F_, R * .92 * legk, -side * tilt)
    F_ = fr(0); put('tail', 0, *join(tail()), F_[0], F_, R * .72)
    hc = head_core(h); hp, hq = hc.mesh(); sd, md = head_soft(); F_ = fr(1); hs = R * head; ps = F_[0] + F_[1] * R * .4; put('head', 1, hp, hq, ps, F_, hs); put('mane', 1, *join(both(sd) + md), ps, F_, hs); put('head', 1, *join(both(teeth()) + [tongue()]), ps, F_, hs)
    # the eye in relief: ball, ring, pupil
    v, f = ball(EYE, EYE_R, 80, 120); d = np.array([.70, -.12, .72]); d /= np.linalg.norm(d); an = np.arccos(np.clip((v - EYE) @ d / EYE_R, -1, 1)); v = EYE + (v - EYE) * (1 - .16 * np.exp(-((an - .66) / .10) ** 2) - .30 * (an < .26))[:, None]; put('head', 1, *join(both([(v, f)])), ps, F_, hs)
    return items
whole = lambda *a: join([(v, f) for *_, v, f in dragon(*a)])
if __name__ == '__main__':
    WHICH, RES, SAMP = argv[0], int(argv[1]), int(argv[2])
    if WHICH == 'tall':
        pts = [(-.30, -.97, 0), (-.02, -.93, 0), (.27, -.80, .02), (.28, -.58, .04), (-.02, -.46, .06), (-.28, -.34, .08), (-.30, -.11, .1), (-.04, .01, .12), (.25, .10, .14), (.31, .32, .17), (.08, .46, .20), (-.20, .52, .24), (-.30, .72, .28), (-.14, .87, .31), (.05, .84, .34), (.16, .79, .36)]
        V, F = whole(pts, .068, [(.33, 1), (.45, -1), (.66, 1), (.785, -1)], .2, 1.5, 1.2); half = 1.08; asp = .5
    else:
        pts = []
        for i in range(34): k = i / 33; a = -.30 * math.pi - k * 3.08 * math.pi; r = .80 - .02 * math.sin(k * 40) - .56 * sm(k, .40, 1); pts.append((math.cos(a) * r, math.sin(a) * r, k * .42))
        V, F = whole(pts, .088, [(.27, 1), (.40, -1), (.60, 1), (.74, -1)], .2, 1.75, 1.15); half = 1.06; asp = 1.
    print('built', len(F), round(time.time() - t0), 's')
    m = bpy.data.materials.new('h'); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; Lk = nt.links; N.clear(); out = N.new('ShaderNodeOutputMaterial'); em = N.new('ShaderNodeEmission'); Lk.new(em.outputs[0], out.inputs[0])
    def M(op, a, b=0., c=0.):
        n = N.new('ShaderNodeMath'); n.operation = op
        for i, x in enumerate((a, b, c)): Lk.new(x, n.inputs[i]) if hasattr(x, 'links') else setattr(n.inputs[i], 'default_value', x)
        return n.outputs[0]
    g = N.new('ShaderNodeNewGeometry'); sp = N.new('ShaderNodeSeparateXYZ'); Lk.new(g.outputs['Position'], sp.inputs[0]); sn = N.new('ShaderNodeSeparateXYZ'); Lk.new(g.outputs['Normal'], sn.inputs[0]); ao = N.new('ShaderNodeAmbientOcclusion'); ao.samples = 8; ao.inputs['Distance'].default_value = .05
    z = M('MULTIPLY', sp.outputs[1], -1.); nz = M('POWER', M('MAXIMUM', M('MULTIPLY', sn.outputs[1], -1.), 0.), .6)
    h = M('MULTIPLY', M('ADD', M('ADD', .30, M('MULTIPLY', nz, .30)), M('MULTIPLY', z, .55)), M('MULTIPLY_ADD', M('POWER', ao.outputs['AO'], 1.3), .62, .38)); Lk.new(M('MINIMUM', h, 1.), em.inputs[0])
    obj('d', V, tri(F) if F.shape[1] == 4 else F, m); gpu(); sc = bpy.context.scene; sc.cycles.use_denoising = False; sc.cycles.samples = SAMP; sc.render.film_transparent = True; sc.view_settings.view_transform = 'Raw'; sc.display_settings.display_device = 'sRGB'
    cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = 2 * half; o = bpy.data.objects.new('c', cam); sc.collection.objects.link(o); o.location = (0, -5, 0); o.rotation_euler = (math.pi / 2, 0, 0); sc.camera = o
    sc.render.resolution_x = RES; sc.render.resolution_y = int(RES / asp); sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.filepath = OUT + f'art-{WHICH}.png'; bpy.ops.render.render(write_still=True); print('done', round(time.time() - t0), 's')
