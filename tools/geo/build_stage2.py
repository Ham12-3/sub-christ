"""Builds the Abbey Wood to Plumstead stretch of Stage 2 from OpenStreetMap and LIDAR.  Run: npm run data:stage2

The railway here is nearly straight and the middle of it is plain housing, so 680 m are left out: everything west of the seam is moved
east to close the gap. Abbey Wood and the Plumstead tunnel mouth keep their true scale. Underground, only the line is written; the tunnel
and the station are built in src/world. World frame: as Stage 6 (metres, x east, y up, z south), but moved 16.4 km west so numbers stay small.
"""
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
import kit
from kit import *  # noqa: F403

SHIFT = 16400.0; SEAM_E, CUT_E = 546930.0, 546250.0           # eastern and western edge of the part left out
START_E, PORTAL_E = 547345.0, 545650.0
D = {k: rasterio.open(f"data/lidar/stage2-{k}.tif").read(1) for k in ("dsm", "dtm")}
B = rasterio.open("data/lidar/stage2-dtm.tif").bounds
for k in D: D[k] = np.where(D[k] < -50, np.nan, D[k])
def raw_at(A, e, n): return A[np.clip((B.top - np.asarray(n)).astype(int), 0, A.shape[0] - 1), np.clip((np.asarray(e) - B.left).astype(int), 0, A.shape[1] - 1)]
E_ = load("stage2"); ways = {e["id"]: e for e in E_ if e["type"] == "way"}
en = lambda e: [T.transform(q["lon"], q["lat"]) for q in e["geometry"]]
def chain(ids):
    out = []
    for i in ids:
        p = en(ways[i]); p = p if p[0][0] > p[-1][0] else p[::-1]; out += p if not out else p[1:]
    return np.array(out)
southern = chain([1060362117, 1380235116, 661381226, 1380067477, 738155036, 738155035])      # the track the centre lane follows
at_e = lambda P, e: float(np.interp(e, P[::-1, 0], P[::-1, 1]))
MOVE = np.array([SEAM_E - CUT_E, at_e(southern, SEAM_E) - at_e(southern, CUT_E)])             # how far the western part moves
def world(e, n):
    if e < CUT_E: e, n = e + MOVE[0], n + MOVE[1]
    return (e - OE - SHIFT, ON - n)
def back(x, z):
    e, n = np.asarray(x) + OE + SHIFT, ON - np.asarray(z); w = e < SEAM_E; return np.where(w, e - MOVE[0], e), np.where(w, n - MOVE[1], n)
at = lambda A, x, z: raw_at(A, *back(x, z))
kit.xz = lambda lon, lat: world(*T.transform(lon, lat))
def keep(e, pad=0):                                            # nothing that touches the part left out
    q = [T.transform(p["lon"], p["lat"])[0] for p in e["geometry"]]; return min(q) > SEAM_E - pad or max(q) < CUT_E + pad

# ---------------------------------------------------------------- the line
P = np.array([world(e, n) for e, n in southern if (e > SEAM_E or e < CUT_E) and e < START_E + 40] + [world(START_E + 60, at_e(southern, 547340) + 5)]); P = P[np.argsort(-P[:, 0])]
px = world(PORTAL_E, at_e(southern, PORTAL_E))[0]; h0 = P[-1] - P[-4]; h0 = h0 / np.hypot(*h0)
def ahead(d):                                                  # underground: a long gentle right-hand bend towards the river, then straight
    out, p, a, s = [], P[-1].copy(), math.atan2(h0[0], -h0[1]), 0
    while s < d: a += 5 * (1 / 900 if 90 < s < 330 else -1 / 1100 if 1060 < s < 1210 else 0); p = p + np.array([math.sin(a), -math.cos(a)]) * 5; s += 5; out.append(p.copy())
    return np.array(out)
