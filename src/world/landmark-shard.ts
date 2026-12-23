// The Shard. Eight separate leaning sheets of glass at the edges and heights OpenStreetMap gives them, with dark slots between, an open
// steel tip, and the two lower glass blocks on the station side. Details from refs/shard and refs/waterloo-east/179776120.
import { DoubleSide, Mesh, MeshStandardNodeMaterial, type BufferGeometry, type Group } from 'three/webgpu';
import { abs, attribute, cameraPosition, cross, dot, float, floor, fract, fwidth, max, min, mix, mx_noise_float, normalize, normalWorldGeometry, positionWorld, reflect, sin, smoothstep, time, transformNormalToView, varying, vec3 } from 'three/tsl';
import type { StageData } from './data.ts';
import { Kit, type P3 } from './landmark-kit.ts';

type P2 = [number, number];
const FLOOR = 3.9, OPEN = 244, STEEL = 0x9aa3a8, PALE = 0xc4cbce, DARK = 0x4a545b;
/** Foot of each sheet (left and right as seen from outside), where those edges would be at the top, the height it starts at, and the heights of its two top corners. */
const SHEETS: { p: P2; q: P2; tp: P2; tq: P2; foot: number; hp: number; hq: number }[] = [
  { p: [2619.6, 271.9], q: [2596.5, 293.2], tp: [2623.5, 304.5], tq: [2617.7, 307], foot: 0, hp: 309.6, hq: 294 },
  { p: [2639.6, 281.5], q: [2619.6, 271.9], tp: [2624.4, 298], tq: [2621.4, 296.6], foot: 0, hp: 246, hq: 252 },
  { p: [2655.2, 298.8], q: [2638.5, 284.7], tp: [2628.9, 306.7], tq: [2623.3, 298.5], foot: 0, hp: 297, hq: 309.6 },
  { p: [2645.6, 331.8], q: [2652.9, 312.4], tp: [2627.6, 313.1], tq: [2634.6, 305.4], foot: 0, hp: 276, hq: 290 },
  { p: [2627.4, 344.7], q: [2644.2, 333.2], tp: [2625.7, 320.3], tq: [2629.7, 316.2], foot: 0, hp: 254, hq: 243 },
  { p: [2606.8, 331.7], q: [2627.4, 344.7], tp: [2618.5, 312.5], tq: [2622.1, 316.3], foot: 0, hp: 296, hq: 309.6 },
  { p: [2588.1, 319.9], q: [2607.3, 331.5], tp: [2611.8, 314.7], tq: [2613.5, 315.8], foot: 0, hp: 228, hq: 235 },
  { p: [2598.1, 296.1], q: [2588.7, 318.5], tp: [2615.8, 305.5], tq: [2612.7, 311.4], foot: 0, hp: 260, hq: 248 },
];
const BLOCKS: { ring: P2[]; h: number }[] = [
  { ring: [[2627.4, 344.7], [2651.5, 365.5], [2660, 346.1], [2644.2, 333.2]], h: 70 }, { ring: [[2652.9, 312.4], [2645.6, 331.8], [2650.5, 335.3], [2662.3, 319.5]], h: 74 },
];
interface Sheet { at(u: number, h: number, back?: number): P3; along(end: 0 | 1, h: number): number; top(u: number): number; width: number; hp: number; hq: number }
function sheet(s: (typeof SHEETS)[number], base: number): Sheet {
  const dx = s.q[0] - s.p[0], dz = s.q[1] - s.p[1], w = Math.hypot(dx, dz), ux = dx / w, uz = dz / w, mid: P2 = [2623, 308]; let nx = -uz, nz = ux; if ((mid[0] - s.p[0]) * nx + (mid[1] - s.p[1]) * nz < 0) { nx = -nx; nz = -nz; }
  const H = Math.max(s.hp, s.hq), a = (t: P2) => (t[0] - s.p[0]) * ux + (t[1] - s.p[1]) * uz, b = (t: P2) => (t[0] - s.p[0]) * nx + (t[1] - s.p[1]) * nz, lean = (b(s.tp) + b(s.tq)) / 2 / H, a0 = a(s.tp), a1 = a(s.tq);
  const along = (end: 0 | 1, h: number) => (end ? w + (a1 - w) * (h / H) : a0 * (h / H));
  return { width: w, hp: s.hp, hq: s.hq, along, at: (u, h, back = 0) => [s.p[0] + ux * u + nx * (lean * h + back), base + h, s.p[1] + uz * u + nz * (lean * h + back)], top: (u) => { const l = along(0, s.hp), r = along(1, s.hq); return s.hp + (s.hq - s.hp) * Math.min(1, Math.max(0, (u - l) / (r - l || 1))); } };
}

