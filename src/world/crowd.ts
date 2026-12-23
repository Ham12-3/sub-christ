// Everybody who is not running: people waiting on platforms, singing round the tree and browsing the market. Built by tools/blender/crowd.py.
import { BufferAttribute, BufferGeometry, Color, Group, InstancedBufferAttribute, InstancedMesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, Object3D, PlaneGeometry } from 'three/webgpu';
import { Fn, attribute, cos, float, fract, mix, mx_noise_float, mx_noise_vec3, normalLocal, normalize, positionGeometry, positionLocal, positionWorld, sign, sin, smoothstep, step, time, transformNormalToView, uv, varying, vec2, vec3 } from 'three/tsl';
import { Rng } from '../core/rng.ts';
import { MAIN_ONLY } from '../render/layers.ts';
import type { StageData } from './data.ts';

/* eslint-disable @typescript-eslint/no-explicit-any -- TSL node types do not compose through helper functions */
const COATS = [0x3d2529, 0x26332f, 0x6e5c43, 0x3a414a, 0x2b2730, 0x7d776c, 0x4d3524, 0x333c48, 0x101216, 0x1d1f23, 0x23262b, 0x15171d, 0x1b1e26, 0x22252b, 0x2b3142, 0x14161a, 0x4a3b2e, 0x5a4a3a, 0x2f3b33, 0x4a2025, 0x6a6258, 0x34404f, 0x1a1c20, 0x1f2a3f, 0x3d4145, 0x7d6b50, 0x26404f, 0x2f4030, 0x6b2f22, 0x17191d, 0x24262c, 0x8a8478], LEGS = [0x3a4a63, 0x5b5347, 0x1c2230, 0x14151a, 0x2a2c33, 0x3b3a38, 0x242f42, 0x4a4036], ACCENTS = [0xa3302c, 0x2f5a46, 0xc9b48a, 0x30415f, 0xd8d3c8, 0x6d2b45, 0xb77a2a, 0x1e1f23], SKIN = [1, 1.35, 1.6, 0.72, 1.2, 0.55, 1.5];

/** One entry: x, floor, z, the way they face, metres along, and how far they stroll (0 stands, below 0 sits). */
export type Person = [number, number, number, number, number, number];
/** Some of the people standing on their own get a friend to talk to, just across from them. */
export function company(list: Person[], rng: Rng, share: number): Person[] {
  return list.flatMap((p): Person[] => { if (p[5] || !rng.chance(share)) return [p]; const f = p[3] + rng.pick([-1, 1]) * rng.range(1.2, 1.9), d = rng.range(0.72, 0.95); return [[p[0], p[1], p[2], f, p[4], 0], [p[0] + Math.sin(f) * d, p[1], p[2] + Math.cos(f) * d, f + Math.PI + rng.range(-0.35, 0.35), p[4], 0]]; });
}
/** Height of the seat under someone sitting. */
export const SEAT = 0.4;

