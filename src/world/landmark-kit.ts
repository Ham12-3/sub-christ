// Shape and paint tools for the hand-built landmarks: faces that always point outwards, tubes, slabs, and two extra materials.
import { BufferAttribute, BufferGeometry, DoubleSide, MeshBasicNodeMaterial, MeshStandardNodeMaterial, ShapeUtils, Vector2, Vector3 } from 'three/webgpu';
import { abs, attribute, cameraPosition, cross, dot, float, floor, fract, fwidth, max, mix, mx_noise_float, mx_worley_noise_float, normalize, normalWorldGeometry, positionWorld, smoothstep, transformNormalToView, varying, vec3 } from 'three/tsl';

export type P3 = [number, number, number];
/** Metres along the wall and metres up it at each corner, plus the wall's full length and height: what the building material needs to place windows. */
export interface Wall { uv: [number, number][]; w: number; h: number }
const K = 65535 / 50;

/** Collects faces. `style` is a surface style of the building material; `at` moves everything that follows. */
export class Kit {
  private readonly pos: number[] = []; private readonly look: number[] = []; private readonly wall: number[] = []; private readonly index: number[] = [];
  /** Coloured light falling on what is drawn next (red, green, blue): only read by washMaterial. */
  wash: P3 = [0, 0, 0];
  style: number; seed = 0; at: (p: P3) => P3 = (p) => p;
  constructor(style: number) { this.style = style; }
  get triangles(): number { return this.index.length / 3; }

