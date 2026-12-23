"""blender -b -P tools/blender/train.py   -> public/models/train.bin
A two-door commuter car of our own (invented operator), driving car and middle car, 20 m over couplers, rail top at y=0, cab towards +z.
With `-- --cross` it builds only the Elizabeth line's driving car, -> public/models/train-crossline.bin: raked nose, one curved windscreen in a white surround (photo 119110119).
Objects: cab_paint, cab_glass, cab_kit, cab_room, mid_* the same, far_cab, far_mid (one simple mesh each), head and tail (lamps).
Passengers are decimated from the Microsoft Rocketbox person (MIT) already downloaded to assets-src/rocketbox."""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np
from mathutils import Matrix, Vector
from mathutils.geometry import delaunay_2d_cdt
from kit import *
import train_layout as L
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')); sc = fresh(); W1 = (1, 1, 1); CROSS = '--cross' in sys.argv
PY = [(.95, 1.335), (1.2, 1.385), (1.6, 1.41), (2.1, 1.41), (2.6, 1.396), (3.0, 1.366), (3.15, 1.345)]; fit = np.polyfit(*zip(*PY), 4)
side_x = lambda y: float(np.polyval(fit, y))
ROOF = [(1.345, 3.15), (1.372, 3.155), (1.374, 3.185), (1.335, 3.195), (1.31, 3.32), (1.24, 3.46), (1.12, 3.58), (.95, 3.675), (.72, 3.742), (.42, 3.785), (0, 3.80)]
ARC = [0]
for a, b in zip(ROOF, ROOF[1:]): ARC.append(ARC[-1] + math.dist(a, b))
def rr(x0, y0, x1, y1, r, n=4):
    p = []
    for cx, cy, a0 in ((x1 - r, y1 - r, 0), (x0 + r, y1 - r, 90), (x0 + r, y0 + r, 180), (x1 - r, y0 + r, 270)):
        for i in range(n + 1): a = math.radians(a0 + 90 * i / n); p.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return p
def sheet(outline, holes, levels=(), cols=()):
    """triangulate a flat outline with holes; extra level lines let it be bent afterwards"""
    pts, edges = [], []
    def loop(p): b = len(pts); pts.extend(Vector(q) for q in p); edges.extend((b + i, b + (i + 1) % len(p)) for i in range(len(p)))
    loop(outline); [loop(h) for h in holes]; xs = [p[0] for p in outline]; ys = [p[1] for p in outline]
    for y in levels: b = len(pts); pts.extend((Vector((min(xs), y)), Vector((max(xs), y)))); edges.append((b, b + 1))
    for x in cols: b = len(pts); pts.extend((Vector((x, min(ys))), Vector((x, max(ys))))); edges.append((b, b + 1))
    v, e, f, *_ = delaunay_2d_cdt(pts, edges, [], 1, 1e-5)
    def inside(p, poly):
        c = False
        for a, b in zip(poly, poly[1:] + poly[:1]):
            if (a[1] > p[1]) != (b[1] > p[1]) and p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]: c = not c
        return c
    keep = []
    for t in f:
        m = ((sum(v[i][0] for i in t)) / 3, sum(v[i][1] for i in t) / 3)
        if inside(m, outline) and not any(inside(m, h) for h in holes): keep.append(t)
    return v, keep
