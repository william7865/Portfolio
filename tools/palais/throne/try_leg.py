import sys, time; import os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np
from parts import *; from show import *
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
t = time.time(); c = leg_core(.016); p, q = c.mesh(); print('leg', len(p), round(time.time() - t, 1), 's'); G = gold()
obj('leg', p, q, G); v, f = join(leg_soft()); obj('ls', v, tri(f), G)
v, f = join(tail()); obj('tail', v * .7 + np.array([-2.2, 0, 1.4]), tri(f), G); v, f = join(fin()); obj('fin', v + np.array([-1.6, -1.2, 1.5]), tri(f), G)
stage((.6, 0, .2), 2.4, (760, 700), 16)
for i, (y, b) in enumerate(((20, 60), (60, 25))): shot(os.environ['PALAIS_WORK'] + f'/dragon/out/l{i}.jpg', (.5, -.1, .1), 2.7, y, b)
