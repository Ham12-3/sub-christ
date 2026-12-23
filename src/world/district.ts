// The District line, Monument to Temple: brick cuttings and arches, cast-iron girders with brick vaults between, soot, cables, two tracks with four rails each, and four stations with platforms on the outside.
// Follows photos in refs/district-tunnel and refs/subsurface-tunnel. Station names and places are real; the signs, posters and train colours are our own, and the openings to the sky are placed for the game.
import { BufferAttribute, BufferGeometry, ExtrudeGeometry, Mesh, MeshBasicNodeMaterial, Path, PlaneGeometry, Shape, Vector2, type DirectionalLight, type Material } from 'three/webgpu';
import { abs, cameraPosition, dot, float, floor, fract, fwidth, max, mix, mx_noise_float, normalize, positionWorld, smoothstep, step, texture, vec2, vec3 } from 'three/tsl';
import { S4, STATIONS } from '../core/course4.ts';
import { Rng } from '../core/rng.ts';
import type { Surfaces } from '../render/surfaces.ts';
import { Lay, seq, setSect } from './lay.ts';
import { Pen, type Paint } from './southbank-kit.ts';
import type { Track } from './track.ts';
import { polished, type Room, fittings, joints, lining, mirrored, sweep, type At, type Lamp, type N, type Open, type P2, type Place } from './under.ts';
import { company, SEAT } from './crowd.ts';
import { swag, tree } from './greenery.ts';
import { board, Prints, printMaterial } from './print.ts';

const WALL = 4.95, C = 2.5, EDGE = 4.13, TOP = 0.92, BACK = 9.3, SPRING = 2.3, CROWN = 5.75, SOFFIT = 5.0, STREET = 7.3, BAY = 2.4;
type RGB = [number, number, number];
interface Look { tile: RGB; band: RGB; size: number; post: 'square' | 'round' | 'iron'; postTone: number; floor: RGB; slab: number; joint: number; door: number }
const LOOKS: Look[] = [
  { tile: [0.68, 0.5, 0.15], band: [0.68, 0.5, 0.15], size: 0.2, post: 'square', postTone: 0xc79a45, floor: [0.075, 0.077, 0.08], slab: 0.9, joint: 0.35, door: 0x3e6d8c }, // Cannon Street: warm yellow tiles, square columns, dark polished floor
  { tile: [0.6, 0.61, 0.58], band: [0.05, 0.16, 0.1], size: 0.1, post: 'iron', postTone: 0x24483a, floor: [0.1, 0.098, 0.09], slab: 0.6, joint: 0.45, door: 0x24483a }, // Mansion House: white tiles, green iron
  { tile: [0.55, 0.58, 0.54], band: [0.2, 0.21, 0.21], size: 0.3, post: 'round', postTone: 0x7e8284, floor: [0.5, 0.485, 0.42], slab: 0.4, joint: 0.75, door: 0x5f6b6d }, // Blackfriars: pale panels, round brushed-steel columns, square cream floor tiles
  { tile: [0.52, 0.5, 0.41], band: [0.09, 0.2, 0.09], size: 0.15, post: 'iron', postTone: 0xb9ab84, floor: [0.065, 0.065, 0.06], slab: 0.9, joint: 0.35, door: 0x365a35 }, // Temple: cream and green, slim cream columns
];
const TUNNEL: Lamp[] = [{ r: -4.6, u: 2.95, every: 15.2, power: 1.05, color: [1, 0.8, 0.55] }, { r: 4.6, u: 2.95, every: 15.2, at: 7.6, power: 1.05, color: [1, 0.8, 0.55] }];
const HALL: Lamp[] = [{ r: -4.35, u: 3.55, every: 3.8, power: 0.85, color: [0.98, 1, 0.92] }, { r: 4.35, u: 3.55, every: 3.8, power: 0.85, color: [0.98, 1, 0.92] }, { r: -7.4, u: 3.6, every: 7.6, power: 0.6, color: [0.98, 1, 0.92] }, { r: 7.4, u: 3.6, every: 7.6, power: 0.6, color: [0.98, 1, 0.92] }];
const here = (l: Lamp[]): Lamp[] => l.map((q) => ({ ...q }));

/** Old London brick: real courses from the photographed surface, blackened with soot towards the crown, white salt runs, and patches of newer dark brick. */
function brick(s: Surfaces, tone: RGB, soot = 1): (q: N, n: N) => N {
  return (q) => {
    const at: N = vec2(q.z, q.w).div(2.01), a: N = texture(s.brick_wall_09.diff, at).rgb, o: N = texture(s.brick_wall_09.arm, at).r, lum: N = dot(a, vec3(0.33)), own: N = mix(vec3(lum), a, 0.55).mul(5.2).mul(o.mul(0.8).add(0.2));
    const patch: N = smoothstep(0.32, 0.4, mx_noise_float(vec3(floor(q.z.div(3.4)).mul(3.1), floor(q.w.div(1.8)).mul(5.7), 2))), salt: N = smoothstep(-0.1, 0.5, mx_noise_float(vec3(q.w.mul(0.7), q.z.mul(0.3), 21))).mul(smoothstep(0.42, 0.85, mx_noise_float(vec3(q.z.mul(1.6), q.w.mul(0.16), 4)).add(mx_noise_float(vec3(q.z.mul(7), q.w.mul(0.5), 7)).mul(0.45)))), black: N = smoothstep(1.4, 5.2, q.y).mul(0.7).add(mx_noise_float(vec3(q.z.mul(0.35), q.w.mul(0.4), 9)).mul(0.35).add(0.15)).clamp(0, 1).mul(soot);
    return vec3(...tone).mul(own).mul(patch.mul(0.2).oneMinus()).mul(mix(vec3(1), vec3(0.2, 0.19, 0.18), black)).add(vec3(0.2, 0.195, 0.18).mul(salt.mul(0.55)).mul(o)).mul(mix(float(0.55), float(1), smoothstep(-0.2, 0.7, q.y)));
  };
}
/** Glazed tiles: joints, small differences between tiles, a coloured band, and grime near the floor. */
const tiles = (l: Look, along: (q: N) => N = (q) => q.z): ((q: N) => N) => (q) => {
  const x: N = along(q), id: N = floor(x.div(l.size)).mul(12.7).add(floor(q.y.div(l.size)).mul(39.3)), v: N = fract(id.sin().mul(4375.5)), band: N = smoothstep(0.01, 0, abs(q.y.sub(3.05)).sub(0.16)).max(smoothstep(0.01, 0, q.y.sub(TOP + 0.2)));
  return mix(vec3(...l.tile), vec3(...l.band), band).mul(v.mul(l.post === 'square' ? 0.05 : 0.13).add(0.94)).mul(joints(x, l.size, 0.005).max(joints(q.y, l.size, 0.005)).mul(0.5).oneMinus()).mul(mx_noise_float(vec3(x.mul(0.5), q.y.mul(0.6), 3)).mul(0.14).add(0.95)).mul(mix(float(0.62), float(1), smoothstep(TOP, TOP + 0.75, q.y.add(mx_noise_float(vec3(x.mul(1.1), 0, 6)).mul(0.25))))).mul(smoothstep(0.35, 0.75, mx_noise_float(vec3(x.mul(2.2), q.y.mul(0.18), 9))).mul(0.3).oneMinus()).mul(step(0.965, v).mul(0.22).oneMinus());
};
const BED = (s: Surfaces, dark: number): ((q: N) => N) => (q) => {
  const a: N = texture(s.gravel_stones.diff, vec2(q.x, q.z).div(1.25)).rgb, o: N = texture(s.gravel_stones.arm, vec2(q.x, q.z).div(1.25)).r.pow(1.6), side: N = abs(abs(q.x).sub(C)), oil: N = smoothstep(0.75, 0.1, side).mul(0.5), rust: N = smoothstep(0.35, 0.05, abs(side.sub(0.72)));
  return mix(vec3(dot(a, vec3(0.33))).pow(1.25).mul(1.5), a, 0.35).mul(vec3(1, 0.94, 0.86)).mul(dark).mul(o.mul(0.85).add(0.15)).mul(oil.oneMinus()).mul(mix(vec3(1), vec3(0.95, 0.62, 0.42), rust.mul(0.7))).mul(mx_noise_float(vec3(q.x.mul(0.6), q.z.mul(0.12), 5)).mul(0.25).add(1));
};