def uvn(p): return p[0], 1 - p[1]            # paint sheet has its origin at the top
def sw(name, u, v): x, y = L.SW[name]; return uvn(((x + 20 + (u % 1) * 520) / L.W, (y + 20 + (v % 1) * 520) / L.H))
def shell(P, G, cab):
    """bodysides, doors, roof and ends into paint part P, glass into G"""
    zend = L.CAB if cab else L.LEN; row = 'cab' if cab else 'mid'; wins = L.windows(cab)
    for sx in (1, -1):
        X = lambda y, d=0: sx * (side_x(y) - d); suv = lambda z, y: uvn(L.side_uv(row, z, y))
        put = lambda v, f, d, tint=W1, part=P, uv=None: part.raw([(X(p[1], d), p[1], p[0]) for p in v], [t if sx < 0 else t[::-1] for t in f], tint, PAINT, .3, [uv(p[0], p[1]) if uv else suv(p[0], p[1]) for p in v])
        holes = [rr(z - w / 2, L.WIN_Y[0], z + w / 2, L.WIN_Y[1], .085 if w > 1 else .17) for z, w in wins]
        doors = [rr(d - L.DOOR_W / 2, L.DOOR_Y0, d + L.DOOR_W / 2, L.DOOR_Y1, .03, 1) for d in L.DOORS]; cd = []
        if cab: z, w, y0, y1 = L.CAB_DOOR; cd = [rr(z - w / 2, y0, z + w / 2, y1, .04, 2)]
        lv = (1.12, 1.4, 1.7, 2.0, 2.3, 2.6, 2.9)
        v, f = sheet([(-L.LEN, L.SILL), (zend, L.SILL), (zend, L.CANT), (-L.LEN, L.CANT)], holes + doors + cd, lv); put(v, f, 0)
        def reveal(p, d0, d1, tint=(.02, .02, .022), lip=0):
            n = len(p); vs = [(X(q[1], d0), q[1], q[0]) for q in p] + [(X(q[1], d1), q[1], q[0]) for q in p]
            P.raw(vs, [((i, (i + 1) % n, n + (i + 1) % n, n + i) if sx > 0 else (n + i, n + (i + 1) % n, (i + 1) % n, i)) for i in range(n)], tint, PAINT, .5, lambda c, no: sw('white', c.z, c.y))
        def rubber(p, d, w=.022, h=.008):          # raised seal round a window
            n = len(p); cx = sum(q[0] for q in p) / n; cy = sum(q[1] for q in p) / n; o = []
            for i, q in enumerate(p):
                a, b = p[i - 1], p[(i + 1) % n]; t = Vector((b[0] - a[0], b[1] - a[1])).normalized(); nrm = Vector((t.y, -t.x)); nrm = nrm if nrm.dot(Vector((q[0] - cx, q[1] - cy))) > 0 else -nrm; o.append((q[0] + nrm.x * w, q[1] + nrm.y * w))
            vs = [(X(q[1], d - h), q[1], q[0]) for q in p] + [(X(q[1], d - h * .8), q[1], q[0]) for q in o] + [(X(q[1], d + .002), q[1], q[0]) for q in o]
            F = []
            for i in range(n): j = (i + 1) % n; F += [(i, n + i, n + j, j), (n + i, 2 * n + i, 2 * n + j, n + j)]
            P.raw(vs, [t if sx < 0 else t[::-1] for t in F], (.022, .022, .024), PAINT, .5, lambda c, no: sw('white', c.z, c.y))
        def pane(p, d, tint=(1, 1, 1)): G.raw([(X(q[1], d), q[1], q[0]) for q in p], [tuple(range(len(p))) if sx < 0 else tuple(range(len(p)))[::-1]], tint, PAINT, .05, [(q[0], q[1]) for q in p])
        for h, (z, w) in zip(holes, wins):
            reveal(h, 0, .03); rubber(h, 0); pane(h, .024)
            if w > 1: P.box((.018, .03, w - .04), (X(2.43, .018), 2.43, z), (.03, .03, .033), PAINT, .4, .004, uvf=lambda c, n: sw('white', c.z, c.y)); P.box((.012, .02, .10), (X(2.47, .012), 2.475, z), (.03, .03, .033), PAINT, .4, .003, uvf=lambda c, n: sw('white', c.z, c.y))
        for d, dh in zip(L.DOORS, doors):
            reveal(dh, 0, .03)
            for k in (-1, 1):
                q = d + k * L.DOOR_W / 4; w, y0, y1 = L.LEAF_WIN; h = rr(q - w / 2, y0, q + w / 2, y1, .12); hw = L.DOOR_W / 4
                v, f = sheet([(q - hw, L.DOOR_Y0), (q + hw, L.DOOR_Y0), (q + hw, L.DOOR_Y1), (q - hw, L.DOOR_Y1)], [h], lv); put(v, f, .022); reveal(h, .022, .045); rubber(h, .022, .02, .006); pane(h, .038)
            P.box((.02, 1.94, .02), (X(2, .036), 2.02, d), (.02, .02, .02), PAINT, .6, 0, uvf=lambda c, n: sw('white', c.z, c.y))
            P.box((.075, .03, L.DOOR_W + .1), (X(1.02, -.03), 1.015, d), (.5, .5, .48), PAINT, .5, .006, uvf=lambda c, n: sw('white', c.z, c.y))     # step
            P.cyl((X(3.03, -.012), 3.055, d - .74), (X(3.03, -.03), 3.055, d - .74), .035, (.55, .25, .05), PAINT, .3, 10)
        if cab:
            z, w, y0, y1 = L.CAB_DOOR; ww, a, b = L.CAB_WIN; h = rr(z - ww / 2, a, z + ww / 2, b, .07); reveal(cd[0], 0, .022)
            v, f = sheet([(z - w / 2, y0), (z + w / 2, y0), (z + w / 2, y1), (z - w / 2, y1)], [h], lv); put(v, f, .014); reveal(h, .014, .04); rubber(h, .014); pane(h, .034, (.35, .35, .35))
            for q in (z - w / 2 - .06, z + w / 2 + .06): P.tube([(X(1.35, -.004), 1.35, q), (X(1.35, -.05), 1.37, q), (X(1.8, -.05), 1.85, q), (X(1.8, -.004), 1.87, q)], .011, (.75, .6, .1), PAINT, .4, 6)
        # name and danger label
        c = bpy.data.curves.new('t', 'FONT'); c.body = 'estuary line'; c.size = .235; c.align_x = c.align_y = 'CENTER'; c.offset = .006; c.resolution_u = 3; o = bpy.data.objects.new('t', c); sc.collection.objects.link(o); bpy.context.view_layer.update(); me = o.to_mesh()
        P.raw([(X(1.56 + v.co.y, -.0022), 1.56 + v.co.y, -.9 - sx * v.co.x) for v in me.vertices], [tuple(f.vertices) for f in me.polygons], (.55, .55, .55), PAINT, .3, lambda c, n: sw('door', c.z, c.y)); o.to_mesh_clear(); bpy.data.objects.remove(o)
        P.raw([(X(L.SILL, q[0]), q[1], z) for z in (-L.LEN, zend) for q in ((0, L.SILL), (.03, L.SILL - .03), (.05, .9))], [(0, 1, 4, 3), (1, 2, 5, 4)] if sx > 0 else [(3, 4, 1, 0), (4, 5, 2, 1)], (.05, .05, .05), PAINT, .6, lambda c, n: sw('white', c.z, c.y))
    # roof with raised panel seams
    seams = [z for z in np.arange(-9.36, zend - .2, 2.34)]; st = [(-L.LEN, 0)]
    for z in seams: st += [(z - .034, 0), (z - .024, .012), (z + .024, .012), (z + .034, 0)]
    st.append((zend, 0)); half = ROOF; prof = [(-x, y, -a) for (x, y), a in zip(half, [ARC[-1] - q for q in ARC])][:-1] + [(x, y, a) for (x, y), a in zip(half[::-1], [ARC[-1] - q for q in ARC[::-1]])]
    vs, uv, n = [], [], len(prof)
    for z, up in st:
        for x, y, a in prof: k = up if abs(x) < 1.33 else 0; vs.append((x * (1 + k * .4), y + k, z)); uv.append(uvn(L.roof_uv(z, a)))
    F = [(i * n + j, (i + 1) * n + j, (i + 1) * n + j + 1, i * n + j + 1) for i in range(len(st) - 1) for j in range(n - 1)]; P.raw(vs, F, W1, PAINT, .4, uv)
    for q in (-.38, .38):                                            # anti-slip walking strips and drip rails along the crown
        P.box((.035, .012, zend + L.LEN - .5), (q, side_roof(q) + .005, (zend - L.LEN) / 2), (.42, .42, .42), PAINT, .5, .003, uvf=lambda c, n: sw('white', c.z / 9, c.x))
    g = P.rng
    for z in ([-8.2, -5.9, -3.5, -1.15, 1.2, 3.5, 5.9] + ([] if cab else [8.2])):   # ventilator pods, clear of the runner's line
        for x in (-.86, .86) if int(z * 10) % 2 else (.86,):
            y = side_roof(x); P.box((.34, .085, .62), (0, 0, 0), (.62, .62, .6), PAINT, .4, .03, T(x, y + .03, z) @ R(-20 * (1 if x > 0 else -1), 'Z'), 2, lambda c, n: sw('white', c.z, c.x)); P.box((.26, .05, .5), (0, .055, 0), (.4, .4, .4), PAINT, .5, .02, T(x, y + .03, z) @ R(-20 * (1 if x > 0 else -1), 'Z'), 1, lambda c, n: sw('white', c.z, c.x))
            for i in (-1, 1): P.box((.02, .05, .5), (i * .165, .01, 0), (.06, .06, .06), PAINT, .7, 0, T(x, y + .03, z) @ R(-20 * (1 if x > 0 else -1), 'Z'), 1, lambda c, n: sw('white', c.z, c.x))
    P.cyl((.62, 3.75, -7.1), (.62, 3.86, -7.1), .05, (.5, .5, .5), PAINT, .4, 10)
    def endwall(z, flip):
        o = [(x, y) for x, y, a in prof] + [(side_x(y), y) for y in (3.0, 2.6, 2.1, 1.6, 1.2, .95)] + [(-side_x(y), y) for y in (.95, 1.2, 1.6, 2.1, 2.6, 3.0)]
        P.raw([(x, y, z) for x, y in o], [tuple(range(len(o))) if flip else tuple(range(len(o)))[::-1]], (.018, .018, .018), PAINT, .6, [sw('white', x, y) for x, y in o], smooth=False)
        s = -1 if z < 0 else 1
        for x in (-1.12, 1.12): P.cyl((x, 1.3, z + s * .03), (x, 3.0, z + s * .03), .022, (.05, .05, .05), PAINT, .6, 6)
        for i in range(5):                                          # folded rubber gangway
            d = .02 + i * .05; k = .0 if i % 2 else .05
            for (a, b, c, e) in ((.92, .10, 0, 3.42), (.10, 2.3, -.87, 2.27), (.10, 2.3, .87, 2.27)): P.box((a * 2 if c == 0 else a + k, b + k, .045), (c, e, z + s * (d + .012)), (.018, .018, .02), PAINT, .7, .012, uvf=lambda c, n: sw('white', c.x, c.y))
    endwall(-L.LEN, True)
    if not cab: endwall(L.LEN, False)
