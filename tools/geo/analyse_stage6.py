"""Stage 6 geometry checks from OSM + EA LIDAR. No game code.

Run: PROJ_NETWORK=ON uv run --with pyproj --with rasterio --with shapely --with numpy tools/geo/analyse_stage6.py
Writes data/geo/stage6-route.json and data/geo/stage6-landmarks.json; prints a report.
World frame: metres, origin Charing Cross station (OSM stop position), x east, z south (y up).
"""
import json, math, heapq, os
import numpy as np, rasterio
from pyproj import Transformer
from pyproj.transformer import TransformerGroup
from shapely.geometry import Polygon, MultiPolygon, Point
from shapely.ops import unary_union, polygonize
from shapely.geometry import LineString

g = TransformerGroup("EPSG:4326", "EPSG:27700", always_xy=True)
print("transform:", g.transformers[0].description, "| accuracy m:", g.transformers[0].accuracy)
T = g.transformers[0]
en = lambda lon, lat: T.transform(lon, lat)

dsm = rasterio.open("data/lidar/stage6-dsm.tif"); dtm = rasterio.open("data/lidar/stage6-dtm.tif")
S, G = dsm.read(1), dtm.read(1)
S = np.where(S < -50, np.nan, S); G = np.where(G < -50, np.nan, G)
print("lidar bounds", dsm.bounds, "crs", dsm.crs, "nan dsm %.3f dtm %.3f" % (np.isnan(S).mean(), np.isnan(G).mean()))
def rc(e, n): return int(dsm.bounds.top - n), int(e - dsm.bounds.left)
def at(A, e, n, r=0):
    i, j = rc(e, n)
    if not (0 <= i < A.shape[0] and 0 <= j < A.shape[1]): return float("nan")
    w = A[max(0, i-r):i+r+1, max(0, j-r):j+r+1]
    return float(np.nanmedian(w)) if np.isfinite(w).any() else float("nan")

rail = json.load(open("data/osm/stage6-rail.json"))["elements"]
bld = json.load(open("data/osm/stage6-buildings.json"))["elements"]

# --- route: shortest path over running rails, London Bridge -> Charing Cross
adj, pos = {}, {}
for e in rail:
    if e["type"] == "way" and e.get("tags", {}).get("railway") == "rail":
        ns, gm = e["nodes"], e["geometry"]
        for k in range(len(ns)):
            pos[ns[k]] = en(gm[k]["lon"], gm[k]["lat"])
        for a, b in zip(ns, ns[1:]):
            d = math.dist(pos[a], pos[b])
            if e["tags"].get("service"): d *= 1.3
            adj.setdefault(a, []).append((b, d)); adj.setdefault(b, []).append((a, d))
stops = {}
for e in rail:
    t = e.get("tags", {})
    if e["type"] == "node" and t.get("railway") == "stop": stops.setdefault(t.get("name"), []).append((e["id"], t.get("ref") or t.get("local_ref")))
print("stops:", {k: v for k, v in stops.items() if k and ("Charing" in k or "London Bridge" in k or "Waterloo East" in k)})
def path(src, dsts):
    D, P, q = {src: 0}, {}, [(0, src)]
    while q:
        d, u = heapq.heappop(q)
        if u in dsts: 
            r = [u]
            while r[-1] in P: r.append(P[r[-1]])
            return d, r[::-1]
        if d > D[u]: continue
        for v, w in adj.get(u, []):
            if d + w < D.get(v, 1e18): D[v] = d + w; P[v] = u; heapq.heappush(q, (d + w, v))
    return None
cc = {i for i, _ in stops["London Charing Cross"]}
best = None
for i, ref in stops["London Bridge"]:
    if i in pos:
        r = path(i, cc & set(pos))
        if r: print("from LB platform", ref, "%.0f m" % r[0]); best = r if best is None or r[0] < best[0] else best
