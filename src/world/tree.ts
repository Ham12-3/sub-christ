// The Norwegian spruce in Trafalgar Square, its lights and its fence. Shape, strings and fence follow photo 181183490 (January 2026): narrow, ragged, trunk showing through the gaps.
import { BufferAttribute, BufferGeometry, CanvasTexture, DoubleSide, Group, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, SRGBColorSpace, type Material } from 'three/webgpu';
import { attribute, float, mix, texture, uv, varying, vec3 } from 'three/tsl';
import { MAIN_ONLY } from '../render/layers.ts';
import type { StageData } from './data.ts';
import { clad, STYLE } from './heroes.ts';
import { bar, box, merge, tint } from './shapes.ts';
import { dice, type N, type P3 } from './trafalgar-kit.ts';
import { CylinderGeometry } from 'three/webgpu';

export const TREE = { x: -273, z: -27, height: 21 }; // between the fountains, where LIDAR shows a tall round object and the photos show the tree
const FOOT = 1.5, STRINGS = 15;
/** How far the branches reach at a height given as a share of the tree, from the outline in the photo. */
const reach = (f: number): number => 3.35 * Math.min(1, 1.12 * (1 - f) ** 0.82) * (f < 0.12 ? 0.86 + f * 1.2 : 1) + 0.12;

/** Spruce sprays: top half seen from above, bottom half the curtain of shoots that hangs under a branch. */
export function needles(): CanvasTexture {
  const S = 1024, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d')!, r = dice(21); g.fillStyle = 'rgba(38,52,26,0)'; g.fillRect(0, 0, S, S); g.lineCap = 'round';
  const shoot = (x: number, y: number, a: number, len: number, w: number, shade: number): void => { const n = Math.ceil(len / 3.4), dx = Math.cos(a), dy = Math.sin(a); g.strokeStyle = '#4a3a25'; g.lineWidth = Math.max(2, w * 0.13); g.beginPath(); g.moveTo(x, y); g.lineTo(x + dx * len, y + dy * len); g.stroke(); for (let i = 0; i < n; i++) { const t = i / n, q = w * (0.5 + 0.6 * Math.sin(Math.min(1, t * 1.15 + 0.12) * 3.0)), k = shade * (0.7 + r() * 0.6); g.strokeStyle = `rgb(${Math.round(47 * k)},${Math.round(66 * k)},${Math.round(30 * k)})`; g.lineWidth = 2.6; for (const s of [-1, 1]) { const b = a + s * (0.75 + r() * 0.45), px = x + dx * len * t, py = y + dy * len * t; g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(b) * q, py + Math.sin(b) * q); g.stroke(); } } };
  const limb = (y0: number, up: number, down: number): void => { for (let pass = 0; pass < 2; pass++) for (let i = 0; i < 30; i++) { const t = (i + r()) / 30, x = 20 + t * (S - 120), env = Math.sin(Math.min(1, t * 0.86 + 0.13) * Math.PI) ** 0.7; for (const [s, room] of [[-1, up], [1, down]] as const) { if (!room || r() < 0.1) continue; const a = s * (up ? 0.72 + r() * 0.4 : 1.05 + r() * 0.5), len = room * env * (0.55 + r() * 0.45); shoot(x, y0, a, len, 17, pass ? 1.15 : 0.7); if (len > 90) for (let k = 0; k < 3; k++) { const f = 0.3 + r() * 0.5; shoot(x + Math.cos(a) * len * f, y0 + Math.sin(a) * len * f, a + (r() < 0.5 ? 0.7 : -0.7), len * 0.32, 13, pass ? 1.2 : 0.75); } } } shoot(6, y0, 0, S - 40, 20, 1); };
  limb(256, 215, 215); limb(540, 0, 440); const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t;
}