/** Glass: opaque below the open tip, a second mesh for the tip where the sky shows through. */
function glass(d: StageData): { body: BufferGeometry; tip: BufferGeometry } {
  const base = d.landmarks['shard']!.base, body = new Kit(4), tip = new Kit(4), core: P3 = [2623, base + 120, 308], H = 310;
  SHEETS.forEach((s, i) => {
    const f = sheet(s, base), low = Math.min(s.hp, s.hq), cut = Math.min(OPEN, low), quad = (k: Kit, h0: number, h1a: number, h1b: number) => { const a = f.along(0, h0) + 0.15, b = f.along(1, h0) - 0.15, c = f.along(1, h1b) - 0.15, e = f.along(0, h1a) + 0.15; k.seed = i; k.face([f.at(a, h0), f.at(b, h0), f.at(c, h1b), f.at(e, h1a)], 0xb9c6cd, core, { uv: [[a, h0], [b, h0], [c, h1b], [e, h1a]], w: f.width, h: H }); };
    for (let h = 0; h < cut - 1; h += 61) quad(body, h, Math.min(cut, h + 61), Math.min(cut, h + 61));
    if (Math.max(s.hp, s.hq) > cut + 1) quad(tip, cut, s.hp, s.hq);
  });
  body.seed = 9; // the plainer recessed walls between the sheets
  for (let h = 0; h < OPEN; h += 61) { const r = (y: number): P3[] => SHEETS.flatMap((s) => { const f = sheet(s, base), a = f.along(0, y), b = f.along(1, y), i = Math.min(3.4, (b - a) * 0.25); return [f.at(a + i * 0.15, y, 3.2), f.at(b - i * 0.15, y, 3.2)]; }).map((p) => p), lo = r(h), hi = r(Math.min(OPEN, h + 61));
    for (let k = 0; k < lo.length; k++) { const j = (k % 2 ? (k + 15 - 2) % 16 : k + 1), p = lo[k]!, q = lo[j]!, w = Math.hypot(q[0] - p[0], q[2] - p[2]), h1 = Math.min(OPEN, h + 61); if (k % 2 === 0 || w > 0.2) body.face([p, q, hi[j]!, hi[k]!], 0x66747c, core, { uv: [[0, h], [w, h], [w, h1], [0, h1]], w, h: H }); } }
  body.seed = 10; for (const b of BLOCKS) { const n = b.ring.length, mx = b.ring.reduce((s, p) => s + p[0], 0) / n, mz = b.ring.reduce((s, p) => s + p[1], 0) / n; b.ring.forEach((p, i) => { const q = b.ring[(i + 1) % n]!, w = Math.hypot(q[0] - p[0], q[1] - p[1]); body.face([[p[0], base, p[1]], [q[0], base, q[1]], [q[0], base + b.h, q[1]], [p[0], base + b.h, p[1]]], 0x97a8b2, [mx, base + 30, mz], { uv: [[0, 0], [w, 0], [w, b.h], [0, b.h]], w, h: b.h }); }); }
  return { body: body.build(), tip: tip.build() };
}

