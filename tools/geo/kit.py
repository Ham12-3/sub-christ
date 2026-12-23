"""Shared by the stage builders: map coordinates, walls and roofs, and the packed mesh format read by src/world/data.ts."""
import glob, json, math, os, struct, re
import numpy as np, rasterio
from rasterio.features import rasterize
from rasterio.transform import from_origin
import mapbox_earcut as earcut
from pyproj.transformer import TransformerGroup
from scipy.interpolate import splprep, splev
from scipy.ndimage import gaussian_filter1d
from shapely.geometry import Polygon, LineString, Point, box
from shapely.ops import unary_union, polygonize
from shapely.strtree import STRtree
from shapely import make_valid
from scipy.ndimage import maximum_filter, uniform_filter
from scipy.interpolate import RegularGridInterpolator

OE, ON = 530278.3, 180436.3
T = TransformerGroup("EPSG:4326", "EPSG:27700", always_xy=True).transformers[0]
assert "(9)" in T.description, "OSTN15 grid not available: run with PROJ_NETWORK=ON (npm run data does)"
xz = lambda lon, lat: (lambda p: (p[0] - OE, ON - p[1]))(T.transform(lon, lat))
num = lambda v: float(re.match(r"-?[\d.]+", str(v)).group()) if v is not None and re.match(r"-?[\d.]+", str(v)) else None
load = lambda f: json.load(open(f"data/osm/{f}.json"))["elements"]
def geom(e):
    if e["type"] == "way":
        p = [xz(q["lon"], q["lat"]) for q in e["geometry"]]
        g = Polygon(p) if len(p) > 3 else None
    else:
        rings = {"outer": [], "inner": []}
        for m in e["members"]:
            if m.get("geometry") and len(m["geometry"]) > 1:
                rings["inner" if m.get("role") == "inner" else "outer"].append(LineString([xz(q["lon"], q["lat"]) for q in m["geometry"]]))
        area = lambda L: unary_union(list(polygonize(unary_union(L)))) if L else Polygon()
        g = area(rings["outer"]).difference(area(rings["inner"]))
    if g is None or g.is_empty: return None
    return g if g.is_valid else make_valid(g)
def polys(g):
    if g is None or g.is_empty: return []
    if g.geom_type == "Polygon": return [g] if g.area > 0.004 else []
    return [p for q in getattr(g, "geoms", []) for p in polys(q)]
meshes = []
class Mesh:
    """Every point also carries what the wall shader needs. look: (style, r, g, b, seed). wall: (metres along the wall, wall length, metres above
    the building's ground + 10, wall top above that ground), so windows line up with floors and corners."""
    def __init__(s): s.v, s.i, s.t, s.w = [], [], [], []
    def add(s, v, idx, look, wall=None):
        b = len(s.v); s.v += [tuple(map(float, p)) for p in v]; s.i += [b + int(k) for k in idx]; s.t += [look] * len(v); s.w += wall or [(0, 0, 10, 0)] * len(v)
STOCK, RED, PORTLAND, RENDER, GLASS, FLAT, SLATE, STONE, BLIND, BALLAST, PAVING, METAL, EARTH, GRANITE, LAMP, WHITE = range(16)
def look(style, rgb, seed=0):
    if isinstance(rgb, int): rgb = (rgb >> 16, rgb >> 8 & 255, rgb & 255)
    return (style | (seed % 16) << 4, *(int(min(255, max(0, c))) for c in rgb))
def tri(p):
    rings = [np.array(p.exterior.coords)[:-1]] + [np.array(r.coords)[:-1] for r in p.interiors]
    v = np.concatenate(rings); return rings, v, earcut.triangulate_float64(v, np.cumsum([len(r) for r in rings]).astype(np.uint32))
def up(v, idx):                                               # make every flat triangle face up
    idx = np.array(idx).reshape(-1, 3); a, b, c = v[idx[:, 0]], v[idx[:, 1]], v[idx[:, 2]]
    cr = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (b[:, 1] - a[:, 1]) * (c[:, 0] - a[:, 0]); idx[cr > 0] = idx[cr > 0][:, ::-1]; return idx.ravel()
