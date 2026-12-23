// The platforms of London Bridge station: long curved canopies, one over each island, on Y-shaped steel posts, with the higher vault over the middle.
// Island edges from OpenStreetMap, heights from LIDAR, shapes from refs/shard/126398612 and 161040451 and refs/london-bridge-station/136343821 and 143571292.
import type { BufferGeometry } from 'three/webgpu';
import { Kit, type P3 } from './landmark-kit.ts';
import type { Track } from './track.ts';

/** Left and right edge of each island in metres from our track, every 12 m from `s0`. */
const ISLANDS: { s0: number; e: [number, number][] }[] = [
  { s0: -292, e: [[-47.2, -29.7], [-48.8, -30.9], [-50.1, -32.2], [-51.2, -33.5], [-52.5, -34.8], [-53.9, -35.5], [-55.2, -36.4], [-56.4, -37.5], [-57.9, -38.6], [-59.4, -39.8], [-60.9, -41.2], [-62.8, -42.9], [-63.8, -44.2], [-64.4, -45.9], [-65.4, -47.8], [-66.8, -49.9], [-68.6, -52.3], [-70.7, -55]] },
  { s0: -292, e: [[-29.7, -16.5], [-30.9, -17.3], [-32.2, -18.2], [-33.5, -19.2], [-34.8, -20.1], [-35.5, -20.5], [-36.4, -21.1], [-37.5, -21.9], [-38.6, -22.7], [-39.8, -23.9], [-41.2, -25.3], [-42.9, -26.8], [-44.2, -27.9], [-45.9, -29.3], [-47.8, -31.2], [-49.9, -33.2], [-52.3, -35.6], [-55, -38.3]] },
  { s0: -292, e: [[-16.5, -6.6], [-17.3, -6.6], [-18.2, -6.6], [-19.2, -6.6], [-20.1, -6.6], [-20.5, -6.6], [-21.1, -6.6], [-21.9, -6.6], [-22.7, -6.6], [-23.9, -6.8], [-25.3, -7.5], [-26.8, -8.7], [-27.9, -9.7], [-29.3, -11.1], [-31.2, -12.8], [-33.2, -14.8], [-35.6, -17], [-38.3, -19.6], [-41.4, -22.5]] },
  { s0: -208, e: [[6.6, 9.3], [6.6, 9.6], [6.6, 10.3], [6.6, 11.4], [6.6, 12.8], [6.6, 13.9], [6.6, 14.8], [6.6, 15.5], [6.6, 15.9], [6.6, 15.9], [6.6, 15.5], [6.6, 14.7], [6.6, 13.5], [6.6, 12.5], [6.6, 11.9], [6.6, 11.2], [6.6, 10.6], [6.6, 9.9], [6.6, 9.6]] },
  { s0: -256, e: [[9.6, 14.7], [10.9, 16.7], [11.9, 18.5], [13.3, 20.8], [14.6, 23.2], [15.9, 25.5], [17, 27.5], [18.2, 29.2], [19.4, 30.8], [20.3, 32.1], [20.8, 33.1], [21.1, 33.7], [21.1, 34.1], [20.8, 34.1], [20.8, 33.8], [20.5, 33.2], [20, 32.5], [19.3, 31.5], [18, 30.4], [17.6, 29], [17.2, 27.5], [16.9, 26.1]] },
  { s0: -256, e: [[21.3, 25.6], [23, 27.7], [25.1, 30.5], [27.3, 33.2], [29.7, 36.3], [32, 39.3], [34.1, 42.4], [35.8, 45.1], [37.1, 47.5], [38.2, 49.5], [38.9, 51.2], [39.4, 52.1], [39.6, 52.6], [39.4, 52.9], [39.2, 52.7], [38.8, 52], [38.2, 51.1], [37.6, 50.1], [36.6, 49.2], [35.4, 47.8], [34.1, 45.9], [32.9, 44.2], [31.8, 42.6]] },
  { s0: -256, e: [[32.3, 37.1], [34.5, 39.6], [37.2, 42.8], [39.7, 46], [42.9, 49.9], [46, 53.6], [48.9, 57.2], [51.5, 61], [53.8, 64.4], [55.8, 67.4], [57.5, 69.5], [58, 71], [58.2, 72], [58.1, 72.4], [57.8, 72.4], [57.3, 71.8], [56.7, 70.8], [55.9, 69.6], [55, 68.2], [54.1, 66.4], [52.5, 63.7], [50.8, 60.7]] },
  { s0: -244, e: [[46, 50.1], [49.2, 53.4], [52.5, 56.8], [56.2, 61], [59.8, 65.7], [63.6, 70], [67.2, 74], [70.4, 77.5], [73.4, 80.8], [75.1, 83], [76.4, 84.4], [77, 85.5], [77.1, 86.3], [76.9, 86.7], [76.3, 86.7], [75.5, 85.8], [74.6, 84.7], [73.5, 82.7], [72.2, 80.1], [69.8, 77], [67.3, 73.9]] },
];
const SOFFIT = 0xa4a9aa, FASCIA = 0xc3c8c7, ROOF = 0x858c90, STEEL = 0x55616e, PALE = 0x9aa5b0, JOINT = 0x565c60, BAND = 0xc9c9c2, CABIN = 0xb4bac0, GLASS = 0x26313a;

