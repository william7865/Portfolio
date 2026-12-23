"""Body with skeleton and choreography. Saves out/body.blend, and quick pictures of key moments."""
import bpy, sys, os, math, json, time
import os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
from bl_ext.user_default.mpfb.services.humanservice import HumanService
from bl_ext.user_default.mpfb.services.targetservice import TargetService
macro = dict(gender=1., age=.72, muscle=.66, weight=.74, proportions=.7, height=.62, cupsize=.5, firmness=.5, race=dict(asian=1., caucasian=0., african=0.))
body = HumanService.create_human(macro_detail_dict=macro)
for name, w in json.load(open(S + '/scripts/face.json')).items():
    p = TargetService.target_full_path(name)
    if p: TargetService.load_target(body, p, weight=w, name=name)
arm = HumanService.add_builtin_rig(body, 'game_engine')
arm = arm or next(o for o in bpy.data.objects if o.type == 'ARMATURE')
bpy.context.view_layer.update()
r = Rig(arm)
for n in ('Root', 'pelvis', 'thigh_l', 'calf_l', 'foot_l', 'ball_l', 'spine_01', 'spine_03', 'neck_01', 'head', 'upperarm_l', 'lowerarm_l', 'hand_l', 'middle_01_l', 'index_01_l', 'pinky_01_l'):
    print(n, [round(x, 3) for x in r.head[n]])
t = time.time()
for f in range(1, FRAMES + 1):
    e = second(f)
    k = 1 - smooth(f, 6, 40)
    P, R, info = r.solve(e, k)
    r.apply(P, R, f)
print('posed', FRAMES, 'frames in', round(time.time() - t, 1), 's; path', round(float(LENGTH), 2), 'm; stands', round(WALK, 2))
sc = bpy.context.scene; sc.frame_start = 1; sc.frame_end = FRAMES; sc.render.fps = FPS
bpy.ops.wm.save_as_mainfile(filepath=S + '/out/body.blend')

# Quick look, flat shading
bpy.ops.mesh.primitive_cube_add(size=1); s = bpy.context.object
s.scale = (2.0, SEAT_FRONT - CUSHION_BACK, SEAT_TOP); s.location = (0, -(SEAT_FRONT + CUSHION_BACK) / 2, SEAT_TOP / 2)
sc.render.engine = 'BLENDER_WORKBENCH'; sc.display.shading.light = 'STUDIO'; sc.display.shading.show_cavity = True
sc.render.resolution_x = 300; sc.render.resolution_y = 380
cam = bpy.data.cameras.new('c'); cam.lens = 60; co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co
sh = 0
D = WALK + PAUSE
for e, ang in [(-1.95, 0), (-1.3, 0), (0, 30), (2.0, 60), (2.4, 60), (2.8, 60), (3.2, 60), (TURN[0], 0), (TURN[0] + .8, 0), (WALK, 0), (D + .5, 60), (D + 1, 60), (D + 1.5, 60), (D + 2.4, 60), (D + 2.4, 0), (D + 2.4, 90)]:
    f = PRE + round(e * FPS); sc.frame_set(f)
    g, yaw = ground(max(0, e)); a = math.radians(ang)
    c = Vector((g[0], g[1], .88)); co.location = c + Vector((math.sin(a) * 4.0, -math.cos(a) * 4.0, .35))
    co.rotation_euler = (c - co.location).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = f'{S}/out/pose-{sh:02d}.png'; sh += 1; bpy.ops.render.render(write_still=True)
