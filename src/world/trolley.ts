// The runaway: an old platform luggage barrow on flanged rail wheels, loaded with cases and presents. Built around the origin, travelling towards -z.
import { BoxGeometry, BufferGeometry, Color, CylinderGeometry, Group, LatheGeometry, Mesh, MeshStandardNodeMaterial, RepeatWrapping, SphereGeometry, SRGBColorSpace, TextureLoader, TorusGeometry, TubeGeometry, CatmullRomCurve3, Vector2, Vector3, BufferAttribute } from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { LANE_WIDTH } from '../core/config.ts';

type V = [number, number, number];
const paint = (g: BufferGeometry, c: number): BufferGeometry => {
  const o = g.index ? g.toNonIndexed() : g, n = o.getAttribute('position').count, a = new Float32Array(n * 3), k = new Color(c); for (let i = 0; i < n; i++) k.toArray(a, i * 3);
  o.setAttribute('color', new BufferAttribute(a, 3)); for (const e of Object.keys(o.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(e)) o.deleteAttribute(e); return o;
};
const box = (w: number, h: number, l: number, p: V, c: number, r = 0.012, ry = 0) => paint(new RoundedBoxGeometry(w, h, l, 2, Math.min(r, w / 2.1, h / 2.1, l / 2.1)).rotateY(ry).translate(...p), c);
const pipe = (pts: V[], r: number, c: number, seg = 24) => paint(new TubeGeometry(new CatmullRomCurve3(pts.map((p) => new Vector3(...p)), false, 'catmullrom', 0.12), seg, r, 8), c);

/** Old suitcase: body, lid line, two leather straps, corners and a handle. */
function suitcase(w: number, h: number, l: number, p: V, ry: number, c: number, strap: number): BufferGeometry[] {
  const out = [box(w, h, l, [0, 0, 0], c, 0.035), box(w + 0.006, 0.012, l + 0.006, [0, h * 0.18, 0], 0x1c1713, 0.005)];
  for (const x of [-w * 0.28, w * 0.28]) out.push(box(0.045, h + 0.014, l + 0.014, [x, 0, 0], strap, 0.02), box(0.05, 0.04, 0.012, [x, h * 0.1, -l / 2 - 0.012], 0xb79a55, 0.004));
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) out.push(box(0.07, 0.07, 0.07, [x * (w / 2 - 0.03), y * (h / 2 - 0.03), z * (l / 2 - 0.03)], strap, 0.03));
  out.push(pipe([[-0.08, 0, -l / 2], [-0.07, 0.01, -l / 2 - 0.045], [0.07, 0.01, -l / 2 - 0.045], [0.08, 0, -l / 2]], 0.011, strap));
  return out.map((g) => g.rotateY(ry).translate(...p));
}
/** Wrapped present with ribbon both ways and a looped bow. */
function present(w: number, h: number, l: number, p: V, ry: number, c: number, rib: number): BufferGeometry[] {
  const out = [box(w, h, l, [0, 0, 0], c, 0.008), box(0.05, h + 0.006, l + 0.006, [0, 0, 0], rib, 0.003), box(w + 0.006, h + 0.006, 0.05, [0, 0, 0], rib, 0.003)];
  for (const k of [-1, 1]) out.push(paint(new TorusGeometry(0.055, 0.012, 6, 14).scale(1, 0.6, 1.6).rotateZ(k * 0.5).rotateY(k * 0.5).translate(k * 0.055, h / 2 + 0.035, 0), rib), box(0.035, 0.008, 0.16, [k * 0.05, h / 2 + 0.01, 0.07], rib, 0.003, k * 0.5));
  return out.map((g) => g.rotateY(ry).translate(...p));
}

