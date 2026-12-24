"""Portrait of the emperor: body, face, skin, eyes. Args after --: out.png, size, samples."""
import bpy, sys, os, math, json, time
from mathutils import Vector
S = os.path.join(os.environ['PALAIS_WORK'], 'body')
D = S + '/profile/extensions/.user/user_default/mpfb/data'
argv = sys.argv[sys.argv.index('--') + 1:]
out = argv[0]; size = int(argv[1]); samples = int(argv[2])

for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
from bl_ext.user_default.mpfb.services.humanservice import HumanService
from bl_ext.user_default.mpfb.services.targetservice import TargetService
from bl_ext.user_default.mpfb.services.objectservice import ObjectService

macro = dict(gender=1.0, age=0.72, muscle=0.66, weight=0.74, proportions=0.7, height=0.62, cupsize=0.5, firmness=0.5,
             race=dict(asian=1.0, caucasian=0.0, african=0.0))
body = HumanService.create_human(macro_detail_dict=macro)

TARGETS = json.load(open(S + '/scripts/face.json'))
for name, w in TARGETS.items():
    p = TargetService.target_full_path(name)
    if not p: print('MISSING', name); continue
    TargetService.load_target(body, p, weight=w, name=name)

lo = ObjectService.get_lowest_point(body)
print('height', max((body.matrix_world @ v.co).z for v in body.data.vertices[:13380]), 'low', lo)

HumanService.set_character_skin(D + '/skins/old_asian_male/old_asian_male.mhmat', body, skin_type='ENHANCED_SSS', material_instances=False)
for kind, f in (('Eyes', 'eyes/high-poly/high-poly.mhclo'), ('Eyebrows', 'eyebrows/eyebrow006/eyebrow006.mhclo'),
                ('Eyelashes', 'eyelashes/eyelashes02/eyelashes02.mhclo'), ('Teeth', 'teeth/teeth_base/teeth_base.mhclo')):
    if not os.path.exists(f'{D}/{f}'): print('MISSING', f, os.listdir(os.path.dirname(f'{D}/{f}'))); continue
    o = HumanService.add_mhclo_asset(f'{D}/{f}', body, asset_type=kind, subdiv_levels=1, material_type='MAKESKIN', set_up_rigging=False)
    print('added', kind, o.name, len(o.data.vertices), [m.name for m in o.data.materials])
m = body.modifiers.new('Subdivision', 'SUBSURF'); m.levels = 1; m.render_levels = 2

# Studio
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
pr = bpy.context.preferences.addons['cycles'].preferences
pr.compute_device_type = 'METAL'; pr.get_devices()
for d in pr.devices: d.use = d.type == 'METAL'
sc.cycles.device = 'GPU'; sc.cycles.samples = samples; sc.cycles.use_denoising = True
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
w.node_tree.nodes['Background'].inputs[0].default_value = (.05, .045, .04, 1)
eye = body.matrix_world @ Vector((0, 0, 0))
top = max((body.matrix_world @ v.co).z for v in body.data.vertices[:13380])
c = Vector((0, -0.05, top - 0.13))
def area(loc, power, sz, col):
    l = bpy.data.lights.new('l', 'AREA'); l.energy = power; l.size = sz; l.color = col
    o = bpy.data.objects.new('l', l); sc.collection.objects.link(o); o.location = c + Vector(loc)
    o.rotation_euler = (c - o.location).to_track_quat('-Z', 'Y').to_euler()
area((-1.0, -1.4, .8), 26, .7, (1, .86, .7)); area((1.3, -.8, .1), 7, 1.0, (.8, .86, 1)); area((.6, 1.2, .8), 26, .5, (1, .8, .6))
sc.view_settings.view_transform = 'AgX'
sc.render.resolution_x = size; sc.render.resolution_y = int(size * 1.2)
for k, a in enumerate((0, 38, 90)):
    cam = bpy.data.cameras.new('c'); cam.lens = 85; co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co)
    r = 1.05; co.location = c + Vector((math.sin(math.radians(a)) * r, -math.cos(math.radians(a)) * r, .02))
    co.rotation_euler = (c - co.location).to_track_quat('-Z', 'Y').to_euler(); sc.camera = co
    sc.render.filepath = out.replace('.png', f'-{k}.png'); t = time.time(); bpy.ops.render.render(write_still=True); print('render', time.time() - t)
bpy.ops.wm.save_as_mainfile(filepath=S + '/out/face.blend')
