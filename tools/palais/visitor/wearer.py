"""
Where the visitor's body is, for those who dress it (clothes.py, gear.py): joints from body.py, a few
axes, and the round shapes cloth is cut around.

Metres; x to his left, y up, z where he looks (at rest), his feet at the origin.
"""
import math, os, sys
import numpy as np
from mathutils import Vector
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'emperor'))
from drape import *

OUT = os.path.join(os.environ['PALAIS_WORK'], 'visitor', 'out')
B = np.load(OUT + '/body.npz')
at = lambda pose, n: site(B[f'{pose}_at_{n}'])
axis = lambda n, v: site(B[f'lowered_turn_{n}'] @ bl(V(*v)))         # a direction of one of his bones
unit = lambda v: np.asarray(v, float) / (np.linalg.norm(v) + 1e-12)
HEART = V(0, 1.1, 0)
POSES = ('raised', 'lowered')

L = {n: at('lowered', n) for n in ('pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'head', 'upperarm_l', 'lowerarm_l', 'hand_l', 'upperarm_r', 'thigh_l', 'thigh_r', 'calf_l', 'calf_r', 'foot_l', 'foot_r')}
side, front = axis('spine_03', (1, 0, 0)), axis('spine_03', (0, 0, 1))
hips = (L['thigh_l'] + L['thigh_r']) / 2; waist = V(hips[0], hips[1] + .115, hips[2] - .005); chest = L['spine_03'] + V(0, .085, 0) + front * .012
# (his left elbow, under the cloak, kept close)
L['lowerarm_l'] = L['lowerarm_l'] - side * .022
neck = L['neck_01'] + V(0, -.012, 0) - front * .008
arm = lambda pose: [at(pose, n + '_r') for n in ('upperarm', 'lowerarm', 'hand')]
# The sleeve ends where the bracer begins
CUFF = .18
# What hangs at his right hip: from the belt, outside the cloak
HANG = waist + V(-.16, -.03, -.13); TIP = V(-.33, .34, -.34); BLADE = unit(TIP - HANG)

def curve(pts, n):
    """A soft line through points."""
    p = np.asarray(pts, float); p = np.concatenate([[2 * p[0] - p[1]], p, [2 * p[-1] - p[-2]]]); out = []
    for s in np.linspace(0, len(pts) - 1, n):
        i = min(int(s), len(pts) - 2); t = s - i; a, b, c, d = p[i:i + 4]; out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.array(out)
def armhole(pose, tree, n):
    """Where the sleeve is sewn to the coat: a ring around his right shoulder, `n` points, and its axes."""
    a, b, _ = arm(pose); d = unit(b - a); w = unit(d * .55 - side * .83); x = unit(np.cross(w, front)); y = np.cross(w, x); c = a + side * .040 - V(0, .012, 0); r = []
    for th in np.arange(n) / n * 2 * math.pi:
        o = x * math.cos(th) + y * math.sin(th); h = tree.ray_cast(Vector(c + o * .17), Vector(-o), .17); r.append(.17 - h[3] if h[0] else .09)
    r = np.array(r)
    for _ in range(3): r = (np.roll(r, 1) + 2 * r + np.roll(r, -1)) / 4
    return c, x, y, r
def far_from(p, a, b):
    """How far points are from a limb, and how far along it, in metres."""
    p = np.asarray(p, float); d = b - a; l = np.linalg.norm(d); d = d / l; k = (p - a) @ d; o = p - a - np.clip(k, 0, l)[..., None] * d
    return np.linalg.norm(o, axis=-1), k

class Shapes:
    """His body in a `room`, `k` metres thicker than he is."""
    def __init__(self, room):
        self.room = room; bone, ball, gx, gy, gz = room.bone, room.ball, room.x, room.y, room.z
        def across(c, w, d, h, s=side, f=front):
            """An egg whose width goes along his shoulders."""
            u = gx - c[0], gy - c[1], gz - c[2]; q = np.sqrt((sum(a * b for a, b in zip(u, s)) / w) ** 2 + (u[1] / h) ** 2 + (sum(a * b for a, b in zip(u, f)) / d) ** 2); return (q - 1) * min(w, d, h)
        self.across = across
        self.legs = blend(.05, *[b for s in 'lr' for b in (bone(L['thigh_' + s], L['calf_' + s], .098, .066, 1), bone(L['calf_' + s], L['foot_' + s], .064, .045, 1))])
    def trunk(self, k):
        bone, ball, across = self.room.bone, self.room.ball, self.across
        return blend(.07, across(chest, .185 + k, .130 + k, .20), across(L['spine_01'] + V(0, .02, 0), .150 + k, .115 + k, .17), ball(hips + V(0, .02, -.01), (.172 + k, .15, .135 + k)),
                     bone(L['upperarm_r'] + side * .05, L['upperarm_l'] - side * .05, .062 + k, .062 + k, 1), bone((L['upperarm_r'] + L['upperarm_l']) / 2 + V(0, .02, -.01), L['neck_01'] + V(0, -.02, 0), .085 + k, .062 + k * .6, 1))
    def arm_l(self, k):
        bone = self.room.bone; return blend(.04, bone(L['upperarm_l'], L['lowerarm_l'], .062 + k, .050 + k, 1), bone(L['lowerarm_l'], L['hand_l'], .048 + k, .034 + k, 1))
    def arm_r(self, pose, k=0):
        bone = self.room.bone; a, b, c = arm(pose); return blend(.03, bone(a, b, .060 + k, .048 + k, 1), bone(b, c, .046 + k, .030 + k, 1))
    def shoulder(self, pose):
        """What the coat has of a sleeve before its armhole."""
        a, b, _ = arm(pose); return self.room.bone(a, lerp(a, b, .4), .071, .066, 1)
