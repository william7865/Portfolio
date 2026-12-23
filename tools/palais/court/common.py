"""The court: the emperor's skeleton and tailor (../emperor), another life. He waits, kneels, then bows to the ground."""
import os, sys, math, importlib.util
HERE = os.path.dirname(os.path.abspath(__file__)); EMPEROR = os.path.join(HERE, '..', 'emperor')
_s = importlib.util.spec_from_file_location('emperor_common', os.path.join(EMPEROR, 'common.py'))
_m = importlib.util.module_from_spec(_s); _s.loader.exec_module(_m)
globals().update({k: v for k, v in vars(_m).items() if not k.startswith('__')})
from mathutils import Vector, Matrix, Quaternion
HOME = S                                        # what the emperor already needs: MPFB, its models
S = os.path.join(os.environ['PALAIS_WORK'], 'court'); os.makedirs(S + '/out', exist_ok=True)

THRONE = False                                  # nothing to sit on
KNEEL, BOW, END_ = (.25, 1.75), (2.15, 3.55), 4.3        # seconds: down on his knees, a pause, down to the ground
WALK, PAUSE, SITTING, REST = 0., 0., 0., END_
FRAMES = PRE + round(END_ * FPS)
KNEE = .062                                     # a knee on the ground, under the cloth
FEET = .085                                     # half the space between his feet

def ground(e): return np.array([0., 0.]), 0.

def key(e, *ks):
    """Between poses: ks = (second, value), eased."""
    if e <= ks[0][0]: return ks[0][1]
    for (a, p), (b, q) in zip(ks, ks[1:]):
        if e <= b: return p + (q - p) * smoother((e - a) / (b - a))
    return ks[-1][1]

