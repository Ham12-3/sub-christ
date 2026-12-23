"""blender -b -P tools/blender/props.py   -> public/models/props.bin
Everything on the line that is not a train: barriers to jump, gantries to slide under, stacks to dodge, the ramp, and pick-ups.
Sizes follow src/core/course.ts: low 0-0.9 m, high 1.15-2.7 m, block 0-2.5 m by 2 m, ramp 9 m rising to 3.8 m. Real things a track gang leaves about."""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from mathutils import noise
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')); sc = fresh(); objs = []
WHITE, REDP, ORANGE, YEL, BLACK, GALV = (.72, .70, .65), (.42, .035, .025), (.72, .16, .02), (.78, .46, .02), (.025, .025, .027), (.60, .61, .62); OLD = (1.0, .92, .85); TAR = (.38, .34, .31)
def fin(P, power=1.0, floor=.15, dist=.6, ground=-.24, ang=38):
    o = P.done(ang); o.data.materials.append(colour_material(P.name)); [q.__setattr__('hide_render', True) for q in objs]; ao_into_colour(o, power, floor, dist, ground); objs.append(o); return o
def board(P, w, h, at, cols, m=I, n=7, slant=.12, d=.028, mat=WORN):
    """a painted board with diagonal bands; the paint is worn through to wood by the material"""
    x0 = -w / 2; f = w / n
    for i in range(n + 1):
        a, b = x0 + f * (i - .5), x0 + f * (i + .5); q = [(max(-w / 2, min(w / 2, x + k)), y) for x, y, k in ((a, -h / 2, -slant / 2), (b, -h / 2, -slant / 2), (b, h / 2, slant / 2), (a, h / 2, slant / 2))]
        if q[1][0] - q[0][0] < 1e-4 and q[2][0] - q[3][0] < 1e-4: continue
        for s in (1, -1): P.raw([(x, y, s * d / 2) for x, y in q], [(0, 1, 2, 3) if s > 0 else (3, 2, 1, 0)], cols[i % len(cols)], mat, .35, lambda c, no: (c.x + 3 * at[1], c.y + at[0]), m @ T(*at), smooth=False)
    for s in (-1, 1): P.box((w, .004, d), (0, s * h / 2, 0), (.5, .46, .4), WOOD, .7, 0, m @ T(*at)); P.box((.004, h, d), (s * w / 2, 0, 0), (.5, .46, .4), WOOD, .7, 0, m @ T(*at))
def bolt(P, p, axis='Z', r=.014): d = Vector({'Z': (0, 0, .012), 'X': (.012, 0, 0), 'Y': (0, .012, 0)}[axis]); P.cyl(Vector(p) - d, Vector(p) + d, r, (.35, .32, .3), METAL, .5, 6)
def sandbag(P, at, rot=0, sz=(.56, .17, .34), col=(.50, .45, .34)):
    b = bmesh.new(); bmesh.ops.create_cube(b, size=1); bmesh.ops.subdivide_edges(b, edges=b.edges[:], cuts=5, use_grid_fill=True); o = Vector((P.rng.random() * 9, P.rng.random() * 9, 0))
    for v in b.verts:
        c = v.co * 2; q = c.copy(); r = c.normalized() * max(abs(c.x), abs(c.y), abs(c.z)); c = c.lerp(r, .55); c *= 1 + .09 * noise.noise(q * 1.3 + o) ; end = max(0, abs(q.x) - .72) / .28; c.y *= 1 - .75 * end; c.z *= 1 - .1 * end; v.co = Vector((c.x * sz[0] / 2, c.y * sz[1] / 2, c.z * sz[2] / 2))
    P._take(b, T(*at) @ R(rot, 'Y'), col, CLOTH, .9)
def lamp(P, at):
    """small amber road lamp; colour above 1 glows"""
    m = T(*at); P.box((.15, .13, .09), (0, .065, 0), YEL, PAINT, .4, .015, m, 2); P.cyl((0, .13, 0), (0, .17, 0), .03, BLACK, PAINT, .5, 10, m=m); P.cyl((0, .245, -.035), (0, .245, .035), .078, (5, 1.7, .12), PAINT, .2, 18, m=m); P.cyl((0, .245, -.028), (0, .245, .028), .088, BLACK, PAINT, .4, 18, m=m)
def scaff(P, p, q, r=.0242): P.cyl(p, q, r, GALV, METAL, .55, 10)
def coupler(P, p): P.box((.075, .07, .075), p, (.36, .33, .30), METAL, .6, .014); P.box((.03, .045, .10), p, (.3, .26, .22), RUST, .6, .006)
def rope(P, p, q, sag, r=.009, col=(.05, .05, .05), n=10): P.tube([tuple(Vector(p).lerp(Vector(q), i / n) - Vector((0, sag * 4 * (i / n) * (1 - i / n), 0))) for i in range(n + 1)], r, col, PAINT, .7, 6)
def chain(P, p, L):
    k = int(L / .042)
    for i in range(k): y = p[1] - (i + .5) * L / k; a = [(math.cos(t) * .011, math.sin(t) * .026, 0) for t in [j * math.pi / 3 for j in range(7)]]; P.tube(a, .0042, (.45, .44, .42), METAL, .5, 4, m=T(p[0], y, p[2]) @ R(90 * (i % 2), 'Y'))
