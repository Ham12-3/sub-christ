// Underground light and surfaces. Lamps repeat at a fixed spacing, so their light on every wall is worked out in the shader instead of with hundreds of real lamps.
// Positions here are measured in the tunnel's own frame: right of the track, up from the rails, metres along.
import { BufferAttribute, BufferGeometry, DoubleSide, InstancedMesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, Object3D, PlaneGeometry, Vector3, type DirectionalLight } from 'three/webgpu';
import { abs, attribute, cameraPosition, faceDirection, dot, exp, float, Fn, floor, fract, fwidth, lights, max, mix, mx_noise_float, normalGeometry, normalize, positionGeometry, positionWorld, reflect, smoothstep, texture, uniform, uv, varying, vec2, vec3 } from 'three/tsl';
import type { Surfaces } from '../render/surfaces.ts';
import type { Pose } from './track.ts';

/* eslint-disable @typescript-eslint/no-explicit-any -- TSL node types do not compose through helper functions */
export type N = any;
export type At = (s: number, right: number, up: number) => Pose;
export type P2 = [number, number];
export interface Lamp { r: number; u: number; every: number; power: number; color?: [number, number, number]; at?: number }

/** Stretches open to the sky, as [west, east] in x. The lines always run west, so x is enough to tell. */
export type Open = [number, number][];
/** Daylight left at a point: 1 under the sky, fading within a few metres of a tunnel mouth. */
export const daylight = (open: Open, reach = 9): N => { const x: N = positionWorld.x; let day: N = float(0); for (const [w, e] of open) day = max(day, exp(max(max(float(w).sub(x), x.sub(e)), 0).negate().div(reach))); return day; };

/** Headlights of the train that follows the runner: how far along it is, and how bright. */
export const follower = { s: uniform(0) as unknown as { value: number }, power: uniform(0) as unknown as { value: number } };

export function lampLight(p: N, n: N, lamps: Lamp[], chase = false): N {
  let sum: N = vec3(0);
  for (const l of lamps) for (const k of [-1, 0, 1, 2]) {
    const cell: N = floor(p.z.sub(l.at ?? 0).div(l.every)).add(k), d: N = vec3(float(l.r).sub(p.x), float(l.u).sub(p.y), cell.mul(l.every).add(l.at ?? 0).sub(p.z)), q: N = dot(d, d);
    sum = sum.add(vec3(...(l.color ?? [1, 0.95, 0.88])).mul(dot(n, d).div(q.sqrt()).mul(0.85).add(0.15).max(0)).mul(l.power).div(q.add(0.3)));
  }
  if (chase) { const d: N = vec3(p.x.negate(), float(1.6).sub(p.y), (follower.s as N).sub(p.z)), q: N = dot(d, d); sum = sum.add(vec3(1, 0.93, 0.8).mul(dot(n, d).div(q.sqrt()).add(0.05).max(0)).mul(follower.power as N).div(q.mul(0.02).add(8))); }
  return sum;
}
/** Round ceiling lamps seen in a polished surface. `h` is the heading of the straight stretch they hang in. */
export function mirrored(p: N, n: N, h: number, lamps: Lamp[], radius: number, blur: N): N {
  const R = vec3(Math.cos(h), 0, Math.sin(h)), F = vec3(Math.sin(h), 0, -Math.cos(h)), e: N = normalize(positionWorld.sub(cameraPosition)), v: N = vec3(dot(e, R), e.y, dot(e, F)), r: N = reflect(v, n), t: N = float(lamps[0]!.u).sub(p.y).div(r.y.max(0.02)), q: N = p.add(r.mul(t)); let sum: N = float(0);
  for (const l of lamps) { const z: N = fract(q.z.sub(l.at ?? 0).div(l.every).add(0.5)).sub(0.5).mul(l.every), d: N = vec2(q.x.sub(l.r), z).length(), w: N = blur.mul(t.mul(0.06).add(0.4)); sum = sum.add(smoothstep(float(radius).add(w), float(radius).sub(w).max(0), d)); }
  return sum.mul(smoothstep(0.02, 0.2, r.y)).mul(smoothstep(60, 20, t)).mul(float(1).sub(dot(v, n).abs()).pow(4).mul(0.8).add(0.045));
}

