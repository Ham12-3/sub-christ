// The London Eye: 120 m triangular lattice rim, 32 glass capsules held in rings on the outside, cable spokes, one A-frame on the land side, boarding deck and pier.
import { BufferAttribute, BufferGeometry, DoubleSide, Mesh, MeshStandardNodeMaterial, type Material } from 'three/webgpu';
import { mix, vec3 } from 'three/tsl';
import type { StageData } from './data.ts';
import { MAIN_ONLY } from '../render/layers.ts';
import { dice, Pen, type P3 } from './southbank-kit.ts';

const W = 0xdedad6, S = 0xb4b9bc, LIT = 0xff1c12;

export function londonEye(d: StageData, kit: Material, building: Material, lamps: { value: number }): Mesh[] {
  const l = d.landmarks['london-eye']!, k = new Pen().frame(l.x, l.base, l.z, l.axis ?? 0), R = 60, hub = l.height - R - 5.2, r = dice(12);
  // u: along the axle, land side positive. a: angle round the wheel from the top
  const at = (a: number, rad: number, u: number): P3 => [u, hub + Math.cos(a) * rad, Math.sin(a) * rad], N = 64, IN = R - 5.4, paint = { rough: 0.45, metal: 0.1, glow: LIT, power: 0.13 }, web = { rough: 0.45, metal: 0.1, glow: LIT, power: 0.09 };
  for (let i = 0; i < N * 2; i++) { const a = (i / (N * 2)) * 6.28319, b = ((i + 1) / (N * 2)) * 6.28319; for (const u of [-3.3, 3.3]) k.rod(at(a, R, u), at(b, R, u), 0.36, W, paint, 5); k.rod(at(a, IN, 0), at(b, IN, 0), 0.4, W, paint, 5); }
  for (let i = 0; i < N; i++) {
    const a = (i / N) * 6.28319, b = ((i + 1) / N) * 6.28319, m = (a + b) / 2; k.rod(at(a, R, -3.3), at(a, R, 3.3), 0.17, W, web, 4); k.rod(at(a, R, i % 2 ? -3.3 : 3.3), at(b, R, i % 2 ? 3.3 : -3.3), 0.13, W, web, 3);
    for (const u of [-3.3, 3.3]) { k.rod(at(a, R, u), at(a, IN, 0), 0.16, W, web, 4); k.rod(at(a, IN, 0), at(m, R, u), 0.12, W, web, 3); k.rod(at(m, R, u), at(b, IN, 0), 0.12, W, web, 3); }
    // spokes: pairs running to both ends of the hub, and the red lamps along the inner tube
    k.rod(at(a, IN, 0), at(a + 0.5, 1.6, i % 2 ? -4.6 : 4.6), 0.07, 0x9298a0, { rough: 0.4, metal: 0.5 }, 3); if (i % 4 === 0) for (const t of [-0.9, 0.9]) k.rod(at(a, IN, 0), at(a + t, 1.7, 0), 0.07, 0x9298a0, { rough: 0.4, metal: 0.5 }, 3);
    for (const q of [a, m]) k.bulb(...at(q, IN - 0.55, 0), 0.36, LIT, 9); if (i % 2) k.bulb(...at(a, R + 0.45, -3.3), 0.22, 0xff5040, 5);
  }
  // hub and spindle, both flanges, the cap on the river side
  k.rod([-6.5, hub, 0], [14, hub, 0], 1.65, W, { rough: 0.4 }, 16); k.rod([-9.5, hub, 0], [-6.5, hub, 0], 1.05, S, { rough: 0.4, metal: 0.4 }, 12); for (const u of [-5.6, -3.8, 3.8, 5.6]) k.rod([u - 0.22, hub, 0], [u + 0.22, hub, 0], 2.5, S, { rough: 0.4, metal: 0.4 }, 18); k.lathe(0, 0, [], W); for (const u of [-6.5, 14, 15.6]) k.egg([u, hub, 0], [0.2, 1.7, 1.7], S, { rough: 0.4 }, 12, 6); k.rod([14, hub, 0], [15.6, hub, 0], 2.1, W, { rough: 0.4 }, 14);
  // legs: thick in the middle, narrow at both ends, meeting under the spindle; four cables back to one anchor
  for (const s of [-1, 1]) { const top: P3 = [13.4, hub - 1.2, s * 1.1], foot: P3 = [36.5, 0.6, s * 13.5], mid = (f: number): P3 => [top[0] + (foot[0] - top[0]) * f, top[1] + (foot[1] - top[1]) * f, top[2] + (foot[2] - top[2]) * f]; for (const [f0, f1, r0, r1] of [[0, 0.3, 0.9, 1.45], [0.3, 0.65, 1.45, 1.5], [0.65, 1, 1.5, 0.8]] as const) k.rod(mid(f0), mid(f1), r0, W, { rough: 0.42, glow: LIT, power: 0.04 }, 12, r1); k.box(34.6, -0.6, s * 13.5 - 2.4, 39.4, 0.9, s * 13.5 + 2.4, 0xa29c90, { wear: 0.8 }); for (const v of [0.6, 1.8]) k.rod([15, hub + 1, s * v * 0.6], [50, 0.6, s * v * 3.6], 0.13, 0xc9cccd, { metal: 0.4, rough: 0.4 }, 5); k.lathe(50, s * 6.5, [[6, 0], [5.6, 0.7], [0, 0.8]], 0x8f897d, { wear: 0.8 }, 12); }
  // capsules
  const glass: number[] = [], pane = (p: P3[]): void => { for (const i of [0, 1, 2, 0, 2, 3]) glass.push(...k.at(...p[i]!)); }, coats = [0x1c1f26, 0x5a2420, 0x283a4c, 0x4a4238, 0x7a7468, 0x243028];
  for (let i = 0; i < 32; i++) {
    const a = ((i + 0.5) / 32) * 6.28319, c = at(a, R + 3.35, 0), e = (n: number, h: number, g = 1): P3 => { const t = n * Math.PI * 2, b = Math.asin(h); return [c[0] + Math.cos(t) * Math.cos(b) * 4 * g, c[1] + h * 2.05 * g, c[2] + Math.sin(t) * Math.cos(b) * 2.05 * g]; };
    k.egg(c, [4, 2.05, 2.05], 0xc4c8ca, { rough: 0.35, metal: 0.3, glow: LIT, power: 0.03 }, 14, 3, -1, -0.28); k.slab(Array.from({ length: 12 }, (_, n) => { const p = e(n / 12, -0.42, 0.96); return [p[0], p[2]]; }), c[1] - 0.86, 0x4a4a48, { glow: 0xffe0b8, power: 0.3 });
    for (let n = 0; n < 14; n++) for (const [h0, h1] of [[-0.28, 0.35], [0.35, 0.8], [0.8, 1]] as const) pane([e(n / 14, h0), e((n + 1) / 14, h0), e((n + 1) / 14, h1), e(n / 14, h1)]);
    for (let n = 0; n < 14; n += 2) k.path([e(n / 14, -0.28, 1.01), e(n / 14, 0.35, 1.01), e(n / 14, 0.8, 1.01)], 0.045, 0x565c60, { metal: 0.5, rough: 0.4 }, 3); for (const h of [-0.28, 0.8]) for (let n = 0; n < 14; n++) k.rod(e(n / 14, h, 1.01), e((n + 1) / 14, h, 1.01), 0.06, 0x565c60, { metal: 0.5, rough: 0.4 }, 3);
    k.box(c[0] - 1.1, c[1] - 0.85, c[2] - 0.35, c[0] + 1.1, c[1] - 0.4, c[2] + 0.35, 0x6a5236); k.box(c[0] - 1.6, c[1] + 1.86, c[2] - 0.7, c[0] + 1.6, c[1] + 2.25, c[2] + 0.7, 0x9da2a4, { metal: 0.4, rough: 0.4 }); // bench, roof plant
    for (let p = 0, n = 3 + Math.floor(r() * 7); p < n; p++) { const t = r() * 6.28, x = c[0] + Math.cos(t) * 2.7, z = c[2] + Math.sin(t) * 1.25, h = 1.5 + r() * 0.3, col = coats[Math.floor(r() * 6)]!; k.box(x - 0.2, c[1] - 0.86, z - 0.16, x + 0.2, c[1] - 0.86 + h * 0.85, z + 0.16, col); k.box(x - 0.1, c[1] - 0.86 + h * 0.86, z - 0.1, x + 0.1, c[1] - 0.86 + h, z + 0.1, 0x9a7460); }
    k.bulb(c[0], c[1] + 1.6, c[2], 0.16, 0xffe6c4, 4); for (const u of [-1.55, 1.55]) { const w = Math.sqrt(1 - (u / 4) ** 2) * 2.05 + 0.13; for (let n = 0; n < 16; n++) { const q = (j: number): P3 => [c[0] + u, c[1] + Math.cos((j / 16) * 6.2832) * w, c[2] + Math.sin((j / 16) * 6.2832) * w]; k.rod(q(n), q(n + 1), 0.13, W, paint, 4); } k.rod([c[0] + u, c[1] - Math.cos(a) * w, c[2] - Math.sin(a) * w], at(a, R, u * 2.1), 0.16, W, web, 4); }
  }
  // boarding deck across the foot of the wheel, the two drive towers that grip the rim, ramps, canopy, pier with its masts
  const D = { rough: 0.5, metal: 0.4 }; k.box(-5, 1, -13, 9, 1.5, 13, 0x7f8386, D); for (const u of [-5, 9]) { k.box(u - 0.05, 1.5, -13, u + 0.05, 2.6, 13, 0x6d8088, { rough: 0.2, metal: 0.4 }); k.string([[u, 2.7, -13], [u, 2.7, 13]], 0, 1.3, 0.07, 0xffdcb0, 5); }
  for (const s of [-1, 1]) for (const u of [-7.2, 7]) { k.box(u - 1.1, 5.4, s * 24 - 5, u + 1.1, 6.6, s * 24 + 5, 0x5c6266, D); k.box(u - 1.6, -5, s * 24 - 1, u - 0.6, 5.4, s * 24 + 1, 0x9ba0a3, D); k.box(u + 0.6, -5, s * 24 - 1, u + 1.6, 5.4, s * 24 + 1, 0x9ba0a3, D); for (let v = -5; v <= 5; v += 2.5) k.box(u - 1.25, 5.3, s * 24 + v - 0.12, u + 1.25, 7.7, s * 24 + v + 0.12, 0xb4b9ba, D); for (const y of [7.7, 8.6]) for (const e of [-1.6, 1.6]) k.rod([u + e, y, s * 24 - 5], [u + e, y, s * 24 + 5], 0.05, 0xc4c8c9, D, 3); k.string([[u - 2.1, 5.3, s * 24 - 6.4], [u - 2.1, 5.3, s * 24 + 6.4]], 0, 1.6, 0.1, LIT, 6); }
  k.box(9, -1, -34, 13, 1.2, 34, 0x8f897d, { wear: 0.6 }); for (const s of [-1, 1]) { k.quad([9.4, 1.5, s * 13], [12.4, 1.5, s * 13], [12.4, 0.2, s * 30], [9.4, 0.2, s * 30], 0x7f8386, D); k.quad([12.4, 1.5, s * 13], [12.4, 0.2, s * 30], [12.4, 1.3, s * 30], [12.4, 2.6, s * 13], 0x5f7780, { rough: 0.2, metal: 0.4, glow: 0xffd8a8, power: 0.12 }); }
  k.box(-30, -3.4, -52, -22, d.water - l.base + 1.1, 40, 0x363d42, { rough: 0.6 }); k.box(-29.6, d.water - l.base + 1.1, -51.6, -22.4, d.water - l.base + 1.25, 39.6, 0x8c8f8c, { rough: 0.6 }); for (let v = -48; v <= 38; v += 14.3) for (const s of [-1, 1]) k.rod([-26 + s, 0.6, v], [-26 + s * 7.5, 9, v + 3], 0.2, W, { rough: 0.4, glow: LIT, power: 0.12 }, 5, 0.08); for (const u of [-29.8, -22.2]) { k.rod([u, 2, -51], [u, 2, 39], 0.04, 0xc8cccd, { metal: 0.6 }); k.string([[u, 2.1, -51], [u, 2.1, 39]], 0, 3, 0.09, 0xffe0b4, 5); } k.box(-28, 1.1, -20, -24, 3.6, 8, 0x46606a, { rough: 0.15, metal: 0.4, glow: 0xffd7a0, power: 0.35 }); k.box(-28.6, 3.6, -21, -23.4, 3.8, 9, W); k.quad([-22, 1.3, -30], [-22, 1.3, -27.4], [8, 1.4, -27.4], [8, 1.4, -30], 0x8c8f8c, D);
  const out = k.meshes('london-eye', kit, building, false), g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(glass), 3)); g.computeVertexNormals(); g.computeBoundingSphere(); out[0]!.name = 'london-eye';
  const m = new MeshStandardNodeMaterial({ color: 0x5d7078, roughness: 0.06, metalness: 0.55, transparent: true, opacity: 0.42, side: DoubleSide, depthWrite: false }); m.emissiveNode = vec3(1, 0.7, 0.42).mul(mix(0.02, 0.09, lamps as never)); const o = new Mesh(g, m); o.name = 'eye-glass'; o.layers.set(MAIN_ONLY); out.push(o); return out;
}
