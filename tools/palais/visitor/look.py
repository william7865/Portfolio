"""
Pictures of the visitor as made so far.

    ../emperor/bl.sh ../visitor/look.py film [out-prefix]                       his black shape through the camera of the film
    ../emperor/bl.sh ../visitor/look.py near out-prefix angles [zoom height]    both poses, in grey, from any side
"""
import bpy, sys, os, math, numpy as np
from mathutils import Vector
OUT = os.path.join(os.environ['PALAIS_WORK'], 'visitor', 'out'); mode, *argv = sys.argv[sys.argv.index('--') + 1:]
for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
sc = bpy.context.scene; C = {k: v for f in ('coat', 'skirt', 'sleeves', 'cloak', 'gear') if os.path.exists(f'{OUT}/{f}.npz') for k, v in np.load(f'{OUT}/{f}.npz').items()}; B = np.load(OUT + '/body.npz')
bl = lambda p: np.stack([p[..., 0], -p[..., 2], p[..., 1]], -1); site = lambda p: np.stack([p[..., 0], p[..., 2], -p[..., 1]], -1)
COL = dict(cloak=(.20, .24, .34), lining=(.45, .06, .05), cord=(.5, .55, .7), coat=(.34, .30, .28), sleeve=(.34, .30, .28), skirt=(.34, .30, .28), sash=(.12, .16, .3), belt=(.4, .26, .12), silver=(.75, .78, .85), gold=(.8, .6, .2), collar=(.26, .3, .42), plates=(.18, .2, .26), bracer=(.42, .3, .24), cuffs=(.25, .16, .12),
           scabbard=(.1, .07, .07), boots=(.1, .1, .1), hand=(.7, .5, .4), head=(.7, .5, .4), hair=(.05, .05, .05), stone=(.1, .3, 1.), linen=(.8, .8, .8), tassel=(.5, .06, .05))
FILM = mode == 'film'
there = (lambda p: bl(np.asarray(p, float) * [-.93, 1, -1])) if FILM else bl           # through the film he turns his back to us
made = {'raised': [], 'lowered': []}
def put(name, p, t):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in there(p)], [], [tuple(map(int, f)) for f in t]); me.update(); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); o.color = (0, 0, 0, 1) if FILM else (*COL.get(name.split('_')[0], (.4, .4, .4)), 1)
    for pose in made:
        if pose in name or not any(q in name for q in made): made[pose].append(o)
for k in sorted({k.rsplit('_', 1)[0] for k in C if k.endswith('_t')}): put(k, C[k + '_p'], C[k + '_t'])
for pose in made: put('hand_' + pose, site(B[pose + '_hand_p']), B[pose + '_hand_t'])
put('head', site(B['lowered_head_p']), B['lowered_head_t'])
if os.path.exists(OUT + '/hair.npz'):
    H = np.load(OUT + '/hair.npz')
    for k in {k.rsplit('_', 1)[0] for k in H.files if k.endswith('_t')}: put(k, H[k + '_p'], H[k + '_t'])
def show(pose):
    for o in {o for os_ in made.values() for o in os_}: o.hide_render = o not in made[pose]
sh = sc.display.shading; sc.render.engine = 'BLENDER_WORKBENCH'; sh.color_type = 'OBJECT'; sc.view_settings.view_transform = 'Standard'
cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co
if FILM:
    # As in lib/palais/film.ts: seconds, height, pitch and yaw in degrees
    sh.light = 'FLAT'; sc.render.film_transparent = True; sc.render.image_settings.color_mode = 'RGBA'; sc.render.resolution_x, sc.render.resolution_y = 1572, 720; cam.sensor_fit = 'VERTICAL'; cam.angle = math.radians(48.6)
    for s, h, up, l, pose in ((.2, 1.806, 4.02, -3.04, 'raised'), (2, 1.49, 13.9, 3, 'raised'), (12.5, 1.89, 1.3, -3.2, 'lowered'), (17.5, 1.843, 1.24, 23.2, 'lowered'), (24, 1.7, 5.7, .4, 'lowered'), (31, 1.7, 5.7, .69, 'lowered')):
        show(pose); l, up = math.radians(l), math.radians(up); c, z = math.cos(l), math.sin(l); p = np.array([.37 * c + 2.7 * z + .107, h, 2.7 * c - .37 * z]); d = np.array([-z * math.cos(up), math.sin(up), -c * math.cos(up)])
        co.location = Vector(bl(p)); co.rotation_euler = Vector(bl(d)).to_track_quat('-Z', 'Y').to_euler(); sc.render.filepath = f'{OUT}/{argv[0] if argv else "film"}-{s}.png'; bpy.ops.render.render(write_still=True)
else:
    sh.light = 'STUDIO'; sh.show_cavity = True; sh.show_shadows = True; sc.render.resolution_x, sc.render.resolution_y = 560, 760; cam.lens = 50
    zoom, mid = float(argv[2]) if len(argv) > 2 else 1, float(argv[3]) if len(argv) > 3 else .98; side = float(argv[4]) if len(argv) > 4 else 0
    for pose in made:
        show(pose)
        for i, a in enumerate(argv[1].split(',')):
            a = math.radians(float(a)); c = Vector((side, 0, mid)); co.location = c + Vector((math.sin(a) * 3.1, -math.cos(a) * 3.1, .45)) / zoom; co.rotation_euler = (c - co.location).to_track_quat('-Z', 'Y').to_euler()
            sc.render.filepath = f'{OUT}/{argv[0]}-{pose}-{i}.png'; bpy.ops.render.render(write_still=True)
