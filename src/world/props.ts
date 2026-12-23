// Trains, barriers, ramps and pick-ups. Models are built by tools/blender/train.py and props.py. Everything is instanced:
// one draw per model, positions rewritten each frame. Trains swap to a simple mesh with painted windows beyond NEAR metres.
import {
  AdditiveBlending, BufferGeometry, CustomBlending, DoubleSide, Group, InstancedBufferAttribute, InstancedMesh, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, NoColorSpace, Object3D, OneFactor, OneMinusSrcAlphaFactor,
  PlaneGeometry, SpotLight, SRGBColorSpace, TextureLoader, type Material, type Texture,
} from 'three/webgpu';
import { abs, attribute, color, dot, float, dFdx, dFdy, fract, mix, normalMap, normalView, positionViewDirection, sin, smoothstep, step, texture, uv, vec2, vec3 } from 'three/tsl';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { across, SURFACE } from '../core/layout.ts';
import { oncomingFront, type Course, type ItemKind, type Obstacle } from '../core/course.ts';
import type { Run } from '../core/run.ts';
import { MAIN_ONLY } from '../render/layers.ts';
import type { Surfaces } from '../render/surfaces.ts';
import type { Track } from './track.ts';

const CAR = 20, NEAR = 34, AHEAD = 420, BEHIND = 26, STREET_S = 2850;
export const ITEM_KINDS = ['bell', 'pie', 'parcel', 'magnet', 'shield', 'boots'] as const;
const VARIANTS = { low: ['low_a', 'low_b'], high: ['high_a', 'high_b'], block: ['block_a', 'block_b', 'block_c'] } as const;
const CAR_PARTS = ['paint', 'glass', 'kit', 'room'] as const;

/** Models are gzipped glb files with a neutral name, because many hosts do not compress .glb. */
export async function loadModels(url: string): Promise<Record<string, BufferGeometry>> {
  const r = await fetch(url); if (!r.ok || !r.body) throw new Error(`${url}: ${r.status}`);
  const glb = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), out: Record<string, BufferGeometry> = {};
  (await new GLTFLoader().parseAsync(glb, '')).scene.traverse((o) => { if (o instanceof Mesh) out[o.name] = o.geometry as BufferGeometry; });
  return out;
}

/* eslint-disable @typescript-eslint/no-explicit-any -- TSL node types do not compose through helpers */
type N = any;
const tint = (): N => attribute('color', 'vec4' as any), kitUv = (): N => attribute('uv1', 'vec2' as any);

