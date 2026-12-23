// What makes a real railway untidy: jumper cables and orange conduit lying on the stones, litter blown against the rails, spray paint on the parapets,
// point machines where tracks join, and buffer stops where they end. All our own designs; the painted words are invented.
import { BufferGeometry, CanvasTexture, CatmullRomCurve3, CylinderGeometry, DoubleSide, Group, InstancedBufferAttribute, InstancedMesh, Mesh, MeshStandardNodeMaterial, Object3D, PlaneGeometry, SRGBColorSpace, SphereGeometry, TubeGeometry, Vector3, type Material } from 'three/webgpu';
import { attribute, float, mx_noise_float, positionWorld, smoothstep, texture, uv, vec2, vec3 } from 'three/tsl';
import { LANE_WIDTH } from '../core/config.ts';
import { Rng } from '../core/rng.ts';
import { NO_MIRROR } from '../render/layers.ts';
import type { StageData } from './data.ts';
import { clad, STYLE } from './heroes.ts';
import { bar, box, merge, tint } from './shapes.ts';
import type { Track } from './track.ts';

const CHUNK = 100, END = 2690;
const PAPER = [0xd8d4c8, 0xc9c2b0, 0xb9c0c4, 0xa23a2e, 0x2f5a7d, 0xc79a3a, 0x3c6b48, 0xe2dfd6];

function crumple(g: BufferGeometry, rng: Rng, k: number): BufferGeometry {
  const p = g.getAttribute('position'), a = rng.range(0, 9), b = rng.range(9, 24);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); p.setXYZ(i, x + Math.sin(z * b + a) * k, y + Math.sin(x * b + z * b * 0.7 + a) * k, z + Math.sin(x * b * 1.3 + a) * k); }
  return g;
}
/** One piece of rubbish lying at the origin. No brands: plain colours only. */
function rubbish(rng: Rng): BufferGeometry {
  const c = PAPER[Math.floor(rng.next() * PAPER.length)]!, k = rng.next();
  if (k < 0.45) return tint(crumple(new PlaneGeometry(rng.range(0.1, 0.24), rng.range(0.08, 0.2), 3, 3).rotateX(-Math.PI / 2), rng, 0.012).rotateX(rng.range(-0.3, 0.3)), c);
  if (k < 0.62) return tint(new CylinderGeometry(0.033, 0.033, 0.115, 9).rotateZ(Math.PI / 2).translate(0, 0.02, 0), c);
  if (k < 0.78) return tint(new CylinderGeometry(0.043, 0.03, 0.12, 10, 1, true).rotateZ(Math.PI / 2 + 0.1).translate(0, 0.025, 0), 0xcfcabd);
  if (k < 0.88) return tint(crumple(new SphereGeometry(rng.range(0.1, 0.17), 9, 6).scale(1, 0.42, 1.2), rng, 0.022), rng.chance(0.5) ? 0xd9dcdc : 0x2a2c2f);
  return tint(new CylinderGeometry(0.032, 0.034, 0.2, 8).rotateZ(Math.PI / 2).translate(0, 0.02, 0), 0x7f9a94);
}

