// Embankment Place over Charing Cross (the great glazed arch) and the signal gantries. Sizes from OpenStreetMap parts and photos in refs/charing-cross.
import { offset, outward } from './trafalgar-kit.ts';
import { CylinderGeometry, Group, Mesh, MeshBasicNodeMaterial, type BufferGeometry, type Material } from 'three/webgpu';
import { attribute, float, mix } from 'three/tsl';
import { LANE_WIDTH } from '../core/config.ts';
import { clad, STYLE } from './heroes.ts';
import { glowMaterial, Kit, pierced, plane, washMaterial, type Hole, type P3 } from './landmark-kit.ts';
import { bar, box, merge, tint } from './shapes.ts';
import type { Track } from './track.ts';

const GRAN = 0xc6b89f, PALE = 0xcdc5b2, STEEL = 0xd2d6d2, COPPER = 0x7fb09f, DARKGLASS = 0x5d6c72, CX = -2.4, TERRACE = 8.7;
type P2 = [number, number];
const MINT: P3 = [0.03, 0.2, 0.15], NONE: P3 = [0, 0, 0];

/** The river front of Embankment Place in its own frame: x to the right as the runner arrives, y above the rails, z towards the runner. Sizes from OpenStreetMap parts, LIDAR and 16316041. */
function front(t: Track): { building: BufferGeometry; metal: BufferGeometry; pale: BufferGeometry; lit: BufferGeometry } {
  const b = new Kit(13), m = new Kit(11), w = new Kit(3), g = new Kit(15), F = plane([CX, 0, 0], [1, 0], [0, 1]), at = (z: number) => plane([CX, 0, z], [1, 0], [0, 1]);
  /** A shape standing on the front plane, pushed back to `z1`. */
  const slab = (k: Kit, shape: P2[], z0: number, z1: number, c: number, holes: Hole[] = [], deep = 0.8, pane = 0x101316) => { pierced(k, at(z0), shape, holes, c, deep, c, { k: b, c: pane }); const mid: P3 = [CX + shape.reduce((s, p) => s + p[0], 0) / shape.length, shape.reduce((s, p) => s + p[1], 0) / shape.length, (z0 + z1) / 2]; shape.forEach((p, i) => { const q = shape[(i + 1) % shape.length]!, n: P3 = [CX + (p[0] + q[0]) / 2 - (q[1] - p[1]), (p[1] + q[1]) / 2 + (q[0] - p[0]), mid[2]]; k.face([[CX + p[0], p[1], z0], [CX + q[0], q[1], z0], [CX + q[0], q[1], z1], [CX + p[0], p[1], z1]], c, n); }); };
  const glass = (x0: number, x1: number, y0: number, y1: number, z: number, c = DARKGLASS) => { b.style = 4; b.face([F(x0, y0, z), F(x1, y0, z), F(x1, y1, z), F(x0, y1, z)], c, F(0, 0, z - 9), { uv: [[0, 0], [x1 - x0, 0], [x1 - x0, y1 - y0], [0, y1 - y0]], w: x1 - x0, h: y1 - y0 }); b.style = 13; };
  const post = (x: number, y0: number, y1: number, z: number, s = 0.16, c = 0x8f9692) => m.box(s, y1 - y0, s, CX + x, (y0 + y1) / 2, z, c, '23');
  const railing = (x0: number, x1: number, y: number, z: number) => { for (let x = x0; x <= x1 + 0.01; x += (x1 - x0) / Math.max(1, Math.round((x1 - x0) / 1.6))) m.box(0.05, 1.05, 0.05, CX + x, y + 0.52, z, 0xaab2ae, '23'); for (const h of [0.35, 0.7, 1.05]) m.bar([CX + x0, y + h, z], [CX + x1, y + h, z], 0.045, 0.045, 0xaab2ae); };

  // ---- the deep slab over the station mouth: solid beam, a band of dark windows between piers, coping
  w.box(75.6, 1.25, 1.3, 0, 6.15, -0.65, PALE).box(75.6, 0.55, 1.5, 0, 8.55, -0.6, PALE).box(75.6, 0.16, 1.7, 0, 8.86, -0.6, 0xd2cdc0); b.box(75.6, 1.6, 0.2, 0, 7.55, -1.05, 0x14181b);
  for (let x = -36; x <= 36.1; x += 6) w.box(2.1, 1.6, 1.05, x, 7.55, -0.55, PALE); for (let x = -37; x < 37.5; x += 1) m.box(0.1, 1.6, 0.12, x, 7.55, -0.85, 0xaab0ab, '23'); for (const y of [5.66, 6.72]) b.box(75.6, 0.07, 1.36, 0, y, -0.65, 0x8b8578);
  b.box(75.6, 0.3, 10, 0, 8.55, -6, 0x8e8a80); for (const s of [-1, 1]) { b.box(3.4, 15.5, 3, s * 36.4, 3.4, -0.6, 0xb5a98f).box(4, 0.5, 3.6, s * 36.4, 9.4, -0.6, 0xc0b498).box(3, 1.9, 2.6, s * 36.4, 11.9, -0.6, 0xb5a98f).box(3.8, 0.4, 3.4, s * 36.4, 13, -0.6, 0xc0b498); }

  // ---- granite blocks each side with tall windows, columns and pale walls between them, and the bowed terrace in the middle
  for (const s of [-1, 1]) {
    const X = (x: number) => s * x, span = (x0: number, x1: number): P2 => (s > 0 ? [x0, x1] : [-x1, -x0]), R = (x0: number, x1: number, y0: number, y1: number): P2[] => { const [p, q] = span(x0, x1); return [[p, y0], [q, y0], [q, y1], [p, y1]]; };
    slab(w, R(19.8, 28.7, TERRACE - 0.2, 17.7), -8.2, -21, GRAN, [{ kind: 'rect', x: X(22.9), y: TERRACE + 0.1, w: 2.1, h: 6.2 }, { kind: 'rect', x: X(25.7), y: TERRACE + 0.1, w: 2.1, h: 6.2 }], 0.7, 0x252b2f); post(X(24.3), TERRACE, 15, -8.15, 0.34, 0xd9dcd6);
    slab(w, R(28.7, 33.4, TERRACE - 0.2, 17.2), -9.4, -21, GRAN, [{ kind: 'rect', x: X(30.4), y: TERRACE + 0.1, w: 1.8, h: 5.9 }], 0.7, 0x252b2f); for (const x of [21.7, 24.2, 26.8, 28.2]) b.box(0.55, 0.3, 0.1, CX + X(x), 17.25, -8.16, 0x3f3c37); b.box(9.2, 0.18, 1, CX + X(24.25), 17.78, -8.4, 0xc0b6a6);
    for (const y of [11.8]) for (const x of [22.9, 25.7]) m.box(2.1, 0.12, 0.1, CX + X(x), y, -8.75, 0x858d8a);
    w.wash = [0.01, 0.05, 0.035]; const cx = CX + X(16.6); w.tube([cx, TERRACE, -9.2], [cx, 14.9, -9.2], 1.15, 1.15, 24, 0xbab8ae).tube([cx, 11.7, -9.2], [cx, 11.76, -9.2], 1.17, 1.17, 24, 0x7e7b72); w.box(6.4, 2.8, 9, CX + X(16.7), 16.3, -13, PALE).box(5.6, 2.6, 6, CX + X(11), 14.7, -15.5, PALE); w.wash = NONE; for (const x of [13.6, 15.2, 16.8, 18.4]) b.box(0.05, 2.8, 0.05, CX + X(x), 16.3, -8.47, 0x77736a); b.box(6.4, 0.05, 0.05, CX + X(16.7), 16.4, -8.47, 0x77736a);
    { const [p, q] = span(8, 19.8); glass(p, q, TERRACE, 13.6, -13); } { const [p, q] = span(13.5, 19.8); railing(p, q, 17.7, -8.7); } { const [p, q] = span(7.6, 13.6); railing(p, q, 16, -12.7); }
    // the outside stairs climbing to the upper terrace
    for (let i = 0; i < 9; i++) w.box(1.3, 0.35, 0.5, CX + X(4.3 + i * 0.42), 12.2 + i * 0.4, -10.9 - i * 0.12, 0xbdb8ab); m.bar([CX + X(4), 13, -10.6], [CX + X(8), 17, -11.6], 0.07, 0.07, 0xaab2ae).bar([CX + X(4), 12.6, -10.6], [CX + X(8), 16.6, -11.6], 0.05, 0.05, 0xaab2ae);
    // ---- the tower beside the arch: a sloped shoulder, a round hole, a recess with a glazed bay, the great round column
    const shape = ([[19.4, 25.3], [28, 25.3], [28, TERRACE], [32.3, TERRACE], [32.3, 33.4], [28.7, 33.4], [22.4, 27.5], [19.4, 27.5]] as P2[]).map(([x, y]): P2 => [X(x), y]), shape2 = ([[18, 24], [35, 6], [35, 41.8], [28.4, 41.8], [18, 30.6]] as P2[]).map(([x, y]): P2 => [X(x), y]); if (s < 0) { shape.reverse(); shape2.reverse(); }
    slab(w, shape, -21.4, -34, GRAN, [{ kind: 'disc', x: X(29), y: 28.5, w: 2.5, h: 2.5 }], 1.6, 0x5b5a55); slab(w, shape2, -34, -62, 0xb9ab93); b.tube([CX + X(29), 29.75, -21.42], [CX + X(29), 29.75, -21.3], 1.42, 1.42, 26, 0xc9c1b0); b.tube([CX + X(29), 29.75, -21.35], [CX + X(29), 29.75, -21.25], 1.24, 1.24, 26, 0x4a4944, true);
    m.bar([CX + X(22.4), 27.6, -21.5], [CX + X(28.7), 33.5, -21.5], 0.22, 0.4, 0xd0cfc6).bar([CX + X(28.7), 33.5, -21.5], [CX + X(32.4), 33.5, -21.5], 0.22, 0.4, 0xd0cfc6);
    { const [p, q] = span(23.2, 28); glass(p, q, TERRACE + 9, 25.3, -22.8, 0x4d5a60); for (let x = 23.9; x < 28; x += 1.1) post(X(x), 17.6, 25.3, -22.55, 0.16, 0x596063); for (const y of [20.2, 22.6]) m.box(4.8, 0.3, 0.2, CX + X(25.6), y, -22.6, 0x7d8582); }
    w.wash = [0.02, 0.1, 0.07]; w.tube([CX + X(21.4), 8.7, -21.3], [CX + X(21.4), 25.3, -21.3], 1.85, 1.85, 32, 0xbfbdb3); w.wash = NONE; for (const y of [19.4, 23.7]) b.tube([CX + X(21.4), y, -21.3], [CX + X(21.4), y + 0.06, -21.3], 1.87, 1.87, 32, 0x77756d);
    // copper roof ribs curling over the tower heads, and the round balcony at the outer corner
    for (let k = 0; k < 7; k++) { const arc = (a: number, r: number): P3 => [CX + X(31.5 - Math.cos(a) * r), 41.6 + Math.sin(a) * r * 0.62, -36 - k * 1.5]; for (let i = 0; i < 9; i++) for (const r of [4.6, 4.1]) m.bar(arc((i / 9) * 2.6, r), arc(((i + 1) / 9) * 2.6, r), 0.14, 0.12, COPPER); if (k < 6) for (let i = 1; i < 9; i += 2) { const p = arc((i / 9) * 2.6, 4.6); m.bar(p, [p[0], p[1], p[2] - 1.5], 0.09, 0.09, COPPER); } }
    for (const y of [33.6, 38.6, 40.4]) m.tube([CX + X(35), y, -38], [CX + X(35), y + 0.4, -38], 2.7, 2.7, 20, COPPER, true); m.tube([CX + X(35), 34, -38], [CX + X(35), 40.4, -38], 2.2, 2.2, 20, 0x3c5058); 
  }
  // bowed terrace with its row of small dark windows, then the pale stepped wall behind
  const bow = (r: number, a: number, y: number): P3 => [CX + Math.sin(a) * r, y, -20.5 + Math.cos(a) * r]; w.wash = [0.01, 0.045, 0.032];
  for (let i = 0; i < 16; i++) { const a = -0.68 + (1.36 * i) / 16, q = a + 1.36 / 16, c: P3 = [CX, 10, -21]; for (const [y0, y1, r] of [[TERRACE, 9.3, 17.6], [9.3, 10.7, 17.9], [10.72, 12.1, 17.9]] as const) w.face([bow(r, a + 0.002, y0), bow(r, q - 0.002, y0), bow(r, q - 0.002, y1), bow(r, a + 0.002, y1)], y0 < 9 && i % 2 ? 0x2b2f31 : PALE, c); w.face([bow(17.9, a, 12.1), bow(17.9, q, 12.1), bow(9, q, 12.1), bow(9, a, 12.1)], 0x9c978b, [CX, 0, -15]); for (const h of [0.4, 0.75, 1.1]) m.bar(bow(18, a, 12.1 + h), bow(18, q, 12.1 + h), 0.05, 0.05, 0xb6beba); m.bar(bow(18, a, 12.1), bow(18.25, a, 13.2), 0.07, 0.07, 0xb6beba); }
  w.box(16, 2.2, 3, CX, 12.9, -13.6, PALE); w.wash = NONE;

  // ---- the great arch: dark glass, a splayed hood in jointed panels, floodlit green within and red along its outer edge
  const CY = 14.7, RI = 22.3, RO = 25, lim = Math.asin(19.2 / RI), hood = (r: number, a: number, z: number): P3 => [CX + Math.sin(a) * r, CY + Math.cos(a) * r, z], N = 44, over = (x: number) => CY + Math.sqrt(Math.max(0, RI * RI - x * x)), mid: P3 = [CX, CY, -30];
  b.style = 4; for (let i = 0; i < 24; i++) { const x0 = -19.3 + (38.6 * i) / 24, x1 = x0 + 38.6 / 24, uv = (x: number, y: number): P2 => [x + 19.3, y - 13.4]; b.face([F(x0, 13.4, -20.9), F(x1, 13.4, -20.9), F(x1, over(x1), -20.9), F(x0, over(x0), -20.9)], DARKGLASS, mid, { uv: [uv(x0, 13.4), uv(x1, 13.4), uv(x1, over(x1)), uv(x0, over(x0))], w: 38.6, h: 24 }); } b.style = 13;
  for (let i = 0; i < N; i++) { const a = -lim * 1.02 + (2.04 * lim * i) / N, q = a + (2.04 * lim) / N, e = 0.0011, up = (f: number): P3 => { const p = hood(RI, (a + q) / 2, -18); return [CX + (p[0] - CX) * f, CY + (p[1] - CY) * f, -30]; };
    w.wash = [0.03, 0.3, 0.22]; w.face([hood(RI, a, -20.9), hood(RI, q, -20.9), hood(RI + 0.35, q - e, -17.6), hood(RI + 0.35, a + e, -17.6)], 0xb2b4ad, up(1.6)); { const g_ = 0.12 + 0.5 * Math.abs((a + q) / 2 / lim) ** 1.5; w.wash = [g_ * 0.1, g_ * 0.95, g_ * 0.72]; }; w.face([hood(RI + 0.38, a + e, -17.6), hood(RI + 0.38, q - e, -17.6), hood(RO - 0.5, q - e, -16.2), hood(RO - 0.5, a + e, -16.2)], 0xb9bab2, [CX, CY, -40]);
    w.wash = [0.07, 0.62, 0.47]; w.face([hood(RO - 0.5, a, -16.1), hood(RO - 0.5, q, -16.1), hood(RO, q, -16.2), hood(RO, a, -16.2)], 0xc9cac3, [CX, CY, -40]); w.wash = [0.006, 0.05, 0.038]; w.face([hood(RO, a, -16.2), hood(RO, q, -16.2), hood(RO, q, -52), hood(RO, a, -52)], 0x9da19d, mid); w.wash = NONE; if (i % 2 === 0) m.bar(hood(RO + 0.05, a, -16.4), hood(RO + 0.05, a, -52), 0.12, 0.1, 0x8a908c);
    g.tube(hood(RO + 0.12, a, -16.3), hood(RO + 0.12, q, -16.3), 0.07, 0.07, 5, 0x4dffd0); g.tube(hood(RI + 0.1, a, -17.8), hood(RI + 0.1, q, -17.8), 0.05, 0.05, 5, 0x4dffd0); }
  for (let i = 0; i < 3; i++) m.tube([CX, CY + RO + 0.1, -18 - i * 1.2], [CX, CY + RO + 1.8, -18 - i * 1.2], 0.06, 0.06, 5, 0x3c4144); m.box(2.6, 0.12, 3, CX, CY + RO + 1.8, -19.2, 0x3c4144);
  // the larger arch behind, over the rest of the building
  for (let i = 0; i < 30; i++) { const a = -lim + (2 * lim * i) / 30, q = a + (2 * lim) / 30, up = 9.4, h2 = (r: number, x: number, z: number): P3 => { const p = hood(r, x, z); return [p[0], p[1] + up, z]; }; w.wash = [1.1, 0.05, 0.02]; w.face([h2(RI + 0.6, a, -50), h2(RI + 0.6, q, -50), h2(RO, q, -49), h2(RO, a, -49)], 0xbcbdb5, [CX, CY, -80]); g.tube(h2(RO + 0.12, a, -49), h2(RO + 0.12, q, -49), 0.07, 0.07, 5, 0xff2a1c); w.wash = NONE; w.face([h2(RO, a, -49), h2(RO, q, -49), h2(RO, q, -119), h2(RO, a, -119)], 0x9da19d, [CX, CY, -80]); }
  b.box(38.6, 16, 1, CX, 26, -51.5, 0x3c4448); for (const s of [-1, 1]) { w.box(0.5, 31, 66, CX + s * 19.4, 22, -86, GRAN).box(13.6, 31, 36, CX + s * 26.6, 22, -79, 0xb9ab93).box(13.6, 22, 14, CX + s * 26.6, 18, -119, 0xb9ab93); w.box(15.6, 42, 14, CX + s * 27, 28, -103, GRAN); for (let y = 12; y < 36; y += 3.7) for (let z = -65; z > -94; z -= 3.6) b.box(0.12, 2.2, 2.2, CX + s * 33.42, y, z, 0x22282c); }

  // paired white rods: nested Vs across the glass, tied to paired cross bars, with a boss where they meet
  m.wash = NONE; w.wash = MINT; const rods = w; for (let k = -6; k < 5; k++) for (const d of [0, 1.4]) { const a = 30.8 - k * 0 - (4 - k) * 5.2 - d + 0; for (const s of [-1, 1]) { let x0 = 0, x1 = 19.2; if (a < 13.8) x0 = 13.8 - a; while (x1 > x0 && a + x1 > over(x1) - 0.3) x1 -= 0.15; if (x1 - x0 > 1 && a > -14) rods.tube(F(s * x0, a + x0, -19.7), F(s * x1, a + x1, -19.7), 0.085, 0.085, 6, STEEL); } }
  for (const y of [14.6, 15.9, 19.8, 21.1, 25, 26.3, 30.2, 31.5]) { let x = 19.2; while (over(x) < y + 0.2) x -= 0.1; rods.tube(F(-x, y, -19.9), F(x, y, -19.9), 0.08, 0.08, 6, STEEL); for (let q = -18; q <= 18; q += 3) if (Math.abs(q) < x) rods.tube(F(q, y, -20.8), F(q, y, -19.6), 0.05, 0.05, 4, STEEL); } w.wash = NONE;
  // the round glazed bay under its copper cornice, on a white grid
  const drum = (r: number, a: number, y: number): P3 => [CX + Math.sin(a) * r, y, -19.6 + Math.cos(a) * r], M = 20; w.wash = [0.03, 0.18, 0.13];
  for (let i = 0; i < M; i++) { const a = -1.75 + (3.5 * i) / M, q = a + 3.5 / M, c: P3 = [CX, 19, -19.6], wd = (6.5 * 3.5) / M; b.style = 4; b.face([drum(6.4, a, 17.9), drum(6.4, q, 17.9), drum(6.4, q, 22.4), drum(6.4, a, 22.4)], 0x6d8f90, c, { uv: [[i * wd, 0], [(i + 1) * wd, 0], [(i + 1) * wd, 4.5], [i * wd, 4.5]], w: wd * M, h: 4.5 }); b.style = 13;
    m.bar(drum(6.5, a, 17.9), drum(6.5, a, 22.4), 0.1, 0.1, COPPER).bar(drum(6.5, a, 21.4), drum(6.5, q, 21.4), 0.09, 0.1, COPPER); w.face([drum(6.7, a, 22.4), drum(6.7, q, 22.4), drum(6.9, q, 23.5), drum(6.9, a, 23.5)], COPPER, c); w.face([drum(6.9, a, 23.5), drum(6.9, q, 23.5), drum(0, q, 23.6), drum(0, a, 23.6)], COPPER, [CX, 0, -19.6]); for (const h of [24, 24.5, 24.9]) m.bar(drum(7.1 + (h - 24) * 0.4, a, h), drum(7.1 + (h - 24) * 0.4, q, h), 0.07, 0.07, COPPER); m.bar(drum(6.9, a, 23.5), drum(7.5, a, 24.9), 0.09, 0.07, COPPER);
    for (const y of [14.1, 15, 16, 17, 17.8]) w.bar(drum(7.2, a, y), drum(7.2, q, y), 0.24, 0.2, 0xd9dad3); w.bar(drum(7.2, a, 14), drum(7.2, a, 17.8), 0.24, 0.2, 0xd9dad3); b.face([drum(6.8, a, 14), drum(6.8, q, 14), drum(6.8, q, 17.8), drum(6.8, a, 17.8)], 0x15191b, c); }
  w.wash = NONE;

  // ---- the hall under it all: closed sides, low dark ceiling with beams, columns on the platforms, warm lamps going back to a bright concourse
  const back = -112, hall = 0x57503f; b.style = 3; b.face([[-37.8, 6.3, 0], [37.8, 6.3, 0], [37.8, 6.3, back], [-37.8, 6.3, back]], 0x5e574b, [0, 9, -50]); for (const s of [-1, 1]) b.box(0.5, 16, 112, s * 37.8, -1.6, -56, hall); for (let z = -3; z > back; z -= 7.5) b.box(75.4, 0.3, 0.6, 0, 6.2, z, 0x4a443a);
  const q0: P3 = [73.6, 0, 71], local = (s: number, r: number): P2 => { const p = t.at(s, r); return [(p.x - q0[0]) * 0.655 - (p.z - q0[2]) * 0.756, (p.x - q0[0]) * 0.756 + (p.z - q0[2]) * 0.655]; }, gap = local(2858, 0)[0];
  for (const [x0, x1] of [[-37.6, gap - 18.4], [gap + 18.4, 37.6]] as const) if (x1 > x0) b.box(x1 - x0, 16, 0.4, (x0 + x1) / 2, -1.6, back, 0x7a7063); // the concourse beyond is in strand.ts
  for (let s = 2752; s < 2856; s += 8) for (const r of [-29.5, -11.2, 8.6, 20]) { const [x, z] = local(s, r); if (Math.abs(x) > 35 || z > -4) continue; g.tube([x, 5.5, z], [x, 5.62, z], 0.42, 0.6, 14, 0xffcf96, true); b.tube([x, 5.6, z], [x, 5.74, z], 1.15, 1.2, 18, 0x4a4136); b.tube([x, 5.74, z], [x, 6.4, z], 0.05, 0.05, 6, 0x4a4136); if (Math.round(s / 8) % 2 === 0 && Math.abs(r) > 8.4) b.box(0.55, 11.4, 0.55, x + 1.2, 0.7, z - 3, 0x57504a); }
  b.style = 13;
  return { building: b.build(), metal: m.build(), pale: w.build(), lit: g.build() };
}
/** The Playhouse Theatre at the corner left of the station: cream stucco with stone bands, a rounded corner and a slate roof. Outline from OpenStreetMap, no name boards. */
function playhouse(): BufferGeometry {
  const k = new Kit(2), G = 5.4, ring: P2[] = [[60.9, 101.7], [59.1, 104.3], [54.4, 108.1], [50.5, 109.3], [46.3, 109.2], [43.1, 108.2], [39.9, 106], [20, 89.9], [30.6, 77.8], [49.3, 93], [51.6, 90.2], [56, 93.8], [54.2, 96.1]], out = (f: number): P2[] => offset(outward(ring), f, true).map(([x, z]): P2 => [x, z]);
  k.seed = 3; k.prism(ring, G - 2, G + 17.5, 0xd8cfb8, { windows: true, ground: G, top: null }); k.seed = 0; for (const [y, h, o] of [[4.6, 0.5, 0.35], [10.4, 0.35, 0.25], [15.2, 0.4, 0.3], [17.4, 0.9, 0.75]] as const) k.prism(out(o), G + y, G + y + h, 0xe0d8c4, { bottom: true });
  k.prism(out(0.15), G + 18.3, G + 19.4, 0xd8cfb8, { top: 0x6b6a66 }); k.style = 6; k.prism(out(-3), G + 19, G + 23.5, 0x7b766e); k.style = 11; for (let i = 0; i < 2; i++) for (const y of [8.6, 13.1]) { const p: P2 = [58 - i * 2.5, 105.1 + i * 2]; k.block([p[0] + 0.35, G + y, p[1] + 0.45], [0.86, 0, -0.69], [0, 1.25, 0], [0.05, 0, 0.07], 0x6a2024); }
  return k.build();
}

