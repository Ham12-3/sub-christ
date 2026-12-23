// The Southbank winter market: stalls of six kinds in a loose row with their backs to the river, no two dressed the same, and the walk they stand on.
import type { StageData } from './data.ts';
import { dice, type Paint, type Pen, type P3 } from './southbank-kit.ts';

type Dice = () => number;
const pick = <T>(r: Dice, a: readonly T[]): T => a[Math.floor(r() * a.length) % a.length]!;
const GOODS = [0xb3281e, 0xd8a43a, 0x2f6b3c, 0xe8dfcf, 0x7a4a2a, 0xc8602a, 0x3c5a86, 0x8c2a4a], ICE = 0xbfd4ff, WARM = 0xffb45e, WHITE = 0xffe9cc;
const FELT = { rough: 0.95, wear: 0.6 };

/** Shelves of small bright things under a lamp. */
function goods(k: Pen, r: Dice, w: number, y0: number, y1: number, v: number, power: number): void {
  for (let y = y0; y < y1; y += 0.38) { k.box(-w, y - 0.04, v, w, y, v + 0.3, 0x6a4a2c); for (let u = -w + 0.08; u < w - 0.2; u += 0.13 + r() * 0.2) { const s = 0.09 + r() * 0.13, c = pick(r, GOODS); k.box(u, y, v + 0.04, u + s, y + 0.12 + r() * 0.2, v + 0.24, c, { glow: c, power: power * (0.5 + r()) }); } }
}
/** Name board without a name: painted panel, border, a few strokes that read as writing from the walk. */
function board(k: Pen, r: Dice, u0: number, u1: number, y0: number, y1: number, v: number, col: number, ink: number): void {
  k.quad([u0, y0, v], [u1, y0, v], [u1, y1, v], [u0, y1, v], col, { glow: col, power: 0.35 }); const h = y1 - y0; for (let u = u0 + 0.2; u < u1 - 0.25; u += 0.14 + (r() < 0.2 ? 0.2 : 0)) k.quad([u, y0 + h * 0.3, v + 0.02], [u + 0.08, y0 + h * 0.3, v + 0.02], [u + 0.08, y0 + h * (0.55 + r() * 0.2), v + 0.02], [u, y0 + h * (0.55 + r() * 0.2), v + 0.02], ink, { glow: ink, power: 0.7 });
}
const menu = (k: Pen, r: Dice, u: number, v: number): void => { k.quad([u - 0.32, 0, v + 0.18], [u + 0.32, 0, v + 0.18], [u + 0.3, 1.05, v], [u - 0.3, 1.05, v], 0x17191a); for (let y = 0.35; y < 0.98; y += 0.12) { const w = 0.1 + r() * 0.14, d = v + 0.2 - y * 0.17; k.quad([u - 0.24, y, d + 0.01], [u - 0.24 + w * 2, y, d + 0.01], [u - 0.24 + w * 2, y + 0.04, d], [u - 0.24, y + 0.04, d], 0xe8e2d4, { glow: 0xffffff, power: 0.25 }); } };
/** Someone serving, seen from the chest up behind the counter. */
const keeper = (k: Pen, r: Dice, u: number, v: number): void => { const c = pick(r, [0xb01e1e, 0x2a3a34, 0x3b2a22, 0x223044]); k.box(u - 0.22, 0.6, v - 0.12, u + 0.22, 1.45, v + 0.12, c, { glow: c, power: 0.25 }); k.egg([u, 1.62, v], [0.1, 0.13, 0.11], 0xb98a6c, { glow: 0xc98a5c, power: 0.2 }, 6, 4); k.egg([u, 1.7, v], [0.12, 0.09, 0.12], pick(r, [0xb01e1e, 0x2a2420, 0xe0dcd0]), {}, 6, 3); };

function net(k: Pen, a: P3, b: P3, c: P3, d: P3, nu: number, nv: number, glow: number): void { // net of lights over a roof slope, corners in order
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const f = (i + (j % 2) * 0.5) / (nu + 0.5), g = j / nv, p = [0, 1, 2].map((n) => (a[n]! * (1 - f) + b[n]! * f) * (1 - g) + (d[n]! * (1 - f) + c[n]! * f) * g + (n === 1 ? 0.07 : 0)); k.bulb(p[0]!, p[1]!, p[2]!, 0.045, glow, 7); }
}