/** Branches as bent cards: one lying flat and one hanging, in whorls with gaps, thinning to a single leader. */
function foliage(): BufferGeometry {
  const pos: number[] = [], nor: number[] = [], uvs: number[] = [], lit: number[] = [], r = dice(8), H = TREE.height;
  const put = (p: P3, n: P3, u: number, v: number) => { pos.push(...p); const l = Math.hypot(...n) || 1; nor.push(n[0] / l, n[1] / l, n[2] / l); uvs.push(u, v); const R = Math.hypot(p[0], p[2]), f = p[1] / H, a = Math.atan2(p[0], p[2]) * (STRINGS / 6.2832), d = Math.abs(a - Math.round(a)) * (6.2832 / STRINGS) * R, e = reach(f) * 0.9 - R; lit.push(Math.exp(-((d / 0.42) ** 2)) * Math.exp(-((e / 0.75) ** 2)) + 0.12 * Math.min(1, R / Math.max(0.4, reach(f)))); };
  const branch = (h: number, a: number, len: number, droop: number, size: number): void => {
    const c = Math.sin(a), s = Math.cos(a), n = 4, from = Math.min(0.12, len * 0.1), at = (t: number): [number, number] => [from + t * len, h - droop * len * (t - 0.42 * t * t) + 0.05 * Math.sin(t * 9 + a * 5)]; const flip = r() < 0.5 ? -1 : 1, roll = (r() - 0.5) * 0.7;
    for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n, [x0, y0] = at(t0), [x1, y1] = at(t1), w = size * 0.5, hang = size * 0.62; const P = (x: number, y: number, k: number): P3 => [c * x + s * k * flip, y - Math.abs(k) * 0.42 + k * roll, s * x - c * k * flip], D = (x: number, y: number, k: number): P3 => [c * x + s * k * 0.16 * flip, y - k, s * x - c * k * 0.16 * flip], up: P3 = [c * 0.75, 0.8, s * 0.75], side: P3 = [c + s * 0.3 * flip, 0.25, s - c * 0.3 * flip];
      for (const [x, y, k, u, v] of [[x0, y0, -w, t0, 1], [x1, y1, -w, t1, 1], [x1, y1, w, t1, 0.5], [x0, y0, -w, t0, 1], [x1, y1, w, t1, 0.5], [x0, y0, w, t0, 0.5]] as const) put(P(x, y, k), up, u, v); for (const [x, y, k, u, v] of [[x0, y0, hang, t0, 0.03], [x1, y1, hang, t1, 0.03], [x1, y1, -0.03, t1, 0.485], [x0, y0, hang, t0, 0.03], [x1, y1, -0.03, t1, 0.485], [x0, y0, -0.03, t0, 0.485]] as const) put(D(x, y, k), side, u, v); }
  };
  const thin = (a: number, h: number): number => Math.sin(a * 2 + h * 1.15) * Math.sin(a * 3 - h * 0.62 + 1) + 0.5 * Math.sin(a * 5 + h * 2.3);
  let h = FOOT, ring = 0; while (h < H - 0.45) { const f = h / H, R = reach(f), n = Math.max(5, Math.round(14 - f * 7)); for (let k = 0; k < n; k++) { const a = ((k + r() * 0.85) / n) * 6.2832 + ring * 0.9, g = thin(a, h); if (g > 0.5 && r() < 0.8) continue; const long = r() < 0.24 ? 1.2 + r() * 0.22 : 1, len = R * long * (0.6 + r() * 0.44) * (1 - Math.max(0, g) * 0.22); branch(h + (r() - 0.5) * 0.4, a, len, 0.62 - f * 0.75 + r() * 0.3, 0.3 + len * 0.27); } for (let k = 0; k < n * 0.5; k++) { const a = r() * 6.2832; if (thin(a, h) < 0.4) branch(h + r() * 0.4, a, R * (0.35 + r() * 0.3), 0.4 - f * 0.4, 0.28 + R * 0.13); } h += 0.42 - f * 0.17; ring++; }
  for (let k = 0; k < 5; k++) branch(H - 0.75 + k * 0.05, k * 1.26, 0.42, -1.1, 0.26);
  const g = new BufferGeometry(), F = (a: number[], n: number) => new BufferAttribute(new Float32Array(a), n); g.setAttribute('position', F(pos, 3)); g.setAttribute('normal', F(nor, 3)); g.setAttribute('uv', F(uvs, 2)); g.setAttribute('lit', F(lit, 1)); g.computeBoundingSphere(); return g;
}