/** One material for all hardware. uv1.x picks the substance: wood, rusted steel, concrete, paint, cloth, bare metal, worn paint, light. */
export function kitMaterial(s: Surfaces): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial(), t = tint(), k = kitUv(), id = k.x.add(0.5).floor(), gloss = k.y.oneMinus(), p = uv().div(2), is = (n: number): N => step(abs(id.sub(n)), float(0.5));
  const wood = texture(s.weathered_planks.diff, p).rgb, rust = texture(s.rusty_metal_04.diff, p).rgb, stone = texture(s.concrete_floor_worn_02.diff, p).rgb, ra: N = texture(s.rusty_metal_04.arm, p), wa: N = texture(s.weathered_planks.arm, p), sa: N = texture(s.concrete_floor_worn_02.arm, p);
  const lum = (c: N): N => dot(c, vec3(0.33)), blotch: N = texture(s.rusty_metal_04.arm, p.mul(0.37).add(0.31)).b, sl = lum(stone).mul(6.6);
  const worn = smoothstep(0.85, 0.95, blotch.mul(0.55).add(ra.b.mul(0.5)));
  const paint = t.rgb.mul(sl.mul(0.35).add(0.65)), bare = mix(wood.mul(1.7), rust, 0.25);
  let c: N = wood.mul(2.1).mul(t.rgb).mul(is(0));
  c = c.add(mix(t.rgb.mul(sl.mul(0.8).add(0.3)), rust.mul(lum(t.rgb).mul(4.5).add(0.012)), smoothstep(0.35, 0.8, blotch)).mul(is(1)));
  c = c.add(vec3(lum(stone)).mul(vec3(2.1, 2.05, 1.95)).mul(t.rgb).mul(is(2))).add(paint.mul(is(3))).add(t.rgb.mul(sl.mul(0.5).add(0.5)).mul(is(4)));
  c = c.add(mix(t.rgb.mul(0.8), t.rgb.mul(vec3(0.3, 0.27, 0.22)), smoothstep(0.35, 0.9, blotch)).mul(is(5))).add(mix(paint, bare, worn).mul(is(6)));
  m.colorNode = c;
  m.metalnessNode = is(5).mul(mix(float(1), float(0.55), smoothstep(0.5, 0.95, blotch).mul(gloss)));
  m.roughnessNode = wa.g.mul(0.85).mul(is(0)).add(gloss.mul(0.7).add(ra.g.mul(0.35)).mul(is(1))).add(sa.g.mul(0.9).mul(is(2))).add(gloss.add(blotch.mul(0.18)).mul(is(3).add(is(4)))).add(gloss.add(blotch.mul(0.16)).mul(is(5))).add(mix(gloss.add(0.05), float(0.85), worn).mul(is(6))).clamp(0.06, 1);
  const nrm = texture(s.weathered_planks.nor, p).rgb.mul(is(0)).add(texture(s.rusty_metal_04.nor, p).rgb.mul(is(1).add(is(6)))).add(texture(s.concrete_floor_worn_02.nor, p).rgb.mul(is(2).add(is(4)))).add(vec3(0.5, 0.5, 1).mul(is(3).add(is(5)).add(is(7))));
  m.normalNode = normalMap(nrm, vec2(is(0).mul(1.1).sub(is(6).mul(0.45)).sub(is(4).mul(0.35)).add(0.7)));
  m.emissiveNode = t.rgb.mul(gloss.mul(10)).mul(is(7)).add(t.rgb.mul(is(5)).mul(smoothstep(0.5, 0.2, t.b.div(t.r))).mul(0.04));
  return m;
}
/** The model carries the Estuary Line's name in raised letters. Trains of the other lines go without. */
function unnamed(g: BufferGeometry): BufferGeometry {
  const p = g.getAttribute('position'), c = g.getAttribute('color'), i = g.getIndex(); if (!i || !c) return g; const keep: number[] = [], letter = (v: number) => Math.abs(c.getX(v) - 0.556) < 0.03 && Math.abs(c.getY(v) - 0.556) < 0.03 && Math.abs(p.getY(v) - 1.62) < 0.27 && Math.abs(p.getZ(v) + 0.9) < 1.1;
  for (let k = 0; k < i.count; k += 3) { const a = i.getX(k), b = i.getX(k + 1), d = i.getX(k + 2); if (!(letter(a) && letter(b) && letter(d))) keep.push(a, b, d); }
  g.setIndex(keep); return g;
}
const SHEET = [4096, 2560] as const; // W, H in tools/blender/train_layout.py
/** The livery sheet. Green in the second picture marks windows painted for trains far away; they light up as it gets dark. */
function paintMaterial(paint: Texture, rough: Texture, lamps: N): MeshStandardNodeMaterial {
  // the film-like tone curve washes strong paint out, so saturated colours are pushed a little further first
  // the last three digits of the unit number change places from train to train (see NUM in tools/blender/train_layout.py)
  const q: N = uv(), cell: N = q.x.mul(SHEET[0]).sub(2960).div(60), i: N = cell.floor(), id: N = attribute('unit', 'float'), on: N = step(4, cell).mul(step(cell, 7)).mul(step(2320, q.y.mul(SHEET[1]))).mul(step(q.y.mul(SHEET[1]), 2430)), other: N = i.sub(4).mul(id.div(3).floor().add(1)).add(id.mod(3)).mod(3).add(4), at: N = vec2(q.x.add(other.sub(i).mul(on).mul(60 / SHEET[0])), q.y);
  const m = new MeshStandardNodeMaterial(), raw: N = texture(paint, at).grad(dFdx(q), dFdy(q)).rgb, grey = dot(raw, vec3(0.33)), c = raw.add(raw.sub(grey).mul(smoothstep(0.15, 0.35, raw.r.sub(raw.b)).mul(0.3))).mul(smoothstep(0.15, 0.35, raw.r.sub(raw.b)).mul(-0.14).add(1)), r: N = texture(rough), t = tint();
  m.colorNode = c.mul(t.rgb).mul(r.g.mul(0.75).oneMinus()); m.roughnessNode = r.r.clamp(0.08, 1); m.emissiveNode = c.mul(r.g).mul(lamps.mul(0.85).add(0.08)); return m;
}
/** Tinted glass: full reflection of the sky added over whatever is inside. */
function glassMaterial(): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial({ transparent: true, depthWrite: false, roughness: 0.05, metalness: 0 }), t = tint(), q = uv().mul(vec2(3.1, 5.3)).floor();
  const wob = vec3(fract(sin(q.x.mul(12.98)).mul(43758.5)).sub(0.5), fract(sin(q.x.mul(78.2).add(1.7)).mul(9631.3)).sub(0.5), 0).mul(0.03);
  m.colorNode = color(0x15181a).mul(0.4).add(vec3(0.05, 0.045, 0.035).mul(smoothstep(0.4, 0.0, fract(uv().y)).mul(0.25))); m.normalNode = normalView.add(wob).normalize();
  const f = dot(normalView, positionViewDirection).abs().oneMinus().pow(5); m.opacityNode = mix(mix(float(0.92), float(0.4), smoothstep(0.1, 0.9, t.r)), float(1), f);
  m.blending = CustomBlending; m.blendSrc = OneFactor; m.blendDst = OneMinusSrcAlphaFactor; return m;
}
/** Saloon: light is baked into the vertices from its own ceiling strips, so it only needs dimming by day. */
function roomMaterial(lamps: N): MeshBasicNodeMaterial {
  const m = new MeshBasicNodeMaterial({ side: DoubleSide }), t = tint(); m.colorNode = t.rgb.mul(smoothstep(0.85, 0.95, t.g).mul(1.6).add(1)).mul(lamps.mul(0.85).add(0.25)); return m;
}
/* eslint-enable */

