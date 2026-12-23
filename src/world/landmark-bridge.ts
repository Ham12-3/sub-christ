// Hungerford Bridge: the riveted lattice girders each side of the tracks with their brick end towers and iron piers, and the white masts, rods and
// railings of the Golden Jubilee footbridges. Girder height and tower places from LIDAR; the 3.35 m panel is 14 to a 154 ft span; details from refs/hungerford-bridge.
import { DoubleSide, MeshStandardNodeMaterial, type BufferGeometry } from 'three/webgpu';
import { attribute, float, mix, mx_noise_float, positionWorld, smoothstep, vec3 } from 'three/tsl';
import type { StageData } from './data.ts';
import { Kit, type P3 } from './landmark-kit.ts';
import type { Track } from './track.ts';

const GREEN = 0x3f554b, LILAC = 0x8f8b88, PALE = 0x93a5b2, CREAM = 0xb9c0c0, BOLT = 0x93454a, CHORD = 0x7e7d86, DARK = 0x3b4043, PANEL = 3.35, TOP = 2.95;
/** Brick towers at the river's edge: distance along the track, metres to the right. */
const TOWERS: [number, number][] = [[2435.4, -21.6], [2435.4, 10.4], [2641.2, -18.6], [2641.2, 12.6]];

export function girders(d: StageData, t: Track): { iron: BufferGeometry; brick: BufferGeometry } {
  const k = new Kit(1), b = new Kit(1), s0 = 2352, s1 = 2668;
  const mid = (i: 1 | 2) => { const v = d.hungerford.filter((q) => q[0] > 2400 && q[0] < 2590).map((q) => q[i]).sort((x, y) => x - y); return v[Math.floor(v.length / 2)]!; };
  for (const off of [mid(1) + 0.6, mid(2) - 0.6]) {
    const sg = Math.sign(off), P = (s: number, h: number, o = 0): P3 => { const q = t.at(s, off + sg * o, h); return [q.x, q.y, q.z]; };
    /** A flat plate in the plane of the girder, `o` metres outside its middle, facing in (-1) or out (1). */
    const plate = (s: number, q: number, y0: number, y1: number, o: number, f: number, c: number, pitch: number, point = 0) => { const m = (y0 + y1) / 2, h = y1 - y0, pts: [number, number][] = point ? [[s, m], [s + point, y0], [q - point, y0], [q, m], [q - point, y1], [s + point, y1]] : [[s, y0], [q, y0], [q, y1], [s, y1]]; k.face(pts.map(([x, y]) => P(x, y, o)), c, P((s + q) / 2, m, o - f * 2), { uv: pts.map(([x, y]) => [x - s0, y - y0]), w: h, h: pitch }); };
    const lattice = (a: P3, z: P3, wide: number, c: number) => { k.bar(a, z, wide, 0.05, c, P(0, 0).map((v, i) => v - P(0, 1)[i]!) as P3); };
    const bolt = (s: number, y: number, o: number, f: number, r: number, c: number, deep = 0.07) => { if (r > 0.11) k.tube(P(s, y, o), P(s, y, o + f * deep * 0.35), r * 1.25, r * 1.25, 8, c, true); k.tube(P(s, y, o + f * deep * 0.3), P(s, y, o + f * deep), r, r * 0.92, 6, c, true); };
    let n = 0;
    for (let s = s0; s < s1; s += PANEL, n++) {
      if (TOWERS.some(([q, o]) => Math.sign(o) === sg && s + PANEL > q - 2.8 && s < q + 2.8)) continue;
      const e = s + PANEL, y0 = TOP - 0.42, y1 = TOP + 0.38;
      // top beam: grey-lilac between dark green shields on our side, all green outside, under a wide cap plate
      plate(s, e, y0, y1, -0.36, -1, GREEN, 0.19); plate(s + 0.52, e - 0.52, y0 + 0.05, y1 - 0.12, -0.372, -1, n % 5 === 2 ? 0x86807c : LILAC, 0.19, 0.16); plate(s, e, y0, y1, 0.36, 1, GREEN, 0.3);
      k.bar(P(s, y1 + 0.03), P(e, y1 + 0.03), 0.06, 0.98, GREEN).bar(P(s, y1 - 0.045, -0.4), P(e, y1 - 0.045, -0.4), 0.09, 0.1, GREEN).bar(P(s, y0, 0), P(e, y0, 0), 0.03, 0.8, DARK); if (n % 4 === 0) k.bar(P(s - 0.4, y1 + 0.075), P(s + 0.4, y1 + 0.075), 0.03, 0.8, GREEN);
      // bottom beam, with the ends of the cross girders hanging below it
      plate(s, e, -0.72, -0.12, -0.36, -1, CHORD, 0.24); plate(s, e, -0.72, -0.12, 0.36, 1, CHORD, 0.24); k.bar(P(s, -0.1), P(e, -0.1), 0.05, 0.86, CHORD); for (const q of [-0.17, 0.17]) k.bar(P(s + q, -1.6, 0.44), P(s + q, 0, 0.44), 0.12, 0.16, DARK, P(s + 1, 0).map((v, i) => v - P(s, 0)[i]!) as P3); k.block(P(s, -1.35, -0.4), P(s + 0.2, 0).map((v, i) => v - P(s, 0)[i]!) as P3, [0, 0.42, 0], P(s, 0, 0.85).map((v, i) => v - P(s, 0)[i]!) as P3, DARK);
      // crossed flat bars: pale blue-grey on our side, green outside, each with a bolt where they cross
      for (const [o, c, f] of [[-0.27, PALE, -1], [0.3, GREEN, 1]] as const) { lattice(P(s + 0.32, y0 + 0.05, o), P(e - 0.12, -0.12, o), 0.27, c); lattice(P(e - 0.32, y0 + 0.05, o + 0.055), P(s + 0.12, -0.12, o + 0.055), 0.27, c); bolt(s + PANEL / 2, (y0 - 0.1) / 2, o - (f < 0 ? 0.03 : -0.09), f, 0.055, f < 0 ? BOLT : GREEN); }
      // the hanger: a long eye-plate on a big pin, a second post behind it, and round rungs between
      k.tube(P(s, TOP, -0.375), P(s, TOP, -0.435), 0.25, 0.25, 12, CREAM, true); k.face([P(s - 0.21, TOP - 0.05, -0.43), P(s + 0.21, TOP - 0.05, -0.43), P(s + 0.085, TOP - 0.62, -0.43), P(s - 0.085, TOP - 0.62, -0.43)], CREAM, P(s, TOP, 1)); k.bar(P(s, TOP - 0.6, -0.41), P(s, -0.5, -0.41), 0.17, 0.05, CREAM, P(s + 1, 0).map((v, i) => v - P(s, 0)[i]!) as P3); bolt(s, TOP, -0.43, -1, 0.135, n % 7 === 3 ? 0x7a5a52 : BOLT, 0.11); bolt(s, -0.42, -0.43, -1, 0.1, CHORD);
      k.bar(P(s + 0.36, y0, 0.05), P(s + 0.36, -0.12, 0.05), 0.12, 0.1, 0xaeb4b0); for (let y = 0.25; y < y0; y += 0.52) k.tube(P(s, y, -0.38), P(s + 0.36, y + 0.03, 0.02), 0.035, 0.035, 4, CREAM);
      k.tube(P(s, TOP, 0.37), P(s, TOP, 0.42), 0.24, 0.24, 8, GREEN, true); bolt(s, TOP, 0.42, 1, 0.13, GREEN, 0.1); k.bar(P(s, TOP, 0.4), P(s, -0.5, 0.4), 0.16, 0.05, GREEN, P(s + 1, 0).map((v, i) => v - P(s, 0)[i]!) as P3);
      k.tube(P(s, 0.62, 0.45), P(e, 0.62, 0.45), 0.03, 0.03, 4, GREEN);
    }
  }
  // iron cylinders in the river under every span, on wider brick and concrete feet
  for (let s = 2455; s < 2640; s += 50) for (const off of [-17, -8, 1, 8]) { const o = t.at(s, off, -1.6); k.tube([o.x, 4.4, o.z], [o.x, o.y, o.z], 1.75, 1.75, 16, 0x4f5659).tube([o.x, o.y - 1.6, o.z], [o.x, o.y - 1.2, o.z], 1.9, 1.9, 16, 0x5f4a3c, true).tube([o.x, -3, o.z], [o.x, 4.5, o.z], 2.5, 2.4, 16, 0x6b6252, true); }
  // the brick towers: red panels in a stone frame under a rounded stone hood
  for (const [s, off] of TOWERS) {
    const o = t.at(s, off), u = [Math.sin(o.heading), -Math.cos(o.heading)] as const, w = [Math.cos(o.heading), Math.sin(o.heading)] as const; b.at = (p) => [o.x + u[0] * p[0] + w[0] * p[2], o.y + p[1], o.z + u[1] * p[0] + w[1] * p[2]];
    const W = 2.75, D = 1.25, Y = 5.7, arc = (r: number, y = Y): [number, number][] => Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * Math.PI; return [Math.cos(a) * r, y + Math.sin(a) * r * 0.98]; });
    b.style = 1; b.box(W * 2, 21, D * 2, 0, Y - 10.5, 0, 0x5e3c30, '2'); const front = [...arc(W * 0.86)];
    for (const f of [-1, 1]) { b.style = 1; b.face([[-W * 0.86, Y, f * D], [W * 0.86, Y, f * D], ...front.map(([x, y]): P3 => [x, y, f * D])], 0x5e3c30, [0, Y, 0]); b.style = 2; for (const x of [-W + 0.3, W - 0.3]) for (let y = -0.4; y < Y - 0.3; y += 0.92) b.box((Math.round(y / 0.92) % 2 ? 0.75 : 0.55), 0.86, 0.12, x, y + 0.45, f * (D + 0.05), 0x6a5d4b); b.style = 1; b.box(W * 1.35, 3.1, 0.06, 0, 2.7, f * (D + 0.01), 0x50342a); b.style = 2; for (const y of [1.05, 4.4]) b.box(W * 1.5, 0.2, 0.16, 0, y, f * (D + 0.06), 0x6a5d4b); }
    b.style = 2; b.box(W * 2 + 0.5, 0.42, D * 2 + 0.5, 0, Y, 0, 0x6f6250); b.box(W * 2 + 0.4, 0.5, D * 2 + 0.4, 0, -0.2, 0, 0x6a5d4b);
    // shoulders and rolled stone scrolls where the hood springs
    for (const e of [-1, 1]) { b.box(0.75, 0.3, D * 2 + 1.1, e * (W + 0.3), Y - 0.28, 0, 0x5c5143); b.box(0.5, 0.5, D * 2 + 0.7, e * (W + 0.12), Y - 0.72, 0, 0x4f463a); b.tube([e * (W + 0.42), Y + 0.5, -D - 0.32], [e * (W + 0.42), Y + 0.5, D + 0.32], 0.5, 0.5, 14, 0x5a4f41, true); b.tube([e * (W + 0.42), Y + 0.5, -D - 0.38], [e * (W + 0.42), Y + 0.5, D + 0.38], 0.24, 0.24, 10, 0x463e33, true); }
    const hi = arc(W * 1.03, Y + 0.12), lo = arc(W * 0.8, Y + 0.12); for (let i = 0; i < 12; i++) { const q = (z: number, r: [number, number]): P3 => [r[0], r[1], z], m: P3 = [0, Y, 0]; b.face([q(-D - 0.25, hi[i]!), q(D + 0.25, hi[i]!), q(D + 0.25, hi[i + 1]!), q(-D - 0.25, hi[i + 1]!)], 0x6f6250, m); for (const f of [-1, 1]) { b.face([q(f * (D + 0.25), hi[i]!), q(f * (D + 0.25), hi[i + 1]!), q(f * (D + 0.25), lo[i + 1]!), q(f * (D + 0.25), lo[i]!)], i % 2 ? 0x6f6250 : 0x625644, [0, Y, 0]); b.face([q(f * (D + 0.25), lo[i]!), q(f * D, lo[i]!), q(f * D, lo[i + 1]!), q(f * (D + 0.25), lo[i + 1]!)], 0x4f4538, [lo[i]![0] * 2, lo[i]![1] + 2, 0]); } }
  }
  return { iron: k.build(), brick: b.build() };
}

