"""The walk, checked by numbers on the posed body: he goes where he faces, his feet hold the floor, he stands before he sits."""
import bpy, sys, math
import os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import common
from common import *
bpy.ops.wm.open_mainfile(filepath=S + '/out/body.blend')
rig = Rig(next(o for o in bpy.data.objects if o.type == 'ARMATURE')); H = rig.head
side_step = slide = 0; held = {}
for f in range(round((WALK + PAUSE + SITTING) * 60) + 1):
    e = f / 60; P, R, _ = rig.solve(e, 0); (x0, y0), _ = ground(max(0, e - .05)); (x1, y1), _ = ground(e + .05); yaw = ground(e)[1]
    dx, dy = x1 - x0, y1 - y0; speed = math.hypot(dx, dy) / .1
    if speed > .25: side_step = max(side_step, abs(math.degrees((math.atan2(dx, -dy) - yaw + math.pi) % (2 * math.pi) - math.pi)))
    for side, sfx in enumerate(('_r', '_l')):
        if foot(side, e)[2]: continue
        ball = P['foot' + sfx] + R['foot' + sfx] @ (H['ball' + sfx] - H['foot' + sfx])
        first = held.setdefault((side, max(q[0] for q in common._plants[side] if q[0] <= e)), ball)
        slide = max(slide, math.hypot(ball.x - first.x, ball.y - first.y))
print(f'{LENGTH:.2f} m in {TRAVEL:.2f} s, steps of {STEP:.2f} s; turns {TURN[0]:.2f} to {TURN[1]:.2f}, stands at {WALK:.2f}, sits from {WALK + PAUSE:.2f} to {WALK + PAUSE + SITTING:.2f}')
print(f'walks {side_step:.1f} degrees off his heading at most; a planted foot slides {slide * 1000:.0f} mm at most')
assert side_step < 8 and slide < .035 and BEATS[-1][0] < WALK