function litterAndCables(t: Track): Group {
  const group = new Group(), rng = new Rng(207), m = new MeshStandardNodeMaterial({ vertexColors: true, side: DoubleSide, roughness: 0.62 }), from = Math.ceil(t.start / CHUNK) * CHUNK;
  const place = (g: BufferGeometry, s: number, r: number, u: number, turn: number): BufferGeometry => { const p = t.at(s, r, u); return g.rotateY(turn - p.heading).translate(p.x, p.y, p.z); };
  /** A cable lying loose: wanders a little either side of `r`. */
  const cable = (s: number, len: number, r: number, thick: number, colour: number, sway: number, ends: number | null): BufferGeometry => {
    const n = Math.max(4, Math.round(len / 1.3)), q: Vector3[] = [], a = rng.range(0, 6);
    if (ends !== null) q.push(vec(t.at(s - 0.5, ends, -0.1)));
    for (let i = 0; i <= n; i++) q.push(vec(t.at(s + (len * i) / n, r + Math.sin(i * 0.9 + a) * sway + Math.sin(i * 2.3 + a) * sway * 0.5, -0.172 + thick * 0.5)));
    if (ends !== null) q.push(vec(t.at(s + len + 0.5, ends, -0.1)));
    return tint(new TubeGeometry(new CatmullRomCurve3(q), n * 3, thick, 5), colour);
  };
  const vec = (p: { x: number; y: number; z: number }): Vector3 => new Vector3(p.x, p.y, p.z);
  for (let a = from; a < END; a += CHUNK) {
    const parts: BufferGeometry[] = [], street = a > 1960 && a < 2560; // the river bridge is swept by the wind, so less gathers there
    for (let i = 0; i < (street ? 14 : 46); i++) {
      const k = rng.next(), side = rng.chance(0.5) ? 1 : -1, r = k < 0.4 ? side * rng.range(1.4, 2.05) : k < 0.75 ? side * rng.range(4.75, 5.35) : (Math.floor(rng.next() * 3) - 1) * LANE_WIDTH + rng.range(-0.6, 0.6), s = a + rng.range(0, CHUNK), heap = k >= 0.4 && k < 0.75 && rng.chance(0.3) ? 4 : 1;
      for (let j = 0; j < heap; j++) parts.push(place(rubbish(rng), s + rng.range(0, 0.5) * (heap - 1) * 0.3, r + (heap > 1 ? rng.range(-0.15, 0.15) : 0), k < 0.75 ? -0.165 : -0.18, rng.range(0, 6.28)));
    }
    for (const c of [-1, 1]) { // black jumpers from one conductor rail to the next; orange conduit beside the trough
      if (rng.chance(0.75)) { const s = a + rng.range(6, 60), l = rng.range(5, 16), at = c > 0 ? LANE_WIDTH / 2 : -LANE_WIDTH / 2; for (const d of [0, 0.075, 0.16]) parts.push(cable(s + d * 3, l, at + d, 0.024, 0x101113, 0.05, c > 0 ? 1.16 : 1.16 - LANE_WIDTH)); }
      if (rng.chance(0.6)) parts.push(cable(a + rng.range(0, 20), rng.range(40, 78), c * 5.15, 0.034, 0x74381c, 0.05, null));
    }
    const o = new Mesh(merge(parts), m); o.geometry.computeVertexNormals(); o.receiveShadow = true; o.matrixAutoUpdate = false; o.userData = { s: a, far: 75 }; group.add(o);
  }
  return group;
}

