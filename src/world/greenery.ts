// Christmas greenery built from short needles: trees in tubs and swags with warm bulbs.
import { Rng } from '../core/rng.ts';
import type { Pen } from './southbank-kit.ts';

const GREEN = [0x1d3a22, 0x274a2b, 0x15301b, 0x2f5533];
function tuft(k: Pen, r: Rng, c: [number, number, number], q: number, n: number): void { for (let j = 0; j < n; j++) k.rod(c, [c[0] + r.range(-q, q), c[1] + r.range(-q, q * 0.7), c[2] + r.range(-q, q)], 0.007, r.pick(GREEN), { rough: 0.9 }, 3, 0.002); }
/** A tree 2.4 m high in a tub. */
export function tree(k: Pen, r: Rng, X: number, Z: number, y0: number, fine = 620): void {
  k.lathe(X, Z, [[0.2, y0], [0.26, y0 + 0.34], [0.23, y0 + 0.34]], 0x5b2a20, { rough: 0.7 }, 14); k.rod([X, y0 + 0.3, Z], [X, y0 + 2.3, Z], 0.035, 0x3b2a1c, {}, 6, 0.01);
  for (let i = 0; i < fine; i++) {
    const f = i / fine, a = i * 2.4, q = (1 - f) * 0.72 * Math.sqrt(r.range(0.25, 1)) + 0.03, y = y0 + 0.5 + f * 1.75 - q * 0.22, e = (1 - f) * 0.76; tuft(k, r, [X + Math.cos(a) * q, y, Z + Math.sin(a) * q], 0.11, 5);
    if (i % 11 === 0) k.bulb(X + Math.cos(a) * (e + 0.03), y, Z + Math.sin(a) * (e + 0.03), 0.015, 0xffc06a, 9); if (i % 29 === 5) k.egg([X + Math.cos(a) * e, y - 0.05, Z + Math.sin(a) * e], [0.04, 0.04, 0.04], r.pick([0x8f1f1c, 0xb98a2e, 0xc9ccd0]), { rough: 0.15, metal: 0.6 }, 10, 6);
  }
  k.egg([X, y0 + 2.36, Z], [0.06, 0.09, 0.06], 0xffe2a0, { glow: 0xffd890, power: 2.5 }, 5, 4);
}
/** Greenery hung between two points, `sag` deep in the middle. */
export function swag(k: Pen, r: Rng, a: [number, number, number], b: [number, number, number], sag: number): void {
  const l = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.round(l * 25); for (let i = 0; i < n; i++) { const f = i / n, c: [number, number, number] = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f - sag * Math.sin(Math.PI * f), a[2] + (b[2] - a[2]) * f]; tuft(k, r, c, 0.085, 4); if (i % 7 === 3) k.bulb(c[0], c[1] - 0.05, c[2], 0.017, 0xffc477, 9); if (i % 38 === 19) k.egg([c[0], c[1] - 0.1, c[2]], [0.045, 0.045, 0.045], r.pick([0x8f1f1c, 0xb98a2e]), { rough: 0.2, metal: 0.5 }, 10, 6); }
}