/** A long straight room, for working out what a polished floor in it shows. Colours are the brightness of the surface once lit. */
export interface Room { left: number; right: number; height: number; roof: N; wall: (y: N, z: N) => N; tubes?: { r: number; u: number; half: number; color: N }[]; posts?: { r: number; every: number; at: number; radius: number; tone: (y: N) => N }[] }
/** What a polished floor reflects: walls, ceiling, lamp lines and columns, each found by following the ray. Softer the further it travels. */
export function polished(p: N, h: number, room: Room, soft: number, ripple: number, graze: number): N {
  const R = vec3(Math.cos(h), 0, Math.sin(h)), F = vec3(Math.sin(h), 0, -Math.cos(h)), e: N = normalize(positionWorld.sub(cameraPosition)), v: N = vec3(dot(e, R), e.y, dot(e, F)), px: N = fwidth(p.z), calm: N = smoothstep(0.3, 0.02, px);
  const n: N = normalize((vec3 as N)(mx_noise_float(vec3(p.x.mul(2.4), p.z.mul(1.7), 1)).mul(ripple).mul(calm), 1, mx_noise_float(vec3(p.x.mul(2.4), p.z.mul(1.7), 2)).mul(ripple).mul(calm))), d: N = reflect(v, n), dx: N = max(abs(d.x), 1e-4).mul(d.x.sign().add(0.5).sign()), dy: N = max(d.y, 0.01);
  const tw: N = mix(float(room.left), float(room.right), d.x.sign().mul(0.5).add(0.5)).sub(p.x).div(dx), tc: N = float(room.height).div(dy), yw: N = tw.mul(dy), blur: N = tw.mul(soft).add(0.02).min(0.6); let c: N = (mix as N)(room.wall(yw, p.z.add(d.z.mul(tw))), room.roof, smoothstep(float(room.height).sub(blur), float(room.height).add(blur.mul(0.3)), yw));
  for (const l of room.tubes ?? []) { const t: N = float(l.u).div(dy), b: N = t.mul(soft).add(0.03), x: N = abs(p.x.add(dx.mul(t)).sub(l.r)); c = c.add(l.color.mul(smoothstep(b.add(l.half), 0, x)).mul(float(l.half).div(b.add(l.half))).mul(smoothstep(0, 0.5, tc.sub(t).add(0.5)))); }
  for (const q of room.posts ?? []) { const t: N = float(q.r).sub(p.x).div(dx), z: N = p.z.add(d.z.mul(t)), off: N = abs(fract(z.sub(q.at).div(q.every).add(0.5)).sub(0.5)).mul(q.every).mul(abs(dx)).div(vec2(d.x, d.z).length()), b: N = t.mul(soft).add(0.015); c = mix(c, q.tone(t.mul(dy)), smoothstep(float(q.radius).add(b), float(q.radius).sub(b).max(0), off).mul(smoothstep(0, 0.01, t)).mul(smoothstep(room.height + 0.1, room.height, t.mul(dy))).mul(smoothstep(60, 25, t))); }
  return (c as N).mul(float(1).sub(dot(v, n).abs()).pow(5).mul(graze).add(0.045));
}

