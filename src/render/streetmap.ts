// A picture of the streets round Charing Cross seen from above: red = tarmac, green = painted lines, blue = how yellow the paint is. The ground material reads it, so lines and kerbs follow the ground exactly.
// Road positions are read off the gaps between OpenStreetMap building outlines; the lines painted on them are typical of London, not surveyed.
import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter, NoColorSpace } from 'three/webgpu';
import type { Track } from '../world/track.ts';

export type XZ = [number, number];
export const AREA = { x: -235, z: -205, w: 290, h: 235 };
/** Street face of the station hotel: a point on it and the direction out of it. */
export const HOTEL = { x: -62.4, z: -50.6, dx: -0.79, dz: -0.613 };
export interface Road { line: XZ[]; width: number }
export function roads(t: Track): Record<'strand' | 'duncannon' | 'place' | 'taxi', Road> {
  const d: XZ[] = [[-104, -73.5]]; for (let s = 2984; s <= 3066; s += 6) { const p = t.at(s); d.push([p.x, p.z]); } d.push([-206, -76]);
  return {
    strand: { line: [[62, -206], [-20, -141], [-60, -108.5], [-94, -78], [-121, -52], [-145, -26], [-172, 4], [-190, 24]], width: 14.5 },
    duncannon: { line: d, width: 12.6 },
    place: { line: [[-211, -206], [-212.5, -130], [-212, -92], [-207.5, -62], [-203.5, -28], [-203, -4], [-192, 24]], width: 10 },
    taxi: { line: [[-36, -95], [-50, -82], [-66.5, -61.5], [-83, -41], [-97, -45], [-112, -58]], width: 6.4 },
  };
}
/** Rounded path along a road, `off` metres to its right. */
export function along(line: XZ[], off = 0, step = 1): XZ[] {
  const out: XZ[] = [], n = line.length, at = (i: number, k: 0 | 1) => line[Math.max(0, Math.min(n - 1, i))]![k];
  for (let i = 0; i + 1 < n; i++) { const m = Math.max(2, Math.ceil(Math.hypot(at(i + 1, 0) - at(i, 0), at(i + 1, 1) - at(i, 1)) / step)); for (let j = 0; j < m; j++) { const f = j / m, c = (k: 0 | 1) => at(i, k) + 0.5 * f * (at(i + 1, k) - at(i - 1, k) + f * (2 * at(i - 1, k) - 5 * at(i, k) + 4 * at(i + 1, k) - at(i + 2, k) + f * (3 * (at(i, k) - at(i + 1, k)) + at(i + 2, k) - at(i - 1, k)))); out.push([c(0), c(1)]); } }
  out.push(line[n - 1]!); if (!off) return out;
  return out.map((p, i) => { const a = out[Math.max(0, i - 1)]!, b = out[Math.min(out.length - 1, i + 1)]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[0] - ((b[1] - a[1]) / l) * off, p[1] + ((b[0] - a[0]) / l) * off]; });
}
export const inRoad = (r: Road, x: number, z: number, grow = 0): boolean => along(r.line, 0, 2).some(([a, b]) => Math.hypot(a - x, b - z) < r.width / 2 + grow);