class Rig(Rig):
    def solve(self, e, robe_arms=None):
        H, P, R = self.head, {}, {}
        I = Matrix.Identity(3); hip = (H['thigh_l'] + H['thigh_r']) / 2; rot = lambda a: Matrix.Rotation(a, 3, 'X')
        l1 = (H['calf_l'] - H['thigh_l']).length; l2 = (H['foot_l'] - H['calf_l']).length
        k0, k1 = KNEEL; km = lerp(k0, k1, .56); b0, b1 = BOW
        ky = -.05                                                    # where his knees meet the ground
        up = Vector((0, .0, hip.z + .018)); on = Vector((0, ky + .015, KNEE + l1 * .995))
        fold = math.radians(33); low = Vector((0, ky + l1 * math.cos(fold), KNEE + l1 * math.sin(fold) + .01))
        half = Vector((0, .10, lerp(up.z, on.z, .60)))
        pel = key(e, (k0, up), (km, half), (k1, on), (b0, on), (b1, low))
        # He leans a little as he goes down, then his back rounds until his forehead nears the ground
        dip = math.sin(math.pi * clamp((e - k0) / (k1 - k0))) * .20
        lean = key(e, (b0, 0.), (b1, 1.)); wait = .035
        rp = wait + dip * .7 + lean * math.radians(64); rc = wait + dip + lean * math.radians(97); rh = .30 + dip * .5 + lean * math.radians(88)
        Rp, Rc, Rh = rot(rp), rot(rc), rot(rh)
        def mix(A, B, t): return A.to_quaternion().slerp(B.to_quaternion(), t).to_matrix()
        R['Root'] = I; R['pelvis'] = Rp
        R['spine_01'] = mix(Rp, Rc, .4); R['spine_02'] = mix(Rp, Rc, .75); R['spine_03'] = Rc
        R['neck_01'] = mix(Rc, Rh, .5); R['head'] = Rh
        P['pelvis'] = pel + Rp @ (H['pelvis'] - hip); P['Root'] = Vector((0, 0, 0))
        def follow(n):
            q = self.parent[n]; P[n] = P[q] + R[q] @ (H[n] - H[q])
        for n in ('spine_01', 'spine_02', 'spine_03', 'neck_01', 'head', 'thigh_l', 'thigh_r', 'clavicle_l', 'clavicle_r'): follow(n)
        for sfx, d, t0, t1 in (('_r', -1, k0, km + .12), ('_l', 1, km - .25, k1)):
            # One foot slides back and its knee goes down, then the other joins it
            a0 = Vector((d * FEET, 0, H['foot' + sfx].z + .028)); a1 = Vector((d * (FEET + .01), ky + l2, .088))
            m = smoother((e - t0) / (t1 - t0)); ank = a0.lerp(a1, m) + Vector((0, 0, .05)) * math.sin(math.pi * m)
            toe = lerp(0, math.radians(158), smooth(m, .1, 1))
            Rf = Matrix.Rotation(d * lerp(.10, -.04, m), 3, 'Z') @ rot(toe)
            pole = Vector((d * .05, -1, lerp(.1, -.35, m)))
            knee, tgt = two_bone(P['thigh' + sfx], ank, l1, l2, pole)
            fp = Vector((0, -1, 0)); d0 = H['calf' + sfx] - H['thigh' + sfx]; e0 = H['foot' + sfx] - H['calf' + sfx]
            R['thigh' + sfx] = rot_between(d0, fp, knee - P['thigh' + sfx], pole); R['calf' + sfx] = rot_between(e0, fp, tgt - knee, pole)
            P['calf' + sfx] = knee; P['foot' + sfx] = tgt; R['foot' + sfx] = Rf; R['ball' + sfx] = Rf @ rot(-.5 * math.sin(math.pi * m)); follow('ball' + sfx)
            # Hands joined before his chest, around the tablet; on the ground in the end
            R['clavicle' + sfx] = Rc @ Matrix.Rotation(d * -.03, 3, 'Y'); follow('upperarm' + sfx)
            sh = P['upperarm' + sfx]; L1 = (H['lowerarm' + sfx] - H['upperarm' + sfx]).length; L2 = (H['hand' + sfx] - H['lowerarm' + sfx]).length
            joined = P['spine_03'] + Rc @ Vector((d * .070, -.345, .015 + (.028 if d > 0 else 0)))
            flat = Vector((d * .115, ky - .42, .055)); g = smooth(lean, .10, .95)
            hand = joined.lerp(flat, g) + Vector((0, -.05, .03)) * math.sin(math.pi * g)
            pole_a = (Rc @ Vector((d * 1.0, .10, -.80))).lerp(Vector((d * 1.0, .5, .35)), g)
            if robe_arms:
                spread = sh + Rc @ Vector((d * math.cos(SLOPE), -.06, -math.sin(SLOPE))) * (L1 + L2) * .985
                hand = hand.lerp(spread, robe_arms) + Rc @ Vector((d * .06, -.16, 0)) * math.sin(math.pi * robe_arms)
                pole_a = pole_a.lerp(Rc @ Vector((0, .6, -.8)), robe_arms)
            elbow, hand = two_bone(sh, hand, L1, L2, pole_a)
            u0 = H['lowerarm' + sfx] - H['upperarm' + sfx]; v0 = H['hand' + sfx] - H['lowerarm' + sfx]; back = Vector((0, 1, 0))
            R['upperarm' + sfx] = rot_between(u0, back, elbow - sh, pole_a); P['lowerarm' + sfx] = elbow; P['hand' + sfx] = hand
            h0 = (H['middle_01' + sfx] - H['hand' + sfx]).normalized(); across0 = (H['index_01' + sfx] - H['pinky_01' + sfx]).normalized()
            n0 = h0.cross(across0).normalized() * d
            if n0.z < 0: n0 = -n0
            hd = (Rc @ Vector((-d * .80, -.45, .30))).normalized().lerp(Vector((-d * .28, -1, -.05)).normalized(), g)
            nn = (Rc @ Vector((d * .30, -.88, .20))).normalized().lerp(Vector((0, -.06, 1)), g)
            if robe_arms:
                hd = hd.lerp(Rc @ Vector((d * math.cos(SLOPE), 0, -math.sin(SLOPE))), robe_arms); nn = nn.lerp(Rc @ Vector((d * math.sin(SLOPE), 0, math.cos(SLOPE))), robe_arms)
            R['hand' + sfx] = rot_between(h0, n0, hd, nn)
            fw = rot_between(v0, back, hand - elbow, pole_a); fh = rot_between(v0, n0, hand - elbow, nn); R['lowerarm' + sfx] = mix(fw, fh, .55)
            curl = lerp(.62, .10, g); axis = h0.cross(n0).normalized()
            for name, extra in (('index', 0), ('middle', .04), ('ring', .08), ('pinky', .12), ('thumb', -.1)):
                prev = R['hand' + sfx]
                for j in (1, 2, 3):
                    n = f'{name}_0{j}{sfx}'; prev = prev @ Matrix.Rotation(-(curl + extra) * (1 if name != 'thumb' else .35), 3, axis); R[n] = prev; follow(n)
        return P, R, dict(root=(0., 0.), yaw=0., lean=lean)
