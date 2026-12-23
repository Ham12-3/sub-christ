"""Shared builder for scripted Blender models. Everything is written in game axes (x right, y up, z towards the runner, metres)
and turned to Blender's axes at the end. Each vertex carries: UVMap (metres, or atlas), Kit (material number, gloss) and Col (tint)."""
import bpy, bmesh, math, random
from mathutils import Matrix, Vector
WOOD, RUST, CONCRETE, PAINT, CLOTH, METAL, WORN, GLOW = range(8)   # material numbers understood by src/world/props.ts
TO_BLENDER = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
I = Matrix.Identity(4)
def T(x, y, z): return Matrix.Translation((x, y, z))
def R(deg, axis): return Matrix.Rotation(math.radians(deg), 4, axis)
def lin(h):  # '#rrggbb' to linear
    h = h.lstrip('#'); f = lambda c: c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4
    return tuple(f(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4))
class Part:
    def __init__(s, name, seed=1):
        s.name = name; s.glow = True; s.bm = bmesh.new(); s.uv = s.bm.loops.layers.uv.new('UVMap'); s.kit = s.bm.loops.layers.uv.new('Kit'); s.col = s.bm.loops.layers.float_color.new('Col'); s.rng = random.Random(seed)
    def _take(s, b, m, tint, mat, gloss, uvf=None, smooth=True, colf=None):
        """copy bmesh b (local space) into the part"""
        uv = b.loops.layers.uv.get('u'); vs = {}
        for v in b.verts: vs[v] = s.bm.verts.new(m @ v.co)
        o = (s.rng.random() * 2, s.rng.random() * 2); jit = 1 + (s.rng.random() - .5) * .12
        b.normal_update()
        for f in b.faces:
            try: g = s.bm.faces.new([vs[v] for v in f.verts])
            except ValueError: continue
            g.smooth = smooth; n = f.normal; a = max(range(3), key=lambda i: abs(n[i]))
            for l, k in zip(f.loops, g.loops):
                c = l.vert.co
                if uvf: k[s.uv].uv = uvf(c, n)
                elif uv: k[s.uv].uv = l[uv].uv
                else: k[s.uv].uv = ((c.z if a == 0 else c.x) + o[0], (c.z if a == 1 else c.y) + o[1])
                t = colf(c, f) if colf else tint; hot = max(t) > 1.5 and mat != METAL and s.glow; k[s.kit].uv = (GLOW, max(t) / 10) if hot else (mat, gloss); t = tuple(q / max(t) for q in t) if hot else t; k[s.col] = (t[0] * jit, t[1] * jit, t[2] * jit, 1)
        b.free()
    def box(s, size, at, tint=(1, 1, 1), mat=PAINT, gloss=.5, bevel=.006, m=I, seg=1, uvf=None, taper=None):
        b = bmesh.new(); bmesh.ops.create_cube(b, size=1)
        for v in b.verts:
            if taper and v.co.y > 0: v.co.x *= taper[0]; v.co.z *= taper[1]
            v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
        if bevel: bmesh.ops.bevel(b, geom=b.edges[:], offset=min(bevel, min(size) * .4), segments=seg, affect='EDGES', profile=.6)
        if mat == WOOD and not uvf:   # one plank of the photographed deck: grain along the length, no joints inside a board
            L = max(range(3), key=lambda i: size[i]); k = s.rng.randrange(8); o = s.rng.random() * 2; W = sorted(size)[1]
            def uvf(c, n, L=L, k=k, o=o):
                a = max((i for i in range(3) if i != L), key=lambda i: 0 if abs(n[i]) > .7 else size[i]); q = min(1, max(0, c[a] / size[a] + .5))
                if abs(n[L]) > .7: return (((22 + 40.3 * k + 4 + 30 * q) / 360) * 2, o + c[(L + 1) % 3])
                return (((22 + 40.3 * k + 4 + 32 * q) / 360) * 2, o + c[L])
        s._take(b, m @ T(*at), tint, mat, gloss, uvf)
    def cyl(s, p, q, r, tint=(1, 1, 1), mat=METAL, gloss=.5, n=10, r2=None, caps=True, m=I, colf=None):
        p, q = Vector(p), Vector(q); d = q - p; b = bmesh.new()
        bmesh.ops.create_cone(b, cap_ends=caps, segments=n, radius1=r, radius2=r if r2 is None else r2, depth=d.length)
        rot = Vector((0, 0, 1)).rotation_difference(d.normalized()).to_matrix().to_4x4(); L = d.length
        uvf = lambda c, no: (math.atan2(c.y, c.x) * r, c.z) if abs(no.z) < .7 else (c.x, c.y)
        s._take(b, m @ Matrix.Translation((p + q) / 2) @ rot, tint, mat, gloss, uvf, colf=colf)
    def tube(s, pts, r, tint=(1, 1, 1), mat=METAL, gloss=.5, n=8, colf=None, m=I, twist=0):
        pts = [Vector(p) for p in pts]; b = bmesh.new(); uv = b.loops.layers.uv.new('u'); rings = []; prev = None; run = 0; Ls = []
        for i, p in enumerate(pts):
            a = pts[max(0, i - 1)]; c = pts[min(len(pts) - 1, i + 1)]; t = (c - a).normalized(); ref = prev if prev else (Vector((0, 1, 0)) if abs(t.y) < .9 else Vector((1, 0, 0)))
            u = t.cross(ref).normalized(); w = u.cross(t).normalized(); prev = w; rr = r(i / (len(pts) - 1)) if callable(r) else r
            rings.append([b.verts.new(p + (u * math.cos(k * 2 * math.pi / n + i * twist) + w * math.sin(k * 2 * math.pi / n + i * twist)) * rr) for k in range(n)]); run += (p - pts[i - 1]).length if i else 0; Ls.append(run)
        R0 = r(0) if callable(r) else r
        for i in range(len(rings) - 1):
            for k in range(n):
                j = (k + 1) % n; f = b.faces.new((rings[i][k], rings[i][j], rings[i + 1][j], rings[i + 1][k])); f.index = i * n + k
                for l, w in zip(f.loops, ((k, i), (k + 1, i), (k + 1, i + 1), (k, i + 1))): l[uv].uv = (w[0] / n * 2 * math.pi * R0, Ls[w[1]])
        for q, rev in ((rings[0], False), (rings[-1], True)): b.faces.new(q[::-1] if not rev else q)
        bmesh.ops.recalc_face_normals(b, faces=b.faces[:]); s._take(b, m, tint, mat, gloss, colf=colf)
    def lathe(s, prof, tint, mat, gloss=.5, n=24, m=I, flute=None, colf=None):
        """prof: [(radius, height)], spun about y"""
        b = bmesh.new(); rings = []
        for r, y in prof:
            if r < 1e-5: rings.append([b.verts.new((0, y, 0))]); continue
            rings.append([b.verts.new((math.cos(a) * r * k, y, math.sin(a) * r * k)) for i in range(n) for a in [i * 2 * math.pi / n] for k in [flute(a, y) if flute else 1]])
        for p, q in zip(rings, rings[1:]):
            for i in range(n):
                j = (i + 1) % n; f = [p[i % len(p)], p[j % len(p)], q[j % len(q)], q[i % len(q)]]; f = list(dict.fromkeys(f))
                if len(f) > 2: b.faces.new(f)
        bmesh.ops.recalc_face_normals(b, faces=b.faces[:]); s._take(b, m, tint, mat, gloss, colf=colf)
    def raw(s, verts, faces, tint, mat, gloss, uvs=None, m=I, colf=None, smooth=True):
        """uvs: one per vertex, or function(co, normal)"""
        b = bmesh.new(); vs = [b.verts.new(v) for v in verts]; uv = b.loops.layers.uv.new('u'); b.verts.index_update()
        for f in faces:
            try: g = b.faces.new([vs[i] for i in f])
            except ValueError: continue
            if uvs and not callable(uvs):
                for l, i in zip(g.loops, f): l[uv].uv = uvs[i]
        s._take(b, m, tint, mat, gloss, uvs if callable(uvs) else None, smooth, colf)
    def done(s, angle=38):
        s.bm.transform(TO_BLENDER); me = bpy.data.meshes.new(s.name); s.bm.to_mesh(me); s.bm.free(); me.set_sharp_from_angle(angle=math.radians(angle))
        me.color_attributes.active_color = me.color_attributes['Col']; me.color_attributes.render_color_index = 0
        o = bpy.data.objects.new(s.name, me); bpy.context.scene.collection.objects.link(o); return o

