// The concrete arts buildings east of Hungerford Bridge: Royal Festival Hall, Queen Elizabeth Hall, Hayward Gallery, National Theatre, and the river pier below them.
// Outlines are from OpenStreetMap, every height from the 1 m LIDAR surface read in each building's own axes.
import type { Pen, P2, P3 } from './southbank-kit.ts';
import { dice, WALL } from './southbank-kit.ts';

const CONC = 0xa0a29f, DARK = 0x7c7e7c, STONE = 0xc9c6bd, BRONZE = 0x3b3a34, WARM = 0xffb066, AMBER = 0xff9440;
const wear = { wear: 1, rough: 0.92 }, some = { wear: 0.5, rough: 0.85 };

/** A glazed front with real rooms behind it: slabs, a lit back wall that differs bay by bay, lamps under each ceiling, and thin bars in front. `side` is +1 or -1: which way is indoors from a to b. */
export function litFront(k: Pen, a: P2, b: P2, y0: number, y1: number, floors: number, bay: number, side: number, seed: number, share = 0.8, frame = BRONZE): void {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / bay)), du = (b[0] - a[0]) / L, dv = (b[1] - a[1]) / L, nu = -dv * side, nv = du * side, fh = (y1 - y0) / floors, r = dice(seed);
  const q = (t: number, d: number, y: number): P3 => [a[0] + du * t + nu * d, y, a[1] + dv * t + nv * d];
  for (let f = 0; f < floors; f++) {
    const yb = y0 + f * fh, yt = yb + fh, deep = 3.2 + r() * 2;
    k.quad(q(0, 0, yb), q(L, 0, yb), q(L, deep, yb), q(0, deep, yb), 0x5a4c3c, { glow: WARM, power: 0.12 }); k.quad(q(0, 0, yt - 0.35), q(L, 0, yt - 0.35), q(L, deep, yt - 0.35), q(0, deep, yt - 0.35), 0x9a8a74, { glow: WARM, power: 0.4 });
    let open = 0, tone = WARM, w = 0;
    for (let i = 0; i < n; i++) {
      if (open-- <= 0) { open = 1 + Math.floor(r() * 4); w = r() < share ? 0.35 + r() * 0.75 : 0.03; tone = r() < 0.75 ? WARM : r() < 0.5 ? 0xffd9a8 : AMBER; }
      const t0 = (i * L) / n, t1 = ((i + 1) * L) / n; k.quad(q(t0, deep, yb), q(t1, deep, yb), q(t1, deep, yt - 0.35), q(t0, deep, yt - 0.35), 0x6d5a44, { glow: tone, power: w * (0.7 + r() * 0.5) }, [0.22, 0.22, 1.05, 1.05]); if (w > 0.1) { const m = (t0 + t1) / 2, k0 = Math.floor(r() * 5), bw = (t1 - t0) * 0.34; if (k0 < 2) k.quad(q(m - bw, deep - 0.05, yb), q(m + bw, deep - 0.05, yb), q(m + bw, deep - 0.05, yb + fh * 0.55), q(m - bw, deep - 0.05, yb + fh * 0.55), k0 ? 0x2a1a12 : 0x5a2018, { glow: k0 ? 0x3a2010 : 0xc83a20, power: 0.25 }); else if (k0 === 2) k.quad(q(m - bw, deep - 0.05, yb + fh * 0.35), q(m + bw, deep - 0.05, yb + fh * 0.35), q(m + bw, deep - 0.05, yb + fh * 0.65), q(m - bw, deep - 0.05, yb + fh * 0.65), 0xb8b0a0, { glow: 0xfff0d8, power: 1.1 }); k.quad(q(t0 + 0.1, deep * 0.55, yb), q(t0 + 0.42, deep * 0.55, yb), q(t0 + 0.42, deep * 0.55, yt - 0.35), q(t0 + 0.1, deep * 0.55, yt - 0.35), 0x8a7c68, { glow: tone, power: 0.16 }); if (r() < 0.45) { const s0 = t0 + 0.4 + r() * 0.8, sh = 0.5 + r() * 0.4; k.quad(q(s0, 1.9, yb), q(s0 + 0.9 + r() * 0.7, 1.9, yb), q(s0 + 0.9, 1.9, yb + sh), q(s0, 1.9, yb + sh), [0x4a3420, 0x3a2820, 0x5a2a1c][Math.floor(r() * 3)]!, { glow: 0xffa860, power: 0.05 }); } k.bulb(...q(m, 1, yt - 1), 0.13, 0xffd9a0, 7); }
      if (w > 0.1) { const c = (t0 + t1) / 2; k.quad(q(c - 0.35, 1.2, yt - 0.4), q(c + 0.35, 1.2, yt - 0.4), q(c + 0.35, 1.7, yt - 0.4), q(c - 0.35, 1.7, yt - 0.4), 0x888888, { glow: 0xffe2b8, power: 5 }); }
      if (w > 0.1 && r() < 0.5) { const c = t0 + r() * (t1 - t0), h = Math.min(1.7, fh * 0.6); k.quad(q(c, 1.5, yb), q(c + 0.5, 1.5, yb), q(c + 0.45, 1.5, yb + h), q(c + 0.05, 1.5, yb + h), 0x15120f); } // someone inside
    }
    k.quad(q(0, -0.05, yt - 0.38), q(L, -0.05, yt - 0.38), q(L, -0.05, yt), q(0, -0.05, yt), frame, { rough: 0.5 });
  }
  for (let i = 0; i <= n; i++) { const t = (i * L) / n; k.quad(q(t - 0.06, -0.06, y0), q(t + 0.06, -0.06, y0), q(t + 0.06, -0.06, y1), q(t - 0.06, -0.06, y1), frame, { rough: 0.4, metal: 0.3 }); }
}
/** A slab with a thick edge and a thin rail on it, the layered look of the South Bank. */
function terrace(k: Pen, ring: P2[], y: number, thick: number, color = CONC, rail = true): void {
  k.prism(ring, y - thick, y, color, wear, 0x8a8b88);
  if (rail) ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length]!; k.quad([a[0], y, a[1]], [b[0], y, b[1]], [b[0], y + 0.95, b[1]], [a[0], y + 0.95, a[1]], color, wear); });
}