def words(P, s, at, h, col, m=I):
    """lettering as thin cut vinyl, in the typeface that comes with Blender"""
    c = bpy.data.curves.new('t', 'FONT'); c.body = s; c.size = h * 1.38; c.align_x = 'CENTER'; c.align_y = 'CENTER'; c.offset = h * .035; c.resolution_u = 3; o = bpy.data.objects.new('t', c); sc.collection.objects.link(o); bpy.context.view_layer.update()
    me = o.to_mesh(); vs = [(at[0] + v.co.x, at[1] + v.co.y, at[2] + .001) for v in me.vertices]; P.raw(vs, [tuple(f.vertices) for f in me.polygons], col, WORN, .4, lambda c, no: (c.x + at[1] * 5, c.y), m); o.to_mesh_clear(); bpy.data.objects.remove(o)
# ---------------------------------------------------------------- low: jump over
P = Part('low_a', 3)                                               # painted boards on timber trestles
for s in (-1, 1):
    for k in (-1, 1): P.box((.075, 1.0, .05), (0, 0, 0), OLD, WOOD, .8, .005, T(s * 1.08, .37, k * .145) @ R(k * 15, 'X'))
    P.box((.05, .05, .30), (s * 1.08, .30, 0), OLD, WOOD, .8, .004); P.box((.09, .05, .12), (s * 1.08, .855, 0), OLD, WOOD, .8, .005); sandbag(P, (s * 1.02, -.06 if s < 0 else -.055, .02), 78 * s)
    for y in (.75, .42): bolt(P, (s * 1.08, y, .075 + (.8 - y) * .3), 'Z')
board(P, 2.72, .2, (0, .77, .075), (REDP, WHITE)); board(P, 2.72, .2, (0, .42, .155), (REDP, WHITE), R(0, 'Z'), slant=-.12); lamp(P, (-.86, .87, .06)); fin(P)
P = Part('low_b', 4)                                               # possession stop board on stacked timber sleepers
for i, (y, z, r) in enumerate(((-.10, -.17, 1.5), (-.10, .16, -1), (.06, -.02, 2.5), (.215, .03, -2))): P.box((2.55, .15, .27), (0, 0, 0), TAR, WOOD, .75, .014, T(P.rng.uniform(-.05, .05), y, z) @ R(r, 'Y'), 2); [P.box((.2, .012, .16), (s * .76, .08, 0), (.5, .4, .33), RUST, .6, .003, T(0, y, z) @ R(r, 'Y')) for s in (-1, 1)]; [P.cyl((s * .76 + q, .08, 0), (s * .76 + q, .115, 0), .014, (.45, .3, .22), RUST, .6, 6, m=T(0, y, z) @ R(r, 'Y')) for s in (-1, 1) for q in (-.06, .06)]
P.box((1.30, .50, .022), (0, .63, .10), REDP, WORN, .35, .012, R(0, 'X')); P.box((1.22, .42, .004), (0, .63, .1125), WHITE, WORN, .3, .0, I); P.box((1.18, .38, .004), (0, .63, .1145), REDP, WORN, .35, 0); words(P, 'STOP', (0, .63, .118), .24, (.80, .78, .72))
P.box((1.30, .50, .004), (0, .63, .086), (.5, .5, .5), METAL, .5, 0); [P.box((.05, .62, .05), (s * .45, .54, .06), GALV, METAL, .5, .004) for s in (-1, 1)]; [bolt(P, (s * .45, y, .118)) for s in (-1, 1) for y in (.44, .82)]; lamp(P, (.98, .29, .03)); lamp(P, (-.98, .29, .03)); fin(P)
P = Part('low_c', 5)                                               # crowd barrier with spruce and lights, for the street
for x in (-1.18, 1.18): P.tube([(x, .02, 0), (x, .74, 0), (x * .96, .80, 0), (x * .88, .80, 0)], .017, GALV, METAL, .4, 8); P.box((.05, .02, .56), (x, .012, 0), GALV, METAL, .45, .006)
P.tube([(-1.04, .80, 0), (0, .80, 0), (1.04, .80, 0)], .017, GALV, METAL, .4, 8); P.cyl((-1.18, .16, 0), (1.18, .16, 0), .014, GALV, METAL, .4, 8)
for i in range(17): P.cyl((-1.04 + i * .13, .16, 0), (-1.04 + i * .13, .80, 0), .007, GALV, METAL, .4, 6)
for i in range(460):
    x = P.rng.uniform(-1.12, 1.12); a = P.rng.uniform(0, 6.28); y0 = .80 - .13 * abs(math.sin(x * 2.72)); L = P.rng.uniform(.06, .11); d = Vector((P.rng.uniform(-.6, .6), math.sin(a), math.cos(a))).normalized(); t = d.cross(Vector((1, 0, 0))).normalized() * .009; p = Vector((x, y0, 0)); g = P.rng.uniform(.5, 1.3); P.raw([p - t, p + t, p + d * L + t * .3, p + d * L - t * .3], [(0, 1, 2, 3), (3, 2, 1, 0)], (.030 * g, .075 * g, .032 * g), PAINT, .7)
