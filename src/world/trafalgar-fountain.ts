// The two fountains. Scalloped basins are OpenStreetMap's outlines; drum, bowls and the way the water falls follow photos 181183735, 148902010 and 119010821.
import { BufferAttribute, BufferGeometry, DoubleSide, MeshBasicNodeMaterial, MeshStandardNodeMaterial } from 'three/webgpu';
import { attribute, cameraPosition, float, fwidth, max, mix, mx_noise_float, positionWorld, reflect, smoothstep, time, varying, vec2, vec3 } from 'three/tsl';
import { dice, egg, limb, melt, offset, outward, sculpt, type N, type P2, type P3, type Soup } from './trafalgar-kit.ts';

export interface Basin { x: number; z: number; ring: readonly P2[] }
/** Height of the pool above the paving. */
const POOL = 0.42, DRUM = 2.05, BOWL = 4.15;

const triton = () => sculpt((x, y, z) => { const c = Math.sin(z * 2.2) * 0.25, w = Math.sin(y * 9 + z * 7) * 0.03; return melt(0.2, limb(x - c, y, z, [0, 0.5, -1.3], [0, 0.75, 0.3], 0.3, 0.42), limb(x - c, y, z, [0, 0.75, 0.3], [0.1, 0.95, 1.05], 0.42, 0.24), limb(x, y, z, [0.05, 0.95, 1], [0.1, 0.78, 1.5], 0.2, 0.1), limb(x, y, z, [-0.2, 0.5, -1.2], [-0.5, 1.25, -1.6], 0.2, 0.1), egg(x, y, z, -0.55, 1.35, -1.65, 0.5, 0.08, 0.25), limb(x, y, z, [-0.45, 0.4, -0.1], [-0.4, 1.35, 0.05], 0.28, 0.32), egg(x, y, z, -0.38, 1.82, 0.12, 0.19, 0.24, 0.2), limb(x, y, z, [-0.4, 1.5, 0.1], [0.12, 1.15, 0.45], 0.13, 0.1), limb(x, y, z, [-0.6, 1.5, 0], [-0.95, 1.1, 0.5], 0.13, 0.1), egg(x, y, z, 0, 0.1, -0.1, 0.9, 0.35, 1.3)) + w; }, [-1.4, -0.3, -2.1], [1.2, 2.2, 1.8], 0.12);

export function fountains(s: Soup, basins: readonly Basin[], Y: number): void {
  const WARM = 0x735a4d, GREY = 0x9b948a, figure = triton();
  for (const b of basins) {
    const ring = outward(b.ring); s.place(0, Y, 0).flood(0.05, 0).paint(GREY, 'granite'); // outer wall, rounded coping, inner wall down to the floor
    s.sweep(offset(ring, 0.3, true), [[0.16, -0.3], [0.16, 0.1], [0, 0.16], [0, 0.46], [0.07, 0.52], [0.13, 0.6], [0.11, 0.69], [0.02, 0.74], [-0.55, 0.74], [-0.66, 0.7], [-0.7, 0.62], [-0.64, 0.54], [-0.58, 0.48], [-0.58, -0.1]], true);
    s.place(b.x, Y, b.z).flood(0.2, 0.2).paint(WARM, 'granite'); s.lathe([[4.25, -0.1], [4.25, 0.62], [4.12, 0.72], [3.85, 0.76], [3.82, 0.86], [3.95, 0.95], [3.98, 1.1], [3.86, 1.2], [3.7, 1.28], [3.66, 1.62], [3.74, 1.7], [3.92, 1.78], [3.98, 1.9], [3.92, 2.02], [3.75, 2.07], [3.5, 2.02], [3.45, 1.9], [0.8, 1.88]], 0, 0, 0, 48);
    s.flood(0.35, 1.8).paint(0x6e5148, 'granite'); s.lathe([[0.85, 1.85], [0.9, 2], [0.62, 2.1], [0.5, 2.25], [0.55, 2.45], [0.95, 2.6], [1.3, 2.78], [1.36, 2.88], [1.3, 2.92], [1, 2.84], [0.45, 2.8], [0.4, 3.05], [0.52, 3.18], [0.5, 3.3], [0.85, 3.44], [1.55, 3.72], [2.02, 4], [2.14, 4.12], [2.1, 4.19], [1.98, 4.17], [1.4, 3.92], [0, 3.8]], 0, 0, 0, 40);
    for (const k of [0, 1]) { const a = 1.05 + k * Math.PI, x = b.x + Math.sin(a) * 8.4, z = b.z + Math.cos(a) * 8.4; s.place(x, Y + POOL - 0.18, z, a + 2.4).flood(0.12, -0.3).paint(0x35463f, 'bronze').add(figure, 0, 0, 0, 0, 1.15); }
  }
}