/** Coloured floodlight climbing a wall, strongest at the foot, broken into the vertical ribs of board-marked concrete. n: metres outside the wall line, along its normal (side as in litFront, but outward). */
function wash(k: Pen, a: P2, b: P2, y0: number, y1: number, side: number, glow: number, power: number, color = CONC): void {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(2, Math.round(L / 1.6)), nu = (-(b[1] - a[1]) / L) * side, nv = ((b[0] - a[0]) / L) * side, q = (f: number, y: number, o: number): P3 => [a[0] + (b[0] - a[0]) * f + nu * o, y, a[1] + (b[1] - a[1]) * f + nv * o], S = [1.5, 0.6, 0.22, 0.06];
  for (let j = 0; j < n; j++) { const f0 = j / n, f1 = (j + 1) / n, o = j % 2 ? 0.3 : 0.12, w = power * (0.7 + 0.5 * Math.sin((j / n) * Math.PI) + 0.12 * ((j * 5) % 3)); for (let s = 0; s < 3; s++) { const ya = y0 + ((y1 - y0) * s) / 3, yb = y0 + ((y1 - y0) * (s + 1)) / 3; k.quad(q(f0, ya, o), q(f1, ya, o), q(f1, yb, o), q(f0, yb, o), color, { glow, power: w, wear: 1 }, [S[s]!, S[s]!, S[s + 1]!, S[s + 1]!]); } }
}
/** Shutter lines and slot windows on a big blank wall. */
function lines(k: Pen, a: P2, b: P2, y0: number, y1: number, side: number, seed: number): void {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), nu = (-(b[1] - a[1]) / L) * side * 0.06, nv = ((b[0] - a[0]) / L) * side * 0.06, r = dice(seed), q = (t: number, y: number): P3 => [a[0] + ((b[0] - a[0]) * t) / L + nu, y, a[1] + ((b[1] - a[1]) * t) / L + nv];
  for (let y = y0 + 2.4; y < y1 - 0.6; y += 2.4) k.quad(q(0, y), q(L, y), q(L, y + 0.09), q(0, y + 0.09), 0x4e504f); for (let t = 3; t < L - 1; t += 3.6) k.quad(q(t, y0), q(t + 0.07, y0), q(t + 0.07, y1), q(t, y1), 0x5c5e5d);
  for (let t = 1.5; t < L - 3; t += 3.6) if (r() < 0.4) { const y = y0 + 2.6 + Math.floor((r() * (y1 - y0 - 4)) / 2.4) * 2.4, on = r() < 0.6; k.quad(q(t, y), q(t + 1.9, y), q(t + 1.9, y + 1.1), q(t, y + 1.1), 0x23282b, { rough: 0.15, glow: on ? WARM : 0x8fb8ff, power: on ? 1 : 0.08 }); }
}