pts = [pos[n] for n in best[1]]
O = pts[-1]
print("origin (Charing Cross stop) E %.1f N %.1f" % O)
out, ch = [], 0.0
dense = []
for a, b in zip(pts, pts[1:]):
    L = math.dist(a, b); k = max(1, int(L // 5))
    for j in range(k):
        f = j / k; dense.append((a[0] + (b[0]-a[0])*f, a[1] + (b[1]-a[1])*f))
dense.append(pts[-1])
for i, p in enumerate(dense):
    if i: ch += math.dist(dense[i-1], p)
    q = dense[min(i+3, len(dense)-1)]; o = dense[max(i-3, 0)]
    br = math.degrees(math.atan2(q[0]-o[0], q[1]-o[1])) % 360
    out.append(dict(s=round(ch, 1), e=round(p[0], 2), n=round(p[1], 2), x=round(p[0]-O[0], 2), z=round(-(p[1]-O[1]), 2),
                    bearing=round(br, 1), deck=round(at(S, *p, 1), 2), ground=round(at(G, *p, 1), 2)))
os.makedirs("data/geo", exist_ok=True)
json.dump(out, open("data/geo/stage6-route.json", "w"))
print("route length %.0f m, %d points" % (ch, len(out)))
print(" s     bearing deck  dtm")
for o in out[::max(1, len(out)//24)]: print("%5.0f  %5.1f  %5.1f  %5.1f" % (o["s"], o["bearing"], o["deck"], o["ground"]))

# --- landmarks
def poly(e):
    if e["type"] == "way":
        p = [en(q["lon"], q["lat"]) for q in e["geometry"]]
        return Polygon(p).buffer(0) if len(p) > 3 else None
    L = [LineString([en(q["lon"], q["lat"]) for q in m["geometry"]]) for m in e["members"] if m.get("role") == "outer" and m.get("geometry")]
    return unary_union(list(polygonize(unary_union(L)))) if L else None
ids = {"shard": 31110737, "southwark-cathedral": 26183417, "shell-centre": 46250966, "elizabeth-tower": 123557148,
       "london-eye": 204068874, "county-hall": 1789966, "st-pauls": 369161987, "charing-cross-shed": 27038418,
       "nelsons-column": 150920358, "palace-of-westminster": 1567699, "waterloo-east": 256371484}
idx = {e["id"]: e for e in bld}
kit = {l["id"]: l for l in json.load(open("data/landmarks.json"))["landmarks"]}
rows = {}
print("\n%-22s %9s %9s %7s %7s %6s %7s" % ("landmark", "E", "N", "osm_h", "lidar_h", "base", "kit_off"))
for k, i in ids.items():
    P = poly(idx[i]); c = P.representative_point() if k != "shard" else P.centroid
    x0, y0, x1, y1 = P.bounds; i0, j0 = rc(x0, y1); i1, j1 = rc(x1, y0)
    m = [(a, b) for a in range(max(i0,0), min(i1+1, S.shape[0])) for b in range(max(j0,0), min(j1+1, S.shape[1])) if P.contains(Point(dsm.bounds.left+b+.5, dsm.bounds.top-a-.5))]
    top = float(np.nanmax([S[a, b] for a, b in m])); base = float(np.nanmedian([G[a, b] for a, b in m]))
    kk = {"elizabeth-tower": "parliament", "nelsons-column": "trafalgar-square", "charing-cross-shed": "charing-cross"}.get(k, k)
    off = math.dist(en(kit[kk]["lon"], kit[kk]["lat"]), (P.centroid.x, P.centroid.y)) if kk in kit else float("nan")
    h = idx[i]["tags"].get("height")
    print("%-22s %9.0f %9.0f %7s %7.1f %6.1f %7.0f" % (k, P.centroid.x, P.centroid.y, h, top-base, base, off))
    rows[k] = dict(osm=i, e=round(P.centroid.x, 2), n=round(P.centroid.y, 2), x=round(P.centroid.x-O[0], 2), z=round(-(P.centroid.y-O[1]), 2),
                   osmHeight=h, lidarHeight=round(top-base, 1), baseOD=round(base, 1), topOD=round(top, 1), area=round(P.area))
json.dump(rows, open("data/geo/stage6-landmarks.json", "w"), indent=1)
a, b = rows["shard"], rows["elizabeth-tower"]
print("Shard -> Elizabeth Tower planar: %.1f m" % math.dist((a["e"], a["n"]), (b["e"], b["n"])))
from pyproj import Geod
ca, cb = [Polygon([(q["lon"], q["lat"]) for q in idx[i]["geometry"]]).centroid for i in (31110737, 123557148)]
print("same, geodesic from raw OSM lon/lat: %.1f m" % Geod(ellps="WGS84").inv(ca.x, ca.y, cb.x, cb.y)[2])

# --- sightlines: relative bearing and first DSM blocker, eye 2.3 m / 6.3 m above deck
def look(o, t, top, eye):
    z0 = o["deck"] + eye; D = math.dist((o["e"], o["n"]), t); blk = -1e9; who = 0
    for d in np.arange(12, D - 45, 1.0):
        f = d / D; h = at(S, o["e"]+(t[0]-o["e"])*f, o["n"]+(t[1]-o["n"])*f)
        if h == h and (h - z0) / d > blk: blk = (h - z0) / d; who = d
    return z0 + blk * D, who, D
print("\nvisible = metres of landmark above the skyline in front, at eye +2.3 / +6.3 m over DSM deck")
targets = ["shard", "southwark-cathedral", "st-pauls", "shell-centre", "london-eye", "elizabeth-tower"]
for o in out[::max(1, len(out)//26)]:
    line = "s=%4.0f " % o["s"]
    for k in targets:
        r = rows[k]; rb = (math.degrees(math.atan2(r["e"]-o["e"], r["n"]-o["n"])) - o["bearing"] + 540) % 360 - 180
        topz = r["baseOD"] + dict(shard=309.6).get(k, 0) if k == "shard" else (r["baseOD"] + 135 if k == "london-eye" else r["topOD"])
        v = [max(0, topz - max(look(o, (r["e"], r["n"]), topz, h)[0], r["baseOD"])) for h in (2.3, 6.3)]
        line += "| %s %+4.0f° %3.0f/%3.0f " % (k[:6], rb, *v)
    print(line)