def prism(m, p, y0, y1, tone, bottom=False, roof=None, top_tone=None, ground=None, roof_tone=None):
    """y0, y1: number or function(x, z). roof: (shape, height). ground: height windows are counted from."""
    rings, v, idx = tri(p.simplify(0.05) if len(p.exterior.coords) > 12 else p)
    F0 = y0 if callable(y0) else lambda x, z: y0
    F1 = y1 if callable(y1) else lambda x, z: y1
    pointed = roof and roof[1] > 0.3
    wall = (lambda x, z: F1(x, z) - roof[1]) if pointed else F1
    for k, r in enumerate(rings):
        ccw = sum((b[0] - a[0]) * (b[1] + a[1]) for a, b in zip(r, np.roll(r, -1, 0))) > 0
        E_ = list(zip(r, np.roll(r, -1, 0)))
        if (ccw if k == 0 else not ccw): E_ = [(b, a) for a, b in reversed(E_)]
        # facets of a curve count as one wall, so windows and joints run on round the corner
        dir_ = [math.atan2(b[1] - a[1], b[0] - a[0]) for a, b in E_]; len_ = [float(np.hypot(*(b - a))) for a, b in E_]; n_ = len(E_)
        joined = [abs((dir_[i] - dir_[i - 1] + math.pi) % (2 * math.pi) - math.pi) < 0.5 and min(len_[i], len_[i - 1]) < 4 for i in range(n_)]
        first = next((i for i in range(n_) if not joined[i]), 0); run_, runs = [], []
        for i in [(first + j) % n_ for j in range(n_)]:
            if run_ and not joined[i]: runs.append(run_); run_ = []
            run_.append(i)
        runs.append(run_); place = {}
        for q_ in runs:
            tot, at0 = sum(len_[i] for i in q_), 0.0
            for i in q_: place[i] = (at0, tot); at0 += len_[i]
        for i, (a, b) in enumerate(E_):
            if wall(*a) - F0(*a) < 0.02 and wall(*b) - F0(*b) < 0.02: continue
            g0 = ground if ground is not None else min(F0(*a), F0(*b)); u0, w = place[i]; u1 = u0 + len_[i]; h = max(0, max(wall(*a), wall(*b)) - g0); q = lambda y: max(0, y - g0 + 10)
            m.add([(a[0], F0(*a), a[1]), (b[0], F0(*b), b[1]), (b[0], wall(*b), b[1]), (a[0], wall(*a), a[1])], [0, 2, 1, 0, 3, 2], tone, [(u0, w, q(F0(*a)), h), (u1, w, q(F0(*b)), h), (u1, w, q(wall(*b)), h), (u0, w, q(wall(*a)), h)])
    if pointed:
        c = p.centroid; r = rings[0]; steps = {"dome": 5, "onion": 5, "round": 4}.get(roof[0], 1); prev = 1.0
        for q in range(steps):
            t1 = (q + 1) / steps; sc = math.cos(t1 * math.pi / 2) if steps > 1 else 0.0; h0 = math.sin(q / steps * math.pi / 2) if steps > 1 else 0; h1 = math.sin(t1 * math.pi / 2) if steps > 1 else 1
            for a, b in zip(r, np.roll(r, -1, 0)):
                g = lambda pt, k, h: (c.x + (pt[0] - c.x) * k, wall(*pt) + roof[1] * h, c.y + (pt[1] - c.y) * k)
                quad = [g(a, prev, h0), g(b, prev, h0), g(b, sc, h1), g(a, sc, h1)]
                w = float(np.hypot(*(b - a))); sl = roof[1] / steps; uv = [(0, w, 10 + q * sl, 0), (w, w, 10 + q * sl, 0), (w, w, 10 + (q + 1) * sl, 0), (0, w, 10 + (q + 1) * sl, 0)]
                e1, e2 = np.subtract(quad[1], quad[0]), np.subtract(quad[3] if steps > 1 else quad[2], quad[0]); m.add(quad, [0, 1, 2, 0, 2, 3] if e1[2] * e2[0] - e1[0] * e2[2] > 0 else [0, 2, 1, 0, 3, 2], roof_tone or tone, uv)
            prev = sc
        return
    vt = np.array(v); m.add([(q[0], F1(*q), q[1]) for q in vt], up(vt, idx), top_tone if top_tone is not None else tone)
    if bottom: m.add([(q[0], F0(*q), q[1]) for q in vt], up(vt, idx)[::-1], (tone[0], *[k_ * .85 for k_ in tone[1:4]]) if p.area > 60 else tone)      # broad undersides lie in shade