  private point(p: P3, c: number, u: number, v: number, w: number, h: number): number {
    const q = this.at(p), i = this.pos.length / 3;
    this.pos.push(...q); this.look.push((this.style + 16 * this.seed) / 255, (c >> 16) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255); this.wall.push(u / K, w / K, (v + 10) / K, h / K); return i;
  }
  /** A flat face through three or four corners. It is turned to face away from `from`. */
  face(pts: P3[], c: number, from?: P3, wall?: Wall): this {
    const q = pts.map((p) => this.at(p)), n = new Vector3(), a = new Vector3(...q[0]!);
    for (let i = 1; i + 1 < q.length; i++) n.add(new Vector3(...q[i]!).sub(a).cross(new Vector3(...q[i + 1]!).sub(a)));
    const mid = q.reduce((s, p) => s.add(new Vector3(...p)), new Vector3()).divideScalar(q.length), flip = from ? n.dot(mid.sub(new Vector3(...this.at(from)))) < 0 : false;
    const id = pts.map((p, i) => this.point(p, c, wall?.uv[i]![0] ?? this.wash[0], wall?.uv[i]![1] ?? -10, wall?.w ?? this.wash[1], wall?.h ?? this.wash[2]));
    for (let i = 1; i + 1 < id.length; i++) if (flip) this.index.push(id[0]!, id[i + 1]!, id[i]!); else this.index.push(id[0]!, id[i]!, id[i + 1]!);
    return this;
  }
  /** Box from its centre and three half-size directions. `skip` leaves out faces by number: +a -a +b -b +c -c. */
  block(o: P3, a: P3, b: P3, d: P3, c: number, skip = ''): this {
    const v = (i: number, j: number, k: number): P3 => [0, 1, 2].map((m) => o[m]! + a[m]! * i + b[m]! * j + d[m]! * k) as P3;
    const f: P3[][] = [[v(1, -1, -1), v(1, 1, -1), v(1, 1, 1), v(1, -1, 1)], [v(-1, -1, -1), v(-1, 1, -1), v(-1, 1, 1), v(-1, -1, 1)], [v(-1, 1, -1), v(1, 1, -1), v(1, 1, 1), v(-1, 1, 1)], [v(-1, -1, -1), v(1, -1, -1), v(1, -1, 1), v(-1, -1, 1)], [v(-1, -1, 1), v(1, -1, 1), v(1, 1, 1), v(-1, 1, 1)], [v(-1, -1, -1), v(1, -1, -1), v(1, 1, -1), v(-1, 1, -1)]];
    f.forEach((q, i) => { if (!skip.includes(String(i))) this.face(q, c, o); }); return this;
  }
  /** Upright box: size, then centre. */
  box(w: number, h: number, l: number, x: number, y: number, z: number, c: number, skip = ''): this { return this.block([x, y, z], [w / 2, 0, 0], [0, h / 2, 0], [0, 0, l / 2], c, skip); }
  /** Flat bar between two points: `wide` lies in the direction nearest `side`, `thick` across it. */
  bar(p: P3, q: P3, wide: number, thick: number, c: number, side: P3 = [0, 1, 0], caps = false): this {
    const A = new Vector3(...p), B = new Vector3(...q), d = B.clone().sub(A), n = d.clone().normalize(); if (Math.abs(n.dot(new Vector3(...side))) > 0.999) side = [1, 0, 0]; const s = new Vector3(...side).addScaledVector(n, -new Vector3(...side).dot(n)).normalize(), t = new Vector3().crossVectors(n, s), m = A.add(B).multiplyScalar(0.5);
    return this.block(m.toArray() as P3, s.multiplyScalar(wide / 2).toArray() as P3, d.multiplyScalar(0.5).toArray() as P3, t.multiplyScalar(thick / 2).toArray() as P3, c, caps ? '' : '23');
  }
  /** Round tube or cone, smooth sided. */
  tube(p: P3, q: P3, r0: number, r1: number, n: number, c: number, caps = false, turn = 0): this {
    const A = new Vector3(...p), B = new Vector3(...q), d = B.clone().sub(A).normalize(), s = Math.abs(d.y) > 0.9 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0); s.addScaledVector(d, -s.dot(d)).normalize(); const t = new Vector3().crossVectors(d, s), ring = (o: Vector3, r: number): number[] => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 + turn; return this.point(o.clone().addScaledVector(s, Math.cos(a) * r).addScaledVector(t, Math.sin(a) * r).toArray() as P3, c, this.wash[0], -10, this.wash[1], this.wash[2]); });
    const a = ring(A, r0), b = ring(B, r1); for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.index.push(a[i]!, a[j]!, b[j]!, a[i]!, b[j]!, b[i]!); }
    if (caps) for (const [o, r, k] of [[A, r0, -1], [B, r1, 1]] as const) if (r > 0.01) { const e = ring(o, r); for (let i = 1; i + 1 < n; i++) if (k > 0) this.index.push(e[0]!, e[i]!, e[i + 1]!); else this.index.push(e[0]!, e[i + 1]!, e[i]!); }
    return this;
  }
  /** Upright wall over a ground outline (x, z), with a flat top. `windows` gives the wall lengths to the material so it draws them. */
  prism(ring: [number, number][], y0: number, y1: number, c: number, o: { windows?: boolean; ground?: number; top?: number | null; bottom?: boolean } = {}): this {
    const mx = ring.reduce((s, p) => s + p[0], 0) / ring.length, mz = ring.reduce((s, p) => s + p[1], 0) / ring.length, g = o.ground ?? y0, h = y1 - g;
    ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length]!, w = Math.hypot(q[0] - p[0], q[1] - p[1]); this.face([[p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]]], c, [mx, (y0 + y1) / 2, mz], o.windows ? { uv: [[0, y0 - g], [w, y0 - g], [w, h], [0, h]], w, h } : undefined); });
    if (o.top !== null) this.face(ring.map((p) => [p[0], y1, p[1]]), o.top ?? c, [mx, y0 - 50, mz]);
    if (o.bottom) this.face(ring.map((p) => [p[0], y0, p[1]]), c, [mx, y1 + 50, mz]);
    return this;
  }
  build(): BufferGeometry {
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3)); g.setAttribute('look', new BufferAttribute(new Float32Array(this.look), 4)); g.setAttribute('wall', new BufferAttribute(new Float32Array(this.wall), 4)); g.setIndex(this.index); g.computeVertexNormals(); g.computeBoundingSphere(); return g;
  }
}

