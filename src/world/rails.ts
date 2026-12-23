// The railway itself: rails with a true head, web and foot, sleepers with their fixings, third rail on insulators, cable troughs, and ballast that is
// real loose stone near the camera and a photographed surface further out. Neighbouring tracks use the same parts.
import { BoxGeometry, BufferAttribute, BufferGeometry, CylinderGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshStandardNodeMaterial, Object3D, Quaternion, Vector3, type Material } from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { normalWorldGeometry, abs, attribute, cameraPosition, float, fract, max, min, mix, mx_noise_float, normalMap, positionLocal, positionWorld, smoothstep, texture, uv, vec2, vec3 } from 'three/tsl';
import { LANE_WIDTH } from '../core/config.ts';
import { Rng } from '../core/rng.ts';
import type { Surfaces } from '../render/surfaces.ts';
import type { StageData } from './data.ts';
import type { Pose, Track } from './track.ts';

/* eslint-disable @typescript-eslint/no-explicit-any -- TSL node types do not compose through helper functions */
type N = any;
type At = (s: number, right: number, up: number) => Pose;
const PITCH = 0.65, CHUNK = PITCH * 80, PATCH = PITCH * 4, GAUGE = 1.435 / 2 + 0.035, THIRD = 1.16, EDGE = LANE_WIDTH * 1.5 + 0.8;