export function festivalHall(k: Pen): void {
  k.frame(518, 0, 217, 33);
  // raised terrace on the river side and round the ends, with cafes under it facing the walk
  terrace(k, [[-60, -56], [-41, -41], [-41, 36], [-46, 50], [-58, 44]], 9, 0.7, STONE); litFront(k, [-58.6, -50], [-57.2, 42], 4.6, 8.3, 1, 3, -1, 3, 0.95);
  // ends in Portland stone, the middle all glass, floors stepping back at the top
  // the core stands behind the lit rooms; outside it the stone skin, open where the building is glazed
  k.walls([[-34.6, -34.6], [34.6, -29], [34.6, 23.6], [-7, 26.8], [-34.6, 28.6]], 4, 26.6, WALL.render, STONE, 3); const skin = (q: P2[], y0: number, y1: number): void => { for (let i = 1; i < q.length; i++) k.wall(q[i]!, q[i - 1]!, y0, y1, WALL.render, STONE, 3, 4); }, east: P2[] = [[39.6, -34.6], [40.2, 29.2], [-7, 32.8], [-30.5, 34.5], [-40, 34.9]], west: P2[] = [[-40, -40.5], [39.6, -34.6]];
  skin(east.slice(0, 2), 4, 26.6); skin(east.slice(1), 4, 9); skin(east.slice(1), 13, 17.4); skin(east.slice(1), 21.6, 26.6); skin(west, 4, 13.8); skin(west, 18.2, 26.6); litFront(k, [-30, 34.5], [38, 29.7], 17.4, 21.6, 1, 2.6, -1, 24, 0.7);
  for (const [v0, v1] of [[-40.5, -30], [25, 34.9]] as const) { k.box(-41.6, 8.6, v0, -36, 26.6, v1, STONE, some); for (let y = 11; y < 25; y += 3.4) for (let v = v0 + 1.2; v < v1 - 1.4; v += 2.6) k.box(-41.75, y, v, -41.55, y + 1.7, v + 1.3, 0x22262a, { rough: 0.15, metal: 0.4, glow: WARM, power: Math.abs(Math.sin(v * 12.9 + y * 78.2) * 43758.5) % 1 < 0.38 ? 0.8 : 0.04 }); }
  litFront(k, [-41, -30], [-41, 25], 9.2, 13.4, 1, 2.6, -1, 5, 0.95); litFront(k, [-41.9, -30], [-41.9, 25], 13.8, 22.4, 2, 2.6, -1, 8, 0.9);
  for (const y of [13.6, 22.9]) k.box(-43.4, y - 0.4, -31, -40, y + 0.25, 26, STONE, some); k.box(-43.3, 23.1, -31, -43.2, 24.1, 26, 0x8fa3a0, { rough: 0.2, metal: 0.3 });
  litFront(k, [-38.4, -36], [-38.4, 31], 23.3, 26.3, 1, 3, -1, 13, 0.85); k.box(-43.6, 26.3, -41.6, 41, 27.1, 35.6, STONE, some); for (let v = -38; v <= 33; v += 6.4) k.rod([-42.6, 23.1, v], [-42.6, 26.4, v], 0.14, STONE);
  litFront(k, [-40, -40.6], [38, -35.1], 13.8, 18.2, 1, 3, 1, 21, 0.5); litFront(k, [-28, 34.9], [38, 29.7], 9, 13, 1, 3, -1, 22, 0.8);
  // stair blocks, then the curved copper roof of the hall itself
  for (const v of [-29, 21]) { k.box(-22, 27, v - 6.5, -9, 32, v + 6.5, STONE, some); k.box(14, 27, v - 5, 22, 29, v + 5, 0x9b9a94, some); k.box(-38, 27, v - 5.4, -31, 29, v + 5, STONE, some); }
  const G = 0x7f9a8c, roof = (v: number): number => 37.4 - 3.6 * ((v + 3) / 18.4) ** 2, end = (u: number): number => Math.max(0, (u - 12) / 18) ** 2 * 4.2, n = 12;
  for (let i = 0; i < n; i++) { const v0 = -21.4 + (i * 36.8) / n, v1 = -21.4 + ((i + 1) * 36.8) / n; for (let j = 0; j < 8; j++) { const u0 = -28.5 + j * 7.4, u1 = u0 + 7.4; k.quad([u0, roof(v0) - end(u0), v0], [u1, roof(v0) - end(u1), v0], [u1, roof(v1) - end(u1), v1], [u0, roof(v1) - end(u0), v1], G, { rough: 0.6, metal: 0.2, wear: 0.5 }); } k.quad([-28.5, 27, v0], [-28.5, 27, v1], [-28.5, roof(v1), v1], [-28.5, roof(v0), v0], STONE, some); k.quad([30.7, 27, v0], [30.7, 27, v1], [30.7, roof(v1) - end(30.7), v1], [30.7, roof(v0) - end(30.7), v0], STONE, some); }
  for (const v of [-21.4, 15.4]) k.quad([-28.5, 27, v], [30.7, 27, v], [30.7, roof(v) - end(30.7), v], [-28.5, roof(v), v], STONE, some); k.box(-29.2, 33.2, -22.2, -28.4, 34, 16.2, STONE, some);
}