for i in range(15): x = -1.05 + i * .15; y0 = .80 - .13 * abs(math.sin(x * 2.72)); P.lathe([(0, -.014), (.011, -.004), (.011, .006), (0, .016)], (6, 3.4, 1.1), PAINT, .3, 6, T(x, y0 + P.rng.uniform(-.05, .05), .07 * P.rng.choice((-1, 1))))
for x in (-.58, .58): [P.lathe([(0, .0), (.055, .03), (.06, .09), (0, .11)], REDP, PAINT, .3, 10, T(x, .76, .06) @ R(a, 'Z') @ T(0, .01, 0)) for a in (65, -65)]; P.lathe([(0, -.03), (.03, 0), (0, .03)], REDP, PAINT, .3, 8, T(x, .76, .07))
fin(P, .6, .3)
# ---------------------------------------------------------------- high: slide under
def posts(P, h=2.68, x=1.48):
    for s in (-1, 1):
        for z in (-.22, .22): scaff(P, (s * x, -.2, z), (s * x, h, z)); P.box((.15, .008, .15), (s * x, -.2, z), GALV, METAL, .6, 0); P.box((.24, .04, .5), (s * x, -.225, z), OLD, WOOD, .8, .004) if z > 0 else None
        for y in (.35, 1.5, 2.5): scaff(P, (s * x + .05 * s, y, -.34), (s * x + .05 * s, y, .34)); [coupler(P, (s * x + .025 * s, y, z)) for z in (-.22, .22)]
        scaff(P, (s * (x + .03), .35, -.26), (s * (x + .03), 1.5, .26))
P = Part('high_a', 6); posts(P)                                    # loading gauge: scaffold frame with a hanging hazard board
for y, z in ((2.62, .22), (2.62, -.22), (1.95, .22)): scaff(P, (-1.66, y, z + .05), (1.66, y, z + .05)); [coupler(P, (s * 1.48, y, z + .025)) for s in (-1, 1)]
board(P, 2.75, .28, (0, 1.36, .28), (YEL, BLACK), n=11, slant=.2, d=.03); P.box((2.0, .46, .02), (0, 1.78, .29), YEL, WORN, .35, .006); P.box((1.94, .40, .004), (0, 1.78, .302), BLACK, WORN, .4, 0); P.box((1.91, .37, .004), (0, 1.78, .304), YEL, WORN, .35, 0); words(P, 'LOW HEADROOM', (0, 1.78, .308), .15, BLACK)
for x in (-1.2, -.4, .4, 1.2): chain(P, (x, 2.60, .28), 2.60 - 1.50 if abs(x) > 1 else .59)
rope(P, (-1.5, 2.3, .3), (1.5, 2.35, .3), .16, .012, (.5, .12, .02)); lamp(P, (-1.3, 2.645, .27)); lamp(P, (1.3, 2.645, .27)); [sandbag(P, (s * 1.48, -.10, .0), 88) for s in (-1, 1)]; fin(P)
P = Part('high_b', 7)                                              # temporary cable bridge between two lattice posts
for s in (-1, 1):
    for x in (-.11, .11):
        for z in (-.11, .11): P.box((.04, 2.95, .04), (s * 1.5 + x, 1.27, z), (.5, .5, .5), METAL, .6, .003)
    for i in range(9):
        y = -.1 + i * .32; k = 1 if i % 2 else -1
        for z in (-.13, .13): P.cyl((s * 1.5 - .11 * k, y, z), (s * 1.5 + .11 * k, y + .32, z), .009, (.5, .5, .5), METAL, .6, 5)
        for x in (-.13, .13): P.cyl((s * 1.5 + x, y, -.11 * k), (s * 1.5 + x, y + .32, .11 * k), .009, (.5, .5, .5), METAL, .6, 5)
    P.box((.42, .12, .42), (s * 1.5, -.18, 0), (.8, .8, .78), CONCRETE, .8, .015)
