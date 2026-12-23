// Waterloo East station, built from the photos in refs/waterloo-east: hipped canopies with boarded edges, banded iron columns, a red-brick building,
// covered white stairs with tilted windows, and a lattice footbridge. Platform edges and roof positions are from OpenStreetMap; heights of details are estimates from photos.
import { BufferAttribute, BufferGeometry, CanvasTexture, CylinderGeometry, Group, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, SphereGeometry, SRGBColorSpace, TorusGeometry, type Material } from 'three/webgpu';
import { float, mix, mx_noise_float, positionWorld, texture, vec3 } from 'three/tsl';
import { MAIN_ONLY } from '../render/layers.ts';
import type { StageData } from './data.ts';
import { clad, STYLE } from './heroes.ts';
import { merge, tint } from './shapes.ts';
import type { Track } from './track.ts';

type P2 = [number, number];
const TOP = 1, EAVE = TOP + 3.75, CREAM = 0xcdbf93, ROOF = 0x54352c, GUTTER = 0x23282e, IRON = 0xa9b1bd, BLUE = 0x232f56, BRICK = 0xa3602f, WHITE = 0xd9dad3, STOCK = 0x7f6a48, DARK = 0x2a2521;
const STYLE_STOCK = 8, STYLE_RED = 1;

/** Collects flat pieces placed by distance along the track, metres to the right, and height above the rails. */
class Kit {
  private pos: number[] = []; private readonly t: Track;
  constructor(t: Track) { this.t = t; }
  p(s: number, r: number, u: number): [number, number, number] { const o = this.t.at(s, r, u); return [o.x, o.y, o.z]; }
  quad(a: number[], b: number[], c: number[], d: number[]): this { this.pos.push(...a, ...b, ...c, ...a, ...c, ...d); return this; }
  /** Sweep a line of points (right, up) along the track. `prof` may change with s, for corrugated sheets and slopes. */
  sweep(a: number, b: number, step: number, prof: (s: number, i: number) => P2[]): this {
    const n = Math.max(1, Math.round((b - a) / step)); let last: [number, number, number][] | null = null;
    for (let i = 0; i <= n; i++) { const s = a + ((b - a) * i) / n, now = prof(s, i).map(([r, u]) => this.p(s, r, u)); if (last) for (let k = 0; k + 1 < now.length; k++) this.quad(last[k]!, now[k]!, now[k + 1]!, last[k + 1]!); last = now; }
    return this;
  }
  /** A box from s0 to s1, r0 to r1, u0 to u1. The ends may sit at different heights, for sloping things. */
  box(s0: number, s1: number, r0: number, r1: number, u0: number, u1: number, rise = 0): this {
    const n = Math.max(1, Math.ceil((s1 - s0) / 6)), f = (s: number) => ((s - s0) / (s1 - s0 || 1)) * rise;
    this.sweep(s0, s1, (s1 - s0) / n, (s) => [[r0, u0 + f(s)], [r0, u1 + f(s)], [r1, u1 + f(s)], [r1, u0 + f(s)], [r0, u0 + f(s)]]);
    for (const s of [s0, s1]) this.quad(this.p(s, r0, u0 + f(s)), this.p(s, r0, u1 + f(s)), this.p(s, r1, u1 + f(s)), this.p(s, r1, u0 + f(s)));
    return this;
  }
  /** A straight bar between two points on the same frame. */
  rod(s0: number, r0: number, u0: number, s1: number, r1: number, u1: number, w: number): this {
    const a = this.p(s0, r0, u0), b = this.p(s1, r1, u1), h = this.t.heading((s0 + s1) / 2), along = [Math.sin(h) * w, 0, -Math.cos(h) * w], side = [Math.cos(h) * w, 0, Math.sin(h) * w], up = [0, w, 0], flat = Math.abs(u1 - u0) < Math.hypot(s1 - s0, r1 - r0), across = Math.abs(r1 - r0) > Math.abs(s1 - s0);
    const e = flat ? up : along, f = across ? along : side, at = (p: number[], i: number, j: number) => p.map((v, k) => v + e[k]! * i * 0.5 + f[k]! * j * 0.5), c = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const;
    for (let k = 0; k < 4; k++) { const [i, j] = c[k]!, [m, n] = c[(k + 1) % 4]!; this.quad(at(a, i, j), at(b, i, j), at(b, m, n), at(a, m, n)); }
    return this;
  }
  done(color: number): BufferGeometry { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3)); return tint(g, color); }
}