export class Props {
  readonly group = new Group();
  private readonly mesh: Record<string, InstancedMesh> = {};
  private readonly count: Record<string, number> = {};
  private readonly o = new Object3D();
  private readonly unit: Record<string, InstancedBufferAttribute> = {};
  private readonly beam = new SpotLight(0xffeccd, 0, 75, 0.42, 0.9, 1.4);

  /** Lets a stage bring its own hardware: extra models, and which obstacle uses which. */
  skin: (o: Obstacle) => string | undefined = () => undefined;
  adopt(name: string, g: BufferGeometry, m: Material, n = 24): void { const i = new InstancedMesh(g, m, n); i.name = name; i.frustumCulled = false; i.castShadow = i.receiveShadow = true; i.visible = false; i.count = 0; this.mesh[name] = i; this.count[name] = 0; this.group.add(i); }

  static async load(track: Track, surfaces: Surfaces, lamps: { value: number }, base = 'textures/', livery = ''): Promise<Props> {
    const tex = new TextureLoader(), get = async (f: string, srgb: boolean) => { const t = await tex.loadAsync(`${base}train${livery}/${f}.webp`); t.colorSpace = srgb ? SRGBColorSpace : NoColorSpace; t.flipY = false; t.anisotropy = 8; return t; };
    const [train, props, paint, rough] = await Promise.all([loadModels('models/train.bin'), loadModels('models/props.bin'), get('paint', true), get('rough', false)]);
    if (livery === '-crossline') Object.assign(train, await loadModels('models/train-crossline.bin')); // its own driving cab
    if (livery) for (const k of Object.keys(train)) if (k.endsWith('_paint') || k.startsWith('far_')) train[k] = unnamed(train[k]!);
    return new Props(track, { ...train, ...props }, surfaces, paint, rough, lamps);
  }