for z in (-.17, .17): P.box((3.0, .10, .022), (0, 1.80, z), GALV, METAL, .5, .004)
for i in range(16): P.box((.03, .02, .34), (-1.4 + i * .187, 1.76, 0), GALV, METAL, .5, 0)
for i in range(9): z = -.14 + i * .035; r = P.rng.choice((.014, .02, .026)); c = P.rng.choice((BLACK, BLACK, (.05, .05, .055), (.42, .10, .02), (.03, .07, .16))); P.tube([(-1.62, .1, z * .7), (-1.60, 1.5, z), (-1.48, 1.80, z)] + [(-1.3 + j * .26, 1.80 + r + P.rng.uniform(-.004, .02), z + P.rng.uniform(-.012, .012)) for j in range(11)] + [(1.48, 1.80, z), (1.60, 1.5, z), (1.62, .1, z * .7)], r, c, PAINT, .6, 7)
for x, w, c in ((-.72, .9, 0), (.72, .9, 1)): P.box((w, .42, .016), (x, 1.44, .19), WHITE if c else YEL, WORN, .35, .006, R(0, 'X')); [chain(P, (x + q, 1.77, .19), .12) for q in (-.36, .36)]; board(P, w, .1, (x, 1.29, .20), (REDP, WHITE), n=5, slant=.08, d=.02)
words(P, 'LOW', (-.72, 1.50, .2), .19, BLACK); words(P, 'HEADROOM', (.72, 1.50, .2), .095, BLACK)
for s in (-1, 1): P.box((.4, .5, .03), (s * 1.5, 2.2, .15), YEL, WORN, .35, .008); P.box((.05, .20, .006), (s * 1.5, 2.24, .168), BLACK, PAINT, .4, 0); P.box((.05, .05, .006), (s * 1.5, 2.08, .168), BLACK, PAINT, .4, 0); lamp(P, (s * 1.5, 2.74, 0))
P.box((3.05, .07, .07), (0, 2.62, 0), GALV, METAL, .55, .005); [P.cyl((s * 1.4, 2.6, 0), (s * .5, 1.84, 0), .012, GALV, METAL, .5, 6) for s in (-1, 1)]; fin(P)
# ---------------------------------------------------------------- block: go round
P = Part('block_a', 8)                                             # concrete sleepers stacked on battens
for lay in range(8):
    y = -.12 + lay * .325; [P.box((.08, .07, 1.96), (s * .72 + P.rng.uniform(-.03, .03), y + .035, 0), OLD, WOOD, .8, .006) for s in (-1, 1)]
    for k in range(6):
        if lay == 7 and k in (0, 4, 5): continue
        z = -.82 + k * .328 + P.rng.uniform(-.012, .012); m = T(P.rng.uniform(-.03, .03), y + .07, z) @ R(P.rng.uniform(-.7, .7), 'Y'); g = P.rng.uniform(.75, 1.1); c = (g, g * .99, g * .96)
        prof = [(-1.25, .20), (-.62, .225), (-.40, .175), (.40, .175), (.62, .225), (1.25, .20)]; vs = []; F = []; n = len(prof)
        for x, h in prof: vs += [(x, 0, -.142), (x, 0, .142), (x, h, .112), (x, h, -.112)]
        for i in range(n - 1): a, b = i * 4, i * 4 + 4; F += [(a + q, a + (q + 1) % 4, b + (q + 1) % 4, b + q) for q in range(4)]
        F += [(3, 2, 1, 0), (n * 4 - 4, n * 4 - 3, n * 4 - 2, n * 4 - 1)]; b = bmesh.new(); bv = [b.verts.new(v) for v in vs]; [b.faces.new([bv[i] for i in f]) for f in F]; bmesh.ops.recalc_face_normals(b, faces=b.faces[:]); bmesh.ops.bevel(b, geom=[e for e in b.edges if e.calc_face_angle(0) > .6], offset=.012, segments=1, affect='EDGES'); P._take(b, m, c, CONCRETE, .8)
        for s in (-1, 1):
            for q in (-.115, .115): P.box((.035, .05, .07), (s * .76 + q, .235, 0), (.4, .3, .24), RUST, .6, .006, m)
for s in (-1, 1): P.box((.035, 2.44, .004), (s * .35, 1.08, .985), (.12, .12, .13), PAINT, .4, 0); P.box((.035, .004, 1.97), (s * .35, 2.3, 0), (.12, .12, .13), PAINT, .4, 0)
P.box((.42, .3, .01), (.0, 1.35, .99), YEL, WORN, .3, .003); words(P, 'STOP', (0, 1.35, .998), .1, BLACK); fin(P, 1.1)
P = Part('block_b', 9)                                             # two wooden cable drums chocked with timber
def drum(P, m, r, w, cable):
    for s in (-1, 1):
        for i in range(int(2 * r / .165) + 1):
            y = -r + .0825 + i * .165; hw = math.sqrt(max(0, r * r - min(abs(y) + .05, r) ** 2)) + .02
            if hw > .1: P.box((.05, .16, 2 * hw), (s * w / 2, y, 0), OLD, WOOD, .8, .005, m)
        P.tube([(s * (w / 2 + .03), math.cos(a) * r * .985, math.sin(a) * r * .985) for a in [i * math.pi / 20 for i in range(41)]], .014, (.4, .3, .24), RUST, .6, 5, m=m); P.box((.02, .26, .26), (s * (w / 2 + .035), 0, 0), (.35, .28, .24), RUST, .6, .01, m); P.cyl((s * (w / 2 + .03), 0, 0), (s * (w / 2 + .055), 0, 0), .05, (.02, .02, .02), PAINT, .6, 12, m=m)
        for k in range(6): a = k * math.pi / 3 + .3; P.cyl((s * (w / 2 + .03), math.cos(a) * r * .5, math.sin(a) * r * .5), (s * (w / 2 + .045), math.cos(a) * r * .5, math.sin(a) * r * .5), .022, (.4, .33, .28), RUST, .5, 6, m=m)
        for k in (-1, 1): P.box((.035, 2 * r * .86, .15), (s * (w / 2 + .04), 0, k * r * .42), OLD, WOOD, .8, .005, m)
    n = int((w - .1) / .062)
    for i in range(n): x = -w / 2 + .08 + i * .062; P.tube([(x + (.06 * q / 28 if q else 0), math.cos(q * math.pi / 14) * r * .74, math.sin(q * math.pi / 14) * r * .74) for q in range(29)], .032, cable, PAINT, .45, 6, m=m)
