// Tools for hand-built places: a pen that draws boxes, rods and windowed walls in its own turned frame, and one material that carries colour, glow and wear per point.
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, DoubleSide, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, ShapeUtils, Vector2, type Material } from 'three/webgpu';
import { attribute, float, mix, mx_noise_float, positionWorld, vec3 } from 'three/tsl';
import { MAIN_ONLY } from '../render/layers.ts';

export type P3 = [number, number, number];
export type P2 = [number, number];
/** glow: colour given off after dark, with its strength. rough, metal: how it takes light. wear: 0 clean, 1 rain-streaked concrete. */
export interface Paint { glow?: number; power?: number; rough?: number; metal?: number; wear?: number }
/** Wall styles of the shared building material that have windows. */
export const WALL = { stock: 0, red: 1, portland: 2, render: 3, glass: 4, slate: 6, stone: 7, blind: 8, paving: 10, metal: 11 } as const;
const lin = new Map<number, P3>(), linear = (c: number): P3 => { let v = lin.get(c); if (!v) { v = new Color(c).toArray() as P3; lin.set(c, v); } return v; };
const K = 65535 / 50;

export class Pen {
  private p: number[] = []; private c: number[] = []; private g: number[] = []; private s: number[] = [];
  private wp: number[] = []; private wl: number[] = []; private ww: number[] = [];
  private ca = 1; private sa = 0; private ox = 0; private oy = 0; private oz = 0;
  /** Move the pen's own axes: u runs `degrees` from east towards south, v a quarter turn further, y up. */
  frame(x: number, y: number, z: number, degrees = 0): this { this.ox = x; this.oy = y; this.oz = z; this.ca = Math.cos((degrees * Math.PI) / 180); this.sa = Math.sin((degrees * Math.PI) / 180); return this; }
  at(u: number, y: number, v: number): P3 { return [this.ox + u * this.ca - v * this.sa, this.oy + y, this.oz + u * this.sa + v * this.ca]; }