/** One picture with every sign, board and poster. Text is set in the system sans-serif; the badge is the project's own bar and star. */
const CELL: Record<string, [number, number, number, number]> = { name: [0, 0, 1024, 150], board: [0, 160, 1024, 220], a: [0, 400, 240, 340], b: [250, 400, 240, 340], c: [500, 400, 240, 340], d: [750, 400, 240, 340], A: [0, 760, 120, 120], B: [130, 760, 120, 120], C: [260, 760, 120, 120], D: [390, 760, 120, 120], line: [520, 760, 500, 120], glass: [0, 900, 400, 120] };
function atlas(): CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d')!, F = '"Gill Sans", "Trebuchet MS", "Segoe UI", sans-serif';
  const star = (cx: number, cy: number, r: number, f: string) => { x.fillStyle = f; x.beginPath(); for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5 - Math.PI / 2, q = i % 2 ? r * 0.42 : r; x.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); } x.fill(); };
  const put = (k: string, bg: string) => { const [a, b, w, h] = CELL[k]!; x.fillStyle = bg; x.fillRect(a, b, w, h); return [a, b, w, h] as const; };
  let [a, b, w, h] = put('name', '#1b2549'); x.fillStyle = '#c33b2f'; x.beginPath(); x.roundRect(a + 40, b + 55, 120, 40, 20); x.fill(); star(a + 100, b + 75, 17, '#fff'); x.fillStyle = '#f2f1ea'; x.textBaseline = 'middle'; x.font = `600 92px ${F}`; x.fillText('Waterloo East', a + 200, b + 80);
  [a, b, w, h] = put('board', '#0c0b0a'); x.fillStyle = '#ff9d1e'; x.font = '500 56px "Menlo", "Consolas", monospace'; ['15:52 Charing Cross  On time', '15:58 Charing Cross  Expected', 'Last trains tonight 20:00'].forEach((s, i) => x.fillText(s, a + 26, b + 44 + i * 66, w - 50));
  const poster = (k: string, bg: string, ink: string, lines: string[], art: () => void) => { [a, b, w, h] = put(k, bg); x.save(); x.beginPath(); x.rect(a, b, w, h); x.clip(); art(); x.restore(); x.fillStyle = ink; x.textAlign = 'center'; lines.forEach((s, i) => { x.font = `${i ? 500 : 700} ${i ? 21 : 34}px ${F}`; x.fillText(s, a + w / 2, b + h - 92 + i * 34, w - 24); }); x.textAlign = 'left'; };
  poster('a', '#123328', '#f3ead2', ['Carols in', 'the Square', 'Every evening from 4 pm'], () => { for (let i = 0; i < 6; i++) { x.fillStyle = i % 2 ? '#1f5a44' : '#26705a'; x.beginPath(); x.moveTo(a + 120, b + 30 + i * 28); x.lineTo(a + 60 - i * 6, b + 92 + i * 26); x.lineTo(a + 180 + i * 6, b + 92 + i * 26); x.fill(); } star(a + 120, b + 30, 17, '#ffd97a'); });
  poster('b', '#a92c25', '#fff3df', ['Mince pies', 'Baked this morning', 'On the concourse'], () => { x.fillStyle = '#d69a4e'; x.beginPath(); x.ellipse(a + 120, b + 125, 82, 52, 0, 0, 7); x.fill(); x.fillStyle = '#f0c789'; x.beginPath(); x.ellipse(a + 120, b + 108, 78, 42, 0, 0, 7); x.fill(); star(a + 120, b + 107, 27, '#b8763a'); });
  poster('c', '#d9d4c6', '#1d2b45', ['Home for', 'Christmas', 'Check your last train'], () => { x.fillStyle = '#28406b'; x.fillRect(a, b, w, 205); x.fillStyle = '#f4f2ea'; x.beginPath(); x.arc(a + 175, b + 62, 27, 0, 7); x.fill(); x.fillStyle = '#17243f'; for (let i = 0; i < 9; i++) x.fillRect(a + i * 28, b + 125 + ((i * 37) % 40), 24, 90); x.fillStyle = '#ffce7a'; for (let i = 0; i < 26; i++) x.fillRect(a + 8 + ((i * 53) % 226), b + 150 + ((i * 29) % 50), 4, 5); });
  poster('d', '#e5b64a', '#3a1d12', ['Warm coats', 'wanted', 'Leave yours at the desk'], () => { x.fillStyle = '#7c2f1f'; x.beginPath(); x.moveTo(a + 85, b + 48); x.lineTo(a + 155, b + 48); x.lineTo(a + 212, b + 110); x.lineTo(a + 184, b + 140); x.lineTo(a + 166, b + 118); x.lineTo(a + 170, b + 212); x.lineTo(a + 70, b + 212); x.lineTo(a + 74, b + 118); x.lineTo(a + 56, b + 140); x.lineTo(a + 28, b + 110); x.fill(); });
  for (const k of 'ABCD') { [a, b, w, h] = put(k, '#1b2549'); x.fillStyle = '#fff'; x.font = `700 92px ${F}`; x.textAlign = 'center'; x.fillText(k, a + w / 2, b + h / 2 + 6); x.textAlign = 'left'; }
  [a, b, w, h] = put('line', '#e8e6dd'); x.fillStyle = '#1b2549'; x.font = `600 44px ${F}`; x.fillText('Way out  →', a + 30, b + 62); put('glass', '#fff0d0');
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t;
}