/** The slim block between the Festival Hall and the railway: shops below, offices above, its plain back to the trains. Seen from a few metres away. */
export function linerBlock(k: Pen): void {
  k.frame(450.7, 0, 244.2, 24.7); // u along the railway from the river end, v towards the hall is negative
  const L = 96.6, B = -9.4, H = 18.7, P = 0xb3aca0, r = dice(41);
  k.wall([L, 0], [L, B], 4, H, WALL.render, P, 2); k.box(0, 4, B, L, 5, 0, 0x5e5a54, wear);
  // fluted concrete panels with a deep joint every 3 m and one long strip window to the offices
  for (let u = 0; u < L; u += 3) {
    const j = 0xa39c8f + (Math.floor(r() * 3) - 1) * 0x060606; for (const [y0, y1] of [[5, 10.9], [11, 14.1], [16, H]] as const) { k.box(u + 0.02, y0, -0.35, u + 2.97, y1, 0, j, { wear: 0.8, rough: 0.9 }); if (u < 60) for (let f = 0.25; f < 2.9; f += 0.36) k.box(u + f, y0 + 0.08, 0, u + f + 0.16, y1 - 0.08, 0.07, j, { wear: 0.8, rough: 0.9 }); }
    k.box(u - 0.03, 14.1, -0.3, u + 0.05, 16, 0.02, 0x2b2d2f, { metal: 0.5, rough: 0.4 });
  }
  k.box(0, 14.02, -0.5, L, 14.14, 0.16, 0x8d9092, { metal: 0.6, rough: 0.4 }); litFront(k, [0, -0.3], [L, -0.3], 14.12, 16.05, 1, 1.5, -1, 77, 0.6, 0x2b2d2f); k.box(0, 16.0, -0.4, L, 16.1, 0.1, 0x3a3d40);
  // the river end is glass from top to bottom
  litFront(k, [-0.05, 0], [-0.05, B], 4.6, H - 0.5, 4, 1.7, 1, 78, 0.85); k.box(-1.3, H - 0.5, B - 0.6, L, H + 0.12, 0.3, P, some); litFront(k, [0, B], [L, B], 4.4, H - 0.6, 4, 3, 1, 79, 0.8);
  // what is on the roof: rail, ducts, chillers with fans, a lift house, a mast
  k.quad([0, H + 0.13, B], [L, H + 0.13, B], [L, H + 0.13, 0], [0, H + 0.13, 0], 0x6e6d69, wear);
  for (const v of [-0.15, B + 0.3]) { for (const y of [0.55, 1.05]) k.rod([0, H + y, v], [L, H + y, v], 0.025, 0xb9bdbf, { metal: 0.7, rough: 0.35 }); for (let u = 0; u <= L; u += 2.4) k.rod([u, H, v], [u, H + 1.05, v], 0.025, 0xb9bdbf, { metal: 0.7, rough: 0.35 }); }
  k.box(9, H + 0.4, -6.4, 42, H + 1.05, -5.5, 0xa9aeb0, { metal: 0.6, rough: 0.35, wear: 0.4 }); for (let u = 10; u < 42; u += 4) k.box(u, H, -6.5, u + 0.15, H + 0.5, -5.4, 0x55585a);
  for (const [u, w] of [[14, 3.4], [19, 3.4], [47, 5], [58, 3.4], [71, 4]] as const) { k.box(u, H + 0.3, -4.6, u + w, H + 2.1, -2.4, 0x9da1a1, { metal: 0.4, rough: 0.5, wear: 0.6 }); for (let s = 0.2; s < 1.7; s += 0.22) k.box(u + 0.1, H + 0.4 + s, -2.42, u + w - 0.1, H + 0.46 + s, -2.34, 0x3c4042); for (let f = 0.9; f < w; f += 1.5) k.lathe(u + f, -3.5, [[0.6, H + 2.1], [0.6, H + 2.35], [0.1, H + 2.3]], 0x4a4e50, {}, 10); }
  k.box(30, H, -9.6, 35.5, H + 3, -6.8, 0x8f8a80, wear); k.rod([33, H + 3, -8], [33, H + 7.5, -8], 0.05, 0xc8cccc, { metal: 0.6 });
}

