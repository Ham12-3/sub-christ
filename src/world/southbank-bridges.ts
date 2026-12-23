// Waterloo Bridge and Westminster Bridge at their mapped place and LIDAR height, with the traffic on them.
import type { P2, Pen, P3 } from './southbank-kit.ts';
import { dice } from './southbank-kit.ts';

/** A double-decker of no particular company: two rows of lit windows, dark glass at the front, lamps. `dir` +1 or -1 along the bridge. */
export function bus(k: Pen, u: number, y: number, v: number, dir: number): void {
  const L = 5.5, R = 0xa3150f, o = { rough: 0.35 }, g = { glow: 0xffd9a0, power: 1.25, rough: 0.2 };
  k.box(u - L, y + 0.35, v - 1.27, u + L, y + 4.3, v + 1.27, R, o); k.box(u - L + 0.2, y + 4.3, v - 1.1, u + L - 0.2, y + 4.42, v + 1.1, 0xcfcac2, o);
  for (const s of [-1, 1]) { const w = v + s * 1.29; for (const [y0, y1, a] of [[1.35, 2.15, -L + 1.3], [2.95, 3.75, -L + 0.5]] as const) for (let i = 0; i < 6; i++) { const x = a + i * 1.6; if (x + 1.45 < L - 0.2) k.quad([u + x, y + y0, w], [u + x + 1.45, y + y0, w], [u + x + 1.45, y + y1, w], [u + x, y + y1, w], 0x3a3428, g); } for (const x of [-3.2, 3.3]) k.box(u + x - 0.5, y, w - 0.12, u + x + 0.5, y + 1, w + 0.02, 0x0c0c0d); }
  const f = u + dir * (L + 0.02), b = u - dir * (L + 0.02); for (const [y0, y1, p] of [[1.1, 2.3, 0.5], [2.9, 3.8, 0.9]] as const) k.quad([f, y + y0, v - 1.1], [f, y + y0, v + 1.1], [f, y + y1, v + 1.1], [f, y + y1, v - 1.1], 0x14181a, { ...g, power: p }); k.quad([f, y + 2.42, v - 0.8], [f, y + 2.42, v + 0.8], [f, y + 2.78, v + 0.8], [f, y + 2.78, v - 0.8], 0x201808, { glow: 0xffb030, power: 2.4 });
  k.quad([b, y + 2.95, v - 1], [b, y + 2.95, v + 1], [b, y + 3.7, v + 1], [b, y + 3.7, v - 1], 0x14181a, { ...g, power: 0.8 }); for (const s of [-0.95, 0.95]) { k.bulb(f + dir * 0.05, y + 0.8, v + s, 0.17, 0xfff0d8, 14); k.bulb(b - dir * 0.05, y + 0.9, v + s, 0.13, 0xff1408, 9); }
}
export function car(k: Pen, u: number, y: number, v: number, dir: number, color: number): void {
  const o = { rough: 0.28, metal: 0.35 }, dark = { rough: 0.1, metal: 0.2 }, top: P2[] = [[-2.12, 0.5], [-2.1, 0.88], [-1.55, 0.98], [-0.95, 1.4], [0.35, 1.43], [1.1, 0.97], [1.95, 0.8], [2.14, 0.48]], half = (h: number): number => (h > 0.99 ? 0.68 : h > 0.7 ? 0.84 : 0.88), q = (i: number, s: number): P3 => { const [f, h] = top[i]!; return [u + dir * f, y + h, v + s * half(h)]; };
  for (let i = 0; i < 7; i++) { const pane = i === 2 || i === 4; k.quad(q(i, -1), q(i + 1, -1), q(i + 1, 1), q(i, 1), pane ? 0x0d1013 : color, pane ? dark : o); for (const s of [-1, 1]) { const f = (n: number, h: number, w: number): P3 => [u + dir * top[n]![0], y + h, v + s * w]; k.quad(f(i, 0.26, 0.84), f(i + 1, 0.26, 0.84), f(i + 1, Math.min(0.97, top[i + 1]![1]), half(0.8)), f(i, Math.min(0.97, top[i]![1]), half(0.8)), color, o); } }
  for (const s of [-1, 1]) { k.quad([u - dir * 1.45, y + 0.97, v + s * 0.84], [u + dir * 1.08, y + 0.97, v + s * 0.84], [u + dir * 0.33, y + 1.4, v + s * 0.69], [u - dir * 0.95, y + 1.38, v + s * 0.69], 0x0d1013, dark); for (const e of [-1.3, 1.32]) { k.rod([u + dir * e, y + 0.31, v + s * 0.7], [u + dir * e, y + 0.31, v + s * 0.9], 0.32, 0x0c0c0d, { rough: 0.8 }, 9); } k.quad([u + dir * 2.13, y + 0.56, v + s * 0.82], [u + dir * 2.13, y + 0.56, v + s * 0.46], [u + dir * 2.06, y + 0.72, v + s * 0.46], [u + dir * 2.02, y + 0.72, v + s * 0.82], 0xffffff, { glow: 0xffeed0, power: 11 }); k.quad([u - dir * 2.15, y + 0.66, v + s * 0.84], [u - dir * 2.15, y + 0.66, v + s * 0.4], [u - dir * 2.14, y + 0.8, v + s * 0.4], [u - dir * 2.14, y + 0.8, v + s * 0.84], 0x802018, { glow: 0xff1408, power: 5 }); }
  k.quad([u - dir * 2.16, y + 0.42, v - 0.26], [u - dir * 2.16, y + 0.42, v + 0.26], [u - dir * 2.16, y + 0.54, v + 0.26], [u - dir * 2.16, y + 0.54, v - 0.26], 0xc8a428, { glow: 0xffe0a0, power: 0.3 });
}
const traffic = (k: Pen, u0: number, u1: number, y: (u: number) => number, lanes: [number, number][], seed: number, buses: number[]): void => {
  const r = dice(seed), paint = [0x15171a, 0x15171a, 0x8c9094, 0xb9bbb8, 0x26303c, 0x4a1a18]; buses.forEach((u, i) => { const [v, d] = lanes[i % lanes.length]!; bus(k, u, y(u), v, d); });
  for (const [i, [v, d]] of lanes.entries()) for (let u = u0 + r() * 14; u < u1; u += 9 + r() * r() * 48) if (!buses.some((b, j) => j % lanes.length === i && Math.abs(b - u) < 10)) car(k, u, y(u), v, d, paint[Math.floor(r() * paint.length)]!);
};
/** One lamp standard with a head on each side. */
const post = (k: Pen, u: number, y: number, v: number, h: number, color: number): void => { k.rod([u, y, v], [u, y + h, v], 0.09, color, { metal: 0.5 }, 5, 0.05); k.rod([u - 0.7, y + h, v], [u + 0.7, y + h, v], 0.05, color); for (const s of [-0.65, 0.65]) k.bulb(u + s, y + h - 0.12, v, 0.24, 0xffc88a, 9); };