export function buildTrolley(): { group: Group; amber: MeshStandardNodeMaterial } {
  const group = new Group(), IRON = 0x2b2a2b, GREEN = 0x1f3a30, L = 2.5, W = 1.75, D = 0.62;
  const loader = new TextureLoader(), tex = (f: string, srgb: boolean) => { const t = loader.load(`textures/weathered_planks/${f}.webp`); t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = SRGBColorSpace; return t; };
  const deck: BufferGeometry[] = [], iron: BufferGeometry[] = [], load: BufferGeometry[] = [];
  for (let i = 0; i < 9; i++) { // boards along the barrow, each showing its own strip of the wood
    const g = new BoxGeometry(W / 9 - 0.012, 0.05, L + ((i * 7) % 5) * 0.012).translate((i - 4) * (W / 9), D + ((i * 5) % 3) * 0.003, 0).toNonIndexed(), p = g.getAttribute('position'), uv = g.getAttribute('uv');
    for (let v = 0; v < p.count; v++) uv.setXY(v, (p.getX(v) + p.getY(v) + i * 0.013) / 2, p.getZ(v) / 2 + i * 0.37); deck.push(g);
  }
  for (const x of [-1, 1]) {
    iron.push(box(0.07, 0.13, L + 0.06, [x * (W / 2 - 0.04), D - 0.09, 0], GREEN), box(0.05, 0.11, L - 0.3, [x * 0.42, D - 0.08, 0], IRON));
    for (const z of [-0.8, 0.8]) {
      const X = x * 0.7175; // running rail
      iron.push(paint(new LatheGeometry([[0.03, -0.05], [0.07, -0.05], [0.07, -0.025], [0.17, -0.02], [0.2, -0.045], [0.2, 0.04], [0.235, 0.05], [0.235, 0.075], [0.07, 0.03], [0.03, 0.05]].map(([r, y]) => new Vector2(r, y)), 28).rotateZ(x > 0 ? Math.PI / 2 : -Math.PI / 2).translate(X + x * 0.03, 0.2, z), 0x4a3226));
      iron.push(paint(new CylinderGeometry(0.2015, 0.2015, 0.05, 28, 1, true).rotateZ(Math.PI / 2).translate(X + x * 0.03, 0.2, z), 0x9b9893), box(0.06, 0.24, 0.16, [x * 0.55, 0.32, z], IRON, 0.02));
    }
    for (const z of [-1, 1]) iron.push(box(0.09, 0.09, 0.02, [x * (W / 2 - 0.2), D - 0.09, z * (L / 2 + 0.04)], 0xb4342b));
  }
  for (const z of [-0.8, 0.8]) iron.push(paint(new CylinderGeometry(0.03, 0.03, 1.5, 12).rotateZ(Math.PI / 2).translate(0, 0.2, z), IRON));
  for (const z of [-1, 1]) {
    iron.push(box(W, 0.13, 0.07, [0, D - 0.09, z * L / 2], GREEN));
    const h = z < 0 ? 0.62 : 0.95, Z = z * (L / 2 - 0.05);
    iron.push(pipe([[-W / 2 + 0.06, D, Z], [-W / 2 + 0.06, D + h * 0.9, Z], [-W / 2 + 0.16, D + h, Z], [W / 2 - 0.16, D + h, Z], [W / 2 - 0.06, D + h * 0.9, Z], [W / 2 - 0.06, D, Z]], 0.021, GREEN, 40));
    for (const f of [0.33, 0.66]) iron.push(pipe([[-W / 2 + 0.06, D + h * f, Z], [0, D + h * f, Z], [W / 2 - 0.06, D + h * f, Z]], 0.013, GREEN, 4));
  }
  const T = D + 0.03; // top of the boards
  load.push(...suitcase(0.78, 0.24, 0.52, [-0.38, T + 0.12, -0.62], 0.06, 0x5b3a24, 0x2a1a11), ...suitcase(0.66, 0.2, 0.46, [-0.4, T + 0.34, -0.6], -0.14, 0x2f3d46, 0x4a2f1d), ...suitcase(0.74, 0.5, 0.26, [0.42, T + 0.25, 0.92], 0.05, 0x6b5a3a, 0x33231a));
  load.push(...present(0.52, 0.42, 0.5, [0.44, T + 0.21, -0.62], 0.2, 0x7c1f22, 0xd8c48a), ...present(0.36, 0.26, 0.36, [0.4, T + 0.55, -0.6], -0.3, 0x24503a, 0xc9ced2), ...present(0.62, 0.5, 0.54, [-0.42, T + 0.25, 0.12], -0.1, 0xb59b6a, 0x7c1f22), ...present(0.4, 0.3, 0.44, [-0.36, T + 0.65, 0.1], 0.35, 0x233a63, 0xd9dcdf), ...present(0.5, 0.34, 0.6, [0.4, T + 0.17, 0.22], 0.12, 0xd3cdc0, 0x24503a), ...present(0.34, 0.34, 0.34, [0.46, T + 0.51, 0.2], 0.5, 0x8d2a30, 0xe7e0cf), ...present(0.56, 0.4, 0.42, [-0.4, T + 0.2, 0.86], 0.08, 0x1f4d3a, 0xc8a04a));
  for (const [z, y] of [[-0.6, 0.62], [0.14, 0.82]] as const) load.push(pipe([[-W / 2 + 0.02, D - 0.05, z], [-W / 2 + 0.05, T + y * 0.75, z], [-0.35, T + y + 0.01, z], [0.4, T + y - 0.08, z], [W / 2 - 0.05, T + y * 0.6, z], [W / 2 - 0.02, D - 0.05, z]], 0.012, 0xb2702a, 40));
  const wood = new MeshStandardNodeMaterial({ map: tex('diff', true), normalMap: tex('nor', false), roughness: 0.86, color: 0xd9cfc4 }), metal = new MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.35 }), cloth = new MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.58 });
  for (const [g, m] of [[deck, wood], [iron, metal], [load, cloth]] as const) { const o = new Mesh(mergeGeometries([...g]), m); o.castShadow = o.receiveShadow = true; group.add(o); }
  // two amber lamps on the front corners, in wire cages
  const amber = new MeshStandardNodeMaterial({ color: 0x5a2400, emissive: 0xff8412, emissiveIntensity: 4, roughness: 0.25 }), glass: BufferGeometry[] = [], cage: BufferGeometry[] = [];
  for (const x of [-1, 1]) {
    const px = x * (W / 2 - 0.06), py = D + 0.66, pz = -L / 2 + 0.05;
    glass.push(new CylinderGeometry(0.055, 0.06, 0.09, 18).translate(px, py + 0.06, pz), new SphereGeometry(0.055, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2).translate(px, py + 0.105, pz));
    cage.push(paint(new CylinderGeometry(0.07, 0.075, 0.04, 18).translate(px, py, pz), IRON)); for (const a of [0, Math.PI / 2]) cage.push(paint(new TorusGeometry(0.074, 0.005, 5, 14, Math.PI).scale(1, 1.9, 1).rotateY(a).translate(px, py + 0.02, pz), IRON));
  }
  const lamps = new Mesh(mergeGeometries(glass), amber), cages = new Mesh(mergeGeometries(cage), metal); cages.castShadow = true; group.add(lamps, cages);
  if (W > LANE_WIDTH) throw new Error('trolley wider than a lane');
  return { group, amber };
}