def side_roof(x): return float(np.interp(abs(x), [q[0] for q in ROOF[::-1]][:8], [q[1] for q in ROOF[::-1]][:8]))
def nose(P, G, K, Rm):
    """driving end: rounded cap from the car section to a raked face with windscreens, lamps and corner bumpers"""
    out = [(.0, 3.30), (.45, 3.29), (.8, 3.262), (1.02, 3.21), (1.15, 3.12), (1.225, 2.98), (1.255, 2.6), (1.285, 2.1), (1.295, 1.6), (1.285, 1.22), (1.27, 1.17)]
    zf = lambda x, y: 9.93 - .06 * x * x - .235 * max(0, y - 1.62) ** 1.12 - .10 * max(0, 1.3 - y)
    if CROSS:
        out = [(.0, 3.36), (.38, 3.345), (.68, 3.29), (.90, 3.19), (1.05, 3.03), (1.14, 2.80), (1.19, 2.5), (1.225, 2.1), (1.245, 1.6), (1.24, 1.22), (1.22, 1.17)]
        zf = lambda x, y: 10.03 - .13 * x * x - .09 * abs(x) ** 3 - .34 * max(0, y - 1.55) ** 1.22 - .12 * max(0, 1.3 - y)
    # the car section at the start of the nose, matched point by point
    top = [(0, 3.80), (.42, 3.785), (.72, 3.742), (.95, 3.675), (1.12, 3.58), (1.335, 3.195), (side_x(2.8), 2.8), (side_x(2.2), 2.2), (side_x(1.7), 1.7), (side_x(1.25), 1.25), (side_x(1.17), 1.17)]
    N = 10; vs, uv, col = [], [], []
    ys = [1.0]; full0 = [(-x, y) for x, y in top[::-1]] + top[1:]; full1 = [(-x, y) for x, y in out[::-1]] + out[1:]; n = len(full0)
    for i in range(N + 1):
        t = i / N
        for (x0, y0), (x1, y1) in zip(full0, full1):
            z0, z1 = L.CAB, zf(x1, y1); topk = min(1, max(0, (y0 - 2.9) / .7)); a = (z1 - z0) * (.95 - .30 * topk); d = Vector((x1, (y1 - 2.2) * .8, 0)).normalized(); b = .10 + .32 * topk
            p0, p3 = Vector((x0, y0, z0)), Vector((x1, y1, z1)); p1 = p0 + Vector((0, 0, a)); p2 = p3 + Vector((d.x * b, d.y * b, 0)) * (1 if topk else .9); q = p0 * (1 - t) ** 3 + p1 * 3 * t * (1 - t) ** 2 + p2 * 3 * t * t * (1 - t) + p3 * t ** 3; vs.append(tuple(q))
    for i in range(N):
        yel = i >= 9 and not CROSS; name = 'yellow' if yel else 'white'; f = [(i * n + j, (i + 1) * n + j, (i + 1) * n + j + 1, i * n + j + 1) for j in range(n - 1)]
        P.raw(vs, f, W1 if i != 8 or CROSS else (.62, .12, .08), PAINT, .3, lambda c, no, name=name: sw(name, (c.z - 8.9) * .4 + .2, (c.y - 1) * .3 + .05 + c.x * .02))
    # face
    ws = [[(sx * a, b) for a, b in q] for sx in (1, -1) for q in [rr(.032, 1.95, 1.125, 3.03, .11, 4)]]
    if CROSS: ws = [[(x * (1 - .10 * (y - 1.9)), y) for x, y in rr(-.93, 1.9, .93, 3.02, .2, 6)]]
    lamp = [rr(cx - .29, 1.33, cx + .29, 1.57, .05, 3) for cx in (-.83, .83)]
    ol = [(x, y) for x, y in full1]; v, f = sheet(ol, ws + lamp, (1.4, 1.6, 1.8, 2.1, 2.4, 2.7, 3.0), (-1, -.7, -.35, 0, .35, .7, 1))
    P.raw([(p[0], p[1], zf(p[0], p[1])) for p in v], f, W1, PAINT, .3, [uvn(L.front_uv(p[0], p[1])) for p in v])
    def rv(p, d0, d1, tint, part=P):
        m = len(p); cw = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(p, p[1:] + p[:1])) > 0; q = [(a, b, zf(a, b) - d0) for a, b in p] + [(a, b, zf(a, b) - d1) for a, b in p]
        part.raw(q, [((m + i, m + (i + 1) % m, (i + 1) % m, i) if cw else (i, (i + 1) % m, m + (i + 1) % m, m + i)) for i in range(m)], tint, PAINT, .5, lambda c, no: sw('white', c.x, c.y))
    def frame(p, w=.03, h=.014, tint=(.02, .02, .022)):
        m = len(p); cx = sum(q[0] for q in p) / m; cy = sum(q[1] for q in p) / m; o = []
        for i, q in enumerate(p):
            a, b = p[i - 1], p[(i + 1) % m]; t = Vector((b[0] - a[0], b[1] - a[1])).normalized(); nn = Vector((t.y, -t.x)); nn = nn if nn.dot(Vector((q[0] - cx, q[1] - cy))) > 0 else -nn; o.append((q[0] + nn.x * w, q[1] + nn.y * w))
        q = [(a, b, zf(a, b) + h) for a, b in p] + [(a, b, zf(a, b) + h * .7) for a, b in o] + [(a, b, zf(a, b) - .002) for a, b in o]; F = []
        cw = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(p, p[1:] + p[:1])) > 0
        for i in range(m): j = (i + 1) % m; F += [(i, m + i, m + j, j), (m + i, 2 * m + i, 2 * m + j, m + j)]
        P.raw(q, F if cw else [t[::-1] for t in F], tint, PAINT, .5, lambda c, no: sw('white', c.x, c.y))
    for p in ws:
        rv(p, -.013, .04, (.02, .02, .022)); frame(p, .036, .016); cw = p[0][0] > 0; gv, gf = sheet(p, [], (2.1, 2.3, 2.5, 2.7, 2.9), (-.7, -.45, -.2, 0, .2, .45, .7)) if CROSS else (p, [tuple(range(len(p))) if cw else tuple(range(len(p)))[::-1]]); G.raw([(a, b, zf(a, b) - .02) for a, b in gv], gf, (.86, .86, .86), PAINT, .05, [(a, b) for a, b in gv])
    for p, cx in zip(lamp, (-.83, .83)):
        rv(p, -.01, .11, (.03, .03, .032)); frame(p, .02, .012); P.raw([(a, b, zf(cx, b) - .11) for a, b in p], [tuple(range(len(p)))], (.05, .05, .055), PAINT, .3, lambda c, n: sw('white', c.x, c.y))
        for k, r in ((-.15, .078), (.02, .07), (.16, .055)): P.cyl((cx + k, 1.45, 9.79), (cx + k, 1.45, 9.845), r, (.86, .86, .84), METAL, .15, 16, r * 1.12, False); P.cyl((cx + k, 1.45, 9.80), (cx + k, 1.45, 9.815), r * .92, (.74, .74, .72), METAL, .2, 16)
        G.raw([(a, b, zf(a, b) - .012) for a, b in p], [tuple(range(len(p)))], (.9, .9, .9), PAINT, .05, [(a, b) for a, b in p])
    # wipers, handrails, step pads
    if CROSS:
        w = lambda x, y, d=.05: (x, y, zf(x, y) + d); blk = (.02, .02, .02); P.box((.24, .07, .06), w(.06, 1.84, .02), blk, PAINT, .5, .015, uvf=lambda c, n: sw('white', c.x, c.y)); P.tube([w(.06, 1.86), w(-.06, 2.2, .06), w(-.2, 2.55, .05)], .013, blk, PAINT, .95, 6); P.tube([w(-.02, 2.12, .026), w(-.38, 2.92, .026)], .013, blk, PAINT, .95, 6)
        P.box((.62, .2, .02), w(0, 1.46, .004), (.03, .03, .032), PAINT, .6, .01, uvf=lambda c, n: sw('white', c.x, c.y)); [P.box((.58, .012, .02), w(0, 1.39 + i * .035, .012), (.10, .10, .11), PAINT, .5, 0, uvf=lambda c, n: sw('white', c.x, c.y)) for i in range(5)]
    for s in (-1, 1):
        w = lambda x, y, d=.05: (s * x, y, zf(x, y) + d)
        if not CROSS: P.box((.2, .05, .05), w(.36, 1.95, .02), (.02, .02, .02), PAINT, .5, .012, uvf=lambda c, n: sw('white', c.x, c.y))
        if not CROSS: P.tube([w(.36, 1.95), w(.31, 2.2, .055), w(.24, 2.52, .05)], .011, (.02, .02, .02), PAINT, .95, 6); P.tube([w(.44, 1.95), w(.36, 2.22, .055), w(.25, 2.50, .05)], .009, (.02, .02, .02), PAINT, .95, 6); P.tube([w(.24, 2.2, .024), w(.24, 2.90, .024)], .012, (.012, .012, .012), PAINT, .95, 6)
        if not CROSS: P.tube([w(.62, 1.70, .005), w(.62, 1.70, .05), w(1.02, 1.70, .05), w(1.02, 1.70, .005)], .011, (.02, .02, .02), PAINT, .4, 6)
        # corner bumper: a faceted yellow box that steps forward
        q = [(.45, 1.24), (1.30, 1.24), (1.33, 1.10), (1.22, .62), (.52, .62), (.45, .74)] if not CROSS else [(.40, 1.26), (1.24, 1.26), (1.30, 1.10), (1.20, .50), (.62, .46), (.40, .72)]; f0 = [(s * a, b, 9.72) for a, b in q]; f1 = [(s * (a - (.06 if a > 1 else 0)), b - (.09 if b > 1.2 else 0), 10.02 + (.0 if b > .7 else -.03) - (.07 if a > 1 else 0)) for a, b in q]; m = len(q)
        F = [tuple(range(m, 2 * m))] + [(i, m + i, m + (i + 1) % m, (i + 1) % m) for i in range(m)]; F = [t[::-1] if s > 0 else t for t in F]
        b = bmesh.new(); bv = [b.verts.new(c) for c in f0 + f1]; [b.faces.new([bv[i] for i in t]) for t in F]; bmesh.ops.recalc_face_normals(b, faces=b.faces[:]); bmesh.ops.bevel(b, geom=[e for e in b.edges if len(e.link_faces) == 2], offset=.028, segments=2, affect='EDGES', profile=.6)
        P._take(b, I, W1, PAINT, .3, lambda c, n: sw('white' if CROSS else 'yellow', c.x * .3 + .5, c.y * .35))
    P.box((.92, .13, .24), (0, 1.185, 9.84), W1, PAINT, .3, .03, seg=2, uvf=lambda c, n: sw('white' if CROSS else 'yellow', c.x * .4 + .5, c.y * .4 + .3))
    P.raw([(-1.27, 1.18, 9.75), (1.27, 1.18, 9.75), (1.3, .55, 9.45), (-1.3, .55, 9.45), (-1.3, .55, 8.9), (1.3, .55, 8.9), (1.38, 1.18, 8.9), (-1.38, 1.18, 8.9)], [(3, 2, 1, 0), (2, 5, 6, 1), (4, 3, 0, 7), (4, 5, 2, 3)], (.012, .012, .013), PAINT, .6, lambda c, n: sw('white', c.x, c.y), smooth=False)
    P.box((2.5, .75, .06), (0, .80, 9.42), (.012, .012, .013), PAINT, .6, .01, uvf=lambda c, n: sw('white', c.x, c.y)); [P.box((.5, .42, .5), (s * 1.0, .60, 9.45), (.012, .012, .013), PAINT, .6, .04, uvf=lambda c, n: sw('white', c.x, c.y)) for s in (-1, 1)]
    # labels: number, destination, danger
    def lab(r, cx, cy, hw, hh, d, part=P): x, y, w, h = r; part.raw([(cx + a * hw, cy + b * hh, zf(cx + a * hw, cy + b * hh) + d) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [(0, 1, 2, 3)], W1, PAINT, .3, [uvn(((x + u * w) / L.W, (y + v * h) / L.H)) for u, v in ((0, 1), (1, 1), (1, 0), (0, 0))])
    if CROSS: lab(L.DEST, 0, 2.90, .34, .064, -.016)
    else: lab(L.NUM, .78, 1.80, .19, .05, .003); lab(L.DEST, -.60, 2.87, .36, .0675, -.045); lab(L.SIGN, -.95, 2.42, .055, .07, -.017)
    # coupler, snow plate, hoses
    K.box((.34, .34, .42), (0, .86, 9.72), (.12, .11, .10), RUST, .6, .02); K.box((.26, .26, .2), (0, .88, 9.98), (.2, .18, .16), RUST, .5, .03, seg=2); K.box((.12, .2, .1), (.08, .9, 10.08), (.25, .23, .2), RUST, .45, .02); K.cyl((-.2, .70, 9.98), (.2, .70, 9.98), .075, (.5, .5, .5), METAL, .45, 14); K.box((.5, .06, .12), (0, .69, 10.0), (.55, .55, .55), METAL, .5, .01)
    for x in (-.33, .33): K.tube([(x, 1.05, 9.7), (x * 1.05, .85, 9.86), (x * .9, .55, 9.84), (x * .75, .5, 9.7)], .022, (.02, .02, .02), PAINT, .6, 7); K.tube([(x * 1.2, 1.05, 9.7), (x * 1.3, .72, 9.88), (x * 1.25, .5, 9.7)], .016, (.45, .16, .06), PAINT, .6, 7)
    [K.box((.12, .26, .025), (s * .75, .25, 9.2), (.02, .02, .02), RUST, .6, .008, T(0, 0, 0)) for s in (-1, 1)]; [K.cyl((s * .8, .4, 9.3), (s * .8, .62, 9.3), .03, (.03, .03, .03), RUST, .6, 8) for s in (-1, 1)]
    # cab inside: side walls (or you see straight through it), desk, back wall, seat
    [Rm.box((.03, 1.75, 1.05), (s * 1.17, 2.02, 8.52), (.09, .10, .10), PAINT, .5, 0) if CROSS else Rm.box((.03, 2.1, 1.45), (s * 1.27, 2.2, 8.72), (.09, .10, .10), PAINT, .5, 0) for s in (-1, 1)]
    c = (.17, .18, .19); Rm.box((2.4, .5, .35), (0, 1.7, 9.35), c, PAINT, .5, .03); Rm.box((2.6, 2.1, .05), (0, 2.2, 8.0), (.5, .5, .48), PAINT, .5, 0); Rm.box((2.6, .04, 1.6), (0, 1.2, 8.8), c, PAINT, .5, 0); Rm.box((1.7, .04, .95) if CROSS else (2.5, .04, 1.5), (0, 3.12 if CROSS else 3.2, 8.45 if CROSS else 8.7), (.06, .06, .06), PAINT, .5, 0)
    Rm.box((.7, .02, .16), (0, 3.165, 8.75), (3, 3, 2.8), PAINT, .5, 0); Rm.box((1.7 if CROSS else 2.4, .16, .03), (0, 3.12, 8.9), (.05, .05, .05), PAINT, .5, 0)      # a dim cab light, hidden behind a lip
    Rm.box((.62, 1.75, .03), (0, 2.08, 8.04), (.2, .22, .23), PAINT, .5, 0); Rm.box((.3, .5, .02), (0, 2.42, 8.065), (.3, .29, .25), PAINT, .5, 0)      # door to the saloon, with its lit window
    Rm.box((.5, .8, .12), (-.6, 2.05, 8.45), (.03, .035, .06), PAINT, .6, .04)
def under(K, cab):
    """bogies, wheels and the boxes below the floor"""
    BR = (.05, .043, .037); DK = (.028, .027, .026); g = K.rng
    for z0 in (-6.75, 6.75):
        for dz in (-1.3, 1.3):
            z = z0 + dz; K.cyl((-.95, .42, z), (.95, .42, z), .075, BR, RUST, .6, 10)
            for s in (-1, 1):
                prof = [(.05, .06), (.30, .055), (.355, .03), (.395, .065), (.42, .065), (.42, -.045), (.45, -.06), (.45, -.075), (.30, -.05), (.05, -.06)]
                K.lathe([(r, a) for r, a in prof], BR, RUST, .5, 24, T(s * .75, .42, z) @ R(-90 * s, 'Z') @ R(180 if 0 else 0, 'Y'))
                K.cyl((s * .70, .42, z), (s * .795, .42, z), .421, (.62, .62, .62), METAL, .28, 26, caps=False)
                K.box((.2, .27, .30), (s * 1.02, .44, z), BR, RUST, .6, .03); K.cyl((s * 1.12, .43, z), (s * 1.18, .43, z), .10, (.16, .13, .11), RUST, .5, 12); K.box((.09, .06, .5), (s * 1.02, .31, z), DK, RUST, .6, .01)
                for q in (-.19, .19): K.cyl((s * 1.02, .52, z + q), (s * 1.02, .72, z + q), .062, (.03, .03, .03), PAINT, .7, 10)
        for s in (-1, 1):
            K.box((.13, .17, 3.1), (s * 1.02, .74, z0), BR, RUST, .6, .02); K.box((.15, .13, 1.0), (s * 1.02, .60, z0), BR, RUST, .6, .03); K.lathe([(0, .16), (.22, .15), (.29, .09), (.30, 0), (.26, -.1), (.2, -.12)], (.03, .03, .032), PAINT, .6, 16, T(s * .96, .9, z0))
            K.cyl((s * 1.14, .52, z0 + .25), (s * 1.14, .83, z0 + .9), .035, (.24, .22, .2), METAL, .5, 8); K.cyl((s * 1.14, .52, z0 + .25), (s * 1.14, .67, z0 + .565), .05, (.12, .1, .09), RUST, .6, 8)
            K.box((.09, .10, 2.0), (s * 1.17, .28, z0), (.16, .10, .06), WOOD, .8, .01); K.box((.17, .035, .30), (s * 1.27, .135, z0), (.25, .2, .18), RUST, .5, .01); K.box((.05, .14, .16), (s * 1.2, .2, z0), DK, RUST, .6, .01)
            K.tube([(s * 1.17, .3, z0 + .5), (s * 1.2, .55, z0 + .62), (s * 1.1, .85, z0 + .5)], .018, (.02, .02, .02), PAINT, .6, 6)
            for q in (-.75, .75): K.box((.11, .1, .2), (s * .82, .45, z0 + q + (.12 if q > 0 else -.12)), (.12, .06, .04), RUST, .7, .01)
        K.box((1.8, .15, .5), (0, .72, z0), BR, RUST, .6, .02)
    K.box((2.5, .08, 19.2 if not cab else 18.6), (0, .93, 0 if not cab else -.35), DK, RUST, .7, 0)
    K.box((1.3, .46, 9.4), (0, .68, 0), DK, RUST, .7, .02); K.box((.5, .3, 17), (0, .78, -.3), DK, RUST, .7, .02)
    z = -4.6
    for w, h, d, k in ((1.5, .52, .0, 'box'), (1.1, .46, .0, 'fins'), (1.5, .5, 0, 'tank'), (1.2, .56, 0, 'box'), (1.3, .5, 0, 'fins'), (.9, .42, 0, 'box')):
        for s in (-1, 1):
            tint = tuple(c * g.uniform(.75, 1.25) for c in (.036, .034, .032)); zc = z + w / 2
            if k == 'tank':
                for y, r in ((.72, .17),): K.cyl((s * .98, y, zc - w / 2 + .1), (s * .98, y, zc + w / 2 - .1), r, tint, RUST, .5, 16); [K.cyl((s * .98, y, zc + q), (s * .98, y, zc + q + .04), r + .008, DK, RUST, .6, 16) for q in (-.4, .4)]
            else:
                K.box((.62, h, w - .12), (s * 1.0, .90 - h / 2, zc), tint, RUST, .6, .015)
                for q in range(3): K.box((.012, h * .82, (w - .2) / 3 - .02), (s * 1.312, .90 - h / 2, zc + (q - 1) * (w - .2) / 3), tuple(c * 1.15 for c in tint), RUST, .55, .004)
                if k == 'fins': [K.box((.03, .018, w - .22), (s * 1.325, .90 - .07 - i * .045, zc), (.14, .13, .12), RUST, .5, 0) for i in range(8)]
                for q in (-1, 1): K.box((.03, .05, .04), (s * 1.325, .87, zc + q * (w / 2 - .16)), (.3, .28, .25), METAL, .5, .004)
        z += w
    for s in (-1, 1):
        K.tube([(s * 1.2, .9, -5), (s * 1.24, .86, -2), (s * 1.22, .87, 1), (s * 1.2, .9, 5)], .02, DK, PAINT, .6, 6)
        for zz in (-L.LEN + .1,) + (() if cab else (L.LEN - .1,)): K.box((.3, .06, .22), (s * 1.12, .62, zz), (.35, .3, .12), RUST, .6, .01); K.box((.03, .4, .03), (s * 1.12, .8, zz), DK, RUST, .6, 0)
    for zz in (-L.LEN - .05,) + (() if cab else (L.LEN + .05,)):
        s = -1 if zz < 0 else 1; K.cyl((0, .82, zz - s * .4), (0, .82, zz + s * .2), .08, DK, RUST, .6, 10); [K.tube([(x, 1.0, zz - s * .06), (x * 1.05, .62, zz + s * .12), (x, .55, zz + s * .3)], .025, (.02, .02, .02), PAINT, .6, 6) for x in (-.5, -.36, .42)]

# ---------------------------------------------------------------- passengers, from one scanned-looking person
def people():
    base = ROOT + '/assets-src/rocketbox/'; before = set(bpy.data.objects); bpy.ops.import_scene.fbx(filepath=base + 'Export/Male_Adult_04.fbx'); new = set(bpy.data.objects) - before
    arm = next(o for o in new if o.type == 'ARMATURE'); body = next(o for o in new if o.type == 'MESH'); pb = arm.pose.bones; B = lambda n: pb['Bip01 ' + n]; A = arm.matrix_world.copy(); Ai = A.inverted()
    if arm.animation_data: arm.animation_data_clear()
    for b in pb: b.matrix_basis.identity()
    bpy.context.view_layer.update(); toe = (A @ B('L Toe0').head) - (A @ B('L Foot').head); toe.z = 0; fwd = toe.normalized(); right = fwd.cross(Vector((0, 0, 1)))
    def turn(n, axis, deg):
        b = B(n); m = A @ b.matrix; h = m.translation.copy(); b.matrix = Ai @ (Matrix.Translation(h) @ Matrix.Rotation(math.radians(deg), 4, axis) @ Matrix.Translation(-h) @ m); bpy.context.view_layer.update()
    tex = {}
    for k in ('body', 'head', 'opacity'): i = bpy.data.images.load(base + f'Textures/m006_{k}_color.tga'); a = np.empty(len(i.pixels), np.float32); i.pixels.foreach_get(a); tex[k] = a.reshape(i.size[1], i.size[0], -1)
    out = []; rest = {b.name: b.matrix_basis.copy() for b in pb}; Zu = Vector((0, 0, 1))
    def down(k):
        for s, n in ((1, 'L'), (-1, 'R')): turn(n + ' UpperArm', fwd, -s * 52); turn(n + ' UpperArm', right, k); turn(n + ' Forearm', right, k * 1.6)
    def pose(i):
        for b in pb: b.matrix_basis = rest[b.name].copy()
        bpy.context.view_layer.update()
        if i < 3:
            for n in ('L', 'R'): turn(n + ' Thigh', right, 84 + i * 2); turn(n + ' Calf', right, -84 - 4 * i); turn(n + ' Foot', right, 0)
            down(24 + 9 * i); turn('Head', right, (-22, -4, -30)[i]); turn('Spine1', right, (6, 2, -3)[i]); turn('Head', Zu, (8, 28, -10)[i])
        elif i == 3: down(8); turn('R UpperArm', right, 125); turn('R Forearm', right, 20); turn('Head', Zu, 20)
        else: down(20); turn('L Forearm', right, 60); turn('Head', right, -26)
    for i in range(5):
        pose(i); dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(body.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg); o = bpy.data.objects.new(f'p{i}', me); sc.collection.objects.link(o); me.transform(body.matrix_world)
        for g in body.vertex_groups: o.vertex_groups.new(name=g.name)
        names = [g.name for g in body.vertex_groups]; mod = o.modifiers.new('d', 'DECIMATE'); mod.ratio = (560 if i < 3 else 900) / sum(len(p.vertices) - 2 for p in me.polygons); bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); m2 = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
        ang = math.atan2(fwd.x, fwd.y); hip = A @ B('Pelvis').head; m2.transform(Matrix.Rotation(ang, 4, 'Z') @ Matrix.Translation(-(Vector((hip.x, hip.y, hip.z if i < 3 else 0)))))   # now faces +y in Blender
        reg = []
        for v in m2.vertices:
            g = max(v.groups, key=lambda q: q.weight).group if v.groups else 0; n = names[g]; reg.append('head' if any(k in n for k in ('Head', 'Neck', 'Mouth', 'lip', 'Lip', 'Jaw', 'Eye', 'eyebrow', 'Cheek', 'Nose', 'Masseter', 'Caninus', 'Tongue')) else 'hand' if 'Hand' in n or 'Finger' in n else 'leg' if 'Thigh' in n or 'Calf' in n else 'foot' if 'Foot' in n or 'Toe' in n else 'top')
        uv = m2.uv_layers[0].data; tris = []; 
        for p in m2.polygons:
            k = m2.materials[p.material_index].name.split('_')[1].split('.')[0]; t = tex[k]; hh, ww = t.shape[:2]; cs = [t[int(uv[l].uv.y % 1 * (hh - 1)), int(uv[l].uv.x % 1 * (ww - 1)), :3] for l in p.loop_indices]; tris.append((tuple(p.vertices), [tuple(c) for c in cs], reg[p.vertices[0]]))
        # to game axes: Blender (x, y, z) -> (x, z, -y), so the person faces -z
        out.append(([(v.co.x, v.co.z, -v.co.y) for v in m2.vertices], tris)); bpy.data.objects.remove(o)
    for o in new: bpy.data.objects.remove(o, do_unlink=True)
    return out
