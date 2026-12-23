// County Hall: Portland stone on the river, steep tiled roofs with two rows of green copper dormers, tall chimneys, a columned crescent and a slim green turret.
// Plan from the OpenStreetMap outline, eaves (29 m), ridge (38 m) and pavilion roofs (41 m) from LIDAR.
import type { Pen, P2, P3 } from './southbank-kit.ts';
import { WALL } from './southbank-kit.ts';
import { litFront } from './southbank-arts.ts';

const STONE = 0xcbc3b2, PALE = 0xd6cfbf, TILE = 0x4f3a30, COPPER = 0x4ba383, o = { wear: 0.6, rough: 0.88 }, tile = { wear: 0.7, rough: 0.85 };

/** One wing: walls in three storeys of character, cornice, steep roof with dormers. Straight outline of four corners, clockwise seen from above; `show` marks sides that need detail. */
function wing(k: Pen, q: [P2, P2, P2, P2], show: boolean[], eaves = 28.6, ridge = 37.6, run = 7.4): void {
  const c: P2 = [q.reduce((s, p) => s + p[0], 0) / 4, q.reduce((s, p) => s + p[1], 0) / 4], G = 5;
  const inn = q.map((p): P2 => { const a = q[(q.indexOf(p) + 3) % 4]!, b = q[(q.indexOf(p) + 1) % 4]!, e = (m: P2): P2 => { const d: P2 = [m[0] - p[0], m[1] - p[1]], L = Math.hypot(...d); return [d[0] / L, d[1] / L]; }, u = e(a), v = e(b), r = Math.min(run, Math.hypot(a[0] - p[0], a[1] - p[1]) * 0.49, Math.hypot(b[0] - p[0], b[1] - p[1]) * 0.49); return [p[0] + (u[0] + v[0]) * r, p[1] + (u[1] + v[1]) * r]; }); void c;
  k.slab(inn, ridge, 0x5a5652, o);
  q.forEach((a, i) => {
    const b = q[(i + 1) % 4]!, ia = inn[i]!, ib = inn[(i + 1) % 4]!; k.quad([a[0], eaves, a[1]], [b[0], eaves, b[1]], [ib[0], ridge, ib[1]], [ia[0], ridge, ia[1]], TILE, tile);
    if (!show[i]) { k.wall(b, a, G - 1, eaves, WALL.portland, STONE, i, G); return; }
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), du = (b[0] - a[0]) / L, dv = (b[1] - a[1]) / L, nu = dv, nv = -du, at = (t: number, y: number, d: number): P3 => [a[0] + du * t + nu * d, y, a[1] + dv * t + nv * d];
    const band = (y0: number, y1: number, d: number, col = PALE): void => { k.quad(at(0, y0, d), at(L, y0, d), at(L, y1, d), at(0, y1, d), col, o); k.quad(at(0, y1, d), at(L, y1, d), at(L, y1, 0), at(0, y1, 0), col, o); k.quad(at(0, y0, d), at(L, y0, d), at(L, y0, 0), at(0, y0, 0), 0x8b8578, o); };
    k.wall(b, a, 3, 13, WALL.portland, 0xc2baa8, 4, G); k.wall(b, a, 13, eaves - 0.6, WALL.portland, STONE, 5, 13);
    band(12.7, 13.3, 0.45); band(23.6, 24, 0.3); band(eaves - 0.9, eaves, 0.95); band(5, 6.2, 0.25);
    // rusticated corners and thin pilasters, washed by lamps at their feet
    for (const t of [1.2, L - 1.2]) for (let y = 6; y < 27.4; y += 1.1) k.quad(at(t - 1.2, y, 0.22), at(t + 1.2, y, 0.22), at(t + 1.2, y + 0.92, 0.22), at(t - 1.2, y + 0.92, 0.22), PALE, o);
    for (let t = 4.8; t < L - 3; t += 5.2) for (const [y0, y1, e0, e1] of [[5, 12.7, 1, 0.45], [13.3, 23.6, 0.42, 0.12]] as const) k.quad(at(t - 0.32, y0, 0.16), at(t + 0.32, y0, 0.16), at(t + 0.32, y1, 0.16), at(t - 0.32, y1, 0.16), PALE, { ...o, glow: 0xffa050, power: 0.55 }, [e0, e0, e1, e1]);
    // two rows of copper dormers
    const slope = (t: number, f: number): P3 => { const s = t / L, p: P2 = [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s], m: P2 = [ia[0] + (ib[0] - ia[0]) * s, ia[1] + (ib[1] - ia[1]) * s]; return [p[0] + (m[0] - p[0]) * f, eaves + (ridge - eaves) * f, p[1] + (m[1] - p[1]) * f]; };
    for (const [f, w, h, step] of [[0.1, 0.85, 1.9, 3.9], [0.5, 0.6, 1.35, 5.2]] as const) for (let t = 5; t < L - 4.5; t += step) { const p = slope(t, f), d = (u: number, y: number, e: number): P3 => [p[0] + du * u + nu * e, p[1] + y, p[2] + dv * u + nv * e]; k.quad(d(-w, 0, 0.3), d(w, 0, 0.3), d(w, h, 0.3), d(-w, h, 0.3), COPPER, o); k.quad(d(-w * 0.62, 0.35, 0.33), d(w * 0.62, 0.35, 0.33), d(w * 0.62, h * 0.86, 0.33), d(-w * 0.62, h * 0.86, 0.33), 0x1b2124, { glow: 0xffb468, power: (Math.floor(t * 3.7) + i) % 5 < 2 ? 1.1 : 0.03 }); k.quad(d(-w, h, 0.4), d(w, h, 0.4), d(w, h + 0.35, -2.2), d(-w, h + 0.35, -2.2), COPPER, o); for (const s of [-1, 1]) k.tri(d(s * w, 0, 0.3), d(s * w, h, 0.3), d(s * w, h, -h * 0.9), COPPER, o); }
  });
}
const chimney = (k: Pen, u: number, v: number, y: number, w = 1.5, l = 2.6): void => { k.box(u - w, 30, v - l, u + w, y, v + l, STONE, o); k.box(u - w - 0.3, y - 1.3, v - l - 0.3, u + w + 0.3, y - 0.8, v + l + 0.3, PALE, o); k.box(u - w - 0.2, y, v - l - 0.2, u + w + 0.2, y + 0.4, v + l + 0.2, PALE, o); for (let i = -1; i <= 1; i++) k.rod([u, y + 0.4, v + i * l * 0.55], [u, y + 1.5, v + i * l * 0.55], 0.28, 0x9a6a4a, o, 5); };