export function elizabethHall(k: Pen): void {
  k.frame(575, 0, 140, 55);
  // walkway deck wrapping round, on mushroom columns, with the lit undercroft and its painted walls below
  terrace(k, [[-66, -36], [-46, -46], [10, -46], [72, -40], [72, 14], [66, 30], [46, 21], [22, 26], [3, 38], [-20, 47], [-37, 60], [-60, 62], [-60, 48], [-68, 9]], 9.7, 0.9);
  litFront(k, [-64, 8], [-57, 46], 4.4, 8.7, 1, 3.4, -1, 31, 0.9); for (let i = 0; i < 9; i++) { const f = i / 9, u = -66 + 1.5 * f, v = -32 + 38 * f; k.lathe(u + 1.4, v, [[0.5, 4], [0.5, 7.6], [1.5, 8.8]], CONC, wear, 8); }
  k.quad([-60, 4.4, -34], [-60, 4.4, 6], [-60, 8.6, 6], [-60, 8.6, -34], 0x54506a, { glow: 0xb04cff, power: 0.45, wear: 1 }); const tags = [0xd84a6a, 0x3aa7c8, 0xe0a83a, 0x64b84c, 0xd8d4cc, 0x7a4cc0]; for (let i = 0; i < 12; i++) k.box(-60.2, 4.6, -33 + i * 3.2, -60.05, 6.6 + (i % 3) * 0.6, -30.6 + i * 3.2, tags[i % 6]!, { glow: tags[i % 6]!, power: 0.35 });
  // foyer: low, long, faceted
  const foyer: P2[] = [[-60, 9.8], [-53, 5], [-49, 9], [-22, 12], [-5, 6], [-1.5, 11], [-4, 28], [-7, 35], [-24, 41], [-37, 47], [-50, 46]];
  k.prism(foyer.map(([u, v]) => [-29 + (u + 29) * 0.72, 22 + (v - 22) * 0.62]), 9.7, 14.4, DARK, wear); terrace(k, foyer, 15.1, 1.6, CONC); litFront(k, [-58.4, 12], [-49.6, 44], 9.9, 13.4, 1, 2.6, -1, 32, 0.8); k.box(-34, 15, 34, -24, 17.6, 40, CONC, wear);
  // auditorium, its plant towers and ducts
  k.prism([[-51, 1], [-50, -10], [-41, -28], [-21, -27], [-19, 3], [-23, 9], [-46, 10]], 9.7, 23.2, CONC, wear, 0x868784); for (const v of [-22, -12, -2]) k.box(-51.6 + (v < -11 ? 4 : 0), 11, v - 0.5, -44, 23.9, v + 0.5, DARK, wear);
  k.box(-20, 9.7, -25, 6.4, 25.4, 1.5, CONC, wear); k.box(-17, 25, -9, -6, 28.4, 5, DARK, wear); k.box(-16, 25, -17, -12, 28, -12, DARK, wear); k.box(-2, 25.4, -22, 4, 26.6, -8, 0x92938e, some); k.box(-39, 9.7, -34, -24, 15, -27, CONC, wear); k.box(-20, 9.7, 1, -6, 18, 8, DARK, wear);
  // the sides seen from the railway: cafes under the deck, the foyer windows, floodlit concrete above
  litFront(k, [-37, 59], [-20, 46], 4.4, 8.7, 1, 3, -1, 35, 0.95); litFront(k, [-20, 46], [3, 37], 4.4, 8.7, 1, 3, -1, 36, 0.9); litFront(k, [3, 37], [22, 25], 4.4, 8.7, 1, 3, -1, 37, 0.85); litFront(k, [-58, 61], [-38, 59.4], 4.4, 8.7, 1, 3, -1, 38, 0.9);
  litFront(k, [-49.6, 46], [-37, 46.2], 9.9, 13.4, 1, 2.4, -1, 39, 0.9); litFront(k, [-36.6, 46.2], [-7.6, 35.2], 9.9, 13.4, 1, 2.4, -1, 40, 0.9); wash(k, [-46, 10.2], [-23, 9.2], 15.2, 23.2, 1, 0x1c48ff, 0.34); wash(k, [-51.2, 1], [-46.2, 10], 15.2, 23.2, 1, 0x1c48ff, 0.2); wash(k, [-20, 8.2], [-6, 8.2], 9.8, 18, 1, 0x18b4ff, 0.32); wash(k, [-6, 1.7], [6.4, 1.7], 14, 25.4, 1, 0x8a30ff, 0.2); lines(k, [-20, 1.6], [-6, 1.6], 18, 25.4, 1, 5);
  for (let i = 0; i < 4; i++) k.box(-40 + i * 5, 23.2, -20, -37.4 + i * 5, 24.6, -14, 0x8d8f8c, some);
  // coloured shipping containers stacked as a restaurant
  const cs = [0xc14a2c, 0xd8a02c, 0x3a7f8c, 0x9c3a54]; for (let i = 0; i < 4; i++) { const u = -55 + i * 1.9, v = -12 - i * 5.6; for (const f of [0, 1]) { const o = f ? 0.8 : 0; k.box(u - 3 + o, 9.7 + f * 2.6, v - 2.5, u + 5 + o, 12.2 + f * 2.6, v + 2.5, cs[(i + f * 2) % 4]!, { rough: 0.5, wear: 0.3 }); k.box(u - 3.1 + o, 10.2 + f * 2.6, v - 1.9, u - 2.98 + o, 11.8 + f * 2.6, v + 1.9, 0x4a3a28, { glow: AMBER, power: 1.3 }); } }
  // yellow stair up from the river walk
  const Y = 0xe2b40c, yo = { rough: 0.55, glow: 0xffb000, power: 0.12 }; for (let i = 0; i < 20; i++) { const a = i * 0.62, c = Math.cos(a) * 1.7, s = Math.sin(a) * 1.7, a1 = a + 0.62, c1 = Math.cos(a1) * 1.7, s1 = Math.sin(a1) * 1.7, y = 4.8 + i * 0.36; k.quad([-72 + c, y - 0.3, 14 + s], [-72 + c1, y, 14 + s1], [-72 + c1, y + 1.5, 14 + s1], [-72 + c, y + 1.2, 14 + s], Y, yo); k.quad([-72, y, 14], [-72 + c, y, 14 + s], [-72 + c1, y, 14 + s1], [-72, y, 14], 0x8a6c10, yo); } k.box(-72.3, 4.6, 13.7, -71.7, 12.6, 14.3, Y, yo); k.box(-71, 9.6, 12.6, -64, 11, 15.4, Y, yo);
}