/** Five shallow concrete arches of about 73 m, faced in pale stone, on narrow piers. */
export function waterlooBridge(k: Pen, water: number): void {
  k.frame(524, 0, -60, 59.4); const ST = 0xc4c1b7, w = { wear: 1, rough: 0.9 }, piers = [-210, -137.5, -65, 7.5, 80, 152.5], vn = (u: number): number => -13 + ((u + 225) / 380) * 1.6, vf = (u: number): number => 11.4 + ((u + 225) / 380) * 2.4, deck = (u: number): number => 15 - Math.max(0, u - 120) * 0.013, top = 0.55;
  for (let s = 0; s < piers.length - 1; s++) {
    const a = piers[s]!, b = piers[s + 1]!, n = 22, y = (u: number): number => { const t = Math.abs((u - (a + b) / 2) / ((b - a) / 2)); return 12.75 - 7.4 * (0.2 * t * t + 0.8 * t ** 3.4); };
    for (let i = 0; i < n; i++) {
      const u0 = a + ((b - a) * i) / n, u1 = a + ((b - a) * (i + 1)) / n, near = (u: number): number => Math.max(0, 1 - Math.min(u - a, b - u) / 21) ** 1.7;
      for (const [vv, out] of [[vn, -1], [vf, 1]] as const) {
        const e0 = vv(u0), e1 = vv(u1); k.quad([u0, y(u0), e0], [u1, y(u1), e1], [u1, deck(u1) - 0.75, e1], [u0, deck(u0) - 0.75, e0], ST, w);
        // the rib is hollow between its two faces: a deep dark soffit edge
        k.quad([u0, y(u0), e0], [u1, y(u1), e1], [u1, y(u1) + 0.25, e1 - out * 7.4], [u0, y(u0) + 0.25, e0 - out * 7.4], 0x8a867c, { ...w, glow: 0x5a38ff, power: 1.3 }, [near(u0), near(u1), near(u1) * 0.8, near(u0) * 0.8]);
        k.quad([u0, y(u0) + 0.25, e0 - out * 7.4], [u1, y(u1) + 0.25, e1 - out * 7.4], [u1, 13.4, e1 - out * 7.4], [u0, 13.4, e0 - out * 7.4], 0x6c6860, w);
        // projecting deck edge, its shadow line, rail and strip of light
        k.quad([u0, deck(u0) - 0.75, e0 + out * 0.5], [u1, deck(u1) - 0.75, e1 + out * 0.5], [u1, deck(u1) + top, e1 + out * 0.5], [u0, deck(u0) + top, e0 + out * 0.5], 0xb7b2a6, w); k.quad([u0, deck(u0) - 0.75, e0], [u1, deck(u1) - 0.75, e1], [u1, deck(u1) - 0.75, e1 + out * 0.5], [u0, deck(u0) - 0.75, e0 + out * 0.5], 0x5b574f, w); k.quad([u0, deck(u0) + top, e0 + out * 0.5], [u1, deck(u1) + top, e1 + out * 0.5], [u1, deck(u1) + top, e1 - out * 0.2], [u0, deck(u0) + top, e0 - out * 0.2], 0xb7b2a6, w);
        for (const h of [0.85, 1.15]) k.rod([u0, deck(u0) + h, e0 + out * 0.2], [u1, deck(u1) + h, e1 + out * 0.2], 0.045, 0xa8abab, { metal: 0.6, rough: 0.4 }); k.quad([u0, deck(u0) + 0.98, e0 + out * 0.24], [u1, deck(u1) + 0.98, e1 + out * 0.24], [u1, deck(u1) + 1.1, e1 + out * 0.24], [u0, deck(u0) + 1.1, e0 + out * 0.24], 0x7a5a38, { glow: 0xffa04a, power: 2.6 });
      }
      k.quad([u0, 13.4, vn(u0)], [u1, 13.4, vn(u1)], [u1, 13.4, vf(u1)], [u0, 13.4, vf(u0)], 0x5b574f, w); k.quad([u0, deck(u0), vn(u0)], [u1, deck(u1), vn(u1)], [u1, deck(u1), vf(u1)], [u0, deck(u0), vf(u0)], 0x4a4a4c, { rough: 0.7, glow: 0xffa860, power: 0.07 });
    }
    if (s) { const u = a; for (const [v0, v1] of [[vn(u) + 0.4, vn(u) + 7.2], [vf(u) - 7.2, vf(u) - 0.4]] as const) { k.box(u - 1.9, water - 4, v0, u + 1.9, 6.4, v1, 0x9c978b, w); k.box(u - 3, water - 4, v0 - 0.9, u + 3, water + 1.4, v1 + 0.9, 0x7d786d, w); } for (const v of [vn(u) - 0.6, vf(u) + 0.6]) { k.bulb(u - 2.6, water + 2, v, 0.35, 0x6a50ff, 12); k.bulb(u + 2.6, water + 2, v, 0.35, 0x6a50ff, 12); } }
    const m = (a + b) / 2; for (const v of [vn(m) - 0.55, vf(m) + 0.55]) k.bulb(m, 12.4, v, 0.22, 0xffb040, 9);
  }
  for (let u = -205; u < 150; u += 36) { post(k, u, deck(u), vn(u) + 1.6, 8, 0x8d9090); post(k, u + 18, deck(u), vf(u) - 1.6, 8, 0x8d9090); }
  traffic(k, -205, 150, deck, [[-6.2, 1], [-3, 1], [3.6, -1], [6.8, -1]], 9, [-158, 18, -74, 96, -28]);
}