/** Bulbs on cords that hang straight down over the branches from the top, and the star. */
function lights(): BufferGeometry {
  const pos: number[] = [], col: number[] = [], r = dice(14), H = TREE.height, S2 = 21, tri = (a: P3, b: P3, c: P3, k: P3) => { pos.push(...a, ...b, ...c); col.push(...k, ...k, ...k); };
  const bulb = (x: number, y: number, z: number, q: number, k: P3): void => { const v: P3[] = [[x + q, y, z], [x, y, z + q], [x - q, y, z], [x, y, z - q]], t: P3 = [x, y + q * 1.2, z], b: P3 = [x, y - q * 1.2, z]; for (let i = 0; i < 4; i++) { tri(v[(i + 1) % 4]!, v[i]!, t, k); tri(v[i]!, v[(i + 1) % 4]!, b, k); } };
  for (let s = 0; s < S2; s++) { const a0 = ((s + (r() - 0.5) * 0.8) / S2) * 6.2832; let y = H - 0.6 - (s % 3) * 0.5, drift = 0; const stop = FOOT * 0.7 + r() * 0.9; while (y > stop) { drift = drift * 0.93 + (r() - 0.5) * 0.3; const R = reach(y / H) * (0.7 + r() * 0.22) + 0.04, a = a0 + drift / Math.max(0.5, R), g = 0.55 + r() * 0.8; if (r() > 0.05) bulb(Math.sin(a) * R, y + (r() - 0.5) * 0.12, Math.cos(a) * R, 0.05, [5.6 * g, 3.1 * g, 0.4 * g]); y -= 0.2 + r() * 0.26; } }
  // five-pointed star, thick in the middle, turned towards the runner
  const A = 2.15, ux = Math.cos(A), uz = -Math.sin(A), nx = Math.sin(A), nz = Math.cos(A), at = (i: number): P3 => { const t = (i / 10) * 6.2832, q = i % 2 ? 0.24 : 0.58; return [ux * Math.sin(t) * q, H + 0.38 + Math.cos(t) * q, uz * Math.sin(t) * q]; }; for (let i = 0; i < 10; i++) for (const k of [1, -1]) { const m: P3 = [nx * 0.17 * k, H + 0.38, nz * 0.17 * k], b = i % 2 ? 1 : 0.72, c: P3 = [5.4 * b, 4.8 * b, 3.7 * b]; if (k > 0) tri(m, at(i + 1), at(i), c); else tri(m, at(i), at(i + 1), c); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3)); g.computeBoundingSphere(); return g;
}

