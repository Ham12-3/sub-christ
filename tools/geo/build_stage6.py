"""Builds the Stage 6 world from OpenStreetMap and LIDAR.  Run: npm run data

Writes public/data/stage6.json (track line, landmarks, bridge edges, platforms) and
public/data/stage6-city.bin (meshes: terrain, river, buildings, viaduct, platforms, bridges, neighbouring track).
World frame: metres, x east, y up (Ordnance Datum height), z south, origin at the Charing Cross platform stop.
"""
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
from kit import *  # noqa: F403

START, FINISH_PTS = -560.0, [(-34, -29), (-62, -50), (-92, -70), (-128, -81), (-165, -81), (-198, -76), (-222, -60), (-240, -41)]
WATER = 2.9       # estimate: 24 December 2026 is a full-moon spring tide with high water mid-afternoon; LIDAR shows 3.2
LANE_CLEAR = 6.6  # half width kept free of buildings and platforms around the three lanes

# ---------------------------------------------------------------- LIDAR as one array each, in world metres
def lidar(kind):
    a, b = rasterio.open(f"data/lidar/stage6-{kind}.tif"), rasterio.open(f"data/lidar/stage6-east-{kind}.tif")
    out = np.full((3200, 5000), np.nan, np.float32)          # E 529400-534400, N 181800-178600
    out[:2200, :4000] = a.read(1); out[1200:2200, 4000:] = b.read(1); out[2200:, :4000] = rasterio.open(f"data/lidar/stage6-south-{kind}.tif").read(1)
    out[out < -50] = np.nan
    return out
DSM, DTM = lidar("dsm"), lidar("dtm")
W0, N0 = 529400 - OE, ON - 181800                             # x of left edge, z of top edge
NODATA = np.isnan(DTM); DTM = np.where(np.isnan(DTM), np.nanmedian(DTM), DTM)
def at(A, x, z):
    i, j = np.clip((np.asarray(z) - N0).astype(int), 0, 3199), np.clip((np.asarray(x) - W0).astype(int), 0, 4999)
    return A[i, j]