const WORDS = ['KITE', 'NOVA', 'RUSKO', 'TIDE', 'OHMZ', 'FABLE', 'MOSSY', 'LUMO'], FILL = [['#c9d3d6', '#7f8f96'], ['#e0662f', '#e9b23f'], ['#4f8fb0', '#a9d3dc'], ['#d9d6cc', '#a7a294'], ['#7c4f94', '#cf86a8'], ['#5d9a5a', '#c7d36a'], ['#c23a3a', '#e58a5a'], ['#d8dcd8', '#8fa9a6']] as const;
/** Eight sprayed words, two across and four down: fat letters with a dark outline and a highlight, then scribbled tags round them. */
function sprayed(): CanvasTexture {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 1024; const g = c.getContext('2d')!, rng = new Rng(77); g.lineJoin = g.lineCap = 'round'; g.textAlign = 'center'; g.textBaseline = 'middle';
  WORDS.forEach((w, i) => {
    const X = (i % 2) * 1024, Y = Math.floor(i / 2) * 256, step = Math.min(176, 800 / w.length), x0 = X + 512 - ((w.length - 1) * step) / 2, [a, b] = FILL[i]!; g.save(); g.beginPath(); g.rect(X + 4, Y + 4, 1016, 248); g.clip();
    const set = [...w].map((ch, k) => ({ ch, x: x0 + k * step + rng.range(-8, 8), y: Y + 128 + rng.range(-12, 12), r: rng.range(-0.26, 0.26), sx: rng.range(1.35, 1.75), sk: rng.range(-0.35, 0.35), sy: rng.range(0.95, 1.2) }));
    const each = (f: (ch: string) => void) => { for (const l of set) { g.save(); g.translate(l.x, l.y); g.rotate(l.r); g.transform(l.sx, 0, l.sk, l.sy, 0, 0); g.font = '900 188px "Arial Black", Impact, sans-serif'; f(l.ch); g.restore(); } };
    if (i % 4 !== 0) { g.globalAlpha = 0.55; g.fillStyle = b; for (let k = 0; k < 9; k++) { g.beginPath(); g.ellipse(X + 130 + k * 95, Y + 130 + rng.range(-20, 20), 95, 82, 0, 0, 7); g.fill(); } g.globalAlpha = 1; }
    each((ch) => { g.lineWidth = 40; g.strokeStyle = b; g.strokeText(ch, 0, 0); }); each((ch) => { g.lineWidth = 26; g.strokeStyle = '#1b1c20'; g.strokeText(ch, 0, 0); }); each((ch) => { const q = g.createLinearGradient(0, -80, 0, 80); q.addColorStop(0, a); q.addColorStop(1, b); g.lineWidth = 10; g.strokeStyle = q; g.strokeText(ch, 0, 0); g.fillStyle = q; g.fillText(ch, 0, 0); });
    for (const l of set) for (let k = 0; k < 3; k++) { g.fillStyle = 'rgba(255,255,255,.6)'; g.beginPath(); g.ellipse(l.x - 30 + k * 14, l.y - 62 + k * 5, 7 - k * 1.5, 4, 0.4, 0, 7); g.fill(); }
    g.strokeStyle = i % 2 ? '#16171b' : '#d9dad6'; g.lineWidth = 7; for (let k = 0; k < 2; k++) { let x = X + (k ? 850 : 40), y = Y + rng.range(60, 200); g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 7; j++) { const nx = x + rng.range(4, 34), ny = Y + rng.range(40, 215); g.quadraticCurveTo(x + rng.range(-30, 40), y + rng.range(-40, 40), nx, ny); x = nx; y = ny; } g.stroke(); }
    // thin drips
    g.lineWidth = 4; g.strokeStyle = '#15161a'; for (let k = 0; k < 6; k++) { const x = X + rng.range(150, 870), y = Y + rng.range(190, 215); g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + rng.range(10, 34)); g.stroke(); } g.restore();
  });
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t;
}
function graffiti(d: StageData): InstancedMesh {
  const rng = new Rng(311), run = d.tags.filter((q) => q[4] < END && (Math.sin(q[4] * 0.021) + Math.sin(q[4] * 0.0073 + 2) > -0.1 ? rng.chance(0.42) : rng.chance(0.07)));
  const g = new PlaneGeometry(1, 1), m = new MeshStandardNodeMaterial({ transparent: true, depthWrite: false, roughness: 0.78, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), o = new Object3D(), x = new InstancedMesh(g, m, run.length), cell = new Float32Array(run.length * 2);
  run.forEach((q, i) => { const w = Math.floor(rng.next() * 8), h = rng.range(0.78, 0.98); cell[i * 2] = w % 2; cell[i * 2 + 1] = 3 - Math.floor(w / 2); o.position.set(q[0] + Math.sin(q[3]) * 0.02, q[1] + 0.68 - h / 2 - rng.range(0, 0.1), q[2] + Math.cos(q[3]) * 0.02); o.rotation.set(0, q[3], 0); o.scale.set(h * rng.range(3.4, 4.3), h, 1); o.updateMatrix(); x.setMatrixAt(i, o.matrix); });
  g.setAttribute('cell', new InstancedBufferAttribute(cell, 2));
  /* eslint-disable @typescript-eslint/no-explicit-any -- TSL node types do not compose through helper functions */
  const at: any = attribute('cell', 'vec2'), ink: any = texture(sprayed(), (uv() as any).add(at).mul(vec2(0.5, 0.25))), p: any = positionWorld;
  // flaked and sooted: brick shows through in patches, and the mortar lines never took the paint
  const flake: any = smoothstep(-0.5, 0.05, mx_noise_float(p.mul(5.5)).add((mx_noise_float(p.mul(21)) as any).mul(0.5))), bed: any = smoothstep(0.0, 0.012, (p.y.div(0.075).fract() as any).mul(0.075).sub(0.006));
  m.colorNode = ink.rgb.mul(vec3(0.62, 0.6, 0.57)).mul((mx_noise_float(p.mul(1.7)) as any).mul(0.3).add(0.92)); m.opacityNode = ink.a.mul(flake.mul(0.6).add(0.3)).mul(bed.mul(0.45).add(0.55)).mul(float(0.92)); /* eslint-enable */
  x.receiveShadow = true; x.frustumCulled = false; return x;
}

/** The electric motor that throws the blades, with its rods, seen from the side. */
function machine(): BufferGeometry {
  const G = 0x43484a; return merge([box(0.5, 0.3, 1.25, 0, 0, 0, G), box(0.54, 0.05, 1.3, 0, 0.17, 0, 0x565c5e), box(0.1, 0.06, 0.2, 0, 0.2, 0.3, 0x2b2e30), box(0.62, 0.1, 1.5, 0, -0.16, 0, 0x3f3227), box(0.12, 0.12, 0.02, 0, 0.04, -0.64, 0xd2ab1f), bar([-0.2, -0.05, 0.28], [-2.3, -0.09, 0.28], 0.035, 0x4a3a30), bar([-0.2, -0.05, -0.1], [-2.3, -0.09, -0.1], 0.035, 0x6d5a4c), tint(new CylinderGeometry(0.05, 0.05, 0.5, 8).rotateX(0.5).translate(0.2, -0.1, 0.8), 0x111214)]);
}
/** Sleeper-built stop with rail legs and a red beam; +z is where a train would come from. */
function stop(): BufferGeometry {
  const R = 0x9c1f18, D = 0x4a2f26, p: BufferGeometry[] = [box(2.7, 0.42, 0.24, 0, 1.0, 0.1, R), box(2.72, 0.05, 0.27, 0, 1.23, 0.1, 0x6e1712)];
  for (const s of [-0.75, 0.75]) { p.push(bar([s, -0.1, 0.0], [s, 1.35, 0.0], 0.13, D), bar([s, -0.1, -1.6], [s, 1.15, -0.05], 0.12, D), bar([s, 0.0, 1.0], [s, 0.75, 0.02], 0.1, D), box(0.34, 0.34, 0.16, s, 1.0, 0.3, 0x17181a), tint(new CylinderGeometry(0.15, 0.17, 0.12, 14).rotateX(Math.PI / 2).translate(s, 1.0, 0.42), 0x2a2b2d)); }
  p.push(box(2.6, 0.16, 0.26, 0, -0.1, -1.6, 0x3c2f26), box(0.13, 0.5, 0.13, 0, 1.5, 0, 0x33363a)); return merge(p);
}

export interface Lineside { group: Group; update(s: number): void }
export function buildLineside(d: StageData, t: Track, building: Material): Lineside {
  const group = new Group(), o = new Object3D(), dirt = litterAndCables(t); group.name = 'lineside'; group.add(dirt, graffiti(d));
  const mk = clad(machine(), STYLE.plain), sk = clad(stop(), STYLE.plain), a = new InstancedMesh(mk, building, d.toes.length), b = new InstancedMesh(sk, building, d.stops.length), lens = new CylinderGeometry(0.1, 0.1, 0.02, 14).rotateX(Math.PI / 2), red = new MeshStandardNodeMaterial({ color: 0x300402, emissive: 0xff1a08, emissiveIntensity: 2.2 }), lamps = new InstancedMesh(lens, red, d.stops.length);
  d.toes.forEach(([s, side], i) => { const p = t.at(s, side * (LANE_WIDTH + 1.72), -0.06); o.position.set(p.x, p.y, p.z); o.rotation.set(0, -p.heading + (side < 0 ? Math.PI : 0), 0); o.updateMatrix(); a.setMatrixAt(i, o.matrix); });
  d.stops.forEach(([x, y, z, h], i) => { o.position.set(x - Math.sin(h) * 1.2, y - 0.12, z - Math.cos(h) * 1.2); o.rotation.set(0, h + Math.PI, 0); o.updateMatrix(); b.setMatrixAt(i, o.matrix); o.translateY(1.62); o.translateZ(0.08); o.updateMatrix(); lamps.setMatrixAt(i, o.matrix); });
  for (const x of [a, b]) { x.castShadow = x.receiveShadow = true; x.computeBoundingSphere(); } lamps.computeBoundingSphere(); group.add(a, b, lamps);
  group.traverse((x) => x.layers.set(NO_MIRROR));
  return { group, update(s) { for (const x of dirt.children) { const k = (x.userData['s'] as number) - s; x.visible = k < (x.userData['far'] as number) && k + CHUNK > -12; } } };
}