/** A strip along a path. `profile` runs left to right as [right, up]; each flat keeps its own points so edges stay crisp. uv = metres across, metres along. */
function strip(at: At, a: number, b: number, profile: [number, number][], step: number): BufferGeometry {
  const n = Math.max(1, Math.round((b - a) / step)), pos: number[] = [], tex: number[] = [], idx: number[] = [], w = profile.length - 1; let across = 0;
  for (let j = 0; j < w; j++) {
    const p = profile[j]!, q = profile[j + 1]!, len = Math.hypot(q[0] - p[0], q[1] - p[1]), base = pos.length / 3;
    for (let i = 0; i <= n; i++) { const s = a + ((b - a) * i) / n, l = at(s, p[0], p[1]), r = at(s, q[0], q[1]); pos.push(l.x, l.y, l.z, r.x, r.y, r.z); tex.push(p[0], s, q[0], s); }
    for (let i = 0; i < n; i++) { const k = base + i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    across += len;
  }
  void across;
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(tex), 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const RAIL: [number, number][] = [[-0.07, -0.159], [-0.068, -0.15], [-0.012, -0.135], [-0.0095, -0.055], [-0.035, -0.043], [-0.0365, -0.012], [-0.028, -0.002], [-0.01, 0], [0.01, 0], [0.028, -0.002], [0.0365, -0.012], [0.035, -0.043], [0.0095, -0.055], [0.012, -0.135], [0.068, -0.15], [0.07, -0.159]];
const CONDUCTOR: [number, number][] = [[-0.06, -0.07], [-0.058, -0.055], [-0.02, -0.045], [-0.02, 0], [-0.036, 0.01], [-0.036, 0.055], [-0.03, 0.062], [0.03, 0.062], [0.036, 0.055], [0.036, 0.01], [0.02, 0], [0.02, -0.045], [0.058, -0.055], [0.06, -0.07]];
const shift = (p: [number, number][], x: number, y = 0): [number, number][] => p.map(([a, b]) => [a + x, b + y]);

/** Mark a piece with what it is made of: 0 body, 1 iron. */
const part = (g: BufferGeometry, kind: number): BufferGeometry => { const o = g.index ? g.toNonIndexed() : g, n = o.getAttribute('position').count; o.setAttribute('part', new BufferAttribute(new Float32Array(n).fill(kind), 1)); return o; };
/** A box with its long top edges worn off. */
function worn(w: number, h: number, l: number, bevel: number): BufferGeometry { const g = new BoxGeometry(w, h, l, 1, 2, 3), p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) { const y = p.getY(i), z = p.getZ(i); if (Math.abs(z) < l / 2 - 1e-4) p.setZ(i, Math.sign(z) * (l / 2 - bevel)); else if (Math.abs(y) < 1e-4) p.setY(i, h / 2 - bevel); else if (y > 0) p.setZ(i, Math.sign(z) * (l / 2 - bevel)); } g.computeVertexNormals(); return g; }
function sleeper(timber: boolean, fixings: boolean): BufferGeometry {
  const out = [part(timber ? worn(2.6, 0.13, 0.25, 0.012).translate(0, -0.065, 0) : worn(2.5, 0.2, 0.28, 0.045).translate(0, -0.1, 0), 0)];
  if (fixings) for (const side of [-1, 1]) {
    const x = side * GAUGE; out.push(part(new BoxGeometry(0.36, 0.018, 0.17).translate(x, 0.004, 0), 1));
    for (const k of [-1, 1]) { out.push(part(new BoxGeometry(0.05, 0.035, 0.12).translate(x + k * 0.095, 0.026, 0), 1), part(new CylinderGeometry(0.014, 0.014, 0.05, 6).translate(x + k * 0.14, 0.03, 0.04), 1), part(new CylinderGeometry(0.014, 0.014, 0.05, 6).translate(x + k * 0.14, 0.03, -0.04), 1)); }
  }
  const g = mergeGeometries(out); g.computeBoundingSphere(); return g;
}
/** Loose stones for four sleepers of all three lanes, kept off sleepers and rails. `centre` lets the shader shrink each stone away with distance. */
function stones(seed: number, perSquare: number): BufferGeometry {
  const rng = new Rng(seed), W = EDGE * 2 - 0.5, n = Math.round(W * PATCH * perSquare), shape = [0, 1, 2, 3].map((k) => { const g = new BoxGeometry(1.25, 1.1, 1.25).toNonIndexed(), p = g.getAttribute('position'), seen = new Map<string, number[]>(); for (let i = 0; i < p.count; i++) { const key = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(2)).join(); const j = seen.get(key) ?? [rng.range(0.75, 1.3), rng.range(0.6, 1), rng.range(0.75, 1.3), rng.range(-0.3, 0.3), rng.range(-0.3, 0.3)]; seen.set(key, j); p.setXYZ(i, p.getX(i) * j[0]! + j[3]!, p.getY(i) * j[1]!, p.getZ(i) * j[2]! + j[4]!); } void k; return p; });
  const pos: number[] = [], cen: number[] = [], shade: number[] = [], v = new Vector3(), q = new Quaternion(), c = new Vector3();
  for (let i = 0; i < n; i++) {
    const x = rng.range(-W / 2, W / 2), z = rng.range(0, PATCH), lane = Math.round(x / LANE_WIDTH), lx = x - Math.max(-1, Math.min(1, lane)) * LANE_WIDTH, r = rng.range(0.014, 0.027) * (rng.next() < 0.1 ? 1.4 : 1);
    const onSleeper = Math.abs(((z + PITCH / 2) % PITCH) - PITCH / 2) < 0.15 && Math.abs(lx) < 1.32, rail = Math.min(Math.abs(Math.abs(lx) - GAUGE), Math.abs(lx - THIRD)) < 0.1;
    if (rail || (onSleeper && rng.next() < 0.965)) continue;
    c.set(x, (onSleeper ? -0.145 : -0.2 + rng.range(-0.012, 0.016) + (Math.abs(lx) > 1.35 ? 0.018 : 0)) + r * 0.25, z); q.setFromAxisAngle(v.set(rng.range(-0.5, 0.5), 1, rng.range(-0.5, 0.5)).normalize(), rng.range(0, 6.28)); const g = shape[i % 4]!, tone = rng.next();
    for (let k = 0; k < g.count; k++) { v.fromBufferAttribute(g, k).multiplyScalar(r).applyQuaternion(q).add(c); pos.push(v.x, v.y, v.z); cen.push(c.x, c.y, c.z); shade.push(tone); }
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('centre', new BufferAttribute(new Float32Array(cen), 3)); g.setAttribute('shade', new BufferAttribute(new Float32Array(shade), 1)); g.computeVertexNormals(); return g;
}

/** Distance across to the nearest running rail of the three lanes, for rust and oil. */
const nearRail = (x: N): N => { const l = x.div(LANE_WIDTH).add(0.5).floor().clamp(-1, 1), lx = x.sub(l.mul(LANE_WIDTH)); return min(abs(abs(lx).sub(GAUGE)), abs(lx.sub(THIRD)).add(0.1)); };
const RUST = vec3(0.115, 0.062, 0.036);
function materials(s: Surfaces) {
  const p: N = uv(), w: N = positionWorld, rust: N = smoothstep(0.42, 0.02, nearRail(p.x)), wear: N = mx_noise_float(vec3(w.xz.mul(0.35), 2)), damp: N = smoothstep(0.05, 0.45, mx_noise_float(vec3(w.xz.mul(0.16), 7)));
  const ballast = new MeshStandardNodeMaterial(), g = s.gravel_stones, a: N = texture(g.diff, p.div(1.15)).rgb, b: N = texture(g.diff, vec2(p.x.mul(0.8).add(p.y.mul(0.6)), p.y.mul(0.8).sub(p.x.mul(0.6))).div(1.9)).rgb, h: N = texture(g.arm, p.div(1.15));
  const mixed: N = mix(mix(a, b, smoothstep(-0.2, 0.3, wear)), texture(g.diff, p.div(5.2)).rgb, smoothstep(10, 26, w.sub(cameraPosition).length()).mul(0.6)), gritty: N = mixed.mul(mix(vec3(1.6, 1.24, 0.92), vec3(1.5, 0.95, 0.64), rust.mul(0.75))).mul(h.b.mul(0.9).add(0.42));
  ballast.colorNode = gritty.mul(wear.mul(0.35).add(1)).mul(mix(float(1), float(0.62), damp)); ballast.roughnessNode = mix(float(1), float(0.72), damp.mul(0.8)); ballast.normalNode = normalMap(texture(g.nor, p.div(1.15)), vec2(1.6));

  const steel = new MeshStandardNodeMaterial(), top: N = smoothstep(0.027, 0.021, abs(attribute('crown', 'float'))), pit: N = mx_noise_float(vec3(p.x.mul(60), p.y.mul(3), 1)).mul(0.5).add(0.5), third: N = attribute('third', 'float');
  const rm = s.rusty_metal_04, rt: N = texture(rm.diff, vec2(p.x.mul(3), p.y.div(1.2))).rgb;
  steel.colorNode = mix(mix(RUST, rt, 0.35).mul(pit.mul(0.7).add(0.65)), mix(vec3(0.62, 0.61, 0.59), vec3(0.3, 0.27, 0.24), third), top); steel.metalnessNode = mix(float(0.15), mix(float(1), float(0.7), third), top); steel.roughnessNode = mix(float(0.82), mix(float(0.16), float(0.42), third).add(pit.mul(0.07)), top);

  const body: N = attribute('part', 'float'), l: N = positionLocal, wood = new MeshStandardNodeMaterial(), concrete = new MeshStandardNodeMaterial(), each: N = mx_noise_float(vec3(w.xz.mul(0.9), 4)), oil: N = smoothstep(0.32, 0.05, abs(abs(l.x).sub(GAUGE)));
  const grain: N = texture(s.weathered_planks.diff, vec2(l.z.div(1.6).add(w.x.mul(0.37)), l.x.div(1.7).add(w.z.mul(0.11)))).rgb, cast: N = texture(s.concrete_floor_worn_02.diff, w.xz.div(1.4)).rgb;
  const iron: N = mix(RUST, vec3(0.05, 0.043, 0.04), 0.35).mul(each.mul(0.6).add(1));
  wood.colorNode = mix(grain.mul(vec3(1.25, 1.12, 1.0)).mul(each.mul(0.5).add(1)).mul(mix(float(1), float(0.45), oil.mul(0.7))), iron, body); wood.roughnessNode = mix(mix(float(0.88), float(0.5), damp), float(0.7), body);
  concrete.colorNode = mix(cast.mul(vec3(1.5, 1.6, 1.75)).mul(each.mul(0.3).add(1)).mul(mix(vec3(1), vec3(0.62, 0.43, 0.32), oil.mul(0.75))), iron, body); concrete.roughnessNode = mix(mix(float(0.92), float(0.5), damp), float(0.7), body);

  // frost on the open sleepers, thickest at the ends, gone where trains drip oil and under the roof at Charing Cross
  const rime: N = smoothstep(0.6, 0.9, normalWorldGeometry.y).mul(float(1).sub(body)).mul(smoothstep(-0.35, 0.55, each.add(mx_noise_float(vec3(w.xz.mul(6), 5)).mul(0.7)))).mul(float(1).sub(oil.mul(0.8))).mul(smoothstep(0.35, 1.2, abs(l.x)).mul(0.5).add(0.5)).mul(smoothstep(150, 185, w.xz.length())).mul(0.42);
  for (const x of [wood, concrete]) x.colorNode = mix(x.colorNode as N, vec3(0.5, 0.54, 0.6), rime);

  const stone = new MeshStandardNodeMaterial({ flatShading: true }), centre: N = attribute('centre', 'vec3'), tone: N = attribute('shade', 'float'), away: N = positionWorld.sub(cameraPosition).length();
  stone.positionNode = positionLocal.sub(vec3(0, smoothstep(9.5, 16.5, away.add(tone.sub(0.5).mul(5))).mul(0.12), 0)); // stones sink away one by one, so there is no line where they stop
  stone.colorNode = mix(mix(vec3(0.105, 0.088, 0.07), vec3(0.25, 0.205, 0.155), tone), mix(vec3(0.1, 0.06, 0.04), vec3(0.2, 0.125, 0.085), tone), smoothstep(0.42, 0.02, nearRail(centre.x)).mul(0.75)).mul(mix(float(1), float(0.62), damp)); stone.roughnessNode = mix(float(0.92), float(0.35), damp.mul(0.7));

  const trough = new MeshStandardNodeMaterial(), lid: N = fract(p.y), gap: N = max(smoothstep(0.012, 0.004, lid), smoothstep(0.988, 0.996, lid));
  trough.colorNode = texture(s.concrete_floor_worn_02.diff, p.div(1.3)).rgb.mul(vec3(1.35, 1.45, 1.55)).mul(mx_noise_float(vec3(p.y.floor(), p.x.sign(), 3)).mul(0.35).add(1)).mul(float(1).sub(gap.mul(0.75))); trough.roughnessNode = mix(float(0.9), float(0.45), damp);
  const paving = new MeshStandardNodeMaterial(), q: N = w.xz.div(2.4), pv = s.precast_stone_paving; paving.colorNode = texture(pv.diff, q).rgb.mul(vec3(1.35, 1.5, 1.75)).mul(wear.mul(0.3).add(0.95)).mul(mix(float(1), float(0.6), damp)); paving.roughnessNode = mix(float(0.8), float(0.2), damp); paving.normalNode = normalMap(texture(pv.nor, q), vec2(0.8));
  const white = new MeshStandardNodeMaterial({ color: 0xa9a49a, roughness: 0.35 });
  return { ballast, steel, wood, concrete, stone, trough, paving, white };
}
/** Rail strip with the shader's own marks: distance from the centre of the running surface, and whether it is a third rail. */
function rail(at: At, a: number, b: number, x: number, third: boolean, step: number, drop = 0): BufferGeometry {
  const g = strip(at, a, b, shift(third ? CONDUCTOR : RAIL, x, drop), step), t = g.getAttribute('uv'), prof = shift(third ? CONDUCTOR : RAIL, x), n = t.count, crown = new Float32Array(n), kind = new Float32Array(n).fill(third ? 1 : 0), per = n / (prof.length - 1);
  for (let i = 0; i < n; i++) { const j = Math.floor(i / per), high = Math.min(prof[j]![1], prof[j + 1]![1]) > (third ? 0.05 : -0.0125); crown[i] = high ? (t.getX(i) - x) * (third ? 0.7 : 0.75) : 1; }
  g.setAttribute('crown', new BufferAttribute(crown, 1)); g.setAttribute('third', new BufferAttribute(kind, 1)); return g;
}

export interface Rails { group: Group; update(s: number): void }
/** `third`: which running lanes have a conductor rail. `bare`: neighbouring tracks without one. */
export interface RailOptions { third?: boolean | number[]; bare?: number[]; street?: boolean; /** Where the drawn road ends and the modelled ground takes over. */ streetTo?: number; concreteTo?: number }
export function buildRails(t: Track, d: Pick<StageData, 'toes' | 'side'>, surfaces: Surfaces, buffers: number, quality: string, ground: Material, { third = true, bare = [], street = true, streetTo = Infinity, concreteTo = 640 }: RailOptions = {}): Rails {
  const fed = (c: number): boolean => (Array.isArray(third) ? third.includes(Math.sign(c)) : third);
  const group = new Group(), m = materials(surfaces), o = new Object3D(), main: At = (s, r, u) => t.at(s, r, u), detail: { s: number; near: InstancedMesh; far: InstancedMesh }[] = [], reach: { s: number; far: number; o: Object3D }[] = [];
  const near = { wood: sleeper(true, true), concrete: sleeper(false, true) }, far = { wood: sleeper(true, false), concrete: sleeper(false, false) }, pot = new CylinderGeometry(0.05, 0.075, 0.13, 8).translate(0, -0.125, 0);
  const add = (g: BufferGeometry, mat: MeshStandardNodeMaterial, cast = false) => { const x = new Mesh(g, mat); x.receiveShadow = true; x.castShadow = cast; x.matrixAutoUpdate = false; group.add(x); return x; };
  const lay = (g: BufferGeometry, mat: MeshStandardNodeMaterial, at: At, a: number, n: number, rows: number[], step: number, up: number) => { const x = new InstancedMesh(g, mat, n * rows.length); for (let i = 0; i < n; i++) rows.forEach((r, k) => { const p = at(a + i * step, r, up); o.position.set(p.x, p.y, p.z); o.rotation.set(0, -p.heading, 0); o.updateMatrix(); x.setMatrixAt(i * rows.length + k, o.matrix); }); x.receiveShadow = true; x.computeBoundingSphere(); group.add(x); return x; };
  // the conductor rail stops where another track crosses it, and its ends dip so the train's shoe can ride back on
  const gaps = d.toes.filter((q) => q[1] > 0).map(([s, , way]) => [Math.min(s, s - way * 24), Math.max(s, s - way * 24)] as [number, number]), checks = d.toes.map(([s, side, way]) => [s - way * 15 - 2, side * (LANE_WIDTH - GAUGE + 0.1)] as [number, number]);
  const live = (a: number, b: number, out: [number, number][]): [number, number][] => { let q: [number, number][] = [[a, b]]; for (const [u, v] of out) q = q.flatMap(([x, y]) => (v <= x || u >= y ? [[x, y] as [number, number]] : ([[x, u], [v, y]] as [number, number][]).filter(([i, j]) => j - i > 1))); return q; };
  const ends = gaps.flat(), ramped = (at: At, u: number, v: number): At => (s, r, up) => { let k = 0; for (const e of [u, v]) if (ends.includes(e)) k = Math.max(k, 1 - Math.abs(s - e) / 2.6); return at(s, r, up - k * 0.09); };
  const lanes = [-LANE_WIDTH, 0, LANE_WIDTH], first = Math.ceil(t.start / CHUNK) * CHUNK;
  for (let a = first; a < t.end; a += CHUNK) {
    const b = Math.min(t.end, a + CHUNK), r = Math.min(b, buffers);
    if (r > a) {
      const had = group.children.length;
      add(strip(main, a, r, [[-EDGE - 0.6, -0.8], [-EDGE + 0.25, -0.22], [-LANE_WIDTH - 1.4, -0.2], [-LANE_WIDTH - 1.2, -0.225], [-LANE_WIDTH + 1.25, -0.225], [-LANE_WIDTH / 2, -0.195], [-1.25, -0.225], [1.25, -0.225], [LANE_WIDTH / 2, -0.195], [LANE_WIDTH - 1.25, -0.225], [LANE_WIDTH + 1.2, -0.225], [LANE_WIDTH + 1.4, -0.2], [EDGE - 0.25, -0.22], [EDGE + 0.6, -0.8]], 2.6), m.ballast);
      add(mergeGeometries([...lanes.flatMap((c) => [rail(main, a, r, c - GAUGE, false, 2.6), rail(main, a, r, c + GAUGE, false, 2.6), ...(fed(c) ? live(a, r, c > 0 ? gaps : []) : []).map(([u, v]) => rail(ramped(main, u, v), u, v, c + THIRD, true, 1.3))]), ...checks.filter(([s]) => s >= a && s < r).map(([s, x]) => rail(main, s, s + 4.2, x, false, 1.4))]), m.steel, false);
      for (const side of [-1, 1]) add(strip(main, a, r, ([[-0.19, -0.3], [-0.185, -0.1], [-0.17, -0.09], [0.17, -0.09], [0.185, -0.1], [0.19, -0.3]] as [number, number][]).map(([x, y]) => [x + side * (EDGE - 0.28), y]), 2.6), m.trough);
      const n = Math.floor((r - a) / PITCH + 1e-6), kind = a < concreteTo ? 'concrete' : 'wood';
      if (n > 0) { detail.push({ s: a, near: lay(near[kind], m[kind], main, a, n, lanes, PITCH, -0.168), far: lay(far[kind], m[kind], main, a, n, lanes, PITCH, -0.168) }); if (lanes.some(fed)) lay(pot, m.white, main, a, Math.floor(n / 4), lanes.filter(fed).map((c) => c + THIRD), PITCH * 4, 0); }
      group.children.slice(had).forEach((c, i) => { if (!detail.some((q) => q.near === c || q.far === c)) reach.push({ s: a, far: i < 2 ? 900 : i < 4 ? 260 : 90, o: c }); });
    }
    const over = Math.min(b, streetTo); if (street && over > Math.max(a, buffers)) { const g = strip(main, Math.max(a, buffers), over, [[-EDGE - 1.5, -0.04], [-2, -0.02], [2, -0.02], [EDGE + 1.5, -0.04]], 2), n = g.getAttribute('position').count, look = new Float32Array(n * 4); for (let i = 0; i < n; i++) look.set([12 / 255, 0.36, 0.36, 0.37], i * 4); g.setAttribute('look', new BufferAttribute(look, 4)); g.setAttribute('wall', new BufferAttribute(new Float32Array(n * 4), 4)); const o = new Mesh(g, ground); o.receiveShadow = true; group.add(o); }
  }
  // neighbouring tracks, cut into runs of about 100 m so far ones can be skipped
  const heads = d.toes.map(([s, side, way]) => t.at(s - way * 16, side * 4.8)), joins = (p: Pose): boolean => heads.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 24);
  const sides: { x: number; z: number; r: number; o: (Mesh | InstancedMesh)[] }[] = [], fine: BufferGeometry[] = [];
  for (const [track, f] of d.side.entries()) for (let k = 0; k < f.length / 3 - 1; k += 8) {
    const c = f.slice(k * 3, (k + 9) * 3), n = c.length / 3, L = [0]; if (n < 2) continue; for (let i = 1; i < n; i++) L.push(L[i - 1]! + Math.hypot(c[i * 3]! - c[i * 3 - 3]!, c[i * 3 + 2]! - c[i * 3 - 1]!));
    const total = L[n - 1]!; if (total < 3) continue; let i = 0;
    const at: At = (s, r, u) => { while (i > 0 && L[i]! > s) i--; while (i < n - 2 && L[i + 1]! < s) i++; const q = Math.min(1, Math.max(0, (s - L[i]!) / (L[i + 1]! - L[i]! || 1))), A = i * 3, h = Math.atan2(c[A + 3]! - c[A]!, -(c[A + 5]! - c[A + 2]!)); return { x: c[A]! + (c[A + 3]! - c[A]!) * q + Math.cos(h) * r, y: c[A + 1]! + (c[A + 4]! - c[A + 1]!) * q + u, z: c[A + 2]! + (c[A + 5]! - c[A + 2]!) * q + Math.sin(h) * r, heading: h }; };
    const rails = add(mergeGeometries([rail(at, 0, total, -GAUGE, false, 6), rail(at, 0, total, GAUGE, false, 6), ...(bare.includes(track) || joins(at(total / 2, 0, 0)) ? [] : [rail(at, 0, total, THIRD, true, 6)])]), m.steel), bed = add(strip(at, 0, total, [[-1.9, -0.42], [-1.45, -0.21], [1.45, -0.21], [1.9, -0.42]], 6), m.ballast);
    const s = at(total / 2, 0, 0), ties = lay(far.wood, m.wood, at, 0.3, Math.max(1, Math.floor((total - 0.3) / PITCH)), [0], PITCH, -0.168); sides.push({ x: s.x, z: s.z, r: total / 2, o: [rails, bed, ties] });
  }
  void fine;
  // loose stones follow the runner, one patch per four sleepers, in two mirrored layouts
  const ahead = quality === 'high' ? 10 : quality === 'medium' ? 5 : 0, loose = ahead ? [new InstancedMesh(stones(5, quality === 'high' ? 420 : 200), m.stone, 6), new InstancedMesh(stones(9, quality === 'high' ? 420 : 200), m.stone, 6)] : [];
  for (const x of loose) { x.receiveShadow = true; x.frustumCulled = false; group.add(x); }
  const M = new Matrix4(); let done = NaN;
  return { group, update(s) {
    for (const c of reach) c.o.visible = c.s - s < c.far && c.s + CHUNK - s > -40;
    for (const c of detail) { const mid = c.s - s, on = mid < 330 && mid + CHUNK > -30, close = mid < 40 && mid + CHUNK > -12; c.near.visible = on && close; c.far.visible = on && !close; }
    const here = t.at(s); for (const c of sides) { const k = Math.hypot(c.x - here.x, c.z - here.z) - c.r, on = k < 330; c.o[0]!.visible = c.o[1]!.visible = on; c.o[2]!.visible = k < 120; }
    const k0 = Math.floor((s - 7 - first) / PATCH); if (!ahead || k0 === done) return; done = k0; const n = [0, 0];
    for (let k = k0; k < k0 + ahead; k++) { const a = first + k * PATCH; if (a + PATCH > buffers) continue; const which = ((k % 2) + 2) % 2, p = t.at(a + PATCH / 2, 0, 0), q = t.at(a, 0, 0); void p; const h = t.at(a + PATCH / 2).heading; M.makeRotationY(-h + Math.PI); M.setPosition(q.x, q.y, q.z); if (n[which]! < 6) loose[which]!.setMatrixAt(n[which]!++, M); }
    loose.forEach((x, i) => { x.count = n[i]!; x.instanceMatrix.needsUpdate = true; });
  } };
}