def person(Rm, fig, m, g):
    vs, tris = fig; top = lin(g.choice(['#1c2430', '#5b1f22', '#23402f', '#6d6a63', '#2b2f3a', '#a08a62', '#37424f', '#141518', '#7a3b22'])); leg = lin(g.choice(['#1b1f2b', '#2a2a2c', '#3a3226', '#20283c'])); skin = g.uniform(.45, 1.5); hair = g.uniform(.4, 1.8)
    vv = [(m @ Vector(v)) for v in vs]
    for name in ('head', 'hand', 'top', 'leg', 'foot'):
        F = [t for t in tris if t[2] == name]
        if not F: continue
        s = Rm; b = bmesh.new(); used = {}; lay = b.loops.layers.float_color.new('c')
        mean = {}
        for f, cs, _ in F:
            for i, c in zip(f, cs): mean.setdefault(i, []).append(c)
        mean = {i: tuple(sum(q[k] for q in c) / len(c) for k in range(3)) for i, c in mean.items()}
        for f, cs, _ in F:
            cs = [mean[i] for i in f]
            for i in f:
                if i not in used: used[i] = b.verts.new(vv[i])
            try: q = b.faces.new([used[i] for i in f])
            except ValueError: continue
            for l, c in zip(q.loops, cs):
                lum = sum(c) / 3; dl = ((lum + .055) / 1.055) ** 2.4 if lum > .04 else lum / 13; c = tuple(((x + .055) / 1.055) ** 2.4 for x in c)
                l[lay] = (*(tuple(min(.8, x * skin * (.75 if dl > .05 else hair)) for x in c) if name in ('head', 'hand') else tuple(x * (.55 + dl * 6) for x in (top if name == 'top' else leg)) if name != 'foot' else (.03, .03, .03)), 1)
        cur = {}
        b.normal_update()
        vs2 = {v: s.bm.verts.new(v.co) for v in b.verts}
        for f in b.faces:
            q = s.bm.faces.new([vs2[v] for v in f.verts]); q.smooth = True
            for l, k in zip(f.loops, q.loops): k[s.uv].uv = (0, 0); k[s.kit].uv = (PAINT, .71); k[s.col] = l[lay]
        b.free()
