// Southwark Cathedral from the railway: tower with four needle pinnacles, chequered battlements and gilded clock, the south transept, the choir and
// the four gabled chapels. Plan and heights from OpenStreetMap parts and LIDAR, details from refs/southwark-cathedral (172702348, 136890002, 138057962).
import type { BufferGeometry } from 'three/webgpu';
import type { StageData } from './data.ts';
import { Kit, outline, pierced, plane, type Hole, type P3, type Plane } from './landmark-kit.ts';

const RAG = 0xb3aa97, ASHLAR = 0xc4ad84, DRESS = 0xb8ad94, LEAD = 0x605c55, GOLD = 0xe0ae3c, BLACK = 0x14161a, SOOT = 0x8a8272, STONE = 7, METAL = 11, PLAIN = 15;
/** Local plan: x east along the nave, z south, from the middle of the tower. */
const E = [0.947, 0.321] as const, S = [-0.321, 0.947] as const, HOME: [number, number] = [2403.75, 129.65];

export interface Cathedral { dressings: BufferGeometry; walls: BufferGeometry; windows: BufferGeometry }
export function cathedral(d: StageData): Cathedral {
  const base = d.landmarks['southwark-cathedral']!.base, dr = new Kit(STONE), wl = new Kit(1), gl = new Kit(PLAIN), at = (p: P3): P3 => [HOME[0] + E[0] * p[0] + S[0] * p[2], base + p[1], HOME[1] + E[1] * p[0] + S[1] * p[2]];
  dr.at = wl.at = gl.at = at;
  /** The four sides of a block: south, east, north, west. Coordinates run left to right as seen from outside. */
  const side = (i: number, x0: number, x1: number, z0: number, z1: number, y: number): { f: Plane; w: number } => [
    { f: plane([x0, y, z1], [1, 0], [0, 1]), w: x1 - x0 }, { f: plane([x1, y, z1], [0, -1], [1, 0]), w: z1 - z0 }, { f: plane([x1, y, z0], [-1, 0], [0, -1]), w: x1 - x0 }, { f: plane([x0, y, z0], [0, 1], [-1, 0]), w: z1 - z0 }][i]!;
  const rect = (w: number, h: number): [number, number][] => [[0, 0], [w, 0], [w, h], [0, h]];
  const louvre = 0x2a2824;
  /** Stone frame, middle mullion and pointed heads inside an opening. */
  const tracery = (f: Plane, h: Hole, deep: number, lights = 2, slats = false) => {
    const r = outline(h, 0.1), n = r.length; for (let i = 1; i < n; i++) dr.bar(f(...r[i]!, 0.05), f(...r[(i + 1) % n]!, 0.05), 0.24, 0.16, DRESS, f(0, 0, 1).map((v, k) => v - f(0, 0, 0)[k]!) as P3);
    const spring = h.y + h.h - h.w * 0.87, out = f(0, 0, 1).map((v, k) => v - f(0, 0, 0)[k]!) as P3, lw = h.w / lights;
    for (let i = 1; i < lights; i++) dr.bar(f(h.x - h.w / 2 + lw * i, h.y, -deep * 0.6), f(h.x - h.w / 2 + lw * i, spring + h.w * 0.35, -deep * 0.6), 0.16, 0.15, DRESS, out);
    for (let i = 0; i < lights; i++) { const q = outline({ kind: 'point', x: h.x - h.w / 2 + lw * (i + 0.5), y: h.y, w: lw - 0.14, h: spring - h.y + lw * 0.45 }, 0.04, 3); for (let j = 1; j + 1 < q.length; j++) dr.bar(f(...q[j]!, -deep * 0.6), f(...q[j + 1]!, -deep * 0.6), 0.1, 0.12, DRESS, out); }
    if (slats) for (let y = h.y + 0.25; y < spring + h.w * 0.2; y += 0.42) dr.bar(f(h.x - h.w / 2 + 0.05, y, -deep * 0.75), f(h.x + h.w / 2 - 0.05, y, -deep * 0.75), 0.2, 0.04, 0x5f5b52, [0, 1, 0]);
  };
  const course = (x0: number, x1: number, z0: number, z1: number, y: number, o = 0.18, h = 0.3, c = DRESS) => dr.box(x1 - x0 + o * 2, h, z1 - z0 + o * 2, (x0 + x1) / 2, y, (z0 + z1) / 2, c);
  /** Octagonal turret with a crocketed needle, a gilt ball and a vane. */
  const needle = (x: number, z: number, y0: number, y1: number, top: number, r: number, vane = false) => {
    const t = Math.PI / 8; dr.tube([x, y0, z], [x, y1, z], r, r, 8, SOOT, false, t).tube([x, y1, z], [x, y1 + 0.35, z], r * 1.2, r * 1.2, 8, DRESS, true, t);
    const tip = top - (vane ? 1.5 : 0); dr.tube([x, y1 + 0.3, z], [x, tip, z], r * 0.9, 0.09, 8, SOOT, false, t);
    for (let y = y1 + 0.9, i = 0; y < tip - 0.5; y += (tip - y1) / 9, i++) { const q = r * 0.9 * (1 - (y - y1 - 0.3) / (tip - y1)) + 0.09; for (let a = 0; a < 4; a++) { const g = (a / 4) * Math.PI * 2 + (i % 2) * (Math.PI / 4); dr.block([x + Math.cos(g) * q, y, z + Math.sin(g) * q], [Math.cos(g) * 0.12, 0.09, Math.sin(g) * 0.12], [0, 0.1, 0], [-Math.sin(g) * 0.07, 0, Math.cos(g) * 0.07], SOOT, '3'); } }
    if (vane) { dr.style = METAL; dr.tube([x, tip - 0.1, z], [x, top, z], 0.05, 0.03, 5, GOLD).tube([x, tip, z], [x, tip + 0.24, z], 0.17, 0.17, 6, GOLD, true); dr.face([[x, tip + 0.5, z], [x + 0.75, tip + 0.62, z + 0.3], [x + 0.75, tip + 1.2, z + 0.3], [x, tip + 1.1, z]], GOLD); dr.style = STONE; }
  };
  /** Ridge roof in ribbed lead over a block, running along x or z. `gable`: which ends are open. */
  const roof = (x0: number, x1: number, z0: number, z1: number, y0: number, y1: number, along: 'x' | 'z', c = LEAD) => {
    dr.style = PLAIN; const g = 0.25, m = along === 'x' ? (z0 + z1) / 2 : (x0 + x1) / 2, P = (a: number, b: number, y: number): P3 => (along === 'x' ? [a, y, b] : [b, y, a]), [a0, a1, b0, b1] = along === 'x' ? [x0, x1, z0 - g, z1 + g] : [z0, z1, x0 - g, x1 + g], inside = P((a0 + a1) / 2, m, y0 - 20);
    for (const b of [b0, b1]) { dr.face([P(a0, b, y0), P(a1, b, y0), P(a1, m, y1), P(a0, m, y1)], c, inside); for (let a = a0 + 0.35; a < a1; a += 0.72) dr.bar(P(a, b, y0 + 0.03), P(a, m, y1 + 0.03), 0.1, 0.09, 0x77736b, along === 'x' ? [1, 0, 0] : [0, 0, 1]); }
    dr.bar(P(a0, m, y1 + 0.06), P(a1, m, y1 + 0.06), 0.24, 0.24, 0x77736b); dr.style = STONE;
  };
  /** Stepped buttress against a wall, ending in a sloped cap or a small needle. */
  const buttress = (f: Plane, x: number, h: number, w = 0.9, o = 1.3, tip = 0) => {
    const B = (y0: number, y1: number, q: number) => { const c: P3 = f(x, (y0 + y1) / 2, q / 2), u = f(x + w / 2, 0).map((v, i) => v - f(x, 0)[i]!) as P3, n = f(x, 0, q / 2).map((v, i) => v - f(x, 0)[i]!) as P3; wl.style = 3; wl.block(c, u, [0, (y1 - y0) / 2, 0], n, ASHLAR); wl.style = 1; dr.face([f(x - w / 2 - 0.06, y1, q + 0.06), f(x + w / 2 + 0.06, y1, q + 0.06), f(x + w / 2 + 0.06, y1 + 0.75, q * 0.55), f(x - w / 2 - 0.06, y1 + 0.75, q * 0.55)], DRESS, f(x, y1 - 9, 0)); };
    B(0, h * 0.55, o); B(h * 0.55, h, o * 0.62); if (tip) { const q = f(x, 0, o * 0.3); needle(q[0], q[2], h, h + tip * 0.45, h + tip, 0.34); }
  };

  // ---- tower
  const R = 5.55, top = 39.4;
  for (let i = 0; i < 4; i++) {
    const { f, w } = side(i, -R, R, -R, R, 0), holes: Hole[] = [{ kind: 'point', x: w / 2 - 1.95, y: 24.6, w: 1.75, h: 5 }, { kind: 'point', x: w / 2 + 1.95, y: 24.6, w: 1.75, h: 5 }, { kind: 'point', x: w / 2 - 1.95, y: 31.9, w: 1.95, h: 5.9 }, { kind: 'point', x: w / 2 + 1.95, y: 31.9, w: 1.95, h: 5.9 }];
    pierced(wl, f, rect(w, top), holes, RAG, 0.6, DRESS, { k: gl, c: louvre }); holes.forEach((h) => tracery(f, h, 0.6, 2, true));
    const out = f(0, 0, 1).map((v, k) => v - f(0, 0, 0)[k]!) as P3;
    for (const x of [0.75, w - 0.75]) { wl.style = 3; wl.block(f(x, top / 2, 0.16), [(f(1, 0)[0] - f(0, 0)[0]) * 0.75, 0, (f(1, 0)[2] - f(0, 0)[2]) * 0.75], [0, top / 2, 0], [out[0] * 0.16, 0, out[2] * 0.16], ASHLAR); wl.style = 1; }
    // chequer: pale squares and black flint in alternate squares, three rows, then five merlons with a coping
    const n = 24, q = w / n; for (let a = 0; a < n; a++) for (let b = 0; b < 5; b++) { const merlon = Math.floor((a + 1.2) / 2.62) % 2 === 0; if (b > 2 && !merlon) continue; const pale = (a + b) % 2 === 0, k = pale ? dr : wl; if (!pale) k.style = 2; k.face([f(a * q, 39.9 + b * 0.46, 0.12), f((a + 1) * q, 39.9 + b * 0.46, 0.12), f((a + 1) * q, 40.36 + b * 0.46, 0.12), f(a * q, 40.36 + b * 0.46, 0.12)], pale ? 0xcfc8b6 : BLACK, f(w / 2, 40, -4)); if (!pale) k.style = 1; else k.style = STONE; k.face([f(a * q, 39.9 + b * 0.46, -0.35), f((a + 1) * q, 39.9 + b * 0.46, -0.35), f((a + 1) * q, 40.36 + b * 0.46, -0.35), f(a * q, 40.36 + b * 0.46, -0.35)], pale ? 0xb5ad9b : 0x3a3b3d, f(w / 2, 40, 4)); if (b === (merlon ? 4 : 2)) dr.bar(f(a * q, 40.42 + b * 0.46, -0.12), f((a + 1) * q, 40.42 + b * 0.46, -0.12), 0.14, 0.6, DRESS); }
    if (i < 2) { // the gilded clock between the upper windows, at ten to four
      const u = f(1, 0).map((v, k) => v - f(0, 0)[k]!) as P3, P = (a: number, r: number, z = 0.3): P3 => { const g = (a / 12) * Math.PI * 2; return f(w / 2 + Math.sin(g) * r, 35.1 + Math.cos(g) * r, z); };
      gl.tube(f(w / 2, 35.1, 0), f(w / 2, 35.1, 0.26), 1.3, 1.3, 28, 0x101a2c, true); dr.style = METAL; for (let a = 0; a < 24; a++) dr.bar(P(a / 2, 1.32), P(a / 2 + 0.5, 1.32), 0.17, 0.1, GOLD, out); for (let a = 0; a < 12; a++) dr.bar(P(a, 0.9), P(a, 1.18), 0.12, 0.05, GOLD, u, true); dr.bar(P(10, -0.1), P(10, 0.98), 0.09, 0.05, GOLD, u).bar(P(3.83, -0.1), P(3.83, 0.62), 0.13, 0.05, GOLD, u); dr.style = STONE;
    }
  }
  for (const y of [23.9, 31.0, 39.65]) course(-R - 0.1, R + 0.1, -R - 0.1, R + 0.1, y, 0.2, y > 39 ? 0.5 : 0.32);
  dr.style = METAL; dr.face([[-R, 40, -R], [R, 40, -R], [R, 40, R], [-R, 40, R]], LEAD, [0, 0, 0]).tube([0, 40, 0], [0, 47.8, 0], 0.09, 0.05, 6, 0xd8d8d2).tube([0, 47.7, 0], [0, 47.95, 0], 0.14, 0.14, 6, GOLD, true); dr.style = PLAIN;
  for (let i = 0; i < 6; i++) { const w = (x: number) => Math.sin(x * 2.1) * 0.22 * x, a = i * 0.38, b = a + 0.38, y = (x: number, v: number) => 46.1 + v * 1.4 - x * 0.12; dr.face([[a + 0.1, y(a, 0), w(a)], [b + 0.1, y(b, 0), w(b)], [b + 0.1, y(b, 1), w(b)], [a + 0.1, y(a, 1), w(a)]], i === 2 || i === 3 ? 0xb3262a : 0xe6e4de); } dr.style = STONE;
  for (const x of [-1, 1]) for (const z of [-1, 1]) { needle(x * (R - 0.15), z * (R - 0.15), 14, 42.6, 49.8, 1.0, true); for (const y of [23.6, 31.2, 39.5]) dr.tube([x * (R - 0.15), y, z * (R - 0.15)], [x * (R - 0.15), y + 0.3, z * (R - 0.15)], 1.12, 1.12, 8, DRESS, true, Math.PI / 8); }

  // ---- nave (west), with clerestory; aisles lean against it
  const pane = { k: gl, c: 0x1f2326 };
  const long = (x0: number, x1: number, z0: number, z1: number, h: number, i: number, bays: number, w: number, y: number, tall: number, tip = 0, flint = false) => {
    const { f, w: len } = side(i, x0, x1, z0, z1, 0), step = len / bays, holes = Array.from({ length: bays }, (_, b): Hole => ({ kind: 'point', x: step * (b + 0.5), y, w, h: tall })); wl.style = flint ? 2 : 3; pierced(wl, f, rect(len, h), holes, flint ? 0x55524c : ASHLAR, 0.4, DRESS, pane); wl.style = 1; holes.forEach((q) => tracery(f, q, 0.4));
    for (let b = 0; b <= bays; b++) buttress(f, Math.min(len - 0.5, Math.max(0.5, step * b)), h - 0.6, 0.8, 1.1, tip);
  };
  long(-39.2, -R, -5.6, 5.6, 17, 0, 7, 2, 12, 3.9); long(-39.2, -R, -5.6, 5.6, 17, 2, 7, 2, 12, 3.9); roof(-39.2, -R, -5.6, 5.6, 17, 23.1, 'x'); course(-39.2, -R, -5.6, 5.6, 16.9);
  long(-39.2, -R, 5.6, 10.2, 8.4, 0, 7, 2.3, 2.2, 4.4, 3, true); dr.style = PLAIN; dr.face([[-39.2, 8.5, 10.4], [-R, 8.5, 10.4], [-R, 11, 5.6], [-39.2, 11, 5.6]], LEAD, [-20, 0, 8]); dr.style = STONE;
  // ---- choir (east)
  long(R, 27.6, -5.6, 5.6, 16.6, 0, 5, 2.3, 11, 4.2, 3.2); long(R, 27.6, -5.6, 5.6, 16.6, 2, 5, 2.3, 11, 4.2, 3.2); roof(R, 27.6, -5.6, 5.6, 16.6, 20.1, 'x', 0x5b5751); course(R, 26.9, -5.6, 5.6, 16.5);
  long(R, 27.6, 5.6, 10.8, 8.4, 0, 5, 2.4, 2.3, 4.4, 3, true); dr.style = PLAIN; dr.face([[R, 8.5, 11], [27.6, 8.5, 11], [27.6, 10.6, 5.6], [R, 10.6, 5.6]], LEAD, [15, 0, 8]); dr.style = STONE;
  for (let b = 1; b < 5; b++) { const x = R + (22 / 5) * b; for (let k = 0; k < 4; k++) dr.bar([x, 9 + k * 1.25 + Math.sin(k) * 0.3, 10.6 - k * 1.25], [x, 9 + (k + 1) * 1.25 + Math.sin(k + 1) * 0.3, 10.6 - (k + 1) * 1.25], 0.5, 0.4, DRESS, [0, 1, 0]); } // flying buttresses
  /** A gable wall with its coping, a great window and a cross on top. */
  const gable = (f: Plane, w: number, eave: number, ridge: number, holes: Hole[], c: number, style: number, lights: number) => {
    wl.style = style; pierced(wl, f, [[0, 0], [w, 0], [w, eave], [w / 2, ridge], [0, eave]], holes, c, 0.45, DRESS, pane); wl.style = 1; holes.forEach((h, i) => { if (h.kind === 'point') tracery(f, h, 0.45, i ? 2 : lights); else { const r = outline(h, 0.12), o = f(0, 0, 1).map((v, k) => v - f(0, 0)[k]!) as P3; r.forEach((p, j) => dr.bar(f(...p, 0.05), f(...r[(j + 1) % r.length]!, 0.05), 0.26, 0.16, DRESS, o)); } });
    dr.bar(f(-0.2, eave - 0.1, -0.15), f(w / 2, ridge + 0.25, -0.15), 0.5, 0.95, 0xd6ccb4).bar(f(w + 0.2, eave - 0.1, -0.15), f(w / 2, ridge + 0.25, -0.15), 0.5, 0.95, 0xd6ccb4);
    const o = f(w / 2, ridge + 0.2, -0.15); dr.box(0.26, 1.5, 0.26, o[0], o[1] + 0.75, o[2], DRESS); const u = f(1, 0).map((v, k) => (v - f(0, 0)[k]!) * 0.42) as P3; dr.block([o[0], o[1] + 0.95, o[2]], u, [0, 0.12, 0], [u[2] * 0.3, 0, -u[0] * 0.3 || 0.12], DRESS);
  };
  // the choir's east gable with its rose, above the chapels
  gable(side(1, R, 27.6, -5.6, 5.6, 0).f, 11.2, 16.6, 20.8, [{ kind: 'disc', x: 5.6, y: 16.2, w: 2, h: 2 }, { kind: 'point', x: 3.9, y: 11.3, w: 1.9, h: 4 }, { kind: 'point', x: 7.3, y: 11.3, w: 1.9, h: 4 }], ASHLAR, 3, 2); for (const z of [-5.6, 5.6]) needle(27.4, z, 8, 18.6, 22.6, 0.85);
  // ---- south transept: pale ashlar, huge traceried window, turrets at the shoulders; the north one mirrors it
  for (const sg of [1, -1]) {
    const z0 = sg > 0 ? R : -18.3, z1 = sg > 0 ? 18.9 : -R; roof(-R, R, z0, z1, 17, 23, 'z', 0x5d5953);
    for (const i of [1, 3]) { const { f, w } = side(i, -R, R, z0, z1, 0), h: Hole[] = [{ kind: 'point', x: w * 0.3, y: 10.8, w: 2.2, h: 4.6 }, { kind: 'point', x: w * 0.72, y: 10.8, w: 2.2, h: 4.6 }]; wl.style = 3; pierced(wl, f, rect(w, 17), h, ASHLAR, 0.4, DRESS, pane); wl.style = 1; h.forEach((q) => tracery(f, q, 0.4)); buttress(f, w * 0.51, 15.6, 0.9, 1.2); }
    const { f } = side(sg > 0 ? 0 : 2, -R, R, z0, z1, 0); gable(f, R * 2, 17, 23.6, [{ kind: 'point', x: R, y: 5.2, w: 6, h: 10.3 }, { kind: 'point', x: R, y: 17.6, w: 1.5, h: 2.7 }], 0xc0b498, 3, 4);
    for (const x of [-R, R]) { const z = sg > 0 ? z1 : z0; buttress(f, x < 0 ? 0.5 : R * 2 - 0.5, 14.5, 1.5, 1.5); needle(x * 0.97, z - sg * 0.3, 14, 18.8, 22.4, 0.8); } course(-R, R, z0, z1, 16.6, 0.12);
  }
  // ---- the four gabled chapels facing Borough High Street: flint walls, honey stone, three lights each
  for (let i = 0; i < 4; i++) {
    const z0 = -10.6 + i * 5.3, z1 = z0 + 5.3, { f } = side(1, 27.6, 39.9, z0, z1, 0); roof(27.6, 39.9, z0, z1, 7.2, 11.2, 'x', 0x5a5650); gable(f, 5.3, 7.2, 11.4, [{ kind: 'point', x: 2.65, y: 2, w: 3, h: 5 }, { kind: 'point', x: 2.65, y: 8, w: 0.9, h: 1.7 }], 0x5a4a3a, 2, 3); buttress(f, 0, 6.4, 0.95, 1.5, 3.2); if (i === 3) buttress(f, 5.3, 6.4, 0.95, 1.5, 3.2);
  }
  for (const i of [0, 2]) { const { f, w } = side(i, 27.6, 39.9, -10.6, 10.6, 0), h: Hole[] = [0, 1, 2].map((b) => ({ kind: 'point', x: 2 + b * 4.1, y: 2.2, w: 2.1, h: 4.2 })); wl.style = 2; pierced(wl, f, rect(w, 7.2), h, 0x5a4a3a, 0.4, DRESS, pane); wl.style = 1; h.forEach((q) => tracery(f, q, 0.4)); for (const x of [0.4, 4.1, 8.2, 11.9]) buttress(f, x, 6.2, 0.8, 1.2, 2.6); }
  // west front turrets
  for (const z of [-10.2, 10.2]) needle(-39.4, z, 0, 14, 18.4, 1.5);
  { const { f, w } = side(3, -39.2, -R, -5.6, 5.6, 0); gable(f, w, 17, 23.6, [{ kind: 'point', x: w / 2, y: 5, w: 5, h: 10 }], ASHLAR, 3, 4); }
  return { dressings: dr.build(), walls: wl.build(), windows: gl.build() };
}
