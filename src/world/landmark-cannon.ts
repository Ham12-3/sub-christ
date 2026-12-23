// Cannon Street: the two brick towers of 1866 with lead domes and red lanterns, and the green-edged railway bridge on fluted columns.
// Place and size from OpenStreetMap parts and LIDAR (tops 45 m above the ground), details from refs/cannon-street.
import type { BufferGeometry } from 'three/webgpu';
import { Kit, pierced, plane, type Hole, type P3 } from './landmark-kit.ts';

const STOCK = 0xb08a58, STONE = 0xc4b695, LEAD = 0x9aa0a4, RED = 0x9c2f2a, GREEN = 0x4a5c46, DARK = 0x2e3a2d, BRICK = 8, PORT = 7, METAL = 11, BASE = 4.6;
export const TOWERS: [number, number][] = [[2305.1, -215], [2252.5, -228.9]];
export function cannonStreet(): BufferGeometry {
  const b = new Kit(BRICK), A = 0.2556; // the towers' own angle on plan
  for (const [cx, cz] of TOWERS) {
    b.at = (p: P3): P3 => [cx + p[0] * Math.cos(A) + p[2] * Math.sin(A), BASE + p[1], cz - p[0] * Math.sin(A) + p[2] * Math.cos(A)];
    const R = 3.45, r = 3.05, ring = (q: number): [number, number][] => [[-q, -q], [q, -q], [q, q], [-q, q]], slab = (q: number, y0: number, y1: number, c = STONE) => { b.style = PORT; b.prism(ring(q), y0, y1, c, { bottom: true }); b.style = BRICK; };
    b.prism(ring(R), -2, 21, STOCK, { top: null }); for (let y = 4; y < 20.5; y += 1.7) slab(R + 0.05, y, y + 0.14, 0x8f7a58); slab(R + 0.45, 21, 21.7); slab(R + 0.25, 20.6, 21);
    for (let i = 0; i < 4; i++) { const f = [plane([-r, 21.7, r], [1, 0], [0, 1]), plane([r, 21.7, r], [0, -1], [1, 0]), plane([r, 21.7, -r], [-1, 0], [0, -1]), plane([-r, 21.7, -r], [0, 1], [-1, 0])][i]!, h: Hole[] = [{ kind: 'round', x: r, y: 2.2, w: 2.5, h: 6.6 }];
      pierced(b, f, [[0, 0], [2 * r, 0], [2 * r, 12], [0, 12]], h, STOCK, 0.7, 0x7d6240, { k: b, c: 0x15130f }); b.style = PORT; for (const x of [0.35, 2 * r - 0.35]) b.bar(f(x, 0, 0.12), f(x, 11.2, 0.12), 0.75, 0.3, 0xb8966a, i % 2 ? [0, 0, 1] : [1, 0, 0]); b.style = METAL; for (let k = 0; k < 6; k++) b.bar(f(r - 1.1 + k * 0.44, 2.2, -0.1), f(r - 1.1 + k * 0.44, 3.3, -0.1), 0.18, 0.12, RED, [1, 0, 0]); b.bar(f(r - 1.25, 3.35, -0.1), f(r + 1.25, 3.35, -0.1), 0.16, 0.2, RED); b.style = BRICK; }
    slab(r + 0.3, 32.6, 33.1); slab(r + 0.75, 33.7, 34.2); slab(r + 0.95, 34.2, 34.7); b.prism(ring(r + 0.1), 33, 33.8, STOCK);
    b.style = METAL; let q0 = 3.3, y0 = 34.7; for (let i = 1; i <= 6; i++) { const a = (i / 6) * 1.32, q = 3.3 * Math.cos(a), y = 34.7 + 4.3 * Math.sin(a); for (let j = 0; j < 4; j++) { const c = (z: number, w: number, k: number): P3 => { const s = ring(w)[k % 4]!; return [s[0], z, s[1]]; }; b.face([c(y0, q0, j), c(y0, q0, j + 1), c(y, q, j + 1), c(y, q, j)], LEAD, [0, 33, 0]); } q0 = q; y0 = y; }
    b.tube([0, 38.7, 0], [0, 40.3, 0], 0.95, 0.8, 8, RED).tube([0, 40.3, 0], [0, 40.55, 0], 1.15, 1.1, 8, RED, true).tube([0, 40.5, 0], [0, 43, 0], 0.85, 0.08, 8, LEAD).tube([0, 42.8, 0], [0, 45.2, 0], 0.07, 0.04, 5, 0x3a3a36).bar([-0.7, 44, 0], [0.9, 44, 0], 0.4, 0.06, 0x3a3a36).bar([0, 43.6, -0.6], [0, 43.6, 0.6], 0.1, 0.06, 0x3a3a36); b.style = BRICK;
  }
  // the bridge: its upstream edge runs from the towers to the south bank
  b.at = (p) => p; b.style = METAL; const p: [number, number] = [2246, -218], q: [number, number] = [2187, -4], L = Math.hypot(q[0] - p[0], q[1] - p[1]), ux = (q[0] - p[0]) / L, uz = (q[1] - p[1]) / L, E = (s: number, o: number, y: number): P3 => [p[0] + ux * s + uz * o, y, p[1] + uz * s - ux * o], span = L / 5;
  for (const o of [-0.4, 31]) { b.bar(E(0, o, 13.6), E(L, o, 13.6), 3.1, 0.5, GREEN).bar(E(0, o, 15.15), E(L, o, 15.15), 0.24, 1, 0x5b6d55).bar(E(0, o, 12), E(L, o, 12), 0.3, 0.9, DARK); for (let s = 0; s < L; s += 2.1) b.bar(E(s, o, 12), E(s, o, 15.1), 0.16, 0.95, DARK, [ux, 0, uz]); }
  b.style = PORT; for (let i = 1; i < 5; i++) for (let j = 0; j < 6; j++) { const c = E(span * i, 0.4 + j * 6, 0); b.tube([c[0], -2, c[2]], [c[0], 9.6, c[2]], 1.7, 1.5, 12, 0x8d8878).tube([c[0], 9.6, c[2]], [c[0], 11.9, c[2]], 1.6, 2.5, 12, 0x9a9584, true); }
  return b.build();
}