export function streetMap(t: Track): CanvasTexture {
  const k = 15, c = document.createElement('canvas'); c.width = AREA.w * k; c.height = AREA.h * k; const g = c.getContext('2d')!, r = roads(t);
  g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.setTransform(k, 0, 0, k, -AREA.x * k, -AREA.z * k); g.lineJoin = 'round';
  const line = (p: XZ[], w: number, colour: string, dash: number[] = []) => { g.strokeStyle = colour; g.lineWidth = w; g.setLineDash(dash); g.beginPath(); p.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z))); g.stroke(); };
  for (const q of Object.values(r)) line(along(q.line), q.width, '#f00');
  g.globalCompositeOperation = 'lighter'; const W = '#0f0', Y = '#0ff', cut = (p: XZ[], keep: (x: number, z: number) => boolean): XZ[][] => { const o: XZ[][] = [[]]; for (const q of p) if (keep(...q)) o[o.length - 1]!.push(q); else if (o[o.length - 1]!.length) o.push([]); return o.filter((a) => a.length > 1); };
  const clear = (x: number, z: number) => !inRoad(r.duncannon, x, z, 1.2) && !inRoad(r.taxi, x, z, 0.6) && !inRoad(r.place, x, z, 1), open = (x: number, z: number) => !inRoad(r.strand, x, z, 1.2) && !inRoad(r.place, x, z, 1.2);
  for (const [q, keep] of [[r.strand, clear], [r.duncannon, open], [r.place, (x: number, z: number) => !inRoad(r.duncannon, x, z, 1.2) && !inRoad(r.strand, x, z, 1)]] as const) for (const s of [-1, 1]) for (const e of [0.32, 0.56]) for (const p of cut(along(q.line, s * (q.width / 2 - e), 0.5), keep)) line(p, 0.1, Y);
  for (const p of cut(along(r.strand.line), clear)) line(p, 0.13, W, [4, 2]);
  for (const o of [-3.55, 3.55]) for (const p of cut(along(r.strand.line, o), clear)) line(p, 0.1, W, [2, 4]);
  for (const p of cut(along(r.duncannon.line), (x, z) => open(x, z) && !(x < -150 && x > -158) && x > -196)) line(p, 0.2, W, [2, 4]);
  for (const p of cut(along(r.place.line), (x, z) => !inRoad(r.duncannon, x, z, 1))) line(p, 0.11, W, [2, 4]);
  // box junction where Duncannon Street leaves the Strand
  const m: XZ = [-103.5, -73], a = Math.atan2(-26, 27) + Math.PI; g.save(); g.translate(...m); g.rotate(a); g.strokeStyle = Y; g.setLineDash([]); g.lineWidth = 0.2; const w = 6.2, h = 5.6; g.strokeRect(-w, -h, w * 2, h * 2); g.beginPath(); g.rect(-w, -h, w * 2, h * 2); g.clip(); g.lineWidth = 0.13; for (let i = -14; i < 14; i++) { g.beginPath(); g.moveTo(i * 1.75 - 12, -12); g.lineTo(i * 1.75 + 12, 12); g.moveTo(i * 1.75 + 12, -12); g.lineTo(i * 1.75 - 12, 12); g.stroke(); } g.restore();
  // zebra crossing in Duncannon Street with its zigzags, and studded crossings over the Strand
  const z = t.at(3024); g.save(); g.translate(z.x, z.z); g.rotate(z.heading - Math.PI / 2); g.fillStyle = W; for (let i = 0; i < 9; i++) g.fillRect(-1.6, -5.85 + i * 1.33, 3.2, 0.66); for (const s of [-1, 1]) { g.fillRect(s * 2.9 - 0.15, -5.7, 0.3, 11.4); g.lineWidth = 0.1; g.strokeStyle = W; } g.restore();
  for (const [x, zz] of [[-75, -95], [-128, -45]] as const) { const p = along(r.strand.line, 0, 0.5), i = p.reduce((b, q, j) => (Math.hypot(q[0] - x, q[1] - zz) < Math.hypot(p[b]![0] - x, p[b]![1] - zz) ? j : b), 0), q = p[i]!, n = p[i + 1]!, ang = Math.atan2(n[1] - q[1], n[0] - q[0]); g.save(); g.translate(...q); g.rotate(ang); g.fillStyle = W; for (const s of [-1.5, 1.5]) for (let j = 0; j < 28; j++) g.fillRect(s - 0.06, -7 + j * 0.51, 0.12, 0.12); g.fillRect(3, -7, 0.3, 7); g.fillRect(-3.3, 0, 0.3, 7); g.restore(); }
  // words painted on the taxi road and the bus lane
  const word = (text: string, x: number, zz: number, turn: number, size: number, colour: string) => { g.save(); g.translate(x, zz); g.rotate(turn); g.scale(1, 2.1); g.font = `600 ${size}px Arial, sans-serif`; g.textAlign = 'center'; g.fillStyle = colour; g.fillText(text, 0, 0); g.restore(); };
  word('BUS LANE', -47.5, -123.5, 0.89, 1.05, W); word('TAXIS', -57, -73, 0.7, 1, W);
  const x = new CanvasTexture(c); x.flipY = false; x.colorSpace = NoColorSpace; x.minFilter = LinearMipmapLinearFilter; x.magFilter = LinearFilter; x.anisotropy = 16; return x;
}