/** Steel: bright edges on every sheet with a bracket at each floor, the ladder frames behind the open tip, the core's top platforms, roofs of the blocks. */
export function shardFrame(d: StageData): BufferGeometry {
  const base = d.landmarks['shard']!.base, k = new Kit(11);
  for (const s of SHEETS) {
    const f = sheet(s, base), hs = [s.hp, s.hq] as const;
    k.style = 15; for (const e of [0, 1] as const) {
      const sg = e ? 1 : -1, edge = (h: number, out: number, back: number): P3 => f.at(f.along(e, h) + sg * out, h, back);
      for (let h = 0; h < hs[e]; h += 78) { const g = Math.min(hs[e], h + 78); k.bar(edge(h, 0.18, 0.1), edge(g, 0.18, 0.1), 0.4, 0.3, PALE, [1, 0, 0.3]); }
      for (let h = 26; h < Math.min(OPEN, hs[e]); h += FLOOR) k.bar(edge(h, 0.1, 0.2), edge(h, -0.2, 3), 0.16, 0.22, h % 11.7 < 4 ? PALE : STEEL);
    }
    k.style = 11; const top = Math.max(...hs), from = Math.min(OPEN, ...hs) - 14;
    for (let h = from; h < top; h += FLOOR / 2) { let a = f.along(0, h), b = f.along(1, h); const lo = Math.min(...hs); if (h > lo) { const l = f.along(0, s.hp), r = f.along(1, s.hq), u = l + ((r - l) * (h - s.hp)) / (s.hq - s.hp); if (s.hp > s.hq) b = Math.min(b, u); else a = Math.max(a, u); } if (b - a < 0.3) continue; const whole = Math.round((h - from) / (FLOOR / 2)) % 2 === 0; k.bar(f.at(a, h, 0.16), f.at(b, h, 0.16), whole ? 0.3 : 0.12, 0.2, STEEL); if (whole && h > OPEN - 6) for (const u of [a + 0.3, b - 0.3]) { k.bar(f.at(u, h, 0.2), f.at(u, h, 2.6), 0.2, 0.16, STEEL); k.bar(f.at(u, h, 2.6), f.at(u, Math.min(h + FLOOR, top - 1), 2.6), 0.2, 0.2, DARK, [1, 0, 0]); } }
    if (top > OPEN) for (let u = f.along(0, from) + 1.5; u < f.along(1, from); u += 3) { const h1 = Math.min(f.top(u), top); let h2 = h1; while (h2 > from && (u < f.along(0, h2) || u > f.along(1, h2))) h2 -= 2; if (h2 > from + 3) k.bar(f.at(u, from, 0.25), f.at(u, h2, 0.25), 0.16, 0.16, STEEL, [1, 0, 0]); }
    k.bar(f.at(f.along(0, s.hp), s.hp, 0), f.at(f.along(1, s.hq), s.hq, 0), 0.2, 0.2, PALE);
  }
  // the top of the core seen through the gaps: decks on a square frame, thinning upwards, and the window-cleaning crane
  const c = (x: number, y: number, z: number): P3 => [2623 + x, base + y, 308 + z];
  for (let h = 236, i = 0; h < 284; h += 6, i++) { const r = 5.2 - i * 0.44; k.box(r * 2, 0.35, r * 2, 2623, base + h, 308, i % 2 ? DARK : STEEL); for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) { k.bar(c(x * r, h, z * r), c(x * (r - 0.44), h + 6, z * (r - 0.44)), 0.35, 0.35, STEEL, [1, 0, 0]); k.bar(c(x * r, h, z * r), c(-x * r * z * x || r, h + 6, z * r * (x * z)), 0.14, 0.14, DARK); } }
  k.bar(c(-1, 284, 0), c(-1, 291, 0), 0.4, 0.4, STEEL, [1, 0, 0]).bar(c(-1, 291, 0), c(4.5, 292.5, 1.5), 0.35, 0.35, STEEL);
  for (const b of BLOCKS) { const mx = b.ring.reduce((s, p) => s + p[0], 0) / 4, mz = b.ring.reduce((s, p) => s + p[1], 0) / 4, y = base + b.h; k.face(b.ring.map((p) => [p[0] + (mx - p[0]) * 0.06, y - 1.6, p[1] + (mz - p[1]) * 0.06]), 0x7a7f82, [mx, base, mz]); b.ring.forEach((p, i) => { const q = b.ring[(i + 1) % 4]!; k.bar([p[0], y, p[1]], [q[0], y, q[1]], 0.3, 0.35, PALE).bar([p[0], base, p[1]], [p[0], y, p[1]], 0.35, 0.35, PALE, [1, 0, 0]); }); }
  return k.build();
}