/** Trunk and dead stubs, the eight-sided fence of pale pickets between blue cabinets. */
function solids(): BufferGeometry {
  const r = dice(4), parts: BufferGeometry[] = [tint(new CylinderGeometry(0.035, 0.27, TREE.height - 0.2, 9).translate(0, TREE.height / 2 - 0.1, 0), 0x6a4a30)], blue = 0x1b2c63, pale = 0xb58f58, R = 5; for (let i = 0; i < 60; i++) { const f = 0.08 + r() * 0.75, a = r() * 6.28, L = reach(f) * 0.6, y = f * TREE.height; parts.push(bar([0, y, 0], [Math.sin(a) * L, y - L * 0.25, Math.cos(a) * L], 0.035, 0x57412c)); }
  for (let k = 0; k < 8; k++) { const a = (k / 8) * 6.2832 + 0.35, put = (g: BufferGeometry) => parts.push(g.rotateY(a).translate(Math.sin(a) * R, 0, Math.cos(a) * R)); if (k % 2) { put(box(2.3, 1.28, 0.55, 0, 0.62, 0, blue)); put(bar([0, 1.26, 0.34], [0, 1.5, -0.4], 0.05, blue, 2.36)); put(box(1.96, 0.98, 0.05, 0, 0.68, 0.29, 0x8f7146)); } else { for (let i = 0; i < 17; i++) put(box(0.075, 1.02 + (i % 2) * 0.03, 0.03, -1.92 + i * 0.24, 0.55, 0.03, pale)); for (const y of [0.28, 0.85]) put(box(4, 0.07, 0.04, 0, y, 0, pale)); } }
  return merge(parts);
}
/** The lit notices: pale panels with lines too small to read and a row of firs along the bottom. */
function notices(): { geometry: BufferGeometry; map: CanvasTexture } {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d')!, r = dice(2), b = g.createLinearGradient(0, 0, 0, 128); b.addColorStop(0, '#a9b9ea'); b.addColorStop(1, '#e8ecfb'); g.fillStyle = b; g.fillRect(0, 0, 256, 128); g.fillStyle = '#33458f'; g.fillRect(58, 14, 140, 7); for (let y = 32; y < 88; y += 8) { const w = 120 + r() * 60; g.globalAlpha = 0.6; g.fillRect(128 - w / 2, y, w, 2.5); } g.globalAlpha = 1; g.fillStyle = '#2c4a63'; for (let x = -4; x < 260; x += 11) { const h = 14 + r() * 18; g.beginPath(); g.moveTo(x, 128); g.lineTo(x + 7, 128 - h); g.lineTo(x + 14, 128); g.fill(); }
  const map = new CanvasTexture(c); map.colorSpace = SRGBColorSpace; const pos: number[] = [], uvs: number[] = []; for (let k = 1; k < 8; k += 2) { const a = (k / 8) * 6.2832 + 0.35, R = 5.32; for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] as const) { const x = (u - 0.5) * 1.8; pos.push(Math.sin(a) * R + Math.cos(a) * x, 0.26 + v * 0.84, Math.cos(a) * R - Math.sin(a) * x); uvs.push(u, v); } }
  const o = new BufferGeometry(); o.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); o.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2)); return { geometry: o, map };
}

export function buildTree(d: StageData, building: Material, lamps: { value: number }): Group {
  const group = new Group(), dusk = lamps as unknown as N, add = (g: BufferGeometry, m: Material, name: string, layer: number) => { const o = new Mesh(g, m); o.name = name; o.receiveShadow = true; o.layers.set(layer); group.add(o); return o; }; group.name = 'tree-place'; group.position.set(TREE.x, d.landmarks['nelsons-column']!.base, TREE.z);
  const leaf = new MeshStandardNodeMaterial({ roughness: 0.82, side: DoubleSide, alphaTest: 0 }), t: N = texture(needles()), k: N = varying(attribute('lit', 'float')); leaf.alphaToCoverage = true; leaf.colorNode = t.rgb.mul(uv().x.mul(0.45).add(0.3)); leaf.opacityNode = t.a.mul(1.7).clamp(0, 1); leaf.emissiveNode = vec3(0.86, 0.66, 0.07).mul(t.g.mul(0.9)).mul(k).mul(mix(float(0.15), float(4), dusk));
  add(foliage(), leaf, 'tree', MAIN_ONLY); add(clad(solids(), STYLE.plain), building, 'tree-stand', MAIN_ONLY).castShadow = true;
  const glow = new MeshBasicNodeMaterial(); glow.colorNode = (attribute('color', 'vec3') as N).mul(mix(float(0.3), float(1), dusk)); add(lights(), glow, 'tree-lights', MAIN_ONLY); const n = notices(), board = new MeshBasicNodeMaterial(); board.colorNode = (texture(n.map) as N).rgb.mul(mix(float(0.4), float(1.5), dusk)); add(n.geometry, board, 'tree-notices', MAIN_ONLY); return group;
}
