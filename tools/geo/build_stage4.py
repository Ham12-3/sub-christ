"""Stage 4: the real curve of the District line from Monument to Temple, at true scale, from OpenStreetMap.  Run: npm run data:stage4

The curve and the station positions are real. The depth is not in the map, so the line is level with small dips. The three places where the
sky shows (before Cannon Street, after Blackfriars, after Temple) are NOT real openings here: they follow the brick cuttings at Barbican and
Sloane Square, on the same railway. Buildings round them are the real ones for that spot.
"""
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from kit import *  # noqa: F403

STATIONS = {"Cannon Street": (51.5113, -0.0904), "Mansion House": (51.5122, -0.0940), "Blackfriars": (51.5119, -0.1035), "Temple": (51.5110, -0.1141)}
E_ = load("stage6-rail"); W_ = [LineString([xz(q["lon"], q["lat"]) for q in e["geometry"]]) for e in E_ if e["type"] == "way" and e.get("tags", {}).get("railway") == "subway" and "District" in e["tags"].get("name", "")]
A = unary_union(W_)                                              # both tracks: the middle line is halfway between them
xs = np.arange(2600, 430, -5.0); mid = []
for x in xs:
    h = A.intersection(LineString([(x, -900), (x, 300)])); z = [p.y for p in getattr(h, "geoms", [h]) if p.geom_type == "Point"]; mid.append((min(z) + max(z)) / 2 if z and max(z) - min(z) < 14 else np.nan)
mid = np.array(mid); ok = ~np.isnan(mid); print("both tracks found at", ok.sum(), "of", len(xs)); mid = np.interp(-xs, -xs[ok], mid[ok])
q = np.c_[gaussian_filter1d(xs, 4), gaussian_filter1d(mid, 4)][3:-3]; L = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]; S = np.arange(int(L[-1] // 2) + 1) * 2.0; X, Z = np.interp(S, L, q[:, 0]), np.interp(S, L, q[:, 1])
Y = gaussian_filter1d(.5 * np.sin(S / 210) + .3 * np.sin(S / 97 + 1), 10); line = LineString(np.c_[X, Z]); near = lambda x, z: line.project(Point(x, z))
hd = np.unwrap(np.arctan2(np.gradient(X), -np.gradient(Z))); print("length", S[-1], "tightest curve %.0f m" % (1 / np.abs(np.gradient(gaussian_filter1d(hd, 4), S)).max()))
st = {k: round(near(*xz(b, a)), 0) for k, (a, b) in STATIONS.items()}; print(st, {k: round(line.distance(Point(*xz(b, a)))) for k, (a, b) in STATIONS.items()})
OPEN = [(0, 130), (1476, 1532), (2040, S[-1])]; STREET = 7.3
corridor = line.buffer(5.75, cap_style="flat"); m = Mesh(); city = Mesh(); kept = 0; rng = np.random.default_rng(4)
for a, b in OPEN:
    part = LineString([(np.interp(s, S, X), np.interp(s, S, Z)) for s in np.linspace(a - 8, b + 8, 30)])
    hole = LineString([(np.interp(s, S, X), np.interp(s, S, Z)) for s in np.linspace(a, b, 30)]).buffer(5.7, cap_style="flat")
    for p in polys(part.buffer(95).difference(hole)): prism(m, p.simplify(.05), STREET - .5, STREET, look(EARTH, 0x4a4a4c, 1))
seen = set()
for e in load("stage6-buildings"):
    t = e.get("tags", {})
    if "building" not in t or e["id"] in seen or t.get("location") == "underground": continue
    g = geom(e)
    if g is None or g.area < 25: continue
    c = g.centroid; s = near(c.x, c.y); d = g.distance(line)
    if d > 85 or not any(a - 70 < s < b + 70 for a, b in OPEN): continue
    seen.add(e["id"]); H = num(t.get("height")) or (num(t.get("building:levels")) or rng.integers(5, 9)) * 3.6 + 1.5; H = min(H, 60)
    for p in polys(g.difference(corridor.buffer(2.6))):
        if p.area < 20: continue
        h = int(e["id"]) % 7; kind, rgb = [(STOCK, 0x8d7c60), (PORTLAND, 0xb7b0a0), (STOCK, 0x7a6b54), (PORTLAND, 0xaaa292), (RED, 0x7d4534), (GLASS, 0x56636c), (STONE, 0x9c9486)][h if H < 34 else [5, 1, 5, 3, 1, 5, 6][h]]
        prism(city, p.simplify(.2), STREET - .3, STREET + H, look(kind, rgb, h), ground=STREET, top_tone=look(FLAT, 0x55534f), roof_tone=look(FLAT, 0x55534f)); kept += 1
print(kept, "buildings"); put("street", "ground", m); put("city", "city", city)
out = dict(origin=dict(e=OE, n=ON), start=0.0, step=2, stations=st, open=[[a, float(b)] for a, b in OPEN], street=STREET, line=[round(float(v), 3) for p in zip(X, Y, Z) for v in p], side=[], trees=[], credit=["© OpenStreetMap contributors"])
json.dump(out, open("public/data/stage4.json", "w"), separators=(",", ":")); write("stage4")