  tri(a: P3, b: P3, c: P3, color: number, o: Paint = {}, glows?: [number, number, number]): void {
    const k = linear(color), g = o.glow === undefined ? [0, 0, 0] : linear(o.glow), w = o.power ?? 1;
    [a, b, c].forEach((q, i) => { const m = w * (glows ? glows[i]! : 1); this.p.push(...this.at(...q)); this.c.push(...k); this.g.push(g[0]! * m, g[1]! * m, g[2]! * m); this.s.push(o.rough ?? 0.75, o.metal ?? 0, o.wear ?? 0); });
  }
  /** Four corners in order. `fade` gives each corner its own share of the glow. */
  quad(a: P3, b: P3, c: P3, d: P3, color: number, o: Paint = {}, fade?: [number, number, number, number]): void {
    this.tri(a, b, c, color, o, fade && [fade[0], fade[1], fade[2]]); this.tri(a, c, d, color, o, fade && [fade[0], fade[2], fade[3]]);
  }
  /** Two opposite corners. */
  box(u0: number, y0: number, v0: number, u1: number, y1: number, v1: number, color: number, o: Paint = {}): void {
    const q = (i: number): P3 => [i & 1 ? u1 : u0, i & 2 ? y1 : y0, i & 4 ? v1 : v0];
    for (const [a, b, c, d] of [[0, 1, 3, 2], [4, 5, 7, 6], [0, 2, 6, 4], [1, 3, 7, 5], [2, 3, 7, 6], [0, 1, 5, 4]] as const) this.quad(q(a), q(b), q(c), q(d), color, o);
  }
  /** A tapering rod with `n` sides and open ends. */
  rod(a: P3, b: P3, r0: number, color: number, o: Paint = {}, n = 4, r1 = r0): void {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(d[0]!, d[1]!, d[2]!) || 1, x = d[0]! / L, y = d[1]! / L, z = d[2]! / L;
    const e: P3 = Math.abs(y) < 0.9 ? [z, 0, -x] : [0, -z, y], el = Math.hypot(...e), s: P3 = [e[0] / el, e[1] / el, e[2] / el], t: P3 = [y * s[2] - z * s[1], z * s[0] - x * s[2], x * s[1] - y * s[0]];
    const ring = (c: P3, r: number, i: number): P3 => { const q = ((i + 0.5) / n) * Math.PI * 2, u = Math.cos(q) * r, w = Math.sin(q) * r; return [c[0] + s[0] * u + t[0] * w, c[1] + s[1] * u + t[1] * w, c[2] + s[2] * u + t[2] * w]; };
    for (let i = 0; i < n; i++) this.quad(ring(a, r0, i), ring(a, r0, i + 1), ring(b, r1, i + 1), ring(b, r1, i), color, o);
  }
  path(pts: P3[], r: number, color: number, o: Paint = {}, n = 4): void { for (let i = 1; i < pts.length; i++) this.rod(pts[i - 1]!, pts[i]!, r, color, o, n); }
  /** Round shape about an upright axis from [radius, height] pairs. */
  lathe(u: number, v: number, prof: P2[], color: number, o: Paint = {}, n = 10, turn = 0): void {
    for (let i = 0; i < n; i++) { const a = turn + (i / n) * 6.2832, b = turn + ((i + 1) / n) * 6.2832; for (let k = 1; k < prof.length; k++) { const [r0, y0] = prof[k - 1]!, [r1, y1] = prof[k]!, q = (r: number, y: number, t: number): P3 => [u + Math.cos(t) * r, y, v + Math.sin(t) * r]; if (r0 > 0) this.tri(q(r0, y0, a), q(r0, y0, b), q(r1, y1, b), color, o); if (r1 > 0) this.tri(q(r0, y0, a), q(r1, y1, b), q(r1, y1, a), color, o); } }
  }
  /** Egg shape; `from`, `to` cut it between two heights (-1 to 1). */
  egg(c: P3, r: P3, color: number, o: Paint = {}, nu = 10, nv = 6, from = -1, to = 1): void {
    const A = Math.asin(from), B = Math.asin(to), q = (i: number, k: number): P3 => { const a = (i / nu) * 6.2832, b = A + ((B - A) * k) / nv; return [c[0] + Math.cos(a) * Math.cos(b) * r[0], c[1] + Math.sin(b) * r[1], c[2] + Math.sin(a) * Math.cos(b) * r[2]]; };
    for (let i = 0; i < nu; i++) for (let k = 0; k < nv; k++) this.quad(q(i, k), q(i + 1, k), q(i + 1, k + 1), q(i, k + 1), color, o);
  }
  /** A small light: the fewest faces that still look round when tiny. */
  bulb(u: number, y: number, v: number, r: number, glow: number, power: number): void {
    const o = { glow, power }, a: P3 = [u, y + r, v], b: P3 = [u + r, y - r * 0.5, v], c: P3 = [u - r * 0.5, y - r * 0.5, v + r * 0.87], d: P3 = [u - r * 0.5, y - r * 0.5, v - r * 0.87];
    this.tri(a, b, c, 0x332a20, o); this.tri(a, c, d, 0x332a20, o); this.tri(a, d, b, 0x332a20, o); this.tri(b, c, d, 0x332a20, o);
  }
  /** Lights hanging in curves through the points. */
  string(pts: P3[], sag: number, gap: number, r: number, glow: number | number[], power: number): void {
    let n = 0; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1]!, b = pts[i]!, L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), m = Math.max(1, Math.round(L / gap)); for (let k = 0; k < m; k++, n++) { const f = k / m; this.bulb(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f - Math.sin(f * Math.PI) * sag, a[2] + (b[2] - a[2]) * f, r, typeof glow === 'number' ? glow : glow[n % glow.length]!, power); } }
  }
  /** Flat face of a many-sided outline at one height. */
  slab(ring: P2[], y: number | ((u: number, v: number) => number), color: number, o: Paint = {}): void {
    const f = typeof y === 'number' ? () => y : y; for (const [a, b, c] of ShapeUtils.triangulateShape(ring.map((q) => new Vector2(q[0], q[1])), []) as [number, number, number][]) { const q = (i: number): P3 => { const [u, v] = ring[i]!; return [u, f(u, v), v]; }; this.tri(q(a), q(b), q(c), color, o); }
  }
  prism(ring: P2[], y0: number, y1: number, color: number, o: Paint = {}, top = color): void {
    ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length]!; this.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], color, o); }); this.slab(ring, y1, top, o);
  }

  /** A wall of the shared building material, seen from the side where a to b runs left to right. Windows are laid out by that material from the length and height. */
  wall(a: P2, b: P2, y0: number, y1: number, style: number, color: number, seed = 0, ground = y0): void {
    const w = Math.hypot(b[0] - a[0], b[1] - a[1]), h = y1 - ground, l = [(style + (seed % 16) * 16) / 255, (color >> 16) / 255, ((color >> 8) & 255) / 255, (color & 255) / 255];
    const put = (q: P2, y: number, u: number): void => { this.wp.push(...this.at(q[0], y, q[1])); this.wl.push(...l); this.ww.push(u / K, w / K, (y - ground + 10) / K, h / K); };
    put(a, y0, 0); put(b, y0, w); put(b, y1, w); put(a, y0, 0); put(b, y1, w); put(a, y1, 0);
  }
  /** Windowed walls all round an outline, whichever way it is listed. */
  walls(ring: P2[], y0: number, y1: number, style: number, color: number, seed = 0, ground = y0): void {
    let area = 0; ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length]!; area += a[0] * b[1] - b[0] * a[1]; });
    ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length]!; if (Math.hypot(a[0] - b[0], a[1] - b[1]) > 0.02) this.wall(area > 0 ? b : a, area > 0 ? a : b, y0, y1, style, color, seed, ground); });
  }
  /** Plain piece of the shared building material without windows: paving, slates. */
  sheet(a: P3, b: P3, c: P3, d: P3, style: number, color: number, seed = 0): void {
    const l = [(style + (seed % 16) * 16) / 255, (color >> 16) / 255, ((color >> 8) & 255) / 255, (color & 255) / 255]; for (const q of [a, b, c, a, c, d]) { this.wp.push(...this.at(...q)); this.wl.push(...l); this.ww.push(0, 0, 0, 0); }
  }

  get size(): number { return (this.p.length + this.wp.length) / 9; }
  parts(): BufferGeometry {
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(this.c), 3)); g.setAttribute('shine', new BufferAttribute(new Float32Array(this.g), 3)); g.setAttribute('feel', new BufferAttribute(new Float32Array(this.s), 3));
    g.computeVertexNormals(); g.computeBoundingSphere(); return g;
  }
  windows(): BufferGeometry {
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(this.wp), 3)); g.setAttribute('look', new BufferAttribute(new Float32Array(this.wl), 4)); g.setAttribute('wall', new BufferAttribute(new Float32Array(this.ww), 4)); g.computeVertexNormals(); g.computeBoundingSphere(); return g;
  }
  /** The finished piece: one mesh for hand-painted parts, one for windowed walls. */
  meshes(name: string, kit: Material, building: Material, cast = true): Mesh[] {
    const out: Mesh[] = []; for (const [g, m] of [[this.p.length ? this.parts() : null, kit], [this.wp.length ? this.windows() : null, building]] as const) { if (!g) continue; const o = new Mesh(g, m); o.name = `${name}-${m === kit ? 'parts' : 'walls'}`; o.castShadow = cast; o.receiveShadow = true; o.matrixAutoUpdate = false; out.push(o); } return out;
  }
}