/* eslint-disable @typescript-eslint/no-explicit-any -- TSL node types do not compose through helper functions */
type N = any;
/** Pale reflective glass in 1.5 m panels. Each sheet mirrors its own piece of sky; every panel hangs a hair out of true, so clouds break up from pane to pane. */
function shardGlass(lamps: { value: number }, tip: boolean): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial({ side: DoubleSide, transparent: tip, depthWrite: !tip }), look: N = varying(attribute('look', 'vec4')), wall: N = varying(attribute('wall', 'vec4').mul(65535 / 50)), dusk = lamps as unknown as N;
  const seed: N = floor(floor(look.x.mul(255).add(0.5)).div(16)), paint: N = vec3(look.y, look.z, look.w).pow(2.2), n: N = normalize(normalWorldGeometry), u: N = wall.x, v: N = wall.z.sub(10), p: N = positionWorld, slot: N = smoothstep(8.5, 8.6, seed).mul(smoothstep(9.5, 9.4, seed)), block: N = smoothstep(9.5, 9.6, seed);
  const h = (a: N, b: N, c: N): N => fract(sin(dot(vec3(a, b, c), vec3(12.9898, 78.233, 37.719))).mul(43758.5453));
  const pu: N = fwidth(u).max(0.001), pv: N = fwidth(v).max(0.001), bi: N = floor(u.div(1.5)), fi: N = floor(v.div(FLOOR)), x: N = fract(u.div(1.5)).mul(1.5), y: N = fract(v.div(FLOOR)).mul(FLOOR);
  const line = (e: N, w: number, f: N): N => smoothstep(float(w).add(f), float(w * 0.5), e).mul(smoothstep(w * 14, w * 3, f).mul(0.82).add(0.18)), mull: N = line(min(x, float(1.5).sub(x)), 0.045, pu), band: N = line(min(y, float(FLOOR).sub(y)), 0.16, pv), frame: N = max(mull.mul(0.75), band);
  const r1: N = h(bi, fi, seed), r2: N = h(floor(bi.div(5)), fi, seed.add(3)), r3: N = h(fi, seed, float(5)), T: N = normalize(cross(n, vec3(0, 1, 0))), fade: N = smoothstep(1.1, 0.25, pu);
  const bend: N = n.add(T.mul(r1.sub(0.5).mul(0.022).mul(fade).add(mx_noise_float(vec3(u.mul(0.1), v.mul(0.05), seed)).mul(0.03)))).add(vec3(0, 1, 0).mul(h(bi, seed, fi).sub(0.5).mul(0.03).mul(fade).add(mx_noise_float(vec3(u.mul(0.07), v.mul(0.035), seed.add(20))).mul(0.045)))), nn: N = normalize(bend);
  // what the sheet mirrors: broken cloud in the direction of the reflection, on top of the sky itself
  const eye: N = normalize(p.sub(cameraPosition)), ref: N = reflect(eye, nn), cloud: N = mx_noise_float(vec3(ref.x.mul(7), ref.y.mul(16).add(v.mul(0.006)), ref.z.mul(7))).add(mx_noise_float(vec3(ref.x.mul(19), ref.y.mul(40).add(v.mul(0.015)), ref.z.mul(19))).mul(0.5));
  const drop: N = smoothstep(0, 0.1, y.div(FLOOR).sub(r1.mul(0.75).add(0.15))), blind: N = smoothstep(0.76, 0.78, r2).mul(0.4).add(smoothstep(0.88, 0.9, r1).mul(0.45)).mul(drop).mul(smoothstep(0.1, 0.9, r3)).mul(float(1).sub(slot)), plant: N = smoothstep(1.6, 1.4, abs(v.sub(117))).add(smoothstep(1.6, 1.4, abs(v.sub(199)))).clamp(0, 1);
  const tint: N = paint.mul(mix(float(0.92), float(1.12), smoothstep(-0.3, 0.45, cloud))).mul(float(0.94).add(r3.mul(0.12))).mul(mix(vec3(0.5, 0.6, 0.7), vec3(1.05, 1.05, 1.03), h(seed, float(4), float(1))));
  m.colorNode = mix(mix(tint.mul(mix(float(1), float(0.55), plant)), vec3(0.62, 0.64, 0.62), blind.mul(0.22)), mix(vec3(0.34, 0.37, 0.39), vec3(0.12, 0.13, 0.14), slot), frame.mul(0.7));
  m.metalnessNode = mix(mix(float(0.86), float(0.66), blind), float(0.25), frame.mul(0.7)).mul(mix(float(1), float(0.72), slot)); m.roughnessNode = mix(mix(float(0.045), float(0.22), blind.mul(0.7)), float(0.5), frame.mul(0.7));
  m.normalNode = transformNormalToView(nn);
  // offices, hotel and flats behind it, fullest low down
  const share: N = mix(float(0.42), float(0.1), smoothstep(20, 210, v)).mul(mix(float(0.35), float(1), dusk)), floorOn: N = h(fi, float(2), float(9)), on: N = smoothstep(0.02, 0, h(floor(bi.div(3)), fi, seed.add(11)).sub(share.mul(floorOn.mul(1.5).add(0.25)))), warm: N = mix(vec3(1, 0.62, 0.32), vec3(1, 0.86, 0.68), h(fi, floor(bi.div(3)), float(4)));
  const rooms: N = warm.mul(on).mul(float(1).sub(frame)).mul(r1.mul(0.5).add(0.6)).mul(smoothstep(0.15, 0.95, y.div(FLOOR)).mul(0.8).add(0.2)).mul(mix(float(0.1), float(0.85), dusk)).mul(smoothstep(248, 236, v));
  // the Christmas light in the top twenty storeys: blue at its foot, white in the middle, red at the points (refs/shard/142850221, 24 December 2023), slowly breathing
  const s: N = v.add(sin(time.mul(0.35)).mul(3)), blue = vec3(0.03, 0.13, 1), white = vec3(0.85, 0.8, 0.9), red = vec3(1, 0.06, 0.035), xmas: N = mix(mix(blue, white, smoothstep(256, 266, s).mul(0.75)), red, smoothstep(266, 280, s));
  const cells: N = band.mul(1.5).add(float(0.42)).mul(r1.mul(0.35).add(0.8)).mul(float(1).sub(mull.mul(0.4))), show: N = smoothstep(236, 240, v).mul(float(1).sub(block)).mul(mix(float(0.5), float(2.1), dusk));
  m.emissiveNode = rooms.add(xmas.mul(cells).mul(show).mul(mix(float(1), float(0.6), slot)));
  if (tip) m.opacityNode = mix(float(0.55), float(0.95), frame).add(show.mul(0.1)).clamp(0, 0.95);
  return m;
}
/* eslint-enable */

export function addShard(d: StageData, lamps: { value: number }, into: Group): void {
  const g = glass(d); for (const [geometry, tip] of [[g.body, false], [g.tip, true]] as const) { const o = new Mesh(geometry, shardGlass(lamps, tip)); o.name = tip ? 'shard-tip' : 'shard-glass'; o.castShadow = !tip; o.receiveShadow = false; into.add(o); }
}