/** Seven low iron arches in green with stone piers, and the three-globe lamps. */
export function westminsterBridge(k: Pen, water: number): void {
  k.frame(185, 0, 773, 6); const G = 0x5d7360, P = 0x9d978a, vN = (u: number): number => -11.3 - (u * 21.2) / 242, vS = (u: number): number => 14.6 - (u * 20.8) / 247, deck = (u: number): number => 10.4 - (u / 124) ** 2 * 1.5, x = [-124, -91, -55.5, -18.5, 18.5, 55.5, 91, 124];
  for (let s = 0; s < 7; s++) {
    const a = x[s]! + (s ? 1.6 : 0), b = x[s + 1]! - (s < 6 ? 1.6 : 0), n = 10, y = (u: number): number => { const t = (u - (a + b) / 2) / ((b - a) / 2); return water + 1.2 + (deck((a + b) / 2) - 1.5 - water - 1.2) * Math.sqrt(Math.max(0, 1 - t * t)); };
    for (let i = 0; i < n; i++) { const f = (j: number): number => (a + b) / 2 - Math.cos((j / n) * Math.PI) * ((b - a) / 2), u0 = f(i), u1 = f(i + 1); for (const [vv, out] of [[vN, -1], [vS, 1]] as const) { k.quad([u0, y(u0), vv(u0)], [u1, y(u1), vv(u1)], [u1, deck(u1) - 0.3, vv(u1)], [u0, deck(u0) - 0.3, vv(u0)], G, { wear: 0.5, rough: 0.6 }); k.quad([u0, y(u0) - 0.05, vv(u0) + out * 0.12], [u1, y(u1) - 0.05, vv(u1) + out * 0.12], [u1, y(u1) + 0.6, vv(u1) + out * 0.12], [u0, y(u0) + 0.6, vv(u0) + out * 0.12], 0x8ba08a, { rough: 0.5 }); } k.quad([u0, y(u0), vN(u0)], [u1, y(u1), vN(u1)], [u1, y(u1), vS(u1)], [u0, y(u0), vS(u0)], 0x39443b, { rough: 0.8 }); }
  }
  for (let i = 0; i < 24; i++) { const u0 = -124 + (i * 248) / 24, u1 = u0 + 248 / 24; k.quad([u0, deck(u0), vN(u0)], [u1, deck(u1), vN(u1)], [u1, deck(u1), vS(u1)], [u0, deck(u0), vS(u0)], 0x4a4a4c); for (const [vv, out] of [[vN, -0.3], [vS, 0.3]] as const) { k.quad([u0, deck(u0) - 0.45, vv(u0) + out], [u1, deck(u1) - 0.45, vv(u1) + out], [u1, deck(u1) + 1.05, vv(u1) + out], [u0, deck(u0) + 1.05, vv(u0) + out], G, { rough: 0.6 }); k.rod([u0, deck(u0) + 1.1, vv(u0) + out], [u1, deck(u1) + 1.1, vv(u1) + out], 0.12, 0x8ba08a); } }
  for (const [i, u] of x.entries()) for (const [vv, out] of [[vN, -1], [vS, 1]] as const) { if (i && i < 7) { k.box(u - 1.8, water - 4, vv(u) - 1.6, u + 1.8, deck(u) + 1.2, vv(u) + 1.6, P, { wear: 0.8, rough: 0.9 }); k.box(u - 2.4, water - 4, vv(u) - 2.4, u + 2.4, water + 1.3, vv(u) + 2.4, P, { wear: 1, rough: 0.9 }); } const v = vv(u) + out * 0.3, y = deck(u) + 1.2; k.rod([u, y, v], [u, y + 3.4, v], 0.1, G, {}, 5); for (const [du, h] of [[-0.55, 3.1], [0.55, 3.1], [0, 3.9]] as const) k.egg([u + du, y + h, v] as P3, [0.28, 0.32, 0.28], 0xfff0d8, { glow: 0xffd8a0, power: 6 }, 6, 4); }
  traffic(k, -118, 118, deck, [[-5, 1], [-1.6, 1], [3, -1], [6.4, -1]].map(([v, d]) => [v! + 0, d!] as [number, number]), 5, [-66, 30, 78, -20]);
}