Q = np.r_[P, ahead(1330)]; ch = np.r_[0, np.cumsum(np.hypot(*np.diff(Q, axis=0).T))]
grid = np.arange(0, ch[-1], 4.0); q = np.c_[np.interp(grid, ch, Q[:, 0]), np.interp(grid, ch, Q[:, 1])]; q = np.c_[gaussian_filter1d(q[:, 0], 5), gaussian_filter1d(q[:, 1], 5)]
L = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]; n = int(L[-1] // 2); S = np.arange(n + 1) * 2.0; X, Z = np.interp(S, L, q[:, 0]), np.interp(S, L, q[:, 1])
line = LineString(np.c_[X, Z]); near = lambda x, z: line.project(Point(x, z)); hd = np.unwrap(np.arctan2(np.gradient(X), -np.gradient(Z))); nx, nz = np.cos(hd), np.sin(hd)
s_start = near(*world(START_E, at_e(southern, START_E))); s_portal = near(*world(PORTAL_E, at_e(southern, PORTAL_E))); s_seam = near(*world(SEAM_E, at_e(southern, SEAM_E)))
dev = max(line.distance(Point(*p)) for p in P[1:-1]); print(f"start {s_start:.0f}, seam {s_seam:.0f}, portal {s_portal:.0f}, end {S[-1]:.0f}; off the real track by at most {dev:.2f} m"); assert dev < 2.5
gl = at(D["dtm"], X, Z).astype(float); i_p = int(np.searchsorted(S, s_portal)); rail = gaussian_filter1d(np.array([np.nanpercentile(gl[max(0, i - 6):i + 7], 35) for i in range(i_p - 3)]), 7) + .25
rail = np.r_[rail, np.full(len(S) - len(rail), np.nan)]; Y = rail.copy(); i0 = i_p - 4; g0 = (rail[i0] - rail[i0 - 20]) / 40
for i in range(i0, len(S)):                                    # carries on down at the ramp's own slope, then levels out under the river
    k = min(1, max(0, (S[i] - s_portal) / 420)); Y[i] = Y[i - 1] + 2 * g0 * (1 - k * k * (3 - 2 * k))
up_ = lambda s, a, b: min(1, max(0, (s - a) / (b - a))) ** 2 * (3 - 2 * min(1, max(0, (s - a) / (b - a))))
for i in range(len(S)):                                        # back up to daylight: the exit ramp near Custom House, slope typical of this line, its position compressed
    if S[i] > 1800: Y[i] += 4.6 * up_(S[i], 1800, 2140) + 2.4 * up_(S[i], 2090, 2330)
Y = gaussian_filter1d(Y, 4); yat = lambda x, z: float(np.interp(near(x, z), S, Y))
print("rail level", {int(v): round(float(np.interp(v, S, Y)), 2) for v in (0, 200, 400, 600, s_portal - 180, s_portal - 90, s_portal, s_portal + 200, s_portal + 500, S[-1])}, "steepest %.1f%%" % (100 * np.abs(np.gradient(Y, S)).max()))

# ---------------------------------------------------------------- Abbey Wood's outer tracks
# The station has two island platforms with a track on each side of both. The game runs on three tracks where the real station has two, so everything outside
# them stands 3.4 m further out on the right and 1.8 m closer in on the left; beyond the platforms the tracks return to their mapped places. On the right, the outer track
# joins the running line at the real points west of the station; on the left, the North Kent line carries on beside it to Plumstead.
def outer(ids, shift):
    q = []
    for i in ids:
        for e, n in en(ways[i]):
            if e > SEAM_E + 4: x, z = world(e, n); s = near(x, z); i_ = min(len(X) - 1, int(s // 2)); q.append((s, (x - X[i_]) * nx[i_] + (z - Z[i_]) * nz[i_]))
    q = np.array(sorted(v for v in q if 1 < v[0] < 480)); return lambda s: float(np.interp(s, q[:, 0], q[:, 1])) + shift * (1 - min(1, max(0, (s - 290) / 90)) ** 2 * (3 - 2 * min(1, max(0, (s - 290) / 90))))
right_ = outer([1060362118, 1380067479], 3.4); left_ = outer([1224685843], 1.8); JOIN = 396.0
def right_at(s): k = min(1, max(0, (s - 300) / (JOIN - 300))); return right_(min(s, 300)) * (1 - k * k * (3 - 2 * k)) + 3.4 * k * k * (3 - 2 * k)
def left_at(s): return left_(s) if s < 440 else left_(440) + (-9.9 - left_(440)) * min(1, (s - 440) / 200)
spot = lambda s, r: (float(np.interp(s, S, X) + r * np.interp(s, S, nx)), float(np.interp(s, S, Z) + r * np.interp(s, S, nz)))
print("outer tracks", {s: (round(left_at(s), 1), round(right_at(s), 1)) for s in (46, 100, 160, 220, 268, 300, 340, 380, 460, 640)})

# ---------------------------------------------------------------- ground: a strip fitted to the railway, and a coarser grid outside it
HALF, OUT = 7.4, 44.0; RAMP_R = 11.2                            # the ramp's walls stand wider on the right, round both tracks
HALF_R = lambda s: HALF + (RAMP_R - HALF) * min(1, max(0, (s - (s_portal - 200)) / 25)); smooth = __import__("scipy.ndimage").ndimage.gaussian_filter
soft = {}; side = 1
def FLAT_(s, sd):                                             # how far out the ground is level, for the outer tracks and the fence beyond them
    if s > 670: return HALF
    return max(HALF, -left_at(s) + 2.7) if sd < 0 else max(HALF, right_at(s) + 2.7) if s < JOIN else HALF
def ground(x, z, r=2.0):
    if r not in soft: a = D["dtm"]; m_ = np.nanmedian(a); soft[r] = smooth(np.where(np.isnan(a), m_, a), r)
    return at(soft[r], x, z)
open_ = S <= s_portal + 60; m = Mesh()
def soil(d, x, z, y, side=1):                                          # never above the cess next to the rails, except where the ramp has walls
    s = near(x, z); w = min(1, max(0, (s - (s_portal - 175)) / 25)); lim = yat(x, z) - .55 + max(0, d - FLAT_(s, side)) * .35; return min(y, lim) * (1 - w) + max(y, 3.2) * w
for side in (-1, 1):
    I = np.flatnonzero(open_)[::2]; v = []
    for i in I:
        h_ = HALF_R(S[i]) if side > 0 else HALF; off = [h_, h_ + 2, h_ + 5, 18, 25, 34, OUT] if S[i] > 700 else [h_, 9.4, max(11.4, FLAT_(S[i], side)), max(14.0, FLAT_(S[i], side) + 1.6), 25, 34, OUT]
        for d in off: x, z = X[i] + side * nx[i] * d, Z[i] + side * nz[i] * d; v.append((x, soil(d, x, z, float(ground(x, z)), side) - (.12 if d == OUT else 0), z))
    k = np.arange(len(v)).reshape(len(I), len(off)); f = np.stack([k[:-1, :-1], k[1:, :-1], k[:-1, 1:], k[:-1, 1:], k[1:, :-1], k[1:, 1:]], -1).reshape(-1, 3)
    m.add(v, up(np.array(v)[:, [0, 2]], f), look(EARTH, 0x5c5a45))
def crown(x, z):                                               # lowest level at which ground clears the tunnel lining
    s = near(x, z); return yat(x, z) + 5.95 if s_portal - 1 < s < 2140 and line.distance(Point(x, z)) < 24 else -99
i = int(np.flatnonzero(open_)[-1]); a = np.array([X[i], Z[i]]); u = np.array([nx[i], nz[i]]); fw = np.array([math.sin(hd[i]), -math.cos(hd[i])])   # solid ground over the tunnel
v = []
for d in (-60, -20, 2):
    for r in (-OUT, -20, -HALF, 0, HALF, 20, OUT): p = a + fw * d + u * r; v.append((p[0], max(3.6 if d > -60 else 4.1, crown(*p), float(ground(*p, 3.0)) if d > -60 else 0), p[1]))
put("ground-line", "ground", m)
I = np.flatnonzero(S > 1985)[::2]                               # beside the exit ramp the ground is level with the top of its walls
for side in (-1, 1):
    h_ = RAMP_R if side > 0 else HALF; off = [5.7 if side < 0 else 10.1, h_ + 2, 18, OUT]; v = [(X[i] + side * nx[i] * d, 3.55 + .35 * math.sin(X[i] * .05 + d), Z[i] + side * nz[i] * d) for i in I for d in off]
    k = np.arange(len(v)).reshape(len(I), len(off)); f = np.stack([k[:-1, :-1], k[1:, :-1], k[:-1, 1:], k[:-1, 1:], k[1:, :-1], k[1:, 1:]], -1).reshape(-1, 3); mm_ = Mesh(); mm_.add(v, up(np.array(v)[:, [0, 2]], f), look(EARTH, 0x5c5a45)); put(f"ground-exit{side}", "ground", mm_)
land = line.buffer(420).intersection(box(world(544610, 0)[0], -1e6, world(547890, 0)[0], 1e6)); hole = LineString(np.c_[X, Z][open_]).buffer(OUT - 13, cap_style="flat").union(LineString(np.c_[X, Z][S > 1960]).buffer(OUT - 13, cap_style="flat")); cell = 14
gx, gz = np.arange(land.bounds[0], land.bounds[2], cell), np.arange(land.bounds[1], land.bounds[3], cell); GX, GZ = np.meshgrid(gx, gz); GY = ground(GX, GZ, 4.0) - .1; GY = np.where(np.isnan(GY), 3, GY); GY = np.maximum(GY, np.vectorize(crown, otypes=[float])(GX, GZ))
e_, n_ = back(GX, GZ); inside = (n_ > B.bottom + 3) & (n_ < B.top - 3)
for a in range(0, len(gz) - 1, 24):
    for b in range(0, len(gx) - 1, 24):
        zz, xx = slice(a, a + 25), slice(b, b + 25); g = np.stack([GX[zz, xx], GY[zz, xx], GZ[zz, xx]], -1); r, c = g.shape[:2]; k = np.arange(r * c).reshape(r, c); q = np.stack([k[:-1, :-1], k[1:, :-1], k[:-1, 1:], k[:-1, 1:], k[1:, :-1], k[1:, 1:]], -1)
        ok = np.array([[inside[zz, xx][i, j] and not hole.contains(box(g[i, j, 0], g[i, j, 2], g[i, j, 0] + cell, g[i, j, 2] + cell)) for j in range(c - 1)] for i in range(r - 1)], bool).reshape(r - 1, c - 1)
        m = Mesh(); q = q[ok]
        if len(q): m.add(g.reshape(-1, 3), q.ravel(), look(EARTH, 0x64635a)); put(f"ground-{a}-{b}", "ground", m)

# ---------------------------------------------------------------- roads: thin tarmac over the ground, and the bridges that cross the line
m = Mesh(); W_ = dict(motorway=14, trunk=11, primary=10, secondary=9, tertiary=8, residential=6.4, unclassified=6.4, service=4, living_street=5.5)
aside = unary_union([Polygon([spot(s, r) for s in range(0, 660, 20) for r in [0]] + [spot(s, sd * FLAT_(s, sd)) for s in range(640, -1, -20)]).buffer(.2) for sd in (-1, 1)])
corridor = LineString(np.c_[X, Z][open_]).buffer(HALF + .4, cap_style="flat").union(LineString(np.c_[X, Z][S > 1960]).buffer(RAMP_R, cap_style="flat")); over = []
for e in E_:
    t = e.get("tags", {}); w = W_.get(t.get("highway"))
    if e["type"] != "way" or not (w or t.get("bridge")) or "highway" not in t or t.get("tunnel") or not keep(e): continue
    g = LineString([kit.xz(q["lon"], q["lat"]) for q in e["geometry"]]); w = w or 3.2
    if g.distance(line) > 330: continue
    if g.crosses(LineString(np.c_[X, Z][S < s_portal])): over.append((g, w, t)); continue
    for p in polys(g.simplify(.3).segmentize(9).buffer(w / 2, cap_style="flat", join_style="mitre", mitre_limit=2).difference(corridor)): prism(m, p, lambda x, z: float(ground(x, z, 2.0)) - .3, lambda x, z: float(ground(x, z, 2.0)) + .07, look(EARTH, 0x3f4044, 1))
put("roads", "ground", m)
bridges = []
for g, w, t in over:
    c = g.intersection(LineString(np.c_[X, Z][S < s_portal])); c = c if c.geom_type == "Point" else c.representative_point(); s = near(c.x, c.y); top = float(np.nanmax(at(D["dsm"], c.x + np.arange(-2, 3), np.full(5, c.y))))
    bridges.append([round(s, 1), round(w, 1), round(max(yat(c.x, c.y) + 6.6, min(top, yat(c.x, c.y) + 9)), 2), t.get("highway"), t.get("name", "")])
print("crossing the line:", bridges)

# ---------------------------------------------------------------- buildings
def tone(e, H, area):
    t = e["tags"]; h = (e["id"] * 2654435761 >> 7) & 0xffff; pick = (h % 1000) / 1000; seed = h >> 10; kind = t.get("building", "yes")
    # Victorian terraces of yellow stock and red brick with some painted fronts, and plain brown brick from the 1960s on
    if kind in ("industrial", "warehouse", "retail", "commercial", "train_station", "depot", "garage", "garages", "shed", "service") or (area > 700 and H < 13): st, pal = METAL, (0x8f989c, 0x7f8a90, 0xa3a69f, 0x6d7a82)
    elif H > 17: st, pal = (STOCK, (0x9a8462, 0x8a7556)) if pick < .4 else (RED, (0x87503f, 0x7d4a3a)) if pick < .72 else (RENDER, (0xb4b0a6, 0xc2bcae))
    else: st, pal = (STOCK, (0xa08a64, 0x94805c, 0x8a7654)) if pick < .64 else (RED, (0x74503f, 0x7d5a47, 0x6a493b)) if pick < .8 else (RENDER, (0xc4beb0, 0xb0aba0, 0xd2cbba))
    c = pal[h % len(pal)]; k = .92 + (e["id"] * 37 % 17) / 100; mix_ = lambda rgb, k: tuple(v * k for v in (rgb >> 16, rgb >> 8 & 255, rgb & 255))
    return look(st, mix_(c, k), seed), st, look(SLATE, mix_((0x57524e, 0x66483d, 0x5a5652, 0x6d4d3f)[h % 4], k), seed), look(FLAT, mix_(0x74726c, k), seed), h
def face(p, out):                                         # triangles of a flat piece, turned so that they face outwards
    a, b, c = (np.array(q, float) for q in p[:3]); ok = np.dot(np.cross(b - a, c - a), out) > 0; idx = [0, 1, 2] if len(p) == 3 else [0, 1, 2, 0, 2, 3]; return idx if ok else idx[::-1]
def gable(mm, p, y0, eaves, rise, wall, roof, ground_):
    """House with a pitched roof along its ridge, and a chimney stack where neighbours meet."""
    r = p.minimum_rotated_rectangle; c = np.array(r.exterior.coords)[:-1]; a, b = c[1] - c[0], c[2] - c[1]; la, lb = np.hypot(*a), np.hypot(*b)
    if la > lb: c = np.roll(c, -1, 0); a, b, la, lb = c[1] - c[0], c[2] - c[1], lb, la                       # a is now the short side
    if lb / la > 1.35 and p.area < 95: c = np.roll(c, -1, 0); a, b, la, lb = c[1] - c[0], c[2] - c[1], lb, la  # one house of a terrace: the ridge follows the row, not the plot
    ua, ub = a / la, b / lb; o = .28; mid = [(c[0] + c[1]) / 2, (c[3] + c[2]) / 2]; prism(mm, p, y0, eaves, wall, ground=ground_, top_tone=roof)
    e = [c[0] - ua * o, c[1] + ua * o, c[2] + ua * o, c[3] - ua * o]; drop = rise * o / (la / 2)
    for i, j, m0, m1 in ((0, 3, 0, 1), (2, 1, 1, 0)):
        q_ = [(e[i][0], eaves - drop, e[i][1]), (e[j][0], eaves - drop, e[j][1]), (mid[m1][0], eaves + rise, mid[m1][1]), (mid[m0][0], eaves + rise, mid[m0][1])]; sl = math.hypot(la / 2, rise); mm.add(q_, face(q_, (0, 1, 0)), roof, [(0, lb, 10, 0), (lb, lb, 10, 0), (lb, lb, 10 + sl, 0), (0, lb, 10 + sl, 0)])
    for i, j, m0 in ((0, 1, 0), (3, 2, 1)): mm.add([(c[i][0], eaves, c[i][1]), (c[j][0], eaves, c[j][1]), (mid[m0][0], eaves + rise, mid[m0][1])], face([(c[i][0], eaves, c[i][1]), (c[j][0], eaves, c[j][1]), (mid[m0][0], eaves + rise, mid[m0][1])], ((mid[m0] - mid[1 - m0])[0], 0, (mid[m0] - mid[1 - m0])[1])), (wall[0] // 16 * 16 + (BLIND if wall[0] % 16 in (STOCK, RED) else wall[0] % 16), *wall[1:]), [(0, 0, 10, 0)] * 3)
    return mid, ub, rise
flats = []; exchange = None; cells = {}; kept = 0; houses = []; clear = LineString(np.c_[X, Z][open_]).buffer(HALF + 1.2, cap_style="flat").union(LineString(np.c_[X, Z][open_ & (S > s_portal - 200)]).buffer(RAMP_R + 1, cap_style="flat")).union(LineString(np.c_[X, Z][S > 1880]).buffer(RAMP_R + 1, cap_style="flat"))
for e in E_:
    t = e.get("tags", {})
    if e["type"] != "way" or "building" not in t or not keep(e): continue
    g = geom(e)
    if g is None: continue
    d = g.distance(line); s = near(g.centroid.x, g.centroid.y)
    if d > 340 or g.area < 14 or s > S[-1] - 5: continue
    if e["id"] in (738156363, 738156365): flats.append(g); continue
    if e["id"] == 311644338: exchange = g; continue
    g = g.difference(clear).difference(aside.buffer(.6))
    for p in polys(g):
        if p.area < 14: continue
        p = p.simplify(.25); pts = np.array([(x, z) for x in np.arange(p.bounds[0], p.bounds[2], 1.5) for z in np.arange(p.bounds[1], p.bounds[3], 1.5) if p.contains(Point(x, z))] or [p.representative_point().coords[0]])
        base = float(np.nanpercentile(at(D["dtm"], pts[:, 0], pts[:, 1]), 20)); top = at(D["dsm"], pts[:, 0], pts[:, 1]); y1 = float(np.nanpercentile(top, 82)); H = y1 - base
        if H < 2.2: continue
        wall, st, slate, flat, h = tone(e, H, p.area); mm = cells.setdefault((int(p.centroid.x // 160), int(p.centroid.y // 160)), Mesh()); y0 = base - 1.5; kept += 1; solid = p.area / max(1, p.minimum_rotated_rectangle.area)
        if st != METAL and H < 14 and p.area < 420 and solid > .72 and p.area > 24:
            short = min(np.hypot(*np.diff(np.array(p.minimum_rotated_rectangle.exterior.coords)[:3], axis=0).T)); rise = min(2.9, short * .32); eaves = max(base + 2.3, y1 - rise * .55); mid, ub, rise = gable(mm, p, y0, eaves, rise, wall, slate, base)
            if H > 5.5 and d < 260:
                houses.append((p, d)); q_ = mid[h % 2] + ub * (.5 if h % 2 == 0 else -.5); st_ = Polygon([q_ + np.array(v) for v in ((-.32, -.55), (.32, -.55), (.32, .55), (-.32, .55))]); prism(mm, st_, eaves, eaves + rise + 1.15, look(BLIND, wall[1:4])); 
                for v in (-.3, .3): prism(mm, Point(q_[0], q_[1] + v).buffer(.12, quad_segs=2), eaves + rise + 1.15, eaves + rise + 1.55, look(BLIND, 0x8a5240))
        else:
            prism(mm, p, y0, y1, wall, ground=base, top_tone=flat, roof_tone=flat)
            if d < 200 and H > 6: rooftop(mm, p, y1, st, wall, e["id"], canopy=False, gap=d)
            if d < 120: dress(mm, p, base, y0, y1, st, wall, h, d)
# The flats beside the platforms, from photo 118550521: four storeys under pitched roofs, in stretches of red brick, white and yellow, stepped back and forth.
def strip(s0, s1, r0, r1): return Polygon([spot(s0, r0), spot(s1, r0), spot(s1, r1), spot(s0, r1)])
mm = cells.setdefault(("flats", 0), Mesh()); rng = np.random.default_rng(11)
for g in flats:
    ss = [near(x, z) for x, z in g.exterior.coords]; s = min(ss) + .5; k = 0; end = max(ss) - .5
    while s < end - 6:
        w = min(end - s, float(rng.uniform(10.5, 15.5))); w = end - s if end - s - w < 6 else w; r0 = right_at(s) + 5.6 + (.0, 1.5, .5)[k % 3]; c = spot(s + w / 2, r0 + 5); base = float(ground(*c)); eaves = base + (10.4, 11.5, 10.1)[k % 3]
        st, tint = ((RED, 0x6f4638), (PORTLAND, 0xd2cfc7), (RED, 0x693f33), (PORTLAND, 0xb39a68))[k % 4]; p = strip(s, s + w, r0, r0 + 11.5); wall = look(st, tint, 3 + k); roof = look(SLATE, (0x5a453a, 0x4c4a4b, 0x634a3c)[k % 3], k)
        prism(mm, p, base - 1.5, eaves, wall, ground=base, top_tone=roof); o_ = .45; up_y = eaves + 3.5; a0, a1, b0, b1 = spot(s - .2, r0 - o_), spot(s + w + .2, r0 - o_), spot(s - .2, r0 + 11.5 + o_), spot(s + w + .2, r0 + 11.5 + o_); m0, m1 = spot(s - .2, r0 + 5.75), spot(s + w + .2, r0 + 5.75); V = lambda q, y: (q[0], y, q[1])
        for u, v, x_, y_ in ((a0, a1, m1, m0), (b0, b1, m1, m0)): q_ = [V(u, eaves - .3), V(v, eaves - .3), V(x_, up_y), V(y_, up_y)]; sl = math.hypot(5.75 + o_, 3.8); mm.add(q_, face(q_, (0, 1, 0)), roof, [(0, w, 10, 0), (w, w, 10, 0), (w, w, 10 + sl, 0), (0, w, 10 + sl, 0)])
        for sg, m_ in ((s - .02, m0), (s + w + .02, m1)):
            q_ = [V(spot(sg, r0), eaves), V(spot(sg, r0 + 11.5), eaves), V(spot(sg, r0 + 5.75), up_y - .15)]; n_ = np.array(spot(sg + (1 if sg > s + 1 else -1), r0)) - np.array(spot(sg, r0)); mm.add(q_, face(q_, (n_[0], 0, n_[1])), look(BLIND, tint), [(0, 0, 10, 0)] * 3)
        prism(mm, strip(s - .25, s + w + .25, r0 - .5, r0 - .38), eaves - .42, eaves - .2, look(BLIND, 0xe4e2dc))   # white gutter board
        if k % 2: prism(mm, strip(s + w * .3, s + w * .3 + .8, r0 + 6.2, r0 + 7.4), eaves, up_y + 1.1, look(BLIND, 0x7a4a38))
        s += w; k += 1
# The telephone exchange, on the left: bands of brick and glass in a concrete frame, with a taller stair tower, stepping up away from the line.
if exchange is not None:
    mm = cells.setdefault(("flats", 1), Mesh()); q = [(near(x, z), (x - float(np.interp(near(x, z), S, X))) * float(np.interp(near(x, z), S, nx)) + (z - float(np.interp(near(x, z), S, Z))) * float(np.interp(near(x, z), S, nz))) for x, z in exchange.exterior.coords]; s0, s1 = min(v[0] for v in q), max(v[0] for v in q); r1, r0 = max(v[1] for v in q), min(v[1] for v in q); base = float(ground(*spot((s0 + s1) / 2, (r0 + r1) / 2))); CON, BRI, GL = look(STONE, 0xa39a88), look(BLIND, 0x7b6a50), look(GLASS, 0x39434a, 3)
    for a, b, c, d_, H in ((s0, s1, r1 - 9, r1, 12.2), (s0 + 5, s1 - 4, r0, r1 - 9, 19.4)):
        for lv in range(int(H // 3.7)):
            y = base + lv * 3.7; prism(mm, strip(a + .25, b - .25, c + .25, d_ - .25), y + 1.25, y + 3.3, GL, ground=y + 1.25); prism(mm, strip(a + .1, b - .1, c + .1, d_ - .1), y, y + 1.25, BRI); prism(mm, strip(a - .15, b + .15, c - .15, d_ + .15), y + 3.3, y + 3.7, CON)
        prism(mm, strip(a - .15, b + .15, c - .15, d_ + .15), base + H // 3.7 * 3.7, base + H // 3.7 * 3.7 + 1.0, CON, top_tone=look(FLAT, 0x5c5a55))
        for u in np.arange(a, b + .1, (b - a) / round((b - a) / 5.5)): prism(mm, strip(u - .28, u + .28, d_ - .1, d_ + .42), base - 1, base + H // 3.7 * 3.7 + .6, CON)
    t0 = s0 + 9; prism(mm, strip(t0, t0 + 1.1, r1 - 9.5, r1 + 1.6), base - 1, base + 23.3, CON); prism(mm, strip(t0 + 5.4, t0 + 6.5, r1 - 9.5, r1 + 1.6), base - 1, base + 21.2, CON); prism(mm, strip(t0, t0 + 6.5, r1 - 9.5, r1 - 5), base - 1, base + 22.4, CON)
    for lv in range(1, 6): prism(mm, strip(t0 + 1.1, t0 + 5.4, r1 - 5, r1 + 1.3), base + lv * 3.7 - .22, base + lv * 3.7, CON); prism(mm, strip(t0 + 1.1, t0 + 5.4, r1 + 1.1, r1 + 1.25), base + lv * 3.7, base + lv * 3.7 + 1.05, CON)
for (a, b), mm in cells.items(): put(f"city-{a}-{b}", "city", mm)
print(kept, "building shapes")

# ---------------------------------------------------------------- neighbouring tracks, trees
side = []
free = LineString(np.c_[X, Z][S < s_portal]).buffer(9.0, cap_style="flat")
for e in E_:
    t = e.get("tags", {})
    if e["type"] != "way" or t.get("railway") != "rail" or t.get("tunnel") or not keep(e): continue
    g = LineString([kit.xz(q["lon"], q["lat"]) for q in e["geometry"]]).difference(free)
    for p in getattr(g, "geoms", [g]):
        if p.is_empty or p.length < 14: continue
        c = np.array(p.simplify(.05).segmentize(8).coords); y = gaussian_filter1d(np.array([float(ground(x, z, 2.0)) for x, z in c]), 2, mode="nearest") + .22; side.append([round(float(v), 2) for a, b in zip(c, y) for v in (a[0], b, a[1])])
side = [q for q in side if not (near(q[0], q[2]) < 440 and near(q[-3], q[-1]) < 440 and line.distance(Point(q[0], q[2])) < 30)]; station = len(side)
for f, s0, s1 in ((left_at, 40, 676), (right_at, 40, JOIN)): side.append([round(v, 2) for s in np.arange(s0, s1 + .1, 6.0) for x, z in [spot(min(s, s1), f(min(s, s1)))] for v in (x, float(np.interp(s, S, Y)), z)])
rng = np.random.default_rng(4); trees = []; solid = STRtree([p for p, _ in houses]) if houses else None
A = D["dsm"] - D["dtm"]                                        # real trees show in LIDAR as tall things that are not buildings
allb = unary_union([geom(e).buffer(1.5) for e in E_ if e["type"] == "way" and "building" in e.get("tags", {}) and keep(e) and geom(e) is not None and geom(e).distance(line) < 170])
for x in np.arange(land.bounds[0], land.bounds[2], 5.0):
    for z in np.arange(land.bounds[1], land.bounds[3], 5.0):
        x_, z_ = x + rng.uniform(-2, 2), z + rng.uniform(-2, 2); p = Point(x_, z_); d = line.distance(p); s = near(x_, z_)
        if (s < 420 and aside.buffer(3).contains(p)) or not 11 < d < 150 or s > s_portal + 40 or (d > 60 and rng.random() < .5): continue
        h = float(at(A, x_, z_))
        if 3.5 < h < 24 and not allb.contains(p): trees.append([round(float(x_), 1), round(float(ground(x_, z_)), 1), round(float(z_), 1), round(h, 1)])
trees.sort(key=lambda q: near(q[0], q[2])); print(len(trees), "trees,", len(side), "neighbouring tracks")
out = dict(origin=dict(e=OE + SHIFT, n=ON), start=0.0, step=2, begin=round(float(s_start), 1), portal=round(float(s_portal), 1), seam=round(float(s_seam), 1), line=[round(float(v), 3) for p in zip(X, Y, Z) for v in p], side=side, bare=[station + 1], outer=[[round(left_at(s), 2), round(right_at(s), 2)] for s in range(0, 681, 10)], trees=trees, bridges=bridges,
           credit=["© OpenStreetMap contributors", "© Environment Agency copyright and/or database right"])
json.dump(out, open("public/data/stage2.json", "w"), separators=(",", ":")); write("stage2")