/** A cross-section swept along the line. `inside` is a point the surface faces. The section may change along the way. */
export function sweep(at: At, a: number, b: number, step: number, section: P2[] | ((s: number) => P2[]), inside: P2, smooth = false): BufferGeometry {
  const f = typeof section === 'function' ? section : () => section, m = Math.max(1, Math.round((b - a) / step)), pos: number[] = [], nor: number[] = [], sect: number[] = [], sn: number[] = [], idx: number[] = [], w = f(a).length - 1;
  const face = (p: P2, q: P2): P2 => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; let n: P2 = [-(q[1] - p[1]) / l, (q[0] - p[0]) / l]; if (n[0] * (inside[0] - p[0]) + n[1] * (inside[1] - p[1]) < 0) n = [-n[0], -n[1]]; return n; };
  for (let j = 0; j < w; j++) { const base = pos.length / 3;
    for (let i = 0; i <= m; i++) {
      const s = a + ((b - a) * i) / m, S = f(s), h = at(s, 0, 0).heading, mid = face(S[j]!, S[j + 1]!); let arc = 0; for (let k = 0; k < j; k++) arc += Math.hypot(S[k + 1]![0] - S[k]![0], S[k + 1]![1] - S[k]![1]);
      for (const e of [0, 1]) { const p = S[j + e]!, o = e ? (j + 2 <= w ? face(S[j + 1]!, S[j + 2]!) : null) : j ? face(S[j - 1]!, S[j]!) : null, n: P2 = smooth && o && o[0] * mid[0] + o[1] * mid[1] > 0.8 ? [(o[0] + mid[0]) / 2, (o[1] + mid[1]) / 2] : mid, q = at(s, p[0], p[1]);
        pos.push(q.x, q.y, q.z); nor.push(Math.cos(h) * n[0], n[1], Math.sin(h) * n[0]); sect.push(p[0], p[1], s, arc + (e ? Math.hypot(S[j + 1]![0] - S[j]![0], S[j + 1]![1] - S[j]![1]) : 0)); sn.push(n[0], n[1], 0); }
    }
    for (let i = 0; i < m; i++) { const k = base + i * 2, A = new Vector3(...pos.slice(k * 3, k * 3 + 3)), u = new Vector3(...pos.slice(k * 3 + 3, k * 3 + 6)).sub(A), v = new Vector3(...pos.slice(k * 3 + 6, k * 3 + 9)).sub(A); if (u.cross(v).dot(new Vector3(...nor.slice(k * 3, k * 3 + 3))) > 0) idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); else idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
  }
  const g = new BufferGeometry(), F = (v: number[], n: number) => new BufferAttribute(new Float32Array(v), n); g.setAttribute('position', F(pos, 3)); g.setAttribute('normal', F(nor, 3)); g.setAttribute('sect', F(sect, 4)); g.setAttribute('sn', F(sn, 3)); g.setIndex(idx); g.computeBoundingSphere(); return g;
}

export interface Place { sun: DirectionalLight; open: Open }
/** Lamps underground are far weaker than daylight. The eye opens to make up for it (see src/stages/stage2.ts), so from outside a tunnel mouth looks dark. */
export const DIM = 0.42;
export interface Skin { sunlit?: boolean; lamps?: Lamp[]; ambient?: number; chase?: boolean; rough?: number | ((p: N) => N); side?: number; extra?: (p: N, n: N, base: N) => N }
/** Ambient light underground, bounced off pale walls. */
const BOUNCE = vec3(1, 0.97, 0.92);
function finish(m: MeshStandardNodeMaterial, base: N, p: N, n: N, where: Place, o: Skin): MeshStandardNodeMaterial {
  const day: N = varying(daylight(where.open)); m.side = DoubleSide; m.fog = false; m.colorNode = base; m.roughnessNode = typeof o.rough === 'function' ? o.rough(p) : float(o.rough ?? 0.85); m.aoNode = day;
  // daylight that reaches in through the mouth lights floor and walls for a short way
  let lit: N = lampLight(p, n, o.lamps ?? [], o.chase).add(BOUNCE.mul(o.ambient ?? 0)).mul(float(1).sub(day.mul(0.8))); lit = lit.mul(base); if (o.extra) lit = lit.add(o.extra(p, n, base));
  m.emissiveNode = lit.mul(mix(float(DIM), float(1), day)); if (o.sunlit) (m as N).receivedShadowNode = Fn(([s]: N) => s.mul(day)); else m.lightsNode = lights([]) as never; return m;
}
/** Material for swept surfaces. `skin` gives the colour from [right, up, along, distance round the section] and the section normal. */
export function lining(where: Place, skin: (q: N, n: N) => N, o: Skin): MeshStandardNodeMaterial {
  const q: N = varying(attribute('sect', 'vec4')), n: N = normalize(varying(attribute('sn', 'vec3'))); return finish(new MeshStandardNodeMaterial(), skin(q, n), q.xyz, n, where, o);
}
/** Material for repeated pieces drawn with a Pen: colour, glow and finish come with the points, light from the piece's own frame. */
export function fittings(where: Place, o: Skin & { heading?: number; shiny?: Lamp[] }): MeshStandardNodeMaterial {
  const g: N = positionGeometry, p: N = varying(vec3(g.x, g.y, g.z.negate())), k: N = varying(normalGeometry), n: N = normalize(vec3(k.x, k.y, k.z.negate())).mul(faceDirection), feel: N = varying(attribute('feel', 'vec3')), w: N = positionWorld;
  const dirt: N = mx_noise_float(vec3(w.x.mul(0.9), w.y.mul(0.35), w.z.mul(0.9))).mul(0.22).add(mx_noise_float(w.mul(7)).mul(0.1)).mul(feel.z.mul(0.9).add(0.12)).add(1), c: N = varying(attribute('color', 'vec3')).mul(dirt);
  const shine: N = varying(attribute('shine', 'vec3'));
  return finish(new MeshStandardNodeMaterial(), c, p, n, where, { ...o, extra: () => { let e: N = shine; if (o.shiny) e = e.add(mirrored(p, n, o.heading ?? 0, o.shiny, 0.5, feel.x.mul(2.4).add(0.12)).mul(mix(vec3(1), c.mul(3), feel.y)).mul(feel.x.oneMinus()).mul(mix(float(1.2), float(5), feel.y))); return e; } });
}