FIGS = people(); print('people', [len(t) for _, t in FIGS])
def room(Rm, cab, seed):
    """what you see through the windows"""
    g = random.Random(seed); z1 = 7.95 if cab else 9.6; z0 = -9.6; mid = (z0 + z1) / 2; ln = z1 - z0; WALL = (.62, .60, .55); FL = (.10, .11, .13)
    def strips(part_len, n, f):
        for i in range(n): f(z0 + ln * (i + .5) / n, ln / n)
    strips(ln, 24, lambda z, d: (Rm.raw([(-1.28, 1.17, z - d / 2), (0, 1.17, z - d / 2), (1.28, 1.17, z - d / 2), (-1.28, 1.17, z + d / 2), (0, 1.17, z + d / 2), (1.28, 1.17, z + d / 2)], [(0, 3, 4, 1), (1, 4, 5, 2)], FL, PAINT, .5),
        [Rm.raw([(s * a, b, z + q) for q in (-d / 2, d / 2) for a, b in ((.62, 3.28), (1.0, 3.2), (1.22, 2.98), (1.31, 2.72))], [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6)] if s < 0 else [(4, 5, 1, 0), (5, 6, 2, 1), (6, 7, 3, 2)], (.66, .65, .6), PAINT, .5) for s in (-1, 1)],
        Rm.raw([(a, 3.28, z + q) for q in (-d / 2, d / 2) for a in (-.62, 0, .62)], [(0, 1, 4, 3), (1, 2, 5, 4)], (.66, .65, .6), PAINT, .5), None))
    for s in (-1, 1):
        for i in range(12): z = z0 + ln * (i + .5) / 12; Rm.box((.03, .036, ln / 12 - .14), (s * .42, 3.262, z), (20, 18.5, 15.5), PAINT, .5, 0)
        ed = sorted([(z - w / 2, z + w / 2) for z, w in L.windows(cab)] + [(d - .62, d + .62) for d in L.DOORS]); cuts = [z0] + [q for e in ed for q in e] + [z1]
        for a, b in zip(cuts[::2], cuts[1::2]):
            if b - a > .02: Rm.box((.03, 1.62, b - a), (s * 1.325, 1.98, (a + b) / 2), WALL, PAINT, .5, 0)
        for z, w in L.windows(cab): Rm.box((.03, .70, w), (s * 1.325, 1.51, z), (.45, .46, .46), PAINT, .5, 0); Rm.box((.03, .1, w), (s * 1.325, 2.71, z), WALL, PAINT, .5, 0)
    for z in (z0, z1): Rm.box((2.6, 2.15, .03), (0, 2.2, z), (.5, .5, .48), PAINT, .5, 0); Rm.box((.7, 1.9, .04), (0, 2.1, z + (.02 if z < 0 else -.02)), (.25, .27, .28), PAINT, .5, 0)
    SEAT = lin('#20304a'); GRAB = lin('#d9a21b'); seats = []
    def seat(x, z, face):
        Rm.box((.44, .11, .44), (x, 1.60, z), SEAT, PAINT, .8, .03); Rm.box((.44, .62, .09), (0, .31, 0), SEAT, PAINT, .8, .035, T(x, 1.64, z - face * .23) @ R(-face * 9, 'X')); Rm.box((.42, .26, .03), (0, .20, -face * .055), (.4, .4, .4), PAINT, .5, .01, T(x, 1.64, z - face * .23) @ R(-face * 9, 'X')); Rm.box((.3, .38, .3), (x, 1.36, z), (.16, .17, .18), PAINT, .6, 0); seats.append((x, z, face))
    for a, b in ((z0 + .25, -5.4), (-3.85, 3.85), (5.4, z1 - .25)):
        n = int((b - a) / .82); 
        for i in range(n):
            z = a + (i + .5) * (b - a) / n; face = 1 if i % 2 else -1
            for s in (-1, 1): [seat(s * (1.05 - k * .46), z, face) for k in (0, 1)]
    for z in (-5.3, -3.9, 3.9, 5.3):
        for s in (-1, 1): Rm.cyl((s * .42, 1.17, z), (s * .42, 3.24, z), .017, GRAB, PAINT, .4, 7, caps=False); Rm.box((.72, .85, .025), (s * .93, 2.05, z), (.10, .13, .15), PAINT, .3, .004)
    for s in (-1, 1): Rm.cyl((s * .42, 3.08, z0 + .3), (s * .42, 3.08, z1 - .3), .014, GRAB, PAINT, .4, 6, caps=False)
    g.shuffle(seats)
    for x, z, f in seats[:12]: person(Rm, FIGS[g.randrange(3)], T(x, 1.73, z - f * .06) @ R(180 if f > 0 else 0, 'Y'), g)
    for i, z in enumerate((-4.9, -4.3, 4.4, 4.95)[: 3 + seed % 2]): person(Rm, FIGS[3 + g.randrange(2)], T(g.choice((-.35, .2, .4)), 1.18, z) @ R(g.uniform(0, 360), 'Y') @ Matrix.Scale(g.uniform(.92, 1.03), 4), g)