export function hayward(k: Pen): void {
  k.frame(575, 0, 140, 55);
  for (const [u0, v0, u1, v1, y] of [[30, -33, 48, -10, 17.2], [17.5, -29, 30.5, 13, 15.5], [17, -7, 31, 6, 17.4], [30, -10, 58, 0, 21.2], [50, 0, 66.5, 15.6, 17.4], [44, -1, 51, 9, 16.4]] as const) { k.box(u0, 9.7, v0, u1, y, v1, CONC, wear); k.box(u0 - 0.5, y - 1.1, v0 - 0.5, u1 + 0.5, y + 0.5, v1 + 0.5, CONC, wear); }
  k.box(47.5, 9.7, -28, 68, 23.6, -7, CONC, wear); k.box(47, 17.6, -28.6, 68.6, 19, -6.4, DARK, wear); k.box(32, 9.7, -2, 43.5, 24.8, 18.6, CONC, wear); k.box(31.4, 18, -2.4, 44, 19.4, 19.2, DARK, wear);
  lines(k, [32, 18.7], [43.5, 18.7], 9.7, 17.6, 1, 6); lines(k, [17, 13.1], [30.5, 13.1], 9.7, 14.2, 1, 7); lines(k, [47.5, -6.9], [68, -6.9], 9.7, 17.4, 1, 8); wash(k, [32, 18.7], [43.5, 18.7], 19.4, 24.8, 1, 0x20e08a, 0.22); wash(k, [50, 15.7], [66.5, 15.7], 9.8, 16.4, 1, 0x18a0ff, 0.25);
  // rows of glass pyramids that light the upper gallery
  for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { const u = 49 + i * 3.1, v = -26.6 + j * 3.1; for (const [a, b] of [[[0, 0], [2.9, 0]], [[2.9, 0], [2.9, 2.9]], [[2.9, 2.9], [0, 2.9]], [[0, 2.9], [0, 0]]] as [P2, P2][]) k.tri([u + a[0], 23.7, v + a[1]], [u + b[0], 23.7, v + b[1]], [u + 1.45, 26.3, v + 1.45], 0x7b8b92, { rough: 0.15, metal: 0.5, glow: 0xffe0b8, power: 0.22 }); }
  k.box(17.3, 10.5, 5.7, 30, 12.6, 6.2, 0x5a4a38, { glow: WARM, power: 0.7 }); k.box(16.8, 10.4, -6, 17.1, 13, 5, 0x5a4a38, { glow: WARM, power: 0.8 });
}