const line = (x: N, half: number): N => { const w: N = fwidth(x).max(0.0008), d: N = abs(fract(x).sub(0.5)).negate().add(0.5); return smoothstep(float(half).add(w), float(half).sub(w.mul(0.2)), d).mul(smoothstep(0.35, 0.05, w)); };
export const joints = (x: N, every: number, wide: number): N => line(x.div(every), wide / every / 2);
export const concrete = (s: Surfaces, uv: N, size = 2.4): N => { const a: N = texture(s.concrete_floor_worn_02.diff, uv.div(size)).rgb, b: N = texture(s.concrete_floor_worn_02.diff, uv.div(size * 3.7).add(0.37)).rgb; return dot(a.mul(0.6).add(b.mul(0.4)), vec3(0.33)).mul(4.4); };

/** Precast rings of a bored tunnel: 1.6 m wide, eight pieces round, every other ring turned half a piece, with bolt pockets, seepage and dust. */
export function rings(s: Surfaces, radius: number, tone: [number, number, number]): (q: N, n: N) => N {
  return (q) => {
    const x: N = q.z.div(1.6), id: N = floor(x), piece = (2 * Math.PI * radius) / 8, a: N = q.w.div(piece).add(id.mod(2).mul(0.5)), seg: N = floor(a), each: N = fract(id.mul(12.9898).add(seg.mul(78.233)).sin().mul(43758.5)), px: N = fwidth(q.z).max(fwidth(q.w));
    const gap: N = max(joints(q.z, 1.6, 0.01), line(a, 0.005 / piece)), ax: N = abs(fract(x).sub(0.5)).mul(1.6), aa: N = fract(a.mul(3)).sub(0.5).mul(piece / 3), pocket: N = smoothstep(0.05, 0.035, abs(ax.sub(0.62))).mul(smoothstep(0.085, 0.065, abs(aa))).mul(smoothstep(0.12, 0.02, px));
    const seep: N = smoothstep(0.35, 0.8, mx_noise_float(vec3(q.z.mul(0.9), q.y.mul(0.12), 3)).add(mx_noise_float(vec3(q.z.mul(4.1), q.y.mul(0.3), 5)).mul(0.5))).mul(0.3).max(smoothstep(0.93, 0.97, fract(id.mul(7.31).sin().mul(911.7))).mul(smoothstep(0.35, 0.02, abs(fract(x).sub(0.02)))).mul(mx_noise_float(vec3(q.w.mul(1.7), id, 2)).mul(0.5).add(0.5)).mul(0.6)).mul(smoothstep(-0.35, 0.4, mx_noise_float(vec3(q.z.mul(0.043), q.w.mul(0.11), 23))).mul(1.15).add(0.15)), dust: N = smoothstep(1.2, -0.3, q.y).mul(0.35);
    return vec3(...tone).mul(concrete(s, vec2(q.w, q.z)).mul(0.45).add(0.55)).mul(each.mul(0.2).add(0.88)).mul(mx_noise_float(vec3(q.z.mul(0.031), q.w.mul(0.16), 27)).mul(0.16).add(1)).mul(float(1).sub(gap.mul(0.55))).mul(float(1).sub(pocket.mul(each.mul(0.12).add(0.05)).mul(smoothstep(-0.06, 0.06, aa).mul(1.4).add(0.3)))).mul(float(1).sub(seep)).mul(mix(vec3(1), vec3(0.62, 0.5, 0.4), dust));
  };
}
/** Cast concrete walls in panels, with rain streaks from the top and green damp at the foot. */
export function panels(s: Surfaces, tone: [number, number, number], every = 6, streaks = 0.4): (q: N, n: N) => N {
  return (q, n) => { const up: N = abs(n.y), v: N = q.y, c: N = concrete(s, vec2(q.z, q.y.add(q.x.mul(0.7)))).mul(0.55).add(0.5), run: N = smoothstep(0.05, 0.7, mx_noise_float(vec3(q.z.mul(1.3), v.mul(0.07), 1)).add(mx_noise_float(vec3(q.z.mul(5), v.mul(0.2), 2)).mul(0.5))).mul(streaks).mul(smoothstep(-0.4, 0.35, mx_noise_float(vec3(q.z.mul(0.061), 3, 19))).mul(1.1).add(0.25)).mul(float(1).sub(up));
    const hole: N = smoothstep(0.03, 0.02, vec2(fract(q.z.div(1.5)).sub(0.5).mul(1.5), fract(v.div(1.2)).sub(0.5).mul(1.2)).length()).mul(smoothstep(0.05, 0.01, fwidth(q.z))).mul(0.5).mul(float(1).sub(up));
    return vec3(...tone).mul(c).mul(float(1).sub(joints(q.z, every, 0.03).mul(0.65))).mul(float(1).sub(joints(v.add(0.6), 2.4, 0.008).mul(0.25).mul(float(1).sub(up)))).mul(float(1).sub(run)).mul(float(1).sub(hole)).mul(mix(vec3(1), vec3(0.6, 0.66, 0.5), smoothstep(1.1, 0, v).mul(float(1).sub(up)).mul(0.5))); };
}