def far(cab, name):
    """one simple mesh: body section with the painted windows, plus dark blocks for bogies"""
    P = Part(name); zend = L.CAB if cab else L.LEN; row = 'cab' if cab else 'mid'; d = .035
    for sx in (1, -1):
        ys = (L.SILL, 1.6, 2.4, L.CANT); P.raw([(sx * (side_x(y) - d), y, z) for z in (-L.LEN, zend) for y in ys], [((i, i + 1, i + 5, i + 4) if sx < 0 else (i + 4, i + 5, i + 1, i)) [::-1] for i in range(3)], W1, PAINT, .3, [uvn(L.side_uv(row, z, y)) for z in (-L.LEN, zend) for y in ys])
    q = [(1.345 - d, 3.15, 1.72), (1.27 - d, 3.38, 1.4), (1.0, 3.62, 1.05), (.5, 3.745, .5), (0, 3.765, 0)]; pr = [(-a, b, -c) for a, b, c in q] + [(a, b, c) for a, b, c in q[-2::-1]]; n = len(pr)
    P.raw([(a, b, z) for z in (-L.LEN, zend) for a, b, c in pr], [(j, n + j, n + j + 1, j + 1) for j in range(n - 1)], W1, PAINT, .4, [uvn(L.roof_uv(z, c)) for z in (-L.LEN, zend) for a, b, c in pr])
    sec = [(a, b) for a, b, c in pr] + [(1.3, L.SILL), (-1.3, L.SILL)]
    P.raw([(a, b, -L.LEN) for a, b in sec], [tuple(range(len(sec)))], (.12, .12, .12), PAINT, .6, [sw('white', a, b) for a, b in sec], smooth=False)
    if cab:
        F = [(a * .93, 1.1 + (b - 1.1) * (.82 if b > 3 else .95), (10.0 - .33 * max(0, b - 1.6) - .16 * a * a) if CROSS else 9.93 - .235 * max(0, b - 1.7)) for a, b in sec[:-2]] + [(1.24, 1.1, 9.9), (-1.24, 1.1, 9.9)]; n = len(sec); B = [(a, b, zend) for a, b in sec]
        P.raw(B + F, [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n)], W1, PAINT, .3, lambda c, no: sw('white', c.z, c.y)); P.raw(F, [tuple(range(n))[::-1]], W1, PAINT, .3, [uvn(L.front_uv(a, b)) for a, b, c in F])
        for s in (-1, 1): P.box((.8, .58, .3), (s * .89, .92, 9.85), W1, PAINT, .3, 0, uvf=lambda c, no: sw('white' if CROSS else 'yellow', c.x, c.y)); P.box((.56, .23, .02), (s * .83, 1.45, 9.95), (.03, .03, .03), PAINT, .3, 0, uvf=lambda c, no: sw('white', c.x, c.y))
    else: P.raw([(a, b, L.LEN) for a, b in sec], [tuple(range(len(sec)))[::-1]], (.12, .12, .12), PAINT, .6, [sw('white', a, b) for a, b in sec], smooth=False); P.box((1.8, 2.3, .4), (0, 2.27, L.LEN + .1), (.02, .02, .02), PAINT, .7, 0, uvf=lambda c, no: sw('white', c.x, c.y))
    P.box((1.8, 2.3, .4), (0, 2.27, -L.LEN - .1), (.02, .02, .02), PAINT, .7, 0, uvf=lambda c, no: sw('white', c.x, c.y))
    u = lambda c, n: sw('white', c.z, c.y); K = (.07, .06, .055)
    for z in (-6.75, 6.75): P.box((2.2, .62, 3.4), (0, .52, z), K, PAINT, .7, 0, uvf=u)
    P.box((2.5, .5, 8.2), (0, .68, 0), K, PAINT, .7, 0, uvf=u); P.box((2.4, .12, 19), (0, .92, 0 if not cab else -.4), K, PAINT, .7, 0, uvf=u); return P.done(30)