drum(P, T(-.12, .98, -.12) @ R(4, 'Y'), 1.19, 1.05, (.03, .03, .032)); P.box((.5, .16, .22), (-.1, -.12, .62), OLD, WOOD, .8, .01, R(6, 'Y')); P.box((.5, .16, .22), (-.1, -.12, -.88), OLD, WOOD, .8, .01)
drum(P, T(.92, .42, .38) @ R(80, 'Y'), .62, .5, (.40, .09, .015)); drum(P, T(-1.0, .36, .42) @ R(-8, 'Y'), .56, .42, (.03, .05, .12))
for a in range(4): P.tube([(-1.0 + math.cos(t) * (.2 + a * .012), -.17 + a * .028, .88 + math.sin(t) * (.2 + a * .012)) for t in [i * math.pi / 8 for i in range(17)]], .014, (.40, .09, .015), PAINT, .5, 5)
P.box((.62, .4, .012), (-.12, 1.02, 1.115), YEL, WORN, .3, .004, I); words(P, 'STOP', (-.12, 1.02, 1.124), .14, BLACK); fin(P, 1.1)
P = Part('block_c', 10)                                            # ballast in bulk bags on pallets
def bag(P, at, rot, full=1.0):
    b = bmesh.new(); bmesh.ops.create_cube(b, size=1); bmesh.ops.subdivide_edges(b, edges=b.edges[:], cuts=9, use_grid_fill=True); o = Vector((P.rng.random() * 50, P.rng.random() * 50, 3)); S = .98
    for v in b.verts:
        q = v.co * 2; r = q.normalized() * max(map(abs, q)); c = q.lerp(r, .20 + .08 * (1 - abs(q.y))); bulge = 1 + .07 * (1 - q.y ** 2) - .05 * max(0, q.y); wr = .06 * noise.noise(Vector((q.x * 2.2, q.y * 1.2, q.z * 2.2)) + o) + .032 * noise.noise(Vector((q.x * 7, q.y * 2.4, q.z * 7)) + o); k = bulge + wr
        v.co = Vector((c.x * k * S / 2, (c.y * full + (.05 * noise.noise(q * 2 + o) if q.y > .8 else 0)) * .92 / 2, c.z * k * S / 2))
    P._take(b, T(*at) @ R(rot, 'Y'), (.62, .60, .54), CLOTH, .85)
    for x in (-1, 1):
        for z in (-1, 1): P.tube([(x * .40, .1, z * .42), (x * .40, .42, z * .40), (x * .32, .58, z * .32), (x * .22, .56, z * .26), (x * .28, .43, z * .34)], .016, (.10, .16, .36), CLOTH, .8, 5, m=T(*at) @ R(rot, 'Y'))
    lm = T(*at) @ R(rot, 'Y') @ R(P.rng.uniform(-3, 3), 'Z'); P.box((.42, .30, .003), (0, .02, .572), (.70, .68, .62), PAINT, .6, 0, lm); words(P, 'BALLAST', (0, .06, .575), .075, (.03, .10, .25), lm); words(P, '40 mm  1 tonne', (0, -.05, .575), .042, BLACK, lm)
for x in (-.64, .64):
    for k in range(6): P.box((1.16, .02, .11), (x, -.045, -.52 + k * .208), OLD, WOOD, .8, .003)
    for q in (-.5, 0, .5): P.box((.1, .1, 1.14), (x + q, -.105, 0), OLD, WOOD, .8, .004)
    for k in (-.5, 0, .5): P.box((1.16, .02, .11), (x, -.165, k), OLD, WOOD, .8, .003)
