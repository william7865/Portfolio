"""
The emperor of the great hall never leaves his seat. His head, his hair and his hands come from the
one who walks in (export.py), his clothes from tunic.py; this puts them together.

    python3 tools/palais/emperor/giant.py work/out/emperor.bin work/out/tunic.npz work/out/giant.bin && node tools/palais/pack.mjs work/out/giant.bin public/palais/giant.bin
"""
import json, struct, sys
import numpy as np

data = open(sys.argv[1], 'rb').read()
size = struct.unpack('<I', data[:4])[0]
head = json.loads(data[4:4 + size])
meta, arrays = head['meta'], head['arrays']
TYPES = {'f4': '<f4', 'i2': '<i2', 'u2': '<u2', 'i1': 'i1', 'u1': 'u1'}
raw = lambda k: np.frombuffer(data, TYPES[arrays[k][0]], arrays[k][2], 4 + size + arrays[k][1])
metres = lambda k: raw(k).astype(float).reshape(-1, 3) * meta['scale'][k]
tri = lambda k: raw(k).astype(int).reshape(-1, 3)


def turned(q, v):
    x, y, z, w = q
    u = np.array([x, y, z])
    return v + 2 * np.cross(u, np.cross(u, v) + w * v)


def normals(p, t):
    n = np.zeros_like(p)
    f = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]])
    for i in range(3):
        np.add.at(n, t[:, i], f)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)


parts = raw('parts').reshape(-1, len(meta['parts']), 7)[-1]
bone = {n: (parts[i][:3], parts[i][3:]) for i, n in enumerate(meta['parts'])}
# He looks at the hall, his feet at the origin
feet = (bone['foot_l'][0] + bone['foot_r'][0]) / 2
ground = -meta['foot'][0]
yaw = raw('root').reshape(-1, 3)[-1][2]
c, s = np.cos(yaw), np.sin(yaw)
face = np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
origin = np.array([feet[0], 0, feet[2]])
place = lambda p: (p - origin) @ face.T
aim = lambda n: n @ face.T

out, blobs, at = {}, [], 0


def put(name, a, kind):
    global at
    a = np.asarray(a).ravel()
    b = a.astype(TYPES[kind]).tobytes()
    b += b'\0' * (-len(b) % 4)
    out[name] = [kind, at, int(a.size)]
    blobs.append(b)
    at += len(b)


UNIT = 1 / 16000
marks = {}


def piece(name, p, n, uv, t):
    put(name + '_p', np.round(p / UNIT), 'i2')
    put(name + '_n', np.round(np.clip(n, -1, 1) * 127), 'i1')
    lo, hi = uv.min(0), uv.max(0)
    put(name + '_t', np.round((uv - lo) / np.maximum(hi - lo, 1e-9) * 65535), 'u2')
    marks[name] = {'uv': [*map(float, lo), *map(float, hi - lo)]}
    put(name + '_i', t, 'u2')


# His clothes: for each point, how much of the lamp above him it sees, and how open it is to the hall
worn = np.load(sys.argv[2])
CLOTHES = ('robe', 'panel', 'under', 'tailr', 'taill', 'trousers', 'boots', 'bracers', 'inner', 'collar')
for name in CLOTHES:
    p, n, uv, t, l = (worn[f'{name}_{a}'] for a in ('p', 'n', 'uv', 't', 'l'))
    if len(t) > 60: assert t.max() < 65536
    piece(name, p, n, uv, t)
    put(name + '_l', np.round(np.clip(l, 0, 1) * 255), 'u1')

# His fists rest on his knees
for h, side in (('hand_l', 1), ('hand_r', -1)):
    where, turn = bone[h]
    p, t = metres(h + '_co2'), tri(h + '_tri')
    at_ = worn['wrist'] * [side, 1, 1] + [0, .004, .012]
    piece(h, aim(turned(turn, p)) + at_, aim(turned(turn, normals(p, t))), raw(h + '_uv').reshape(-1, 2), t)

# The head keeps its own axes: it turns
where, turn = bone['head']
marks['neck'] = [*map(float, place(where))]
marks['nod'] = [*map(float, turn)]
piece('head', metres('head_co'), raw('head_n').reshape(-1, 3) / 127, raw('head_uv').reshape(-1, 2), tri('head_tri'))
eye = metres('eye_co')
piece('eye', eye, normals(eye, tri('eye_tri')), raw('eye_uv').reshape(-1, 2), tri('eye_tri'))
strands, long = metres('hair_co'), raw('hair_n').astype(int)
put('hair_co', np.round(strands / UNIT), 'i2')
put('hair_n', long, 'u1')
put('hair_r', np.round(raw('hair_r') * 1e6), 'u2')

box = np.concatenate([worn['robe_p'], worn['boots_p'], place(turned(turn, metres('head_co')) + where)])
marks |= {'unit': UNIT, 'eyes': meta['eyes'], 'ground': ground, 'yaw': float(yaw), 'low': [*map(float, box.min(0))], 'high': [*map(float, box.max(0))]}
h = json.dumps({'meta': marks, 'arrays': out}, separators=(',', ':')).encode()
h += b' ' * (-len(h) % 4)
open(sys.argv[3], 'wb').write(struct.pack('<I', len(h)) + h + b''.join(blobs))
print(4 + len(h) + at, {k: v for k, v in marks.items() if k in ('neck', 'nod', 'low', 'high', 'ground', 'yaw')}, feet)
