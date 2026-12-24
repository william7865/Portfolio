"""Pictures of a simulated robe. Args: name out second:angle ..."""
import bpy, sys, math, numpy as np
import os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
argv = sys.argv[sys.argv.index('--') + 1:]
name, out, shots = argv[0], argv[1], argv[2:]
bpy.ops.wm.open_mainfile(filepath=f'{S}/out/{name}.blend')
sc = bpy.context.scene; P = np.load(f'{S}/out/{name}.npy')
robe = bpy.data.objects['robe']; body = next(o for o in bpy.data.objects if o.type == 'MESH' and o.vertex_groups.get('hand_l') and o.name != 'hit')
bpy.data.objects['hit'].hide_render = True; body.hide_render = body.hide_viewport = False
sc.render.engine = 'BLENDER_WORKBENCH'; sh = sc.display.shading; sh.light = 'STUDIO'; sh.show_cavity = True; sh.cavity_type = 'BOTH'; sh.show_shadows = True; sh.color_type = 'OBJECT'
robe.color = (.55, .06, .04, 1); body.color = (.8, .55, .4, 1)
sc.render.resolution_x = 460; sc.render.resolution_y = 560
cam = bpy.data.cameras.new('c'); cam.lens = 70; co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co
for i, s in enumerate(shots):
    e, ang = map(float, s.split(':')); f = min(len(P), PRE + round(e * FPS)); sc.frame_set(f)
    robe.data.vertices.foreach_set('co', P[f - 1].ravel()); robe.data.update()
    g, yaw = ground(max(0, e)); a = math.radians(ang)
    c = Vector((g[0], g[1], .88)); co.location = c + Vector((math.sin(a) * 4.4, -math.cos(a) * 4.4, .3))
    co.rotation_euler = (c - co.location).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = f'{S}/out/{out}-{i:02d}.png'; bpy.ops.render.render(write_still=True)