/** Terraces like geological layers, and two fly towers washed with coloured light. */
export function nationalTheatre(k: Pen): void {
  k.frame(706, 0, 71, 60);
  const strip = (ring: P2[], y0: number, y1: number, inset: number, seed: number): void => { // recessed lit storey between two slabs
    const cu = ring.reduce((s, q) => s + q[0], 0) / ring.length, cv = ring.reduce((s, q) => s + q[1], 0) / ring.length, inn = ring.map(([u, v]): P2 => [u - Math.sign(u - cu) * inset, v - Math.sign(v - cv) * inset]); let area = 0; inn.forEach((a, i) => { const b = inn[(i + 1) % inn.length]!; area += a[0] * b[1] - b[0] * a[1]; });
    inn.forEach((a, i) => { const b = inn[(i + 1) % inn.length]!, mid = (a[0] + b[0]) / 2, w = (a[1] + b[1]) / 2; if (mid < 20 && Math.hypot(a[0] - b[0], a[1] - b[1]) > 6 && (mid < cu || w > cv)) litFront(k, a, b, y0, y1, 1, 3, area > 0 ? 1 : -1, seed + i, 0.7); else k.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], DARK, wear); });
  };
  const low: P2[] = [[-66, 2], [-59, 2], [-59, -29], [-53, -29], [-53, -57], [30, -57], [30, -47], [59, -47], [59, 54], [-3, 54], [-5, 61], [-45, 61], [-45, 27], [-58, 27], [-66, 22]];
  strip(low, 4.4, 9, 3, 100); terrace(k, low, 10.1, 1.3);
  const mid: P2[] = [[-59, -29], [-53, -29], [-53, -57], [30, -57], [30, -47], [59, -47], [59, 53], [-37, 52], [-37, 16], [-59, 16]];
  strip(mid, 10.1, 12.2, 3.4, 120); terrace(k, mid, 13.6, 1.5); const up: P2[] = [[-57, -28], [-52, -28], [-52, -57], [30, -57], [30, 48], [-35, 48], [-35, 13], [-57, 13]]; strip(up, 13.6, 14.6, 3, 140); terrace(k, up, 16, 1.4);
  const top: P2[] = [[-52, -56], [29.5, -56], [29.5, 8], [-10, 8], [-14, 12.5], [-54, 12.5], [-54, -26]]; strip(top, 16, 19.6, 4, 160); terrace(k, top, 21.6, 2);
  k.box(-20, 16, 14, -2, 19, 38, CONC, wear); k.box(60, 4, -46, 75, 18, -3, CONC, wear); for (const [u, v] of [[-47, -48], [-38, -40], [-46, 4], [-33, 6]] as const) k.box(u - 4, 21, v - 4, u + 4, 25.6, v + 4, CONC, wear);
  // the big auditorium: a turned, sloping drum
  k.lathe(-25, -17, [[24, 21], [23, 27.4], [20.5, 27.8], [19.6, 30.4], [6, 33.2], [0, 33.4]], CONC, wear, 8, 0.45); k.box(-1, 21, -50, 8, 27.6, -14, CONC, wear); k.box(-26, 21, -50, -8, 28.4, -38, CONC, wear); k.box(-8, 27, -49, 7, 34, -34, DARK, wear);
  const tower = (ring: P2[], y0: number, y1: number, glow: number, power: number): void => {
    ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length]!, L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 1.9)), nu = (b[1] - a[1]) / L, nv = -(b[0] - a[0]) / L; for (let j = 0; j < n; j++) { const f0 = j / n, f1 = (j + 1) / n, out = j % 2 ? 0.35 : 0, q = (f: number, y: number): P3 => [a[0] + (b[0] - a[0]) * f + nu * out, y, a[1] + (b[1] - a[1]) * f + nv * out], w = power * (0.75 + 0.35 * ((j * 7) % 5) / 5); for (let s = 0; s < 3; s++) { const ya = y0 + ((y1 - y0) * s) / 3, yb = y0 + ((y1 - y0) * (s + 1)) / 3, e0 = [1, 0.72, 0.5][s]!, e1 = [0.72, 0.5, 0.34][s]!; k.quad(q(f0, ya), q(f1, ya), q(f1, yb), q(f0, yb), CONC, { glow, power: w, wear: 1 }, [e0, e0, e1, e1]); } } });
    k.slab(ring, y1, DARK, wear); k.slab(ring.map(([u, v]) => [u, v]), y0, DARK, wear);
  };
  tower([[-24, -40], [-9, -41], [-1, -34], [0, -18], [-5, -16.5], [-8, -20], [-22, -21]].reverse() as P2[], 27, 47, 0x1450ff, 0.8); tower(([[-2, 15], [21, 15], [21, 37], [-2, 37]] as P2[]).reverse(), 15, 31.4, 0x1e9bff, 0.6); k.box(16.5, 31, 15.5, 20.8, 33.4, 36.5, DARK, wear);
}