/* eslint-disable @typescript-eslint/no-explicit-any -- TSL node types do not compose through helper functions */
type N = any;
/** Light painted into a Kit's colours: `day` strength in daylight, `dusk` when the lamps are on. */
export function glowMaterial(lamps: { value: number }, day: number, dusk: number): MeshBasicNodeMaterial {
  const m = new MeshBasicNodeMaterial(), look: N = attribute('look', 'vec4'); m.colorNode = vec3(look.y, look.z, look.w).pow(2.2).mul(mix(float(day), float(dusk), lamps as N)); return m;
}
/** Smooth pale stone or metal under coloured floodlight: the light comes from `Kit.wash` and rises as the lamps do. */
export function washMaterial(lamps: { value: number }, blocks: boolean): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial({ side: DoubleSide }), look: N = varying(attribute('look', 'vec4')), wall: N = varying(attribute('wall', 'vec4').mul(K)), p: N = positionWorld, n: N = normalize(normalWorldGeometry), paint: N = vec3(look.y, look.z, look.w).pow(2.2);
  // cut stone in 1.2 x 0.8 m slabs, each a slightly different grey, with dark open joints and rain streaks below them
  const T: N = normalize(cross(n, vec3(0, 1, 0)).add(vec3(0.00001, 0, 0))), u: N = dot(p, T).div(1.2), v: N = p.y.div(0.8), fw: N = max(fwidth(u).mul(1.2), fwidth(v).mul(0.8)).max(0.001), e: N = fract(u).min(float(1).sub(fract(u))).mul(1.2).min(fract(v).min(float(1).sub(fract(v))).mul(0.8)), id: N = fract(dot(vec3(floor(u), floor(v), 1), vec3(12.9898, 78.233, 37.719)).sin().mul(43758.5453));
  const upright: N = smoothstep(0.75, 0.4, abs(n.y)), joint: N = blocks ? smoothstep(float(0.03).add(fw), float(0.012), e).mul(smoothstep(0.5, 0.06, fw).mul(0.9).add(0.04)).mul(upright) : float(0), slab: N = blocks ? id.sub(0.5).mul(0.2).mul(upright).mul(smoothstep(0.6, 0.15, fw)) : float(0);
  const dirt: N = mx_noise_float(vec3(p.x.mul(0.7), p.y.mul(0.13), p.z.mul(0.7))).mul(0.2).add(mx_noise_float(p.mul(2.3)).mul(0.07)).add(0.96).add(slab), body: N = paint.mul(dirt).mul(float(1).sub(joint.mul(0.42)));
  m.colorNode = body; m.roughnessNode = float(0.78); m.metalnessNode = float(0);
  m.emissiveNode = vec3(wall.x, wall.y, wall.w).mul(body).mul(mix(float(0.2), float(1), lamps as N)); return m;
}
/** Old painted iron. Rows of rivets come from `wall` (metres along and across a plate, plate width, rivet pitch); rust gathers at edges and below rivets. */
export function ironMaterial(): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial({ side: DoubleSide }), look: N = varying(attribute('look', 'vec4')), wall: N = varying(attribute('wall', 'vec4').mul(K)), paint: N = vec3(look.y, look.z, look.w).pow(2.2), n: N = normalize(normalWorldGeometry), p: N = positionWorld;
  const u: N = wall.x, v: N = wall.z.sub(10), W: N = wall.y, pitch: N = max(wall.w, 0.05), on: N = smoothstep(0.02, 0.05, W), dist: N = cameraPosition.sub(p).length();
  // two rows of round heads, one near each edge of the plate
  const edge: N = v.min(W.sub(v)), ru: N = fract(u.div(pitch)).sub(0.5).mul(pitch), rv: N = edge.sub(0.085), r: N = ru.mul(ru).add(rv.mul(rv)).sqrt(), soft: N = max(fwidth(u), fwidth(v)).max(0.002), head: N = smoothstep(float(0.023).add(soft), float(0.018).sub(soft.mul(0.3)), r).mul(on).mul(smoothstep(0.05, 0.02, soft));
  const T: N = normalize(cross(n, vec3(0, 1, 0)).add(vec3(0.00001, 0, 0))), dir: N = vec3(T.mul(ru)).add(vec3(0, 1, 0).mul(v.sub(W.mul(0.5)).sign().negate().mul(rv).negate())).div(r.max(0.004));
  const big: N = mx_noise_float(p.mul(0.55)), fine: N = mx_noise_float(p.mul(4.3)), run: N = mx_noise_float(vec3(p.x.mul(6), p.y.mul(0.7), p.z.mul(6)));
  const lip: N = smoothstep(0.05, 0.0, edge).mul(on), rust: N = smoothstep(0.42, 0.75, fine.mul(0.45).add(big.mul(0.5)).add(run.mul(0.4)).add(lip.mul(0.35)).add(0.12)), dirt: N = float(1).add(big.mul(0.2)).add(run.mul(0.16)).sub(lip.mul(0.12));
  const ring: N = smoothstep(0.04, 0.025, r).mul(float(1).sub(head)).mul(on).mul(smoothstep(0.05, 0.02, soft));
  m.colorNode = mix(paint.mul(dirt.clamp(0.5, 1.3)), mix(vec3(0.11, 0.042, 0.02), vec3(0.2, 0.085, 0.035), fine.mul(0.5).add(0.5)), rust.mul(0.85)).mul(float(1).sub(ring.mul(0.4))).mul(head.mul(0.12).add(1));
  m.roughnessNode = mix(float(0.52), float(0.92), rust).add(fine.mul(0.06)); m.metalnessNode = float(0);
  m.normalNode = transformNormalToView(normalize(n.add(dir.mul(head).mul(smoothstep(0.004, 0.02, r)).mul(0.75)).add(vec3(fine, big, run).mul(0.03).mul(smoothstep(60, 10, dist)))));
  return m;
}
/** Medieval walling. Style 1: rough coursed ragstone. Style 2: knapped flint in pale mortar. Style 3: squared pale ashlar with worn joints. */
export function rubbleMaterial(): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial({ side: DoubleSide }), look: N = varying(attribute('look', 'vec4')), style: N = floor(look.x.mul(255).add(0.5)).mod(16), paint: N = vec3(look.y, look.z, look.w).pow(2.2), n: N = normalize(normalWorldGeometry), p: N = positionWorld;
  const T: N = normalize(cross(n, vec3(0, 1, 0)).add(vec3(0.00001, 0, 0))), u: N = dot(p, T), v: N = p.y, is = (k: number): N => smoothstep(0.5, 0.4, abs(style.sub(k)));
  const hash = (a: N, b: N): N => fract(dot(vec3(a, b, 1), vec3(12.9898, 78.233, 37.719)).sin().mul(43758.5453));
  const fw: N = max(fwidth(u), fwidth(v)).max(0.001), course = (w: number, h: number, gap: number): [N, N] => { const wob = mx_noise_float(vec3(u.mul(1.3), v.mul(1.3), 2)).mul(0.05), row = floor(v.add(wob).div(h)), x = u.div(w).add(row.mul(0.37)).add(hash(row, float(3)).mul(0.5)), id = hash(floor(x), row), a = fract(x).mul(w), b = fract(v.add(wob).div(h)).mul(h), e = a.min(float(w).sub(a)).min(b).min(float(h).sub(b)); return [id, smoothstep(float(gap).add(fw), float(gap * 0.4), e).mul(smoothstep(h * 0.7, h * 0.2, fw))]; };
  const [rid, rgap] = course(0.66, 0.29, 0.02), [aid, agap] = course(0.98, 0.42, 0.012);
  const cell: N = mx_worley_noise_float(vec3(u.mul(9), v.mul(9), 1)), flint: N = smoothstep(0.62, 0.3, cell), near: N = smoothstep(0.09, 0.02, fw), pebble: N = hash(floor(u.mul(9)), floor(v.mul(9)));
  const soot: N = mx_noise_float(vec3(u.mul(0.35), v.mul(0.12), 5)).mul(0.24).add(mx_noise_float(vec3(u.mul(1.6), v.mul(0.25), 8)).mul(0.16)), honey: N = mx_noise_float(vec3(u.mul(0.5), v.mul(0.5), 11)).mul(0.5).add(0.5);
  const rag: N = paint.mul(rid.mul(0.42).add(0.78)).mul(mix(vec3(1), vec3(1.12, 0.98, 0.78), honey.mul(rid))).mul(float(1).sub(rgap.mul(0.42))), knap: N = mix(vec3(0.27, 0.24, 0.2), mix(vec3(0.035, 0.038, 0.045), vec3(0.16, 0.15, 0.14), pebble.mul(pebble)), mix(float(0.72), flint, near)), ash: N = paint.mul(aid.mul(0.24).add(0.88)).mul(float(1).sub(agap.mul(0.34)));
  m.colorNode = rag.mul(is(1)).add(knap.mul(is(2))).add(ash.mul(is(3))).mul(float(1).add(soot)).clamp(0, 1);
  m.roughnessNode = mix(float(0.93), float(0.5), is(2).mul(flint).mul(near)); m.metalnessNode = float(0);
  const bx: N = rid.sub(0.5).mul(is(1)).mul(0.16).add(cell.sub(0.5).mul(is(2)).mul(near).mul(0.35)), by: N = hash(rid, float(7)).sub(0.5).mul(is(1)).mul(0.16);
  m.normalNode = transformNormalToView(normalize(n.add(T.mul(bx)).add(vec3(0, 1, 0).mul(by))));
  return m;
}
/* eslint-enable */

