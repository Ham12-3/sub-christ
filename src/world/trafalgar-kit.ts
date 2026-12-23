// Tools shared by everything in Trafalgar Square: a mesh builder for classical stonework, one material for all solid things, one for all windows, and a sculptor for bronze figures.
import { BufferAttribute, BufferGeometry, MeshStandardNodeMaterial, ShapeUtils, Vector2 } from 'three/webgpu';
import { abs, attribute, cameraPosition, cross, dot, float, floor, fract, fwidth, max, mix, mx_noise_float, normalize, normalWorldGeometry, positionWorld, sin, smoothstep, texture, transformNormalToView, varying, vec2, vec3 } from 'three/tsl';
import type { Surfaces } from '../render/surfaces.ts';

/* eslint-disable @typescript-eslint/no-explicit-any -- TSL node types do not compose through helper functions */
export type N = any;
export type P2 = readonly [number, number];
export type P3 = readonly [number, number, number];
/** What a surface is made of. `ashlar` is coursed stone, `rustic` has deep joints, `plain` is one dressed stone. */
export const KIND = { ashlar: 0, plain: 1, lead: 2, slate: 3, granite: 4, paint: 5, wood: 6, rustic: 7, iron: 8, bronze: 9 } as const;
export type Kind = keyof typeof KIND;
/** nx, ny: panes across and up. frame: brightness of the glazing bars. lit: chance that somebody left the light on. */
export interface Sash { nx: number; ny: number; frame: number; lit: number; cool?: boolean }
export interface Opening { w: number; h: number; sill: number; arch?: boolean; deep?: number; hood?: 0 | 1 | 2; ledge?: boolean; trim?: number; sash?: Sash; blind?: boolean }