/** Covered pontoon moored off the walk, with a glazed bridge to the shore. */
export function festivalPier(k: Pen, water: number): void {
  k.frame(447, 0, 84, -49.5); const S = 0x9fa8ac, steel = { metal: 0.6, rough: 0.35 };
  k.box(-24, water - 0.5, -4.4, 24, water + 0.75, 4.4, 0x2a3036, { rough: 0.6 }); k.box(-24.2, water + 0.45, -4.6, 24.2, water + 0.62, 4.6, 0xb9bcb8);
  const hood = (u0: number, u1: number, y: number, w: number, step: number, v0: number, along: boolean): void => { const q = (t: number, a: number): P3 => { const c = Math.cos(a) * w, h = y + 2 + Math.sin(a) * w * 0.55; return along ? [t, h, v0 + c] : [v0 + c, h, t]; }; for (let u = u0; u < u1; u += step) for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI, b = ((i + 1) / 6) * Math.PI; k.rod(q(u, a), q(u, b), 0.09, 0xe4e6e4, steel); k.quad(q(u + 0.1, a), q(u + step - 0.1, a), q(u + step - 0.1, b), q(u + 0.1, b), 0x46606a, { rough: 0.12, metal: 0.5, glow: 0xffd7a0, power: 0.28 }); } for (const s of [-1, 1]) for (let u = u0; u < u1; u += step) { const p = (t: number, h: number): P3 => (along ? [t, h, v0 + s * w] : [v0 + s * w, h, t]); k.quad(p(u, y), p(u + step, y), p(u + step, y + 0.95), p(u, y + 0.95), 0x38505a, { rough: 0.15, metal: 0.4 }); k.rod(p(u, y), p(u, y + 2), 0.07, 0xe4e6e4, steel); } };
  hood(-21, 21, water + 0.75, 3, 2.1, 0, true); hood(5, 40, water + 1.9, 1.5, 2.3, 4, false); k.box(2.6, water + 1.6, 4, 5.4, water + 1.95, 41, S, steel); k.string([[-21, water + 4, 3.1], [21, water + 4, 3.1]], 0, 1.4, 0.09, 0xffe0b0, 4); k.string([[-21, water + 4, -3.1], [21, water + 4, -3.1]], 0, 1.4, 0.09, 0xffe0b0, 4);
  for (const u of [-25.4, -9, 9, 25.4]) k.rod([u, water - 2, 5], [u, water + 6.5, 5], 0.38, 0x23282c, {}, 8); for (const u of [-23, 23]) k.bulb(u, water + 5.4, 0, 0.2, 0xff2010, 5);
}
