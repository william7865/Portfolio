"""
Clothes cut around a body that is only a few round shapes, then simulated: what tunic.py and
../court/kneel.py share. Metres; x to the side, y up, z forward. Blender: (x, -z, y).
"""
import bpy, bmesh, math
import numpy as np
import openvdb as vdb
from mathutils import Vector

sc = bpy.context.scene
V = lambda *a: np.array(a, float)
bl = lambda p: np.stack([p[..., 0], -p[..., 2], p[..., 1]], -1)
site = lambda p: np.stack([p[..., 0], p[..., 2], -p[..., 1]], -1)
lerp = lambda a, b, t: a + (b - a) * t
def smooth(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

class Space:
    """Where shapes are measured: a grid of `size` steps from `low`."""
    def __init__(self, low, size, step):
        self.low, self.step = low, step
        self.x, self.y, self.z = np.meshgrid(*[low[i] + step * np.arange(size[i]) for i in range(3)], indexing='ij')
        self.ax = np.abs(self.x)
    def bone(self, a, b, ra, rb, one=None):
        """Distance to a limb that goes from a to b, thick of ra then rb; on both sides unless `one`."""
        x = self.ax if one is None else self.x
        d = b - a; t = np.clip(((x - a[0]) * d[0] + (self.y - a[1]) * d[1] + (self.z - a[2]) * d[2]) / d.dot(d), 0, 1)
        return np.sqrt((x - a[0] - t * d[0]) ** 2 + (self.y - a[1] - t * d[1]) ** 2 + (self.z - a[2] - t * d[2]) ** 2) - (ra + (rb - ra) * t)
    def ball(self, c, r):
        q = np.sqrt(((self.x - c[0]) / r[0]) ** 2 + ((self.y - c[1]) / r[1]) ** 2 + ((self.z - c[2]) / r[2]) ** 2)
        return (q - 1) * min(r)
    def shape(self, name, field, keep=None, heart=np.array([0, .9, -.5])):
        g = vdb.FloatGrid(1.); g.copyFromArray(field.astype(np.float32)); g.transform = vdb.createLinearTransform(voxelSize=self.step)
        p, tris, quads = g.convertToPolygons(isovalue=0, adaptivity=0)
        p = np.asarray(p, float) + self.low
        faces = [tuple(map(int, f)) for f in quads] + [tuple(map(int, f)) for f in tris]
        if keep is not None: faces = [f for f in faces if keep(p[list(f)].mean(0))]
        me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in bl(p)], [], faces); me.update()
        bm = bmesh.new(); bm.from_mesh(me)
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
        # openvdb turns its faces inward
        c = sum((f.normal.dot(f.calc_center_median() - Vector(bl(heart))) > 0) for f in bm.faces)
        if c < len(bm.faces) / 2: bmesh.ops.reverse_faces(bm, faces=bm.faces)
        bm.to_mesh(me); bm.free()
        o = bpy.data.objects.new(name, me); sc.collection.objects.link(o)
        return o

def blend(k, *ds):
    out = ds[0]
    for d in ds[1:]:
        h = np.clip(.5 + .5 * (d - out) / k, 0, 1); out = d * (1 - h) + out * h - k * h * (1 - h)
    return out

def solid(o, fric=2., out=.006):
    o.modifiers.new('hit', 'COLLISION'); c = o.collision
    c.thickness_outer = out; c.thickness_inner = .03; c.cloth_friction = fric; c.damping = .5; c.use_culling = True; c.use_normal = False

def cloth(o, held, grow, frames, mass=.35, bend=1.5, self_=True):
    """Lets it fall and fold; `held`: how firmly each point stays where it was cut."""
    p = site(np.array([v.co[:] for v in o.data.vertices])); w = np.array([held(q) for q in p])
    g = o.vertex_groups.new(name='pin')
    for i, k in enumerate(w):
        if k > 0: g.add([i], float(k), 'REPLACE')
    m = o.modifiers.new('cloth', 'CLOTH'); s = m.settings
    s.quality = 9; s.mass = mass; s.tension_stiffness = s.compression_stiffness = 18; s.shear_stiffness = 6; s.bending_stiffness = bend
    s.tension_damping = s.compression_damping = 8; s.shear_damping = 5; s.bending_damping = 1; s.air_damping = 1.5
    s.vertex_group_mass = 'pin'; s.pin_stiffness = 1.; s.shrink_min = -grow
    c = m.collision_settings; c.collision_quality = 3; c.distance_min = .005; c.use_self_collision = self_; c.self_distance_min = .004; c.self_friction = 4
    m.point_cache.frame_start = 1; m.point_cache.frame_end = frames
    o['frames'] = frames
def edge(o, near):
    """Points on the open edges of a piece, where `near` says so."""
    bm = bmesh.new(); bm.from_mesh(o.data); e = {v.index for v in bm.verts if v.is_boundary}; bm.free()
    ps = site(np.array([v.co[:] for v in o.data.vertices])); return {tuple(np.round(ps[i], 5)) for i in e if near(ps[i])}

def played(objects, frames):
    """Runs the simulation; gives back where each of them lies at its last frame."""
    sc.frame_start = 1; sc.frame_end = frames; last = {}
    for f in range(1, frames + 1):
        sc.frame_set(f)
        for o in (o for o in objects if o['frames'] == f):
            e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); m = e.to_mesh(); last[o.name] = site(np.array([v.co[:] for v in m.vertices])); e.to_mesh_clear()
    return last

def sheet(name, nu, nv, at):
    p = np.array([[at(i / nu, j / nv) for i in range(nu + 1)] for j in range(nv + 1)])
    f = [(j * (nu + 1) + i, j * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i) for j in range(nv) for i in range(nu)]
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in bl(p.reshape(-1, 3))], [], f); me.update()
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); return o

faces_of = lambda o: [tuple(p.vertices) for p in o.data.polygons]
def tris(fs):
    out = []
    for f in fs:
        for i in range(1, len(f) - 1): out.append((f[0], f[i], f[i + 1]))
    return np.array(out, int)
def relax(p, fs, n, keep=None):
    """A little ironing: the folds stay, the grain of the grid goes."""
    e = {tuple(sorted((f[i], f[(i + 1) % len(f)]))) for f in fs for i in range(len(f))}; e = np.array(list(e))
    deg = np.bincount(e.ravel(), minlength=len(p))[:, None]
    for _ in range(n):
        s = np.zeros_like(p); np.add.at(s, e[:, 0], p[e[:, 1]]); np.add.at(s, e[:, 1], p[e[:, 0]])
        q = p + .5 * (s / np.maximum(deg, 1) - p); p = q if keep is None else np.where(keep[:, None], p, q)
    return p

def lighter(p, t, ratio):
    """The same shape with fewer points."""
    me = bpy.data.meshes.new('l'); me.from_pydata([tuple(v) for v in p], [], [tuple(map(int, f)) for f in t]); o = bpy.data.objects.new('l', me); sc.collection.objects.link(o)
    m = o.modifiers.new('d', 'DECIMATE'); m.ratio = ratio; e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    return np.array([v.co[:] for v in e.vertices]), tris([tuple(f.vertices) for f in e.polygons])

def normals(p, t):
    n = np.zeros_like(p); f = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]])
    for i in range(3): np.add.at(n, t[:, i], f)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)

def cone(axis, spread, n):
    a = Vector(axis).normalized(); u = a.orthogonal().normalized(); w = a.cross(u); out = []
    for i in range(n):
        r = math.sqrt((i + .5) / n) * spread; th = i * 2.39996; out.append((a + (u * math.cos(th) + w * math.sin(th)) * math.tan(r)).normalized())
    return out
