// Christmas beside the viaduct: lit firs and strings of bulbs on the real roof terraces next to the line, a garland along the canopies at London Bridge,
// and firs in tubs on the station platforms. The terraces are flat roofs near rail level, chosen from OpenStreetMap and LIDAR in tools/geo/build_stage6.py.
import { BufferAttribute, BufferGeometry, CylinderGeometry, DoubleSide, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, IcosahedronGeometry, Quaternion, Vector3, type Material } from 'three/webgpu';
import { attribute, float, mix, texture, uv, vec3 } from 'three/tsl';
import { MAIN_ONLY } from '../render/layers.ts';
import type { StageData } from './data.ts';
import { clad, STYLE } from './heroes.ts';
import { bar, merge, tint } from './shapes.ts';
import { canopyEdges } from './landmark-station.ts';
import type { Track } from './track.ts';
import { needles } from './tree.ts';
import { dice, type N } from './trafalgar-kit.ts';

type P3 = [number, number, number];

const FIR = 2.7; // height of the model in metres, scaled a little either way for each tree
const spread = (f: number): number => 0.92 * (1 - f) ** 0.85 + 0.03;
/** A garden-centre fir: rings of drooping sprays with a curtain of shoots under each. */
function fir(): BufferGeometry {
  const pos: number[] = [], nor: number[] = [], uvs: number[] = [], r = dice(5), put = (p: P3, n: P3, u: number, v: number) => { pos.push(...p); const l = Math.hypot(...n); nor.push(n[0] / l, n[1] / l, n[2] / l); uvs.push(u, v); };
  for (let h = 0.3; h < FIR - 0.12; h += 0.2 - (h / FIR) * 0.08) { const f = h / FIR, R = spread(f), n = Math.round(12 - f * 6), a0 = r() * 6.28; for (let k = 0; k < n; k++) {
    const a = a0 + ((k + r() * 0.7) / n) * 6.2832, c = Math.sin(a), s = Math.cos(a), L = R * (0.8 + r() * 0.3), w = 0.1 + L * 0.2, y1 = h - L * (0.34 - f * 0.5), P = (x: number, y: number, q: number): P3 => [c * x + s * q, y - Math.abs(q) * 0.4, s * x - c * q], up: P3 = [c * 0.7, 0.8, s * 0.7];
    for (const [x, y, q, u, v] of [[0.02, h, -w, 0, 1], [L, y1, -w, 1, 1], [L, y1, w, 1, 0.5], [0.02, h, -w, 0, 1], [L, y1, w, 1, 0.5], [0.02, h, w, 0, 0.5]] as const) put(P(x, y, q), up, u, v);
    for (const [x, y, u, v] of [[0.02, h - w * 1.5, 0, 0.03], [L, y1 - w * 1.5, 1, 0.03], [L, y1, 1, 0.485], [0.02, h - w * 1.5, 0, 0.03], [L, y1, 1, 0.485], [0.02, h, 0, 0.485]] as const) put(P(x, y, 0), [c, 0.3, s], u, v); } }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2)); g.computeBoundingSphere(); return g;
}