let shared: MeshStandardNodeMaterial | null = null;
/** Colour, glow and wear all come with the points, so one material covers steel, timber, concrete, canvas and lamps. */
export function kitMaterial(lamps: { value: number }): MeshStandardNodeMaterial {
  if (shared) return shared; const m = shared = new MeshStandardNodeMaterial({ side: DoubleSide }), feel = attribute('feel', 'vec3'), p = positionWorld, dusk = lamps as never;
  const streak = mx_noise_float(vec3(p.x.add(p.z).mul(0.8), p.y.mul(0.09), p.z.sub(p.x).mul(0.8))).mul(0.5).add(mx_noise_float(p.mul(0.21)).mul(0.6)), board = mx_noise_float(vec3(p.x.mul(0.3), p.y.mul(3.1), p.z.mul(0.3))).mul(0.22);
  const dirt = streak.add(board).mul(feel.z).mul(0.55).add(mx_noise_float(p.mul(1.7)).mul(0.06));
  m.colorNode = attribute('color', 'vec3').mul(float(1).add(dirt).clamp(0.45, 1.35)); m.roughnessNode = feel.x; m.metalnessNode = feel.y;
  m.emissiveNode = attribute('shine', 'vec3').mul(mix(float(0.22), float(1), dusk)).mul(float(1).add(dirt.mul(0.8)).max(0.2)); return m;
}
export interface Pool { x: number; z: number; r: number; color: number; power: number; y: number | ((x: number, z: number) => number) }
/** Light that lamps and stalls throw on the ground: soft discs added over the paving, one mesh for all of them. */
export function pools(list: Pool[], lamps: { value: number }): Mesh {
  const p: number[] = [], c: number[] = [], RINGS = [[0, 1], [0.22, 0.72], [0.5, 0.27], [0.78, 0.06], [1, 0]] as const, N = 10;
  for (const q of list) { const k = linear(q.color), put = (i: number, n: number): void => { const [f, w] = RINGS[i]!, t = (n / N) * 6.28319, x = q.x + Math.cos(t) * f * q.r, z = q.z + Math.sin(t) * f * q.r; p.push(x, (typeof q.y === 'number' ? q.y : q.y(x, z)) + 0.05, z); c.push(k[0] * w * q.power, k[1] * w * q.power, k[2] * w * q.power); }; for (let i = 0; i < 4; i++) for (let n = 0; n < N; n++) { put(i, n); put(i + 1, n + 1); put(i + 1, n); if (i) { put(i, n); put(i, n + 1); put(i + 1, n + 1); } } }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(c), 3)); g.computeBoundingSphere();
  const m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, fog: false }), w = positionWorld; m.colorNode = attribute('color', 'vec3').mul(mix(float(0), float(1), lamps as never)).mul(mx_noise_float(vec3(w.x.mul(0.9), 0, w.z.mul(0.9))).mul(0.25).add(1));
  const o = new Mesh(g, m); o.name = 'light-pools'; o.layers.set(MAIN_ONLY); o.matrixAutoUpdate = false; return o;
}
/** Repeatable random numbers. */
export const dice = (seed: number): (() => number) => { let s = seed * 7919 + 13; return () => { s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff; return s / 0x7fffffff; }; };
