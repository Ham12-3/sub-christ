"""Which landmarks fall inside the camera frame, and what camera yaw would be needed. Uses data/geo outputs."""
import json, math
R = json.load(open("data/geo/stage6-route.json")); L = json.load(open("data/geo/stage6-landmarks.json"))
rail = json.load(open("data/osm/stage6-rail.json"))["elements"]
O = (R[-1]["e"], R[-1]["n"])
from pyproj import Transformer
T = Transformer.from_crs(4326, 27700, always_xy=True)
def near(e, n):
    return min(R, key=lambda o: math.hypot(o["e"]-e, o["n"]-n))
print("named bridges / stops -> chainage")
seen = {}
for e in rail:
    t = e.get("tags", {}); nm = t.get("bridge:name") or (t.get("name") if t.get("man_made") == "bridge" else None)
    pts = e.get("geometry") or ([e] if e["type"] == "node" and t.get("railway") == "stop" else [])
    if e["type"] == "node": nm = t.get("name") if t.get("railway") == "stop" else None
    if not nm: continue
    for q in pts:
        x, y = T.transform(q["lon"], q["lat"]); o = near(x, y)
        if math.hypot(o["e"]-x, o["n"]-y) < 25: seen.setdefault(nm, []).append(o["s"])
for k, v in sorted(seen.items(), key=lambda a: min(a[1])): print("  %-55s s=%4.0f..%4.0f" % (k, min(v), max(v)))
def half(vfov, asp): return math.degrees(math.atan(math.tan(math.radians(vfov/2))*asp))
print("horizontal half-angle: 62deg 16:9 = %.0f, 70deg 16:9 = %.0f, 62deg portrait 9:19.5 = %.0f" % (half(62,16/9), half(70,16/9), half(62,9/19.5)))
print("relative bearing by chainage (negative = left); sun at 15:45 = azimuth 230")
for s in list(range(0, 420, 60)) + list(range(1150, 1900, 100)) + list(range(2000, 2800, 50)):
    o = min(R, key=lambda q: abs(q["s"]-s)); f = lambda b: (b - o["bearing"] + 540) % 360 - 180
    rb = {k: f(math.degrees(math.atan2(v["e"]-o["e"], v["n"]-o["n"]))) for k, v in L.items() if k in ("shard","southwark-cathedral","st-pauls","shell-centre","london-eye","elizabeth-tower")}
    print("s=%4d brg %3.0f sun %+4.0f | " % (s, o["bearing"], f(230)) + "  ".join("%s %+4.0f" % (k[:7], v) for k, v in rb.items()))