/** Gable to the walk. `skin` 0: round logs, 1: upright painted stripes, 2: plain red boards. The front is +v. */
function cabin(k: Pen, r: Dice, skin: number): void {
  const w = 1.5 + r() * 0.6, d = 1.25, eave = 2.15 + r() * 0.2, top = eave + 0.75 + r() * 0.35, wood = skin === 2 ? 0x7c2018 : 0x8a6238, light = pick(r, [ICE, WARM, WHITE, 0x5a7cff]), inside = pick(r, [0xff2a18, 0xff7a2a, 0xffa050, 0xffb45e]), hot: Paint = { glow: inside, power: 0.95 };
  const stripes = [0xc8a43a, 0x2f7f8c, 0xb83a5a, 0xd8d0bc, 0x3a6a3c, 0x5a4a8c];
  if (skin === 1) for (const s of [-1, 1]) for (let v = -d; v < d - 0.05; v += 0.25) k.quad([s * w, 0, v], [s * w, 0, v + 0.25], [s * w, eave, v + 0.25], [s * w, eave, v], stripes[Math.floor(r() * 6)]!, { rough: 0.7 });
  else for (const s of [-1, 1]) for (let y = 0; y < eave; y += 0.2) { k.quad([s * w, y, -d], [s * w, y, d], [s * (w + 0.06), y + 0.1, d], [s * (w + 0.06), y + 0.1, -d], wood, FELT); k.quad([s * (w + 0.06), y + 0.1, -d], [s * (w + 0.06), y + 0.1, d], [s * w, y + 0.2, d], [s * w, y + 0.2, -d], wood, FELT); }
  k.quad([-w, 0, -d], [w, 0, -d], [w, eave, -d], [-w, eave, -d], wood, FELT); k.tri([-w, eave, -d], [w, eave, -d], [0, top, -d], wood, FELT);
  // the lit inside: back wall, sides, ceiling, shelves, a lamp
  k.quad([-w, 0.9, -d + 0.4], [w, 0.9, -d + 0.4], [w, eave, -d + 0.4], [-w, eave, -d + 0.4], 0x9a6a40, hot, [0.6, 0.6, 1.2, 1.2]); for (const s of [-1, 1]) k.quad([s * (w - 0.04), 0.9, -d + 0.4], [s * (w - 0.04), 0.9, d], [s * (w - 0.04), eave, d], [s * (w - 0.04), eave, -d + 0.4], 0x9a6a40, { ...hot, power: 0.7 }); k.quad([-w, eave, -d], [w, eave, -d], [w, eave, d], [-w, eave, d], 0x7a5230, { ...hot, power: 0.5 });
  goods(k, r, w - 0.12, 1.05, eave - 0.2, -d + 0.42, 0.9); for (const u of [-w * 0.5, w * 0.5]) k.bulb(u, eave - 0.16, 0.5, 0.09, 0xffd9a0, 16); if (r() < 0.8) keeper(k, r, (r() - 0.5) * w, -0.1); if (r() < 0.35) keeper(k, r, w * 0.6, -0.2);
  // counter with cut-out panel, things on it, name board in the gable, posts
  const panel = pick(r, [0xc9b083, 0x8c2018, 0x2f4a38, 0xb8a888]); k.box(-w, 0, d - 0.12, w, 0.92, d, panel, { rough: 0.8, glow: inside, power: 0.05 }); for (let u = -w + 0.3; u < w - 0.1; u += 0.5) { k.quad([u - 0.13, 0.2, d + 0.01], [u + 0.13, 0.2, d + 0.01], [u + 0.02, 0.7, d + 0.01], [u - 0.02, 0.7, d + 0.01], panel === 0xc9b083 ? 0x5a4020 : 0xd8c8a0); } k.box(-w - 0.05, 0.92, d - 0.5, w + 0.05, 0.98, d + 0.12, 0x5e4428); for (let u = -w + 0.15; u < w - 0.2; u += 0.24 + r() * 0.25) { const c = pick(r, GOODS), h = 0.08 + r() * 0.2; k.box(u, 0.98, d - 0.4, u + 0.2, 0.98 + h, d - 0.1, c, { glow: c, power: 0.5 }); }
  k.tri([-w, eave, d], [w, eave, d], [0, top, d], wood, FELT); board(k, r, -w * 0.62, w * 0.62, eave - 0.05, eave + 0.36, d + 0.06, pick(r, [0x8c1c16, 0x1e3a2c, 0x3a2a1c, 0xb8862a]), 0xffe8c0); for (const s of [-1, 1]) k.box(s * w - 0.06, 0, d - 0.06, s * w + 0.06, eave, d + 0.06, 0x5a4024);
  for (let i = 0, n = 5 + Math.floor(r() * 6); i < n; i++) { const u = -w + ((i + 0.5) * 2 * w) / n, c = pick(r, GOODS); k.egg([u, eave - 0.3 - r() * 0.15, d - 0.05], [0.07, 0.09, 0.07], c, { glow: c, power: 0.6 }, 5, 3); } // things hanging in the opening
  const O = 0.35, F = d + 0.45, roof = pick(r, [0x33302d, 0x2c2e30, 0x3a332c]); for (const s of [-1, 1]) { const e: P3 = [s * (w + O), eave - 0.18, F], f: P3 = [s * (w + O), eave - 0.18, -d - 0.2], g: P3 = [0, top + 0.08, -d - 0.2], h: P3 = [0, top + 0.08, F]; k.quad(e, f, g, h, roof, FELT); k.rod(e, h, 0.06, 0xb89a68, {}, 4); k.string([[e[0], e[1] + 0.02, F + 0.06], [0, top + 0.12, F + 0.06]], 0, 0.17, 0.05, light, 8); if (r() < 0.6) net(k, e, f, g, h, 8, 5, light); else k.string([e, f], 0, 0.25, 0.045, light, 7); }
  if (r() < 0.55) menu(k, r, w * 0.7, d + 0.5); if (r() < 0.3) { k.lathe(-w - 0.5, d - 0.2, [[0.26, 0], [0.32, 0.4], [0.26, 0.8], [0, 0.8]], 0x5a3a20, {}, 8); k.lathe(-w - 0.5, d - 0.2, [[0.42, 0.8], [0.03, 2]], 0x1f3a22, {}, 7); for (let i = 0; i < 12; i++) k.bulb(-w - 0.5 + Math.cos(i * 2.4) * 0.36 * (1 - i / 14), 0.9 + i * 0.085, d - 0.2 + Math.sin(i * 2.4) * 0.36 * (1 - i / 14), 0.035, WARM, 8); }
}
/** Food stand under a striped awning: open front, hot plates, bright strip under the edge. */
function grill(k: Pen, r: Dice): void {
  const w = 2 + r() * 0.8, A = pick(r, [0xb01c18, 0x1f5a3c, 0xc8862a, 0x274a78]), B = 0xe6dfd0, n = Math.round((w * 2) / 0.4); k.box(-w, 0, -1.1, w, 2.5, -1, 0x4a3426); k.quad([-w, 0.9, -0.98], [w, 0.9, -0.98], [w, 2.5, -0.98], [-w, 2.5, -0.98], 0xa8763c, { glow: 0xffb060, power: 1.05 }); goods(k, r, w - 0.2, 1.3, 2.1, -0.95, 0.7);
  for (let i = 0; i < n; i++) { const u0 = -w - 0.15 + (i * (2 * w + 0.3)) / n, u1 = u0 + (2 * w + 0.3) / n, c = i % 2 ? B : A; k.quad([u0, 2.95, -1.2], [u1, 2.95, -1.2], [u1, 2.35, 1.5], [u0, 2.35, 1.5], c, { rough: 0.8, glow: c, power: 0.22 }); k.quad([u0, 2.35, 1.5], [u1, 2.35, 1.5], [u1, 2.08, 1.52], [u0, 2.08, 1.52], c, { rough: 0.8, glow: c, power: 0.3 }); }
  k.box(-w, 0, 0.55, w, 0.95, 0.95, pick(r, [0x2a2622, 0x6a1c16, 0x3c2c1e])); board(k, r, -w + 0.2, w - 0.2, 0.25, 0.75, 0.97, 0x2a1c14, 0xffc060); k.box(-w - 0.05, 0.95, 0.4, w + 0.05, 1, 1.05, 0x8d8f90, { metal: 0.7, rough: 0.3 });
  for (let u = -w + 0.5; u < w - 0.3; u += 0.95) { k.lathe(u, 0.65, [[0.36, 1], [0.4, 1.12], [0.33, 1.12]], 0x1a1a1a, { metal: 0.5, rough: 0.4 }, 9); k.slab(Array.from({ length: 8 }, (_, i) => [u + Math.cos(i * 0.785) * 0.33, 0.65 + Math.sin(i * 0.785) * 0.33]), 1.1, pick(r, [0xb8782c, 0x9a4a20, 0xc8a040]), { glow: 0xff9030, power: 0.6 }); }
  for (const u of [-w * 0.7, 0, w * 0.7]) { k.bulb(u, 2.2, 0.3, 0.11, 0xffd9a0, 18); } keeper(k, r, -w * 0.4, 0); keeper(k, r, w * 0.45, -0.1); for (const s of [-1, 1]) for (const v of [-1.1, 1.4]) k.rod([s * w, 0, v], [s * w, 2.6, v], 0.045, 0x9a9d9e, { metal: 0.6 }); k.string([[-w - 0.15, 2.05, 1.55], [w + 0.15, 2.05, 1.55]], 0.05, 0.22, 0.055, pick(r, [WARM, WHITE]), 9); menu(k, r, -w - 0.5, 1.2); if (r() < 0.5) menu(k, r, w + 0.5, 1.1);
}
/** White peaked canvas, glowing from within. */
function tent(k: Pen, r: Dice): void {
  const w = 1.6, c = 0xe9e2d4, g = pick(r, [0xffc888, 0xffb060, 0xffd9b0]), q: [number, number][] = [[-w, -w], [w, -w], [w, w], [-w, w]]; q.forEach((a, i) => { const b = q[(i + 1) % 4]!, m = (p: [number, number], f: number, y: number): P3 => [p[0] * f, y, p[1] * f]; k.quad(m(a, 1.06, 2.35), m(b, 1.06, 2.35), m(b, 0.45, 3), m(a, 0.45, 3), c, { glow: g, power: 0.5 }, [1, 1, 0.5, 0.5]); k.tri(m(a, 0.45, 3), m(b, 0.45, 3), [0, 4.1, 0], c, { glow: g, power: 0.25 }); k.quad(m(a, 1.06, 2.35), m(b, 1.06, 2.35), m(b, 1.07, 2.08), m(a, 1.07, 2.08), c, { glow: g, power: 0.55 }); if (i !== 2) k.quad(m(a, 1, 0), m(b, 1, 0), m(b, 1, 2.35), m(a, 1, 2.35), c, { glow: g, power: 0.55 }, [0.5, 0.5, 1.2, 1.2]); k.rod([a[0], 0, a[1]], [a[0], 2.35, a[1]], 0.04, 0xb8bbbb); });
  k.box(-w, 0, w - 0.5, w, 0.88, w - 0.05, pick(r, [0x7a1c18, 0x24463a, 0x26324a]), { glow: g, power: 0.06 }); goods(k, r, w - 0.2, 1.05, 2, -w + 0.1, 1); for (let u = -w + 0.1; u < w - 0.2; u += 0.3) { const e = pick(r, GOODS); k.box(u, 0.88, w - 0.45, u + 0.22, 1.02 + r() * 0.2, w - 0.12, e, { glow: e, power: 0.6 }); } keeper(k, r, 0.3, 0.3); k.bulb(0, 2.3, 0, 0.13, 0xffe2b8, 18); k.string([[-w * 1.07, 2.06, w * 1.08], [w * 1.07, 2.06, w * 1.08]], 0.04, 0.2, 0.05, WHITE, 8);
}
/** Drinks bar: long, with a festoon frame, barrels and tall tables with people's cups. */
function bar(k: Pen, r: Dice): void {
  const w = 3.1; k.box(-w, 0, -1.2, w, 2.7, -1.1, 0x3a2618); k.quad([-w, 0.95, -1.08], [w, 0.95, -1.08], [w, 2.7, -1.08], [-w, 2.7, -1.08], 0x7a4a24, { glow: 0xff8a30, power: 0.85 }); for (let y = 1.3; y < 2.3; y += 0.42) { k.box(-w + 0.2, y, -1.05, w - 0.2, y + 0.04, -0.8, 0x4a2e18); for (let u = -w + 0.3; u < w - 0.3; u += 0.12) if (r() < 0.8) { const c = pick(r, [0x5a8a4a, 0xc89038, 0x8a2a1c, 0xd8d0b8, 0x3a5a6a]); k.box(u, y + 0.04, -1, u + 0.07, y + 0.3, -0.92, c, { glow: c, power: 0.9 }); } }
  for (let u = -w; u < w; u += 0.31) k.box(u + 0.01, 0, 0.3, u + 0.3, 1.02, 0.4, 0x6a4526, FELT); k.box(-w - 0.1, 1.02, 0.1, w + 0.1, 1.08, 0.6, 0x8a5c30, { rough: 0.4 }); board(k, r, -1.7, 1.7, 2.75, 3.25, 0.62, 0x4a1410, 0xffd080); for (const u of [-1.8, 0.2, 1.9]) keeper(k, r, u, -0.3); k.box(-w - 0.3, 2.7, -1.4, w + 0.3, 2.82, 0.6, 0x2e2a27, FELT);
  for (const s of [-1, 1]) { k.rod([s * (w + 0.2), 0, 3.4], [s * (w + 0.2), 3.1, 3.4], 0.06, 0x4a3220); k.string([[s * (w + 0.2), 3.05, 3.4], [s * (w + 0.2), 3, 0.6]], 0.3, 0.35, 0.07, WARM, 12); } for (const v of [0.62, 2, 3.4]) k.string([[-w - 0.2, 3.05, v], [w + 0.2, 3.05, v]], 0.32, 0.36, 0.07, WARM, 12);
  for (const [u, v] of [[-2, 2.3], [0.2, 2.9], [2.1, 2.1]] as const) { k.lathe(u, v, [[0.28, 0], [0.36, 0.45], [0.28, 0.95], [0, 0.95]], 0x5e3c20, {}, 9); k.lathe(u, v, [[0.45, 0.98], [0.45, 1.02], [0, 1.02]], 0x7a542e, {}, 10); for (let i = 0; i < 3; i++) k.box(u - 0.2 + i * 0.16, 1.02, v - 0.1 + (i % 2) * 0.18, u - 0.12 + i * 0.16, 1.14, v - 0.02 + (i % 2) * 0.18, 0xe8e0d0, { glow: 0xffd0a0, power: 0.4 }); }
}

