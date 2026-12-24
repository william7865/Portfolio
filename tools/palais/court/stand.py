"""
Those who light the way only stand and greet: this keeps the first instant of the gesture made by
export.py, as plain geometry.

    python3 tools/palais/court/stand.py work/out/court.bin work/out/stand.bin && node tools/palais/pack.mjs work/out/stand.bin public/palais/court.bin
    python3 tools/palais/court/stand.py work/out/court-low.bin work/out/stand-low.bin && node tools/palais/pack.mjs work/out/stand-low.bin public/palais/court-low.bin

Metres; what is worn on top (trim, hands, heads) already sits in its place.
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


def turned(q, v):
    """Each point of `v` by its own quaternion."""
    u, w = q[:, :3], q[:, 3:]
    return v + 2 * np.cross(u, np.cross(u, v) + w * v)


def normals(p, t):
    n = np.zeros_like(p)
    f = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]])
    for i in range(3):
        np.add.at(n, t[:, i], f)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)


# ── The robe: its average shape, and so much of each way of deforming it ──
k, big = meta['k'], meta['big']
way = np.concatenate([raw('basis16').reshape(big, -1) / 32767, raw('basis8').reshape(k - big, -1) / 127])
robe = metres('mean') + (raw('coef')[:k] @ way).reshape(-1, 3)
src, tri = raw('robe_v').astype(int), raw('robe_i').astype(int).reshape(-1, 3)
made = {'robe': (robe[src], normals(robe, src[tri])[src], None)}

# ── What does not bend follows its part of the body ──
parts = raw('parts').reshape(meta['frames'], -1, 7)[0].astype(float)
grip = float(raw('grip')[0])
for s in ('trim', 'hands', 'head0', 'head1', 'head2'):
    p = metres(s + '_co')
    if s == 'hands':
        p = p * (1 - grip) + metres(s + '_co2') * grip
    of = parts[raw(s + '_part')]
    made[s] = (turned(of[:, 3:], p) + of[:, :3], turned(of[:, 3:], raw(s + '_n').astype(float).reshape(-1, 3) / 127), raw(s + '_kind'))

UNIT = 1 / 16000
out, blobs, at = {}, [], 0


def put(name, a):
    global at
    b = a.tobytes()
    b += b'\0' * (-len(b) % 4)
    out[name] = [a.dtype.str[1:], at, a.size]
    blobs.append(b)
    at += len(b)


for s, (p, n, kind) in made.items():
    assert np.abs(p).max() / UNIT < 32767
    put(s + '_p', np.round(p / UNIT).astype('<i2'))
    put(s + '_n', np.round(n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9) * 127).astype('i1'))
    put(s + '_t', raw(s + '_uv').astype('<u2'))
    put(s + '_i', raw(s + '_i').astype('<u2'))
    if kind is not None:
        put(s + '_k', kind.astype('u1'))
h = json.dumps(dict(meta=dict(unit=UNIT), arrays=out), separators=(',', ':')).encode()
h += b' ' * (-len(h) % 4)
open(sys.argv[2], 'wb').write(struct.pack('<I', len(h)) + h + b''.join(blobs))
print(sys.argv[2], (at + len(h)) // 1024, 'KB,', {s: len(v[0]) for s, v in made.items()})
