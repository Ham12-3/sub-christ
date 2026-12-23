"""Finds the two Cannon Street towers in LIDAR and tests where the runner can see them."""
import json, math, numpy as np, rasterio
from pyproj import Transformer
T = Transformer.from_crs(4326, 27700, always_xy=True)
D = rasterio.open("data/lidar/stage6-dsm.tif"); S = D.read(1); R = json.load(open("data/geo/stage6-route.json"))
h = lambda e, n: float(S[int(D.bounds.top-n), int(e-D.bounds.left)])
B = json.load(open("data/osm/stage6-buildings.json"))["elements"]; c = []
for b in B:
    g = b.get("geometry")
    if not g: continue
    p = [T.transform(q["lon"], q["lat"]) for q in g]; x = sum(a for a, _ in p)/len(p); y = sum(a for _, a in p)/len(p)
    w = max(a for a, _ in p)-min(a for a, _ in p); d = max(a for _, a in p)-min(a for _, a in p)
    if 532500 < x < 532680 and 180640 < y < 180780 and max(w, d) < 16:
        v = [h(x+i, y+j) for i in range(-3, 4) for j in range(-3, 4)]; c.append((round(max(v), 1), round(x), round(y), b["id"], b.get("tags")))
for t in sorted(c, key=lambda t: -t[0])[:8]: print(t)
tw = sorted(c, key=lambda t: -t[0])[:2]
for o in R[:140:6]:
    line = "s=%4.0f" % o["s"]
    for top, x, y, *_ in tw:
        d = math.dist((o["e"], o["n"]), (x, y)); z = o["deck"]+2.3; m = max((h(o["e"]+(x-o["e"])*r/d, o["n"]+(y-o["n"])*r/d)-z)/r for r in np.arange(12, d-10))
        rb = (math.degrees(math.atan2(x-o["e"], y-o["n"]))-o["bearing"]+540) % 360-180
        line += " | %+4.0f deg %3.0f m visible %3.0f" % (rb, d, max(0, top-(z+m*d)))
    print(line)