/** Soft darkness where something meets the floor: lamps on both sides leave no sharp shadow, but the ground underneath is still darker. */
export class Shade {
  readonly mesh: InstancedMesh; private readonly o = new Object3D();
  constructor(private readonly max: number, day: N) {
    const m = new MeshBasicNodeMaterial({ color: 0x000000, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), d: N = uv().sub(0.5).length().mul(2), dark: N = (varying as N)(day).oneMinus().max(0.5); m.fog = false;
    m.opacityNode = (smoothstep(1, 0.15, d) as N).pow(1.5).mul(0.72).mul(dark); this.mesh = new InstancedMesh(new PlaneGeometry(2, 2).rotateX(-Math.PI / 2), m, max); this.mesh.frustumCulled = false; this.mesh.renderOrder = 2; this.mesh.count = 0;
  }
  /** Each entry is x, y, z, half width, half length. */
  set(list: [number, number, number, number, number][], turn: number): void { const n = Math.min(this.max, list.length); for (let i = 0; i < n; i++) { const [x, y, z, w, l] = list[i]!; this.o.position.set(x, y + 0.025, z); this.o.rotation.y = turn; this.o.scale.set(w * 1.5, 1, l * 1.5); this.o.updateMatrix(); this.mesh.setMatrixAt(i, this.o.matrix); } this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true; }
}