def planes(a, bits, step=True):
    """Differences between neighbours, zigzagged so small steps are small numbers, then low bytes and high bytes apart: gzip shrinks this to a fraction."""
    a = a.astype(np.int64); d = np.diff(a, axis=0, prepend=0) if step else a; m_ = (1 << bits) - 1; d = ((d + (1 << bits - 1)) & m_) - (1 << bits - 1); z = ((d << 1) ^ (d >> 63)) & m_
    return b"".join(((z >> 8 * b) & 255).astype(np.uint8).T.tobytes() for b in range(bits // 8))
def put(name, layer, m):
    if not m.i: return
    v = np.array(m.v); c = np.round((v.min(0) + v.max(0)) / 2); k = min(100, int(32000 / np.abs(v - c).max())); q = np.round((v - c) * k).astype(np.int16)
    row = np.c_[q.astype(np.int64), np.array(m.t, np.uint8), np.clip(np.round(np.array(m.w) * 50), 0, 65535).astype(np.int64)]; _, first, inv = np.unique(row, axis=0, return_index=True, return_inverse=True)     # drop repeated points, keep the order
    order = np.argsort(first); rank = np.empty_like(order); rank[order] = np.arange(len(order)); row = row[np.sort(first)]; i_ = rank[inv.ravel()][np.array(m.i)]; tri_ = i_.reshape(-1, 3); tri_ = tri_[(tri_[:, 0] != tri_[:, 1]) & (tri_[:, 1] != tri_[:, 2]) & (tri_[:, 0] != tri_[:, 2])]; i_ = tri_.reshape(-1, 1)
    meshes.append(dict(name=name, layer=layer, at=c.tolist(), k=k, v=planes(row[:, :3], 16), i=planes(i_, 32), t=planes(row[:, 3:7], 8), w=planes(row[:, 7:], 16), nv=len(row), ni=len(i_)))
def rooftop(mm, p, y, st, tone, seed, canopy, beside=False, gap=0):
    """What flat roofs really carry: a parapet, and then stairs, ducts, condensers, skylights, rails and aerials, or chimneys. beside: the roof is level with the
    track and close to it, so it gets small honest things instead of a plant room."""
    rng = np.random.default_rng(seed); q = p.simplify(0.4)
    ring = q.difference(q.buffer(-0.35, join_style="mitre"))
    for a in polys(ring): prism(mm, a, y - 0.1, y + (0.55 if st == GLASS else 0.9), (look(BLIND, tone[1:4]) if st in (STOCK, RED) else look(STONE, tone[1:4]) if st == PORTLAND else look(RENDER if st == RENDER else METAL, tone[1:4])), ground=y - 60)
    r_ = q.minimum_rotated_rectangle; c = np.array(r_.exterior.coords); u, v = c[1] - c[0], c[2] - c[1]; lu, lv = np.hypot(*u), np.hypot(*v); u, v = u / (lu + 1e-6), v / (lv + 1e-6); ctr = c[0] + (c[2] - c[0]) / 2; inner = q.buffer(-0.7)
    def unit(du, dv, w, d, h, lk, y_=y, top=None):
        o = ctr + u * du + v * dv; b_ = Polygon([o - u * w / 2 - v * d / 2, o + u * w / 2 - v * d / 2, o + u * w / 2 + v * d / 2, o - u * w / 2 + v * d / 2])
        if inner.contains(b_): prism(mm, b_, y_, y_ + h, lk, ground=y_ - 60, bottom=y_ > y + 0.05, top_tone=top); return True
    def pick(k): return (rng.random() - .5) * lu * k, (rng.random() - .5) * lv * k
    grey = lambda: look(METAL, (0x6f7477, 0x82878a, 0x5d6266, 0x8f9290)[rng.integers(4)])
    if st in (STOCK, RED) and p.area < 700:
        for k in np.arange(-lu / 2 + 1.6, lu / 2, 7.5):
            h = 1.9 + rng.random()
            if not unit(k, lv / 2 - 1.3, 1.9, 0.7, h, look(BLIND, tone[1:4])): continue
            unit(k, lv / 2 - 1.3, 2.05, 0.85, 0.12, look(STONE, (120, 112, 100)), y_=y + h)
            for e in (-.66, -.22, .22, .66) if gap < 200 else (): unit(k + e, lv / 2 - 1.3, .24, .24, .45 + rng.random() * .3, look(BLIND, 0x8a5240), y_=y + h + .12)
        if beside:
            for _ in range(int(min(5, p.area / 60))): unit(*pick(.7), 1.1, 1.7, 0.35, look(METAL, 0x3a4046), top=look(GLASS, 0x5d6d78))
        return
    if not beside:                                                              # stair and lift head in the wall's own material, with a capping
        du, dv = pick(.35); w, d, h = min(5.2, lu * .28), min(3.6, lv * .32), 2.4 + rng.random() * .7
        if unit(du, dv, w, d, h, look(BLIND if st in (STOCK, RED) else RENDER if st == RENDER else METAL, tuple(k * .85 for k in tone[1:4]))): unit(du, dv, w + .3, d + .3, .14, look(METAL, 0x54585b), y_=y + h)
        if p.area > 700:                                                        # a screened plant deck: louvres round it, fans on top
            du, dv = pick(.45); w, d = min(14, lu * .34), min(7, lv * .36)
            if unit(du, dv, w, d, 2.1, grey(), top=look(FLAT, 0x4a4c4e)) and gap < 200:
                for a in np.arange(-w / 2 + 1.1, w / 2 - .8, 1.9): unit(du + a, dv, 1.2, 1.2, .35, look(METAL, 0x3c4043), y_=y + 2.1)
    if gap > 220: return
    for _ in range(int(min(12, p.area / (45 if beside else 130)))):             # condensers in rows of two or three
        du, dv = pick(.82)
        for k in range(int(rng.integers(1, 4))): unit(du + k * 1.15, dv, .95, .42, .95, look(METAL, 0xa7aaa6), y_=y + .12)
    for _ in range(int(min(4, p.area / 260))):                                  # ducts
        du, dv = pick(.6); unit(du, dv, 3 + rng.random() * 5, .55, .5, look(METAL, 0x9a9f9f), y_=y + .4); unit(du, dv, .6, .6, 1.3, look(METAL, 0x8b9090))
    if beside and p.area > 60:
        for _ in range(int(min(6, p.area / 40))): unit(*pick(.75), 1.2, 1.2, 0.3, look(METAL, 0x3a4046), top=look(GLASS, 0x5d6d78))
    if gap > 90: return
    edge = inner.buffer(-0.5)                                                   # handrail
    for e in polys(edge)[:1]:
        for h in (.55, 1.1):
            for a in polys(e.difference(e.buffer(-.05, join_style="mitre"))): prism(mm, a, y + h - .04, y + h, look(METAL, 0x7d8285))
        L_ = e.exterior
        for k in np.arange(0, L_.length, 2.2):
            o = L_.interpolate(k); b_ = Point(o.x, o.y).buffer(.035, quad_segs=1); prism(mm, b_, y, y + 1.1, look(METAL, 0x7d8285))
    if rng.random() < .5:                                                       # aerial
        du, dv = pick(.5); unit(du, dv, .09, .09, 3.5 + rng.random() * 3, look(METAL, 0x9b9fa1))
def dress(mm, p, base, y0, y1, st, tone, seed, d_):
    """Depth on the walls of buildings near the track: cornice, string courses, floor edges, piers, downpipes, balconies."""
    rng = np.random.default_rng(seed + 5); q = p.simplify(0.3); H = y1 - base
    if q.area < 40 or H < 6 or len(q.exterior.coords) > 60: return
    trim = look(STONE, tuple(min(235, k * 1.12) for k in tone[1:4])) if st in (PORTLAND, RENDER) else look(STONE, (176, 166, 146))
    def band(at_, out_, h, lk):
        if at_ > y0 + 1:
            for a in polys(q.buffer(out_, join_style="mitre", mitre_limit=2).difference(q.buffer(-.05))): prism(mm, a, at_, at_ + h, lk, bottom=True)
    if st in (STOCK, RED, PORTLAND):
        band(y1 - .5, .38, .22, trim); band(y1 - .28, .5, .14, trim)
        if H > 9: band(base + 4.1, .22, .3, trim)
        if H > 16 and st == PORTLAND: band(y1 - 4.2, .3, .25, trim)
    elif st == RENDER and H > 9 and tuple(tone[1:4]) != tuple(look(BLIND, 0x86725a, 2)[1:4]):   # not on a bare brick plinth
        for k in np.arange(base + 3.5, y1 - 1, 3.5): band(k - .1, .16, .26, look(RENDER, tuple(k_ * .9 for k_ in tone[1:4])))
    c = np.array(q.exterior.coords); s_ = 1 if q.exterior.is_ccw else -1
    for a, b in zip(c[:-1], c[1:]):
        L_ = np.hypot(*(b - a))
        if L_ < 4: continue
        t_ = (b - a) / L_; n_ = np.array([t_[1], -t_[0]]) * s_
        def bit(k, w, out_, lo_, hi_, lk):
            o = a + t_ * k; prism(mm, Polygon([o - t_ * w / 2 - n_ * .02, o + t_ * w / 2 - n_ * .02, o + t_ * w / 2 + n_ * out_, o - t_ * w / 2 + n_ * out_]), lo_, hi_, lk, bottom=True)
        if st in (STOCK, RED):
            for k in np.arange(.45, L_, 11.0): bit(k, .1, .13, y0, y1 - .5, look(METAL, 0x24272a))                        # cast-iron downpipes
        if st == PORTLAND and L_ > 9:
            for k in np.linspace(.5, L_ - .5, max(2, int(L_ / 5.2))): bit(k, .75, .16, max(y0, base + 4.3), y1 - .5, trim)      # flat piers between the windows
        if st in (STOCK, RED, RENDER) and H > 14 and L_ > 8 and seed % 3 == 0 and d_ < 90:                                 # flats: balconies with rails
            for f_ in np.arange(base + 3.15 * 2, y1 - 3, 3.15):
                for k in np.arange(3.2, L_ - 2, 7.05):
                    bit(k, 2.6, 1.25, f_ - .16, f_, look(RENDER, (150, 148, 142)))
                    o = a + t_ * k
                    for e_ in np.linspace(-1.27, 1.27, 8 if d_ < 45 else 3): prism(mm, Polygon([o + t_ * (e_ - .02) + n_ * 1.2, o + t_ * (e_ + .02) + n_ * 1.2, o + t_ * (e_ + .02) + n_ * 1.24, o + t_ * (e_ - .02) + n_ * 1.24]), f_, f_ + 1.05, look(METAL, 0x33383c))
                    for e_ in (-1.28, 1.28): prism(mm, Polygon([o + t_ * (e_ - .02), o + t_ * (e_ + .02), o + t_ * (e_ + .02) + n_ * 1.22, o + t_ * (e_ - .02) + n_ * 1.22]), f_ + 1.0, f_ + 1.05, look(METAL, 0x33383c), bottom=True)
                    for h in (.12, 1.05): prism(mm, Polygon([o - t_ * 1.3 + n_ * 1.2, o + t_ * 1.3 + n_ * 1.2, o + t_ * 1.3 + n_ * 1.24, o - t_ * 1.3 + n_ * 1.24]), f_ + h - .05, f_ + h, look(METAL, 0x33383c), bottom=True)
def ribs(mm, p, y0, y1, tone, pitch, wide, proud, storeys=0, crown=0):
    """Piers standing proud of a facade every `pitch` metres, with beams every `storeys` metres and an open crown above the roof."""
    ring = np.array(p.simplify(0.8).exterior.coords)
    if p.exterior.is_ccw: ring = ring[::-1]
    for a, b in zip(ring[:-1], ring[1:]):
        l = float(np.hypot(*(b - a)))
        if l < 2.5: continue
        d = (b - a) / l; o = np.array([-d[1], d[0]]); o = -o if p.contains(Point(*((a + b) / 2 + o * .3))) else o; n = max(1, round(l / pitch))
        slab = lambda c0, c1, h0, h1, out: prism(mm, Polygon([a + d * c0 - o * .1, a + d * c1 - o * .1, a + d * c1 + o * out, a + d * c0 + o * out]), h0, h1, tone, bottom=True)
        for k in range(n + 1): q = l * k / n; slab(max(0, q - wide / 2), min(l, q + wide / 2), y0, y1 + crown, proud)
        if storeys:
            for h_ in np.arange(y1 + crown - .6, y0 + 4, -storeys): slab(0, l, h_, h_ + .55, proud - .06)

def write(name, layers=True):
    """Pack every mesh made with put() into public/data/<name>-city.bin."""
    head, blob = [], b""
    for q in meshes:
        parts = [q["v"], q["i"], q["t"], q["w"]]; head.append(dict(name=q["name"], layer=q["layer"], at=q["at"], k=q["k"], nv=q["nv"], ni=q["ni"], o=len(blob)))
        for p in parts: blob += p + b"\0" * (-len(p) % 4)
    h = json.dumps(head, separators=(",", ":")).encode(); h += b" " * (-len(h) % 4)
    open(f"public/data/{name}-city.bin", "wb").write(__import__("gzip").compress(struct.pack("<I", len(h)) + h + blob, 9, mtime=0))  # packed here because many hosts do not compress .bin
    lay = {}
    for q in meshes: a = lay.setdefault(q["layer"], [0, 0]); a[0] += 1; a[1] += q["ni"] // 3
    print("meshes and triangles", lay, "file %.1f MB" % ((len(h) + len(blob)) / 1e6))