/** 7.6 m of both tracks: timber sleepers, chairs, running rails, and the two live rails on white insulators. */
function tracks(): BufferGeometry {
  const k = new Pen(), L = 3.8, r = new Rng(31), rust = { rough: 0.75, metal: 0.4, wear: 1 }, web = 0x2c211a;
  const rail = (x: number, top: number, h: number, head: number, shine: boolean) => { k.box(x - 0.012, top - h, -L, x + 0.012, top - 0.04, L, web, rust); k.box(x - 0.065, top - h, -L, x + 0.065, top - h + 0.014, L, web, rust); k.box(x - head, top - 0.042, -L, x + head, top - 0.004, L, web, rust); k.quad([x - head + 0.006, top, -L], [x + head - 0.006, top, -L], [x + head - 0.006, top, L], [x - head + 0.006, top, L], shine ? 0x86837c : 0x4a3d33, shine ? { rough: 0.25, metal: 0.9 } : rust); for (const s of [-1, 1]) k.quad([x + s * head, top - 0.006, -L], [x + s * head, top - 0.006, L], [x + s * (head - 0.006), top, L], [x + s * (head - 0.006), top, -L], shine ? 0x8d877c : 0x392d25, rust); };
  for (const c of [-C, C]) {
    for (let i = 0; i < 10; i++) { const z = -L + 0.38 + i * 0.76, w = r.range(-0.02, 0.02), tone = r.pick([0x2a211a, 0x31271f, 0x241d18, 0x382d24]); k.box(c - 1.3 + w, -0.3, z - 0.125, c + 1.3 + w, -0.165, z + 0.125, tone, { rough: 0.95, wear: 1 }); for (const x of [-0.7525, 0.7525]) { k.box(c + x - 0.19, -0.166, z - 0.1, c + x + 0.19, -0.14, z + 0.1, 0x2c221c, rust); for (const e of [-1, 1]) { k.box(c + x + e * 0.1 - 0.045, -0.142, z - 0.055, c + x + e * 0.1 + 0.045, -0.05, z + 0.055, 0x2a201a, rust); } }
      if (i % 3 === 1) for (const x of [0, -Math.sign(c) * 1.16]) { const y = x ? 0.075 : 0.038; k.lathe(c + x, z, [[0.075, -0.165], [0.085, -0.12], [0.05, -0.1], [0.07, y - 0.13], [0.05, y - 0.1]], 0xb9b2a2, { rough: 0.35, wear: 1 }, 10); } }
    for (const x of [-0.7525, 0.7525]) rail(c + x, 0, 0.145, 0.034, true); rail(c, 0.038, 0.1, 0.04, false); rail(c - Math.sign(c) * 1.16, 0.075, 0.1, 0.04, false);
  }
  k.rod([-0.42, -0.1, -L], [-0.42, -0.1, L], 0.028, 0x161616, { rough: 0.6 }, 6); k.rod([-0.33, -0.12, -L], [-0.33, -0.12, L], 0.02, 0x1e1e1f, { rough: 0.6 }, 6); // cables laid between the tracks
  return k.parts();
}
/** Loose stones for 7.6 m, kept off rails and sleepers. */
function loose(): BufferGeometry {
  const k = new Pen(), r = new Rng(77), F = [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]];
  for (let i = 0; i < 21000; i++) {
    const x = r.range(-WALL + 0.02, WALL - 0.02), z = r.range(-3.8, 3.8), side = Math.abs(Math.abs(x) - C), sl = (((z + 3.8 - 0.38) % 0.76) + 0.76) % 0.76, on = side < 1.3 && (sl < 0.14 || sl > 0.62); if ((on && r.next() < 0.97) || Math.abs(side - 0.75) < 0.09 || side < 0.05 || (side > 1.1 && side < 1.22 && Math.abs(x) < C)) continue;
    const s = r.range(0.012, 0.022) * (r.chance(0.12) ? 1.4 : 1), y = (on ? -0.155 : side < 1.5 ? -0.19 : Math.abs(x) < 0.45 ? -0.165 : -0.13) + s * 0.3 + r.range(-0.008, 0.012), a = r.range(0, 6.28), ca = Math.cos(a), sa = Math.sin(a), lean = r.range(-0.4, 0.4), tone = side < 1 ? r.pick([0x2c2520, 0x352c25, 0x26211d, 0x3d3229]) : r.pick([0x3b3732, 0x46413a, 0x302d29, 0x4f4942, 0x3c342c, 0x292725]);
    const v = Array.from({ length: 8 }, (_, q): [number, number, number] => { const X = (q & 1 ? 1 : -1) * r.range(0.6, 1.15) * s, Y = (q & 2 ? 1 : -1) * r.range(0.4, 0.95) * s + X * lean, Z = (q & 4 ? 1 : -1) * r.range(0.6, 1.15) * s; return [x + X * ca - Z * sa, y + Y, z + X * sa + Z * ca]; });
    for (const [n, f] of F.entries()) { if (n === 2) continue; k.tri(v[f[0]!]!, v[f[1]!]!, v[f[2]!]!, tone, { rough: 0.95 }); k.tri(v[f[0]!]!, v[f[2]!]!, v[f[3]!]!, tone, { rough: 0.95 }); }
  }
  return k.parts();
}
/** 7.6 m of tunnel hardware: thick bundles of cable on brackets, compressed-air main, wall lamps. */
function hardware(lampSide: number): BufferGeometry {
  const k = new Pen(), L = 3.8, r = new Rng(12 + lampSide), iron = { rough: 0.7, metal: 0.4, wear: 1 };
  for (const s of [-1, 1]) {
    const W = s * WALL, x = (d: number) => W - s * d;
    for (let i = 0; i < 5; i++) { const z = -3.04 + i * 1.52; k.box(x(0), 0.85, z - 0.03, x(0.05), 2.55, z + 0.03, 0x3a2f27, iron); for (let j = 0; j < 7; j++) { const y = 0.98 + j * 0.235; k.box(x(0), y - 0.045, z - 0.02, x(0.2), y - 0.02, z + 0.02, 0x3a2f27, iron); k.box(x(0.18), y - 0.04, z - 0.02, x(0.2), y + 0.02, z + 0.02, 0x3a2f27, iron); } }
    for (let j = 0; j < 7; j++) for (let c = 0; c < (j % 3 === 2 ? 1 : 2); c++) { const y = 0.98 + j * 0.235, rad = r.range(0.026, 0.043), d = 0.06 + c * 0.085, tone = r.pick([0x141414, 0x1c1a19, 0x231d1a, 0x5a2320, 0x19191b, 0x4b463f, 0x111112]), drop = r.range(0.015, 0.05); let a: [number, number, number] = [x(d), y, -L]; for (let i = 0; i < 5; i++) { const z = -3.04 + i * 1.52, q: [number, number, number] = [x(d), y, z]; if (i) for (let g = 1; g <= 6; g++) { const f = g / 6, e: [number, number, number] = [x(d + 0.012 * Math.sin(f * 6.28 + j * 2 + c)), y - drop * 4 * f * (1 - f), z - 1.52 * (1 - f)]; k.rod(a, e, rad, tone, { rough: 0.65, wear: 1 }, 6); a = e; } else { k.rod(a, q, rad, tone, { rough: 0.65, wear: 1 }, 6); a = q; } } k.rod(a, [x(d), y, L], rad, tone, { rough: 0.65, wear: 1 }, 6); }
    k.rod([x(0.13), 0.55, -L], [x(0.13), 0.55, L], 0.055, 0x77736a, { rough: 0.5, wear: 1 }, 10); k.rod([x(0.13), 0.55, -0.12], [x(0.13), 0.55, 0.12], 0.075, 0x5e5a52, iron, 10);
    k.rod([x(0.07), 3.35, -L], [x(0.07), 3.35, L], 0.018, 0x24211f, iron, 5);
  }
  const W = lampSide * WALL, x = (d: number) => W - lampSide * d; k.box(x(0), 2.82, -0.11, x(0.09), 3.1, 0.11, 0x33302c, iron); k.egg([x(0.15), 2.95, 0], [0.085, 0.11, 0.085], 0xfff0d2, { glow: 0xffd79a, power: 7 }, 12, 8); for (const z of [-0.07, 0, 0.07]) k.rod([x(0.08), 2.83, z], [x(0.25), 2.95, z * 0.6], 0.006, 0x2a2724, iron, 4); k.rod([x(0.05), 3.1, 0], [x(0.05), 3.35, 0], 0.014, 0x24211f, iron, 5);
  return k.parts();
}
/** One riveted girder across both tracks, on iron corbels. */
function girder(half: number, y0: number, y1: number, ends = true): BufferGeometry {
  const k = new Pen(), iron = { rough: 0.8, metal: 0.25, wear: 1 }, tone = 0x2b2420; k.box(-half, y0, -0.19, half, y0 + 0.035, 0.19, tone, iron); k.box(-half, y1 - 0.035, -0.19, half, y1, 0.19, tone, iron); k.box(-half, y0, -0.018, half, y1, 0.018, tone, iron);
  for (let x = -half + 0.5; x < half; x += 1.1) for (const s of [-1, 1]) k.box(x - 0.012, y0, s < 0 ? -0.17 : 0.018, x + 0.012, y1, s < 0 ? -0.018 : 0.17, tone, iron);
  for (let x = -half + 0.12; x < half; x += 0.2) for (const z of [-0.12, 0.12]) k.egg([x, y0 - 0.002, z], [0.017, 0.012, 0.017], 0x342b26, iron, 6, 3); if (ends) for (const s of [-1, 1]) k.box(s * half, y0 - 0.32, -0.2, s * (half - 0.22), y0, 0.2, 0x4c443a, { rough: 0.9, wear: 1 }); return k.parts();
}
/** Shallow brick vaults between girders, for a run of bays. */
function vaults(at: At, a: number, bays: number, half: number, y: number, rise: number): BufferGeometry {
  const pos: number[] = [], nor: number[] = [], sect: number[] = [], sn: number[] = [], idx: number[] = [], M = 8, R = 6;
  for (let b = 0; b < bays; b++) for (let i = 0; i <= M; i++) { const f = i / M, s = a + (b + f) * BAY, u = y + rise * Math.sin(Math.PI * f), slope = (rise * Math.PI * Math.cos(Math.PI * f)) / BAY, l = Math.hypot(1, slope), base = pos.length / 3;
    for (let j = 0; j <= R; j++) { const r = -half + (2 * half * j) / R, p = at(s, r, u), h = p.heading; pos.push(p.x, p.y, p.z); nor.push((Math.sin(h) * slope) / l, -1 / l, (-Math.cos(h) * slope) / l); sect.push(r, u, s, r); sn.push(0, -1 / l, slope / l); if (i && j) { const k = base + j; idx.push(k, k - 1, k - R - 1, k - 1, k - R - 2, k - R - 1); } } }
  const g = new BufferGeometry(), F = (v: number[], n: number) => new BufferAttribute(new Float32Array(v), n); g.setAttribute('position', F(pos, 3)); g.setAttribute('normal', F(nor, 3)); g.setAttribute('sect', F(sect, 4)); g.setAttribute('sn', F(sn, 3)); g.setIndex(idx); g.computeBoundingSphere(); return g;
}
const vec = (l: number[][]): Vector2[] => l.map(([x, y]) => new Vector2(x, y));
/** An extruded shape with the section attributes a lining needs. `turned` puts its width along the line instead of across it. */
function solid(shape: Shape, depth: number, turned = 0, curve = 14): BufferGeometry {
  const g = new ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: curve }), P = g.getAttribute('position'), Q = g.getAttribute('normal'), n = P.count, a = new Float32Array(n * 4), b = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), nx = Q.getX(i), ny = Q.getY(i), nz = Q.getZ(i), jamb = Math.abs(nz) < 0.5; if (turned) { a.set([0, y, x + (jamb ? z : 0), Math.abs(ny) > 0.8 ? z : y], i * 4); b.set([turned * nz, ny, nx], i * 3); } else { a.set([x, y, x + (jamb ? z : 0), Math.abs(ny) > 0.8 ? z : y], i * 4); b.set([nx, ny, -nz], i * 3); } }
  setSect(g, a, b); return g;
}
/** Four metres of retaining wall with a blind arch, stone string course and coping, railings and creeping weeds above. */
function arcade(side: number): BufferGeometry {
  const sh = new Shape(vec([[-2, -0.4], [2, -0.4], [2, STREET + 0.05], [-2, STREET + 0.05]])), h = new Path(); h.moveTo(-1.4, 0.35); h.lineTo(1.4, 0.35); h.lineTo(1.4, 3.6); h.absarc(0, 3.6, 1.4, 0, Math.PI, false); h.lineTo(-1.4, 0.35); sh.holes.push(h);
  for (const x of [-1.1, 0, 1.1]) { const w = new Path(); w.moveTo(x - 0.22, 5.75); w.lineTo(x + 0.22, 5.75); w.lineTo(x + 0.22, 6.35); w.absarc(x, 6.35, 0.22, 0, Math.PI, false); w.lineTo(x - 0.22, 5.75); sh.holes.push(w); }
  const g = solid(sh, 0.5, side); g.rotateY((side * Math.PI) / 2).translate(side * WALL, 0, 0); return g;
}
function wallTop(side: number): BufferGeometry {
  const k = new Pen(), W = side * WALL, x = (d: number) => W + side * d, stone = { rough: 0.9, wear: 1 }, iron = { rough: 0.6, metal: 0.4, wear: 0.6 }; k.box(x(-0.14), 5.28, -2, x(0.02), 5.46, 2, 0x7d7463, stone); k.box(x(-0.07), 5.18, -2, x(0.02), 5.28, 2, 0x6e6656, stone); k.box(x(-0.18), STREET, -2, x(0.62), STREET + 0.2, 2, 0x8a806d, stone); k.box(x(0.05), STREET + 0.2, -2, x(0.4), STREET + 1.15, 2, 0x5a4a38, stone); k.box(x(-0.02), STREET + 1.15, -2, x(0.47), STREET + 1.27, 2, 0x8a806d, stone);
  for (const z of [-1.1, 0, 1.1]) { k.quad([x(0.1), 5.72, z - 0.24], [x(0.1), 5.72, z + 0.24], [x(0.1), 6.62, z + 0.24], [x(0.1), 6.62, z - 0.24], 0x3f352b, stone); for (let y = 5.8; y < 6.6; y += 0.085) k.box(x(0.1), y, z - 0.22, x(0.097), y + 0.012, z + 0.22, 0x2a241e, stone); }
  k.box(x(-0.16), 3.18, -2, x(0.02), 3.24, 2, 0x5f5648, stone); const rr = new Rng(6 + side); for (let ring = 0; ring < 3; ring++) { const R0 = 1.4 + ring * 0.112, N = Math.round((Math.PI * R0) / 0.075); for (let i = 0; i < N; i++) { const a = Math.PI - ((i + 0.07) * Math.PI) / N, b = Math.PI - ((i + 0.93) * Math.PI) / N, R1 = R0 + 0.102, d = -0.008; k.quad([x(d), 3.6 + Math.sin(a) * R0, Math.cos(a) * R0], [x(d), 3.6 + Math.sin(b) * R0, Math.cos(b) * R0], [x(d), 3.6 + Math.sin(b) * R1, Math.cos(b) * R1], [x(d), 3.6 + Math.sin(a) * R1, Math.cos(a) * R1], rr.pick([0x4d3f31, 0x584838, 0x413529, 0x5f4d3a, 0x362c24]), stone); } }
  for (let j = 0; j < 4; j++) { const y = 2.55 + j * 0.13; let a: [number, number, number] = [x(-0.16), y, -2]; for (let i = 1; i <= 8; i++) { const z = -2 + i * 0.5, q: [number, number, number] = [x(-0.16), y - (1 - Math.abs(Math.cos(((z - 1.7) * Math.PI) / 3.4)) ** 1.5) * 0.06 * (Math.abs(z) < 1.7 ? 1 : 0), z]; k.rod(a, q, 0.032, [0x6e2f2c, 0x7b3a34, 0x1b1b1c, 0x5d2826][j]!, { rough: 0.6, wear: 1 }, 6); a = q; } } for (const z of [-1.7, 1.7]) { k.box(x(0), 2.3, z - 0.04, x(-0.02), 3.1, z + 0.04, 0x3b2f28, iron); for (let j = 0; j < 4; j++) k.box(x(0), 2.49 + j * 0.13, z - 0.025, x(-0.21), 2.515 + j * 0.13, z + 0.025, 0x3b2f28, iron); }
  return k.parts();
}
const weeds = (side: number, seed: number): BufferGeometry => { const k = new Pen(), r = new Rng(seed), W = side * WALL; for (let c = 0; c < 5; c++) { const z = r.range(-7, 7), y = r.pick([5.46, 5.46, 7.5, 0.1]); for (let i = 0; i < 46; i++) { const a = r.range(0, 6.28), l = r.range(0.15, 0.7), b: [number, number, number] = [W - side * Math.abs(Math.cos(a)) * l * 0.55 - side * 0.05, y + r.range(-0.35, 0.55) * l, z + Math.sin(a) * l * 0.7]; k.rod([W - side * 0.03, y, z], b, 0.006, 0x4b3f2c, { rough: 1 }, 3, 0.002); if (i % 2) k.tri(b, [b[0] + r.range(-0.07, 0.07), b[1] + 0.05, b[2] + 0.06], [b[0] - side * 0.03, b[1] - 0.07, b[2] + r.range(-0.06, 0.06)], r.pick([0x3c4226, 0x4d4a2a, 0x5b4c2c, 0x33381f]), { rough: 1 }); } } return k.parts(); };