export const GANTRIES = [-330, 372, 1395, 2672, 705, 1085];
function gantry(aspects: number[]): { solid: BufferGeometry; lit: BufferGeometry } {
  const G = 0x6d7579, D = 0x15171a, p: BufferGeometry[] = [], lit: BufferGeometry[] = [], W = 7.4, y = 8.3;
  for (const s of [-1, 1]) { p.push(box(0.26, y + 1.2, 0.26, s * W, (y + 1.2) / 2 - 0.6, 0, G), box(0.7, 0.5, 0.7, s * W, -0.35, 0, 0x8c8880)); for (let k = 0; k < 14; k++) p.push(bar([s * (W + 0.22), k * 0.6, 0.18], [s * (W + 0.22), k * 0.6, -0.18], 0.025, G)); }
  for (const z of [-0.4, 0.4]) for (const h of [0, 0.75]) p.push(box(W * 2, 0.1, 0.1, 0, y + h, z, G));
  for (let i = 0; i < 16; i++) { const a = -W + (i * W * 2) / 16, b = a + (W * 2) / 16; for (const z of [-0.4, 0.4]) p.push(bar([a, y + (i % 2 ? 0.75 : 0), z], [b, y + (i % 2 ? 0 : 0.75), z], 0.055, G)); p.push(bar([a, y, -0.4], [a, y, 0.4], 0.05, G)); }
  p.push(box(W * 2, 0.03, 0.8, 0, y + 0.08, 0, 0x565d60)); for (const h of [1.3, 1.75]) p.push(box(W * 2, 0.04, 0.04, 0, y + h, -0.42, G)); for (let i = 0; i <= 10; i++) p.push(box(0.04, 1.05, 0.04, -W + (i * W) / 5, y + 1.25, -0.42, G));
  aspects.forEach((c, i) => { const x = (i - 1) * LANE_WIDTH; p.push(box(0.1, 0.5, 0.1, x, y - 0.2, 0.3, G), box(0.46, 1.5, 0.24, x, y - 1.05, 0.42, D), box(0.62, 1.7, 0.03, x, y - 1.05, 0.33, D));
    [0, 1, 2, 3].forEach((k) => { const ly = y - 0.5 - k * 0.36; p.push(tint(new CylinderGeometry(0.15, 0.15, 0.3, 12, 1, true, -Math.PI / 2 - 0.4, Math.PI + 0.8).rotateX(Math.PI / 2).translate(x, ly, 0.68), D)); if (k === (c === 0 ? 3 : c === 1 ? 2 : 1)) lit.push(tint(new CylinderGeometry(0.115, 0.115, 0.03, 14).rotateX(Math.PI / 2).translate(x, ly, 0.56), [0xff2212, 0xffb020, 0x28ffa0][c]!)); }); });
  return { solid: clad(merge(p), STYLE.metal), lit: merge(lit) };
}

