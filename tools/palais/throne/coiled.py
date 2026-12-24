"""The dragon that faces whoever comes, coiled on itself: on the marble slab of the stairs, and on top of the gold seal."""
from art import *
unit = lambda v: np.asarray(v, float) / np.linalg.norm(v)

# ── The dragon: a coil around the slab, tail first, that turns in on itself and comes toward us ──
R = .112
pts = [(1.06, -.20, .02), (.98, -.44, .03), (.72, -.63, .05), (.30, -.72, .07), (-.20, -.71, .09), (-.64, -.58, .10), (-.94, -.27, .11), (-1.00, .14, .12), (-.84, .53, .13), (-.46, .78, .14),
       (.04, .84, .15), (.52, .76, .16), (.86, .50, .17), (.95, .12, .18), (.80, -.20, .20), (.50, -.33, .23), (.24, -.20, .26), (.10, .04, .24)]
items = [i for i in dragon(pts, R, [], .25, 1., 1.75, crest=(1.1, .72)) if i[0] not in ('head', 'mane')]
# Its legs lie flat, so that their five claws show: two raised beside its head, two below
LEG = join([leg_core(.02).mesh()] + leg_soft())
def leg(x, y, z, turn, s, side, lift=.12):
    """From (x, y), its knee toward `turn`; `side` -1 for its mirror image."""
    v, f = LEG; c, n = math.cos(turn), math.sin(turn); a, b = v[:, 0] * side, v[:, 1]; up = (v[:, 2] * .8 + .30) * np.clip(.30 + .9 * np.hypot(v[:, 0], v[:, 1]), 0, 1) - .30     # its shoulder sinks in the body
    items.append(('leg', .5, np.stack([a * c - b * n, a * n + b * c, up + np.hypot(a, b) * lift], 1) * s + [x, y, z], f if side == 1 else f[:, ::-1]))
leg(-1.0, .24, .09, math.pi + .42, .215, -1, .15); leg(-.90, -.36, .08, .35, .205, 1, .15); leg(.93, .40, .13, math.pi - .30, .200, 1, .13)
def head(p, ahead, up, s):
    T = unit(ahead); U = np.asarray(up, float); U = unit(U - T * (U @ T)); Sd = np.cross(U, T); put = lambda what, v, f: items.append((what, 1, (v[:, :1] * Sd + v[:, 1:2] * U + v[:, 2:] * T) * s + p, f))
    hc = head_core(.012); put('head', *hc.mesh()); sd, md = head_soft(); put('mane', *join(both(sd) + md)); put('head', *join(both(teeth()) + [tongue()]))
    v, f = ball(EYE, EYE_R, 80, 120); d = unit([.45, -.05, .9]); an = np.arccos(np.clip((v - EYE) @ d / EYE_R, -1, 1)); v = EYE + (v - EYE) * (1 - .16 * np.exp(-((an - .66) / .10) ** 2) - .30 * (an < .26))[:, None]; put('head', *join(both([(v, f)])))
head(np.array([0, .07, .22]), (0, -.16, 1), (0, 1, 0), .47)