bag(P, (-.60, .43, -.02), 3); bag(P, (.60, .44, .03), -4); bag(P, (-.52, 1.34, .02), -6, .96); bag(P, (.56, 1.33, -.04), 5); bag(P, (.0, 2.13, -.02), 12, .72)
for i in range(130): x, z = P.rng.uniform(-1.25, 1.25), P.rng.choice((-1, 1)) * P.rng.uniform(.55, 1.0); s = P.rng.uniform(.025, .05); g = P.rng.uniform(.12, .34); P.box((s, s * .7, s * 1.2), (0, 0, 0), (g, g * .96, g * .9), CONCRETE, .85, s * .2, T(x, -.19, z) @ R(P.rng.uniform(0, 360), 'Y') @ R(P.rng.uniform(-40, 40), 'X'))
fin(P, 1.1)
# ---------------------------------------------------------------- ramp: scaffold and timber access ramp up to roof height
P = Part('ramp', 11); LN, H = 9.0, 3.8; ang = math.degrees(math.atan2(H, LN)); hyp = math.hypot(LN, H); yz = lambda t: (H * t, LN / 2 - LN * t)      # t from 0 at the foot to 1 at the top
RM = T(0, H / 2, 0) @ R(ang, 'X'); nb = 40
for i in range(nb): z = hyp / 2 - (i + .5) * hyp / nb; P.box((2.62 + P.rng.uniform(-.05, .05), .042, hyp / nb - .009), (P.rng.uniform(-.02, .02), -.024 + P.rng.uniform(-.003, .003), z), tuple(c * P.rng.uniform(.75, 1.1) for c in OLD), WOOD, .75, .005, RM)
for i in range(1, 27): P.box((1.9, .026, .042), (0, .010, hyp / 2 - i * hyp / 27), tuple(c * .8 for c in OLD), WOOD, .75, .006, RM)
for x in (-.62, .62): P.box((.11, .006, hyp - .1), (x, .0005, 0), (.045, .045, .046), CLOTH, .9, 0, RM)                         # sanded grip strips
for x in (-1.31, 1.31): P.box((.036, .19, hyp), (x, .055, 0), OLD, WOOD, .75, .005, RM); board(P, hyp * .98, .13, (0, 0, 0), (YEL, BLACK), RM @ T(x * 1.017, .065, 0) @ R(90, 'Y'), n=46, slant=.13, d=.004)
for x in (-1.2, 0, 1.2): P.box((.06, .22, hyp - .1), (x, -.158, 0), OLD, WOOD, .75, .006, RM)
P.box((2.6, .014, .5), (0, -.012, hyp / 2 - .15), (.42, .38, .35), RUST, .5, .003, RM)
fr = [.22, .42, .62, .81, .985]
for t in fr:
    y, z = yz(t)
    for x in (-1.22, 1.22):
        scaff(P, (x, -.2, z), (x, y - .10, z)); P.box((.15, .008, .15), (x, -.2, z), GALV, METAL, .6, 0); P.box((.3, .045, .24), (x, -.225, z), OLD, WOOD, .8, .005); P.cyl((x, -.2, z), (x, -.05, z), .034, (.4, .36, .32), RUST, .6, 8)
        for q in (.25, 1.5, 2.75):
            if q < y - .5: coupler(P, (x, q, z))
    scaff(P, (-1.42, y - .29, z + .05), (1.42, y - .29, z + .05)); [coupler(P, (x, y - .29, z + .025)) for x in (-1.22, 1.22)]
    if y > 1.4: scaff(P, (-1.3, .25, z - .05), (1.3, y - .5, z - .05)); scaff(P, (-1.4, .25, z + .05), (1.4, .25, z + .05))
    if y > 2.4: scaff(P, (-1.4, 1.5, z + .05), (1.4, 1.5, z + .05))
for x in (-1.27, 1.27):
    for q, a in ((.25, .20), (1.5, .52), (2.75, .85)): scaff(P, (x, q, yz(a)[1] + .3), (x, q, -LN / 2 - .02))
    for a, b in zip(fr, fr[1:]): scaff(P, (x * 1.03, .25, yz(a)[1]), (x * 1.03, max(.4, yz(b)[0] - .4), yz(b)[1]))
for s in (-1, 1): sandbag(P, (s * 1.12, -.12, LN / 2 + .02), 10 * s); 
lamp(P, (-1.42, .02, LN / 2 - .25)); lamp(P, (1.42, .02, LN / 2 - .25)); fin(P, 1.0, .14, .8)
# ---------------------------------------------------------------- pick-ups
BR = (1.0, .44, .07)
def bow(P, m, s=1.0, col=REDP):
    for k in (-1, 1):
        lp = [(k * .10 * math.sin(a) * (1.1 - .3 * math.cos(a)), .05 * (1 - math.cos(a)) * .5 + .045 * math.sin(a), .02 * math.sin(a * 2)) for a in [i * math.pi / 9 for i in range(19)]]; lp = [(k * abs(x) * 1.25, y, z) for x, y, z in lp]
        for sd in (-1, 1): vs = [(x, y, z + w) for x, y, z in lp for w in (-.036, .036)]; F = [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(len(lp) - 1)]; P.raw(vs, F if sd > 0 else [f[::-1] for f in F], col, PAINT, .3, m=m @ Matrix.Scale(s, 4))
        t = [(k * (.01 + .10 * q), -.13 * q - .01 * math.sin(q * 7), .012 * math.sin(q * 5)) for q in [i / 6 for i in range(7)]]
        for sd in (-1, 1): vs = [(x + w * .6, y + w * .4 * k, z + w * .2) for x, y, z in t for w in (-.032, .032)]; F = [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(6)]; P.raw(vs, F if sd > 0 else [f[::-1] for f in F], col, PAINT, .3, m=m @ Matrix.Scale(s, 4))
    P.lathe([(0, -.022), (.018, -.014), (.02, .006), (0, .02)], col, PAINT, .3, 10, m @ Matrix.Scale(s, 4) @ T(0, .02, 0))
