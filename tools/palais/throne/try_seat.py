import sys; import os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, time, math, numpy as np
from show import *; import seat
a = sys.argv[sys.argv.index('--') + 1:]; light = 'low' in a; T0 = time.time()
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
def mat(silk):
    m = gold('silk' if silk else 'gold'); nt = m.node_tree; N = nt.nodes; b = N['Principled BSDF']; at = N.new('ShaderNodeVertexColor'); at.layer_name = 'red'; mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; src = b.inputs['Base Color'].links[0].from_socket
    nt.links.new(at.outputs[0], mx.inputs[0]); nt.links.new(src, mx.inputs[6]); mx.inputs[7].default_value = (.36, .012, .006, 1); nt.links.new(mx.outputs[2], b.inputs['Base Color']); s = N.new('ShaderNodeMath'); s.operation = 'SUBTRACT'; s.inputs[0].default_value = 1; nt.links.new(at.outputs[0], s.inputs[1]); nt.links.new(s.outputs[0], b.inputs['Metallic']); return m
M = {k: mat(k == 'silk') for k in ('gold', 'silk')}; n = 0; tot = 0
for p in seat.PIECES:
    v, f, r, _ = seat.build(p, light); o = obj('p', v, f, M[p['mat']]); n += len(f)
    if not light:
        c = o.data.color_attributes.new('red', 'FLOAT_COLOR', 'POINT'); q = np.zeros((len(v), 4), np.float32); q[:, :3] = r[:, None]; q[:, 3] = 1; c.data.foreach_set('color', q.ravel())
    c = bpy.data.objects.new('m', o.data); bpy.context.scene.collection.objects.link(c); c.matrix_world = o.matrix_world @ Matrix.Diagonal((-1, 1, 1, 1)); tot += p['U'] * p['V'] * p['w'] ** 2
print(len(seat.PIECES), 'pieces', n, 'quads, half', round(tot, 2), 'm2', round(time.time() - T0), 's')
bk = obj('back', [(-.68, .68, -.77), (.68, .68, -.77), (.68, 2.24, -.77), (-.68, 2.24, -.77)], [(0, 1, 2, 3)], M['gold']); obj('g', [(-4, 0, 3), (4, 0, 3), (4, 0, -3), (-4, 0, -3)], [(0, 1, 2, 3)], flat_mat('floor', (.10, .01, .008), .5))
stage((0, 1.2, 0), 1.5, (1000, 860), 20); v = dict(front=((0, 1.25, 0), 1.45, 0, 6), side=((.4, 1.1, 0), 1.45, 38, 16), base=((.55, .35, .2), .6, 24, 14), crest=((.35, 2.1, -.8), .62, 6, 4), arm=((.95, .75, .1), .5, -32, 20))
for k in (a[0].split(',') if a else v): shot(seat.OUT + f'seat-{k}.jpg', *v[k]); print(k, round(time.time() - T0), 's')
