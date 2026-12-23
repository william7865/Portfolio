"""A courtier: his body, three faces, and his gestures. Saves out/body.blend and pictures of the poses."""
import bpy, sys, os, math, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
from bl_ext.user_default.mpfb.services.humanservice import HumanService
body = HumanService.create_human(macro_detail_dict=dict(gender=1., age=.55, muscle=.5, weight=.55, proportions=.6, height=.55, cupsize=.5, firmness=.5, race=dict(asian=1., caucasian=0., african=0.)))
HumanService.add_builtin_rig(body, 'game_engine')
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE'); bpy.context.view_layer.update()
r = Rig(arm); t = time.time()
for f in range(1, FRAMES + 1): P, R, _ = r.solve(second(f), 1 - smooth(f, 6, 40)); r.apply(P, R, f)
print('posed', FRAMES, 'frames', round(time.time() - t, 1), 's; height', round(max((body.matrix_world @ v.co).z for v in body.data.vertices), 3))
for e in (0, 1.1, 2, 4.2):
    P, R, _ = r.solve(e); print(e, 'hip', [round(x, 2) for x in P['thigh_l']], 'knees', [round(x, 2) for x in P['calf_l']], [round(x, 2) for x in P['calf_r']], 'head', [round(x, 2) for x in P['head']], 'hand', [round(x, 2) for x in P['hand_l']])
sc = bpy.context.scene; sc.frame_start = 1; sc.frame_end = FRAMES; sc.render.fps = FPS
bpy.ops.wm.save_as_mainfile(filepath=S + '/out/body.blend')
sc.render.engine = 'BLENDER_WORKBENCH'; sc.display.shading.light = 'STUDIO'; sc.display.shading.show_cavity = True; sc.render.resolution_x = 300; sc.render.resolution_y = 340
cam = bpy.data.cameras.new('c'); cam.lens = 60; co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co
bpy.ops.mesh.primitive_plane_add(size=8)
for i, (e, ang) in enumerate([(0, 35), (.7, 70), (1.1, 70), (1.4, 70), (2, 70), (2.7, 70), (3.1, 70), (4.2, 70), (0, 0), (2, 0), (4.2, 0), (4.2, 160)]):
    sc.frame_set(PRE + round(e * FPS)); a = math.radians(ang); c = Vector((0, .05, .8 if e < 2.5 else .5))
    co.location = c + Vector((math.sin(a) * 4, -math.cos(a) * 4, .5)); co.rotation_euler = (c - co.location).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = f'{S}/out/pose-{i:02d}.png'; bpy.ops.render.render(write_still=True)