const bills = (n: number, s: number): number[] => [[-2.6, -1.1, 1.6], [-2.4, 2.4], [2.6]][(n + (s > 0 ? 1 : 0)) % 3]!;
/** A brushed-steel column. The room it mirrors hardly changes along the platform, so the reflection is painted on by direction: dark tracks, bright lamps, pale wall. */
function steel(k: Pen, cx: number, s: number): void {
  const M = 56, R = 0.36, dot = (g: number, at: number, w: number) => Math.exp(-(((((g - at + Math.PI * 3) % (Math.PI * 2)) - Math.PI) / w) ** 2)); // 0 faces the wall, pi the tracks
  const tone = (g: number) => { const v = 0.19 + 0.05 * Math.cos(g) + 0.2 * dot(g, 2.05, 0.26) + 0.2 * dot(g, -2.05, 0.26) + 0.13 * dot(g, 0.75, 0.4) + 0.13 * dot(g, -0.75, 0.4) - 0.07 * dot(g, 1.42, 0.24) - 0.07 * dot(g, -1.42, 0.24), c = Math.round(255 * Math.max(0.09, v) ** 0.62); return (c << 16) | (c << 8) | Math.min(255, c + 3); };
  for (let i = 0; i < M; i++) { const a = (i / M) * Math.PI * 2, b = ((i + 1) / M) * Math.PI * 2, p = (g: number, y: number): [number, number, number] => [cx + s * Math.cos(g) * R, y, -s * Math.sin(g) * R]; k.quad(p(a, TOP), p(b, TOP), p(b, 3.72), p(a, 3.72), tone((a + b) / 2), { rough: 0.34 }); }
}
/** 7.6 m of platform on both sides: columns, continuous lamps along the edge, benches, doors and posters. */
function platformBay(l: Look, n: number): BufferGeometry {
  const k = new Pen(), L = 3.8, white: Paint = { glow: 0xf6fff0, power: 2.1 }, grey = 0x9a9d9b, metal = { rough: 0.4, metal: 0.6 };
  for (const s of [-1, 1]) {
    const x = (v: number) => s * v, box = (a: number, y0: number, z0: number, b: number, y1: number, z1: number, c: number, o: Paint = {}) => k.box(x(a), y0, z0, x(b), y1, z1, c, o);
    for (const z of [-1.9, 1.9]) { for (const c of [-0.95, 0.95]) { box(4.24, 3.6, z + c - 0.8, 4.46, 3.68, z + c + 0.8, 0xb9bcb9, metal); box(4.3, 3.55, z + c - 0.74, 4.4, 3.6, z + c + 0.74, 0xffffff, white); for (const e of [-0.78, 0.78]) box(4.29, 3.545, z + c + e - 0.03, 4.41, 3.61, z + c + e + 0.03, 0x4b4d4e, metal); } } box(7.33, 3.62, -0.75, 7.47, 3.68, 0.75, 0xffffff, white); box(4.1, 3.66, -L, 4.16, 4.05, L, 0x55554f, { rough: 0.7, wear: 1 }); // lamps under the ceiling's edge
    for (const [d, y, w] of [[4.62, 3.6, 0.1], [4.78, 3.62, 0.06]] as const) box(d, y, -L, d + w, y + 0.06, L, grey, metal); // conduits
    const c = 5.75; if (l.post === 'square') { k.box(x(c) - 0.34, TOP, -0.34, x(c) + 0.34, 3.72, 0.34, l.postTone, { rough: 0.18, wear: 0.5 }); for (let y = TOP + 0.15; y < 3.7; y += 0.15) for (const [a, b] of [[0.343, 0.343]] as const) k.box(x(c) - a, y - 0.003, -b, x(c) + a, y + 0.003, b, 0x7b5c25); for (let i = -1; i < 2; i++) { k.box(x(c) - 0.343, TOP, i * 0.17 - 0.003, x(c) + 0.343, 3.7, i * 0.17 + 0.003, 0x7b5c25); k.box(x(c) + i * 0.17 - 0.003, TOP, -0.343, x(c) + i * 0.17 + 0.003, 3.7, 0.343, 0x7b5c25); } k.box(x(c) - 0.36, TOP, -0.36, x(c) + 0.36, TOP + 0.16, 0.36, 0x16181a, { rough: 0.3 }); }
    else if (l.post === 'round') { steel(k, x(c), s); k.lathe(x(c), 0, [[0.38, TOP], [0.38, TOP + 0.14], [0.36, TOP + 0.15]], 0x3a3d3c, { rough: 0.4 }, 56); for (const y of [2.05, 2.62]) k.lathe(x(c), 0, [[0.364, y], [0.364, y + 0.1]], 0x1f3f7d, { rough: 0.25 }, 56); }
    else { k.lathe(x(c), 0, [[0.2, TOP], [0.2, TOP + 0.35], [0.12, TOP + 0.45], [0.1, 3.0], [0.13, 3.05], [0.13, 3.12], [0.1, 3.15], [0.22, 3.5], [0.24, 3.72]], l.postTone, { rough: 0.35, wear: 0.7 }, 16); for (const e of [-1, 1]) { k.rod([x(c), 3.15, e * 0.1], [x(c), 3.68, e * 0.75], 0.03, l.postTone, { rough: 0.4, wear: 0.7 }, 6); } }
    box(4.3, 3.72, -0.16, BACK, 3.86, 0.16, l.post === 'iron' ? l.postTone : 0xa9aba4, { rough: 0.5, wear: 1 });
    // along the wall: posters in frames, a door, a bench
    const B = BACK - 0.02, kind = (n + (s > 0 ? 1 : 0)) % 3; for (const z of bills(n, s)) box(BACK, TOP + 0.53, z - 0.57, BACK - 0.05, TOP + 2.17, z + 0.57, 0x2a2c2e, { rough: 0.4, metal: 0.5 });
    if (kind === 2) { box(B, TOP, -1.6, B - 0.05, 2.95, -0.7, l.door, { rough: 0.4, wear: 0.7 }); box(B, TOP, -1.66, B - 0.03, 3.02, -1.6, 0xb9b9b0, { rough: 0.4 }); box(B, TOP, -0.7, B - 0.03, 3.02, -0.64, 0xb9b9b0, { rough: 0.4 }); box(B - 0.05, 1.9, -0.86, B - 0.1, 2.04, -0.82, 0xc7c9c8, { metal: 0.9, rough: 0.25 }); box(B - 0.05, 2.35, -1.35, B - 0.06, 2.6, -0.95, 0xe6e4dc, { rough: 0.4 }); }
    if (kind === 1) { for (const z of [-0.95, 0, 0.95]) { box(B - 0.08, TOP, z - 0.025, B - 0.5, TOP + 0.4, z + 0.025, 0x1c2023, metal); box(B - 0.08, TOP + 0.4, z - 0.025, B - 0.14, TOP + 0.85, z + 0.025, 0x1c2023, metal); } for (let i = 0; i < 4; i++) box(B - 0.12 - i * 0.105, TOP + 0.41, -1.1, B - 0.21 - i * 0.105, TOP + 0.445, 1.1, 0x6b4a2b, { rough: 0.45, wear: 0.6 }); for (let i = 0; i < 3; i++) box(B - 0.09, TOP + 0.55 + i * 0.11, -1.1, B - 0.12, TOP + 0.64 + i * 0.11, 1.1, 0x6b4a2b, { rough: 0.45, wear: 0.6 }); }
    box(BACK - 0.05, 3.32, -L, BACK - 0.2, 3.4, L, grey, metal); k.rod([x(BACK - 0.1), 3.5, -L], [x(BACK - 0.1), 3.5, L], 0.03, 0x33353a, {}, 6);
    // the dark front of the platform: cables, and a white band under the edge
    for (let i = 0; i < 4; i++) k.rod([x(EDGE + 0.1), 0.12 + i * 0.14, -L], [x(EDGE + 0.1), 0.12 + i * 0.14, L], 0.03, [0x161616, 0x4a2321, 0x1b1b1c, 0x26231f][i]!, { rough: 0.7, wear: 1 }, 6); for (const z of [-2.8, -0.9, 1, 2.9]) box(EDGE + 0.16, 0, z - 0.03, EDGE + 0.05, 0.62, z + 0.03, 0x2b2420, { rough: 0.8 });
  }
  if (n % 2 === 0) for (const s of [-1, 1]) { const x = s * 4.72; k.box(x - 0.63, 2.98, -0.09, x + 0.63, 3.36, 0.09, 0x0b0b0c, { rough: 0.4 }); for (const d of [-0.6, 0.6]) k.rod([x + d, 3.36, 0], [x + d, 3.72, 0], 0.014, 0x6b6f71, metal, 5); }
  return k.parts();
}
/** Adverts in frames along both walls, and the indicators over the platforms, for one 7.6 m bay. */
function printed(n: number): BufferGeometry {
  const p = new Prints(); let ad = n * 3;
  for (const s of [-1, 1]) for (const z of bills(n, s)) { const X = s * (BACK - 0.056), y = 1.35 + TOP, f = s; p.add([[X, y - 0.76, z - f * 0.51], [X, y - 0.76, z + f * 0.51], [X, y + 0.76, z + f * 0.51], [X, y + 0.76, z - f * 0.51]], [-s, 0, 0], ad++ % 8, ad % 3 === 0 ? 1.15 : 0.42); }
  if (n % 2 === 0) for (const s of [-1, 1]) for (const f of [-1, 1]) { const X = s * 4.72, Z = f * 0.094; p.add([[X - f * 0.6, 3.02, Z], [X + f * 0.6, 3.02, Z], [X + f * 0.6, 3.32, Z], [X - f * 0.6, 3.32, Z]], [0, 0, f], s > 0 ? 8 : 9, 2.4); }
  return p.geometry();
}
/** A tree in a tub with warm lights, and swags of greenery between the columns. */
function festive(side: number, n: number): BufferGeometry {
  const k = new Pen(), r = new Rng(9 + side + n * 7), GREENS = [0x1d3a22, 0x274a2b, 0x15301b, 0x2f5533];
  for (const s of [-1, 1]) {
    const X = s * 5.75;
    if (n === 0) swag(k, r, [X, 3.42, -3.8], [X, 3.42, 3.8], 0.42); // greenery from column to column
    else if (n === 1) { // a wreath with a red bow on the platform side of each column, and one between the posters
      for (const [x, y, z, R] of [[X - s * 0.2, 2.62, 0, 0.27], [s * (BACK - 0.1), 3.0 - 0.18, 3.6 * (side || 1), 0.24]] as const) { k.rod([x, y + R, z], [x, 3.3, z], 0.006, 0x8f1f1c, {}, 4); for (let i = 0; i < 210; i++) { const a = i * 0.0299 * 2, q = R + r.range(-0.05, 0.05), c: [number, number, number] = [x - s * r.range(0, 0.07), y + Math.sin(a) * q, z + Math.cos(a) * q]; for (let j = 0; j < 2; j++) k.rod(c, [c[0] - s * r.range(-0.02, 0.05), c[1] + r.range(-0.08, 0.08), c[2] + r.range(-0.08, 0.08)], 0.007, r.pick(GREENS), { rough: 0.9 }, 3, 0.002); if (i % 17 === 0) k.bulb(c[0] - s * 0.05, c[1], c[2], 0.013, 0xffc477, 8); else if (i % 23 === 5) k.egg([c[0] - s * 0.05, c[1], c[2]], [0.022, 0.022, 0.022], 0x9c1a16, { rough: 0.3 }, 8, 5); }
        const f = x - s * 0.09, b = y - R; for (const d of [-1, 1]) { k.egg([f, b + 0.02, z + d * 0.075], [0.025, 0.045, 0.07], 0xa01c18, { rough: 0.45 }, 10, 6); k.quad([f, b, z], [f, b, z + d * 0.05], [f, b - 0.24, z + d * 0.12], [f, b - 0.2, z + d * 0.05], 0x8f1714, { rough: 0.5 }); } k.egg([f - s * 0.015, b + 0.02, z], [0.03, 0.03, 0.03], 0x7d1411, { rough: 0.45 }, 8, 5); } }
    else if (n === 2) { // lit stars of three sizes on thin wires under the ceiling
      for (const [z, y, R] of [[-2.9, 3.2, 0.2], [-1.9, 3.34, 0.13], [-1.0, 3.12, 0.17], [1.1, 3.3, 0.14], [2.0, 3.14, 0.21], [3.0, 3.36, 0.12]] as const) { const x = X + (z * 13) % 0.4, at = (i: number): [number, number, number] => { const a = (i / 10) * 6.2832, q = i % 2 ? R * 0.42 : R; return [x + Math.sin(a) * q, y + Math.cos(a) * q, z]; }; k.rod([x, y + R, z], [x, 3.72, z], 0.003, 0x9a9d9b, {}, 3); for (let i = 0; i < 10; i++) for (const d of [-1, 1]) { const m: [number, number, number] = [x, y, z + d * 0.035]; if (d > 0) k.tri(m, at(i + 1), at(i), 0xfff4da, { glow: i % 2 ? 0xffe3ad : 0xffd58a, power: i % 2 ? 2.6 : 1.9 }); else k.tri(m, at(i), at(i + 1), 0xfff4da, { glow: i % 2 ? 0xffe3ad : 0xffd58a, power: i % 2 ? 2.6 : 1.9 }); } } }
    else { // paper chains made by a school, looped from column to column
      for (const [z0, z1] of [[-3.8, 0], [0, 3.8]] as const) { const N = 72, p = (i: number): [number, number, number] => { const f = i / N; return [X + 0.03 * Math.sin(i * 2.1), 3.44 - 0.5 * Math.sin(Math.PI * f), z0 + (z1 - z0) * f]; }; for (let i = 0; i < N; i++) { const [x, y, z] = p(i + 0.5), c = r.pick([0xa82a24, 0x2f6b3c, 0xc99a2e, 0xd9d3c4, 0x2f4f86]), flat = i % 2, q = 0.032; for (let j = 0; j < 8; j++) { const a = (j / 8) * 6.2832, b = ((j + 1) / 8) * 6.2832, e = (g: number, w: number): [number, number, number] => (flat ? [x + Math.cos(g) * q, y + w, z + Math.sin(g) * q * 1.15] : [x + w, y + Math.cos(g) * q, z + Math.sin(g) * q * 1.15]); k.quad(e(a, -0.008), e(b, -0.008), e(b, 0.008), e(a, 0.008), c, { rough: 0.8 }); k.quad(e(a, 0.008), e(b, 0.008), e(b, -0.008), e(a, -0.008), c, { rough: 0.8 }); } } } }
  }
  if (side) tree(k, r, side * 7.9, 1.9, TOP); return k.parts();
}

