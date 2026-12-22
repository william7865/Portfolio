"""The six-sided palace lantern, one file for every room it hangs in"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from room import *; from kit import *
m = prop('chinese_chandelier', float((sys.argv[sys.argv.index('--') + 1:] or [.7])[0])); lo, hi = m.p.min(0), m.p.max(0); m.p -= [(lo[0] + hi[0]) / 2, hi[1], (lo[2] + hi[2]) / 2]; silk, wood = pale(m, 'chinese_chandelier')
R = Room('lantern'); R.add('props', wood, light=0); R.add('glow', silk, light=0); R.build(matters(dict(glow=((1, .62, .3), 4.)))); R.write()
R.lamp('AREA', (0, 1, 2), 60, (1, .8, .6), (2, 2), (0, -.4, 0)); w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; R.build(matters(dict(glow=((1, .62, .3), 4.)))); view(OUT + 'lantern.jpg', 0, 1.5, 0, y=-.38, pitch=0, fov=45, shift=0, res=(560, 560), samples=48)
