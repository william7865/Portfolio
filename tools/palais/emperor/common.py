"""Shared: paths, timeline, choreography and the pose solver. Metres, Blender axes (z up, he faces -y at rest)."""
import os
import math, numpy as np
from mathutils import Vector, Matrix, Quaternion
S = os.path.join(os.environ['PALAIS_WORK'], 'body')
DATA = S + '/profile/extensions/.user/user_default/mpfb/data'
FPS = 30
PRE = 60                       # frames in which the robe settles on him, before he walks
PAUSE, SITTING, REST = 1.7, 2.2, 1.6     # the walk's own length comes out of the footsteps, below
SCALE = 1.3                    # the site enlarges him by this
# Path of the site, chair units, relative to the throne (x right, z toward the visitor): from behind the
# screen, along the plinth, round its corner; he stops across the seat, then turns to the visitor on the spot
PATH = [(-3.9, -3.3), (-3.1, -3.22), (-2.4, -2.75), (-2.02, -1.7), (-1.92, -.1), (-1.68, .66), (-1.08, 1.02), (-.5, 1.04), (0, 1.0)]
PLACE = (0, .7)                # where he ends up standing, his calves near the seat
SEAT_TOP = .57 / SCALE
SEAT_FRONT = .47 / SCALE
CUSHION_BACK = -.79 / SCALE
THRONE = True                  # the robe meets a seat (not so for the court, ../court)

clamp = lambda x, a=0., b=1.: max(a, min(b, x))
lerp = lambda a, b, t: a + (b - a) * t
def smooth(x, a, b):
    t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t)
def smoother(t):
    t = clamp(t); return t * t * t * (t * (6 * t - 15) + 10)

# ── Path: the same centripetal Catmull-Rom as three.js ──
def _catmull(pts, n=1200):
    P = [np.array(p, float) / SCALE for p in pts]
    P = [2 * P[0] - P[1]] + P + [2 * P[-1] - P[-2]]
    out = []
    segs = len(P) - 3
    for s in range(segs):
        p0, p1, p2, p3 = P[s:s + 4]
        d = [max(1e-4, np.linalg.norm(b - a) ** .5) for a, b in ((p0, p1), (p1, p2), (p2, p3))]
        t1 = (p1 - p0) / d[0] - (p2 - p0) / (d[0] + d[1]) + (p2 - p1) / d[1]
        t2 = (p2 - p1) / d[1] - (p3 - p1) / (d[1] + d[2]) + (p3 - p2) / d[2]
        t1 *= d[1]; t2 *= d[1]
        for i in range(n // segs + (s == segs - 1)):
            t = i / (n // segs)
            out.append((2*t**3 - 3*t*t + 1) * p1 + (t**3 - 2*t*t + t) * t1 + (-2*t**3 + 3*t*t) * p2 + (t**3 - t*t) * t2)
    return np.array(out)
_pts = _catmull(PATH)
_len = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(_pts, axis=0), axis=1))])
LENGTH = _len[-1]
def _at(s): return np.array([np.interp(s, _len, _pts[:, k]) for k in (0, 1)])

CRUISE = .75                   # metres per second: a man nobody hurries
GATHER, SETTLE = .9, 1.1       # seconds to get going, and to come to a stop
TRAVEL = LENGTH / CRUISE + (GATHER + SETTLE) / 2
def _ramp(t, a): u = clamp(t / a); return a * (u ** 3 - u ** 4 / 2) + max(0, t - a)
def _done(e):
    """Metres covered at second e."""
    if e >= TRAVEL: return LENGTH
    return CRUISE * _ramp(max(0, e), GATHER) if e < TRAVEL - SETTLE else LENGTH - CRUISE * _ramp(TRAVEL - e, SETTLE)
def _heading(s, w=.12):
    d = _at(min(LENGTH, s + w)) - _at(max(0, s - w)); return math.atan2(d[0], d[1])

