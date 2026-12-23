// Carved and living figures too small for their own file elsewhere: the crowned queens in the niches of the Eleanor Cross, and the pigeons of Trafalgar Square.
// Shapes are our own, after the photos in refs/charing-cross (182031860) and refs/trafalgar-square.
import { BufferAttribute, BufferGeometry, Color, Group, InstancedMesh, MeshStandardNodeMaterial, Object3D, type Material } from 'three/webgpu';
import { Rng } from '../core/rng.ts';
import { MAIN_ONLY, NO_MIRROR } from '../render/layers.ts';
import type { StageData } from './data.ts';
import type { Track } from './track.ts';
import { egg, limb, melt, sculpt } from './trafalgar-kit.ts';

/** A queen in a long gown and mantle, 2 m tall, looking along +z. `book` changes what she holds. */
const queen = (book: boolean): BufferGeometry => sculpt((x, y, z) => {
  const a = Math.atan2(x, z), X = Math.abs(x), low = Math.max(0, Math.min(1, (1.25 - y) / 1.25)), fold = (Math.sin(a * 9 + y * 1.4) * 0.6 + Math.sin(a * 5 - y * 2.2) * 0.4) * 0.03 * low;
  const gown = limb(x, y, z * 1.12, [0, 0.12, 0], [0, 1.2, 0], 0.37, 0.185) + fold, sway = limb(x, y, z, [0.24, 0.5, 0.16], [-0.2, 1.22, 0.14], 0.07, 0.05) - Math.sin(y * 30 + x * 14) * 0.006; // mantle drawn across the skirt
  const chest = melt(0.1, egg(x, y, z, 0, 1.38, 0, 0.215, 0.26, 0.15), egg(X, y, z, 0.17, 1.52, 0, 0.12, 0.09, 0.11)), cloak = egg(x, y, z, 0, 1.0, -0.13, 0.33, 0.72, 0.13) + Math.sin(x * 34) * 0.01 * low;
  const right = melt(0.04, limb(x, y, z, [0.26, 1.48, 0], [0.33, 1.14, 0.05], 0.075, 0.068), limb(x, y, z, [0.33, 1.14, 0.05], book ? [0.08, 1.27, 0.23] : [0.3, 0.93, 0.22], 0.066, 0.042)), left = melt(0.04, limb(x, y, z, [-0.26, 1.48, 0], [-0.32, 1.16, 0.07], 0.075, 0.068), limb(x, y, z, [-0.32, 1.16, 0.07], [-0.09, 1.3, 0.24], 0.066, 0.042));
  const held = book ? Math.max(Math.abs(x) - 0.12, Math.abs(y - 1.27) - 0.045, Math.abs(z - 0.26) - 0.09) : Math.hypot(x + 0.09, y - 1.38, z - 0.25) - 0.085;
  const head = melt(0.04, egg(x, y, z, 0, 1.8, 0.02, 0.092, 0.125, 0.105), limb(x, y, z, [0, 1.6, 0], [0, 1.72, 0.01], 0.055, 0.05), egg(x, y, z, 0, 1.78, 0.122, 0.014, 0.03, 0.02)), hair = melt(0.04, egg(x, y, z, 0, 1.83, -0.03, 0.115, 0.115, 0.11), limb(X, y, z, [0.095, 1.8, -0.02], [0.13, 1.55, -0.03], 0.045, 0.04)) + Math.sin(y * 50 + a * 6) * 0.004;
  const ring = Math.hypot(x, z + 0.01), points = 1.965 + Math.max(0, Math.cos(a * 6)) * 0.07, crown = Math.max(Math.abs(ring - 0.118) - 0.02, 1.885 - y, y - points);
  return Math.min(Math.max(melt(0.04, Math.min(melt(0.07, gown, chest), sway), cloak, right, left, head), -y), held, hair, crown);
}, [-0.5, -0.06, -0.42], [0.5, 2.12, 0.46], 0.034);