export function countyHall(k: Pen): void {
  k.frame(395, 0, 640, 100); // u runs south along the river, v towards the river
  wing(k, [[-106, -41], [-88, -41], [-88, 64], [-106, 65]].map((p) => p as P2) as [P2, P2, P2, P2], [true, false, true, true]);
  wing(k, [[-88, 45], [-34, 41], [-34, 59.7], [-88, 63.7]] as [P2, P2, P2, P2], [false, false, true, false]); wing(k, [[50, 35], [101, 31], [101, 49.6], [50, 52.6]] as [P2, P2, P2, P2], [false, false, true, false]); wing(k, [[101, -29.4], [119.5, -29.3], [119.9, 48.3], [101, 49.6]] as [P2, P2, P2, P2], [false, true, true, false]);
  wing(k, [[-88, -40], [101, -29.4], [101, -11], [-88, -22]] as [P2, P2, P2, P2], [true, false, false, false]); wing(k, [[-52, -24], [-36, -24], [-36, 44], [-52, 44]] as [P2, P2, P2, P2], [false, false, false, false]); wing(k, [[36, -18], [52, -18], [52, 36], [36, 36]] as [P2, P2, P2, P2], [false, false, false, false]);
  // two pavilions either side of the crescent, each with a tall arched opening and a peaked roof
  for (const [u0, u1, v] of [[-34, -19, 64], [35, 50, 58.6]] as const) {
    k.walls([[u0, v - 22], [u1, v - 22], [u1, v], [u0, v]], 4, 31, WALL.blind, STONE, 0); const m = (u0 + u1) / 2, z = v + 0.05; k.box(u0 - 0.6, 30.2, v - 22, u1 + 0.6, 31.4, v + 0.9, PALE, o); k.box(u0 - 0.3, 12.7, v - 5, u1 + 0.3, 13.3, v + 0.5, PALE, o);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI, b = ((i + 1) / 12) * Math.PI, c = (t: number, r: number, d: number): P3 => [m + Math.cos(t) * r, 25 + Math.sin(t) * r, z + d]; k.quad(c(a, 2.6, 0.5), c(b, 2.6, 0.5), c(b, 3.6, 0.5), c(a, 3.6, 0.5), PALE, o); k.tri(c(a, 2.6, 0.06), c(b, 2.6, 0.06), [m, 25, z + 0.06], 0x20262a, { glow: 0xffb468, power: 0.8 }); }
    k.quad([m - 2.6, 14, z + 0.06], [m + 2.6, 14, z + 0.06], [m + 2.6, 25, z + 0.06], [m - 2.6, 25, z + 0.06], 0x20262a, { glow: 0xffb468, power: 0.7 }); for (const y of [17.4, 21]) k.box(m - 2.6, y, z, m + 2.6, y + 0.7, z + 0.3, PALE, o); for (const u of [-5.4, -3.9, 3.9, 5.4]) k.rod([m + u, 13.3, v + 0.4], [m + u, 25.5, v + 0.4], 0.5, PALE, { ...o, glow: 0xffa050, power: 0.14 }, 6); k.box(m - 1.6, 5, v - 0.2, m + 1.6, 10.5, v + 0.12, 0x2a2018, { glow: 0xffb468, power: 1.1 });
    const e: P2[] = [[u0, v - 22], [u1, v - 22], [u1, v], [u0, v]]; e.forEach((a, i) => { const b = e[(i + 1) % 4]!, t = (p: P2): P3 => [m + (p[0] - m) * 0.18, 42.2, v - 11 + (p[1] - v + 11) * 0.3]; k.quad([a[0], 31.4, a[1]], [b[0], 31.4, b[1]], t(b), t(a), TILE, tile); });
  }
  // the crescent: a two-storey row of giant columns over a plain base, round windows above, curved roof behind
  const cx = 7.9, cv = 63.4, R = 26.4, n = 22, P = (i: number, r: number, y: number): P3 => { const t = Math.PI * (0.02 + (0.96 * i) / n); return [cx - Math.cos(t) * r, y, cv - Math.sin(t) * r * 0.99]; };
  for (let i = 0; i < n; i++) {
    const a = P(i, R, 0), b = P(i + 1, R, 0), lit = [0.9, 0.25, 0.7, 0.1, 1][i % 5]!; k.quad(P(i, R, 8), P(i + 1, R, 8), P(i + 1, R, 13), P(i, R, 13), STONE, { ...o, glow: 0xffa050, power: 0.35 }, [1, 1, 0.4, 0.4]); k.quad(P(i, R + 2.6, 13), P(i + 1, R + 2.6, 13), P(i + 1, R + 2.6, 24), P(i, R + 2.6, 24), 0x8f8674, { ...o, glow: 0xffa050, power: 0.5 }, [1, 1, 0.5, 0.5]);
    for (const [y0, y1] of [[14, 17.6], [19, 22.6]] as const) { const m = (f: number, y: number): P3 => { const c = P(i + f, R + 2.5, y); return c; }; k.quad(m(0.28, y0), m(0.72, y0), m(0.72, y1), m(0.28, y1), 0x20262a, { glow: 0xffc078, power: lit * 1.5 }); } k.rod(P(i, R + 0.5, 13), P(i, R + 0.5, 23.6), 0.72, PALE, { ...o, glow: 0xffa050, power: 0.22 }, 7, 0.62);
    k.quad(P(i, R - 0.2, 23.6), P(i + 1, R - 0.2, 23.6), P(i + 1, R - 0.2, 29.6), P(i, R - 0.2, 29.6), STONE, o); k.quad(P(i, R - 0.2, 23.6), P(i + 1, R - 0.2, 23.6), P(i + 1, R + 2.6, 23.6), P(i, R + 2.6, 23.6), 0x8b8578, o); for (const y of [23.6, 29.2]) k.quad(P(i, R - 0.9, y), P(i + 1, R - 0.9, y), P(i + 1, R - 0.9, y + 0.7), P(i, R - 0.9, y + 0.7), PALE, o); k.quad(P(i, R - 0.9, 29.9), P(i + 1, R - 0.9, 29.9), P(i + 1, R + 1, 29.9), P(i, R + 1, 29.9), PALE, o);
    const w = P(i + 0.5, R - 0.35, 27); k.egg(w, [0.75, 0.75, 0.75], 0x20262a, { glow: 0xffb468, power: 0.5 }, 6, 4); k.quad(P(i, R + 1, 29.9), P(i + 1, R + 1, 29.9), P(i + 1, R + 10, 40.4), P(i, R + 10, 40.4), TILE, tile); k.quad(P(i, R + 10, 40.4), P(i + 1, R + 10, 40.4), P(i + 1, R + 16, 36), P(i, R + 16, 36), TILE, tile); void a; void b;
  }
  k.slab([[-14, 60], [-14, 44], [0, 37], [16, 37], [30, 44], [30, 60]], 8.6, 0x8d887c, o); litFront(k, [-13.6, 62.6], [31, 60.4], 4.6, 7.9, 1, 3.2, -1, 51, 0.9); k.box(-14, 7.8, 60, 31.6, 9.6, 62.8, STONE, o);
  // the turret: square stone foot, two open copper stages, a small dome and a spike
  const T = 6, V = 30, c = { wear: 0.6, rough: 0.7 }; k.box(T - 3.4, 34, V - 3.4, T + 3.4, 42.5, V + 3.4, COPPER, c); k.box(T - 3.8, 42.2, V - 3.8, T + 3.8, 42.9, V + 3.8, 0x62c2a0, c); for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283 + 0.39, x = Math.cos(a), y = Math.sin(a); k.rod([T + x * 2.5, 42.9, V + y * 2.5], [T + x * 2.5, 48.2, V + y * 2.5], 0.36, 0x62c2a0, c, 5); k.rod([T + x * 1.4, 49, V + y * 1.4], [T + x * 1.4, 52, V + y * 1.4], 0.22, 0x62c2a0, c, 4); }
  k.lathe(T, V, [[1.7, 42.9], [1.7, 48.2]], 0x3d6456, { ...c, glow: 0xffd0a0, power: 0.35 }, 8); k.lathe(T, V, [[3.3, 48], [3.3, 48.7], [2.1, 49.2]], 0x62c2a0, c, 8); k.lathe(T, V, [[1.8, 51.8], [1.9, 52.3], [1.5, 53.6], [0.5, 54.6], [0.12, 57.4]], COPPER, c, 8);
  for (const [u, v, y] of [[-97, -30, 43], [-97, 0, 43], [-97, 28, 43], [-98, 52, 43.6], [-80, 54, 43.4], [-63, 53, 43.4], [-45, 51, 43.6], [-37, 50, 45], [52, 46, 45.6], [66, 43, 43.6], [83, 42, 43.6], [100, 40, 44.6], [111, 26, 43.6], [111, 0, 43.6], [-70, -31, 42], [-40, -29, 42], [-5, -27, 42], [30, -25, 42], [60, -23, 42]] as const) chimney(k, u, v, y, u > -90 && u < 100 ? 2.4 : 1.4, u > -90 && u < 100 ? 1.4 : 2.4);
}