# ── Footsteps: (second it lands, side, seconds the step took). Side 0 is his right ──
FIRST, PACE, SMALL = .62, .72, .56        # first landing, a walking step, a turning step
SWING = .66                    # part of a step during which the free foot travels
HALF = .072                    # feet close together, as under a long robe
_n = round((TRAVEL - .42 - FIRST) / PACE)
STEP = (TRAVEL - .42 - FIRST) / _n
# The last walking step is on the left foot: the right one opens the turn
BEATS = [(FIRST + i * STEP, (_n - i + 1) % 2, STEP) for i in range(_n + 1)]
BEATS += [(BEATS[-1][0] + (i + 1) * SMALL, i % 2, SMALL) for i in range(4)]
TURN = (BEATS[-5][0] + .02, BEATS[-1][0] - .22)
WALK = BEATS[-1][0] + .12
FRAMES = PRE + round((WALK + PAUSE + SITTING + REST) * FPS)

def ground(e):
    """Where he is at second e: position on the floor (Blender x, y) and heading (0 = facing the visitor)."""
    s = _done(e); x, z = _at(s); k = smooth(e, *TURN)
    x += (PLACE[0] / SCALE - _pts[-1, 0]) * k; z += (PLACE[1] / SCALE - _pts[-1, 1]) * k
    return np.array([x, -z]), _heading(s) * (1 - k)

def turn(yaw): return Matrix.Rotation(yaw, 3, 'Z')     # positive yaw turns him toward +x

SLOPE = math.radians(22)      # of the arms while the robe is put on
_plants = {0: [], 1: []}       # (second it lands, x, y, yaw, seconds the step took)
def _plant(side, t, at, dur, half=HALF):
    p, yaw = ground(at)
    o = turn(yaw) @ Vector((half if side else -half, -.02, 0))
    _plants[side].append((t, p[0] + o.x, p[1] + o.y, yaw, dur))
_plant(0, -9, 0, STEP, .095); _plant(1, -9, 0, STEP, .095)
for _i, (_t, _side, _dur) in enumerate(BEATS):
    _last = _i >= len(BEATS) - 2
    # Each foot lands where his body will be when it passes over it
    _plant(_side, _t, WALK if _last else _t + _dur * .56, _dur, .18 if _last else HALF)

def foot(side, e):
    """Ankle-ground point, heading, lift, pitch (positive = toe down)."""
    L = _plants[side]
    i = max(k for k in range(len(L)) if L[k][0] <= e)
    a = L[i]; size = lambda p, q: clamp(math.hypot(q[1] - p[1], q[2] - p[2]) / .8)
    down = -.13 * size(L[i - 1], a) * (1 - smooth(e, a[0], a[0] + .14)) if i else 0      # the heel lands first
    if i + 1 == len(L): return Vector((a[1], a[2], 0)), a[3], 0, down
    b = L[i + 1]; far = size(a, b); start = b[0] - b[4] * SWING
    if e <= start: return Vector((a[1], a[2], 0)), a[3], 0, down + .40 * far * smooth(e, start - .34, start)
    k = (e - start) / (b[0] - start); m = k * k * (3 - 2 * k)
    pitch = lerp(.40, -.13, smooth(k, 0, .8)) * far
    return Vector((lerp(a[1], b[1], m), lerp(a[2], b[2], m), 0)), lerp(a[3], b[3], m), (.022 + .026 * far) * math.sin(math.pi * k), pitch

# The beat his whole body keeps: 0 when the right foot lands, pi when the left one does
_bt = np.array([b[0] for b in BEATS]); _bp = (np.arange(len(BEATS)) + BEATS[0][1]) * math.pi
_bs = np.gradient(_bp, _bt)
def beat(e):
    if e <= _bt[0]: return _bp[0] + (e - _bt[0]) * _bs[0]
    if e >= _bt[-1]: return _bp[-1] + (e - _bt[-1]) * _bs[-1]
    i = int(np.searchsorted(_bt, e, 'right')) - 1; h = _bt[i + 1] - _bt[i]; t = (e - _bt[i]) / h
    return float((2*t**3 - 3*t*t + 1) * _bp[i] + (t**3 - 2*t*t + t) * h * _bs[i] + (-2*t**3 + 3*t*t) * _bp[i + 1] + (t**3 - t*t) * h * _bs[i + 1])
