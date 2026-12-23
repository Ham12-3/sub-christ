// What stands on bare railway land: relay cabinets, cable drums, stacks of sleepers and rail, ballast bags, small signs, and weeds. Places come from the map data; the objects are our own.
import { BufferGeometry, CylinderGeometry, DoubleSide, Group, InstancedMesh, MeshStandardNodeMaterial, Object3D, PlaneGeometry, SphereGeometry, TorusGeometry, type Material } from 'three/webgpu';
import { Fn, float, fract, mx_noise_float, smoothstep, uv, vec2, vec3 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Rng } from '../core/rng.ts';
import { MAIN_ONLY, NO_MIRROR } from '../render/layers.ts';
import type { StageData } from './data.ts';
import { clad, STYLE } from './heroes.ts';
import { bar, box, merge, tint } from './shapes.ts';

const GREY = 0x868d8c, CONC = 0x8d8981, WOOD = 0x4a3b2e, RUST = 0x5a3526;
function cabinet(w: number, h: number, doors: number): BufferGeometry {
  const p = [box(w + 0.24, 0.3, 0.86, 0, 0.12, 0, CONC), box(w, h, 0.62, 0, 0.27 + h / 2, 0, GREY), box(w + 0.1, 0.06, 0.74, 0, 0.3 + h, 0, 0x757c7c)];
  for (let i = 0; i < doors; i++) { const x = -w / 2 + ((i + 0.5) * w) / doors, d = w / doors; for (const s of [-1, 1]) { p.push(box(d - 0.05, h - 0.1, 0.025, x, 0.27 + h / 2, s * 0.32, 0x929998), box(0.03, 0.14, 0.05, x + d * 0.34, 0.3 + h * 0.52, s * 0.345, 0x2c3032)); for (let k = 0; k < 5; k++) p.push(box(d * 0.5, 0.014, 0.03, x, 0.42 + k * 0.045, s * 0.335, 0x5b6263)); } }
  p.push(box(0.2, 0.14, 0.03, 0, 0.27 + h * 0.76, 0.34, 0xd8b21e)); return merge(p);
}
function sleepers(): BufferGeometry { const p: BufferGeometry[] = []; for (let y = 0; y < 4; y++) for (let i = 0; i < 5 - (y === 3 ? 2 : 0); i++) p.push(box(2.5 - ((i * 7 + y) % 3) * 0.06, 0.13, 0.24, ((i * 5 + y * 3) % 4) * 0.05 - 0.08, 0.1 + y * 0.2, -0.62 + i * 0.31, (i + y) % 3 ? WOOD : 0x5b4a3a)); for (const x of [-0.8, 0.8]) for (let y = 1; y < 4; y++) p.push(box(0.09, 0.06, 1.5, x, 0 + y * 0.2, 0, 0x6b5a48)); return merge(p); }
function railPile(): BufferGeometry { const p: BufferGeometry[] = []; for (let i = 0; i < 5; i++) { const z = -0.5 + i * 0.24, l = 9 - (i % 3) * 0.8; p.push(box(l, 0.02, 0.14, (i % 2) * 0.3, 0.12, z, RUST), box(l, 0.12, 0.02, (i % 2) * 0.3, 0.19, z, RUST), box(l, 0.05, 0.07, (i % 2) * 0.3, 0.26, z, 0x6a4331)); } for (const x of [-3, 0, 3]) p.push(box(0.2, 0.12, 1.6, x, 0.04, 0, WOOD)); return merge(p); }
function drum(): BufferGeometry { const p = [tint(new CylinderGeometry(0.42, 0.42, 0.7, 18).rotateX(Math.PI / 2).translate(0, 0.72, 0), 0x17191b)]; for (const z of [-0.4, 0.4]) { p.push(tint(new CylinderGeometry(0.72, 0.72, 0.07, 20).rotateX(Math.PI / 2).translate(0, 0.72, z), 0x7d664b)); p.push(tint(new CylinderGeometry(0.1, 0.1, 0.09, 8).rotateX(Math.PI / 2).translate(0, 0.72, z), 0x222222)); } for (let i = 0; i < 6; i++) p.push(tint(new TorusGeometry(0.44, 0.03, 4, 18).translate(0, 0.72, -0.28 + i * 0.11), 0x232628)); return merge(p); }
function bags(): BufferGeometry { const p: BufferGeometry[] = []; for (const [x, z, r] of [[0, 0, 0], [0.98, 0.1, 0.3], [0.45, 0.95, 1.1]] as const) { const g = new SphereGeometry(0.6, 14, 9), a = g.getAttribute('position'); for (let i = 0; i < a.count; i++) { let u = a.getX(i), v = a.getY(i), w = a.getZ(i); const k = 0.5 / Math.max(Math.abs(u), Math.abs(w), 0.3), m = 0.62; u *= 1 + (k - 1) * m; w *= 1 + (k - 1) * m; v = Math.max(-0.42, Math.min(0.4, v)) + Math.sin(u * 9 + w * 7) * 0.018; a.setXYZ(i, u, v, w); } p.push(tint(g.rotateY(r).translate(x, 0.44, z), 0x8f8e86)); for (const [i, j] of [[-1, -1], [1, 1]] as const) p.push(bar([x + i * 0.36, 0.78, z + j * 0.36], [x + i * 0.18, 1.02, z + j * 0.18], 0.03, 0x355f8c, 0.07)); } return merge(p); }
function board(c: number): BufferGeometry { return merge([box(0.07, 1.7, 0.07, 0, 0.85, 0, 0x8d9395), box(0.5, 0.5, 0.03, 0, 1.62, 0.05, c), box(0.4, 0.09, 0.035, 0, 1.7, 0.055, 0x1c1c1c), box(0.28, 0.09, 0.035, 0, 1.55, 0.055, 0x1c1c1c)]); }
function phone(): BufferGeometry { return merge([box(0.09, 1.5, 0.09, 0, 0.75, 0, 0x7e8587), box(0.32, 0.46, 0.24, 0, 1.5, 0, 0xbfc3c0), box(0.36, 0.05, 0.3, 0, 1.75, 0, 0x8d9496), box(0.2, 0.2, 0.01, 0, 1.5, 0.125, 0x23282c)]); }
function trough(): BufferGeometry { const p: BufferGeometry[] = []; for (let i = 0; i < 6; i++) p.push(box(0.98, 0.17, 0.42, -2.5 + i, 0.05, ((i * 7) % 3) * 0.012, i % 4 === 2 ? 0x7c7870 : CONC)); p.push(box(0.98, 0.05, 0.4, 0.4, 0.12, 0.5, 0x7a766d)); return merge(p); }