objs = []
import time; t0 = time.time()
for cab in (True,) if CROSS else (True, False):
    k = 'cab' if cab else 'mid'; P, G, K, Rm = Part(k + '_paint'), Part(k + '_glass'), Part(k + '_kit', 5), Part(k + '_room', 7); Rm.glow = False
    shell(P, G, cab); under(K, cab); room(Rm, cab, 3 if cab else 8)
    if cab: nose(P, G, K, Rm)
    p, gl, ki, rm = P.done(40), G.done(20), K.done(38), Rm.done(72)
    # inside light: baked from the ceiling strips, so shadows under seats and bounce off walls are real
    lampm = colour_material('room', 0); nt = lampm.node_tree; a = nt.nodes['Color Attribute'] if 'Color Attribute' in nt.nodes else [n for n in nt.nodes if n.bl_idname == 'ShaderNodeVertexColor'][0]
    sep = nt.nodes.new('ShaderNodeSeparateColor'); gt = nt.nodes.new('ShaderNodeMath'); gt.operation = 'GREATER_THAN'; gt.inputs[1].default_value = 2; mu = nt.nodes.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; mu.inputs[1].default_value = 1.0; pr = nt.nodes['Principled BSDF']; nt.links.new(a.outputs[0], sep.inputs[0]); nt.links.new(sep.outputs[0], gt.inputs[0]); nt.links.new(gt.outputs[0], mu.inputs[0]); nt.links.new(a.outputs[0], pr.inputs['Emission Color']); nt.links.new(mu.outputs[0], pr.inputs['Emission Strength'])
    rm.data.materials.append(lampm); sc.world.use_nodes = True; sc.world.node_tree.nodes['Background'].inputs[1].default_value = 0; [o.__setattr__('hide_render', True) for o in (p, gl, ki)]
    bake(rm, 'COMBINED', 96); me = rm.data; n = len(me.loops); q = np.empty(n * 4, np.float32); me.color_attributes['Bake'].data.foreach_get('color', q); q = q.reshape(-1, 4); lum = np.median(q[:, :3].mean(1)); print(k, 'room median light', lum, 'max', q[:, :3].max(), 'p90', np.percentile(q[:, 0], 90), 'n', n, 'col max', max(d.color[0] for d in me.color_attributes['Col'].data)); col = np.empty(n * 4, np.float32); me.color_attributes['Col'].data.foreach_get('color', col); col = col.reshape(-1, 4); wall = (np.abs(col[:, 0] - .64) < .05) & (np.abs(col[:, 1] - .62) < .05)
    # people: one light value per corner point, or every facet shows
    vi = np.empty(n, np.int32); me.loops.foreach_get('vertex_index', vi); kt = np.empty(n * 2, np.float32); me.uv_layers['Kit'].data.foreach_get('uv', kt); who = np.abs(kt.reshape(-1, 2)[:, 1] - .71) < 1e-4
    acc = np.zeros((len(me.vertices), 3)); cnt = np.zeros(len(me.vertices)); np.add.at(acc, vi[who], q[who, :3]); np.add.at(cnt, vi[who], 1); q[who, :3] = (acc / np.maximum(cnt, 1)[:, None])[vi[who]]
    lit = q[wall, 0]; lit = lit[lit > lit.max() * .01]; ref = np.median(lit); print(k, 'wall light', ref, 'lit share', len(lit) / wall.sum()); assert ref > 0; q[:, :3] *= .34 / ref; pk = q[:, :3].max(1, keepdims=True); q[:, :3] *= np.where(pk > .25, (.25 + .45 * (1 - np.exp(-(pk - .25) / .45))) / np.maximum(pk, 1e-6), 1)   # shoulder: nothing but a lamp goes above .7
    q[(col[:, 0] > 1.2) & (col[:, 0] < 1.5), :3] = (.42, .37, .28); q[col[:, 0] > 1.5, :3] = (1, .97, .88); q[:, 3] = 1; me.color_attributes['Col'].data.foreach_set('color', q.ravel()); me.color_attributes.remove(me.color_attributes['Bake']); me.color_attributes.active_color = me.color_attributes['Col']
    [o.__setattr__('hide_render', False) for o in (p, ki)]; rm.hide_render = True
    p.data.materials.append(colour_material('p')); ki.data.materials.append(colour_material('k')); ao_into_colour(ki, 1.1, .1, 1.0); ao_into_colour(p, .8, .25, .8)
    for o in (p, ki): o.hide_render = True
    objs += [p, gl, ki, rm]; print(k, {o.name: sum(len(f.vertices) - 2 for f in o.data.polygons) for o in (p, gl, ki, rm)}, round(time.time() - t0), 's')
f = [far(True, 'far_cab')] if CROSS else [far(True, 'far_cab'), far(False, 'far_mid')]; objs += f; print({o.name: sum(len(q.vertices) - 2 for q in o.data.polygons) for o in f})
for name, xs in () if CROSS else (('head', (-.68, .98)), ('tail', (-.81, .85))):
    P = Part(name); 
    for i, x in enumerate((-.83 - .15 if name == 'head' else -.81, .83 - .15 if name == 'head' else .85)): r = .07 if name == 'head' else .052; P.cyl((x, 1.45, 9.822), (x, 1.45, 9.83), r, W1, PAINT, .2, 16)
    objs.append(P.done())
export(ROOT + '/public/models/' + ('train-crossline.bin' if CROSS else 'train.bin'), objs)
if '--save' in sys.argv: bpy.ops.wm.save_as_mainfile(filepath=sys.argv[sys.argv.index('--save') + 1])
