// Things that make the river bank alive: bare plane trees where LIDAR shows trees, lamp standards with strings of bulbs, the winter market and boats.
import { BufferAttribute, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DoubleSide, Group, InstancedMesh, Mesh, MeshPhysicalNodeMaterial, MeshStandardNodeMaterial, Object3D, OctahedronGeometry, SphereGeometry, SRGBColorSpace, Vector3, type Material, type Texture } from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { float, fwidth, mix, normalLocal, smoothstep, texture, transformNormalToView, uniform, uv, vec3 } from 'three/tsl';
import { Rng } from '../core/rng.ts';
import { MAIN_ONLY } from '../render/layers.ts';
import type { StageData } from './data.ts';
import { barges, riverBus, steamer, tripper, wakes } from './southbank-boats.ts';
import { gardens, ground } from './southbank-gardens.ts';
import { kitMaterial, Pen, pools, type Pool } from './southbank-kit.ts';
import { carousel, market, stands } from './southbank-market.ts';
import type { Track } from './track.ts';

function twigs(): CanvasTexture {
  const c = document.createElement('canvas'), S = 1024; c.width = c.height = S; const g = c.getContext('2d')!, r = new Rng(11); g.fillStyle = 'rgba(62,54,47,0)'; g.fillRect(0, 0, S, S); g.strokeStyle = '#3e362f'; g.lineCap = 'round';
  const grow = (x: number, y: number, a: number, len: number, w: number): void => { if (len < 30) return; const bx = x + Math.cos(a) * len, by = y + Math.sin(a) * len; g.lineWidth = Math.max(1.5, w); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo((x + bx) / 2 + r.range(-7, 7), (y + by) / 2 + r.range(-7, 7), bx, by); g.stroke(); const n = len > 90 ? 4 : 3; for (let i = 0; i < n; i++) grow(x + (bx - x) * r.range(0.3, 1), y + (by - y) * r.range(0.3, 1), a + r.range(-0.7, 0.7), len * r.range(0.55, 0.8), w * r.range(0.5, 0.7)); };
  for (const a of [-1.57, -1.95, -1.2]) grow(S / 2, S - 4, a, 300, 9);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t;
}
/** A tree 1 unit high: trunk, forking limbs and cards of fine twigs that follow each limb. */
function tree(seed: number): { wood: BufferGeometry; crown: BufferGeometry } {
  const r = new Rng(seed), limbs: BufferGeometry[] = [], cards: BufferGeometry[] = [], up = new Vector3(0, 1, 0), o = new Object3D();
  const limb = (from: Vector3, d: Vector3, len: number, w: number, level: number): void => {
    o.position.copy(from).addScaledVector(d, len / 2); o.quaternion.setFromUnitVectors(up, d); o.updateMatrix(); limbs.push(new CylinderGeometry(w * 0.62, w, len, level < 2 ? 6 : 3, 1, true).applyMatrix4(o.matrix));
    if (level >= 2) for (const k of [level === 2 ? 0.3 : 0.15]) { const s = len * r.range(1.15, 1.5), g = new BufferGeometry(), h = s / 2; g.setAttribute('position', new BufferAttribute(new Float32Array([-h, 0, 0, h, 0, 0, h, s, 0, -h, s, 0]), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2)); g.setAttribute('normal', new BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.rotateY(r.range(0, 3.14)); o.position.copy(from).addScaledVector(d, len * k); o.updateMatrix(); const n = g.applyMatrix4(o.matrix), a = n.getAttribute('normal'); for (let i = 0; i < 4; i++) a.setXYZ(i, d.x * 0.5, 0.86, d.z * 0.5); cards.push(n); }
    if (level === 3) return;
    const n = level === 0 ? 5 : 3, end = from.clone().addScaledVector(d, len), spin = r.range(0, 6.28);
    for (let i = 0; i < n; i++) { const a = spin + (i * 6.283) / n + r.range(-0.4, 0.4), k = level === 0 ? r.range(0.75, 1) : r.range(0.5, 1), side = level === 0 ? r.range(0.3, 0.75) : r.range(0.35, 0.8), v = d.clone().addScaledVector(new Vector3(Math.cos(a), 0.12, Math.sin(a)), side).normalize(); limb(from.clone().lerp(end, k), v, len * (level === 0 ? r.range(0.75, 0.95) : r.range(0.6, 0.8)), w * 0.5, level + 1); }
  };
  limb(new Vector3(0, 0, 0), up.clone(), 0.3, 0.021, 0);
  return { wood: mergeGeometries(limbs), crown: mergeGeometries(cards) };
}

/** The empty parts of a cut-out picture are black and darken it from afar. Dividing by how much is filled gives the true colour back. */
const bare = (map: Texture) => { const t = texture(map, uv()); return t.rgb.div(t.a.max(0.04)).clamp(0, 1); };
function treeMaterials(): { wood: MeshStandardNodeMaterial; crown: MeshStandardNodeMaterial } {
  const wood = new MeshStandardNodeMaterial({ color: 0x463d35, roughness: 0.95 }), crown = new MeshStandardNodeMaterial({ map: twigs(), roughness: 1, side: DoubleSide, alphaTest: 0 }); crown.alphaToCoverage = true; crown.colorNode = bare(crown.map!);
  // both sides of a twig card take the same light from the sky, so a crown is one colour; close up each twig gets a clean edge instead of a dithered one
  crown.normalNode = transformNormalToView(vec3(0, 0.8, 0.6)); { const tw = texture(crown.map!, uv()).a, fine = fwidth(uv()).length().mul(1024); crown.opacityNode = mix(tw.pow(1.25).mul(0.72), tw.sub(0.45).div(fwidth(tw).max(0.02)).add(0.5).clamp(0, 1), smoothstep(2.6, 0.9, fine)); }
  return { wood, crown };
}
/** Sprays of small evergreen and dead leaves on thin stems, for shrubs that keep some cover in winter. */
function leaves(): CanvasTexture {
  const c = document.createElement('canvas'), S = 512; c.width = c.height = S; const g = c.getContext('2d')!, r = new Rng(29); g.fillStyle = 'rgba(52,54,34,0)'; g.fillRect(0, 0, S, S); g.lineCap = 'round';
  const leaf = (x: number, y: number, a: number, l: number, tone: string): void => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = tone; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * 0.5, l * 0.34, l, 0); g.quadraticCurveTo(l * 0.5, -l * 0.34, 0, 0); g.fill(); g.restore(); };
  const stem = (x: number, y: number, a: number, len: number, w: number): void => { let px = x, py = y, b = a; const n = Math.round(len / 13); g.strokeStyle = '#4b4030'; for (let i = 0; i < n; i++) { b += r.range(-0.16, 0.16); const qx = px + Math.cos(b) * 13, qy = py + Math.sin(b) * 13; g.lineWidth = Math.max(1.2, w * (1 - i / n)); g.beginPath(); g.moveTo(px, py); g.lineTo(qx, qy); g.stroke(); if (i > n * 0.15) for (const s of [-1, 1]) if (r.chance(0.86)) { const k = r.range(0.7, 1.35), t: [number, number, number] = r.chance(0.17) ? [96, 70, 40] : r.chance(0.3) ? [84, 90, 52] : [48, 62, 36]; leaf(qx, qy, b + s * r.range(0.5, 1.2), r.range(13, 25), `rgb(${t.map((v) => Math.round(v * k)).join(',')})`); } if (w > 3 && r.chance(0.42)) stem(qx, qy, b + r.pick([-1, 1]) * r.range(0.4, 0.9), len * (1 - i / n) * r.range(0.45, 0.8), w * 0.55); px = qx; py = qy; } };
  for (const a of [-1.57, -2.1, -1.05, -1.8, -1.3, -2.5, -0.65]) stem(S / 2 + r.range(-24, 24), S - 4, a, Math.abs(a + 1.57) > 0.7 ? 270 : 440, 5);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t;
}
/** A shrub 1 unit high: many stems from the ground, leaning outwards, with an uneven top. */
function shrub(seed: number): BufferGeometry {
  const r = new Rng(seed), pos: number[] = [], nor: number[] = [], uvs: number[] = [], idx: number[] = [];
  for (let i = 0; i < 30; i++) { const a = i * 2.4 + r.range(-0.3, 0.3), f = Math.sqrt((i + 0.5) / 30), R = f * 0.5, lean = f * 0.42 + r.range(-0.1, 0.1), h = (1 - 0.42 * f * f) * r.range(0.62, 1), w = h * r.range(0.42, 0.6), y0 = -0.04 + (f < 0.5 ? r.range(0, 0.22) : 0), cx = Math.cos(a) * R * 0.75, cz = Math.sin(a) * R * 0.75, t = a + Math.PI / 2 + r.range(-0.9, 0.9), ux = Math.cos(t) * w, uz = Math.sin(t) * w, tx = Math.cos(a) * lean * h, tz = Math.sin(a) * lean * h, b = pos.length / 3;
    for (const [s, v] of [[-1, 0], [1, 0], [1, 1], [-1, 1]] as const) { pos.push(cx + ux * s + tx * v, y0 + h * v, cz + uz * s + tz * v); const n = new Vector3(Math.cos(a) * f * 0.8, 0.35 + v * 0.6, Math.sin(a) * f * 0.8).normalize(); nor.push(n.x, n.y, n.z); uvs.push((s + 1) / 2, v); } idx.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  const g = new BufferGeometry(), F = (v: number[], n: number) => new BufferAttribute(new Float32Array(v), n); g.setAttribute('position', F(pos, 3)); g.setAttribute('normal', F(nor, 3)); g.setAttribute('uv', F(uvs, 2)); g.setIndex(idx); return g;
}
const SHRUB = 5.6;
/** Bare winter trees at the places and heights the map gives, skipped when far off. */
export function plant(trees: [number, number, number, number][], shade: boolean): { group: Group; update(x: number, z: number): void } {
  const group = new Group(), made = treeMaterials(), wood = made.wood, crown = new MeshPhysicalNodeMaterial({ map: made.crown.map, side: DoubleSide, roughness: 1 }), kinds = [tree(1), tree(2), tree(3)], cells = new Map<string, [number, number, number, number][]>(), o = new Object3D(), rng = new Rng(3), all: { x: number; z: number; o: InstancedMesh }[] = [];
  const leafy = new MeshPhysicalNodeMaterial({ map: leaves(), side: DoubleSide, roughness: 1 }), bushes = [shrub(5), shrub(6), shrub(7)]; leafy.alphaToCoverage = true; leafy.specularIntensityNode = crown.specularIntensityNode = float(0); { const a = texture(leafy.map!, uv()).a; leafy.opacityNode = a.sub(0.4).div(fwidth(a).max(0.05)).add(0.5).clamp(0, 1); leafy.colorNode = bare(leafy.map!).mul(vec3(1.5, 1.45, 1.35)).mul(uv().y.mul(0.8).add(0.3)); leafy.normalNode = transformNormalToView(normalLocal); }
  crown.colorNode = bare(made.crown.map!).mul(vec3(0.95, 0.82, 0.7)); crown.alphaToCoverage = true; crown.normalNode = made.crown.normalNode; crown.opacityNode = made.crown.opacityNode; // no gloss: twigs do not shine in low sun
  trees.forEach((q, i) => { const k = `${q[3] < SHRUB ? 3 + (i % 3) : i % 3}|${Math.floor(q[0] / 120)}|${Math.floor(q[2] / 120)}`; (cells.get(k) ?? cells.set(k, []).get(k)!).push(q); });
  for (const [k, list] of cells) { const low = Number(k[0]) > 2, v = kinds[Number(k[0]) % 3]!, [, cx, cz] = k.split('|').map(Number), parts: [BufferGeometry, Material][] = low ? [[bushes[Number(k[0]) % 3]!, leafy]] : [[v.wood, wood], [v.crown, crown]]; for (const [g, m] of parts) { const i = new InstancedMesh(g, m, list.length); list.forEach(([x, y, z, h], n) => { o.position.set(x, y - 0.2, z); o.rotation.set(0, (x * 7.3 + z * 3.1) % 6.28, 0); const w = h * rng.range(0.9, 1.15) * (low ? 1.25 : 1); o.scale.set(w, low ? h * 0.72 : h, w); o.updateMatrix(); i.setMatrixAt(n, o.matrix); }); i.castShadow = shade; i.receiveShadow = true; i.computeBoundingSphere(); group.add(i); all.push({ x: (cx! + 0.5) * 120, z: (cz! + 0.5) * 120, o: i }); } }
  return { group, update(x, z) { for (const c of all) c.o.visible = Math.hypot(c.x - x, c.z - z) < 420; } };
}

export function buildNature(d: StageData, t: Track, building: Material, lamps: { value: number }): { group: Group; update(x: number, z: number): void } {
  const group = new Group(), dusk = lamps as unknown as ReturnType<typeof uniform>, o = new Object3D(), rng = new Rng(3);
  const { wood, crown } = treeMaterials();
  const put = (g: BufferGeometry, m: Material, list: { x: number; y: number; z: number; s?: number; sy?: number; ry?: number }[], cast = false) => { if (!list.length) return; const i = new InstancedMesh(g, m, list.length); list.forEach((p, k) => { o.position.set(p.x, p.y, p.z); o.rotation.set(0, p.ry ?? 0, 0); o.scale.set(p.s ?? 1, p.sy ?? p.s ?? 1, p.s ?? 1); o.updateMatrix(); i.setMatrixAt(k, o.matrix); }); i.castShadow = cast; i.receiveShadow = true; i.computeBoundingSphere(); if (m === crown || m.name === 'bulb') i.layers.set(MAIN_ONLY); group.add(i); };
  // trees, in cells of 300 m so far ones can be skipped
  const kinds = [tree(1), tree(2), tree(3)], cells = new Map<string, { x: number; y: number; z: number; s: number; sy: number; ry: number }[]>();
  d.trees.forEach(([x, y, z, tall], i) => { const h = Math.max(12, tall); const k = `${i % 3}|${Math.floor(x / 300)}|${Math.floor(z / 300)}`; (cells.get(k) ?? cells.set(k, []).get(k)!).push({ x, y: y - 0.2, z, s: h * rng.range(0.9, 1.15), sy: h * 1.02, ry: rng.range(0, 6.28) }); });
  const park = gardens(new Pen(), d), planted: typeof d.trees = park.trees.map((p) => [p.x, p.y, p.z, p.h]);
  planted.forEach(([x, y, z, h], i) => { const k = `${i % 3}|${Math.floor(x / 300)}|${Math.floor(z / 300)}`; (cells.get(k) ?? cells.set(k, []).get(k)!).push({ x, y: y - 0.1, z, s: h * rng.range(0.85, 1.1), sy: h, ry: rng.range(0, 6.28) }); });
  const woods: { x: number; z: number; o: Object3D; wood: boolean }[] = []; for (const [k, list] of cells) { const v = kinds[Number(k[0])]!, at = group.children.length, [, cx, cz] = k.split('|').map(Number); put(v.wood, wood, list); put(v.crown, crown, list); for (const o of group.children.slice(at)) woods.push({ x: (cx! + 0.5) * 300, z: (cz! + 0.5) * 300, o, wood: (o as Mesh).material === wood }); }
  // lamp standards with a globe, and strings of bulbs between them
  const iron = new MeshStandardNodeMaterial({ color: 0x1c1f22, roughness: 0.55, metalness: 0.5 }), globe = new MeshStandardNodeMaterial({ color: 0xfff1dc, roughness: 0.3 }), bulb = new MeshStandardNodeMaterial({ color: 0x3a2a14, name: 'bulb' });
  globe.emissiveNode = vec3(1, 0.78, 0.5).mul(mix(0.5, 5.5, dusk as never)); bulb.emissiveNode = vec3(1, 0.72, 0.4).mul(mix(1.5, 9, dusk as never));
  const post = mergeGeometries([new CylinderGeometry(0.05, 0.11, 4.2, 5, 1, true).translate(0, 2.1, 0), new CylinderGeometry(0.22, 0.3, 0.7, 6, 1, true).translate(0, 0.35, 0), new CylinderGeometry(0.12, 0.05, 0.3, 5, 1, true).translate(0, 4.25, 0)]);
  put(post, iron, d.quay.map(([x, y, z]) => ({ x, y, z }))); put(new SphereGeometry(0.27, 8, 5).translate(0, 4.6, 0), globe, d.quay.map(([x, y, z]) => ({ x, y, z })));
  const bulbs: { x: number; y: number; z: number }[] = []; for (let i = 1; i < d.quay.length; i++) { const a = d.quay[i - 1]!, b = d.quay[i]!, L = Math.hypot(a[0] - b[0], a[2] - b[2]); if (L > 30) continue; for (let k = 1; k < 16; k++) { const f = k / 16; bulbs.push({ x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f + 4.25 - Math.sin(f * Math.PI) * 1.1, z: a[2] + (b[2] - a[2]) * f }); } }
  put(new OctahedronGeometry(0.085), bulb, bulbs);
  // winter market along the walk, a roundabout by the Eye, and river traffic
  const kit = kitMaterial(lamps), piece = (name: string, draw: (k: Pen) => void, layer: number = 0) => { const k = new Pen(); draw(k); for (const m of k.meshes(name, kit, building, false)) { m.layers.set(layer); group.add(m); } };
  const row = stands(d, [2330, 2345, 2360].flatMap((s) => [-30, -15, 0, 15].map((r) => t.at(s, r)))), split = t.at(2345);
  for (const [name, z0, z1] of [['market-west', split.z, 999], ['market-east', 150, split.z], ['market-far', -999, 150]] as const) piece(name, (k) => { market(k, row.filter((p) => p.z >= z0 && p.z < z1)); if (z1 === 999) carousel(k, 367, ground(367, 432), 432); }, MAIN_ONLY);
  // x, z, bearing of the bow (degrees from east towards south), kind, moving
  const fleet: [number, number, number, (k: Pen, seed: number) => void, boolean][] = [[354, 102, 104, riverBus, true], [262, 372, 104, riverBus, true], [119, 373, 98, steamer, false], [104, 300, 100, tripper, false], [232, 560, -80, tripper, true], [214, 300, 108, barges, false], [420, -40, -36, barges, false], [470, 60, 131, tripper, false], [330, -96, 140, steamer, false], [560, -150, 150, tripper, true], [140, 640, 98, barges, false]];
  for (const [name, side] of [['boats-west', 1], ['boats-east', -1]] as const) piece(name, (k) => fleet.forEach(([x, z, a, draw], i) => { if (Math.sign(z - 215) === side) { k.frame(x, d.water, z, a); draw(k, i + 3); } }));
  group.add(wakes(fleet.filter((f) => f[4]).map(([x, z, turn, draw]) => ({ x, z, turn, length: draw === riverBus ? 32 : 27, beam: draw === riverBus ? 8 : 5, tail: draw === riverBus ? 70 : 34 })), d.water));
  // light on the walk from its lamps and from each stall
  const glow: Pool[] = [...park.pools]; for (const [x, y, z] of d.quay) if (x > 300 && x < 760 && z > -40 && z < 600) glow.push({ x: x + 0.3, z, y: y - 0.02, r: 9, color: 0xffb468, power: 0.5 }); for (const s of row) { const a = ((s.ry + 90) * Math.PI) / 180; glow.push({ x: s.x + Math.cos(a) * 2.6, z: s.z + Math.sin(a) * 2.6, y: s.y, r: 5.4, color: s.kind === 4 ? 0xffc890 : 0xff8038, power: 0.75 }); } group.add(pools(glow, lamps));
  // strings of lights wound through the crowns of the trees along the river
  const colours = [0xffb868, 0x5a86ff, 0xffd8a0]; for (let v = 0; v < 3; v++) { const r = new Rng(40 + v), knots: BufferGeometry[] = []; for (let i = 0; i < 76; i++) { const a = i * 2.4, h = r.range(0.34, 0.92), w = Math.sin(((h - 0.26) / 0.72) * Math.PI) * 0.34 * Math.sqrt(r.range(0.2, 1)); knots.push(new OctahedronGeometry(0.0068).translate(Math.cos(a) * w, h, Math.sin(a) * w)); } const m = new MeshStandardNodeMaterial({ color: 0x201810, name: 'bulb' }), c = new Color(colours[v]); m.emissiveNode = vec3(c.r, c.g, c.b).mul(mix(1, 10, dusk as never)); put(mergeGeometries(knots), m, [...d.trees.map(([x, y, z, tall], i) => ({ x, y: y - 0.2, z, s: Math.max(12, tall), i })), ...planted.map(([x, y, z, h], i) => ({ x, y, z, s: h, i: i * 5 + 1 }))].filter((q) => q.i % 3 === v && d.quay.some((e) => Math.hypot(e[0] - q.x, e[2] - q.z) < 26))); (group.children[group.children.length - 1] as Mesh).layers.set(MAIN_ONLY); }
  group.traverse((x) => { if (x instanceof Mesh) x.matrixAutoUpdate = false; });
  return { group, update(x, z) { for (const w of woods) { const far = Math.hypot(w.x - x, w.z - z); w.o.visible = far < 720; if (w.wood) w.o.layers.set(far > 240 ? MAIN_ONLY : 0); } } };
}