# ---------------------------------------------------------------- track line
A = [r for r in json.load(open("data/geo/stage6-approach.json")) if START - 60 < r["s"] < -3]
raw = A + json.load(open("data/geo/stage6-route.json"))
P = np.array([(r["e"] - OE, ON - r["n"]) for r in raw] + FINISH_PTS)
ch = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(P, axis=0).T))])
wt = np.ones(len(P)); wt[-len(FINISH_PTS) - 12:] = 0.5
tck, _ = splprep(P.T, u=ch, w=wt, s=len(P) * 0.35, k=5)
f = np.array(splev(np.linspace(0, ch[-1], 40000), tck)).T
L = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(f, axis=0).T))])
track = LineString(f)
dev = np.array([track.distance(Point(p)) for p in P[:len(raw)]])
s0 = track.project(Point(P[len(A)]))                          # s = 0 at the London Bridge stop
n = int((L[-1]) // 2); ls = np.arange(n + 1) * 2.0
X, Z = np.interp(ls, L, f[:, 0]), np.interp(ls, L, f[:, 1]); S = ls - s0
keep = S >= START; X, Z, S = X[keep], Z[keep], S[keep]
hd = np.unwrap(np.arctan2(np.gradient(X), -np.gradient(Z)))   # compass heading: 0 north, clockwise
curv = np.gradient(gaussian_filter1d(hd, 2), S)
s_cc = track.project(Point(0, 0)) - s0
print(f"track {S[0]:.0f}..{S[-1]:.0f} m, Charing Cross stop at s={s_cc:.0f}; off real track: max {dev.max():.2f} m, mean {dev.mean():.2f} m; tightest radius {1/np.abs(curv).max():.0f} m at s={S[np.abs(curv).argmax()]:.0f}")
assert dev.max() < 2.5

nx, nz = np.cos(hd), np.sin(hd)                               # unit vector to the right of travel
rs = np.array([track.project(Point(p)) - s0 for p in P[:len(raw)]]); rd = np.array([r["deck"] for r in raw])   # LIDAR on the real rails, not on the smoothed line
ok = np.array([rd[i] > np.median(rd[np.abs(rs - rs[i]) < 45]) - 0.8 for i in range(len(rs))]); rs, rd = rs[ok], rd[ok]    # gaps between bridge girders
deck = np.array([np.percentile(rd[np.abs(rs - q) < 26], 20) for q in np.clip(S, rs[0], rs[-1])])
def bridge_over(a, b):                                        # canopies and buildings hide the track: join the clear ends
    i, j = np.searchsorted(S, a), np.searchsorted(S, b); deck[i:j] = np.interp(S[i:j], [a, b], [deck[i], deck[j]])
bridge_over(-245, 12)
i = np.searchsorted(S, 2630); street = s_cc + 75
deck[i:] = deck[i]
j = np.searchsorted(S, street); g_ = gaussian_filter1d(at(DTM, X, Z).astype(float), 8)
g_t = np.arange(len(S))[S > 3096]; g_[g_t] = g_[g_t[0]]                 # it stops at the head of the corner steps, so it must not follow them down
deck[j:] = np.interp(S[j:], [street, street + 40], [1, 0]) * deck[i] + (1 - np.interp(S[j:], [street, street + 40], [1, 0])) * g_[j:]
Y = gaussian_filter1d(deck, 8)
print("track height at", {int(q): round(float(np.interp(q, S, Y)), 1) for q in (-500, -240, 0, 170, 300, 400, 500, 600, 800, 1000, 1600, 2200, 2500, 2800, 2950, S[-1])}, "steepest %.1f%%" % (100 * np.abs(np.gradient(Y, S)).max()))
line = LineString(np.c_[X, Z]); near = lambda x, z: line.project(Point(x, z)) + S[0]
yat = lambda x, z: float(np.interp(near(x, z), S, Y))
lanes = LineString(np.c_[X, Z]).buffer(LANE_CLEAR, cap_style="flat")

# ---------------------------------------------------------------- mesh writer

# ---------------------------------------------------------------- river and ground
E = load("stage6-river"); idx = {(e["type"], e["id"]): e for e in E}
world = box(W0 + 5, N0 + 5, W0 + 4995, N0 + 3195)
river = unary_union([geom(e) for e in E if e.get("tags", {}).get("water") == "river"]).intersection(world)
print("river %.0f ha" % (river.area / 1e4))
m = Mesh()
for p in polys(river): prism(m, p.simplify(0.5), WATER, WATER, look(EARTH, 0x4a4434))
put("thames", "water", m)
STEP = 12; gx, gz = np.arange(W0 + 6, W0 + 4990, STEP), np.arange(N0 + 6, N0 + 3190, STEP)
tr = from_origin(W0, -N0, 1, 1)                               # raster rows run down z
flip = lambda g: __import__("shapely").transform(g, lambda c: np.c_[c[:, 0], -c[:, 1]])
wet = rasterize([(flip(river.buffer(-1)), 1)], (3200, 5000), transform=tr).astype(bool)
GX, GZ = np.meshgrid(gx, gz); GY = __import__('scipy.ndimage').ndimage.gaussian_filter(at(DTM, GX, GZ).astype(float), 1.4)
inside = at(wet.astype(np.float32), GX, GZ) > 0
GY = np.where(inside, -3, np.maximum(GY - 0.15, WATER + 1.0))
noeast = at(NODATA, GX, GZ)
# ---- Trafalgar Square has two levels, which a 12 m grid cannot show: a patch with the north terrace, the sunken square and the openings for its steps.
# Edges and heights are read off LIDAR. Local axes: along the terrace wall and down towards the column. The steps themselves are modelled in src/world/trafalgar-yard.ts
SQ_T = .27; sq_at = lambda o, a, b: (o[0] + math.cos(SQ_T) * a + math.sin(SQ_T) * b, o[1] - math.sin(SQ_T) * a + math.cos(SQ_T) * b)
SQ_NE, SQ_NW = (-232.2, -52.3), (-321.3, -26.3)
SQ_WELL = [Polygon([sq_at(SQ_NE, *q) for q in ((-4.7, .1), (4.7, .1), (4.7, -12.6), (-8, -12.6), (-8, -6), (-4.7, -6))]), Polygon([sq_at(SQ_NW, *q) for q in ((4.7, .1), (-4.7, .1), (-4.7, -12.6), (8, -12.6), (8, -6), (4.7, -6))]), Polygon([(-291.4, -38.0), (-267, -44.9), (-270.4, -57.2), (-294.6, -50)])]
SQ_LOW = unary_union([Polygon([sq_at(SQ_NW, -4.7, 0), sq_at(SQ_NW, 4.7, 0), sq_at(SQ_NW, 4.7, -3.2), (-318, -30.5), (-291.4, -38.1), (-267, -45), (-239.4, -52.4), sq_at(SQ_NE, -4.7, -2), sq_at(SQ_NE, -4.7, 0), sq_at(SQ_NE, 4.7, 0), (-224.8, -44), (-214.5, -2), (-210, 19), (-313.5, 19), (-316.5, 12)]).buffer(0), *SQ_WELL]).buffer(.02)
sq_j = [int(np.searchsorted(gx, q)) for q in (-346, -166)]; sq_i = [int(np.searchsorted(gz, q)) for q in (-116, 50)]; SQ_BOX = box(gx[sq_j[0]], gz[sq_i[0]], gx[sq_j[1]], gz[sq_i[1]])
sq_x, sq_z = np.arange(-362.5, -140, 1.), np.arange(-132.5, 66, 1.); SX, SZ = np.meshgrid(sq_x, sq_z); sq_d = at(DTM, SX, SZ).astype(float)
def sq_level(keep, blur):                                      # one level carried smoothly past its own edge
    w_ = keep.astype(float); g__ = lambda a, s_: gaussian_filter1d(gaussian_filter1d(a, s_, 0), s_, 1); near_, far_ = g__(w_, blur), g__(w_, 16) + 1e-9
    f_ = g__(sq_d * w_, 16) / far_; k_ = np.clip(near_ * 2, 0, 1); return RegularGridInterpolator((sq_z, sq_x), k_ * g__(sq_d * w_, blur) / (near_ + 1e-9) + (1 - k_) * f_, bounds_error=False, fill_value=None)
import shapely as _sh
sq_in, sq_out = _sh.contains_xy(SQ_LOW.buffer(-1.6), SX, SZ), ~_sh.contains_xy(SQ_LOW.buffer(2.2), SX, SZ)
sq_low, sq_up, sq_all = sq_level(sq_in & (sq_d < 9.7), 3), sq_level(sq_out & (sq_d > 7.5) & ~((sq_d > 12.75) & (SX < -224)) & ~((SX < -330) & (sq_d < 10.4) & (SZ < 8)), 2.2), sq_level(np.ones_like(sq_in), 2)
sq_grid = RegularGridInterpolator((gz, gx), GY)
def sq_y(x, z, low):
    k_ = float(np.clip((z - 2) / 15, 0, 1)); y_ = float((sq_low if low else sq_up)((z, x))) * (1 - k_) + float(sq_all((z, x))) * k_ - .12
    e_ = float(np.clip(SQ_BOX.exterior.distance(Point(x, z)) / 9, 0, 1)) if SQ_BOX.contains(Point(x, z)) else 0.; return y_ * e_ + float(sq_grid((z, x))) * (1 - e_)
for i in np.flatnonzero(S > 3038): k_ = min(1., (S[i] - 3038) / 14); Y[i] = Y[i] * (1 - k_) + (sq_y(X[i], Z[i], False) + .015) * k_          # from here the runner's feet are on this ground
m = Mesh(); SQ_CELL = 4
for a in np.arange(SQ_BOX.bounds[0], SQ_BOX.bounds[2] - 1, SQ_CELL):
    for b in np.arange(SQ_BOX.bounds[1], SQ_BOX.bounds[3] - 1, SQ_CELL):
        for low_, g in ((True, box(a, b, a + SQ_CELL, b + SQ_CELL).intersection(SQ_LOW)), (False, box(a, b, a + SQ_CELL, b + SQ_CELL).difference(SQ_LOW))):
            for p in polys(g):
                _, v, i_ = tri(p); m.add([(x, sq_y(x, z, low_), z) for x, z in v], up(v, i_), look(EARTH, 0x6d6b68))
for g in polys(SQ_LOW):                                       # stone below the edge, wherever no wall or step hides it
    c = np.array(g.exterior.segmentize(2).coords)
    for a, b in zip(c, c[1:]):
        ya, yb = (sq_y(*a, False) + .01, sq_y(*b, False) + .01); la, lb = (sq_y(*a, True) - .3, sq_y(*b, True) - .3); q = [(a[0], la, a[1]), (b[0], lb, b[1]), (b[0], yb, b[1]), (a[0], ya, a[1])]; m.add(q, [0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2], look(GRANITE, 0x9a9283))
put("ground-square", "ground", m)
sq_cell = np.zeros_like(noeast); sq_cell[sq_i[0]:sq_i[1], sq_j[0]:sq_j[1]] = True; noeast = noeast | sq_cell
print("square: terrace", round(sq_y(-250, -60, False), 2), "square floor", round(sq_y(-270, -15, True), 2), "| east side", [round(sq_y(x, z, False), 2) for x, z in ((-227.5, -52), (-224.8, -44), (-221.8, -32), (-218.7, -19), (-214.5, -2))], "| west side", [round(sq_y(x, z, False), 2) for x, z in ((-327.5, -27), (-323.5, -15), (-320, -2), (-316.5, 12))], "| by the finish", [round(sq_y(x, z, False), 2) for x, z in ((-203.8, -71.8), (-217.5, -63.8), (-223.9, -58.9), (-227, -60))])
for a in range(0, len(gz) - 1, 25):
    for b in range(0, len(gx) - 1, 25):
        zz, xx = slice(a, a + 26), slice(b, b + 26); g = np.stack([GX[zz, xx], GY[zz, xx], GZ[zz, xx]], -1); r, c = g.shape[:2]; m = Mesh()
        k = np.arange(r * c).reshape(r, c); q = np.stack([k[:-1, :-1], k[1:, :-1], k[:-1, 1:], k[:-1, 1:], k[1:, :-1], k[1:, 1:]], -1)
        q = q[~noeast[zz, xx][:-1, :-1]]
        if len(q): m.add(g.reshape(-1, 3), q.ravel(), look(EARTH, 0x6d6b68)); put(f"ground-{a}-{b}", "ground", m)
m = Mesh()                                                    # embankment walls
for p in polys(river):
    for r in [p.exterior, *p.interiors]:
        c = np.array(LineString(r.coords).simplify(1).segmentize(25).coords)
        for a, b in zip(c, c[1:]):
            if not world.buffer(-2).contains(LineString([a, b])): continue
            d = b - a; o = np.array([d[1], -d[0]]) / (np.hypot(*d) + 1e-9) * 8
            h = max(5.2, float(np.max([at(DTM, *(a + o)), at(DTM, *(a - o)), at(DTM, *(b + o)), at(DTM, *(b - o))]))); h = min(h, 7.5)
            quad = [(a[0], -3, a[1]), (b[0], -3, b[1]), (b[0], h, b[1]), (a[0], h, a[1])]; w = float(np.hypot(*d)); uv = [(0, w, 7, h), (w, w, 7, h), (w, w, h + 10, h), (0, w, h + 10, h)]; L_ = look(GRANITE, 0x8f8a82); m.add(quad, [0, 1, 2, 0, 2, 3], L_, uv); m.add(quad, [0, 2, 1, 0, 3, 2], L_, uv)
put("embankment", "ground", m)

# ---------------------------------------------------------------- viaduct, neighbouring tracks, platforms
rails = [(e, LineString([xz(q["lon"], q["lat"]) for q in e["geometry"]])) for e in load("stage6-rail") + load("stage6-east")
         if e["type"] == "way" and e["tags"].get("railway") == "rail" and e["tags"].get("tunnel") in (None, "no") and len(e["geometry"]) > 1]
zone = LineString(np.c_[X, Z][S < s_cc + 5]).buffer(60, cap_style="flat")
tracks = unary_union([l for _, l in rails]).intersection(zone)
hung = geom(idx[("way", 184107136)])
body = unary_union([tracks.buffer(3.2), LineString(np.c_[X, Z][S < s_cc + 70]).buffer(LANE_CLEAR + 0.4, cap_style="flat")]).buffer(8).buffer(-8)
wetbody = body.intersection(river.buffer(3)).union(hung.intersection(zone))
dry = body.difference(river.buffer(3))
lanes = LineString(np.c_[X, Z]).buffer(LANE_CLEAR + 0.4, cap_style="flat"); m = Mesh()   # the lane strip is its own piece: long triangles across it would cover the sleepers
for part, drop in ((lanes, 0.75), (None, 0.4)):
  near_y = lambda x, z, drop=drop: yat(x, z) - drop
  cut = lambda g: g.intersection(part) if part is not None else g.difference(lanes)
  for p in polys(cut(dry)): prism(m, p.simplify(0.15).segmentize(12), lambda x, z: min(float(at(DTM, x, z)) - 1, near_y(x, z)), near_y, look(BLIND, 0x8a7458), top_tone=look(BALLAST, 0x6e655c))
  for p in polys(cut(wetbody)): prism(m, p.simplify(0.15).segmentize(12), lambda x, z: near_y(x, z) - 1.1, near_y, look(METAL, 0x59675f), bottom=True, top_tone=look(BALLAST, 0x6e655c))
put("viaduct", "viaduct", m)
m = Mesh(); lamps = []                                        # brick parapet with a stone cap along the outside of the viaduct
plat_all = unary_union([geom(e).buffer(1.2) for e in E if e.get("tags", {}).get("railway") == "platform" and geom(e) is not None])
rim = unary_union([q.buffer(0.3).exterior for q in polys(body.difference(river.buffer(3)))])
sheds = unary_union([g for g in (geom(e) for e in load("stage6-buildings") + load("stage6-east") if e.get("tags", {}).get("building", "no") != "no") if g is not None and g.distance(line) < 70]).buffer(0.6)
rim = rim.difference(sheds).difference(plat_all).difference(lanes).difference(river.buffer(4)).intersection(zone.buffer(-6, cap_style="flat"))
tags = []                                                      # stretches of parapet facing the line, where paint could be sprayed: middle, facing, s, length
for g in getattr(rim, "geoms", [rim]):
    if g.length < 14 or g.geom_type != "LineString": continue
    gq = np.array(g.simplify(0.12).coords)
    for ga, gb in zip(gq[:-1], gq[1:]):
        gl = float(np.hypot(*(gb - ga)))
        if gl < 5: continue
        for gk in np.arange(3, gl - 2.4, 7.0):
            gp = ga + (gb - ga) * gk / gl; gs = near(*gp); gi = min(len(X) - 1, int(np.searchsorted(S, gs))); gn = np.array([gb[1] - ga[1], ga[0] - gb[0]]) / gl; gn = gn if gn @ (np.array([X[gi], Z[gi]]) - gp) > 0 else -gn; gp = gp + gn * .195
            if np.hypot(X[gi] - gp[0], Z[gi] - gp[1]) < 34: tags.append([round(float(gp[0]), 2), round(yat(*gp), 2), round(float(gp[1]), 2), round(math.atan2(gn[0], gn[1]), 3), round(float(gs))])
    for p in polys(g.simplify(0.12).buffer(0.18, cap_style="flat").segmentize(12)): prism(m, p, lambda x, z: yat(x, z) - 0.5, lambda x, z: yat(x, z) + 0.72, look(BLIND, 0x8a7458, 3))
    for p in polys(g.simplify(0.12).buffer(0.25, cap_style="flat").segmentize(12)): prism(m, p, lambda x, z: yat(x, z) + 0.72, lambda x, z: yat(x, z) + 0.82, look(PORTLAND, 0x9a958a), bottom=True)
put("parapet", "viaduct", m)
m = Mesh(); plats = []; pl = [geom(e) for e in E if e.get("tags", {}).get("railway") == "platform" and e["tags"].get("tunnel") != "yes" and (num(e["tags"].get("layer")) or 0) > 0]      # those on the ground belong to the bus stations below
for g in pl:
    if g is None or g.distance(line) > 45: continue
    mid = g.representative_point()
    if near(mid.x, mid.y) > s_cc + 20: continue
    for p in polys(g.difference(line.buffer(5.5))): prism(m, p.segmentize(15), lambda x, z: yat(x, z) - 0.35, lambda x, z: yat(x, z) + 0.95, look(WHITE, 0x8d8b84, 10) if near(mid.x, mid.y) < 60 else look(BLIND, 0x7d6b58, 1), top_tone=look(PAVING, 0x55534f, 1)); plats.append(p)
# pale edge stone, bobbled strip and yellow line, as thin strips on top
for p in plats:
    for a, b, st, rgb in ((0.02, 0.2, WHITE, 0xe2e1da), (0.2, 1.3, PAVING, 0x87837a), (1.42, 1.58, WHITE, 0xd9a21c)):
        for q in polys(p.buffer(-a).difference(p.buffer(-b))):
            v_ = tri(q.segmentize(12)); m.add([(k[0], yat(*k) + (1.0 if st == WHITE else 0.985), k[1]) for k in v_[1]], up(np.array(v_[1]), v_[2]), look(st, rgb, 1))
    for q in polys(p.buffer(0.07, join_style="mitre").difference(p.buffer(-0.12))): prism(m, q.segmentize(12), lambda x, z: yat(x, z) + 0.83, lambda x, z: yat(x, z) + 0.965, look(WHITE, 0xd2d0c8))
put("platforms", "viaduct", m)
# lamp posts down the middle of each platform, every 11 m; under a canopy the lamp hangs from it instead (added with the canopies)
PLAT = unary_union(plats)
joined = dropped = 0; toes = []; stops = []; side = []                                         # neighbouring tracks, clear of the three lanes: centre lines for the game to lay rails on
beside = __import__("shapely").line_merge(tracks.difference(LineString(np.c_[X, Z]).buffer(6.6)))
for g in getattr(beside, "geoms", [beside]):
    if g.length < 6: continue
    c = np.array(g.simplify(0.03).segmentize(6).coords)
    crosses = False
    for fx_end in (0, 1):                                      # where a track was cut off beside ours, curve it in to join the outer lane, as points do
        if fx_end: c = c[::-1]
        fx_d = line.distance(Point(*c[0])); fx_s = near(*c[0])
        fx_i = min(len(X) - 2, max(1, int(np.searchsorted(S, fx_s)))); fx_t = np.array([X[fx_i + 1] - X[fx_i - 1], Z[fx_i + 1] - Z[fx_i - 1]]); fx_v = np.array(c[0]) - np.array(c[min(2, len(c) - 1)]); fx_cos = abs(fx_t @ fx_v) / (np.hypot(*fx_t) * np.hypot(*fx_v) + 1e-9)
        crosses |= 6.4 < fx_d < 7.2 and fx_cos < .93 and g.length < 260
        crosses |= 5 < fx_d < 26 and fx_cos < .45 and g.length < 120       # a spur that leaves almost square across: it belongs to the lines on the bridge below
        if 6.4 < fx_d < 7.2 and len(c) > 2 and fx_s < 2650 and fx_cos > .985:      # only where it already runs almost parallel
            fx_sg = math.copysign(1, (c[0][0] - X[fx_i]) * nx[fx_i] + (c[0][1] - Z[fx_i]) * nz[fx_i]); fx_way = math.copysign(1, near(*c[0]) - near(*c[2])); fx_new = []
            for fx_q in range(1, 8):
                fx_j = int(np.searchsorted(S, fx_s + fx_way * fx_q * 5)); fx_u = fx_q / 7; fx_u = fx_u * fx_u * (3 - 2 * fx_u)
                if not 2 < fx_j < len(X) - 2: break
                fx_off = fx_sg * (fx_d + (3.4 - fx_d) * fx_u); fx_new.append((X[fx_j] + nx[fx_j] * fx_off, Z[fx_j] + nz[fx_j] * fx_off))
            if len(fx_new) == 7 and not LineString(fx_new).intersects(PLAT): c = np.vstack([np.array(fx_new)[::-1], c]); joined += 1; toes.append([round(float(fx_s + fx_way * 35), 1), int(fx_sg), int(fx_way)]); continue
    if crosses: dropped += 1; continue                         # another line passing over or under ours at an angle: without its own bridge it would just stop dead
    side.append([round(float(v), 2) for q in c for v in (q[0], yat(*q) - (0.12 if line.distance(Point(*q)) > 5 else 0.03), q[1])])
fx_all = [np.array(q_).reshape(-1, 3) for q_ in side]                    # tracks that lead nowhere get a buffer stop
for fx_k, fx_c in enumerate(fx_all):
    for fx_c in (fx_c, fx_c[::-1]):
        fx_a = fx_c[0]; fx_o = min(float(np.hypot(*(q_[:, [0, 2]] - fx_a[[0, 2]]).T).min()) for j_, q_ in enumerate(fx_all) if j_ != fx_k); fx_d = line.distance(Point(fx_a[0], fx_a[2])); fx_s = near(fx_a[0], fx_a[2])
        if 5.5 < fx_d < 34 and fx_o > 1.5 and 0 < fx_s < s_cc + 20 and len(fx_c) > 4: fx_b = fx_c[2]; stops.append([float(fx_a[0]), round(yat(fx_a[0], fx_a[2]), 2), float(fx_a[2]), round(math.atan2(fx_a[0] - fx_b[0], fx_a[2] - fx_b[2]), 3), round(float(fx_s))])
print("track ends", stops, "wall spots", len(tags), "toes", toes); print("points", joined, "crossing lines left out", dropped); print("neighbouring track", round(sum(LineString(np.array(q).reshape(-1, 3)[:, [0, 2]]).length for q in side)), "m in", len(side))
# where the platforms are across the track, every 6 m through Waterloo East: s, then left and right edge of each. The canopies in src/world/waterloo.ts stand on these.
sections = []
for q in np.arange(1380, 2000, 6.0):
    i = int(np.searchsorted(S, q)); a = np.array([X[i], Z[i]]); u = np.array([nx[i], nz[i]]); hit = LineString([a - u * 32, a + u * 32]).intersection(PLAT)
    e = sorted([round(float((np.array(k) - a) @ u), 2) for k in (g.coords[0], g.coords[-1])] for g in getattr(hit, "geoms", [hit]) if not g.is_empty and g.length > 1)
    if e: sections.append([round(float(S[i]), 1), *[v for w in e for v in sorted(w)]])
print("sections", len(sections)); [print(s_) for s_ in sections[::5]]

# ---------------------------------------------------------------- road and foot bridges
m = Mesh()
for e in E:
    t = e.get("tags", {})
    if t.get("man_made") != "bridge" or t.get("name") in ("Hungerford Bridge", "Golden Jubilee Bridge", "Holborn Viaduct"): continue
    for p in polys(geom(e)):
        if p.intersection(river).area < 200: continue
        cx = np.array(LineString(p.exterior.coords).segmentize(6).coords)
        ys = at(DSM, *(np.array(p.buffer(-2.5).exterior.coords).T if p.buffer(-2.5).geom_type == "Polygon" and not p.buffer(-2.5).is_empty else cx.T)); y = float(np.nanpercentile(ys, 35)); y = max(y, 6.5)
        prism(m, p, y - 1.8, y, look(PORTLAND, 0xb3aea2), bottom=True, top_tone=look(EARTH, 0x55545a))
        r = p.minimum_rotated_rectangle; a, b, c_, *_ = np.array(r.exterior.coords); ax, w = (b - a, c_ - b) if np.hypot(*(b - a)) > np.hypot(*(c_ - b)) else (c_ - b, b - a)
        ln = np.hypot(*ax); u = ax / ln; ctr = np.array(r.centroid.coords[0])
        for k in np.arange(-ln / 2 + 20, ln / 2, 45):
            q = ctr + u * k
            if river.buffer(-6).contains(Point(q)): prism(m, LineString([q - w / 2 * .9, q + w / 2 * .9]).buffer(2.2, cap_style="flat"), -3, y - 1.8, look(GRANITE, 0x9c968a))
put("bridges", "ground", m)
foot = [p for p in polys(geom(idx[("relation", 5640782)]))]
m = Mesh()
for p in foot: prism(m, p.simplify(.1), 11.2, 11.9, look(WHITE, 0xc4c8cb), bottom=True, top_tone=look(PAVING, 0x9c9c9c))
put("footbridges", "bridge", m)

# ---------------------------------------------------------------- buildings

B = {}
for e in load("stage6-buildings") + load("stage6-east") + load("stage6-south"): B[(e["type"], e["id"])] = e
rows = []
for e in B.values():
    t = e.get("tags", {})
    is_part = t.get("building:part", "no") != "no"
    if (t.get("building", "no") == "no" and not is_part) or t.get("location") == "underground": continue
    g = geom(e)
    if g is None or not world.contains(g.representative_point()): continue
    rows.append(dict(e=e, t=t, g=g, part=is_part))
print(len(rows), "buildings and parts")
lab = rasterize([(flip(r["g"]), i + 1) for i, r in enumerate(rows) if not r["part"]], (3200, 5000), transform=tr, dtype="int32")
hi, lo = np.full(len(rows), np.nan), np.full(len(rows), np.nan)
o = np.argsort(lab, axis=None); fl = lab.ravel()[o]; cut = np.flatnonzero(np.diff(fl)) + 1
for grp in np.split(o, cut):
    k = lab.ravel()[grp[0]]
    if k: hi[k - 1], lo[k - 1] = np.nanpercentile(DSM.ravel()[grp], 80), np.nanpercentile(DTM.ravel()[grp], 20)
tree = STRtree([r["g"] for r in rows]); parts_area = np.zeros(len(rows))
for i, r in enumerate(rows):
    if not r["part"]: continue
    c = r["g"].representative_point(); r["home"] = None
    for k in tree.query(c):
        if not rows[k]["part"] and rows[k]["g"].buffer(0.5).contains(c): r["home"] = int(k); parts_area[k] += r["g"].area * ((num(r["t"].get("min_height")) or 0) < 6); break
drop_ids = {204068874, 31110737, 150920358}                   # Eye, Shard, Nelson's Column: built in code at published size
replaced = {i for i, r in enumerate(rows) if r["e"]["id"] in drop_ids}
eye = rows[next(i for i, r in enumerate(rows) if r["e"]["id"] == 204068874)]["g"]
PUBLISHED = {k: 98.5 for k in (1127232171, 1127232172, 1127232173, 1127232174)}   # Victoria Tower turrets: OSM says 96, published height is 98.5
CSS = dict(white=0xe6e3da, brown=0x8a6a4e, lightgrey=0xc4c2bc, grey=0x8e8d8a, light_brown=0xb09372, red=0x9a4a36, black=0x33343a, yellow=0xcab27a, beige=0xd8ccb0, tan=0xc0a47c, darkgrey=0x5f6064)
def colour(v):
    v = str(v or "").split(";")[0].strip().lower()
    if v in CSS: return CSS[v]
    return int(v[1:], 16) if re.fullmatch(r"#[0-9a-f]{6}", v) else int("".join(c * 2 for c in v[1:]), 16) if re.fullmatch(r"#[0-9a-f]{3}", v) else None
def mixc(rgb, k): return tuple(c * k for c in ((rgb >> 16), (rgb >> 8 & 255), (rgb & 255)))
GLASSY = {171614694, 389881291, 535308530, 535308531, 535308533, 535308535, 1455593628, 142658103, 492883595}
STONES = {46250966, 23484134, 23484161, 1789966, 1567699, 1127232171, 123557148, 28967337, 369161987, 26183417}
BRICKS = {24642569}
def hid_of(r): return rows[r['home']]['e']['id'] if r.get('home') is not None else r['e']['id']      # the building a part belongs to
def material(r, H, area, id_):
    """Style and colour of a building, from its tags where it has them, else from its use, height and age of area. Returns (look, roof look)."""
    t = r["t"]; home = rows[r["home"]] if r.get("home") is not None else None; ht = home["t"] if home else {}; kind = t.get("building", "yes"); kind = ht.get("building", kind) if r["part"] else kind
    hid = home["e"]["id"] if home else id_; h = (hid * 2654435761 >> 7) & 0xffff; pick = (h % 1000) / 1000; seed = h >> 10
    mat = t.get("building:material") or ht.get("building:material") or ""; col = colour(t.get("building:colour") or ht.get("building:colour")); k = 0.92 + (id_ * 37 % 17) / 100
    stocks, reds, stones, renders, glazes = (0xa08a64, 0x94805c, 0xab936a, 0x8a7654), (0x8e4a34, 0x9a543c, 0x7f4231), (0xc9c1ae, 0xbdb5a3, 0xd2cbba), (0xb9b4a8, 0x9d9a94, 0xcfc9bb, 0xa8a29a), (0x7f929c, 0x6f8390, 0x8c979a, 0x5f7480)
    warm = col is not None and (col >> 16) > (col & 255) * 1.9 and (col >> 16) - (col >> 8 & 255) > 45
    if hid in GLASSY: st = GLASS
    elif hid in STONES: st = STONE if hid in (369161987, 26183417, 123557148, 1567699) else PORTLAND
    elif hid in BRICKS: st = STOCK
    elif r['g'].distance(Point(-262, -2)) < 190 and H < 45: st = PORTLAND                      # Trafalgar Square is Portland stone all round
    elif hid == 27038418 or (home is None and 1376788560 < id_ < 1376788650): st = PORTLAND if t.get('roof:shape') != 'round' else METAL
    elif kind in ("church", "cathedral", "chapel", "monastery", "tower", "monument", "bridge"): st = STONE
    elif "glass" in mat: st = GLASS
    elif "brick" in mat: st = RED if warm else STOCK
    elif "stone" in mat: st = PORTLAND
    elif mat: st = RENDER
    elif kind in ("train_station", "roof", "garages", "service", "air_shaft"): st = METAL if H < 8 or kind == "roof" or home else STOCK if pick < 0.5 else RENDER
    elif kind in ("house", "terrace", "school", "residential", "pub"): st = STOCK if pick < 0.62 else RED if pick < 0.86 else RENDER
    elif H > 48: st = GLASS if pick < 0.7 or kind == "office" else RENDER
    elif kind == "office": st = GLASS if pick < 0.5 else PORTLAND if pick < 0.75 else RENDER
    elif H > 24: st = PORTLAND if pick < 0.32 else GLASS if pick < 0.55 else STOCK if pick < 0.8 else RENDER
    else: st = STOCK if pick < 0.46 else RED if pick < 0.66 else PORTLAND if pick < 0.84 else RENDER
    brown = hid_of(next(q for q in rows if q['e']['id'] == 1487939501)) in (hid, id_)      # the brown brick tower beside Waterloo East
    if brown: st, col = RENDER, 0x40352f
    if id_ == 1395618333: st, col = BLIND, 0xcfcabd                                       # the clock tower at 80 Strand is plain stone
    if hid in FRAMED: st, col = GLASS, 0x3f474c
    pal = {STOCK: stocks, RED: reds, PORTLAND: stones, STONE: (0xb5ac98, 0xa89f8c), RENDER: renders, GLASS: glazes, METAL: (0x8f9498, 0x9b9d9c), BLIND: (0xcfcabd,)}[st]
    if col is None or st == GLASS: col = pal[h % len(pal)]
    if st == STOCK and (col >> 16) > 200: col = pal[h % len(pal)]                  # pale paint tags on brick would wash it out
    rc = colour(t.get("roof:colour") or ht.get("roof:colour")); rm = t.get("roof:material", "")
    rt = look(SLATE, mixc(rc or (0x7f9a86 if rm == "copper" else 0x595d66), 0.9), seed) if t.get("roof:shape", "flat") != "flat" else look(FLAT, mixc(rc or (0x77756f, 0x6a6966, 0x8b8880)[h % 3], 0.9), seed)
    if st == STONE and t.get("roof:shape") in ("pyramidal", "cone"): rt = look(STONE, mixc(col, 0.9), seed)
    if hid == 369161987 and t.get("roof:shape") in ("dome", "onion", "round", "spherical"): rt = look(METAL, 0x7f8a92)
    return look(st, mixc(col, k), seed), rt, st
FRAMED = (535308530, 535308531, 535308535)                     # Casson Square: pale stone frames over dark glass
CX = 27038418; terraces, terraces_at, eaves_at = [], [], []
cells = {}; stats = dict(cut=0, raised=0, under=0)
SKIP = {int(k) for f in glob.glob("data/skip/*.json") for k in json.load(open(f))}      # OpenStreetMap ids modelled by hand in src/world, so not drawn from outlines
GALLERY = Polygon([(-291 + a * .967 + b * .254, -76 - a * .254 + b * .967) for a, b in ((-74, 14), (74, 14), (74, -52), (-74, -52))])  # modelled in code
for i, r in enumerate(rows):
    t, g = r["t"], r["g"]
    if r["e"]["id"] in SKIP: continue
    if i in replaced or (r["part"] and (r["home"] in replaced or (r["home"] is None and g.distance(eye) < 70 and num(t.get("height")) and num(t["height"]) > 12))): continue
    if not r["part"] and parts_area[i] > 0.35 * g.area: continue
    h = r["home"] if r["part"] else i
    c = g.representative_point(); base = lo[h] if h is not None and lo[h] == lo[h] else float(at(DTM, c.x, c.y))
    H = PUBLISHED.get(r["e"]["id"], num(t.get("height"))); lv = num(t.get("building:levels"))
    if H is None and not r["part"] and hi[i] == hi[i]: H = float(hi[i] - base)
    if H is None: H = lv * 3.3 + 1 if lv else (float(np.nanpercentile(at(DSM, *np.array(g.buffer(-.5).exterior.coords if g.buffer(-.5).geom_type == "Polygon" and not g.buffer(-.5).is_empty else [[c.x, c.y]]).T[:2]), 70)) - base)
    mh = num(t.get("min_height")); mh = mh if mh is not None else (num(t.get("building:min_level")) or 0) * 3.3
    if not H == H or H < 2: continue
    if c.distance(Point(-262, -2)) < 85 and g.area < 90 or r['e']['id'] in (30734422, 150920358): continue                              # kiosks and statues LIDAR turns into blocks
    if r["e"]["id"] in range(1376788575, 1376788606) and near(c.x, c.y) < 2795 or r["e"]["id"] == 1376788568: continue   # the front of Embankment Place is modelled in code
    if r['e']['id'] in range(1376788560, 1376788650) and c.distance(Point(-14, 6)) < 100 and base + H > yat(c.x, c.y) - 1:       # platforms and concourse run through Charing Cross station: keep only what stands above them
        if base + H < yat(c.x, c.y) + 9: continue
        mh = max(mh, yat(c.x, c.y) + 7.4 - base)
    if GALLERY.contains(c): print('gallery part', r['e']['id'], t.get('name'), round(g.area)); continue
    if 'building:part' in t and c.distance(Point(324, 493)) < 48: continue                                      # stairs of the London Eye, modelled in code
    if t.get('building') in ('toilets', 'kiosk'): H = min(H, 3.4)
    if g.area < 6 and H > 14 and mh < 1: continue                                                          # masts drawn as towers
    y0, y1 = base + mh, base + H
    if mh == 0: y0 = min(base, float(at(DTM, c.x, c.y))) - 1.5
    rh, shp = num(t.get("roof:height")), t.get("roof:shape")
    roof = None
    if shp in ("pyramidal", "cone", "dome", "onion", "spherical"): roof = (shp, min(rh if rh else math.sqrt(g.area) * .5, H - mh - .05))
    elif shp in ("gabled", "hipped", "half-hipped", "gambrel", "mansard", "round", "skillion") and rh: y1 -= rh * 0.45
    if g.distance(line) < LANE_CLEAR:                         # the three lanes run through or past it
        s_here = near(c.x, c.y); d = yat(c.x, c.y)
        if y1 < d - 0.5: stats["under"] += 1
        elif r['e']['id'] == 256371482: y1 = d - 0.8                                           # beneath the viaduct at Waterloo: LIDAR saw the railway above it
        elif y1 < d + 1.3 and s_here < 2680 and g.intersection(body).area > 0.25 * g.area: y1 = d - 0.8; stats["under"] += 1      # shops in the arches: LIDAR saw the track above them
        elif s_here > 2680:
            if y1 < d + 7.5: g = g.difference(lanes); stats["cut"] += 1
            else: y0 = max(y0, d + 6.6); stats["raised"] += 1
        else: g = g.difference(lanes); stats["cut"] += 1
    if t.get("building") == "roof" and mh == 0: y0 = y1 - 0.6
    if g.distance(line) < 60 and near(c.x, c.y) < 2650 and abs(y1 - yat(c.x, c.y)) < 4 and g.intersects(body): g = unary_union([q for q in polys(g.difference(body.buffer(0.5))) if not q.buffer(-1.8).is_empty])      # nothing stands among the rails, and no slivers are left over
    if g.distance(line) < 40 and "station" in (t.get("building", "") + t.get("public_transport", "")) and near(c.x, c.y) < 400 and y0 < yat(c.x, c.y): 
        y1 = min(y1, yat(c.x, c.y) + 0.0)                      # London Bridge concourse stays under the platforms
    key = (int(c.x // 250), int(c.y // 250)); mm = cells.setdefault(key, Mesh())
    tone, roof_tone, st = material(r, H, g.area, r["e"]["id"])
    if g.distance(line) < 9 and y1 < yat(c.x, c.y) + 4 and near(c.x, c.y) < 2700: tone = look(BLIND, 0x86725a, 2)   # station plinths and viaduct walls
    if mh > 0 and st != GLASS and H - mh < 4: tone = look(STONE if st in (STONE, PORTLAND) else METAL if st == METAL else BLIND if st in (STOCK, RED) else RENDER, tone[1:4])
    for p in polys(g):
        if y1 - y0 < 0.1: continue
        prism(mm, p, y0, y1, tone, bottom=(mh > 0 or y0 > base + 3), roof=roof if len(p.interiors) == 0 else None, top_tone=roof_tone, roof_tone=roof_tone, ground=base)
        gap = g.distance(line)
        if hid_of(r) in FRAMED and p.area > 150 and mh == 0: ribs(mm, p, base, y1, look(BLIND, 0xc4b9a6, 3), 3.4, .62, .42, 6.6, 5.5)
        elif tone[1:4] == look(RENDER, mixc(0x40352f, 0.92 + (r['e']['id'] * 37 % 17) / 100))[1:4] and p.area > 60 and y1 - y0 > 20: ribs(mm, p, base, y1, look(BLIND, 0x4a3d37, 1), 3.6, 1.3, .7)
        if r['e']['id'] == 1395618333:                         # its clock: dark bars and hands fixed straight to the stone, at ten to four
            fx_m, fx_o, fx_e = np.array([222.6, -176.2]), np.array([.625, .78]), np.array([.78, -.625]); fx_y = base + 52.2
            def bar(ang, r0, r1, w_):
                fx_s, fx_c = math.sin(ang), math.cos(ang); fx_p = [(r0, -w_), (r1, -w_), (r1, w_), (r0, w_)]; mm.add([(*(lambda q_: (q_[0], fx_y + rr * fx_c - ww * fx_s, q_[1]))(fx_m + fx_o * .5 + fx_e * (rr * fx_s + ww * fx_c)),) for rr, ww in fx_p], [0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2], look(BLIND, 0x0c0c0d))
            for k in range(12): bar(k * math.pi / 6, 3.2, 4.1, .2 if k % 3 else .32)
            bar(math.radians(300), -.6, 3.0, .17); bar(math.radians(115), -.5, 2.1, .26)
        if roof is None and hid_of(r) != 46250966 and p.area > 60 and y1 - y0 > 6 and st not in (METAL,) and gap < 900 and not (gap < 9 and near(*p.representative_point().coords[0]) > 2680): rooftop(mm, p, y1, st, tone, r["e"]["id"], canopy=False, beside=gap < 60 and abs(y1 - yat(c.x, c.y)) < 7, gap=gap)
        s_t = near(*p.representative_point().coords[0]); up_ = y1 - yat(*p.representative_point().coords[0])
        if roof is None and t.get('building') != 'roof' and 7 < gap < 42 and p.area > 70 and -3.5 < up_ < 11 and 40 < s_t < 2280 and not 1540 < s_t < 1745 and all(abs(s_t - fx_q) > 38 for fx_q in terraces_at):   # a terrace with Christmas lights
            fx_deck = p.buffer(-1.1, join_style="mitre"); fx_deck = max(polys(fx_deck), key=lambda fx_q: fx_q.area, default=None)
            if fx_deck is not None and fx_deck.area > 25:
                fx_ring = np.array(fx_deck.simplify(0.3).exterior.coords); fx_d = [line.distance(LineString(fx_ring[fx_k:fx_k + 2])) for fx_k in range(len(fx_ring) - 1)]
                fx_k = max(range(len(fx_d)), key=lambda fx_q: min(np.hypot(*(fx_ring[fx_q + 1] - fx_ring[fx_q])), 14) - fx_d[fx_q]); fx_a, fx_b = fx_ring[fx_k], fx_ring[fx_k + 1]; fx_n = max(1, round(np.hypot(*(fx_b - fx_a)) / 5.5))
                fx_c = np.array(fx_deck.representative_point().coords[0]); fx_spot = (fx_a + fx_b) / 2 * .72 + fx_c * .28; terraces_at.append(s_t)
                terraces.append([round(float(fx_spot[0]), 2), round(float(y1), 2), round(float(fx_spot[1]), 2), round(.8 + (len(terraces) * 37 % 10) / 22, 2) if fx_deck.contains(Point(*fx_spot)) else 0, [round(float(fx_v), 2) for fx_q in range(fx_n + 1) for fx_v in fx_a + (fx_b - fx_a) * fx_q / fx_n]])
        if st in (STOCK, RED, RENDER, PORTLAND) and 6 < gap < 48 and mh == 0 and 0 < up_ < 16 and 40 < s_t < 2280 and not 1540 < s_t < 1745 and all(abs(s_t - fx_q) > 45 for fx_q in eaves_at):   # a string of bulbs under the cornice, on the sides that face the line
            fx_ring = np.array(p.simplify(0.3).buffer(.56, join_style="mitre", mitre_limit=2).exterior.coords); fx_mid = p.centroid.distance(line); eaves_at.append(s_t)
            for fx_a, fx_b in zip(fx_ring[:-1], fx_ring[1:]):
                fx_l = np.hypot(*(fx_b - fx_a))
                if fx_l > 5 and Point(*((fx_a + fx_b) / 2)).distance(line) < fx_mid - 1: fx_n = max(1, round(fx_l / 2.4)); terraces.append([0, round(float(y1) - .42, 2), 0, -1, [round(float(fx_v), 2) for fx_q in range(fx_n + 1) for fx_v in fx_a + (fx_b - fx_a) * fx_q / fx_n]])
        if gap < 130 and mh == 0 and st != GLASS and r["e"]["id"] not in (369161987,): dress(mm, p, base, y0, y1, st, tone, r["e"]["id"], gap)
print("terraces", len(terraces))
for (a, b), mm in cells.items(): put(f"city-{a}-{b}", "city", mm)
m = Mesh(); canopies = [r for r in rows if r["t"].get("building") in ("roof", "train_station") and r["g"].distance(line) < 40 and near(*r["g"].representative_point().coords[0]) < s_cc + 40]
cover = unary_union([r["g"] for r in canopies]); under = {}
for r in canopies: print("canopy", r["e"]["id"], r["t"].get("name", ""), r["t"].get("building"), r["t"].get("height"), "s", round(near(*r["g"].representative_point().coords[0])), "area", round(r["g"].area), "off", round(r["g"].distance(line), 1))
for r in canopies:
    c = r["g"].representative_point(); b_ = float(at(DTM, c.x, c.y)); h_ = num(r["t"].get("height")); i_ = next(k for k, q in enumerate(rows) if q is r); top = b_ + h_ if h_ else hi[i_]
    under[i_] = top
sm = PLAT.buffer(-1.6)
for q in np.arange(-505, s_cc - 2, 5.5):
    i = int(np.searchsorted(S, q)); a = np.array([X[i], Z[i]]); u = np.array([nx[i], nz[i]]); f_ = np.array([-u[1], u[0]]); hit = LineString([a - u * 40, a + u * 40]).intersection(sm)
    for g in getattr(hit, "geoms", [hit]):
        if g.is_empty or g.length < 0.6: continue
        mid = np.array(g.interpolate(0.5, normalized=True).coords[0]); y = yat(*mid) + 0.95; pt = Point(mid)
        roofs = [under[k] for k in under if rows[k]["g"].contains(pt) and under[k] - y > 2.6]
        ends = [mid] if g.length < 7 else [np.array(g.interpolate(1.2).coords[0]), np.array(g.interpolate(g.length - 1.2).coords[0])]
        def bx(o, along, across, y0, y1, lk): prism(m, Polygon([o - f_ * along - u * across, o + f_ * along - u * across, o + f_ * along + u * across, o - f_ * along + u * across]), y0, y1, lk, bottom=True)
        if roofs:
            mine = 1560 < q < 1735; h = y + 3.15 if mine else min(min(roofs) - 0.75, y + 5.2)      # Waterloo East canopies are modelled in src/world/waterloo.ts
            for o in ends: bx(o, 0.75, 0.07, h - 0.09, h, look(LAMP, 0xfff1da)); bx(o, 0.8, 0.1, h, h + 0.07, look(METAL, 0xb0b3b5)); lamps.append([round(float(o[0]), 1), round(h - 0.2, 1), round(float(o[1]), 1)])
            if int(q / 5.5) % 2 == 0 and not mine and 0 < q < 2690: bx(mid, 0.13, 0.13, y - 0.05, min(roofs) - 0.3, look(METAL, 0x5f6b78)); bx(mid, 0.2, 0.2, y - 0.05, y + 0.35, look(METAL, 0x3a4450)); bx(mid, 0.12, min(2.6, g.length / 2), min(roofs) - 0.72, min(roofs) - 0.55, look(METAL, 0x9aa1a6))
        elif int(q / 5.5) % 3 == 0:
            bx(mid, 0.06, 0.06, y - 0.05, y + 4.9, look(METAL, 0xa9adb0)); bx(mid, 0.12, 0.9, y + 4.86, y + 4.98, look(METAL, 0x8d9194))
            for k in (-0.62, 0.62): bx(mid + u * k, 0.1, 0.24, y + 4.79, y + 4.87, look(LAMP, 0xfff1da))
            lamps.append([round(float(mid[0]), 1), round(y + 4.7, 1), round(float(mid[1]), 1)])
put("platform-lamps", "viaduct", m); print("lamps", len(lamps))
# trees: whatever LIDAR sees between 6 and 28 m that is not a building, bridge or railway
from scipy.ndimage import maximum_filter, uniform_filter
nd = np.nan_to_num(DSM - DTM); solid = rasterize([(flip(r["g"].buffer(2)), 1) for r in rows] + [(flip(body.buffer(6)), 1), (flip(river.buffer(1)), 1), (flip(unary_union([geom(e) for e in E if e.get("tags", {}).get("man_made") == "bridge"]).buffer(4)), 1)], (3200, 5000), transform=tr).astype(bool)
nd[solid] = 0; sm_ = uniform_filter(nd, 5); pk = (maximum_filter(sm_, 9) == sm_) & (sm_ > 4.5) & (nd > 8.5) & (nd < 28); ii, jj = np.nonzero(pk); trees = []
for i, j in zip(ii, jj):
    x, z = j + W0 + .5, i + N0 + .5; dd = line.distance(Point(x, z))
    if math.hypot(x + 273, z + 27) < 8: continue               # the Christmas tree itself
    if dd < 14 or dd > 620 or (dd > 260 and near(x, z) < 1700): continue
    trees.append([round(float(x), 1), round(float(DTM[i, j]), 1), round(float(z), 1), round(float(nd[max(0, i - 3):i + 4, max(0, j - 3):j + 4].max()), 1)])
print("trees", len(trees))
quay = []                                                      # lamp standards along both banks near the bridge
for g in polys(river):
    for r in [g.exterior, *g.interiors]:
        c = r.simplify(1)
        for k in np.arange(0, c.length, 22):
            q = c.interpolate(k); o = c.interpolate(k + 1); d = np.array([o.x - q.x, o.y - q.y]); n_ = np.array([d[1], -d[0]])
            for sg in (1, -1):
                w = np.array([q.x, q.y]) + n_ * 2.2 * sg
                if not river.contains(Point(w)) and world.buffer(-20).contains(Point(w)) and line.distance(Point(w)) < 750 and near(*w) > 1500: quay.append([round(float(w[0]), 1), round(max(5.0, min(7.5, float(at(DTM, *w)))), 1), round(float(w[1]), 1), round(float(n_[0] * sg), 2), round(float(n_[1] * sg), 2)]); break
print("quay lamps", len(quay))
# people: waiting on the platforms facing the nearer edge, watching the carols round the tree, and at the riverside market. x, height, z, facing (0 = +z), nearest s
rnd = np.random.default_rng(24); crowd = []; taken = {}; paths_ = {}                 # who stands where, in 2 m squares, and the ground each stroller covers
def clash(x, z, face, walk):
    """True if this person would stand in someone, be walked through, or walk through someone standing."""
    n_ = max(1, int(walk / .5)); steps_ = [(x + math.sin(face) * walk * k / n_, z + math.cos(face) * walk * k / n_) for k in range(n_ + 1)]
    cells_ = {(int(a // 2) + i, int(b // 2) + j) for a, b in steps_ for i in (-1, 0, 1) for j in (-1, 0, 1)}
    if any(math.hypot(a - c, b - d) < .68 for c_ in cells_ for c, d in taken.get(c_, ()) for a, b in steps_): return True
    if any(math.hypot(a - c, b - d) < (.66 if not walk else .45) and (not walk or abs(math.sin(face - f)) < .5) for c_ in cells_ for c, d, f in paths_.get(c_, ()) for a, b in steps_): return True
    for a, b in steps_: (paths_ if walk else taken).setdefault((int(a // 2), int(b // 2)), []).append((a, b, face) if walk else (a, b))
    return False
def stand(x, z, y, face, walk=0):
    if near(x, z) < 2920 and LineString([(x, z), (x + math.sin(face) * (walk + .01), z + math.cos(face) * (walk + .01))]).distance(line) < 6.4: return            # nobody strolls onto the rails
    if walk and abs(y - drawn(x, z)) < .3:                          # strolls stay on level ground, because a walker keeps the height they start at
        while walk > 0 and any(abs(drawn(x + math.sin(face) * v_, z + math.cos(face) * v_) - drawn(x, z)) > .07 for v_ in np.linspace(0, walk, 9)): walk = round(walk - 1.5, 1)
        if walk < 4: walk = 0
    if clash(x, z, face, walk): return
    crowd.append([*[round(float(x), 2), round(float(y), 2), round(float(z), 2), round(float(face), 2), round(float(near(x, z)))], walk])      # walk: metres they stroll before turning back, 0 for standing
TERRACE = LineString([(-326.8, -29), (-318, -30.5), (-291.4, -38.1), (-267, -45), (-239.4, -52.4), (-242.6, -64)])
from scipy.interpolate import RegularGridInterpolator
gy_ = RegularGridInterpolator((gz, gx), GY); drawn = lambda x, z: sq_y(x, z, SQ_LOW.contains(Point(x, z))) if SQ_BOX.contains(Point(x, z)) else float(gy_((z, x)))        # height of the ground as it is drawn
ROADS = [(LineString([(62, -206), (-20, -141), (-60, -108.5), (-94, -78), (-121, -52), (-145, -26), (-172, 4), (-190, 24)]), 7.9), (LineString([(-36, -95), (-50, -82), (-66.5, -61.5), (-83, -41), (-97, -45), (-112, -58)]), 3.7), (LineString([(-211, -206), (-212.5, -130), (-212, -92), (-207.5, -62), (-203.5, -28), (-203, -4), (-192, 24)]), 5.5)]      # the same streets as src/render/streetmap.ts
road_ = lambda x, z: any(l.distance(Point(x, z)) < w for l, w in ROADS)
def huddle(x, z, n, f):
    """A few people talking: a loose circle facing in, never a row."""
    if n < 2: stand(x, z, drawn(x, z), f); return
    r_ = .46 + .13 * n
    for k in range(n): a = f + 6.283 * k / n * (.8 if n > 2 else 1) + rnd.normal(0, .16); d = r_ * rnd.uniform(.9, 1.15); stand(x + math.sin(a) * d, z + math.cos(a) * d, drawn(x, z), a + math.pi + rnd.normal(0, .25))
def people():
    for p in plats:
        if p.distance(line) > 26: continue
        inner = p.buffer(-1.75)
        for q in polys(inner):
            busy = 1430 < near(*q.representative_point().coords[0]) < 1780; n_ = int(q.length / 2 / (2.6 if busy else 5)); x0, z0, x1, z1 = q.bounds; tries = 0; done = 0
            while done < n_ and tries < n_ * 200:
                tries += 1; a = Point(rnd.uniform(x0, x1), rnd.uniform(z0, z1))
                if not q.contains(a) or not -470 < near(a.x, a.y) < 2850: continue
                e = p.exterior.interpolate(p.exterior.project(a)); f = math.atan2(e.x - a.x, e.y - a.y) + rnd.normal(0, .5); done += 1; stand(a.x, a.y, yat(a.x, a.y) + .96, f)
                if rnd.random() < .45:                              # a companion, turned towards them
                    d = rnd.uniform(0, 6.28); b = Point(a.x + math.cos(d) * .85, a.y + math.sin(d) * .85)
                    if q.contains(b): stand(b.x, b.y, yat(b.x, b.y) + .96, math.atan2(a.x - b.x, a.y - b.y) + rnd.normal(0, .3))
    for q in np.arange(1500, 1735, 7.0):                          # strolling along the Waterloo East platforms
        i = int(np.searchsorted(S, q)); row = min(sections, key=lambda w: abs(w[0] - q))
        for a_, b_ in zip(row[1::2], row[2::2]):
            if b_ - a_ < 3.5 or rnd.random() < .45: continue
            off = a_ + 1.9 if abs(a_) > abs(b_) and a_ < -12 else (b_ - 1.75 if a_ < 0 else a_ + 1.8); off += rnd.uniform(-.3, .3)
            x, z = X[i] + nx[i] * off, Z[i] + nz[i] * off; stand(x, z, yat(x, z) + .96, (0 if rnd.random() < .5 else math.pi) + math.atan2(-nz[i] * -1, -nx[i]), round(float(rnd.uniform(7, 15)), 1))
    for pts_ in ([[396, 306], [418, 316], [436, 344], [452, 378], [462, 418], [458, 462], [446, 500]], [[370, 392], [390, 388], [418, 374], [448, 366], [482, 354], [515, 341]], [[360, 446], [384, 442], [420, 430], [456, 432], [487, 424]], [[499, 349], [488, 374], [476, 414], [464, 458], [452, 506]], [[428, 330], [420, 352], [401, 380], [386, 408], [378, 446]]):
        way_ = LineString(pts_)                                    # out for a walk in Jubilee Gardens, on the paths modelled in src/world/southbank-gardens.ts
        for q in np.arange(4, way_.length - 16, 3.6):
            if rnd.random() < .3: continue
            a_, b_ = way_.interpolate(q), way_.interpolate(q + 12); f = math.atan2(b_.x - a_.x, b_.y - a_.y); o_ = rnd.uniform(-1.5, 1.5); x, z = a_.x + math.cos(f) * o_, a_.y - math.sin(f) * o_; turn_ = rnd.random() < .5
            if turn_: x, z = b_.x + math.cos(f) * o_, b_.y - math.sin(f) * o_
            stand(x, z, drawn(x, z) + .1, f + (math.pi if turn_ else 0), round(float(rnd.uniform(8, 12)), 1))
            if rnd.random() < .5: stand(x + math.cos(f) * .7, z - math.sin(f) * .7, drawn(x, z) + .1, f + (math.pi if turn_ else 0), round(float(rnd.uniform(8, 12)), 1))
    fx_cars = unary_union([LineString([xz(c_["lon"], c_["lat"])[:2] for c_ in e["geometry"]]).buffer(7) for e in json.load(open("data/osm/stage6-rail.json"))["elements"] if e["type"] == "way" and len(e.get("geometry", [])) > 1 and e.get("tags", {}).get("highway") in ("primary", "secondary", "tertiary", "service")])
    fx_solid = unary_union([r["g"].buffer(1.2) for r in rows if r["g"].distance(line) < 120]); fx_made = 0
    for _ in range(4000):                                          # crossing the open ground round the IMAX and Shell Centre
        if fx_made >= 170: break
        q = rnd.uniform(1780, 2330); o_ = rnd.choice([-1, 1]) * rnd.uniform(12, 80); i = int(np.searchsorted(S, q)); x, z = X[i] + nx[i] * o_, Z[i] + nz[i] * o_; f, w = rnd.uniform(0, 6.28), rnd.uniform(6, 13); path = LineString([(x, z), (x + math.sin(f) * w, z + math.cos(f) * w)])
        if path.distance(line) < 12 or fx_solid.intersects(path) or fx_cars.intersects(path) or river.buffer(3).intersects(path): continue
        fx_made += 1
        for k in range(int(rnd.choice([1, 1, 2, 3]))): stand(x + math.cos(f) * .7 * k, z - math.sin(f) * .7 * k, drawn(x, z), f, round(float(w), 1))
    print("plaza groups", fx_made)
    made = 0
    while made < 90:                                               # crossing Trafalgar Square, clear of the fountains, the column, the tree and the runner
        a, d = rnd.uniform(0, 6.28), rnd.uniform(9, 62); x, z, f, w = -262 + math.cos(a) * d, -8 + math.sin(a) * d * .75, rnd.uniform(0, 6.28), rnd.uniform(9, 22)
        path = LineString([(x, z), (x + math.sin(f) * w, z + math.cos(f) * w)])
        if TERRACE.distance(path) < 2 or any(w_.buffer(1).intersects(path) for w_ in SQ_WELL) or path.distance(line) < 7 or any(path.distance(Point(*c_)) < r_ for c_, r_ in (((-246, -23.6), 15.5), ((-294.4, -9.2), 15.5), ((-261, 17), 14), ((-273, -27), 6.5))) or GALLERY.buffer(3).intersects(path): continue
        made += 1; stand(x, z, drawn(x, z), f, round(float(w), 1))
        if rnd.random() < .5: stand(x + math.cos(f) * .7, z - math.sin(f) * .7, drawn(x, z), f, round(float(w), 1))
    # the concourse, the forecourt and the pavements of Duncannon Street and the Strand
    def beside(q, r): i = int(np.searchsorted(S, q)); return X[i] + nx[i] * r, Z[i] + nz[i] * r, max(float(Y[i]), drawn(X[i] + nx[i] * r, Z[i] + nz[i] * r) if q > 2926 else 0), float(hd[i])
    for _ in range(120):
        q, r = rnd.uniform(2861, 2922), rnd.choice([-1, 1]) * rnd.uniform(6.6, 13.6)
        if abs(abs(r) - 10.4) < 0.7 or q < 2864: continue
        x, z, y, h_ = beside(q, r)
        if rnd.random() < 0.45: stand(x, z, y + .02, (h_ * -1) + math.pi * (rnd.random() < .5), round(float(rnd.uniform(5, 14)), 1)) if q < 2905 and q > 2880 else stand(x, z, y + .02, rnd.uniform(0, 6.28))
        else:
            stand(x, z, y + .02, rnd.uniform(0, 6.28))
            if rnd.random() < .5: stand(x + .75, z + .35, y + .02, rnd.uniform(0, 6.28))
    for _ in range(110):
        q, r = rnd.uniform(2990, 3056), rnd.choice([-1, 1]) * rnd.uniform(7.6, 10.4); x, z, y, h_ = beside(q, r)
        if rnd.random() < .6: stand(x, z, y + .02, -h_ + math.pi * (rnd.random() < .5), round(float(rnd.uniform(3, 8)), 1))
        else: stand(x, z, y + .02, rnd.uniform(0, 6.28))
    for _ in range(90):
        q, r = rnd.uniform(2927, 2985), rnd.choice([-1, 1]) * rnd.uniform(7.8, 26); x, z, y, h_ = beside(q, r)
        if math.hypot(x + 85.2, z + 51.9) < 4.2 or road_(x, z): continue
        stand(x, z, y + .02, rnd.uniform(0, 6.28))
        if rnd.random() < .5: stand(x + .7, z - .45, y + .02, rnd.uniform(0, 6.28))
    for _ in range(170):                                           # the open east side of the square, where the run ends: people heading for the tree and the stalls
        q, r = rnd.uniform(3064, 3139), rnd.choice([-1, 1]) * (7.4 + abs(rnd.normal(0, 9))); x, z, y, h_ = beside(min(q, S[-1] - 1), r); w = round(float(rnd.uniform(6, 16)), 1) if rnd.random() < .55 else 0; f = rnd.uniform(0, 6.28) if rnd.random() < .5 else -h_ + math.pi * (rnd.random() < .4)
        path = LineString([(x, z), (x + math.sin(f) * (w + .1), z + math.cos(f) * (w + .1))])
        if path.distance(line) < 6.6 or TERRACE.distance(path) < 2 or GALLERY.buffer(3).intersects(path) or any(path.distance(Point(*c_)) < r_ for c_, r_ in (((-246, -23.6), 15.5), ((-294.4, -9.2), 15.5), ((-261, 17), 14), ((-273, -27), 6.5))): continue
        if any(w_.buffer(1).intersects(path) for w_ in SQ_WELL) or math.hypot(x + 217.6, z + 52.4) < 3: continue
        n_ = int(rnd.choice([1, 2, 2, 3, 4]))
        if w: 
            for k in range(n_): stand(x + math.cos(f) * .72 * k + math.sin(f) * rnd.uniform(-.3, .3), z - math.sin(f) * .72 * k + math.cos(f) * rnd.uniform(-.3, .3), drawn(x, z), f, w)
        else: huddle(x, z, n_, f)
    for k in range(150):                                           # friends stopped to talk, all over the square and the terrace
        a, d = rnd.uniform(0, 6.28), rnd.uniform(12, 60); x, z = -262 + math.cos(a) * d, -22 + math.sin(a) * d * .8; c_ = Point(x, z)
        if TERRACE.distance(c_) < 3 or line.distance(c_) < 9 or GALLERY.buffer(4).contains(c_) or any(w_.buffer(2).contains(c_) for w_ in SQ_WELL) or any(math.hypot(x - q[0], z - q[1]) < r_ for q, r_ in (((-246, -23.6), 16.5), ((-294.4, -9.2), 16.5), ((-261, 17), 15), ((-273, -27), 9))): continue
        huddle(x, z, int(rnd.choice([2, 2, 3, 3, 4, 5])), rnd.uniform(0, 6.28))
    # carol singers in three curved rows with their backs to the tree, and the people listening to them
    CX_, CZ_, CF_ = -263.5, -33.5, math.atan2(.86, -.5)
    for r_ in range(3):
        for k in range(-5, 6): a = CF_ + k * .118 + rnd.normal(0, .012); d = 6.6 - r_ * .85; stand(CX_ - math.sin(CF_) * 6.6 + math.sin(a) * d, CZ_ - math.cos(CF_) * 6.6 + math.cos(a) * d, drawn(CX_, CZ_), CF_ + rnd.normal(0, .12))
    for k in range(120):
        a, d = CF_ + rnd.normal(0, .6), 4 + abs(rnd.normal(0, 3.2)); x, z = CX_ + math.sin(a) * d, CZ_ + math.cos(a) * d
        if math.hypot(x + 246, z + 23.6) > 15.5 and TERRACE.distance(Point(x, z)) > 2.2: stand(x, z, drawn(x, z), math.atan2(CX_ - x, CZ_ - z) + rnd.normal(0, .16))
    # sitting and standing on the wide steps, as in photos 1488315 and 106778683. Same step sizes as src/world/trafalgar-yard.ts
    steps_, q = [], 0.
    for i in range(18): d = 2.1 if i % 6 == 5 else .42; steps_.append((-q, 9.3 + .12 + i * .165, d)); q += d
    for i in range(2, 17):
        for u in np.arange(-11.6, 11.7, .78):
            if abs(abs(u) - 4.2) < .5 or rnd.random() > (.42 if u < 5 else .3) or steps_[i - 2][2] > 1: continue
            x, z = -279.2 + math.cos(.272) * u + math.sin(.272) * (steps_[i][0] - .16), -41.6 - math.sin(.272) * u + math.cos(.272) * (steps_[i][0] - .16)
            if rnd.random() < .8: stand(x, z, steps_[i][1] - .4, .272 + rnd.normal(0, .22), -1)
            else: stand(x, z, steps_[i][1], .272 + rnd.normal(0, .5))
    for a_, b_ in (((-317, -30.8), (-292.5, -37.8)), ((-266, -45.3), (-241, -52))):                # looking down from behind the balustrade
        a_, b_ = np.array(a_), np.array(b_); L_ = float(np.hypot(*(b_ - a_))); u_ = (b_ - a_) / L_; q = .8
        while q < L_: p_ = a_ + u_ * q + np.array([u_[1], -u_[0]]) * rnd.uniform(1.05, 1.3); stand(p_[0], p_[1], drawn(*p_), SQ_T + rnd.normal(0, .4)); q += float(rnd.choice([.75, .8, 1.6, 3.2, 5]))
    for k in range(420):                                           # Trafalgar Square: a loose ring round the tree, open where the runner arrives
        a, d = rnd.uniform(0, 6.28), 6 + abs(rnd.normal(0, 7)); x, z = -273 + math.cos(a) * d, -27 + math.sin(a) * d
        if math.hypot(x - CX_, z - CZ_) < 5.5: continue
        if math.hypot(x + 246, z + 23.6) < 15 or math.hypot(x + 294.4, z + 9.2) < 15 or math.hypot(x + 261, z - 17) < 14: continue
        if line.distance(Point(x, z)) > 6.5 and TERRACE.distance(Point(x, z)) > 2: stand(x, z, max(drawn(x, z), float(at(DTM, x, z)) - .1), math.atan2(-273 - x, -27 - z) + rnd.normal(0, .35))
    for x, y, z, qx, qz in quay:
        if math.hypot(x - 324, z - 493) < 330 and line.distance(Point(x, z)) < 420:
            for _ in range(rnd.integers(1, 3)): f_ = math.atan2(-qz, qx) + (math.pi if rnd.random() < .5 else 0); o_ = rnd.uniform(3.5, 7.5); stand(x + qx * o_, z + qz * o_, y - .05, f_, round(float(rnd.uniform(10, 24)), 1))
            for _ in range(rnd.integers(3, 10)): stand(x + qx * rnd.uniform(11.5, 17) - qz * rnd.uniform(-9, 9), z + qz * rnd.uniform(11.5, 17) + qx * rnd.uniform(-9, 9), y - .05, rnd.uniform(0, 6.28))
people()
print("people", len(crowd))
# places beside the track with room for railway equipment: x, height, z, compass heading of the track, s, and the clear width there
verge = []; free = body.buffer(-0.9).difference(tracks.buffer(2.0)).difference(LineString(np.c_[X, Z]).buffer(6.9)).difference(PLAT.buffer(1.4)).difference(river.buffer(1)); prep = __import__("shapely.prepared").prepared.prep(free)
for q in np.arange(START + 40, 2690, 3.1):
    i = int(np.searchsorted(S, q))
    got = 0
    for k in rnd.permutation(np.arange(-44, 44.1, 1.7))[:14]:
        a = Point(X[i] + nx[i] * k, Z[i] + nz[i] * k)
        if prep.contains(a) and all(abs(v[4] - q) > 5 or math.hypot(v[0] - a.x, v[2] - a.y) > 4.2 for v in verge[-24:]): verge.append([round(float(a.x), 1), round(yat(a.x, a.y) - .4, 2), round(float(a.y), 1), round(float(hd[i]), 2), round(float(q)), round(float(a.distance(free.boundary)), 1)]); got += 1
        if got == 2: break
print("lineside places", len(verge))
print("near the lanes:", stats, "| cells", len(cells))

# ---------------------------------------------------------------- facts the game code needs
byid = {r["e"]["id"]: r for r in rows}
def lm(i, height, src, base=None):
    r = byid[i]; c = r["g"].centroid; b = float(np.nanpercentile(at(DTM, *np.array(r["g"].exterior.coords if r["g"].geom_type == "Polygon" else r["g"].convex_hull.exterior.coords).T), 30)) if base is None else base
    e = r["e"]; pts = e["geometry"] if e["type"] == "way" else [q for q_ in e["members"] for q in q_.get("geometry", [])]
    return dict(osm=f'{e["type"]}/{i}', x=round(c.x, 2), z=round(c.y, 2), base=round(b, 2), height=height, heightSource=src, s=round(near(c.x, c.y)))
marks = {
    "shard": lm(31110737, 309.6, "published"), "southwark-cathedral": lm(26183417, 49.8, "OSM; published about 50"),
    "st-pauls": lm(369161987, 111.3, "published"), "shell-centre": lm(46250966, 107, "published"),
    "london-eye": lm(204068874, 135, "published"), "county-hall": lm(1789966, 45, "OSM"),
    "elizabeth-tower": lm(123557148, 96, "published"), "charing-cross": lm(CX, 52, "OSM"),
    "nelsons-column": lm(150920358, 51.6, "published"), "palace-of-westminster": lm(1567699, 98.5, "published, Victoria Tower"),
    "four-casson-square": lm(535308535, 105, "OSM")}
r = eye.minimum_rotated_rectangle; c = np.array(r.exterior.coords); k = 0 if np.hypot(*(c[1] - c[0])) > np.hypot(*(c[2] - c[1])) else 1
marks["london-eye"]["axis"] = round(math.degrees(math.atan2(c[k + 1][0] - c[k][0], -(c[k + 1][1] - c[k][1]))) % 180, 1)
marks["shard"]["footprint"] = [[round(a - marks["shard"]["x"], 1), round(b - marks["shard"]["z"], 1)] for a, b in byid[31110737]["g"].convex_hull.simplify(4).exterior.coords[:-1]]
bs = []                                                        # Hungerford: distance from the track to each edge of the bridge
for q in np.arange(2300, 2780, 2.0):
    i = int(np.searchsorted(S, q)); a = np.array([X[i], Z[i]]); u = np.array([nx[i], nz[i]]); e_ = LineString([a - u * 45, a + u * 45]).intersection(hung)
    if e_.is_empty: continue
    c = np.array([p for g in getattr(e_, "geoms", [e_]) for p in g.coords]); off = (c - a) @ u
    bs.append([round(float(S[i]), 1), round(float(off.min()), 2), round(float(off.max()), 2), int(river.contains(Point(a)))])
print("bridge edges", bs[0], bs[len(bs) // 2], bs[-1], "over water s=%d..%d" % (min(b[0] for b in bs if b[3]), max(b[0] for b in bs if b[3])))
fb = [[[round(a, 1), round(b, 1)] for a, b in p.minimum_rotated_rectangle.exterior.coords[:-1]] for p in foot if p.area > 300]
out = dict(origin=dict(e=OE, n=ON), start=float(S[0]), step=2, charingCross=round(float(s_cc), 1), water=WATER,
           line=[round(float(v), 3) for p in zip(X, Y, Z) for v in p], landmarks=marks, hungerford=bs, footbridges=fb, side=side, lamps=lamps, trees=trees, quay=quay, crowd=crowd, sections=sections, verge=verge, terraces=terraces, toes=toes, stops=stops, tags=tags,
           credit=["© OpenStreetMap contributors", "© Environment Agency copyright and/or database right"])
json.dump(out, open("public/data/stage6.json.tmp", "w"), separators=(",", ":")); os.replace("public/data/stage6.json.tmp", "public/data/stage6.json")
write("stage6"); print(json.dumps({k: {a: b for a, b in v.items() if a != "footprint"} for k, v in marks.items()}, indent=0))