/** Seeded random numbers, so the square is the same every time. */
export function dice(seed: number): () => number { let a = seed | 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const floatAttr = (a: number[], n: number): BufferAttribute => new BufferAttribute(new Float32Array(a), n);

/** Collects triangles in a movable local frame: x along a wall, y up, z out of it. */
export class Soup {
  private readonly p: number[] = []; private readonly n: number[] = []; private readonly t: number[] = []; private readonly f: number[] = [];
  private readonly gp: number[] = []; private readonly gn: number[] = []; private readonly ga: number[] = []; private readonly gb: number[] = []; private readonly gc: number[] = [];
  private ox = 0; private oy = 0; private oz = 0; private c = 1; private s = 0; private tone = [0, 0, 0, 0]; private wash = [128, 128, 0]; private lampY = 0;
  private readonly rnd: () => number;
  constructor(seed = 1) { this.rnd = dice(seed); }
  get triangles(): number { return this.p.length / 9; }
  place(x: number, y: number, z: number, turn = 0): this { this.ox = x; this.oy = y; this.oz = z; this.c = Math.cos(turn); this.s = Math.sin(turn); return this; }
  paint(rgb: number, kind: Kind): this { this.tone = [rgb >> 16, (rgb >> 8) & 255, rgb & 255, KIND[kind]]; return this; }
  /** Work in a darker shade of the same stone. */
  shaded(k: number, work: () => void): void { const was = this.tone; this.tone = [was[0]! * k, was[1]! * k * 0.96, was[2]! * k * 0.88, was[3]!]; work(); this.tone = was; }
  /** Floodlights standing out from the wall (local direction), at a height in the local frame. Strength 0 to 4. */
  flood(strength: number, y = 0, dx = 0, dz = 1): this { const x = this.c * dx + this.s * dz, z = -this.s * dx + this.c * dz; this.wash = [128 + x * 127, 128 + z * 127, Math.min(255, strength * 64)]; this.lampY = this.oy + y; return this; }
  vertex(x: number, y: number, z: number, nx: number, ny: number, nz: number): void {
    const wy = this.oy + y; this.p.push(this.ox + this.c * x + this.s * z, wy, this.oz - this.s * x + this.c * z); this.n.push(this.c * nx + this.s * nz, ny, -this.s * nx + this.c * nz);
    this.t.push(...this.tone); this.f.push(this.wash[0]!, this.wash[1]!, this.wash[2]!, Math.max(0, Math.min(255, (wy - this.lampY) * 5)));
  }
  tri(a: P3, b: P3, c: P3): void {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z); if (l < 1e-9) return; x /= l; y /= l; z /= l;
    this.vertex(a[0], a[1], a[2], x, y, z); this.vertex(b[0], b[1], b[2], x, y, z); this.vertex(c[0], c[1], c[2], x, y, z);
  }
  quad(a: P3, b: P3, c: P3, d: P3): void { this.tri(a, b, c); this.tri(a, c, d); }
  /** Upright rectangle facing +z. */
  face(x0: number, x1: number, y0: number, y1: number, z = 0): void { if (x1 - x0 > 1e-4 && y1 - y0 > 1e-4) this.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]); }
  /** `skip` leaves sides out: b back, f front, d down, u up, l left, r right. */
  box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, skip = ''): void {
    if (!skip.includes('f')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]);
    if (!skip.includes('b')) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]);
    if (!skip.includes('r')) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]);
    if (!skip.includes('l')) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]);
    if (!skip.includes('u')) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]);
    if (!skip.includes('d')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]);
  }
  /** Turned shape: profile of [radius, height] from the bottom up. `flute` cuts grooves of that depth. */
  lathe(prof: readonly P2[], x: number, y: number, z: number, seg = 16, flute = 0, from = 0, to = Math.PI * 2): void {
    const step = (to - from) / seg; for (let j = 0; j + 1 < prof.length; j++) {
      const [r0, y0] = prof[j]!, [r1, y1] = prof[j + 1]!, l = Math.hypot(r1 - r0, y1 - y0) || 1, ny = (r0 - r1) / l, nr = (y1 - y0) / l;
      for (let i = 0; i < seg; i++) {
        const a = from + i * step, b = a + step, ka = flute && i % 2 ? 1 - flute : 1, kb = flute && (i + 1) % 2 ? 1 - flute : 1, ca = Math.sin(a), sa = Math.cos(a), cb = Math.sin(b), sb = Math.cos(b);
        const A: P3 = [x + ca * r0 * ka, y + y0, z + sa * r0 * ka], B: P3 = [x + cb * r0 * kb, y + y0, z + sb * r0 * kb], C: P3 = [x + cb * r1 * kb, y + y1, z + sb * r1 * kb], D: P3 = [x + ca * r1 * ka, y + y1, z + sa * r1 * ka];
        if (flute) { this.quad(A, B, C, D); continue; }
        const v = (q: P3, u: number, w: number) => this.vertex(q[0], q[1], q[2], u * nr, ny, w * nr);
        if (r0 > 1e-4) { v(A, ca, sa); v(B, cb, sb); v(C, cb, sb); } if (r1 > 1e-4) { v(A, ca, sa); v(C, cb, sb); v(D, ca, sa); }
      }
    }
  }
  /** Runs a moulding along a line on plan. Profile is [out, height]; outward is to the left of travel seen from above with z down. */
  sweep(path: readonly P2[], prof: readonly P2[], closed = false, y = 0): void {
    const at = prof.map(([o]) => offset(path, o, closed)), n = path.length, m = closed ? n : n - 1;
    for (let i = 0; i < m; i++) { const k = (i + 1) % n; for (let j = 0; j + 1 < prof.length; j++) { const a = at[j]![i]!, b = at[j]![k]!, c = at[j + 1]![k]!, d = at[j + 1]![i]!, y0 = y + prof[j]![1], y1 = y + prof[j + 1]![1]; this.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [c[0], y1, c[1]], [d[0], y1, d[1]]); } }
    if (!closed) for (const [i, flip] of [[0, false], [n - 1, true]] as const) for (let j = 1; j + 1 < prof.length; j++) { const q = (k: number): P3 => [at[k]![i]![0], y + prof[k]![1], at[k]![i]![1]]; if (flip) this.tri(q(0), q(j + 1), q(j)); else this.tri(q(0), q(j), q(j + 1)); }
  }
  /** Flat lid over a ring, facing up. */
  lid(ring: readonly P2[], y: number): void { const v = ring.map(([x, z]) => new Vector2(x, -z)); for (const [a, b, c] of ShapeUtils.triangulateShape(v, []) as [number, number, number][]) { const A = ring[a]!, B = ring[b]!, C = ring[c]!, up = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]) < 0, q = (p: P2): P3 => [p[0], y, p[1]]; if (up) this.tri(q(A), q(B), q(C)); else this.tri(q(A), q(C), q(B)); } }
  /** Bring in a ready made shape in the current frame and paint. */
  add(g: BufferGeometry, x = 0, y = 0, z = 0, turn = 0, size = 1): void {
    const o = g.index ? g.toNonIndexed() : g, p = o.getAttribute('position'), n = o.getAttribute('normal'), c = Math.cos(turn), s = Math.sin(turn);
    for (let i = 0; i < p.count; i++) { const a = p.getX(i) * size, b = p.getZ(i) * size, u = n.getX(i), v = n.getZ(i); this.vertex(x + c * a + s * b, y + p.getY(i) * size, z - s * a + c * b, c * u + s * v, n.getY(i), -s * u + c * v); }
  }
  /** A square bar between two points in the local frame. */
  bar(a: P3, b: P3, w: number, h = w): void {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const, l = Math.hypot(...d) || 1, f: P3 = [d[0] / l, d[1] / l, d[2] / l], flat = Math.hypot(f[0], f[2]), r: P3 = flat < 1e-3 ? [1, 0, 0] : [-f[2] / flat, 0, f[0] / flat], u: P3 = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
    const q = (o: P3, i: number, j: number): P3 => [o[0] + r[0] * i * w * 0.5 + u[0] * j * h * 0.5, o[1] + r[1] * i * w * 0.5 + u[1] * j * h * 0.5, o[2] + r[2] * i * w * 0.5 + u[2] * j * h * 0.5], c = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const;
    for (let k = 0; k < 4; k++) { const [i, j] = c[k]!, [m, n] = c[(k + 1) % 4]!; this.quad(q(a, m, n), q(a, i, j), q(b, i, j), q(b, m, n)); } this.quad(q(a, -1, -1), q(a, 1, -1), q(a, 1, 1), q(a, -1, 1)); this.quad(q(b, 1, -1), q(b, -1, -1), q(b, -1, 1), q(b, 1, 1));
  }
  pane(x0: number, x1: number, y0: number, y1: number, z: number, s: Sash): void {
    const w = x1 - x0, h = y1 - y0, seed = this.rnd(), on = this.rnd() < s.lit ? 0.45 + 0.55 * this.rnd() : 0;
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] as const) { const x = x0 + u * w, y = y0 + v * h; this.gp.push(this.ox + this.c * x + this.s * z, this.oy + y, this.oz - this.s * x + this.c * z); this.gn.push(this.s, 0, this.c); this.ga.push(u * w, v * h, w, h); this.gb.push(s.nx, s.ny, s.frame, seed); this.gc.push(on, s.cool ? 1 : 0); }
  }
  /** A stretch of wall with evenly spaced openings cut right through it, each with its reveals, sill, hood and window. */
  bays(x0: number, x1: number, y0: number, y1: number, n: number, o: Opening | null): void {
    if (!o || n < 1) { this.face(x0, x1, y0, y1); return; }
    const step = (x1 - x0) / n, deep = o.deep ?? 0.3, b = y0 + o.sill, r = o.w / 2, top = b + o.h, spring = o.arch ? top - r : top, S = 6; this.face(x0, x1, y0, b); this.face(x0, x1, top, y1);
    let left = x0; for (let i = 0; i < n; i++) {
      const m = x0 + (i + 0.5) * step, a = m - r, c = m + r; this.face(left, a, b, top); left = c;
      this.quad([a, b, 0], [a, b, -deep], [a, spring, -deep], [a, spring, 0]); this.quad([c, b, -deep], [c, b, 0], [c, spring, 0], [c, spring, -deep]); this.quad([a, b, 0], [c, b, 0], [c, b, -deep], [a, b, -deep]);
      if (o.arch) for (let k = 0; k < S; k++) { const p = Math.PI * (1 - k / S), q = Math.PI * (1 - (k + 1) / S), A = [m + Math.cos(p) * r, spring + Math.sin(p) * r] as const, B = [m + Math.cos(q) * r, spring + Math.sin(q) * r] as const; this.quad([A[0], A[1], 0], [B[0], B[1], 0], [B[0], top, 0], [A[0], top, 0]); this.quad([A[0], A[1], -deep], [B[0], B[1], -deep], [B[0], B[1], 0], [A[0], A[1], 0]); }
      else this.quad([a, top, -deep], [c, top, -deep], [c, top, 0], [a, top, 0]);
      if (o.blind) this.shaded(0.62, () => this.face(a, c, b, top, -deep)); else this.pane(a, c, b, top, -deep, o.sash ?? { nx: 2, ny: 4, frame: 0.6, lit: 0.3 });
      if (o.trim) { const t = o.trim; this.box(a - t, a, b, spring, 0, 0.07, 'bdu'); this.box(c, c + t, b, spring, 0, 0.07, 'bdu'); if (!o.arch) this.box(a - t, c + t, top, top + t, 0, 0.09, 'b'); }
      if (o.ledge !== false) this.box(a - 0.12, c + 0.12, b - 0.16, b, 0, 0.16, 'b');
      const e = o.w * 0.2 + 0.12, h = top + (o.trim ?? 0) + 0.06; if (o.hood) this.box(a - e, c + e, h, h + 0.18, 0, 0.34, 'b'); if (o.hood === 2) { const H = o.w * 0.3; this.tri([a - e, h + 0.18, 0.3], [c + e, h + 0.18, 0.3], [m, h + 0.18 + H, 0.3]); this.quad([a - e, h + 0.18, 0.3], [m, h + 0.18 + H, 0.3], [m, h + 0.18 + H, 0], [a - e, h + 0.18, 0]); this.quad([m, h + 0.18 + H, 0.3], [c + e, h + 0.18, 0.3], [c + e, h + 0.18, 0], [m, h + 0.18 + H, 0]); }
    }
    this.face(left, x1, b, top);
  }
  solid(): BufferGeometry { const g = new BufferGeometry(); g.setAttribute('position', floatAttr(this.p, 3)); g.setAttribute('normal', floatAttr(this.n, 3)); g.setAttribute('tone', new BufferAttribute(new Uint8Array(this.t), 4, true)); g.setAttribute('flood', new BufferAttribute(new Uint8Array(this.f), 4, true)); g.computeBoundingSphere(); return g; }
  glass(): BufferGeometry | null { if (!this.gp.length) return null; const g = new BufferGeometry(); g.setAttribute('position', floatAttr(this.gp, 3)); g.setAttribute('normal', floatAttr(this.gn, 3)); g.setAttribute('spot', floatAttr(this.ga, 4)); g.setAttribute('sash', floatAttr(this.gb, 4)); g.setAttribute('room', floatAttr(this.gc, 2)); g.computeBoundingSphere(); return g; }
}