P = Part('bell', 12); P.lathe([(0, .165), (.045, .16), (.095, .135), (.12, .09), (.135, .02), (.155, -.05), (.185, -.11), (.235, -.155), (.245, -.17), (.24, -.182), (.215, -.178), (.17, -.12), (.14, -.05), (.115, .04), (.08, .11), (0, .135)], BR, METAL, .17, 28)
for y, r in ((-.075, .168), (.075, .1255)): P.tube([(math.cos(a) * r, y, math.sin(a) * r) for a in [i * math.pi / 14 for i in range(29)]], .006, BR, METAL, .15, 5)
P.tube([(math.cos(a) * .034, .195 + math.sin(a) * .034, 0) for a in [i * math.pi / 6 for i in range(13)]], .010, BR, METAL, .2, 6); P.cyl((0, .12, 0), (0, -.17, 0), .009, BR, METAL, .3, 6); P.lathe([(0, -.235), (.03, -.225), (.042, -.195), (.03, -.165), (0, -.155)], (.55, .36, .12), METAL, .25, 12); bow(P, T(0, .165, .055), .95); bow(P, T(0, .165, -.055) @ R(180, 'Y'), .95); fin(P, .6, .4, .15, None)
P = Part('pie', 13); fl = lambda a, y: 1 + .028 * math.cos(a * 20) * min(1, max(0, (.12 - y) * 9)); C1, C2, C3 = (.60, .33, .115), (.70, .45, .19), (.36, .15, .04)
P.lathe([(0, -.15), (.27, -.15), (.29, -.13), (.385, .06), (.40, .075)], (.55, .53, .50), PAINT, .35, 60, flute=fl); P.lathe([(.27, -.12), (.375, .065), (.42, .085), (.43, .115), (.405, .135), (.36, .125), (.33, .115), (.2, .15), (0, .165)], C1, CLOTH, .6, 48, flute=lambda a, y: 1 + .012 * math.cos(a * 24) * (1 if y > .07 else 0), colf=lambda c, f: tuple(a + (b - a) * min(1, max(0, .5 + 1.3 * noise.noise(c * 9) + (.4 if math.hypot(c.x, c.z) > .36 else -.1))) for a, b in zip(C2, C3)))
st = [(math.cos(i * math.pi / 5 + math.pi / 2) * (.24 if i % 2 == 0 else .10), math.sin(i * math.pi / 5 + math.pi / 2) * (.24 if i % 2 == 0 else .10)) for i in range(10)]; P.raw([(x, .160, z) for x, z in st] + [(x * .9, .192, z * .9) for x, z in st] + [(0, .205, 0)], [(i, 10 + i, 10 + (i + 1) % 10, (i + 1) % 10) for i in range(10)] + [(10 + i, 20, 10 + (i + 1) % 10) for i in range(10)], C2, CLOTH, .6)
for i in range(230): a, r = P.rng.uniform(0, 6.28), math.sqrt(P.rng.random()) * .36; P.box((.012, .006, .012), (math.cos(a) * r, .146 - r * .05, math.sin(a) * r), (.85, .84, .82), PAINT, .7, 0)
for a in (0, 2.1, 4.2): P.lathe([(0, -.022), (.022, 0), (0, .022)], (.5, .02, .015), PAINT, .15, 10, T(math.cos(a) * .035, .222, math.sin(a) * .035))
for a in (-.5, .6, 2.6): P.raw([(.03, .215, 0), (.07, .222, -.032), (.10, .225, -.018), (.14, .225, -.03), (.18, .215, 0), (.14, .225, .03), (.10, .225, .018), (.07, .222, .032)], [tuple(range(8)), tuple(range(8))[::-1]], (.02, .10, .035), PAINT, .25, m=R(math.degrees(a), 'Y'))
fin(P, .8, .3, .2, None)
P = Part('parcel', 14); D = .78; HH = .66; PAP = (.040, .15, .075); P.box((D, HH, D), (0, 0, 0), PAP, PAINT, .3, .018, seg=2)
for a in range(4):
    for i in range(5):
        for j in range(4):
            if i == 2: continue
            m = R(90 * a, 'Y') @ T(-.30 + i * .15 + (.03 if j % 2 else -.03), -.24 + j * .16, D / 2 + .0015); [P.box((.06, .009, .001), (0, 0, 0), (.85, .70, .36), METAL, .3, 0, m @ R(60 * q, 'Z')) for q in range(3)]
