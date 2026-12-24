import sys, time; import os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np
from parts import *; from show import *
argv = sys.argv[sys.argv.index('--') + 1:]; h = float(argv[0]); views = argv[1:]
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
t = time.time(); c = head_core(h); p, q = c.mesh(); print('core', len(p), 'points', round(time.time() - t, 1), 's')
G = gold(); obj('core', p, q, G)
side, mid = head_soft(); v, f = join(both(side) + mid); obj('soft', v, tri(f), G)
v, f = join(both(teeth())); obj('teeth', v, tri(f), flat_mat('ivory', (.75, .62, .42), .35))
v, f = tongue(); obj('tongue', v, tri(f), flat_mat('red', (.30, .012, .008), .3))
v, f = join(both([ball(EYE, EYE_R)])); obj('eye', v, tri(f), flat_mat('white', (.82, .74, .58), .12))
v, f = join(both([ball(EYE + np.array([.70, -.12, .72]) * .052, .112)])); obj('iris', v, tri(f), flat_mat('amber', (.55, .16, .01), .1))
v, f = join(both([ball(EYE + np.array([.70, -.12, .72]) * .075, .092)])); obj('pupil', v, tri(f), flat_mat('black', (.004, .004, .004), .06))
stage((0, .1, .1), 1.6, (760, 700), 16)
for i, s in enumerate(views): y, b = map(float, s.split(':')); shot(os.environ['PALAIS_WORK'] + f'/dragon/out/h{i}.jpg', (0, .1, .0), 1.75, y, b)
print('total', round(time.time() - t, 1), 's')