/** Water in the air. Every point knows how far along its stream it is, how far across, and which stream it belongs to. */
export function spray(basins: readonly Basin[], Y: number): BufferGeometry {
  const p: number[] = [], f: number[] = [], g: number[] = [], r = dice(44), put = (a: P3, u: number, v: number, seed: number, kind: number, hot: number) => { p.push(...a); f.push(u, v, seed, kind); g.push(hot); };
  for (const b of basins) {
    const arc = (dir: number, r0: number, y0: number, vr: number, vy: number, yEnd: number, w0: number, w1: number, hot: number): void => { const g0 = 9.8, T = (vy + Math.sqrt(vy * vy + 2 * g0 * (y0 - yEnd))) / g0, n = 16, seed = r() * 50, c = Math.sin(dir), d = Math.cos(dir), q = (i: number): P3 => { const t = (i / n) * T, R = r0 + vr * t; return [b.x + c * R, Y + y0 + vy * t - 0.5 * g0 * t * t, b.z + d * R]; }; let far = 0; for (let i = 0; i < n; i++) { const A = q(i), B = q(i + 1), L = Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]), wa = w0 + (w1 - w0) * (i / n), wb = w0 + (w1 - w0) * ((i + 1) / n), h0 = hot * Math.max(0.16, 1 - (A[1] - Y - y0) / 5), h1 = hot * Math.max(0.16, 1 - (B[1] - Y - y0) / 5); const tx = (B[0] - A[0]) / L, ty = (B[1] - A[1]) / L, tz = (B[2] - A[2]) / L; for (const [sx, sy, sz] of [[d, 0, -c], [c * ty, -(tx * c + tz * d), d * ty]] as const) { const e = (o: P3, w: number, k: number): P3 => [o[0] + sx * w * k, o[1] + sy * w * k, o[2] + sz * w * k]; const Q: [P3, number, number, number][] = [[e(A, wa, -1), far, -1, h0], [e(A, wa, 1), far, 1, h0], [e(B, wb, 1), far + L, 1, h1], [e(B, wb, -1), far + L, -1, h1]]; for (const k of [0, 1, 2, 0, 2, 3]) { const [o, u, v, h] = Q[k]!; put(o, u, v, seed, 0, h); } } far += L; } };
    for (let i = 0; i < 5; i++) arc(r() * 6.28, 0.05, BOWL, 0.12 + r() * 0.2, 9.3 + r() * 1.3, BOWL, 0.1, 0.36, 2.4); for (let i = 0; i < 11; i++) arc((i / 11) * 6.283 + r() * 0.2, 0.3, BOWL, 1.05 + r() * 0.35, 7.5 + r() * 1.2, DRUM, 0.07, 0.3, 1.8);
    // sheets off the rims: big bowl to drum, small bowl to drum, and a film down the drum's side
    for (const [R, top, end, flare, hot] of [[2.14, BOWL + 0.02, DRUM - 0.1, 0.42, 1], [1.36, 2.9, DRUM - 0.1, 0.25, 0.8]] as const) { const n = 40, m = 5, seed = r() * 50, q = (i: number, j: number): P3 => { const a = (i / n) * 6.2832, t = j / m, rr = R + flare * Math.sqrt(t); return [b.x + Math.sin(a) * rr, Y + top + (end - top) * t, b.z + Math.cos(a) * rr]; }; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) for (const [di, dj] of [[0, 1], [1, 1], [1, 0], [0, 1], [1, 0], [0, 0]] as const) put(q(i + di, j + dj), ((j + dj) / m) * (top - end), ((i + di) / n) * 6.2832 * R, seed, 1, hot * (0.7 + 0.3 * ((j + dj) / m))); }
  }
  const o = new BufferGeometry(); o.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); o.setAttribute('stream', new BufferAttribute(new Float32Array(f), 4)); o.setAttribute('hot', new BufferAttribute(new Float32Array(g), 1)); o.setAttribute('normal', new BufferAttribute(new Float32Array(p.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); o.computeBoundingSphere(); return o;
}
export function sprayMaterial(dusk: N): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial({ color: 0xdfe7ee, roughness: 0.25, transparent: true, depthWrite: false, side: DoubleSide, forceSinglePass: true }), s: N = varying(attribute('stream', 'vec4')), hot: N = varying(attribute('hot', 'float')), t: N = time, sheet: N = s.w, u: N = s.x, v: N = s.y, seed: N = s.z;
  // ropes of water that tear into drops as they travel
  const jet: N = mx_noise_float(vec3(v.mul(1.7).add(seed), u.mul(1.5).sub(t.mul(8)), seed)).add(mx_noise_float(vec3(v.mul(4.5), u.mul(5).sub(t.mul(9.5)), seed.add(4))).mul(0.7)), worn: N = smoothstep(0, 9, u), core: N = smoothstep(1, 0.15, v.abs()), a: N = smoothstep(mix(float(-0.55), float(0.05), worn), mix(float(0.35), float(0.6), worn), jet.sub(v.abs().mul(0.42))).mul(core).mul(mix(float(0.72), float(0.36), worn));
  const ropes: N = mx_noise_float(vec3(v.mul(8), u.mul(0.45), seed)).add(mx_noise_float(vec3(v.mul(19), u.mul(2.2).sub(t.mul(5.5)), seed.add(2))).mul(0.65)), fall: N = u.div(2.1).clamp(0, 1), c: N = smoothstep(mix(float(-0.35), float(0.02), fall), mix(float(0.2), float(0.5), fall), ropes).mul(mix(float(0.42), float(0.3), fall));
  const blur: N = fwidth(v).mul(1.6).clamp(0, 1), blurC: N = fwidth(v).mul(7).clamp(0, 1); const alpha: N = mix(mix(a, core.mul(mix(float(0.42), float(0.13), worn)), blur), mix(c, mix(float(0.26), float(0.16), fall), blurC), sheet).clamp(0, 1); m.opacityNode = alpha; m.emissiveNode = mix(vec3(0.62, 0.66, 1), vec3(0.95, 0.86, 1), hot.mul(0.4).clamp(0, 1)).mul(hot).mul(mix(float(0.03), float(0.34), dusk)); return m;
}