/** Give a carved shape to the building material without losing its smooth normals. */
function carved(g: BufferGeometry, style: number, rgb: number): BufferGeometry {
  const n = g.getAttribute('position').count, look = new Float32Array(n * 4); for (let i = 0; i < n; i++) look.set([style / 255, (rgb >> 16) / 255, ((rgb >> 8) & 255) / 255, (rgb & 255) / 255], i * 4);
  g.setAttribute('look', new BufferAttribute(look, 4)); g.setAttribute('wall', new BufferAttribute(new Float32Array(n * 4), 4)); g.computeBoundingSphere(); return g;
}
/** Eight queens round the middle stage and eight small figures round the stage above, for a cross standing at (x, y, z). */
export function queens(building: Material, x: number, y: number, z: number): InstancedMesh[] {
  const o = new Object3D(); return [false, true].map((book, k) => {
    const m = new InstancedMesh(carved(queen(book), 15, 0x9c907c), building, 8); let n = 0;
    for (let i = k; i < 8; i += 2) { const a = ((i + 1) / 8) * Math.PI * 2; for (const [r, h, s] of [[1.2, 5.62, 1.16], [0.86, 9.95, 0.82]] as const) { o.position.set(x + Math.cos(a) * r, y + h, z + Math.sin(a) * r); o.rotation.set(0, Math.PI / 2 - a, 0); o.scale.setScalar(s); o.updateMatrix(); m.setMatrixAt(n++, o.matrix); } }
    m.name = 'eleanor-queens'; m.castShadow = m.receiveShadow = true; m.layers.set(NO_MIRROR); m.computeBoundingSphere(); return m;
  });
}

const pigeon = (peck: boolean): BufferGeometry => sculpt((x, y, z) => {
  const X = Math.abs(x), h: [number, number, number] = peck ? [0, 0.075, 0.17] : [0, 0.245, 0.1];
  return melt(0.03, egg(x, y, z, 0, 0.135, 0, 0.062, 0.062, 0.12), limb(x, y, z, [0, 0.16, 0.07], h, 0.038, 0.024), egg(x, y, z, h[0], h[1], h[2] + 0.008, 0.024, 0.025, 0.032), limb(x, y, z, [0, 0.13, -0.09], [0, 0.1, -0.2], 0.034, 0.016), limb(X, y, z, [0.022, 0.09, 0], [0.024, -0.01, 0.01], 0.008, 0.007));
}, [-0.09, -0.02, -0.25], [0.09, 0.3, 0.26], 0.016);
/** Pigeons between the people at the edge of the crowd, in loose groups, clear of the running line. */
export function pigeons(d: StageData, t: Track): Group {
  const group = new Group(), rng = new Rng(63), o = new Object3D(), spots: [number, number, number][] = [], c = new Color(), end = [3052, 3066, 3080, 3094, 3104].map((s) => t.at(s));
  for (const [x, y, z] of d.crowd) { const k = Math.min(...end.map((p) => Math.hypot(p.x - x!, p.z - z!))); if (k > 5 && k < 22 && Math.hypot(x! + 232.5, z! + 58) > 10 && rng.chance(0.2)) spots.push([x!, y!, z!]); }
  for (const p of end) { const s = t.at(3052 + 13 * end.indexOf(p), rng.chance(0.5) ? 6.4 : -6.4); spots.push([s.x, s.y, s.z]); }
  const at = spots.flatMap(([x, y, z]) => Array.from({ length: 2 + Math.floor(rng.next() * 6) }, () => [x + rng.range(-2.2, 2.2), y, z + rng.range(-2.2, 2.2)] as const)).filter(([x, , z]) => end.every((p, i) => { const q = end[i + 1]; if (!q) return true; const L = Math.hypot(q.x - p.x, q.z - p.z), a = Math.max(0, Math.min(1, ((x - p.x) * (q.x - p.x) + (z - p.z) * (q.z - p.z)) / (L * L))); return Math.hypot(x - p.x - (q.x - p.x) * a, z - p.z - (q.z - p.z) * a) > 5.3; }));
  for (const peck of [false, true]) {
    const mine = at.filter((_, i) => (i % 5 < 2) === peck), m = new InstancedMesh(pigeon(peck), new MeshStandardNodeMaterial({ roughness: 0.7 }), mine.length);
    mine.forEach(([x, y, z], i) => { o.position.set(x, y + 0.005, z); o.rotation.set(0, rng.range(0, 6.28), 0); o.scale.setScalar(rng.range(0.92, 1.12)); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.set([0x57585b, 0x47484c, 0x6c6e71, 0x3a3532, 0x8d8a85][Math.floor(rng.next() * 5)]!)); });
    m.castShadow = m.receiveShadow = true; m.layers.set(MAIN_ONLY); m.computeBoundingSphere(); group.add(m);
  }
  group.name = 'pigeons'; return group;
}