/** An opening cut into a wall: a rectangle, a round-headed arch, a pointed arch or a circle. x is its middle, y its foot. */
export interface Hole { kind: 'rect' | 'round' | 'point' | 'disc'; x: number; y: number; w: number; h: number }
export function outline(o: Hole, grow = 0, n = 6): [number, number][] {
  const w = o.w / 2 + grow, x = o.x, y0 = o.y - (o.kind === 'disc' ? 0 : grow), top = o.y + o.h + grow;
  if (o.kind === 'disc') return Array.from({ length: n * 3 }, (_, i) => { const a = (i / (n * 3)) * Math.PI * 2; return [x + Math.cos(a) * w, o.y + o.h / 2 + Math.sin(a) * w]; });
  if (o.kind === 'rect') return [[x - w, y0], [x + w, y0], [x + w, top], [x - w, top]];
  const out: [number, number][] = [[x - w, y0], [x + w, y0]];
  if (o.kind === 'round') for (let i = 0; i <= n * 2; i++) { const a = (i / (n * 2)) * Math.PI; out.push([x + Math.cos(a) * w, top - w + Math.sin(a) * w]); }
  else { const r = 2 * w, s = top - Math.sqrt(3) * w; for (let i = 0; i <= n; i++) { const a = (i / n) * (Math.PI / 3); out.push([x - w + Math.cos(a) * r, s + Math.sin(a) * r]); } for (let i = n - 1; i >= 0; i--) { const a = (i / n) * (Math.PI / 3); out.push([x + w - Math.cos(a) * r, s + Math.sin(a) * r]); } }
  return out;
}
/** A wall plane: `o` is its lower left corner seen from outside, `u` along it, `n` out of it. Turns (along, up, out) into a place. */
export const plane = (o: P3, u: [number, number], n: [number, number]) => (x: number, y: number, z = 0): P3 => [o[0] + u[0] * x + n[0] * z, o[1] + y, o[2] + u[1] * x + n[1] * z];
export type Plane = ReturnType<typeof plane>;
/** A wall of any outline with real holes in it. Each hole gets its side faces and a back pane `deep` metres in, drawn into `pane`. */
export function pierced(k: Kit, f: Plane, shape: [number, number][], holes: Hole[], c: number, deep: number, reveal: number, pane?: { k: Kit; c: number | ((h: Hole, i: number) => number) }): void {
  const v = (p: [number, number][]) => p.map((q) => new Vector2(q[0], q[1])), rings = holes.map((h) => outline(h)), all = [...shape, ...rings.flat()], inside: P3 = f(shape.reduce((s, p) => s + p[0], 0) / shape.length, shape.reduce((s, p) => s + p[1], 0) / shape.length, -5);
  for (const t of ShapeUtils.triangulateShape(v(shape), rings.map(v))) k.face(t.map((i) => f(...all[i]!)), c, inside);
  holes.forEach((h, i) => { const r = rings[i]!, mx = h.x, my = h.y + h.h / 2; r.forEach((p, j) => { const q = r[(j + 1) % r.length]!, m: P3 = f(p[0] + (p[0] - mx) * 2, p[1] + (p[1] - my) * 2, -deep / 2); k.face([f(...p), f(...q), f(...q, -deep), f(...p, -deep)], reveal, m); }); if (pane) pane.k.face(r.map((p) => f(...p, -deep)), typeof pane.c === 'function' ? pane.c(h, i) : pane.c, inside); });
}