/** The same line moved sideways, corners mitred. Outward is the side `sweep` faces. */
export function offset(path: readonly P2[], d: number, closed = false): P2[] {
  const n = path.length, nor = (i: number): P2 => { const a = path[i]!, b = path[(i + 1) % n]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; };
  return path.map((p, i) => { const a = i || closed ? nor((i + n - 1) % n) : nor(0), b = i < n - 1 || closed ? nor(i) : a, x = a[0] + b[0], z = a[1] + b[1], k = Math.max(0.4, (x * x + z * z) / 2); return [p[0] + (x / k) * d, p[1] + (z / k) * d] as const; });
}
/** Put a footprint in the order `sweep` needs: walls face outwards. */
export function outward(ring: readonly P2[]): P2[] { let a = 0; ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length]!; a += p[0] * q[1] - q[0] * p[1]; }); return a > 0 ? [...ring].reverse() : [...ring]; }

// ---- mouldings and orders
/** Cornice with its bed moulding, from the wall face at the bottom. `h` high, `o` out. */
export const cornice = (h: number, o: number): P2[] => [[0, 0], [o * 0.18, h * 0.12], [o * 0.18, h * 0.3], [o * 0.42, h * 0.46], [o * 0.42, h * 0.52], [o * 0.86, h * 0.54], [o * 0.86, h * 0.78], [o, h * 0.94], [o, h], [0, h + 0.02]];
export const band = (h: number, o: number): P2[] => [[0, 0], [o, h * 0.25], [o, h], [0, h]];
/** Corinthian capital: bell, two rows of leaves turned over at the tip, corner scrolls and a hollow-sided slab. `r` is the shaft's top radius. */
export function capital(s: Soup, x: number, y: number, z: number, r: number, h: number, fine = true, turn = 0): void {
  s.lathe([[r * 1.04, 0], [r * 1.12, h * 0.05], [r * 0.98, h * 0.09], [r * 1.02, h * 0.55], [r * 1.32, h * 0.86]], x, y, z, fine ? 12 : 8);
  const n = fine ? 8 : 6; for (const [row, y0, y1] of [[0, 0.06, 0.42], [0.5, 0.1, 0.72]] as const) for (let i = 0; i < n; i++) {
    const a = turn + ((i + row) / n) * Math.PI * 2, u = Math.sin(a), v = Math.cos(a), w = r * (fine ? 0.36 : 0.46), q = (rr: number, hh: number, k: number): P3 => [x + u * rr + v * w * k, y + hh * h, z + v * rr - u * w * k], steps = [[1.02, y0, 1], [1.16, y0 + (y1 - y0) * 0.6, 1.05], [1.42, y1, 0.8], [1.5, y1 - 0.07, 0.35]] as const;
    for (let k = 0; k < 3; k++) { const [r0, h0, w0] = steps[k]!, [r1, h1, w1] = steps[k + 1]!; s.quad(q(r * r0, h0, -w0), q(r * r0, h0, w0), q(r * r1, h1, w1), q(r * r1, h1, -w1)); if (k > 1) s.quad(q(r * r1, h1, -w1), q(r * r1, h1, w1), q(r * r0, h0 - 0.05, w0), q(r * r0, h0 - 0.05, -w0)); }
  }
  for (let i = 0; i < 4; i++) { const a = turn + Math.PI / 4 + (i * Math.PI) / 2, u = Math.sin(a), v = Math.cos(a); s.bar([x + u * r * 1.05, y + h * 0.62, z + v * r * 1.05], [x + u * r * 1.72, y + h * 0.84, z + v * r * 1.72], r * 0.3, r * 0.34); s.lathe([[0.01, -r * 0.2], [r * 0.2, -r * 0.1], [r * 0.2, r * 0.1], [0.01, r * 0.2]], x + u * r * 1.68, y + h * 0.77, z + v * r * 1.68, 6); }
  const slab: P2[] = []; for (let i = 0; i < 4; i++) { const a = turn + Math.PI / 4 + (i * Math.PI) / 2, b = a + Math.PI / 4; for (const [e, k] of [[a - 0.1, 1.9], [a + 0.1, 1.9], [b, 1.18]] as const) slab.push([x + Math.sin(e) * r * k, z + Math.cos(e) * r * k]); }
  const ring = outward(slab); s.sweep(ring, [[0, h * 0.86], [r * 0.08, h * 0.93], [r * 0.08, h]], true, y); s.lid(offset(ring, r * 0.08, true), y + h);
}
/** A fluted column with base and Corinthian capital, `h` high overall. */
export function column(s: Soup, x: number, y: number, z: number, h: number, r: number, fine = true, flutes = 20): void {
  const cap = r * 2.3, base = r * 1; s.box(x - r * 1.4, x + r * 1.4, y, y + base * 0.34, z - r * 1.4, z + r * 1.4, 'd');
  s.lathe([[r * 1.36, base * 0.34], [r * 1.42, base * 0.46], [r * 1.36, base * 0.6], [r * 1.14, base * 0.66], [r * 1.12, base * 0.76], [r * 1.24, base * 0.84], [r * 1.02, base]], x, y, z, 16);
  s.lathe([[r, base], [r * 0.985, h * 0.4], [r * 0.86, h - cap]], x, y, z, flutes * 2, 0.07); s.shaded(0.72, () => capital(s, x, y + h - cap, z, r * 0.86, cap, fine));
}
/** Flat pilaster with a leafy capital against a wall. */
export function pilaster(s: Soup, x: number, y0: number, y1: number, w: number, z = 0, d = 0.22): void {
  s.box(x - w * 0.6, x + w * 0.6, y0, y0 + w * 0.5, z, z + d + 0.08, 'bd'); s.box(x - w / 2, x + w / 2, y0 + w * 0.5, y1 - w * 1.15, z, z + d, 'bdu');
  const y = y1 - w * 1.15, h = w * 1.15; for (let i = 0; i < 5; i++) for (const [k, lo, hi] of [[0, 0.02, 0.42], [0.5, 0.08, 0.76]] as const) { const m = x + ((i + k - 2.25) / 5) * w * 1.05, a = w * 0.095; s.quad([m - a, y + lo * h, z + d], [m + a, y + lo * h, z + d], [m + a, y + hi * h, z + d + w * 0.17], [m - a, y + hi * h, z + d + w * 0.17]); s.tri([m - a, y + hi * h, z + d + w * 0.17], [m + a, y + hi * h, z + d + w * 0.17], [m, y + hi * h - h * 0.12, z + d + w * 0.22]); }
  s.box(x - w * 0.5, x + w * 0.5, y, y1, z, z + d, 'bdu'); s.box(x - w * 0.72, x + w * 0.72, y1 - h * 0.14, y1, z, z + d + w * 0.24, 'b'); for (const k of [-1, 1]) s.box(x + k * w * 0.58 - w * 0.12, x + k * w * 0.58 + w * 0.12, y1 - h * 0.36, y1 - h * 0.14, z, z + d + w * 0.2, 'b');
}
/** Balustrade along a straight line in the local frame: plinth, turned balusters, rail, with piers. */
export function balustrade(s: Soup, x0: number, x1: number, y: number, z: number, h = 1.1, fine = false, pier = 5.5, d = 0.34): void {
  const L = x1 - x0, n = Math.max(1, Math.round(L / pier)); s.box(x0, x1, y, y + h * 0.18, z - d / 2, z + d / 2, 'd'); s.box(x0, x1, y + h * 0.84, y + h, z - d / 2 - 0.03, z + d / 2 + 0.03);
  for (let i = 0; i <= n; i++) { const x = x0 + (i * L) / n, w = 0.36; s.box(Math.max(x0, x - w), Math.min(x1, x + w), y, y + h + 0.05, z - d / 2 - 0.05, z + d / 2 + 0.05, 'd'); }
  for (let i = 0; i < n; i++) { const a = x0 + (i * L) / n + 0.5, b = x0 + ((i + 1) * L) / n - 0.5, m = Math.max(1, Math.round((b - a) / 0.34)); for (let k = 0; k < m; k++) { const x = a + ((k + 0.5) * (b - a)) / m, r = h * 0.085; if (fine) s.lathe([[r * 0.85, h * 0.18], [r * 1.1, h * 0.3], [r * 1.15, h * 0.4], [r * 0.5, h * 0.62], [r * 0.9, h * 0.84]], x, y, z, 6); else { s.box(x - r, x + r, y + h * 0.18, y + h * 0.5, z - r, z + r, 'dub'); s.box(x - r * 0.6, x + r * 0.6, y + h * 0.5, y + h * 0.84, z - r * 0.6, z + r * 0.6, 'dub'); } } }
}