/** Both edges of every canopy within 24 m of the line, a point each 6 m, for the Christmas lights that hang there. */
export function canopyEdges(t: Track): { left: P3[]; right: P3[] }[] {
  return ISLANDS.flatMap(({ s0, e }) => { const left: P3[] = [], right: P3[] = []; for (let s = s0 + 12; s < s0 + (e.length - 2) * 12; s += 6) { const f = (s - s0) / 12, i = Math.floor(f), a = e[i]!, b = e[i + 1]!, l = a[0] + (b[0] - a[0]) * (f - i), r = a[1] + (b[1] - a[1]) * (f - i); if (l > 24 || r < -24) continue; const p = t.at(s, (l + r) / 2 - Math.max(2.1, (r - l) / 2 + 0.75), 6.24), q = t.at(s, (l + r) / 2 + Math.max(2.1, (r - l) / 2 + 0.75), 6.24); left.push([p.x, p.y, p.z]); right.push([q.x, q.y, q.z]); } return left.length > 1 ? [{ left, right }] : []; });
}
export function station(t: Track): { steel: BufferGeometry; lights: BufferGeometry } {
  const k = new Kit(15), g = new Kit(15), P = (s: number, r: number, u: number): P3 => { const o = t.at(s, r, u); return [o.x, o.y, o.z]; };
  k.seed = 9; // smooth painted panels
  ISLANDS.forEach(({ s0, e }, n) => {
    const s1 = s0 + (e.length - 1) * 12, edge = (s: number): [number, number] => { const f = Math.min(e.length - 1.001, Math.max(0, (s - s0) / 12)), i = Math.floor(f), a = e[i]!, b = e[i + 1]!; return [a[0] + (b[0] - a[0]) * (f - i), a[1] + (b[1] - a[1]) * (f - i)]; };
    // the roof is a shallow curved blade; over the middle of the station it swells into a vault. Both ends taper to a nose.
    const vault = (s: number) => { const q = Math.max(0, 1 - Math.abs((s + 92) / 78)); return n > 2 ? q * q * (3 - 2 * q) : 0; };
    const prof = (s: number) => {
      const [a0, b0] = edge(s), nose = Math.min(1, Math.sqrt(Math.max(0, Math.min(s - s0, s1 - s) / 9)) * 0.75 + 0.25), m = (a0 + b0) / 2, half = Math.max(2.1, (b0 - a0) / 2 + 0.75), a = m - half * nose, b = m + half * nose, y = t.at(s).y, tip = Math.min(1, Math.min(s - s0, s1 - s) / (n < 3 ? 28 : 13)), crown = 6.72 + (Math.max(7.05, 20.05 - y) - 6.72) * tip * (2 - tip), v = vault(s);
      return { m, a, b, top: [[a, 6.28], [a, 6.62], [a + (b - a) * 0.2, 6.62 + (crown - 6.62 + v * 2.4) * 0.64], [a + (b - a) * 0.36, 6.62 + (crown - 6.62 + v * 2.4) * 0.92], [m, crown + v * 2.4], [b - (b - a) * 0.36, 6.62 + (crown - 6.62 + v * 2.4) * 0.92], [b - (b - a) * 0.2, 6.62 + (crown - 6.62 + v * 2.4) * 0.64], [b, 6.62], [b, 6.28]] as [number, number][], low: [[a, 6.28], [a + (b - a) * 0.24, 6.26 + v * 1.4], [m - 0.5, 5.86 + v * 2.2], [m + 0.5, 5.86 + v * 2.2], [b - (b - a) * 0.24, 6.26 + v * 1.4], [b, 6.28]] as [number, number][] };
    };
    const steps: number[] = []; for (let s = s0; s < s1; s += s - s0 < 9 || s1 - s < 12 ? 2 : 4) steps.push(s); steps.push(s1);
    for (let i = 0; i + 1 < steps.length; i++) {
      const s = steps[i]!, q = steps[i + 1]!, A = prof(s), B = prof(q), inside = P((s + q) / 2, A.m, 6.45 + vault(s) * 1.9);
      const strip = (x: [number, number][], y: [number, number][], c: (j: number) => number) => { for (let j = 0; j + 1 < x.length; j++) k.face([P(s, ...x[j]!), P(q, ...y[j]!), P(q, ...y[j + 1]!), P(s, ...x[j + 1]!)], c(j), inside); };
      strip(A.top, B.top, (j) => (j === 0 || j === 7 ? FASCIA : ROOF)); strip(A.low, B.low, () => SOFFIT); for (const [j, x] of [[0, -0.02], [6, 0.02]] as const) k.face([[s, 0], [q, 0], [q, 1], [s, 1]].map(([z, u]) => { const T = z === s ? A.top : B.top, e = T[j + u!]!; return P(z!, e[0] + x, e[1]); }), FASCIA, inside);
      for (let j = 0; j + 1 < A.low.length; j++) k.face([P(s - 0.028, A.low[j]![0], A.low[j]![1] - 0.012), P(s + 0.028, A.low[j]![0], A.low[j]![1] - 0.012), P(s + 0.028, A.low[j + 1]![0], A.low[j + 1]![1] - 0.012), P(s - 0.028, A.low[j + 1]![0], A.low[j + 1]![1] - 0.012)], JOINT, P(s, A.m, 8)); // panel joints across
      for (const j of [1, 4]) for (const w of [-0.02]) k.face([P(s, A.low[j]![0] + w, A.low[j]![1] - 0.013), P(q, B.low[j]![0] + w, B.low[j]![1] - 0.013), P(q, B.low[j]![0] - w, B.low[j]![1] - 0.013), P(s, A.low[j]![0] - w, A.low[j]![1] - 0.013)], JOINT, P(s, A.m, 8)); // and along
      if (i === 0 || i === steps.length - 2) { const C = i ? B : A, z = i ? q : s; k.face([...C.top, ...C.low.slice(1, -1).reverse()].map((p) => P(z, ...p)), FASCIA, inside); }
    }
    // Y posts stand where the build puts its plain columns, so they wrap them: every second 5.5 m bay
    for (let q = -505 + 5.5 * 39; q < s1 - 3; q += 11) {
      const s = q > -2 ? q - 5.5 : q; if (s < s0 + 4 || s > s1 - 3) continue; const { m, a, b } = prof(s), v = vault(s) * 2, w = Math.min(3.1, (b - a) * 0.3), f = t.at(s), dir: P3 = [Math.sin(f.heading), 0, -Math.cos(f.heading)];
      k.bar(P(s, m, 0.9), P(s, m, 4.1 + v), 0.5, 0.36, STEEL, dir).bar(P(s, m, 1.75), P(s, m, 1.95), 0.53, 0.39, BAND, dir).bar(P(s, m, 0.9), P(s, m, 1.12), 0.62, 0.5, 0x3a4148, dir);
      for (const g_ of [-1, 1]) { k.bar(P(s, m + g_ * 0.05, 3.9 + v), P(s, m + g_ * w, 6.05 + v), 0.42, 0.3, PALE, dir); k.bar(P(s - 1.6, m + g_ * w, 6.1 + v), P(s + 1.6, m + g_ * w, 6.1 + v), 0.2, 0.3, PALE); }
      k.bar(P(s, m - w, 6.0 + v), P(s, m + w, 6.0 + v), 0.3, 0.24, PALE);
    }
    // cold white strips under the soffit, near both edges
    for (let s = s0 + 5; s < s1 - 4; s += 5.5) { const { a, b } = prof(s), v = vault(s); for (const r of [a + (b - a) * 0.16, b - (b - a) * 0.16]) g.bar(P(s - 0.7, r, 6.235 + v * 0.93), P(s + 0.7, r, 6.235 + v * 0.93), 0.1, 0.05, 0xf2f6ff, [0, 0, 1], true); }
    // metal cabins, glass draught screens and benches in the middle of the wider platforms
    for (let s = s0 + 38; s < s1 - 26; s += 47) {
      const { m, a, b } = prof(s); if (b - a < 8.5) continue;
      const w = Math.min(1.9, (b - a) / 2 - 3.4), R = Math.min(0.75, w * 0.7), pts: [number, number][] = [], mid = P(s, m, 2.4);
      for (const [cx, cy, a0] of [[-6 + R, -w + R, Math.PI], [6 - R, -w + R, Math.PI * 1.5], [6 - R, w - R, 0], [-6 + R, w - R, Math.PI / 2]] as const) for (let i = 0; i <= 5; i++) { const o = a0 + (i / 5) * (Math.PI / 2); pts.push([cx + Math.cos(o) * R, cy + Math.sin(o) * R]); }
      const ring = (y0: number, y1: number, grow: number, c: number): void => pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]!, f = (v: [number, number]): [number, number] => [s + v[0] * (1 + grow / 6), m + v[1] * (1 + grow / w)]; k.face([P(...f(p), y0), P(...f(q), y0), P(...f(q), y1), P(...f(p), y1)], c, mid); });
      ring(1.08, 3.95, 0, CABIN); ring(0.92, 1.08, 0.015, 0x33383c); ring(3.95, 4.14, 0.03, 0x7f878d); k.face(pts.map((p) => P(s + p[0], m + p[1], 4.14)), ROOF, P(s, m, 0));
      for (const r of [-1, 1]) {
        const flat = (z0: number, z1: number, y0: number, y1: number, c: number, out = 0.02, kit = k): void => { kit.face([P(s + z0, m + r * (w + out), y0), P(s + z1, m + r * (w + out), y0), P(s + z1, m + r * (w + out), y1), P(s + z0, m + r * (w + out), y1)], c, mid); };
        for (let z = -4.8; z < 4.9; z += 1.2) flat(z - 0.012, z + 0.012, 1.08, 3.95, 0x5d656a, 0.012); flat(-5.2, 5.2, 2.985, 3.0, 0x5d656a, 0.012);
        // a double door with handles, a glazed waiting room window, and a map case lit from inside
        flat(-4.5, -2.7, 1.08, 3.2, 0x4b5257); flat(-4.42, -3.63, 1.1, 3.13, 0x8d959b, 0.03); flat(-3.57, -2.78, 1.1, 3.13, 0x8d959b, 0.03); flat(-3.76, -3.7, 1.9, 2.25, 0xd5d8da, 0.045); flat(-3.5, -3.44, 1.9, 2.25, 0xd5d8da, 0.045);
        flat(-1.6, 1.0, 1.75, 3.2, 0x3d4449); flat(-1.53, -0.32, 1.82, 3.13, GLASS, 0.035); flat(-0.26, 0.93, 1.82, 3.13, GLASS, 0.035); flat(-1.5, -0.35, 2.95, 3.0, 0xffe6c0, 0.04, g); flat(-0.23, 0.9, 2.95, 3.0, 0xffe6c0, 0.04, g);
        flat(1.9, 4.1, 1.7, 3.35, 0x23303f); flat(2.0, 4.0, 1.78, 3.05, 0xc9ccc4, 0.035); for (const [z, y, W, H, c] of [[2.1, 1.88, 0.85, 1.05, 0xa9bfc6], [3.05, 2.4, 0.85, 0.52, 0xd9cfae], [3.05, 1.88, 0.85, 0.42, 0xb5c4a8]] as const) flat(z, z + W, y, y + H, c, 0.045); flat(2.05, 3.95, 3.08, 3.12, 0xf2f6ff, 0.045, g);
      } }
  });
  return { steel: k.build(), lights: g.build() };
}