export function buildFestive(d: StageData, t: Track, building: Material, lamps: { value: number }): Group {
  const group = new Group(), dusk = lamps as unknown as N, r = dice(24), bulbs: P3[] = [], solid: BufferGeometry[] = [], firs: { p: P3; k: number; a: number }[] = []; group.name = 'festive';
  const tree = (p: P3, k: number): void => {
    const a = r() * 6.28; firs.push({ p, k, a }); solid.push(tint(new CylinderGeometry(0.27, 0.2, 0.4, 10).translate(p[0], p[1] + 0.2, p[2]), 0x5b3a26), tint(new CylinderGeometry(0.02, 0.05, FIR * k * 0.95, 5).translate(p[0], p[1] + (FIR * k) / 2, p[2]), 0x4a3424));
    for (let i = 0; i < 150 * k; i++) { const f = i / (150 * k), R = spread(f) * 0.92 * k, q = i * 0.62 + r() * 0.3; bulbs.push([p[0] + Math.sin(q) * R, p[1] + (0.25 + f * (FIR - 0.2)) * k, p[2] + Math.cos(q) * R]); }
  };
  /** A cord with a bulb every 45 cm, sagging between posts. */
  const cord = (a: P3, b: P3, sag: number): void => { const L = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(2, Math.round(L / 0.45)), at = (f: number): P3 => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f - Math.sin(f * Math.PI) * sag, a[2] + (b[2] - a[2]) * f]; for (let i = 0; i < n; i++) { const p = at((i + 0.5) / n); bulbs.push([p[0], p[1] - 0.05, p[2]]); } for (let i = 0; i < 6; i++) solid.push(bar(at(i / 6), at((i + 1) / 6), 0.014, 0x15171a)); };
  for (const [x, y, z, k, edge] of d.terraces) {
    if (k < 0) { for (let i = 2; i < edge.length; i += 2) cord([edge[i - 2]!, y, edge[i - 1]!], [edge[i]!, y, edge[i + 1]!], 0.13); continue; }
    if (k) tree([x, y, z], k); const post = (i: number): P3 => [edge[i * 2]!, y + 2.5, edge[i * 2 + 1]!], n = edge.length / 2;
    for (let i = 0; i < n; i++) { const p = post(i); solid.push(bar([p[0], y, p[2]], p, 0.045, 0x24282b)); if (i) cord(post(i - 1), p, 0.32); }
  }
  // London Bridge: a sagging string under both edges of every canopy near the line, and firs on the two nearest islands
  for (const { left, right } of canopyEdges(t)) for (const e of [left, right]) for (let i = 1; i < e.length; i++) cord(e[i - 1]!, e[i]!, 0.16);
  for (const [s, off] of [[-262, -10.2], [-150, -9.6], [-31, -11.5], [-196, 9], [-88, 12.4]] as const) { const p = t.at(s, off, 0.93); tree([p.x, p.y, p.z], 0.95); }

  const leaf = new MeshStandardNodeMaterial({ roughness: 0.85, side: DoubleSide }), tx: N = texture(needles()); leaf.alphaToCoverage = true; leaf.colorNode = tx.rgb.mul(uv().x.mul(0.5).add(0.32)); leaf.opacityNode = tx.a.mul(1.7).clamp(0, 1); leaf.emissiveNode = vec3(0.86, 0.6, 0.12).mul(tx.g).mul(uv().x).mul(mix(float(0.05), float(0.5), dusk));
  const trees = new InstancedMesh(fir(), leaf, firs.length), m = new Matrix4(), q = new Quaternion(), Y = new Vector3(0, 1, 0); firs.forEach(({ p, k, a }, i) => trees.setMatrixAt(i, m.compose(new Vector3(...p), q.setFromAxisAngle(Y, a), new Vector3(k, k, k)))); trees.frustumCulled = false; trees.receiveShadow = true; trees.layers.set(MAIN_ONLY); trees.name = 'firs';
  const stand = new Mesh(clad(merge(solid), STYLE.plain), building); stand.layers.set(MAIN_ONLY); stand.name = 'festive-stands';
  const glow = new MeshBasicNodeMaterial(), warm: N = (attribute('warm', 'float') as N); glow.colorNode = mix(vec3(1, 0.6, 0.24), vec3(1, 0.78, 0.5), warm).mul(warm.mul(0.6).add(0.7)).mul(mix(float(3.2), float(6.5), dusk));
  const dot = new IcosahedronGeometry(0.034, 0), lights = new InstancedMesh(dot, glow, bulbs.length); const w = new Float32Array(bulbs.length); bulbs.forEach((p, i) => { w[i] = r(); lights.setMatrixAt(i, m.makeTranslation(...p)); }); dot.setAttribute('warm', new InstancedBufferAttribute(w, 1)); lights.frustumCulled = false; lights.layers.set(MAIN_ONLY); lights.name = 'festive-bulbs';
  group.add(trees, stand, lights); return group;
}