def fresh():
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 48; sc.cycles.device = 'CPU'; sc.cycles.use_denoising = False
    if not sc.world: sc.world = bpy.data.worlds.new('w')
    return sc
def colour_material(name, emit=False):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Col'; p = nt.nodes['Principled BSDF']
    nt.links.new(a.outputs[0], p.inputs['Base Color']); p.inputs['Roughness'].default_value = .8
    if emit: nt.links.new(a.outputs[0], p.inputs['Emission Color']); p.inputs['Emission Strength'].default_value = emit
    return m
def bake(o, kind, samples=48):
    me = o.data; t = me.color_attributes.new('Bake', 'FLOAT_COLOR', 'CORNER'); me.color_attributes.active_color = t; me.color_attributes.render_color_index = list(me.color_attributes).index(t) if False else me.color_attributes.find('Col')
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.context.scene.cycles.samples = samples
    bpy.ops.object.bake(type=kind, target='VERTEX_COLORS')
def ao_into_colour(o, power=1.0, floor=.12, dist=1.2, ground=-.2, samples=48):
    """darken crevices and undersides: baked occlusion multiplied into the tint"""
    import numpy as np
    sc = bpy.context.scene; sc.world.light_settings.distance = dist; g = None
    if ground is not None: bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, ground)); g = bpy.context.object
    if not o.data.materials: o.data.materials.append(colour_material(o.name + 'm'))
    bake(o, 'AO', samples); me = o.data; n = len(me.loops); a = np.empty(n * 4, np.float32); c = np.empty(n * 4, np.float32)
    me.color_attributes['Bake'].data.foreach_get('color', a); me.color_attributes['Col'].data.foreach_get('color', c); a = a.reshape(-1, 4); c = c.reshape(-1, 4)
    k = floor + (1 - floor) * np.clip(a[:, :1], 0, 1) ** power; c[:, :3] *= k; me.color_attributes['Col'].data.foreach_set('color', c.ravel()); me.color_attributes.remove(me.color_attributes['Bake'])
    me.color_attributes.active_color = me.color_attributes['Col']; me.color_attributes.render_color_index = 0
    if g: bpy.data.objects.remove(g)
def export(path, objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True); o.data.materials.clear()
    glb = path.replace('.bin', '.glb'); bpy.ops.export_scene.gltf(filepath=glb, use_selection=True, export_format='GLB', export_yup=True, export_materials='NONE', export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_animations=False, export_normals=True)
    # shipped gzipped (a .bin the game unpacks itself), because many hosts do not compress .glb
    import gzip, os; d = open(glb, 'rb').read(); open(path, 'wb').write(gzip.compress(d, 9, mtime=0)); os.remove(glb); print('%s %.2f MB, %.2f MB unpacked' % (os.path.basename(path), os.path.getsize(path) / 1e6, len(d) / 1e6))