export interface Stand { x: number; y: number; z: number; ry: number }
/** Where stalls stand along the walk. Uneven gaps, small turns, none in front of the pier, the bridge piers or the Eye's ramps. */
export function stands(d: StageData, near: { x: number; z: number }[]): (Stand & { kind: number })[] {
  const e = d.landmarks['london-eye']!, r = dice(77), out: (Stand & { kind: number })[] = [], q = d.quay; let skip = 0;
  for (let i = 1; i < q.length; i++) {
    const a = q[i - 1]!, b = q[i]!, L = Math.hypot(b[0] - a[0], b[2] - a[2]); if (L > 30 || L < 8 || b[0] < 300 || b[2] < 55 || b[2] > 452 || Math.hypot(b[0] - e.x, b[2] - e.z) > 470) continue;
    let t = r() * 2; while (t < L) { const kind = [0, 0, 1, 2, 3, 0, 4, 5, 1, 3][Math.floor(r() * 10)]!, w = [4.6, 4.6, 4.6, 6, 4, 7.4][kind]!; if (skip-- <= 0) { const f = (t + w / 2) / L, x = a[0] + (b[0] - a[0]) * f, z = a[2] + (b[2] - a[2]) * f, y = a[1] + (b[1] - a[1]) * Math.min(1, f), nx = b[3], nz = b[4], flip = b[2] < 215 && r() < 0.68, o = flip ? 9.4 + r() * 1.4 : 7.2 + r() * 1.2; if (!near.some((n) => Math.hypot(n.x - x, n.z - z) < 21)) out.push({ x: x + nx * o, y: y - 0.05, z: z + nz * o, ry: (Math.atan2(nz, nx) * 180) / Math.PI - 90 + (flip ? 180 : 0) + (r() - 0.5) * 9, kind }); if (r() < 0.22) skip = 1; } t += w + 0.4 + r() * r() * 5; }
  }
  return out;
}
export function market(k: Pen, list: (Stand & { kind: number })[]): void {
  list.forEach((s, i) => { const r = dice(200 + i * 13); k.frame(s.x, s.y, s.z, s.ry); if (s.kind < 3) cabin(k, r, s.kind); else if (s.kind === 3) grill(k, r); else if (s.kind === 4) tent(k, r); else bar(k, r); });
}
/** A small galloper roundabout, lit all over. */
export function carousel(k: Pen, x: number, y: number, z: number): void {
  k.frame(x, y, z, 12); const A = 0xa51c1a, B = 0xf0e4c8, n = 24; k.lathe(0, 0, [[5.6, 0], [5.6, 0.5], [0, 0.5]], 0x6a1a16, { glow: WARM, power: 0.15 }, n);
  for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832, b = ((i + 1) / n) * 6.2832, p = (t: number, r: number, h: number): P3 => [Math.cos(t) * r, h, Math.sin(t) * r], c = i % 2 ? A : B; k.quad(p(a, 5.9, 4.2), p(b, 5.9, 4.2), p(b, 0.6, 6.7), p(a, 0.6, 6.7), c, { glow: c, power: 0.35 }); k.quad(p(a, 5.9, 4.2), p(b, 5.9, 4.2), p(b, 5.9, 3.5), p(a, 5.9, 3.5), i % 2 ? 0xd8a838 : B, { glow: WARM, power: 0.8 }); k.quad(p(a, 5.8, 4.1), p(b, 5.8, 4.1), p(b, 1, 4.1), p(a, 1, 4.1), 0xc8a878, { glow: WARM, power: 0.9 }); k.quad(p(a, 1.3, 0.5), p(b, 1.3, 0.5), p(b, 1.3, 4.1), p(a, 1.3, 4.1), i % 2 ? 0xd8c088 : 0x9a3a2a, { glow: WARM, power: 0.9 }); for (const h of [3.45, 4.25]) for (const t of [a, (a + b) / 2]) k.bulb(...p(t, 5.96, h), 0.08, WARM, 12); }
  for (let i = 0; i < 14; i++) { const t = (i / 14) * 6.2832, r = i % 2 ? 4.7 : 3.4, h = 1.2 + Math.sin(i * 2.1) * 0.25, c = [0xe8e0d0, 0x5a4030, 0xc8b898][i % 3]!, o = { glow: WARM, power: 0.25 }, u = Math.cos(t) * r, v = Math.sin(t) * r, f: P3 = [-Math.sin(t), 0, Math.cos(t)]; k.rod([u, 0.5, v], [u, 4.1, v], 0.035, 0xd8b050, { ...o, metal: 0.6 }); k.egg([u, h, v], [0.34, 0.26, 0.34], c, o, 7, 4); k.rod([u + f[0] * 0.3, h + 0.1, v + f[2] * 0.3], [u + f[0] * 0.7, h + 0.75, v + f[2] * 0.7], 0.14, c, o, 5, 0.09); for (const s of [-0.3, 0.3]) k.rod([u + f[0] * s, h - 0.1, v + f[2] * s], [u + f[0] * s * 1.8, h - 0.75, v + f[2] * s * 1.8], 0.06, c, o); }
  k.lathe(0, 0, [[0.7, 6.6], [0.5, 7.4], [0.05, 8.2]], 0xd8a838, { glow: WARM, power: 0.5 }, 10);
}