def swagger(e):
    """How much of the walk shows in his body: all of it on the way, less while he turns, none once he stands."""
    return smooth(e, .05, 1.) * lerp(1, .45, smooth(e, TRAVEL - 1.2, TRAVEL - .1)) * (1 - smooth(e, WALK - .6, WALK + .15))

# ── The solver: every bone gets a world rotation; positions follow from the rest skeleton ──
def frame_from(d, pole):
    d = d.normalized(); s = d.cross(pole).normalized(); p = s.cross(d)
    return Matrix((d, s, p)).transposed()
def rot_between(d0, p0, d1, p1): return frame_from(d1, p1) @ frame_from(d0, p0).transposed()
def two_bone(a, target, l1, l2, pole):
    """Middle joint of a limb from a to target, bending toward pole."""
    v = target - a; d = min(v.length, (l1 + l2) * .9985); n = v.normalized()
    x = (l1 * l1 - l2 * l2 + d * d) / (2 * d); h = math.sqrt(max(0, l1 * l1 - x * x))
    p = (pole - n * pole.dot(n)).normalized()
    return a + n * x + p * h, a + n * d

class Rig:
    def __init__(self, arm):
        self.arm = arm
        M = arm.matrix_world
        self.head = {b.name: M @ b.head_local for b in arm.data.bones}
        self.tail = {b.name: M @ b.tail_local for b in arm.data.bones}
        self.rest = {b.name: (M @ b.matrix_local).to_3x3() for b in arm.data.bones}
        self.parent = {b.name: b.parent.name if b.parent else None for b in arm.data.bones}
        self.order = [b.name for b in arm.data.bones if True]
        self.order.sort(key=self.depth)
    def depth(self, n):
        k = 0
        while self.parent[n]: n = self.parent[n]; k += 1
        return k

    def solve(self, e, robe_arms=None):
        """Pose at second e (negative: standing at the start). robe_arms 0..1: arms spread, to put the robe on."""
        H, P = self.head, {}
        R = {}
        I = Matrix.Identity(3)
        sit = smoother((e - WALK - PAUSE) / SITTING) if e > WALK + PAUSE else 0.
        raw = clamp((e - WALK - PAUSE) / SITTING)
        g, yaw = ground(max(0, e))
        walk, ph = swagger(e), beat(e)
        over = math.sin(ph - .3)                         # which leg carries him: 1 the right, -1 the left
        lead = math.cos(ph)                              # which hip is ahead, when its foot lands
        T = turn(yaw)
        # Pelvis
        hip = (H['thigh_l'] + H['thigh_r']) / 2
        bob = walk * (-.026 - .010 * math.cos(2 * (ph - .4)))
        sway = -walk * .020 * over
        lean = math.sin(math.pi * raw) ** 1.0 * .55 * (1 - .15 * raw) + sit * -.07
        tilt = lerp(0, -.10, sit)
        stand = Vector((g[0], g[1], hip.z + .022 + bob)) + T @ Vector((sway, 0, 0))
        # Down and back: a quarter turn about the knees
        a = sit * math.pi / 2
        SEAT = Vector((0, .46, SEAT_TOP + .125))
        down = Vector((g[0], g[1] + (SEAT.y) * math.sin(a), lerp(hip.z + .022, SEAT.z, 1 - math.cos(a)) ))
        pel = stand.lerp(down, smooth(raw, 0, .12)) if raw > 0 else stand
        Rp = T @ Matrix.Rotation(walk * .075 * lead, 3, 'Z') @ Matrix.Rotation(walk * .032 * over, 3, 'Y') @ Matrix.Rotation(lean * .75 + tilt, 3, 'X')
        Rc = T @ Matrix.Rotation(-walk * .045 * lead, 3, 'Z') @ Matrix.Rotation(-walk * .010 * over, 3, 'Y') @ Matrix.Rotation(lean - .055, 3, 'X')      # chest out
        ahead = clamp(ground(max(0, e + .45))[1] - yaw, -.5, .5)       # the eyes go first, the body follows
        Rh = T @ Matrix.Rotation(ahead, 3, 'Z') @ Matrix.Rotation(lean * .35 - .015, 3, 'X')
        def mix(A, B, t): return A.to_quaternion().slerp(B.to_quaternion(), t).to_matrix()
        R['Root'] = I
        R['pelvis'] = Rp
        R['spine_01'] = mix(Rp, Rc, .35); R['spine_02'] = mix(Rp, Rc, .7); R['spine_03'] = Rc
        R['neck_01'] = mix(Rc, Rh, .5); R['head'] = Rh
        P['pelvis'] = pel + Rp @ (H['pelvis'] - hip)
        P['Root'] = Vector((g[0], g[1], 0))
        def follow(n):
            q = self.parent[n]; P[n] = P[q] + R[q] @ (H[n] - H[q])
        for n in ('spine_01', 'spine_02', 'spine_03', 'neck_01', 'head', 'thigh_l', 'thigh_r', 'clavicle_l', 'clavicle_r'): follow(n)
        fwd = T @ Vector((0, -1, 0)); up = Vector((0, 0, 1))
        # Legs. MakeHuman's left is +x
        for sfx, side, d in (('_r', 0, -1), ('_l', 1, 1)):
            f, fy, lift, pitch = foot(side, max(e, -1))
            open_ = sit * .015 * d
            f = f + Vector((open_, 0, 0))
            Rf = turn(fy + d * lerp(.12, .22, sit)) @ Matrix.Rotation(pitch, 3, 'X')
            ankle = H['foot' + sfx]
            ball = H['ball' + sfx]
            toe = Vector((0, ball.y - ankle.y, -ankle.z + .0))       # ankle to the ground under the ball
            base = f + Vector((0, 0, ankle.z + .028 + lift))
            flat = turn(fy + d * .12)
            tgt = base + (flat @ toe - Rf @ toe if pitch > 0 else Vector((0, 0, 0))) if pitch > 0 else base + Vector((0, 0, -.06 * math.sin(pitch)))
            l1 = (H['calf' + sfx] - H['thigh' + sfx]).length; l2 = (H['foot' + sfx] - H['calf' + sfx]).length
            pole = (turn(fy * .5 + yaw * .5) @ Vector((d * lerp(.10, .36, sit), -1, .1)))
            knee, tgt = two_bone(P['thigh' + sfx], tgt, l1, l2, pole)
            d0 = H['calf' + sfx] - H['thigh' + sfx]; e0 = H['foot' + sfx] - H['calf' + sfx]; fp = Vector((0, -1, 0))
            R['thigh' + sfx] = rot_between(d0, fp, knee - P['thigh' + sfx], pole)
            R['calf' + sfx] = rot_between(e0, fp, tgt - knee, pole)
            P['calf' + sfx] = knee; P['foot' + sfx] = tgt; R['foot' + sfx] = Rf
            R['ball' + sfx] = turn(fy + d * .12) @ Matrix.Rotation(min(0, pitch), 3, 'X') if pitch > 0 else Rf
            follow('ball' + sfx)
            # Arms: hands on the belt while he walks, then on the thighs
            R['clavicle' + sfx] = Rc @ Matrix.Rotation(d * -.03, 3, 'Y')
            follow('upperarm' + sfx)
            sh = P['upperarm' + sfx]
            waist = P['spine_03'] + Rc @ Vector((d * .088, -.300 - (.022 if d > 0 else -.018), -.045 + walk * .006 * math.sin(ph * 2)))
            thigh = P['thigh' + sfx].lerp(knee, .74) + Vector((d * .012, 0, .098))
            fl = math.sin(math.pi * clamp(raw * 1.05)) ** 1.2
            k = smooth(raw, .18, .92)
            hand = waist.lerp(thigh, k) + Vector((d * .11, .0, .05)) * fl
            pole_a = Rc @ Vector((d * lerp(1.15, .95, sit), lerp(.22, .6, sit), -.62))      # elbows wide
            L1 = (H['lowerarm' + sfx] - H['upperarm' + sfx]).length; L2 = (H['hand' + sfx] - H['lowerarm' + sfx]).length
            if robe_arms:
                spread = sh + Rc @ Vector((d * math.cos(SLOPE), -.06, -math.sin(SLOPE))) * (L1 + L2) * .985
                hand = hand.lerp(spread, robe_arms) + Rc @ Vector((d * .06, -.16, 0)) * math.sin(math.pi * robe_arms)
                pole_a = pole_a.lerp(Rc @ Vector((0, .6, -.8)), robe_arms)
            elbow, hand = two_bone(sh, hand, L1, L2, pole_a)
            u0 = H['lowerarm' + sfx] - H['upperarm' + sfx]; v0 = H['hand' + sfx] - H['lowerarm' + sfx]
            back = Vector((0, 1, 0))
            R['upperarm' + sfx] = rot_between(u0, back, elbow - sh, pole_a)
            P['lowerarm' + sfx] = elbow; P['hand' + sfx] = hand
            # Hand: at the belt palm toward the belly, on the thigh palm down
            h0 = (H['middle_01' + sfx] - H['hand' + sfx]).normalized()
            across0 = (H['index_01' + sfx] - H['pinky_01' + sfx]).normalized()
            n0 = h0.cross(across0).normalized() * d            # out of the back of the hand
            if n0.z < 0: n0 = -n0
            self.n0 = getattr(self, 'n0', {}); self.n0[sfx] = n0
            hb = Rc @ Vector((-d * .95, -.22, .10)); nb = Rc @ Vector((-d * .18, -.93, .32))
            ht = (T @ Vector((d * -.12, -1, 0))) + Vector((0, 0, -.16)); nt = Vector((d * .08, -.12, 1))
            hd = hb.normalized().lerp(ht.normalized(), k); nn = nb.normalized().lerp(nt.normalized(), k)
            if robe_arms:
                hd = hd.lerp(Rc @ Vector((d * math.cos(SLOPE), 0, -math.sin(SLOPE))), robe_arms); nn = nn.lerp(Rc @ Vector((d * math.sin(SLOPE), 0, math.cos(SLOPE))), robe_arms)
            R['hand' + sfx] = rot_between(h0, n0, hd, nn)
            # The forearm shares the twist of the wrist
            fw = rot_between(v0, back, hand - elbow, pole_a)
            fh = rot_between(v0, n0, hand - elbow, nn)
            R['lowerarm' + sfx] = mix(fw, fh, .55)
            curl = lerp(.22, .16, k)
            for fi, (name, extra) in enumerate((('index', 0), ('middle', .04), ('ring', .08), ('pinky', .12), ('thumb', -.1))):
                prev = R['hand' + sfx]
                for j in (1, 2, 3):
                    n = f'{name}_0{j}{sfx}'
                    c = (curl + extra) * (1 if name != 'thumb' else .35) * (1.0 if j > 1 else .75)
                    axis = h0.cross(n0).normalized()           # bending toward the palm
                    fan = Matrix.Rotation(0, 3, n0) if j > 1 or name == 'thumb' else Matrix.Rotation(d * (fi - 1.5) * lerp(.05, -.02, k), 3, n0)
                    prev = prev @ fan @ Matrix.Rotation(-c, 3, axis)
                    R[n] = prev; follow(n)
        return P, R, dict(root=(g[0], g[1]), yaw=yaw, sit=sit, walk=walk, phase=ph)

    def apply(self, P, R, frame):
        """Key the armature so that every bone has the wanted world rotation and place."""
        Mi = self.arm.matrix_world.inverted(); pose = {}
        for n in self.order:
            m = (R[n] @ self.rest[n]).to_4x4(); m.translation = P[n]
            m = Mi @ m; pose[n] = m
            b = self.arm.data.bones[n]
            base = pose[self.parent[n]] @ b.parent.matrix_local.inverted() @ b.matrix_local if b.parent else b.matrix_local
            pb = self.arm.pose.bones[n]; pb.rotation_mode = 'QUATERNION'
            q0 = pb.rotation_quaternion.copy()
            loc, q, sc = (base.inverted() @ m).decompose()
            if q.dot(q0) < 0: q = -q
            pb.location = loc; pb.rotation_quaternion = q; pb.scale = (1, 1, 1)
            pb.keyframe_insert('location', frame=frame); pb.keyframe_insert('rotation_quaternion', frame=frame)

def second(frame): return (frame - PRE) / FPS