export function buildLandmarks2(t: Track, building: Material, lamps: { value: number }): Group {
  const group = new Group(), glow = new MeshBasicNodeMaterial(); glow.colorNode = attribute('color', 'vec3').mul(mix(float(2.2), float(5), lamps as never));
  const add = (g: BufferGeometry, m: Material, into: Group, cast = true, name = '') => { const o = new Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; o.name = name; into.add(o); return o; };
  const f = front(t), e = new Group(), deck = t.at(2752).y, bright = glowMaterial(lamps, 1.1, 3.4); add(f.building, building, e, true, 'charing-cross-stone'); add(f.metal, building, e, false, 'charing-cross-metal'); add(f.pale, washMaterial(lamps, true), e, true, 'charing-cross-pale'); add(f.lit, bright, e, false, 'charing-cross-light');
  // the front edge of the OpenStreetMap outline runs from (98.4, 42.4) to (48.8, 99.6)
  e.position.set(73.6, deck, 71); e.rotation.y = Math.atan2(0.756, 0.655); e.name = 'embankment-place'; group.add(e); add(playhouse(), building, group, true, 'playhouse');
  GANTRIES.forEach((s, i) => { const q = gantry([[2, 0, 1], [0, 2, 2], [1, 2, 0], [2, 0, 0], [0, 2, 1], [2, 1, 0]][i]!), g = new Group(), p = t.at(s); add(q.solid, building, g); add(q.lit, glow, g, false); g.position.set(p.x, p.y, p.z); g.rotation.y = -p.heading; group.add(g); });
  return group;
}