export async function loadCrowd(d: Pick<StageData, 'crowd'>, url = 'models/crowd.bin', under?: { day: unknown; glow: number }): Promise<{ group: Group; update(s: number): void }> {
  const raw = await (await fetch(url)).arrayBuffer(), jl = new DataView(raw).getUint32(0, true), kinds = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, jl))) as { name: string; n: number; i: number; o: number }[], base = 4 + jl, pad = (n: number) => n + ((4 - (n % 4)) % 4);
  const group = new Group(); group.name = 'crowd'; const m = new MeshStandardNodeMaterial({ roughness: 0.88 }), paint: any = varying(attribute('paint', 'vec4')), zone = paint.w.mul(8).add(0.5).floor(), is = (k: number): any => float(1).sub(zone.sub(k).abs().sign());
  const coat: any = varying(attribute('coat', 'vec3')).mul(1.3).add(0.008), legs: any = varying(attribute('legs', 'vec3')), extra: any = varying(attribute('extra', 'vec4')), skin = paint.xyz.pow(2.2).mul(vec3(1, 0.97, 0.94)).mul(extra.w), hat = coat.mul(0.35).add(extra.xyz.mul(0.3)), hair = mix(vec3(0.018, 0.012, 0.009), mix(vec3(0.075, 0.04, 0.02), vec3(0.2, 0.14, 0.085), varying(fract(attribute('phase', 'float').mul(3.7)).pow(3))), varying(step(0.35, fract(attribute('phase', 'float').mul(1.9))))), shade = paint.x;
  // cloth: weave and folds, darker in the creases, so a coat is not one flat colour
  const at: any = positionGeometry, fold: any = mx_noise_float(vec3(at.x.mul(9), at.y.mul(4), at.z.mul(9))).mul(0.28).add(mx_noise_float(at.mul(34)).mul(0.13)).add(mx_noise_float(at.mul(160)).mul(0.12)).add(1), front: any = smoothstep(0.02, 0.05, at.z), quilt: any = varying(step(0.62, fract(attribute('phase', 'float').mul(5.3)))), zip: any = smoothstep(0.014, 0.006, at.x.abs()).mul(front).mul(0.55), pocket: any = smoothstep(0.012, 0.004, at.y.sub(1.0).sub(at.x.abs().sub(0.1).mul(0.9)).abs()).mul(smoothstep(0.02, 0.03, at.x.abs().sub(0.07))).mul(smoothstep(0.15, 0.13, at.x.abs())).mul(front).mul(0.5), seam: any = smoothstep(0.16, 0.0, fract(at.y.mul(12)).sub(0.5).abs()).mul(quilt).mul(0.42), hem: any = fold.mul(float(1).sub(zip.max(pocket).max(seam).mul(is(1))));
  m.colorNode = skin.mul(is(0)).add(coat.mul(shade).mul(hem).mul(is(1))).add(legs.mul(shade).mul(hem).mul(is(2))).add(hat.mul(is(3))).add(hair.mul(shade).mul(mx_noise_float(vec3(at.x.mul(150), at.y.mul(16), at.z.mul(150))).mul(0.55).add(1)).mul(is(6))).add(vec3(0.02).mul(is(4))).add(extra.xyz.mul(is(5))).add(vec3(0.62, 0.6, 0.55).mul(is(7)));
  // the glow of lamps, stalls and floodlit stone on people in the square and the streets round it
  m.emissiveNode = (m.colorNode as any).mul(vec3(1, 0.66, 0.38)).mul(smoothstep(260, 120, positionWorld.xz.sub(vec2(-240, -20)).length())).mul(0.2);
  if (under) { const day: any = (varying as any)(under.day); m.aoNode = day; (m as any).receivedShadowNode = (Fn as any)(([s]: any) => s.mul(day)); m.emissiveNode = (m.colorNode as any).mul(under.glow).mul(float(1).sub(day)); }
  // Walkers: legs and arms swing about hip and shoulder, the body bobs, and everybody turns round at the end of their stroll. Standing people breathe and shift weight.
  // The engine puts each person in place before this runs, so the movement is worked out on the original shape and then turned to the way they face.
  const stroll: any = attribute('stroll', 'vec4'), going: any = sign(stroll.x), ph: any = attribute('phase', 'float'), beat: any = time.mul(stroll.y).div(0.74).mul(Math.PI).add(ph), x0: any = positionGeometry.x, y0: any = positionGeometry.y, z0: any = positionGeometry.z, pt: any = attribute('paint', 'vec4'), part: any = pt.w.mul(8).add(0.5).floor(), arm: any = step(0.5, part).oneMinus().mul(smoothstep(0.13, 0.17, x0.abs())).mul(smoothstep(1.2, 1.1, y0)).add(step(part.sub(1).abs(), 0.5).mul(pt.y).mul(smoothstep(1.52, 1.42, y0))).clamp(0, 1), leg: any = smoothstep(0.98, 0.8, y0);
  const swing: any = sin(beat).mul(x0.sign()), fore: any = swing.mul(0.46).mul(leg).mul(float(0.95).sub(y0).max(0)).sub(swing.mul(0.42).mul(arm).mul(float(1.45).sub(y0).max(0))), kick: any = cos(beat).mul(x0.sign()).max(0).mul(smoothstep(0.5, 0, y0)).mul(0.13);
  const trip: any = fract(time.mul(stroll.y).div(stroll.x.max(0.1).mul(2)).add(ph)), back: any = step(0.5, trip).mul(going), along: any = trip.mul(2).sub(1).abs().oneMinus().mul(stroll.x).mul(going);
  const phV: any = varying(ph), h = smoothstep(0.1, 1.8, y0), still: any = float(1).sub(going), sway: any = sin(time.mul(0.9).add(ph)).mul(0.022).mul(h).mul(still), rock: any = sin(time.mul(1.3).add(ph.mul(1.7))).mul(0.014).mul(h).mul(still);
  // turned round: every point goes to the opposite side of the body
  // everybody stands in their own way: hips pushed to one side, shoulders forward or back, and the head turned to look at something
  const mine: any = fract(ph.mul(7.7)).sub(0.5), hips: any = smoothstep(0.1, 0.95, y0).mul(smoothstep(1.75, 0.95, y0)).mul(mine).mul(0.075).mul(still), stoop: any = smoothstep(1.0, 1.75, y0).pow(1.5).mul(fract(ph.mul(3.1)).sub(0.25)).mul(0.07).mul(still);
  const look: any = stroll.y.add(sin(time.mul(0.23).add(ph.mul(3))).mul(0.22)).mul(still).mul(smoothstep(1.46, 1.56, y0)).mul(step(0.5, stroll.y.abs())), lc: any = cos(look), ls: any = sin(look), hx: any = x0.mul(lc).add(z0.mul(ls)).sub(x0), hz: any = z0.mul(lc).sub(x0.mul(ls)).sub(z0);
  const zNew: any = z0.add(fore.mul(going)), mx: any = x0.mul(back).mul(-2).add(sway).add(hips).add(hx), mz: any = mix(zNew, zNew.negate(), back).sub(z0).add(along).add(rock).add(stoop).add(hz), my: any = kick.add(cos(beat.mul(2)).mul(0.012)).mul(going);
  const turned = (x: any, y: any, z: any): any => vec3(x.mul(stroll.w).add(z.mul(stroll.z)), y, z.mul(stroll.w).sub(x.mul(stroll.z)));
  m.positionNode = positionLocal.add(turned(mx, my, mz)); const around: any = mix(normalLocal, normalLocal.mul(vec3(-1, 1, -1)), back);
  // folds you can see by their light: diagonal drags on the body, tighter rings at elbow, waist and knee
  const cloth: any = is(1).add(is(2)), tight: any = smoothstep(0.16, 0, at.y.sub(1.13).abs()).mul(smoothstep(0.15, 0.2, at.x.abs())).max(smoothstep(0.2, 0, at.y.sub(0.48).abs())).max(smoothstep(0.22, 0, at.y.sub(0.12).abs())), crease: any = mx_noise_vec3(vec3(at.x.mul(8).add(at.y.mul(5)), at.y.mul(9).sub(at.x.mul(4)), at.z.mul(8)).add(phV.mul(5))).mul(0.42).add(mx_noise_vec3(vec3(at.x.mul(9), at.y.mul(30), at.z.mul(9)).add(phV)).mul(tight.mul(0.5).add(0.1)));
  m.normalNode = transformNormalToView(normalize((varying(around) as any).add(crease.mul(cloth))) as any); if (under) m.emissiveNode = (m.emissiveNode as any).mul(varying(around.y.mul(0.5).add(0.62).mul(smoothstep(-0.3, 1.5, y0).mul(0.5).add(0.5))));
  const ghost = new MeshBasicNodeMaterial({ colorWrite: false, depthWrite: false }); ghost.positionNode = m.positionNode; // a soft dark patch where the feet meet the ground
  const contact = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -40 }); contact.colorNode = vec3(0.004, 0.004, 0.006); contact.opacityNode = smoothstep(0.5, 0.05, uv().sub(0.5).length()).pow(1.6).mul(0.85); contact.positionNode = positionLocal.add(turned(float(0), float(0), along));
  // the simple shape throws the shadow of the detailed one
  const names = kinds.filter((k) => !k.name.endsWith('_far')).map((k) => k.name), CELL = 60, shown: { s: number; near: InstancedMesh; shade: InstancedMesh; far: InstancedMesh; under: InstancedMesh }[] = [];
  const rng = new Rng(77), o = new Object3D(), cells = new Map<string, typeof d.crowd>();
  d.crowd.forEach((p) => { const k = `${names.indexOf(p[5] > 0 ? rng.pick(['walk', 'walk2']) : p[5] < 0 ? rng.pick(['sit', 'sit2']) : rng.pick(names.filter((q) => !/^(walk|sit)/.test(q))))}|${Math.floor(p[4] / CELL)}`; (cells.get(k) ?? cells.set(k, []).get(k)!).push(p); });
  const shapes = kinds.map(({ n, i: ni, o: at }) => {
    const p = new Int16Array(raw.slice(base + at, base + at + n * 6)), f = new Float32Array(n * 3).map((_, i) => p[i]! / 12000), a = base + at + pad(n * 6), b = a + pad(n * 3), g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(f, 3)); const nn = new Int8Array(raw, a, n * 3); g.setAttribute('normal', new BufferAttribute(new Float32Array(nn).map((v) => v / 127), 3)); g.setAttribute('paint', new BufferAttribute(new Uint8Array(raw.slice(b, b + n * 4)), 4, true)); const c = b + n * 4; g.setIndex(new BufferAttribute(new Uint16Array(raw.slice(c, c + ni * 2)), 1)); return g;
  });
  for (const [k, list] of cells) {
    const name = names[Number(k.split('|')[0])]!, n = list.length, [g, low] = [name, `${name}_far`].map((w) => { const q = new BufferGeometry(), src = shapes[kinds.findIndex((x) => x.name === w)]!; for (const a of ['position', 'normal', 'paint']) q.setAttribute(a, src.getAttribute(a)); q.setIndex(src.getIndex()); return q; }) as [BufferGeometry, BufferGeometry];
    const coats = new Float32Array(n * 3), legsA = new Float32Array(n * 3), ex = new Float32Array(n * 4), phase = new Float32Array(n), stroll = new Float32Array(n * 4), c = new Color(), mesh = new InstancedMesh(g, m, n);
    list.forEach(([x, y, z, face, , far], i) => {
      const child = far >= 0 && rng.next() < 0.08; o.position.set(x, y, z); o.rotation.set(0, face, 0); const s = child ? rng.range(0.62, 0.76) : rng.range(0.88, 1); o.scale.set(s * rng.range(0.94, 1.1), s, s * rng.range(0.96, 1.12)); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix);
      c.set(child ? rng.pick([0xb23a34, 0x2c5f8a, 0xd0a030, 0x5a3f5e]) : rng.pick(COATS)).toArray(coats, i * 3); c.set(rng.pick(LEGS)).toArray(legsA, i * 3); c.set(rng.pick(ACCENTS)).toArray(ex, i * 4); ex[i * 4 + 3] = rng.pick(SKIN); phase[i] = rng.range(0, 6.28); stroll.set([Math.max(0, far), far > 0 ? rng.range(1.05, 1.5) : far < 0 || /photo|phone|talk/.test(name) ? 0 : rng.pick([-1, 1]) * rng.range(0.5, 0.95), Math.sin(face), Math.cos(face)], i * 4);
    });
    g.setAttribute('coat', new InstancedBufferAttribute(coats, 3)); g.setAttribute('legs', new InstancedBufferAttribute(legsA, 3)); g.setAttribute('extra', new InstancedBufferAttribute(ex, 4)); g.setAttribute('phase', new InstancedBufferAttribute(phase, 1)); g.setAttribute('stroll', new InstancedBufferAttribute(stroll, 4));
    for (const a of ['coat', 'legs', 'extra', 'phase', 'stroll']) low.setAttribute(a, g.getAttribute(a)); const far = new InstancedMesh(low, m, n); far.instanceMatrix = mesh.instanceMatrix; const shade = new InstancedMesh(low, ghost, n); shade.instanceMatrix = mesh.instanceMatrix; shade.castShadow = true; shade.computeBoundingSphere(); shade.boundingSphere!.radius += 24; group.add(shade);
    const disc = new PlaneGeometry(1.5, 1.5).rotateX(-Math.PI / 2).translate(0, 0.02, 0); for (const a of ['phase', 'stroll']) disc.setAttribute(a, g.getAttribute(a)); const under = new InstancedMesh(disc, contact, n); under.instanceMatrix = mesh.instanceMatrix; under.renderOrder = 1;
    for (const x of [mesh, far, under]) { x.receiveShadow = true; x.computeBoundingSphere(); x.boundingSphere!.radius += 24; x.layers.set(MAIN_ONLY); group.add(x); } shown.push({ s: Number(k.split('|')[1]) * CELL, near: mesh, shade, far, under });
  }
  // full detail within about 70 m of the runner, simple shapes to 340 m, nobody beyond
  return { group, update(s) { for (const c of shown) { const a = c.s - s, b = a + CELL, close = a < 70 && b > -12; c.near.visible = c.shade.visible = close; c.under.visible = a < 130 && b > -12; c.far.visible = !close && a < 340 && b > -40; } } };
}
