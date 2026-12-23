// Abbey Wood as it stands (photos 118550521, 119572625, 119110119): two island platforms with an outer track beyond each, glass canopies on tapered steel ribs,
// a covered bridge with stairs down to both islands, single masts on the Elizabeth line side only, a timber fence on the left and ribbed steel on the right.
// The three running lanes take the place of the two middle tracks, so everything outside them stands a little further out (tools/geo/build_stage2.py).
import { Mesh, PlaneGeometry, type Material } from 'three/webgpu';
import { Rng } from '../core/rng.ts';
import { swag, tree } from './greenery.ts';
import { seq, type Lay } from './lay.ts';
import { board } from './print.ts';
import { Pen, type P3 } from './southbank-kit.ts';
import type { Track } from './track.ts';

export const HALT = { a: 46, b: 292, top: 0.92, edge: 5.05 } as const;
const BRIDGES = [132.9, 283.5], ROOF = [46, 106] as const, BEAM = [106, 200] as const, GREY = 0x8f989a, zinc = { rough: 0.45, metal: 0.65 }, steel = { rough: 0.5, metal: 0.3, wear: 0.5 };
/** Centre of the track beyond each platform, in metres to the right (positive) or left of the runner's line. */
export type Outer = [number, number][];
export const outerAt = (o: Outer, s: number, side: number): number => { const f = Math.max(0, Math.min(o.length - 1.001, s / 10)), i = Math.floor(f), k = side < 0 ? 0 : 1; return Math.abs(o[i]![k] + (o[i + 1]![k] - o[i]![k]) * (f - i)); };
/** Far edge and middle of a platform. */
export const farEdge = (o: Outer, s: number, side: number): number => outerAt(o, s, side) - 1.62;
export const middle = (o: Outer, s: number, side: number): number => (HALT.edge + farEdge(o, s, side)) / 2;