G = (.62, .42, .13)
for m in (I, R(90, 'Y')): P.box((D + .012, HH + .012, .10), (0, 0, 0), G, METAL, .34, .012, m); P.box((D + .015, HH + .015, .012), (0, 0, .032), (.42, .02, .02), PAINT, .3, .003, m); P.box((D + .015, HH + .015, .012), (0, 0, -.032), (.42, .02, .02), PAINT, .3, .003, m)
for r in (0, 60, 120): bow(P, T(0, HH / 2 + .02, 0) @ R(r, 'Y'), 1.55 + r / 300, (.50, .30, .05))
P.box((.13, .004, .09), (0, 0, 0), (.75, .72, .63), PAINT, .7, .001, T(.20, HH / 2 + .02, .22) @ R(28, 'Y') @ R(8, 'X')); fin(P, .7, .35, .25, None)
P = Part('magnet', 15); pt = [(-.17, -.35 + .5 * i / 16, 0) for i in range(17)] + [(-.17 * math.cos(a), .15 + .17 * math.sin(a), 0) for a in [i * math.pi / 14 for i in range(1, 15)]] + [(.17, .15 - .5 * i / 16, 0) for i in range(1, 17)]
fine = [];  [fine.extend(tuple(Vector(a).lerp(Vector(b), k / 2)) for k in range(2)) for a, b in zip(pt, pt[1:])]; fine.append(pt[-1]); fine = [q for q in fine if q[1] > -.25 or False]
P.tube(fine, .066, WHITE, PAINT, .16, 20, colf=lambda c, f: (.55, .018, .016) if f.index % 10 < 4 else (.80, .77, .72), twist=.30); [P.cyl((s * .17, -.34, 0), (s * .17, -.235, 0), .071, (.66, .67, .69), METAL, .2, 20) for s in (-1, 1)]; bow(P, T(0, .335, .075), 1.0, (.02, .13, .05)); fin(P, .6, .4, .2, None)
P = Part('shield', 16); cr = lambda a, y: 1 + .05 * math.cos(a * 14) * min(1, max(0, (abs(y) - .20) * 14)); cc = lambda c, f: (.50, .022, .02)
P.lathe([(0, -.44), (.12, -.44), (.125, -.42), (.105, -.34), (.05, -.27), (.055, -.255), (.115, -.215), (.12, -.20), (.12, .20), (.115, .215), (.055, .255), (.05, .27), (.105, .34), (.125, .42), (.12, .44), (0, .44)], (.50, .022, .02), PAINT, .22, 56, R(90, 'Z'), cr)
for y, w in ((0, .11), (-.16, .02), (.16, .02), (-.41, .025), (.41, .025)): r = .123 if abs(y) < .3 else .128; P.lathe([(r - .01, y - w / 2), (r, y - w / 2), (r, y + w / 2), (r - .01, y + w / 2)], G, METAL, .28, 40, R(90, 'Z'))
for s in (-1, 1): P.tube([(s * .263, math.cos(a) * .056, math.sin(a) * .056) for a in [i * math.pi / 8 for i in range(17)]], .010, G, METAL, .3, 6)
P.raw([(math.cos(i * math.pi / 5) * (.05 if i % 2 else .022), math.sin(i * math.pi / 5) * (.05 if i % 2 else .022), .127) for i in range(10)], [tuple(range(10))], (.8, .75, .6), PAINT, .4); fin(P, .6, .4, .15, None)
P = Part('boots', 17); LE, SO = (.17, .068, .028), (.03, .028, .026)
for s in (-1, 1):
    m = T(s * .15, -.05, 0) @ R(s * 4, 'Y'); b = bmesh.new(); bmesh.ops.create_cube(b, size=1); bmesh.ops.subdivide_edges(b, edges=b.edges[:], cuts=7, use_grid_fill=True)
    for v in b.verts:                                               # foot: rounded toe, narrow waist
        q = v.co * 2; r = q.normalized() * max(map(abs, q)); q = q.lerp(r, .42); z = q.z; w = .062 + .012 * math.cos((z + .25) * 2.6); h = .055 + .045 * max(0, min(1, (z + .55) * .9)); v.co = Vector((q.x * w, -.115 + (q.y + 1) * h, z * .165 - .045))
    P._take(b, m, LE, CLOTH, .45); P.lathe([(.058, -.03), (.056, .06), (.062, .16), (.07, .23), (.066, .235), (.058, .22), (.05, .1)], LE, CLOTH, .45, 20, m @ T(0, 0, .05)); P.lathe([(.066, .19), (.078, .20), (.082, .225), (.078, .25), (.062, .25)], (.75, .73, .68), CLOTH, .95, 20, m @ T(0, 0, .05), lambda a, y: 1 + .03 * math.sin(a * 9))
    P.box((.128, .03, .345), (0, -.128, -.045), SO, PAINT, .7, .013, m, 2); P.box((.12, .035, .1), (0, -.155, .065), SO, PAINT, .7, .008, m)
    for i in range(5): [P.tube([(k * .034, -.01 + i * .034, -.008 - (.05 - i * .018 if i < 3 else .0)), (-k * .034, .016 + i * .034, -.012 - (.04 - i * .018 if i < 3 else .0))], .0045, (.75, .55, .2), PAINT, .7, 5, m=m) for k in (-1, 1)]
    P.tube([(math.cos(a) * .045, -.15 - a * .0052 - .02, math.sin(a) * .045) for a in [i * math.pi / 8 for i in range(65)]], .0075, (.72, .73, .75), METAL, .2, 6, m=m); P.cyl((0, -.385, 0), (0, -.375, 0), .06, (.65, .66, .68), METAL, .3, 18, m=m)
fin(P, .7, .35, .15, None)
b = bpy.data.objects['bell']; far = b.copy(); far.data = b.data.copy(); far.name = far.data.name = 'bell_far'; sc.collection.objects.link(far); m = far.modifiers.new('d', 'DECIMATE'); m.ratio = .14   # beyond 45 m a bell is a few pixels
bpy.ops.object.select_all(action='DESELECT'); far.select_set(True); bpy.context.view_layer.objects.active = far; bpy.ops.object.modifier_apply(modifier='d'); objs.append(far)
print({o.name: sum(len(f.vertices) - 2 for f in o.data.polygons) for o in objs}); export(ROOT + '/public/models/props.bin', objs)