/** Dark water: mirrors the darkening fronts low down and the sunset over them, broken by ripples, with lamps under the surface round the drum. */
export function poolMaterial(basins: readonly Basin[], tree: P3, dusk: N): MeshBasicNodeMaterial {
  const m = new MeshBasicNodeMaterial(), p: N = positionWorld, q: N = p.xz, t: N = time; let near: N = float(1e3), under: N = float(0); for (const b of basins) { const d: N = q.sub(vec2(b.x, b.z)).length(); near = near.min(d); for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283 + 0.3, e: N = q.sub(vec2(b.x + Math.sin(a) * 6.1, b.z + Math.cos(a) * 6.1)), r2: N = e.dot(e); under = under.add(float(0.055).div(r2.add(0.05))).add(r2.mul(-0.35).exp().mul(0.055)); } }
  const near2: N = smoothstep(45, 10, cameraPosition.sub(p).length());
  const lively: N = smoothstep(12, 4, near).mul(1.3).add(0.75), h = (o: N): N => mx_noise_float(vec3(o.mul(1.15), t.mul(0.8))).mul(mix(float(0.012), float(0.042), near2)).add(mx_noise_float(vec3(o.mul(3.6).add(7), t.mul(1.5))).mul(0.012).mul(near2)).mul(lively), e = 0.05, z0: N = h(q), nx: N = h(q.add(vec2(e, 0))).sub(z0).div(e), nz: N = h(q.add(vec2(0, e))).sub(z0).div(e), n: N = vec3(nx.negate(), 1, nz.negate()).normalize();
  const eye: N = cameraPosition.sub(p).normalize(), r: N = reflect(eye.negate(), n), up: N = r.y.max(0), fres: N = float(0.025).add(float(0.975).mul(float(1).sub(eye.dot(n).max(0.02)).pow(5)));
  const spots: N = smoothstep(0.3, 0.75, mx_noise_float(vec3(r.x.mul(26), r.z.mul(26), up.mul(18)))).mul(smoothstep(0.02, 0.05, up)), fronts: N = vec3(0.055, 0.046, 0.043).add(vec3(1, 0.6, 0.28).mul(spots).mul(0.55).mul(dusk)), west: N = smoothstep(-0.4, 0.9, r.x.mul(-0.75).add(r.z.mul(0.66))), low: N = mix(vec3(0.2, 0.17, 0.2), vec3(0.5, 0.27, 0.18), west), sky: N = mix(low, vec3(0.15, 0.2, 0.31), smoothstep(0.16, 0.6, up));
  // the tree and its lights, wherever the mirrored ray passes close to the trunk
  const to: N = vec2(tree[0], tree[2]).sub(q), flat: N = vec2(r.x, r.z), s: N = to.dot(flat).div(flat.dot(flat).max(1e-4)), off: N = to.sub(flat.mul(s)).length(), hy: N = p.y.add(r.y.mul(s)).sub(tree[1]), cone: N = float(1).sub(hy.div(21)).clamp(0, 1).mul(3.3), hit: N = smoothstep(cone, cone.mul(0.8), off).mul(s.sign().max(0)).mul(smoothstep(0, 1, hy)), gold: N = mix(vec3(0.03, 0.035, 0.015), vec3(1.5, 0.95, 0.35), smoothstep(0.1, 0.5, mx_noise_float(vec3(off.mul(5), hy.mul(1.1), 2)))).mul(mix(float(0.2), float(1), dusk));
  const mirror: N = mix(mix(fronts, sky, smoothstep(0.1, 0.24, up)), gold, hit), glow: N = vec3(0.42, 0.78, 0.86).mul(under).mul(mix(float(0.03), float(0.2), dusk)).mul(max(float(0.35), float(1).sub(fres.mul(1.6))));
  m.colorNode = vec3(0.006, 0.014, 0.016).add(mirror.mul(fres)).add(glow); return m;
}