  private constructor(private readonly track: Track, g: Record<string, BufferGeometry>, surfaces: Surfaces, paint: Texture, rough: Texture, lamps: { value: number }) {
    const add = (k: string, geo: BufferGeometry | undefined, m: Material, n: number, cast: boolean, receive = cast) => {
      if (!geo) throw new Error(`No model called ${k}`);
      const i = new InstancedMesh(geo, m, n); i.name = k; i.frustumCulled = false; if (m === body) { geo.setAttribute('unit', new InstancedBufferAttribute(new Float32Array(n), 1)); this.unit[k] = geo.getAttribute('unit') as InstancedBufferAttribute; } i.castShadow = cast; i.receiveShadow = receive; if (k.endsWith('_room')) i.layers.set(MAIN_ONLY); this.mesh[k] = i; this.count[k] = 0; this.group.add(i);
    };
    const kit = kitMaterial(surfaces), body = paintMaterial(paint, rough, lamps), mats = { paint: body, glass: glassMaterial(), kit, room: roomMaterial(lamps) };
    const ghost = new MeshStandardNodeMaterial({ colorWrite: false, depthWrite: false });
    for (const c of ['cab', 'mid']) {
      for (const p of CAR_PARTS) add(`${c}_${p}`, g[`${c}_${p}`], mats[p], 24, false, p === 'paint' || p === 'kit');
      add(`far_${c}`, g[`far_${c}`], body, 120, true); add(`shade_${c}`, g[`far_${c}`], ghost, 24, true, false); // near cars throw the simple car's shadow
    }
    add('head', g['head'], new MeshBasicNodeMaterial({ color: 0xffe9c8 }), 16, false); add('tail', g['tail'], new MeshBasicNodeMaterial({ color: 0xff1a0c }), 60, false);
    (this.mesh['head']!.material as MeshBasicNodeMaterial).color.multiplyScalar(16); (this.mesh['tail']!.material as MeshBasicNodeMaterial).color.multiplyScalar(3.2);
    const halo = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending }), d = uv().sub(0.5).length().mul(2);
    halo.colorNode = vec3(1, 0.86, 0.62).mul(d.oneMinus().clamp(0, 1).pow(3).mul(0.3).add(smoothstep(0.35, 0, d).mul(0.5)));
    add('halo', new PlaneGeometry(1.7, 1.7), halo, 16, false);
    for (const k of VARIANTS.high) g[k]?.scale(0.92, 1, 1); // leaves a gap when two stand on neighbouring tracks
    for (const v of Object.values(VARIANTS).flat()) add(v, g[v], kit, 40, true);
    add('low_c', g['low_c'], kit, 20, true); add('ramp', g['ramp'], kit, 12, true);
    for (const k of [...ITEM_KINDS, 'bell_far']) g[k]?.scale(k.startsWith('bell') ? 0.56 : 0.68, k.startsWith('bell') ? 0.56 : 0.68, k.startsWith('bell') ? 0.56 : 0.68); // hand-bell size, not toys
    for (const k of ITEM_KINDS) add(k, g[k], kit, k === 'bell' ? 260 : 8, k !== 'bell');
    add('bell_far', g['bell_far'], kit, 260, false);
    this.group.add(this.beam, this.beam.target);
  }

  /** Draw every kind once, so no material is prepared mid-run (that costs a 300 ms freeze: see PLAN.md). */
  warm(s: number): void { for (const k in this.mesh) { const m = this.mesh[k]!; this.place(m, 0, s + 20, 0, -30); m.count = 1; m.visible = true; m.instanceMatrix.needsUpdate = true; } }

  private place(m: InstancedMesh, i: number, s: number, right: number, up: number, spin = 0, size = 1): void {
    const p = this.track.at(s, right, up), o = this.o; o.position.set(p.x, p.y, p.z); o.scale.setScalar(size); o.rotation.set(0, spin - p.heading, 0); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
  }
  private put(k: string, s: number, right: number, up: number, spin = 0, unit = 0, size = 1): void { const m = this.mesh[k]!, i = this.count[k]!; if (i < m.instanceMatrix.count) { this.unit[k]?.setX(i, unit); this.place(m, i, s, right, up, spin, size); this.count[k] = i + 1; } }

  update(course: Course, run: Run, time: number): void {
    for (const k in this.count) this.count[k] = 0;
    const a = run.s - BEHIND, b = run.s + AHEAD; let lit = Infinity;
    for (const o of course.obstacles) {
      const f = o.meet === undefined ? o.s0 : oncomingFront(o.meet, run.s), e = f + o.s1 - o.s0;
      if (e < a || f > b) continue;
      const at = course.layout ?? SURFACE, x = across(at, o.lane, (f + e) / 2);
      if (o.kind === 'train' || o.kind === 'oncoming') {
        const cars = Math.max(1, Math.round((e - f) / CAR)), len = (e - f) / cars, front = f + CAR / 2;
        for (let i = 0; i < cars; i++) {
          const c = f + (i + 0.5) * len; if (c < a - CAR || c > b) continue;
          const kind = i === 0 || i === cars - 1 ? 'cab' : 'mid', spin = i > 0 && i === cars - 1 ? Math.PI : 0, d = Math.max(0, Math.abs(c - run.s) - CAR / 2);
          if (d < NEAR) { for (const p of CAR_PARTS) this.put(`${kind}_${p}`, c, x, 0, spin, o.id % 6); this.put(`shade_${kind}`, c, x, 0, spin); } else this.put(`far_${kind}`, c, x, 0, spin, o.id % 6);
          if (spin) this.put(o.kind === 'oncoming' ? 'tail' : 'head', c, x, 0, spin);
        }
        if (o.kind === 'oncoming') {
          this.put('head', front, x, 0); for (const q of [-0.98, 0.68]) this.put('halo', f + 0.02, x + q, 1.45, 0, 0, 1 + Math.min(3.2, Math.max(0, f - run.s) / 62));
          if (f > run.s - 4 && f < lit) { lit = f; const p = this.track.at(f - 0.4, x, 1.5), q = this.track.at(f - 16, x, 0); this.beam.position.set(p.x, p.y, p.z); this.beam.target.position.set(q.x, q.y, q.z); }
        } else this.put('tail', front, x, 0);
      } else if (o.kind === 'ramp') this.put('ramp', (f + e) / 2, x, 0);
      else { const v = VARIANTS[o.kind], k = this.skin(o) ?? (o.kind === 'low' && o.s0 > STREET_S ? 'low_c' : v[o.id % v.length]!); this.put(k, (f + e) / 2, x, 0, o.kind === 'block' && o.id % 2 ? Math.PI : 0); }
    }
    this.beam.intensity = lit === Infinity ? 0 : 230;
    const near = Math.min(b, run.s + 90);
    for (const i of course.items) if (i.s > run.s - 0.6 && i.s < near && !run.taken.has(i.id)) this.put(i.kind === 'bell' && i.s > run.s + 45 ? 'bell_far' : (i.kind satisfies ItemKind), i.s, across(course.layout ?? SURFACE, i.lane, i.s), i.y, time * 2.4 + i.s * 0.15);
    for (const k in this.mesh) { const m = this.mesh[k]!, n = this.count[k]!; m.count = n; m.visible = n > 0; if (n) { m.instanceMatrix.needsUpdate = true; const u = this.unit[k]; if (u) u.needsUpdate = true; } }
  }
}