export function buildAbbeyWood(t: Track, outer: Outer, building: Material, kit: Material, lay: Lay): void {
  const { a: A, b: B, top: TOP, edge: E0 } = HALT, rng = new Rng(12), W = (s: number, r: number, u: number): P3 => { const p = t.at(s, r, u); return [p.x, p.y, p.z]; };
  const put = (k: Pen, a: number, b: number, name: string, far = 560) => { for (const m of k.meshes(name, kit, building)) lay.add(m, a, b, far); };
  const stairs = BRIDGES.flatMap((s) => (s < 200 ? [[s - 17, s - 2.2], [s + 2.2, s + 17]] : [[s - 17, s - 2.2]])) as [number, number][], inStairs = (s: number, pad = 0) => stairs.some(([x, y]) => s > x - pad && s < y + pad);

  for (const side of [-1, 1]) for (const a of seq(A, B, 24)) {
    const b = Math.min(B, a + 24), k = new Pen(), F = (s: number) => farEdge(outer, s, side), C = (s: number) => middle(outer, s, side), q = (s: number, r: number, u: number) => W(s, side * r, u);
    // surface: buff slabs along both edges, a white nosing, cream strip of raised dots, broad yellow line, dark tarmac between
    for (const s of seq(a, b, 6)) { const e = Math.min(b, s + 6);
      for (const [at, dir] of [[() => E0, 1], [F, -1]] as [(s: number) => number, number][]) {
        const band = (s0: number, s1: number, x0: number, x1: number, u: number, color: number, o = {}) => k.quad(q(s0, at(s0) + dir * x0, u), q(s1, at(s1) + dir * x0, u), q(s1, at(s1) + dir * x1, u), q(s0, at(s0) + dir * x1, u), color, o);
        band(s, e, 0, 0.09, TOP + 0.002, 0xd9d8d2, { rough: 0.7, wear: 1 }); band(s, e, 1.5, 1.66, TOP + 0.006, 0xd3a21c, { rough: 0.75, wear: 1 });
        for (let z = s; z < e - 0.01; z += 0.6) band(z + 0.004, Math.min(e, z + 0.596), 0.09, 0.68, TOP, rng.pick([0x837a68, 0x8a816f, 0x7b7362, 0x8f8674]), { rough: 0.9, wear: 1 });
        for (let z = s; z < e - 0.01; z += 0.4) for (const x of [0.69, 1.09]) { band(z + 0.004, Math.min(e, z + 0.396), x, x + 0.396, TOP + 0.003, rng.pick([0xb2925a, 0xbc9c64, 0xa88a54, 0xb79860]), { rough: 0.9, wear: 1 });
          if (z < 170 && dir > 0) for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { const u = z + 0.034 + i * 0.066, v = x + 0.034 + j * 0.066; band(u - 0.012, u + 0.012, v - 0.012, v + 0.012, TOP + 0.009, 0xd0b27a, { rough: 0.8 }); } }
        k.quad(q(s, at(s), TOP), q(e, at(e), TOP), q(e, at(e) + dir * 0.02, TOP - 0.1), q(s, at(s) + dir * 0.02, TOP - 0.1), 0xb9b6ad, { rough: 0.85, wear: 1 });
        k.quad(q(s, at(s) + dir * 0.12, -0.5), q(e, at(e) + dir * 0.12, -0.5), q(e, at(e) + dir * 0.12, TOP - 0.1), q(s, at(s) + dir * 0.12, TOP - 0.1), rng.pick([0x5a564f, 0x524f49, 0x605c54]), { rough: 0.95, wear: 1 }); k.quad(q(s + 0.02, at(s) + dir * 0.115, -0.5), q(s + 0.05, at(s) + dir * 0.115, -0.5), q(s + 0.05, at(s) + dir * 0.115, TOP - 0.1), q(s + 0.02, at(s) + dir * 0.115, TOP - 0.1), 0x26241f, {}); }
      k.quad(q(s, E0 + 1.5, TOP), q(e, E0 + 1.5, TOP), q(e, F(e) - 1.5, TOP), q(s, F(s) - 1.5, TOP), 0x47443f, { rough: 0.92, wear: 1 });
      if (rng.chance(0.5)) { const z = s + rng.range(0.5, 3), x = rng.range(E0 + 1.8, Math.max(E0 + 1.9, F(s) - 3.4)), l = rng.range(0.6, 2.4), w = rng.range(0.5, 1.3); k.quad(q(z, x, TOP + 0.003), q(z + l, x, TOP + 0.003), q(z + l, x + w, TOP + 0.003), q(z, x + w, TOP + 0.003), rng.pick([0x2f3133, 0x4b4d4f, 0x35373a]), { rough: 0.8, wear: 1 }); } }
    if (b === B) k.quad(q(B, E0, TOP), q(B, F(B), TOP), q(B + 6, F(B) - 0.4, -0.4), q(B + 6, E0 + 0.4, -0.4), 0x6d6a63, { rough: 0.9, wear: 1 });

    // the long beam on posts that carries lights, cameras and, nearer the station building, the glass roof
    const beam = (z0: number, z1: number) => { for (const s of seq(z0, z1, 6)) { const e = Math.min(z1, s + 6); if (inStairs((s + e) / 2)) continue; const c0 = C(s), c1 = C(e), h0 = TOP + 3.12, h1 = TOP + 3.42; for (const [x0, y0, x1, y1] of [[-0.14, h0, -0.14, h1], [-0.14, h1, 0.14, h1], [0.14, h1, 0.14, h0], [0.14, h0, -0.14, h0]] as const) k.quad(q(s, c0 + x0, y0), q(e, c1 + x0, y0), q(e, c1 + x1, y1), q(s, c0 + x1, y1), GREY, steel); } };
    beam(Math.max(a, ROOF[0]), Math.min(b, ROOF[1])); beam(Math.max(a, BEAM[0]), Math.min(b, BEAM[1]));
    for (const s of seq(a + 1, b, 6)) { const p = t.at(s, side * C(s), TOP); if (s > BEAM[1] || inStairs(s, 0.4)) continue; k.frame(p.x, p.y, p.z, (p.heading * 180) / Math.PI);
      k.box(-0.13, 0, -0.13, 0.13, 3.15, 0.13, GREY, steel); k.box(-0.24, 0, -0.24, 0.24, 0.03, 0.24, 0x6e7678, steel); if (rng.chance(0.4)) { k.rod([0.13, 2.7, 0], [0.42, 2.78, 0], 0.02, 0xd8dad8, {}, 5); k.box(0.36, 2.7, -0.07, 0.62, 2.82, 0.07, 0xdcdedb, { rough: 0.4 }); }
      k.box(-0.06, 3.04, -1.1, 0.06, 3.11, 1.1, 0xffffff, { glow: 0xfff0da, power: 2.1 }); k.frame(0, 0, 0, 0); }
    // glass roof: tapered ribs each side of the beam, every 1.5 m, with panes and a thin steel nosing
    for (const s of seq(Math.max(a, ROOF[0]), Math.min(b, ROOF[1]), 1.5)) { const p = t.at(s, side * C(s), TOP), w = Math.min(4.1, C(s) - E0 + 0.2); k.frame(p.x, p.y, p.z, (p.heading * 180) / Math.PI);
      for (const d of [-1, 1]) { const x0 = d * 0.12, x1 = d * w, rib = (v: number): void => { k.quad([x0, 3.12, v], [x0, 3.44, v], [x1, 3.86, v], [x1, 3.76, v], 0xa3adab, steel); }; rib(-0.035); rib(0.035); k.quad([x0, 3.12, -0.035], [x0, 3.12, 0.035], [x1, 3.76, 0.035], [x1, 3.76, -0.035], 0x99a3a2, steel);
        const pane = rng.pick([0x8fa19e, 0x869895, 0x97a8a4]); k.quad([x0, 3.47, -1.48], [x0, 3.47, -0.02], [x1 + d * 0.22, 3.92, -0.02], [x1 + d * 0.22, 3.92, -1.48], pane, { rough: 0.16, metal: 0.25, glow: 0xb4c2cc, power: 0.34 }); k.quad([x0, 3.485, -1.48], [x0, 3.485, -0.02], [x1 + d * 0.22, 3.935, -0.02], [x1 + d * 0.22, 3.935, -1.48], pane, { rough: 0.16, metal: 0.25 });
        k.box(x1 + d * 0.2 - 0.02, 3.88, -1.5, x1 + d * 0.2 + 0.02, 3.95, 0, 0xb4bdbb, steel); }
      k.frame(0, 0, 0, 0); }
    if (a < ROOF[1]) for (const s of seq(a + 4, Math.min(b, ROOF[1]), 8)) { const p = t.at(s, side * C(s), TOP), w = Math.min(4.1, C(s) - E0 + 0.2); k.frame(p.x, p.y, p.z, (p.heading * 180) / Math.PI); swag(k, rng, [-side * w, 3.8, -4], [-side * w, 3.8, 4], 0.26); k.frame(0, 0, 0, 0); }

    // seats, name boards, bins, posters, cabinets, salt bins; lamp posts past the end of the beam
    for (const s of seq(a + 4, b, 8)) { const n = Math.round((s - 4 - A) / 8), c = C(s); if (inStairs(s, 2.5)) continue; const p = t.at(s, side * c, TOP); k.frame(p.x, p.y, p.z, (p.heading * 180) / Math.PI);
      if (n % 3 === 2) for (const d of [-0.62, 0, 0.62]) { for (const f of [-1, 1]) { k.box(f * 0.12, 0.42, d - 0.25, f * 0.58, 0.455, d + 0.25, 0xa9b0b2, zinc); k.quad([f * 0.1, 0.46, d - 0.25], [f * 0.1, 0.46, d + 0.25], [f * 0.03, 0.92, d + 0.25], [f * 0.03, 0.92, d - 0.25], 0x9da5a7, zinc); } if (d) k.box(-0.05, 0, d - 0.03, 0.05, 0.43, d + 0.03, 0x5b6062, zinc); }
      if (n % 5 === 3) { const u = 1.15 * side; k.box(u - 0.04, 0, -0.62, u + 0.04, 2.05, -0.56, 0x33383c, zinc); k.box(u - 0.04, 0, 0.56, u + 0.04, 2.05, 0.62, 0x33383c, zinc); k.box(u - 0.05, 0.75, -0.56, u + 0.05, 2.0, 0.56, 0x2b3044, { rough: 0.3 }); for (const f of [-1, 1]) k.quad([u + f * 0.055, 0.82, -0.5], [u + f * 0.055, 0.82, 0.5], [u + f * 0.055, 1.93, 0.5], [u + f * 0.055, 1.93, -0.5], 0xe6e4da, { rough: 0.25, wear: 0.3 }); }
      if (n % 6 === 4) { k.lathe(-0.9 * side, 0.4, [[0.02, 0.9], [0.24, 0.88], [0.24, 0.1], [0.2, 0]], 0x3c4348, { rough: 0.5 }, 12); k.box(0.9 * side - 0.4, 0, -0.3, 0.9 * side + 0.4, 0.62, 0.3, 0xc8a021, { rough: 0.7, wear: 1 }); }
      if (s > BEAM[1]) { k.rod([0, 0, 0], [0, 5.2, 0], 0.06, 0x7a8284, zinc, 8, 0.04); for (const d of [-1, 1]) { k.rod([0, 5.1, 0], [d * 0.8, 5.24, 0], 0.028, 0x7a8284, zinc, 5); k.box(d * 0.8 - 0.32, 5.2, -0.1, d * 0.8 + 0.14, 5.27, 0.1, 0x3b3e40, zinc); k.box(d * 0.8 - 0.26, 5.19, -0.08, d * 0.8 + 0.08, 5.202, 0.08, 0xffffff, { glow: 0xffe6c0, power: 3 }); } }
      if (s === a + 12 && s < ROOF[1]) tree(k, rng, side * 1.5, 1.7, 0, 420);
      k.frame(0, 0, 0, 0); }
    put(k, a, b, `abbey-wood-${side}-${a}`);
  }
  const name = board('Abbey Wood'), plate = new PlaneGeometry(1.8, 0.45); for (const side of [-1, 1]) for (const s of seq(A + 24, B, 32)) { if (inStairs(s, 1.5)) continue; for (const d of [-1, 1]) { const p = t.at(s, side * middle(outer, s, side) + d * 0.17, TOP + 2.35), o = new Mesh(plate, name); o.position.set(p.x, p.y, p.z); o.rotation.y = -p.heading + (d * Math.PI) / 2; lay.add(o, s, s, 260); } }

  // covered bridges between the islands, with stairs down along them in ribbed silver housings
  for (const S of BRIDGES) { const k = new Pen(), p = t.at(S), U = 6.75, L = -middle(outer, S, -1) - 1.7, R = middle(outer, S, 1) + 1.7, dark = 0x3f474c, o = { rough: 0.55, metal: 0.3, wear: 0.6 }; k.frame(p.x, p.y, p.z, (p.heading * 180) / Math.PI);
    k.box(L, U - 0.4, -1.7, R, U, 1.7, 0x5c6467, o); for (const z of [-1.7, 1.7]) { k.box(L, U - 0.5, z - 0.09, R, U + 0.12, z + 0.09, dark, o); k.box(L, U + 2.55, z - 0.09, R, U + 2.8, z + 0.09, dark, o); k.box(L, U + 1.12, z - 0.03, R, U + 1.18, z + 0.03, 0x8d9698, zinc);
      for (let i = 0; i <= 10; i++) { const x = L + ((R - L) * i) / 10; k.box(x - 0.06, U, z - 0.06, x + 0.06, U + 2.6, z + 0.06, dark, o); } for (let x = L; x < R; x += 0.14) k.box(x, U + 0.12, z - 0.008, x + 0.016, U + 1.12, z + 0.008, 0x7f888a, zinc); }
    k.quad([L - 0.3, U + 2.8, -2.1], [R + 0.3, U + 2.8, -2.1], [R + 0.3, U + 3.12, 0], [L - 0.3, U + 3.12, 0], 0x8d9799, steel); k.quad([L - 0.3, U + 2.8, 2.1], [R + 0.3, U + 2.8, 2.1], [R + 0.3, U + 3.12, 0], [L - 0.3, U + 3.12, 0], 0x99a2a4, steel); k.quad([L, U + 2.75, -1.7], [R, U + 2.75, -1.7], [R, U + 2.75, 1.7], [L, U + 2.75, 1.7], 0x767d7f, steel); for (let x = L + 2; x < R; x += 3.2) k.box(x - 0.6, U + 2.68, -0.05, x + 0.6, U + 2.74, 0.05, 0xffffff, { glow: 0xfff0da, power: 2.6 });
    k.frame(0, 0, 0, 0);
    for (const [s0, s1] of stairs) { if (Math.abs((s0 + s1) / 2 - S) > 14) continue; const up = s1 < S ? 1 : -1, foot = up > 0 ? s0 : s1, head = up > 0 ? s1 : s0, n = 34, y = (f: number) => TOP + (U - TOP) * f;
      for (const side of [-1, 1]) { const C = (s: number) => side * middle(outer, s, side), at = (f: number, x: number, h: number) => { const s = foot + (head - foot) * f; return W(s, C(s) + x, h); };
        for (let i = 0; i < n; i++) { const f0 = i / n, f1 = (i + 1) / n, h = y(f1); k.quad(at(f0, -1.15, h), at(f1, -1.15, h), at(f1, 1.15, h), at(f0, 1.15, h), 0x77797a, { rough: 0.85, wear: 1 }); k.quad(at(f0, -1.15, y(f0)), at(f0, 1.15, y(f0)), at(f0, 1.15, h), at(f0, -1.15, h), 0x5b5d5e, { rough: 0.85, wear: 1 }); k.quad(at(f0, -1.15, h + 0.004), at(f0 + 0.05 / (n * 0.3), -1.15, h + 0.004), at(f0 + 0.05 / (n * 0.3), 1.15, h + 0.004), at(f0, 1.15, h + 0.004), 0xd3a21c, { rough: 0.7 }); }
        for (const x of [-1.25, 1.25]) { k.quad(at(0, x, TOP), at(1, x, U - 0.45), at(1, x, U + 0.2), at(0, x, TOP + 0.35), 0x737c7f, steel); for (let i = 0; i < 44; i++) { const f = i / 44; k.rod(at(f, x, y(f) + 0.3), at(f, x, y(f) + 1.12), 0.011, 0x8d9698, zinc, 3); } k.rod(at(0, x, y(0) + 1.12), at(1, x, y(1) + 1.12), 0.028, 0xb7bebf, zinc, 6); for (const f of [0.02, 0.35, 0.68, 0.99]) k.rod(at(f, x, y(f)), at(f, x, y(f) + 2.75), 0.055, GREY, steel, 6); }
        // the housing over the stairs: a barrel of ribbed metal that follows the slope and flares at the foot
        const arc: [number, number][] = [[-1.5, 1.75], [-1.42, 2.35], [-1.0, 2.8], [-0.35, 3.0], [0.35, 3.0], [1.0, 2.8], [1.42, 2.35], [1.5, 1.75]], m = 26; for (let i = 0; i < m; i++) { const f0 = 0.04 + (0.96 * i) / m, f1 = 0.04 + (0.96 * (i + 1)) / m, tone = i % 2 ? 0xb3babb : 0xa6aeb0; for (let j = 1; j < arc.length; j++) { const [x0, h0] = arc[j - 1]!, [x1, h1] = arc[j]!; k.quad(at(f0, x0, y(f0) + h0), at(f1, x0, y(f1) + h0), at(f1, x1, y(f1) + h1), at(f0, x1, y(f0) + h1), tone, { rough: 0.38, metal: 0.55, wear: 0.4 }); } if (i % 2) for (let j = 1; j < arc.length; j++) k.rod(at(f0, arc[j - 1]![0] * 1.02, y(f0) + arc[j - 1]![1] + 0.02), at(f0, arc[j]![0] * 1.02, y(f0) + arc[j]![1] + 0.02), 0.022, 0xc2c8c9, zinc, 3); }
        for (const f of [0.3, 0.7]) { const [x, h, z] = at(f, 0, y(f) + 2.85); k.box(x - 0.35, h - 0.04, z - 0.05, x + 0.35, h, z + 0.05, 0xffffff, { glow: 0xfff0da, power: 2.4 }); }
        // solid wall under the upper half
        k.quad(at(0.8, 0, TOP), at(1, 0, TOP), at(1, 0, U - 0.4), at(0.8, 0, y(0.8) - 0.2), 0x565e61, steel); for (const f of [0.6, 0.97]) for (const x of [-0.95, 0.95]) k.rod(at(f, x, TOP), at(f, x, y(f) - 0.3), 0.09, GREY, steel, 8); } }
    put(k, S - 18, S + 18, `abbey-bridge-${S}`, 800); }

  // boundary: dark timber boards on the left, ribbed grey steel on the right
  for (const [side, s0, s1] of [[-1, 40, 676], [1, 40, 396]] as const) for (const a of seq(s0, s1, 36)) { const b = Math.min(s1, a + 36), k = new Pen(), r = (s: number) => side * Math.max(7.15, outerAt(outer, s, side) + 2.35), at = (s: number, x: number, u: number) => W(s, r(s) + side * x, u), wood = side < 0;
    const H = wood ? 1.95 : 2.35, step = wood ? 0.155 : 0.21; let i = 0; for (let s = a; s < b - 0.01; s += step, i++) { const e = Math.min(b, s + step), tone = wood ? rng.pick([0x3a2f28, 0x443830, 0x332a24, 0x4a3f36, 0x3d342e]) : rng.pick([0x8a9094, 0x838a8e, 0x91979a]), h = H + (wood ? rng.range(-0.025, 0.025) : 0), x = wood ? rng.range(-0.012, 0.012) : 0;
      if (wood) k.quad(at(s, x, -0.55), at(e - 0.012, x, -0.55), at(e - 0.012, x, h), at(s, x, h), tone, { rough: 0.95, wear: 1 }); else { const m = (s + e) / 2; k.quad(at(s, 0.05, -0.55), at(s + 0.05, -0.02, -0.55), at(s + 0.05, -0.02, h), at(s, 0.05, h), 0x7d8488, { rough: 0.6, wear: 1 }); k.quad(at(s + 0.05, -0.02, -0.55), at(m + 0.04, -0.02, -0.55), at(m + 0.04, -0.02, h), at(s + 0.05, -0.02, h), tone, { rough: 0.6, wear: 1 }); k.quad(at(m + 0.04, 0.05, -0.55), at(e, 0.05, -0.55), at(e, 0.05, h), at(m + 0.04, 0.05, h), tone, { rough: 0.6, wear: 1 }); } }
    if (wood) { k.quad(at(a, 0.03, -0.55), at(b, 0.03, -0.55), at(b, 0.03, H - 0.1), at(a, 0.03, H - 0.1), 0x14100d, { rough: 1 }); for (const s of seq(a, b, 2.4)) k.quad(at(s, -0.03, -0.55), at(s + 0.1, -0.03, -0.55), at(s + 0.1, -0.03, H + 0.05), at(s, -0.03, H + 0.05), 0x5a5249, { rough: 0.95, wear: 1 }); }
    put(k, a, b, `boundary-${side}-${a}`, 620); }
}
