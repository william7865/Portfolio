"""Preview renders: gold, lit like the hall. Objects are in three.js axes; the stage turns them upright."""
import bpy, math, numpy as np
from mathutils import Matrix, Vector
UP = Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0)))   # three (x, y, z) -> blender (x, -z, y)
def obj(name, p, f, mat=None, smooth=True):
    me = bpy.data.meshes.new(name); p = np.asarray(p, np.float32); f = np.asarray(f, np.int32); k = f.shape[1]
    me.vertices.add(len(p)); me.vertices.foreach_set('co', p.ravel()); me.loops.add(f.size); me.loops.foreach_set('vertex_index', f.ravel()); me.polygons.add(len(f)); me.polygons.foreach_set('loop_start', np.arange(0, f.size, k, dtype=np.int32)); me.update(calc_edges=True); me.validate()
    if smooth: me.shade_smooth()
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); o.matrix_world = UP.to_4x4()
    if mat: me.materials.append(mat)
    return o
def flat_mat(name, col, rough=.4, metal=0.):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; return m
def gold(name='gold'):
    m = flat_mat(name, (.86, .50, .13), .3, 1.); nt = m.node_tree; N = nt.nodes; b = N['Principled BSDF']
    ao = N.new('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value = .12; ao.samples = 8; r = N.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].color = (.09, .025, .006, 1); r.color_ramp.elements[1].color = (.90, .56, .17, 1); r.color_ramp.elements[0].position = .25; r.color_ramp.elements[1].position = .85
    nt.links.new(ao.outputs['AO'], r.inputs[0]); nt.links.new(r.outputs[0], b.inputs['Base Color']); return m
def gpu():
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'METAL'; pr.get_devices()
    for d in pr.devices: d.use = d.type == 'METAL'
    sc.cycles.device = 'GPU'; sc.cycles.use_denoising = True
def stage(center, radius, res=(900, 700), samples=24):
    gpu(); sc = bpy.context.scene; w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; nt = w.node_tree; bg = nt.nodes['Background']
    g = nt.nodes.new('ShaderNodeTexGradient'); mp = nt.nodes.new('ShaderNodeMapping'); tc = nt.nodes.new('ShaderNodeTexCoord'); mp.inputs['Rotation'].default_value = (0, math.radians(-90), 0); mp.inputs['Location'].default_value = (.5, 0, 0); mp.inputs['Scale'].default_value = (.5, .5, .5)
    cr = nt.nodes.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].color = (.03, .008, .004, 1); cr.color_ramp.elements[1].color = (.30, .16, .07, 1)
    nt.links.new(tc.outputs['Generated'], mp.inputs[0]); nt.links.new(mp.outputs[0], g.inputs[0]); nt.links.new(g.outputs[0], cr.inputs[0]); nt.links.new(cr.outputs[0], bg.inputs[0])
    c = UP @ Vector(center); k = radius
    for loc, pw, sz, col in (((-1.6, 2.2, 1.8), 60, .9, (1, .80, .55)), ((2.4, .7, 1.2), 26, 1.4, (1, .55, .3)), ((.6, 1.8, -2.4), 60, .8, (.7, .8, 1)), ((0, -1.5, 1.8), 6, 1.6, (1, .45, .25))):
        l = bpy.data.lights.new('l', 'AREA'); l.energy = pw * k * k; l.size = sz * k; l.color = col; o = bpy.data.objects.new('l', l); sc.collection.objects.link(o); o.location = c + (UP @ Vector(loc)) * k; o.rotation_euler = (c - o.location).to_track_quat('-Z', 'Y').to_euler()
    sc.render.resolution_x, sc.render.resolution_y = res; sc.cycles.samples = samples; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
def shot(path, center, radius, yaw, pitch, lens=70, ortho=False):
    sc = bpy.context.scene; c = UP @ Vector(center); a, b = math.radians(yaw), math.radians(pitch); v = UP @ Vector((math.sin(a) * math.cos(b), math.sin(b), math.cos(a) * math.cos(b)))
    cam = bpy.data.cameras.new('c'); cam.lens = lens; o = bpy.data.objects.new('c', cam); sc.collection.objects.link(o); dist = radius * lens / 18 * 1.05 * max(1, sc.render.resolution_y / sc.render.resolution_x); o.location = c + v * dist; o.rotation_euler = (-v).to_track_quat('-Z', 'Y').to_euler()
    if ortho: cam.type = 'ORTHO'; cam.ortho_scale = 2 * radius
    sc.camera = o; sc.render.image_settings.file_format = 'JPEG'; sc.render.image_settings.quality = 92; sc.render.filepath = path; bpy.ops.render.render(write_still=True)
