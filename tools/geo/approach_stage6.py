"""Extends the Stage 6 route east of London Bridge and tests the Shard sightline. Writes data/geo/stage6-approach.json."""
import json, math, heapq, numpy as np, rasterio
from pyproj.transformer import TransformerGroup
T = TransformerGroup("EPSG:4326", "EPSG:27700", always_xy=True).transformers[0]; assert "(9)" in T.description, "run with PROJ_NETWORK=ON"
A = json.load(open("data/osm/stage6-rail.json"))["elements"] + json.load(open("data/osm/stage6-east.json"))["elements"]
R = json.load(open("data/geo/stage6-route.json")); L = json.load(open("data/geo/stage6-landmarks.json"))
W, E_ = rasterio.open("data/lidar/stage6-dsm.tif"), rasterio.open("data/lidar/stage6-east-dsm.tif"); w, e_ = W.read(1), E_.read(1)
def h(e, n):
    d, a = (W, w) if e < 533400 else (E_, e_); i, j = int(d.bounds.top-n), int(e-d.bounds.left)
    return float(a[i, j]) if 0 <= i < a.shape[0] and 0 <= j < a.shape[1] else float("nan")
adj, pos = {}, {}
for x in A:
    if x["type"] == "way" and x.get("tags", {}).get("railway") == "rail":
        for n, q in zip(x["nodes"], x["geometry"]): pos[n] = T.transform(q["lon"], q["lat"])
        for a, b in zip(x["nodes"], x["nodes"][1:]):
            d = math.dist(pos[a], pos[b]); adj.setdefault(a, set()).add((b, d)); adj.setdefault(b, set()).add((a, d))
src = min(adj, key=lambda n: math.dist(pos[n], (R[0]["e"], R[0]["n"])))
D, P, q = {src: 0}, {}, [(0, src)]
while q:
    d, u = heapq.heappop(q)
    if d > D[u]: continue
    for v, c in adj[u]:
        if d+c < D.get(v, 1e9): D[v] = d+c; P[v] = u; heapq.heappush(q, (d+c, v))
far = min((n for n in D if pos[n][0] > R[0]["e"]+550 and 500 < D[n] < 900), key=lambda n: D[n])
c = [far]
while c[-1] in P: c.append(P[c[-1]])
pts = []
for a, b in zip([pos[i] for i in c], [pos[i] for i in c][1:]):
    k = max(1, int(math.dist(a, b)//5)); pts += [(a[0]+(b[0]-a[0])*i/k, a[1]+(b[1]-a[1])*i/k) for i in range(k)]
S = L["shard"]; tot = D[far]; s = -tot; out = []
print("route extended east by %.0f m" % tot)
for i, p in enumerate(pts):
    if i: s += math.dist(pts[i-1], p)
    a, b = pts[max(0, i-3)], pts[min(len(pts)-1, i+3)]; br = math.degrees(math.atan2(b[0]-a[0], b[1]-a[1])) % 360
    d = math.dist(p, (S["e"], S["n"])); rb = (math.degrees(math.atan2(S["e"]-p[0], S["n"]-p[1])) - br + 540) % 360 - 180
    deck = np.nanmedian([h(p[0]+x, p[1]+y) for x in (-1, 0, 1) for y in (-1, 0, 1)]); z = deck + 2.3; m = -9
    for r in np.arange(12, d-45): m = max(m, (h(p[0]+(S["e"]-p[0])*r/d, p[1]+(S["n"]-p[1])*r/d) - z)/r)
    top = math.degrees(math.atan2(312.7-z, d))
    out.append(dict(s=round(s, 1), e=round(p[0], 2), n=round(p[1], 2), bearing=round(br, 1), deck=round(float(deck), 2)))
    if i % max(1, len(pts)//14) == 0: print("s=%5.0f brg %3.0f deck %5.1f | shard %+4.0f deg, %3.0f m away, tip %2.0f deg up, visible %3.0f m" % (s, br, deck, rb, d, top, 312.7-max(3, z+m*d)))
json.dump(out, open("data/geo/stage6-approach.json", "w"))
for k in ("southwark-cathedral", "shell-centre", "london-eye", "elizabeth-tower"):
    o = min(R, key=lambda o: math.hypot(o["e"]-L[k]["e"], o["n"]-L[k]["n"])); print(k, "nearest at s=%.0f, %.0f m to centre" % (o["s"], math.hypot(o["e"]-L[k]["e"], o["n"]-L[k]["n"])))