/** Slim tapered white masts leaning out over each footbridge, with pointed heads, ear plates and two fans of rods; and the deck's steel railings. */
export function masts(t: Track): { white: BufferGeometry; rails: BufferGeometry; lights: BufferGeometry } {
  const k = new Kit(15), r = new Kit(11), g = new Kit(15), W = 0xf1f3f4, STEEL = 0xa9afb3, DECK = 11.9;
  for (const [inner, outer] of [[-28.4, -33.1], [16.6, 21]] as const) {
    const sg = Math.sign(outer), P = (s: number, o: number, y: number): P3 => { const q = t.at(s, o); return [q.x, y, q.z]; }, along = (s: number): P3 => { const q = t.at(s); return [Math.sin(q.heading), 0, -Math.cos(q.heading)]; };
    // stations 50 m apart; two masts spread apart at each bank. [foot, head] along the track
    for (const [s, h] of [[2447, 2442], [2453, 2457], [2505, 2508], [2555, 2558], [2605, 2608], [2651, 2656], [2663, 2658]] as const) {
      const foot = P(s, inner - sg * 1.7, 3.2), head = P(h, (inner + outer) / 2 + sg * 1.6, 31), at = (f: number): P3 => [0, 1, 2].map((i) => foot[i]! + (head[i]! - foot[i]!) * f) as P3, R = [0.24, 0.35, 0.42, 0.42, 0.34, 0.25], F = [0, 0.12, 0.35, 0.6, 0.82, 0.93];
      for (let i = 0; i < 5; i++) k.tube(at(F[i]!), at(F[i + 1]!), R[i]!, R[i + 1]!, 14, W);
      k.tube(at(0.928), at(0.94), 0.36, 0.36, 12, 0xd4d8da, true).tube(at(0.935), at(0.98), 0.25, 0.2, 12, W).tube(at(0.98), at(1.025), 0.2, 0.015, 10, 0xdfe3e5); k.tube(P(s, inner - sg * 1.7, 0), foot, 1.9, 1.7, 14, 0x8a8577, true);
      // ear plates each way along the bridge; rods leave their lower edge
      const dir = along(h); for (const e of [-1, 1]) {
        const c = at(0.965), low = at(0.865), tip: P3 = [c[0] + dir[0] * e * 1.15, c[1] - 0.95, c[2] + dir[2] * e * 1.15]; k.face([c, tip, low], W, [c[0] + dir[2], c[1], c[2] - dir[0]]); k.face([c, tip, low], W, [c[0] - dir[2], c[1], c[2] + dir[0]]);
        for (let i = 1; i <= 9; i++) for (const o of [inner, outer]) { const f = i / 9, a: P3 = [low[0] + (tip[0] - low[0]) * f, low[1] + (tip[1] - low[1]) * f, low[2] + (tip[2] - low[2]) * f], z = P(h + e * i * 2.62, o, DECK - 0.1); k.tube(a, z, 0.026, 0.026, 5, 0xb4babe); const q = (v: number): P3 => [0, 1, 2].map((m) => z[m]! + (a[m]! - z[m]!) * v) as P3; k.tube(q(0), q(0.05), 0.065, 0.05, 5, 0xc8cdd0); }
      }
      if (h === 2457) k.tube(P(2457, (inner + outer) / 2 + sg * 1.6, 30.2), P(2442, (inner + outer) / 2 + sg * 1.6, 30.2), 0.09, 0.09, 8, W); // a tie holds the heads of the pair at the south bank
      // struts from the railway pier to the hub under the deck
      const hub = P(s, inner - sg * 0.2, 8.4); k.tube(P(s, inner - sg * 0.2, 8.2), P(s + 0.35, inner - sg * 0.2, 8.6), 0.6, 0.6, 12, 0xd4d8da, true); for (const [q, o, y] of [[s - 3, inner - sg * 5, 8.9], [s + 3, inner - sg * 5, 8.9], [s, inner - sg * 4.4, 4.6], [s - 4, outer, DECK - 0.8], [s + 4, outer, DECK - 0.8]] as const) k.tube(hub, P(q, o, y), 0.13, 0.13, 8, W);
    }
    for (const [o, e] of [[inner, -sg], [outer, sg]] as const) {
      for (let s = 2358; s < 2678; s += 2.5) r.bar(P(s, o - e * 0.1, DECK), P(s, o + e * 0.22, DECK + 1.15), 0.09, 0.03, STEEL, along(s)); for (let s = 2358; s < 2676; s += 10) { const q = Math.min(2678, s + 10); r.tube(P(s, o + e * 0.24, DECK + 1.18), P(q, o + e * 0.24, DECK + 1.18), 0.045, 0.045, 6, 0xc3c8cb); for (const v of [0.2, 0.42, 0.64, 0.86]) r.tube(P(s, o - e * 0.1 + e * 0.32 * v, DECK + v * 1.15), P(q, o - e * 0.1 + e * 0.32 * v, DECK + v * 1.15), 0.014, 0.014, 3, STEEL); r.bar(P(s, o, DECK - 0.35), P(q, o, DECK - 0.35), 0.45, 0.2, 0xb7bdc0); }
      for (let s = 2360; s < 2676; s += 1.6) g.bar(P(s, o + e * 0.14, DECK + 1.06), P(s + 0.7, o + e * 0.14, DECK + 1.06), 0.05, 0.05, 0xdfeaff);
    }
  }
  return { white: k.build(), rails: r.build(), lights: g.build() };
}

/* eslint-disable @typescript-eslint/no-explicit-any -- TSL node types do not compose through helper functions */
type N = any;
/** White gloss paint, floodlit blue-white from the heads downwards once it is dusk (refs/charing-cross/112509903). */
export function mastMaterial(lamps: { value: number }): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial({ side: DoubleSide }), look: N = attribute('look', 'vec4'), y: N = positionWorld.y, paint: N = vec3(look.y, look.z, look.w).pow(2.2), streak: N = mx_noise_float(vec3(positionWorld.x.mul(2), y.mul(0.3), positionWorld.z.mul(2)));
  m.colorNode = paint.mul(float(0.94).add(streak.mul(0.1))); m.roughnessNode = float(0.32); m.metalnessNode = float(0);
  m.emissiveNode = paint.mul(vec3(0.5, 0.66, 1)).mul(mix(float(0.012), float(0.2), smoothstep(16, 31, y).pow(2))).mul(mix(float(0.12), float(1.15), lamps as unknown as N)); return m;
}
/* eslint-enable */