/** The line of tubes mirrored in glazed wall tiles, broken up because no two tiles sit quite flat. */
function gleam(p: N, h: number): N {
  const e: N = normalize(positionWorld.sub(cameraPosition)), along: N = dot(e, vec3(Math.sin(h), 0, -Math.cos(h))), across: N = abs(dot(e, vec3(Math.cos(h), 0, Math.sin(h)))).max(0.03), id: N = floor(p.z.div(0.15)).mul(12.9).add(floor(p.y.div(0.15)).mul(78.2)), j: N = fract(id.sin().mul(4375.5)).sub(0.5).mul(0.035).mul(smoothstep(0.08, 0.01, fwidth(p.z))), t: N = float(BACK - 4.35).div(across), y: N = p.y.add(e.y.add(j).mul(t)), on: N = smoothstep(0.3, 0.02, abs(y.sub(3.55)));
  return vec3(1.5, 1.52, 1.42).mul(0.45).mul(on).mul(float(1).sub(across).pow(4).mul(0.5).add(0.05)).mul(smoothstep(TOP, TOP + 0.4, p.y)).mul(along.mul(0).add(1));
}
export const openings4 = (t: Track): Open => [[t.at(S4.mouth).x, 1e6], [t.at(S4.gap[1]).x, t.at(S4.gap[0]).x], [-1e6, t.at(S4.exit).x]];
export interface Line4 { group: Lay['group']; lamps: [number, number, number][]; crowd: [number, number, number, number, number, number][]; update(s: number): void }
export function buildDistrict(t: Track, surfaces: Surfaces, sun: DirectionalLight): Line4 {
  const at: At = (s, r, u) => t.at(s, r, u), place: Place = { sun, open: openings4(t) }, lay = new Lay(t), rng = new Rng(44), flat = () => 0, mesh = (g: BufferGeometry, m: Material, a: number, b: number, far = 420, cast = false) => { const o = new Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; lay.add(o, a, b, far); };
  // ---- materials
  const dim = { lamps: TUNNEL, ambient: 0.02 }, tun = lining(place, brick(surfaces, [0.19, 0.158, 0.122]), dim), vault = lining(place, brick(surfaces, [0.17, 0.13, 0.1], 0.8), dim), bed = lining(place, BED(surfaces, 0.9), dim), bedHall = lining(place, BED(surfaces, 0.62), { lamps: HALL, ambient: 0.012 }), vaultHall = lining(place, brick(surfaces, [0.12, 0.1, 0.085], 1), { lamps: HALL.slice(0, 2).map((q) => ({ ...q, power: 0.1 })), ambient: 0.06 }), gearRoof = fittings(place, { lamps: here(HALL).slice(0, 2).map((q) => ({ ...q, power: 0.3 })), ambient: 0.15 });
  const open = lining(place, brick(surfaces, [0.25, 0.182, 0.115], 1.3), { ambient: 0.02, sunlit: true }), recess = lining(place, brick(surfaces, [0.115, 0.082, 0.055], 1.2), { ambient: 0.01, sunlit: true }), bedOpen = lining(place, (q) => BED(surfaces, 1.1)(q).mul(vec3(1.16, 1, 0.8)), { ambient: 0.02, sunlit: true });
  const gear = fittings(place, { lamps: here(TUNNEL), ambient: 0.02 }), gear2 = fittings(place, { lamps: here(TUNNEL).map((l) => ({ ...l, at: l.at ? 0 : 7.6 })), ambient: 0.02 }), gearHall = fittings(place, { lamps: here(HALL), ambient: 0.022 }), gearOpen = fittings(place, { ambient: 0.02, sunlit: true });
  // ---- the parts of the line: open cutting, tunnel, station
  const track = tracks(), rubble = loose(), tubes = [hardware(-1), hardware(1)], inHall = (s: number) => STATIONS.findIndex((q) => Math.abs(q.s - s) < S4.half), sky = (s: number) => s < S4.mouth || (s > S4.gap[0] && s < S4.gap[1]) || s > S4.exit;
  const cuts = [t.start, S4.mouth, ...S4.gap, S4.exit, t.end - 4, ...STATIONS.flatMap((q) => [q.s - S4.half, q.s + S4.half])].sort((a, b) => a - b);
  const floorOf = (w: number): P2[] => [[-w, 0.02], [-w + 0.5, -0.13], [-C - 1.5, -0.2], [-C + 1.5, -0.2], [-0.45, -0.17], [0.45, -0.17], [C - 1.5, -0.2], [C + 1.5, -0.2], [w - 0.5, -0.13], [w, 0.02]];
  const arch: P2[] = [[-WALL, -0.35], [-WALL, SPRING], ...Array.from({ length: 23 }, (_, i): P2 => { const a = Math.PI - (Math.PI * (i + 1)) / 24; return [Math.cos(a) * WALL, SPRING + Math.sin(a) * (CROWN - SPRING)]; }), [WALL, SPRING], [WALL, -0.35]];
  const archFace = (top: number, depth: number): BufferGeometry => { const sh = new Shape(vec([[-WALL - 0.5, -0.5], [WALL + 0.5, -0.5], [WALL + 0.5, top], [-WALL - 0.5, top]])), h = new Path(arch.map(([x, y]) => new Vector2(x * 0.995, y))); h.closePath(); sh.holes.push(h); return solid(sh, depth, 0, 6); };
  let archNext = true; const paper = printMaterial(), swags = [0, 1, 2, 3].map((n) => [-1, 0, 1].map((side) => festive(side, n)));
  for (let i = 0; i + 1 < cuts.length; i++) {
    const a = cuts[i]!, b = cuts[i + 1]!, m = (a + b) / 2; if (b - a < 1) continue; const st = inHall(m), out = sky(m), chunks = seq(a, b, 38).map((s): [number, number] => [s, Math.min(b, s + 38)]);
    lay.repeat([[track, out ? gearOpen : st >= 0 ? gearHall : gear]], seq(a + 3.8, b + 3.7, 7.6).map((s) => Math.min(s, b - 3.8)), 7.6, flat, 260, 46);
    lay.repeat([[rubble, out ? gearOpen : st >= 0 ? gearHall : gear]], seq(a + 3.8, b + 3.7, 7.6).map((s) => Math.min(s, b - 3.8)), 7.6, flat, 22, 7.6);
    for (const [s, e] of chunks) mesh(sweep(at, s, e, 3.8, floorOf(st >= 0 ? EDGE + 0.25 : WALL), [0, 9]), out ? bedOpen : st >= 0 ? bedHall : bed, s, e);
    if (out) { for (const side of [-1, 1]) { const back: P2[] = [[side * (WALL + 0.45), -0.35], [side * (WALL + 0.45), STREET]]; mesh(sweep(at, a, b, 4, back, [0, 3]), recess, a, b, 600, true); const n = Math.round((b - a) / 4), step = (b - a) / n, l = Array.from({ length: n }, (_, k) => a + (k + 0.5) * step); lay.repeat([[arcade(side), open, true], [wallTop(side), gearOpen, true]], l, step, flat, 600, 40); lay.repeat([[weeds(side, 3 + side), gearOpen]], seq(a + 8, b - 6, 15), 15, flat, 200, 40); } }
    else if (st < 0) {
      // Either a brick arch over both tracks, or girders with small vaults between. They take turns, as on the real line.
      const nearMouth = Math.abs(b - S4.gap[0]) < 1 || Math.abs(a - S4.mouth) < 1 || Math.abs(a - S4.gap[1]) < 1 || Math.abs(b - S4.exit) < 1, vaulted: boolean = nearMouth || archNext, mids: [number, number, boolean][] = b - a > 260 ? [[a, a + 120, vaulted], [a + 120, b - 120, !vaulted], [b - 120, b, nearMouth || vaulted]] : [[a, b, vaulted]]; archNext = !vaulted;
      for (const [p] of mids.slice(1)) { const g = archFace(6.4, 0.5), o = at(p, 0, 0); g.translate(0, 0, 0.25).rotateY(-o.heading).translate(o.x, o.y, o.z); mesh(g, tun, p, p, 420, true); const lid = solid(new Shape(vec([[-WALL, SOFFIT - 0.12], [WALL, SOFFIT - 0.12], [WALL, 6.2], [-WALL, 6.2]])), 0.2); lid.translate(0, 0, -0.1).rotateY(-o.heading).translate(o.x, o.y, o.z); mesh(lid, tun, p, p, 420, true); }
      for (const [p, q, round] of mids) {
        for (const s of seq(p, q, 38)) { const e = Math.min(q, s + 38); if (round) mesh(sweep(at, s, e, 3.8, arch, [0, 2], true), tun, s, e, 520, true); else for (const side of [-1, 1]) mesh(sweep(at, s, e, 3.8, [[side * WALL, -0.35], [side * WALL, SOFFIT + 0.3]], [0, 2]), tun, s, e, 520, true); }
        if (!round) { const n = Math.floor((q - p) / BAY); for (let k = 0; k < n; k += 12) { const c = Math.min(12, n - k), s = p + k * BAY; mesh(vaults(at, s, c, WALL, SOFFIT, 0.34), vault, s, s + c * BAY, 520, true); } lay.repeat([[girder(WALL, SOFFIT - 0.45, SOFFIT + 0.06), gear]], seq(p, q + 0.1, BAY), BAY, flat, 260, 40); if (n * BAY < q - p) mesh(sweep(at, p + n * BAY, q, 2, [[-WALL, SOFFIT], [WALL, SOFFIT]], [0, 0]), vault, q - 3, q); }
      }
      const spots = seq(Math.ceil((a + 3.8) / 7.6) * 7.6, b - 3.7, 7.6); lay.repeat([[tubes[0]!, gear]], spots.filter((s) => Math.round(s / 7.6) % 2 === 0), 7.6, flat, 330, 60); lay.repeat([[tubes[1]!, gear2]], spots.filter((s) => Math.round(s / 7.6) % 2 !== 0), 7.6, flat, 330, 60);
    } else station(st, a, b);
  }
  function station(n: number, a: number, b: number): void {
    const l = LOOKS[n]!, h0 = t.heading((a + b) / 2), wallM = lining(place, tiles(l), { lamps: HALL, ambient: 0.016, extra: (p) => gleam(p, h0) });
    const top = (q: N): N => { const r: N = abs(q.x), slabs: N = joints(q.x, l.slab, 0.006).max(joints(q.z, l.slab, 0.006)), body: N = vec3(...l.floor).mul(0.5).mul(mx_noise_float(vec3(q.x.mul(0.9), q.z.mul(0.35), 3)).mul(0.22).add(mx_noise_float(q.xyz.mul(26)).mul(0.12)).add(1)).mul(slabs.mul(l.joint).oneMinus()), edge: N = smoothstep(EDGE + 0.13, EDGE + 0.12, r), tact: N = smoothstep(EDGE + 1.02, EDGE + 1.01, r), line: N = smoothstep(0.085, 0.078, abs(r.sub(EDGE + 0.56))), groove: N = smoothstep(0.35, 0.2, abs(fract(r.div(0.055)).sub(0.5))).mul(smoothstep(0.03, 0.012, fwidth(r)));
      return mix(mix(mix(body, vec3(0.05, 0.05, 0.05).mul(groove.mul(0.5).oneMinus()), tact), vec3(0.8, 0.6, 0.03), line), vec3(0.55, 0.54, 0.5), edge).mul(mx_noise_float(vec3(q.x.mul(3), q.z.mul(0.7), 8)).mul(0.12).add(1)); };
    const tone = l.tile, room: Room = { left: -BACK, right: BACK, height: 3.74 - TOP, roof: vec3(0.1, 0.1, 0.092), wall: () => vec3(0), tubes: [-7.4, -4.35, 4.35, 7.4].map((r) => ({ r, u: 3.58 - TOP, half: 0.06, color: vec3(21, 21.3, 20) })), posts: [-5.75, 5.75].map((r) => ({ r, every: 7.6, at: 0, radius: l.post === 'square' ? 0.36 : l.post === 'round' ? 0.36 : 0.13, tone: () => { const c = l.postTone, q = (s: number) => (((c >> s) & 255) / 255) ** 2.2 * 0.12; return vec3(q(16), q(8), q(0)); } })) };
    // from the track the floor mirrors the wall: tiles, the coloured skirting, and the posters where they really hang
    const first = Math.round(Math.ceil((a + 3.8) / 7.6)), PAPER: RGB[] = [[0.5, 0.52, 0.55], [0.42, 0.05, 0.05], [0.04, 0.1, 0.24], [0.5, 0.42, 0.22]];
    const wallSeen = (y: N, z: N, side: N): N => { const i: N = floor(z.div(7.6).add(0.5)), local: N = i.mul(7.6).sub(z), kind: N = i.sub(first).add(n).add(side.mul(0.5).add(0.5)).add(300).mod(3), is = (k: number): N => smoothstep(0.5, 0.4, abs(kind.sub(k))), sheet = (c: number): N => smoothstep(0.78, 0.34, abs(local.sub(c))), some: N = is(0).mul(sheet(-2.6).max(sheet(-1.1)).max(sheet(1.6))).max(is(1).mul(sheet(-2.4).max(sheet(2.4)))).max(is(2).mul(sheet(2.6))), on: N = some.mul(smoothstep(0.38, 0.68, y)).mul(smoothstep(2.34, 2.0, y)), pick: N = fract(i.mul(3).add(step(-1.85, local)).add(step(0.3, local)).mul(5.31).add(side.mul(2.1)).sin().mul(911.7)).mul(4), paper: N = mix(mix(vec3(...PAPER[0]!), vec3(...PAPER[1]!), step(1, pick)), mix(vec3(...PAPER[2]!), vec3(...PAPER[3]!), step(3, pick)), step(2, pick)), door: N = is(2).mul(smoothstep(0.62, 0.3, abs(local.sub(1.15)))).mul(smoothstep(2.05, 1.98, y));
      const plain: N = mix(vec3(...tone).mul(0.62), vec3(...l.band).mul(0.6), smoothstep(0.25, 0.2, y).max(smoothstep(0.02, 0, abs(y.sub(2.2)).sub(0.12)))); const c: N = mix(mix(plain, vec3(((l.door >> 16) / 255) ** 2.2, (((l.door >> 8) & 255) / 255) ** 2.2, ((l.door & 255) / 255) ** 2.2).mul(0.5), door), paper.mul(0.75), on); return mix(vec3(dot(c, vec3(0.3, 0.55, 0.15))), c, 0.38).mul(l.floor[0] < 0.2 ? 0.34 : 0.5); };
    const gloss = (p: N, nn: N): N => polished(p, h0, { ...room, wall: (y, z) => wallSeen(y, z, p.x.sign()) }, 0.045, l.floor[0] < 0.2 ? 0.1 : 0.05, l.floor[0] < 0.2 ? 1.1 : 0.8).mul(0.45).mul(smoothstep(-0.55, 0.5, mx_noise_float(vec3(p.x.mul(2.2), p.z.mul(2.2), 51)).add(mx_noise_float(vec3(p.x.mul(6), p.z.mul(6), 52)).mul(0.4))).mul(0.16).add(0.6)).add(vec3(0.98, 1, 0.92).mul(mirrored(p, nn.add(vec3(mx_noise_float(vec3(p.x.mul(3), p.z.mul(1.6), 1)).mul(0.012), 0, mx_noise_float(vec3(p.x.mul(3), p.z.mul(1.6), 2)).mul(0.012))), h0, HALL.map((q) => ({ ...q, every: 1.2 })), 0.3, float(0.45))).mul(0.75)).mul(mx_noise_float(vec3(p.x.mul(0.8), p.z.mul(0.45), 11)).mul(0.28).add(0.92).clamp(0.6, 1.15)).mul(smoothstep(EDGE + 1.02, EDGE + 1.06, abs(p.x)).mul(0.9).add(0.1));
    const floorM = lining(place, top, { lamps: HALL, ambient: 0.02, rough: 0.3, extra: gloss }), ceil = lining(place, (q) => vec3(0.5, 0.5, 0.46).mul(l.post === 'square' ? joints(q.x, 0.2, 0.05).mul(0.62).oneMinus() : joints(q.z, 1.2, 0.012).max(joints(q.x, 1.2, 0.012)).mul(0.4).oneMinus()).mul(mx_noise_float(vec3(q.x.mul(0.8), q.z.mul(0.5), 6)).mul(0.16).add(0.92)), { lamps: [], ambient: 0.115 }), front = lining(place, brick(surfaces, [0.1, 0.08, 0.065], 0.4), { lamps: HALL.slice(0, 2), ambient: 0.008 });
    for (const [s, e] of seq(a, b, 40).map((s): [number, number] => [s, Math.min(b, s + 40)])) {
      for (const d of [-1, 1]) { mesh(sweep(at, s, e, 2.5, [[d * EDGE, TOP], [d * BACK, TOP]], [0, 9]), floorM, s, e); mesh(sweep(at, s, e, 2.5, [[d * BACK, TOP], [d * BACK, 3.74]], [0, 2]), wallM, s, e); mesh(sweep(at, s, e, 2.5, [[d * BACK, 3.74], [d * 4.16, 3.74]], [d * 6, 0]), ceil, s, e, 420, true); mesh(sweep(at, s, e, 2.5, [[d * (EDGE + 0.2), -0.3], [d * (EDGE + 0.2), TOP - 0.08], [d * EDGE, TOP - 0.06], [d * EDGE, TOP]], [0, 0.5]), front, s, e); mesh(sweep(at, s, e, 2.5, [[d * 4.16, 3.7], [d * 4.16, SOFFIT + 0.9]], [0, 4]), vaultHall, s, e, 420, true); }
      const c = Math.floor((e - s) / BAY); mesh(vaults(at, s, c, 4.2, SOFFIT + 0.5, 0.34), vaultHall, s, e, 420, true); mesh(sweep(at, s + c * BAY, e, 2, [[-4.2, SOFFIT + 0.5], [4.2, SOFFIT + 0.5]], [0, 0]), vaultHall, s, e);
    }
    lay.repeat([[girder(4.16, SOFFIT, SOFFIT + 0.56, false), gearRoof]], seq(a, b, BAY), BAY, flat, 260, 40);
    const spots = seq(Math.ceil((a + 3.8) / 7.6) * 7.6, b - 3.7, 7.6); for (const v of [0, 1, 2]) lay.repeat([[platformBay(l, v + n), gearHall]], spots.filter((_, i) => i % 3 === v), 7.6, flat, 330, 60);
    for (const v of [0, 1, 2]) lay.repeat([[printed(v + n), paper]], spots.filter((_, i) => i % 3 === v), 7.6, flat, 260, 60); for (const v of [-1, 0, 1]) lay.repeat([[swags[n]![v + 1]!, gearHall]], spots.filter((_, i) => (i % 6 === 1 ? -1 : i % 6 === 4 ? 1 : 0) === v), 7.6, flat, 150, 40);
    // end walls with an opening for the tracks
    for (const [s, d] of [[a, 1], [b, -1]] as const) { const sh = new Shape(vec([[-BACK - 0.3, -0.5], [BACK + 0.3, -0.5], [BACK + 0.3, 6.6], [-BACK - 0.3, 6.6]])), h = new Path(); h.moveTo(-EDGE, -0.5); h.lineTo(EDGE, -0.5); h.lineTo(EDGE, 4.45); h.lineTo(-EDGE, 4.45); h.closePath(); sh.holes.push(h); const g = solid(sh, 0.4).translate(0, 0, d > 0 ? 0 : -0.4), p = at(s, 0, 0); g.rotateY(-p.heading).translate(p.x, p.y, p.z); mesh(g, lining(place, (q, nn) => mix(tiles(l, (w) => w.x)(q), brick(surfaces, [0.1, 0.08, 0.065], 1)(q, nn), smoothstep(3.74, 3.76, q.y).max(smoothstep(4.18, 4.15, abs(q.x)))), { lamps: [], ambient: 0.05 }), s, s, 420, true); }
    const sign = board(STATIONS[n]!.name), plane = new PlaneGeometry(2.3, 0.575); for (const [i, s] of spots.entries()) for (const d of [-1, 1]) { if ((i + n + (d > 0 ? 1 : 0)) % 3 !== 1) continue;  const o = new Mesh(plane, sign), p = at(s, d * (BACK - 0.07), 2.72); o.position.set(p.x, p.y, p.z); o.rotation.y = -p.heading + (d > 0 ? -Math.PI / 2 : Math.PI / 2); lay.add(o, s, s, 200); }
  }
  // brick faces round the tunnel mouths, with a ring of dark bricks and a stone parapet
  const END = t.end - 12; { const m = new MeshBasicNodeMaterial({ color: 0x000000 }); m.fog = false; const p = at(END + 9, 0, 3), o = new Mesh(new PlaneGeometry(12, 9), m); o.position.set(p.x, p.y, p.z); o.rotation.y = -p.heading; lay.add(o, END, END, 700); mesh(sweep(at, END, END + 9, 3, arch, [0, 2], true), tun, END, END + 9, 700); }
  for (const [s, d] of [[S4.mouth, 1], [S4.gap[0], -1], [S4.gap[1], 1], [S4.exit, -1], [END, 1]] as const) {
    const g = archFace(STREET + 1.1, 0.55).translate(0, 0, d > 0 ? -0.05 : -0.5), p = at(s, 0, 0); g.rotateY(-p.heading).translate(p.x, p.y, p.z);
    const ringed = lining(place, (q, n) => { const e: N = vec2(q.x.div(WALL), max(q.y.sub(SPRING), 0).div(CROWN - SPRING)).length(), band: N = smoothstep(1.13, 1.125, e).mul(smoothstep(SPRING - 0.02, SPRING, q.y)), a: N = q.y.sub(SPRING).atan(q.x), v: N = joints(a.mul(WALL), 0.115, 0.012); return mix(brick(surfaces, [0.23, 0.18, 0.13], 0.55)(q, n), vec3(0.075, 0.062, 0.06).mul(v.mul(0.6).oneMinus()).mul(mx_noise_float(vec3(a.mul(40), e.mul(18), 1)).mul(0.3).add(1)), band); }, { ambient: 0.02, sunlit: true }); mesh(g, ringed, s, s, 700, true);
    const k = new Pen(); k.box(-WALL - 0.6, STREET + 1.1, -0.45, WALL + 0.6, STREET + 1.28, 0.35, 0x8a806d, { rough: 0.9, wear: 1 }); k.box(-WALL - 0.6, STREET - 0.05, -0.4, WALL + 0.6, STREET + 0.1, 0.3, 0x7d7463, { rough: 0.9, wear: 1 }); lay.repeat([[k.parts(), gearOpen, true]], [s], 2, flat, 700);
  }
  const lamps: Line4['lamps'] = [], lamp = (s: number, r: number, u: number) => { const p = at(s, r, u); lamps.push([p.x, p.y, p.z]); }; for (const s of seq(S4.mouth, S4.exit, 7.6)) { if (sky(s)) continue; const side = Math.round(s / 7.6) % 2 ? 1 : -1; if (inHall(s) >= 0) { lamp(s, -3.4, 4.6); lamp(s, 3.4, 4.6); } else lamp(s, side * 0.5, 4.4); }
  let crowd: Line4['crowd'] = []; for (const q of STATIONS) for (let i = 0; i < 34; i++) { const s = q.s + rng.range(-54, 54), d = rng.chance(0.5) ? 1 : -1, r = rng.chance(0.55) ? rng.range(5.0, 5.3) : rng.range(6.4, 8.3), p = at(s, d * r, TOP); crowd.push([p.x, p.y, p.z, -p.heading + (d * Math.PI) / 2 + rng.range(-0.8, 0.8), s, 0]); }
  crowd = company(crowd, rng, 0.4);
  for (const [n, q] of STATIONS.entries()) seq(Math.ceil((q.s - S4.half + 3.8) / 7.6) * 7.6, q.s + S4.half - 3.7, 7.6).forEach((s, i) => { for (const d of [-1, 1]) if (((i % 3) + n + (d > 0 ? 1 : 0)) % 3 === 1) for (const z of [-0.7, -0.15, 0.55]) if (rng.chance(0.42)) { const p = at(s + z, d * (BACK - 0.36), TOP + 0.445 - SEAT); crowd.push([p.x, p.y, p.z, -p.heading + (d * Math.PI) / 2 + rng.range(-0.15, 0.15), s, -1]); } });
  return { group: lay.group, lamps, crowd, update: (s) => lay.update(s) };
}