// ---- materials
const h2 = (a: N, b: N): N => fract(sin(dot(vec2(a, b), vec2(12.9898, 78.233))).mul(43758.5453));
const lum = (c: N): N => dot(c, vec3(0.2126, 0.7152, 0.0722));
const line = (x: N, w: number, px: N): N => float(w).sub(x).div(px).add(0.5).clamp(0, 1);

/** Every solid thing in the square. */
export function masonry(s: Surfaces, dusk: N): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial(), tone: N = varying(attribute('tone', 'vec4')), flood: N = varying(attribute('flood', 'vec4')), kind: N = floor(tone.w.mul(255).add(0.5)), is = (...k: number[]): N => k.map((q) => float(1).sub(kind.sub(q).abs().clamp(0, 1))).reduce((a, b) => max(a, b));
  const K = KIND, n: N = normalize(normalWorldGeometry), p: N = positionWorld, up = vec3(0, 1, 0), T: N = normalize(cross(up, n).add(vec3(0.0001, 0, 0))), flat: N = smoothstep(0.6, 0.75, abs(n.y)), dist: N = cameraPosition.sub(p).length();
  const u: N = mix(dot(p, T), p.x, flat), v: N = mix(p.y, p.z, flat), pu: N = fwidth(u).max(0.0005), pv: N = fwidth(v).max(0.0005), st: N = vec2(u, v);
  const stoneA: N = lum(texture(s.concrete_floor_worn_02.diff, st.div(2.3)).rgb).div(0.15), stoneB: N = lum(texture(s.concrete_floor_worn_02.diff, st.div(9.7)).rgb).div(0.15), wood: N = lum(texture(s.weathered_planks.diff, vec2(v, u).div(1.4)).rgb).div(0.2);
  // courses of stone, each block its own shade, joints fading out before they shimmer
  const course = (sx: number, sy: number, w: number): { block: N; joint: N } => { const row: N = floor(v.div(sy)), x: N = u.div(sx).add(row.mul(0.5)).add(h2(row, float(3)).mul(0.3)), fade: N = float(1).sub(max(pu.div(sx), pv.div(sy)).mul(2.6).clamp(0, 1)); return { block: mix(float(0.5), h2(floor(x), row), fade), joint: max(line(fract(x).mul(sx), w, pu), line(fract(v.div(sy)).mul(sy), w, pv)).mul(fade) }; };
  const ash = course(1.15, 0.46, 0.014), rus = course(1.5, 0.52, 0.05), sla = course(0.32, 0.24, 0.016);
  // weather: soot that gathers in streaks, paler where rain runs
  const streak: N = mx_noise_float(vec3(u.mul(1.3), v.mul(0.16), 3)), blotch: N = mx_noise_float(vec3(p.x.mul(0.21), p.y.mul(0.13), p.z.mul(0.21))), fleck: N = mx_noise_float(p.mul(2.7)), soft: N = smoothstep(260, 60, dist).mul(0.6).add(0.4);
  const soot: N = float(1).add(streak.mul(0.3).mul(soft)).add(blotch.mul(0.3)).add(fleck.mul(0.07).mul(soft)).sub(flat.mul(0.22)).sub(smoothstep(-0.55, -0.95, n.y).mul(0.12)), grain: N = stoneA.mul(0.5).add(stoneB.mul(0.5)).clamp(0.62, 1.35);
  const stone: N = is(K.ashlar, K.plain, K.rustic).add(is(K.granite).mul(0.35)), base: N = tone.xyz.pow(2.2); let c: N = base.mul(mix(float(1), soot.mul(grain), stone));
  c = c.mul(float(1).add(ash.block.sub(0.5).mul(0.3).sub(ash.joint.mul(0.42)).mul(is(K.ashlar)))).mul(float(1).add(rus.block.sub(0.5).mul(0.22).sub(rus.joint.mul(0.72)).mul(is(K.rustic))));
  c = c.mul(float(1).add(sla.block.sub(0.5).mul(0.6).sub(sla.joint.mul(0.5)).add(blotch.mul(0.35)).mul(is(K.slate)))).mul(float(1).add(streak.mul(0.35).add(fleck.mul(0.2)).add(line(fract(u.div(0.6)).mul(0.6), 0.04, pu).mul(0.35).mul(float(1).sub(pu.mul(3).clamp(0, 1)))).mul(is(K.lead))));
  c = c.mul(mix(float(1), wood.clamp(0.45, 1.5).mul(h2(floor(u.div(0.16)), float(7)).mul(0.5).add(0.72)).mul(float(1).sub(line(fract(u.div(0.16)).mul(0.16), 0.012, pu).mul(0.75).mul(float(1).sub(pu.mul(7).clamp(0, 1))))), is(K.wood))).mul(float(1).add(fleck.mul(0.35).add(mx_noise_float(p.mul(21)).mul(0.25).mul(soft)).mul(is(K.granite)))).mul(float(1).add(fleck.mul(0.5).add(streak.mul(0.4)).mul(is(K.bronze))));
  // floodlights at the foot of a wall: strongest low down, on faces and undersides turned to them, in uneven pools
  const L: N = vec2(flood.x, flood.y).mul(255).sub(128).div(127), high: N = flood.w.mul(51), out: N = n.x.mul(L.x).add(n.z.mul(L.y)), face: N = out.mul(0.62).sub(n.y.mul(0.5)).max(0).add(out.max(0).mul(0.2)).add(0.24), pools: N = mx_noise_float(vec3(p.x.mul(0.33), 2, p.z.mul(0.33))).mul(0.85).add(0.95).clamp(0.3, 1.8);
  const fall: N = float(1).div(high.mul(0.125).add(1).pow(1.6)), wash: N = c.mul(vec3(1, 0.56, 0.17)).mul(flood.z.mul(3)).mul(face).mul(fall).mul(pools).mul(mix(float(0.02), float(1), dusk));
  m.colorNode = c; m.emissiveNode = wash.add(c.mul(vec3(1, 0.68, 0.4)).mul(stone).mul(mix(float(0.13), n.y.max(0).mul(smoothstep(17, 11.5, p.y)).mul(0.12), flat)).mul(dusk)); // warm light bounced off the paving, and lamplight on the steps
  const wet: N = blotch.mul(0.3).add(0.5).clamp(0.3, 0.7);
  m.roughnessNode = float(0.88).sub(is(K.granite).mul(wet)).sub(is(K.lead).mul(0.36)).sub(is(K.slate).mul(0.4)).sub(is(K.iron).mul(0.42)).sub(is(K.bronze).mul(0.46)).sub(is(K.paint).mul(0.18)); m.metalnessNode = is(K.bronze).mul(0.72).add(is(K.lead).mul(0.12));
  const relief: N = mix(float(0), float(0.34), is(K.ashlar, K.plain, K.rustic)).mul(smoothstep(70, 12, dist)), tilt: N = texture(s.concrete_floor_worn_02.nor, st.div(2.3)).rgb.mul(2).sub(1); m.normalNode = transformNormalToView(normalize(n.add(T.mul(tilt.x.mul(relief))).add(up.mul(tilt.y.mul(relief)))));
  return m;
}
/** Every window: painted glazing bars, dark glass that mirrors the sky, and rooms with curtains and blinds where a light is on. */
export function glazing(dusk: N): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial(), a: N = varying(attribute('spot', 'vec4')), b: N = varying(attribute('sash', 'vec4')), r: N = varying(attribute('room', 'vec2')), x: N = a.x, y: N = a.y, w: N = a.z, h: N = a.w, seed: N = b.w, px: N = fwidth(x).max(0.001), py: N = fwidth(y).max(0.001);
  const pierced: N = smoothstep(0.92, 0.97, b.z), cell = (q: N, size: N, count: N, pq: N, bar: number): N => { const s: N = size.div(count), f: N = fract(q.div(s)).mul(s); return line(f.min(s.sub(f)), bar, pq); }, edge: N = max(line(x.min(w.sub(x)), 0.08, px), line(y.min(h.sub(y)), 0.08, py)), rail: N = line(abs(y.sub(h.mul(0.5))), 0.035, py), bars: N = max(max(max(cell(x, w, b.x, px, 0.016), cell(y, h, b.y, py, 0.016)).mul(float(1).sub(pierced)), max(cell(x, w, b.x, px, 0.05), cell(y, h, b.y, py, 0.05)).mul(pierced)), max(edge, rail)).clamp(0, 1);
  const k = (n: number): N => fract(seed.mul(n)), side: N = x.min(w.sub(x)).div(w), drawn: N = smoothstep(k(7).mul(0.34).add(0.02), k(7).mul(0.34), side).mul(smoothstep(0.35, 0.45, k(13))), blind: N = smoothstep(0, 0.02, y.div(h).sub(float(1).sub(k(29).mul(0.6)))).mul(smoothstep(0.55, 0.6, k(17)));
  const deep: N = mx_noise_float(vec3(x.mul(2.3), y.mul(1.7), seed.mul(90))).mul(0.4).add(0.8), room: N = mix(float(0.35), float(1.15), y.div(h)).mul(deep), folds: N = sin(x.mul(46)).mul(0.12).add(0.8), warm: N = mix(mix(vec3(1, 0.44, 0.12), vec3(1, 0.62, 0.27), k(41)), vec3(0.86, 0.95, 1), r.y.mul(0.75));
  const glow: N = warm.mul(mix(mix(room, folds.mul(0.55), drawn), float(0.95), blind)).mul(r.x), glass: N = float(1).sub(bars); m.colorNode = mix(vec3(0.014, 0.017, 0.02).add(vec3(0.05, 0.045, 0.036).mul(max(drawn, blind).mul(0.8))), vec3(0.62, 0.58, 0.5).mul(b.z), bars);
  m.emissiveNode = glow.mul(glass.add(0.12)).add(vec3(0.42, 0.2, 0.05).mul(bars).mul(pierced)).mul(mix(float(0.12), float(0.95), dusk)); m.roughnessNode = mix(float(0.07), float(0.6), bars); m.metalnessNode = float(0); m.envMapIntensity = 0.35;
  const n: N = normalWorldGeometry, T: N = cross(vec3(0, 1, 0), n); m.normalNode = transformNormalToView(normalize(n.add(T.mul(k(53).sub(0.5).mul(0.06))).add(vec3(0, 1, 0).mul(k(61).sub(0.5).mul(0.05)))));
  return m;
}