export function buildWaterloo(d: StageData, t: Track, building: Material, lamps: { value: number }): Group {
  const group = new Group(); group.name = 'waterloo-east'; if (!d.sections?.length) return group;
  // platform edges at s: island (platforms B and C), right (A), far left (D)
  const near = (s: number) => d.sections.reduce((a, b) => (Math.abs(b[0]! - s) < Math.abs(a[0]! - s) ? b : a)), edge = (s: number, want: number): P2 => { const w = (row: number[]): P2 | null => { let best: P2 | null = null, q = 1e9; for (let i = 1; i + 1 < row.length; i += 2) { const m = (row[i]! + row[i + 1]!) / 2; if (Math.abs(m - want) < q) { q = Math.abs(m - want); best = [row[i]!, row[i + 1]!]; } } return q < 5 ? best : null; }, a = near(s - 3), b = near(s + 3), x = w(a), y = w(b); if (!x || !y || a === b) return x ?? y ?? [want - 3, want + 3]; const k = Math.min(1, Math.max(0, (s - a[0]!) / (b[0]! - a[0]!))); return [x[0] + (y[0] - x[0]) * k, x[1] + (y[1] - x[1]) * k]; };
  const brick: BufferGeometry[] = [], red: BufferGeometry[] = [], plain: BufferGeometry[] = [], boards: BufferGeometry[] = [], metal: BufferGeometry[] = [], small: BufferGeometry[] = [], kit = () => new Kit(t);
  const signs: { p: number[]; q: number[] } = { p: [], q: [] };
  /** A picture from the atlas facing across the track or along it. */
  const sign = (k: string, a: number[], b: number[], h: number) => { const [cx, cy, cw, ch] = CELL[k]!, u0 = cx / 1024, u1 = (cx + cw) / 1024, v1 = 1 - cy / 1024, v0 = 1 - (cy + ch) / 1024, [ax, ay, az] = a as [number, number, number], [bx, by, bz] = b as [number, number, number]; signs.p.push(ax, ay, az, bx, by, bz, bx, by + h, bz, ax, ay, az, bx, by + h, bz, ax, ay + h, az); signs.q.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1); };

  function canopy(s0: number, s1: number, want: number, columns: (a: number, b: number) => number[]) {
    const lip = (s: number): P2 => { const [a, b] = edge(s, want); return [a + 0.75, b - 0.75]; }, hip = 4.2, rise = 1.65;
    const ridge = (s: number) => EAVE + rise * Math.min(1, (s - s0) / hip, (s1 - s) / hip), slope = (s: number, i: number, from: 0 | 1): P2[] => { const [a, b] = lip(s), m = (a + b) / 2, w = i % 2 ? 0.06 : 0; return from ? [[m, ridge(s) + w], [b + 0.12, EAVE + 0.02 + w]] : [[a - 0.12, EAVE + 0.02 + w], [m, ridge(s) + w]]; };
    const roof = kit().sweep(s0, s1, 0.17, (s, i) => slope(s, i, 0)).sweep(s0, s1, 0.17, (s, i) => slope(s, i, 1));
    const cream = kit(), gutter = kit(), under = kit();
    for (const k of [0, 1] as const) { cream.sweep(s0, s1, 0.075, (s, i) => { const e = lip(s)[k], o = (k ? 1 : -1) * (i % 2 ? 0.045 : 0); return [[e + o, EAVE - 0.08], [e + o, EAVE - 0.66 - (i % 2 ? 0.05 : 0)]]; }); gutter.sweep(s0, s1, 3, (s) => { const e = lip(s)[k], o = k ? 1 : -1; return [[e, EAVE + 0.06], [e + o * 0.17, EAVE + 0.06], [e + o * 0.17, EAVE - 0.1], [e, EAVE - 0.1], [e, EAVE + 0.06]]; }); }
    for (const s of [s0, s1]) { const [a, b] = lip(s), n = 70; for (let i = 0; i < n; i++) { const x0 = a + ((b - a) * i) / n, x1 = a + ((b - a) * (i + 1)) / n, o = (s === s0 ? -1 : 1) * (i % 2 ? 0.03 : 0); cream.quad(t3(s + o, x0, EAVE - 0.66), t3(s + o, x1, EAVE - 0.66), t3(s + o, x1, EAVE - 0.05), t3(s + o, x0, EAVE - 0.05)); } gutter.box(s - 0.1, s + 0.1, a - 0.1, b + 0.1, EAVE - 0.09, EAVE + 0.07); }
    // underside: dark boards, trusses every 4.5 m, long beams
    under.sweep(s0 + 0.1, s1 - 0.1, 3, (s) => { const [a, b] = lip(s), m = (a + b) / 2, h = ridge(s) - 0.07; return [[a, EAVE - 0.06], [m, h], [b, EAVE - 0.06]]; });
    const truss = kit(); for (let s = s0 + 2.2; s < s1 - 1; s += 4.5) { const [a, b] = lip(s), m = (a + b) / 2, y = EAVE - 0.34, h = ridge(s) - 0.12; truss.rod(s, a, y, s, b, y, 0.11).rod(s, m, y, s, m, h, 0.08); for (const q of [-1, 1]) { const w = (b - a) / 2; truss.rod(s, m + q * w * 0.5, y, s, m, h, 0.07).rod(s, m + q * w * 0.5, y, s, m + q * w * 0.5, y + (h - y) * 0.52, 0.07).rod(s, m + q * w * 0.94, y, s, m + q * w * 0.5, y + (h - y) * 0.52, 0.06); } }
    plain.push(roof.done(ROOF), under.done(DARK)); boards.push(cream.done(CREAM)); metal.push(gutter.done(GUTTER)); small.push(truss.done(0x8d8266));
    for (let s = s0 + 4.4; s < s1 - 2; s += 9) { const [a, b] = edge(s, want); for (const r of columns(a, b)) column(s, r); }
    const long = kit(); for (const i of columns(0, 1).keys()) long.sweep(s0 + 2, s1 - 2, 3, (s) => { const r = columns(...edge(s, want))[i]!; return [[r - 0.09, EAVE - 0.42], [r - 0.09, EAVE - 0.7], [r + 0.09, EAVE - 0.7], [r + 0.09, EAVE - 0.42]]; }); small.push(long.done(0x9b9071));
  }
  const t3 = (s: number, r: number, u: number) => { const o = t.at(s, r, u); return [o.x, o.y, o.z]; };
  const cyl = (s: number, r: number, u: number, r0: number, r1: number, h: number, color: number, n = 12) => { const o = t.at(s, r, u + h / 2); return tint(new CylinderGeometry(r1, r0, h, n).translate(o.x, o.y, o.z), color); };
  function column(s: number, r: number) {
    small.push(cyl(s, r, TOP, 0.25, 0.23, 0.32, IRON, 8), cyl(s, r, TOP + 0.32, 0.19, 0.155, 0.16, IRON, 8), cyl(s, r, TOP + 0.4, 0.125, 0.12, 2.35, IRON, 12), cyl(s, r, TOP + 0.95, 0.133, 0.133, 0.3, BLUE), cyl(s, r, TOP + 1.75, 0.13, 0.13, 0.3, BLUE), cyl(s, r, TOP + 2.55, 0.12, 0.22, 0.2, IRON, 12), cyl(s, r, TOP + 2.75, 0.17, 0.17, 0.38, IRON, 8));
    const h = t.heading(s), o = t.at(s, r, 0); // curved brackets with a ring inside, along the platform and across it
    for (const a of [0, 1, 2, 3]) { const y = -h + (a * Math.PI) / 2; small.push(tint(new TorusGeometry(0.72, 0.032, 5, 10, Math.PI / 2).rotateZ(Math.PI / 2).translate(0.86, 0, 0).rotateY(y).translate(o.x, o.y + EAVE - 1.32, o.z), IRON), tint(new TorusGeometry(0.17, 0.022, 4, 12).translate(0.36, 0, 0).rotateY(y).translate(o.x, o.y + EAVE - 0.93, o.z), IRON)); }
  }

  canopy(1571, 1719, -8.8, (a, b) => [a + 1.75, b - 1.75]); canopy(1618, 1728, 8.7, (a) => [a + 2.35]); canopy(1682, 1719, -23, (_, b) => [b - 2.35]);

  // the red-brick building on the island: blue-brick foot, cream arches over round-headed windows in threes, doors with light behind
  const wall = kit(), foot = kit(), stone = kit(), glass = kit(), lit = kit(), frame = kit();
  for (const [s0, s1] of [[1598, 1613], [1622, 1652], [1664, 1682]] as P2[]) {
    const at = (s: number): P2 => { const [a, b] = edge(s, -8.8), m = (a + b) / 2, w = Math.min(1.35, (b - a) / 2 - 2.1); return [m - w, m + w]; }, H = 3.25;
    wall.sweep(s0, s1, 3, (s) => { const a = at(s)[0]; return [[a, TOP + 0.55], [a, TOP + H]]; }).sweep(s0, s1, 3, (s) => { const b = at(s)[1]; return [[b, TOP + 0.55], [b, TOP + H]]; }); foot.sweep(s0 - 0.05, s1 + 0.05, 3, (s) => { const a = at(s)[0] - 0.05; return [[a, TOP - 0.05], [a, TOP + 0.55], [a + 0.05, TOP + 0.6]]; }).sweep(s0 - 0.05, s1 + 0.05, 3, (s) => { const b = at(s)[1] + 0.05; return [[b, TOP - 0.05], [b, TOP + 0.55], [b - 0.05, TOP + 0.6]]; });
    for (const s of [s0, s1]) { const [a, b] = at(s), o = s === s0 ? -0.05 : 0.05; wall.quad(t3(s, a, TOP + 0.55), t3(s, b, TOP + 0.55), t3(s, b, TOP + H), t3(s, a, TOP + H)); foot.quad(t3(s + o, a - 0.05, TOP), t3(s + o, b + 0.05, TOP), t3(s + o, b + 0.05, TOP + 0.58), t3(s + o, a - 0.05, TOP + 0.58)); }
    for (const [u, h, o] of [[TOP + 2.72, 0.09, 0.05], [TOP + H - 0.2, 0.2, 0.1], [TOP + 1.12, 0.07, 0.04]] as [number, number, number][]) for (const k of [0, 1] as const) stone.sweep(s0 - o, s1 + o, 3, (s) => { const e = at(s)[k], q = e + (k ? o : -o); return [[e, u], [q, u], [q, u + h], [e, u + h]]; });
    let i = 0; for (let s = s0 + 1.3; s < s1 - 1.2; s += 1.02, i++) { if (i % 5 === 3) continue; const door = i % 5 === 4; for (const k of [0, 1] as const) { const e = at(s)[k], o = k ? 1 : -1, w = door ? 0.62 : 0.27, y0 = TOP + (door ? 0.05 : 1.3), y1 = TOP + (door ? 2.05 : 2.15), r = e + o * 0.02, seg = 8; const target = door || (i * 7 + k) % 3 ? lit : glass; target.quad(t3(s - w, r, y0), t3(s + w, r, y0), t3(s + w, r, y1), t3(s - w, r, y1)); if (!door) { for (let q = 0; q < seg; q++) { const a0 = (q / seg) * Math.PI, a1 = ((q + 1) / seg) * Math.PI, ring = (a: number, rad: number, d: number) => t3(s + Math.cos(a) * rad, e + o * d, y1 + Math.sin(a) * rad); target.quad(t3(s, r, y1), ring(a0, w, 0.02), ring(a1, w, 0.02), t3(s, r, y1)); stone.quad(ring(a0, w + 0.03, 0.055), ring(a0, w + 0.21, 0.055), ring(a1, w + 0.21, 0.055), ring(a1, w + 0.03, 0.055)); } stone.box(s - w - 0.08, s + w + 0.08, Math.min(e, e + o * 0.1), Math.max(e, e + o * 0.1), y0 - 0.12, y0); }
        if (door) frame.box(s - w, s + w, Math.min(r, r + o * 0.02), Math.max(r, r + o * 0.02), y0, y0 + 0.82); for (const q of [-w, w, 0]) frame.box(s + q - 0.025, s + q + 0.025, Math.min(r, r + o * 0.03), Math.max(r, r + o * 0.03), y0, y1); frame.box(s - w, s + w, Math.min(r, r + o * 0.03), Math.max(r, r + o * 0.03), y1 - 0.03, y1 + 0.03); if (!door) frame.box(s - w, s + w, Math.min(r, r + o * 0.03), Math.max(r, r + o * 0.03), (y0 + y1) / 2 - 0.02, (y0 + y1) / 2 + 0.02); } }
  }
  red.push(wall.done(BRICK)); plain.push(foot.done(0x34353c), stone.done(0xc8ab72), frame.done(0x3f1f1c));

  // stock-brick walls along the outer sides, with coping, pillars and posters; pale steel fence beyond the roofs
  const outer = (s0: number, s1: number, want: number, side: 1 | -1, h: number, kind: 'brick' | 'fence' | 'boards') => {
    const at = (s: number) => { const e = edge(s, want); return side > 0 ? e[1] - 0.12 : e[0] + 0.12; }, w = kit(), c = kit();
    if (kind === 'boards') { // white boarding with a blue-grey band below, battens and a dark rail (refs/waterloo-east/18673479)
      const lo = kit(), rail = kit(), z = (s: number, d: number, h0: number, h1: number, k: Kit, wide: number) => k.box(s - wide, s + wide, Math.min(at(s) - side * d, at(s)), Math.max(at(s) - side * d, at(s)), TOP + h0, TOP + h1);
      w.sweep(s0, s1, 3, (s) => [[at(s), TOP + 0.95], [at(s), TOP + h], [at(s) + side * 0.16, TOP + h], [at(s) + side * 0.16, TOP - 5]]); lo.sweep(s0, s1, 3, (s) => [[at(s) - side * 0.03, TOP - 0.1], [at(s) - side * 0.03, TOP + 0.95], [at(s), TOP + 0.98]]); rail.sweep(s0, s1, 3, (s) => [[at(s) - side * 0.05, TOP + 0.95], [at(s) - side * 0.05, TOP + 1.02], [at(s), TOP + 1.03]]); rail.sweep(s0, s1, 3, (s) => [[at(s) - side * 0.05, TOP + h - 0.02], [at(s) - side * 0.05, TOP + h + 0.07], [at(s) + side * 0.2, TOP + h + 0.09]]);
      const seam = kit(); for (let s = s0 + 0.3; s < s1; s += 0.3) z(s, 0.006, 1.02, h - 0.02, seam, 0.006); for (let s = s0 + 1.2; s < s1; s += 2.4) z(s, 0.035, 0, h, rail, 0.045); plain.push(w.done(0xc9c8c1), lo.done(0x56657c), rail.done(0x3c4a60)); small.push(seam.done(0x8f8e88)); }
    if (kind === 'brick') { w.sweep(s0, s1, 3, (s) => [[at(s), TOP - 1], [at(s), TOP + h], [at(s) + side * 0.3, TOP + h], [at(s) + side * 0.3, TOP - 5]]); c.sweep(s0, s1, 3, (s) => [[at(s) - side * 0.06, TOP + h], [at(s) - side * 0.06, TOP + h + 0.1], [at(s) + side * 0.36, TOP + h + 0.14], [at(s) + side * 0.36, TOP + h]]); for (let s = s0 + 2; s < s1; s += 6) w.box(s - 0.24, s + 0.24, Math.min(at(s), at(s) - side * 0.12), Math.max(at(s), at(s) - side * 0.12), TOP - 0.05, TOP + h); brick.push(w.done(STOCK)); plain.push(c.done(0x8a8478)); }
    if (kind !== 'fence') { let i = 0; for (let s = s0 + 5; s < s1 - 3; s += 6, i++) if (i % 4 !== 3) { const r = at(s) - side * 0.05; small.push(kit().box(s - 0.62, s + 0.62, Math.min(r, r + side * 0.03), Math.max(r, r + side * 0.03), TOP + 0.68, TOP + 2.38).done(0x202226)); const q = r - side * 0.01; sign('abcd'[(i * 3 + (side > 0 ? 1 : 0)) % 4]!, t3(s + 0.55 * side, q, TOP + 0.75), t3(s - 0.55 * side, q, TOP + 0.75), 1.56); } }
    if (kind === 'fence') { for (let s = s0; s < s1; s += 2.4) small.push(kit().box(s - 0.05, s + 0.05, at(s) - 0.05, at(s) + 0.05, TOP - 0.1, TOP + 1.75).done(0x8f9bab)); c.sweep(s0, s1, 0.09, (s, i) => [[at(s) + (i % 4 < 2 ? 0.02 : -0.02), TOP + 0.12], [at(s) + (i % 4 < 2 ? 0.02 : -0.02), TOP + 1.7]]); metal.push(c.done(0x93a0b1)); metal.push(kit().box(s0, s1, at(s0) - 0.04, at(s0) + 0.04, TOP + 1.7, TOP + 1.76).done(0x8f9bab)); }
  };
  outer(1592, 1728, 8.7, 1, 2.5, 'boards'); outer(1522, 1558, 7, 1, 1.8, 'fence'); outer(1582, 1716, -22, -1, 2.5, 'brick');

  // covered stairs up to the bridge: brick below, white panels with tilted windows above, brown sheet roof with a dark edge
  function stairs(s0: number, s1: number, r: (s: number) => P2, h1: number) {
    const base = kit(), panel = kit(), roof = kit(), trim = kit(), pane = kit(), up = (s: number) => TOP + 0.1 + ((s - s0) / (s1 - s0)) * (h1 - TOP - 0.1), head = 2.55;
    base.sweep(s0, s1, 2, (s) => { const [a, b] = r(s), u = up(s); return [[a, TOP - 0.1], [a, u + 0.75], [b, u + 0.75], [b, TOP - 0.1]]; });
    for (const k of [0, 1] as const) { panel.sweep(s0, s1, 2, (s) => { const e = r(s)[k], u = up(s); return [[e, u + 0.75], [e, u + head]]; }); for (let s = s0 + 0.8; s < s1 - 0.6; s += 1.32) { const e = r(s)[k], o = k ? 1 : -1, u = up(s), sl = (up(s + 0.5) - up(s)) , y = u + 1.2; pane.quad(t3(s, e + o * 0.12, y), t3(s + 0.55, e + o * 0.12, y + sl), t3(s + 0.55, e + o * 0.02, y + sl + 0.98), t3(s, e + o * 0.02, y + 0.98)); for (const q of [-0.06, 0.55]) trim.quad(t3(s + q, e + o * 0.13, y - 0.05 + (q > 0 ? sl : 0)), t3(s + q + 0.07, e + o * 0.13, y - 0.05 + (q > 0 ? sl : 0)), t3(s + q + 0.07, e + o * 0.03, y + 1.02 + (q > 0 ? sl : 0)), t3(s + q, e + o * 0.03, y + 1.02 + (q > 0 ? sl : 0))); trim.box(s + 0.85, s + 0.89, Math.min(e, e + o * 0.02), Math.max(e, e + o * 0.02), u + 0.8, u + head); } }
    roof.sweep(s0 - 0.4, s1, 0.16, (s, i) => { const [a, b] = r(s), u = up(s) + head, w = i % 2 ? 0.04 : 0; return [[a - 0.32, u + w], [(a + b) / 2, u + 0.62 + w], [b + 0.32, u + w]]; });
    for (const k of [0, 1] as const) trim.sweep(s0 - 0.4, s1, 2, (s) => { const e = r(s)[k] + (k ? 0.33 : -0.33), u = up(s) + head; return [[e, u + 0.05], [e, u - 0.16]]; });
    for (const s of [s0, s1]) { const [a, b] = r(s), u = up(s); panel.quad(t3(s, a, u + 0.75), t3(s, b, u + 0.75), t3(s, b, u + head), t3(s, a, u + head)); panel.quad(t3(s, a, u + head), t3(s, b, u + head), t3(s, (a + b) / 2, u + head + 0.6), t3(s, (a + b) / 2, u + head + 0.6)); }
    brick.push(base.done(0x75523c)); plain.push(panel.done(WHITE), roof.done(0x5b5a58), trim.done(0x24272b)); lit.quad(t3(s0 - 0.03, r(s0)[0] + 0.4, TOP), t3(s0 - 0.03, r(s0)[1] - 0.4, TOP), t3(s0 - 0.03, r(s0)[1] - 0.4, TOP + 2.2), t3(s0 - 0.03, r(s0)[0] + 0.4, TOP + 2.2)); return pane;
  }
  const DECK = 7.5; // clear of trains and of anyone running along their roofs
  const mid = (a: number, w: number) => (): P2 => [a - w / 2, a + w / 2];
  const panes = [stairs(1731, 1757.6, mid(9.3, 2.7), DECK), stairs(1722, 1757.6, mid(-8.2, 2.6), DECK), stairs(1722, 1757.6, (s) => { const m = -22 + ((s - 1722) / 36) * 1.5; return [m - 1.35, m + 1.35]; }, DECK)];

  // the bridge: lattice girders below, a brown glazed corridor between them, red handrails on the roof
  const girder = kit(), lattice = kit(), car = kit(), rail = kit(), B0 = -24, B1 = 11.2, S0 = 1758, S1 = 1761.4;
  for (const s of [S0, S1]) { girder.box(s - 0.12, s + 0.12, B0, B1, DECK - 0.72, DECK - 0.5).box(s - 0.12, s + 0.12, B0, B1, DECK + 0.62, DECK + 0.8); for (let r = B0; r < B1 - 0.3; r += 0.62) { lattice.rod(s, r, DECK - 0.5, s, r + 1.24, DECK + 0.62, 0.07).rod(s + 0.05, r + 1.24, DECK - 0.5, s + 0.05, r, DECK + 0.62, 0.07); } }
  girder.box(S0, S1, B0, B1, DECK - 0.6, DECK - 0.45); car.box(S0 + 0.1, S1 - 0.1, B0, B1, DECK + 0.8, DECK + 1.35).box(S0 + 0.05, S1 - 0.05, B0, B1, DECK + 2.55, DECK + 2.85); const run = kit(); for (const s of [S0 + 0.12, S1 - 0.12]) run.quad(t3(s, B0, DECK + 1.35), t3(s, B1, DECK + 1.35), t3(s, B1, DECK + 2.55), t3(s, B0, DECK + 2.55));
  for (let r = B0; r <= B1; r += 1.6) car.box(S0 + 0.04, S0 + 0.14, r - 0.05, r + 0.05, DECK + 0.8, DECK + 2.6).box(S1 - 0.14, S1 - 0.04, r - 0.05, r + 0.05, DECK + 0.8, DECK + 2.6); for (const s of [S0 + 0.3, S1 - 0.3]) { rail.rod(s, B0, DECK + 3.8, s, B1, DECK + 3.8, 0.06).rod(s, B0, DECK + 3.35, s, B1, DECK + 3.35, 0.05); for (let r = B0; r < B1; r += 1.6) rail.rod(s, r, DECK + 2.8, s, r, DECK + 3.8, 0.05); }
  metal.push(girder.done(0x8c9093), car.done(0x6b2c23), rail.done(0x96281f)); small.push(lattice.done(0xb9bcb9)); for (const r of [-12.6, 8.4, -23.4, 10.8]) {
    const leg = kit(), a = S0 + 0.3, b = S1 - 0.3, H = DECK - 0.6; for (const s of [a, b]) leg.box(s - 0.1, s + 0.1, r - 0.1, r - 0.07, -0.6, H).box(s - 0.1, s + 0.1, r + 0.07, r + 0.1, -0.6, H).box(s - 0.015, s + 0.015, r - 0.07, r + 0.07, -0.6, H).box(s - 0.2, s + 0.2, r - 0.2, r + 0.2, -0.6, 1.0);
    for (const [y0, y1] of [[1.1, 3.2], [3.2, H]] as const) leg.rod(a, r, y0, b, r, y1, 0.05).rod(b, r, y0, a, r, y1, 0.05).box(a, b, r - 0.05, r + 0.05, y1 - 0.06, y1 + 0.06); metal.push(leg.done(0x5d6a63));
  }

  // things people use: benches, bins, name signs, departure boards
  for (const [want, s0, s1] of [[-8.8, 1580, 1716], [8.7, 1624, 1724], [-23, 1688, 1716]] as const) for (let s = s0, i = 0; s < s1; s += 13, i++) {
    const [a, b] = edge(s, want), left = want > 0 ? b - 0.75 : want < -15 ? a + 0.75 : (a + b) / 2, side = want > 0 ? -1 : 1, solid = want === -8.8 && [[1597, 1614], [1621, 1653], [1663, 1683]].some(([p, q]) => s + 2 > p! && s - 2 < q!);
    if (!solid) { small.push(kit().box(s - 0.9, s + 0.9, left - 0.22, left + 0.22, TOP + 0.42, TOP + 0.46).box(s - 0.9, s + 0.9, left - side * 0.24 - 0.02, left - side * 0.24 + 0.02, TOP + 0.55, TOP + 0.9).box(s - 0.8, s - 0.74, left - 0.2, left + 0.2, TOP, TOP + 0.42).box(s + 0.74, s + 0.8, left - 0.2, left + 0.2, TOP, TOP + 0.42).done(0x2c3440)); small.push(cyl(s + 1.7, left, TOP, 0.24, 0.24, 0.9, 0x3c424a)); }
    if (solid) continue; const m = want > 0 ? a + 1.9 : want < -15 ? b - 1.9 : (a + b) / 2, y = TOP + 2.5; if (i % 2) { small.push(kit().box(s - 0.05, s + 0.05, m - 0.95, m + 0.95, y, y + 0.4).done(0x14161a), kit().rod(s, m - 0.7, y + 0.4, s, m - 0.7, EAVE - 0.4, 0.03).rod(s, m + 0.7, y + 0.4, s, m + 0.7, EAVE - 0.4, 0.03).done(0x4a5058)); sign('board', t3(s - 0.06, m - 0.92, y + 0.01), t3(s - 0.06, m + 0.92, y + 0.01), 0.38); } else sign('name', t3(s - 0.02, m - 1.2, y + 0.05), t3(s - 0.02, m + 1.2, y + 0.05), 0.35);
  }
  for (const s of [1532, 1546]) { const r = edge(s, 7)[1] - 0.2; sign('name', t3(s + 1.6, r, TOP + 1.1), t3(s - 1.6, r, TOP + 1.1), 0.47); }
  // strings of warm bulbs along the roof edges, the station's Christmas lights
  const bulbs: BufferGeometry[] = []; for (const [s0, s1, want, k] of [[1571, 1719, -8.8, 1], [1618, 1728, 8.7, 0], [1682, 1719, -23, 1]] as const) for (let s = s0 + 0.4; s < s1; s += 0.62) { const e = edge(s, want)[k] + (k ? -0.7 : 0.7), o = t.at(s, e, EAVE - 0.78 - Math.abs(Math.sin((s - s0) * 0.7)) * 0.16); bulbs.push(tint(new SphereGeometry(0.022, 5, 4).translate(o.x, o.y, o.z), 0xffffff)); }

  const add = (g: BufferGeometry, m: Material, cast = true, fine = false) => { const o = new Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; o.matrixAutoUpdate = false; if (fine) o.layers.set(MAIN_ONLY); group.add(o); };
  add(clad(merge(brick), STYLE_STOCK), building); add(clad(merge(red), STYLE_RED), building); add(clad(merge(plain), STYLE.plain), building); add(clad(merge(boards), 15), building); add(clad(merge(metal), STYLE.metal), building); add(clad(merge(small), STYLE.plain), building, false, true);
  const dusk = lamps as never, inside = new MeshStandardNodeMaterial({ color: 0x3a3126, roughness: 0.2 }); inside.emissiveNode = vec3(1, 0.66, 0.33).mul(mix(float(0.13), float(0.42), dusk)).mul(mx_noise_float(positionWorld.mul(vec3(1.3, 2.1, 1.3))).mul(0.8).add(1));
  const plate = (g: BufferGeometry) => { g.setAttribute('uv', new BufferAttribute(new Float32Array(g.getAttribute('position').count * 2), 2)); g.computeVertexNormals(); return g; };
  const dark = new MeshStandardNodeMaterial({ color: 0x1b2126, roughness: 0.12, metalness: 0.2 }), pale = new MeshStandardNodeMaterial({ color: 0x4b5458, roughness: 0.15 }); pale.emissiveNode = vec3(1, 0.78, 0.5).mul(mix(float(0.06), float(0.42), dusk)); for (const m of [inside, dark, pale]) m.side = 2;
  add(plate(lit.done(0)), inside, false, true); add(plate(glass.done(0)), dark, false, true); add(plate(merge([...panes.map((p) => p.done(0)), run.done(0)])), pale, false);
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(signs.p), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(signs.q), 2)); g.computeVertexNormals();
  const paper = new MeshStandardNodeMaterial({ roughness: 0.5, side: 2 }), tex = texture(atlas()); paper.colorNode = tex.rgb.mul(0.8); paper.emissiveNode = tex.rgb.pow(1.4).mul(mix(float(0.12), float(0.32), dusk)); add(g, paper, false, true);
  const bulb = new MeshBasicNodeMaterial(); bulb.colorNode = vec3(1, 0.7, 0.36).mul(mix(float(1.8), float(4.5), dusk)); add(merge(bulbs), bulb, false, true);
  return group;
}