/** A clump of dead winter weeds: thin stalks and seed heads drawn in the material on crossed cards. */
function weed(): { g: BufferGeometry; m: Material } {
  const g = mergeGeometries([0, 1, 2].map((i) => new PlaneGeometry(1.5, 1.3).translate(0, 0.62, 0.1).rotateY((i * Math.PI) / 3))), m = new MeshStandardNodeMaterial({ side: DoubleSide, roughness: 1, alphaTest: 0 }); m.alphaToCoverage = true;
  /* eslint-disable @typescript-eslint/no-explicit-any -- TSL node types do not compose through helper functions */
  const a = (Fn as any)(() => { const p: any = uv(), y: any = p.y; let k: any = float(0); for (let i = 0; i < 14; i++) { const h = 0.35 + ((i * 37) % 60) / 100, x0 = 0.5 + (((i * 53) % 21) - 10) * 0.011, lean = (((i * 29) % 19) - 9) * 0.045, x: any = float(x0).add(y.mul(lean)).add(y.mul(y).mul(lean * 0.6)), w: any = float(0.0042), stem: any = smoothstep(w.mul(1.7), w.mul(0.5), p.x.sub(x).abs()).mul(smoothstep(h, h - 0.02, y)), head: any = smoothstep(0.024, 0.008, vec2(p.x.sub(x), y.sub(h - 0.05).mul(0.34)).length().add(mx_noise_float(vec3(p.mul(70), i)).mul(0.012))); k = k.max(stem).max(head); } return k; })();
  m.opacityNode = a; m.colorNode = vec3(0.115, 0.078, 0.043).mul(fract(uv().y.mul(3.1)).mul(0.25).add(0.8)); /* eslint-enable */
  return { g, m };
}

export function buildTrackside(d: StageData, building: Material): Group {
  const group = new Group(), rng = new Rng(91), o = new Object3D(); group.name = 'trackside'; if (!d.verge) return group;
  const w = weed(), KINDS: Record<string, [BufferGeometry, number]> = { cabinet: [cabinet(1.3, 1.45, 2), 1], wide: [cabinet(2.5, 1.65, 4), 1.6], small: [cabinet(0.62, 0.95, 1), 0.6], sleepers: [sleepers(), 1.5], rails: [railPile(), 4.4], drum: [drum(), 0.8], bags: [bags(), 1.3], yellow: [board(0xd9ab1c), 0.3], white: [board(0xc9cac5), 0.3], phone: [phone(), 0.3], trough: [trough(), 2.6] };
  const mix: [string, number][] = [['weed', 15], ['cabinet', 3.4], ['small', 2.5], ['wide', 1.5], ['trough', 3], ['sleepers', 1.2], ['rails', 1], ['drum', 0.8], ['bags', 1], ['yellow', 0.9], ['white', 0.9], ['phone', 0.8]], total = mix.reduce((a, [, n]) => a + n, 0), lists = new Map<string, number[][]>();
  for (const v of d.verge) { let q = rng.next() * total, k = 'weed'; for (const [name, n] of mix) { q -= n; if (q < 0) { k = name; break; } } if (k !== 'weed' && KINDS[k]![1] > v[5]! + 0.5) k = v[5]! > 0.7 ? 'small' : 'weed'; const key = `${k}|${Math.floor(v[4]! / 200)}`; (lists.get(key) ?? lists.set(key, []).get(key)!).push(v); }
  const solid = new Map(Object.entries(KINDS).map(([k, [g]]) => [k, clad(g, STYLE.plain)]));
  for (const [key, list] of lists) {
    const k = key.split('|')[0]!, plant = k === 'weed', many = plant ? 4 : 1, i = new InstancedMesh(plant ? w.g : solid.get(k)!, plant ? w.m : building, list.length * many); let n = 0;
    for (const [x, y, z, h] of list) for (let j = 0; j < many; j++) { const s = plant ? rng.range(0.28, 0.72) : 1; o.position.set(x! + (plant ? rng.range(-1.1, 1.1) : 0), y!, z! + (plant ? rng.range(-1.1, 1.1) : 0)); o.rotation.set(0, plant ? rng.range(0, 6.28) : -h! + Math.PI / 2 + rng.range(-0.06, 0.06) + (rng.chance(0.5) ? Math.PI : 0), 0); o.scale.setScalar(s); o.updateMatrix(); i.setMatrixAt(n++, o.matrix); }
    i.receiveShadow = true; i.castShadow = !plant; i.layers.set(plant ? MAIN_ONLY : NO_MIRROR); i.computeBoundingSphere(); i.userData['s'] = Number(key.split('|')[1]) * 200; group.add(i);
  }
  return group;
}
/** Skip what is too far off to make out. */
export function updateTrackside(g: Group, s: number): void { for (const o of g.children) { const a = (o.userData['s'] as number) - s; o.visible = a < 260 && a + 200 > -30; } }