// ---- sculpture: solids melted together, then skinned (surface nets)
export type Field = (x: number, y: number, z: number) => number;
export const melt = (k: number, ...d: number[]): number => { let a = d[0]!; for (let i = 1; i < d.length; i++) { const b = d[i]!, h = Math.max(k - Math.abs(a - b), 0) / k; a = Math.min(a, b) - h * h * k * 0.25; } return a; };
export const egg = (x: number, y: number, z: number, cx: number, cy: number, cz: number, rx: number, ry: number, rz: number): number => { const a = (x - cx) / rx, b = (y - cy) / ry, c = (z - cz) / rz, k = Math.hypot(a, b, c), g = Math.hypot(a / rx, b / ry, c / rz); return g < 1e-6 ? -Math.min(rx, ry, rz) : (k * (k - 1)) / g; };
export const limb = (x: number, y: number, z: number, a: P3, b: P3, ra: number, rb = ra): number => { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], t = Math.max(0, Math.min(1, ((x - a[0]) * ux + (y - a[1]) * uy + (z - a[2]) * uz) / (ux * ux + uy * uy + uz * uz || 1))); return Math.hypot(x - a[0] - ux * t, y - a[1] - uy * t, z - a[2] - uz * t) - (ra + (rb - ra) * t); };
export function sculpt(f: Field, lo: P3, hi: P3, cell: number): BufferGeometry {
  const nx = Math.ceil((hi[0] - lo[0]) / cell) + 1, ny = Math.ceil((hi[1] - lo[1]) / cell) + 1, nz = Math.ceil((hi[2] - lo[2]) / cell) + 1, v = new Float32Array(nx * ny * nz), id = new Int32Array(nx * ny * nz).fill(-1), at = (i: number, j: number, k: number) => i + nx * (j + ny * k), pos: number[] = [], nor: number[] = [], idx: number[] = [];
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) v[at(i, j, k)] = f(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let sx = 0, sy = 0, sz = 0, c = 0; const edge = (a: P3, b: P3) => { const p = v[at(i + a[0], j + a[1], k + a[2])]!, q = v[at(i + b[0], j + b[1], k + b[2])]!; if (p < 0 === q < 0) return; const t = p / (p - q); sx += a[0] + (b[0] - a[0]) * t; sy += a[1] + (b[1] - a[1]) * t; sz += a[2] + (b[2] - a[2]) * t; c++; };
    for (const a of [0, 1]) for (const b of [0, 1]) { edge([0, a, b], [1, a, b]); edge([a, 0, b], [a, 1, b]); edge([a, b, 0], [a, b, 1]); } if (!c) continue;
    const x = lo[0] + (i + sx / c) * cell, y = lo[1] + (j + sy / c) * cell, z = lo[2] + (k + sz / c) * cell, e = cell * 0.35, gx = f(x + e, y, z) - f(x - e, y, z), gy = f(x, y + e, z) - f(x, y - e, z), gz = f(x, y, z + e) - f(x, y, z - e), l = Math.hypot(gx, gy, gz) || 1; id[at(i, j, k)] = pos.length / 3; pos.push(x, y, z); nor.push(gx / l, gy / l, gz / l);
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const a = v[at(i, j, k)]! < 0, put = (q: [number, number, number, number], flip: boolean) => { if (q.some((w) => w < 0)) return; const [p, r, s, t] = flip ? [q[3], q[2], q[1], q[0]] : q; idx.push(p!, r!, s!, p!, s!, t!); };
    if (a !== v[at(i + 1, j, k)]! < 0) put([id[at(i, j - 1, k - 1)]!, id[at(i, j, k - 1)]!, id[at(i, j, k)]!, id[at(i, j - 1, k)]!], !a); if (a !== v[at(i, j + 1, k)]! < 0) put([id[at(i - 1, j, k - 1)]!, id[at(i - 1, j, k)]!, id[at(i, j, k)]!, id[at(i, j, k - 1)]!], !a); if (a !== v[at(i, j, k + 1)]! < 0) put([id[at(i - 1, j - 1, k)]!, id[at(i, j - 1, k)]!, id[at(i, j, k)]!, id[at(i - 1, j, k)]!], !a);
  }
  const g = new BufferGeometry(); g.setAttribute('position', floatAttr(pos, 3)); g.setAttribute('normal', floatAttr(nor, 3)); g.setIndex(idx); return g;
}
