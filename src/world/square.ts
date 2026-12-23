// The finish: Trafalgar Square on the afternoon of 24 December. This file puts the parts together; each part is built in its own trafalgar-*.ts file.
// Positions, lengths and heights come from Environment Agency LIDAR and OpenStreetMap; shapes from the photos in refs/trafalgar-square.
import { BufferAttribute, BufferGeometry, Group, LOD, Mesh, MeshBasicNodeMaterial, ShapeUtils, Vector2, type Material } from 'three/webgpu';
import { attribute, float, mix } from 'three/tsl';
import { MAIN_ONLY, NO_MIRROR } from '../render/layers.ts';
import type { Surfaces } from '../render/surfaces.ts';
import type { StageData } from './data.ts';
import { boxes, BLOCKS, buildBlock } from './trafalgar-blocks.ts';
import { fountains, poolMaterial, spray, sprayMaterial, type Basin } from './trafalgar-fountain.ts';
import { gallery, stMartin } from './trafalgar-gallery.ts';
import { glazing, masonry, offset, outward, Soup, type N, type P2 } from './trafalgar-kit.ts';
import { Glow, printMaterial, Prints, yard } from './trafalgar-yard.ts';
import { TREE } from './tree.ts';

/** Lamp posts. The paving takes its pools of light from this list too. */
export const LAMPS: [number, number][] = [[-318, -31], [-291, -38.5], [-265.5, -45.3], [-243.6, -51.5], [-226, -31], [-219, -4], [-234, 38], [-282, 40], [-316, 6], [-322, -12], [-252, -66], [-282, -58], [-312, -50]];
const BASINS: Basin[] = [
  { x: -294.4, z: -9.2, ring: [[-307.6, -4.2], [-305.3, -1.7], [-302, -1.1], [-301.2, 1.8], [-297.1, 0.7], [-295.8, 3.2], [-294.4, 4.2], [-290, 4.2], [-287, 1.5], [-286.5, -0.1], [-286.9, -2.2], [-283.2, -3.2], [-284.2, -6.7], [-282.5, -7.5], [-281.3, -9.2], [-280.6, -11.2], [-280.9, -13], [-282.9, -15.7], [-284.8, -16.5], [-286.9, -16.4], [-288, -20.4], [-291.4, -19.5], [-292.5, -21.3], [-294.4, -22.6], [-296.7, -23.2], [-298.9, -22.7], [-301.9, -20], [-302.3, -16.5], [-306, -15.4], [-304.9, -11.6], [-307.2, -10], [-308.3, -6.4]] },
  { x: -246, z: -23.6, ring: [[-259.3, -18.6], [-256.9, -16], [-253.5, -15.3], [-252.6, -12.3], [-248.5, -13.4], [-247.2, -11], [-245.9, -10], [-241.4, -9.9], [-238.5, -12.6], [-238.3, -16.3], [-234.7, -17.3], [-235.7, -20.9], [-234, -21.7], [-232.7, -23.4], [-232.2, -25.6], [-232.5, -27.3], [-234.3, -29.9], [-236.3, -30.6], [-238.4, -30.6], [-239.5, -34.5], [-242.8, -33.6], [-243.9, -35.5], [-245.8, -36.8], [-248.2, -37.4], [-250.3, -36.9], [-253.3, -34.1], [-253.8, -30.5], [-257.5, -29.5], [-256.4, -25.7], [-258.6, -24.1], [-259.3, -22.4], [-259.8, -20.6]] }];

/** Footprints pulled straight up: the square from far away, and what casts its shadows close to. */
function massing(d: StageData, inset: number): BufferGeometry {
  const pos: number[] = [], look: number[] = [], wall: number[] = [], K = 65535 / 50, c = d.landmarks['nelsons-column']!, square = (x: number, z: number, w: number, l: number, t: number): P2[] => [[-w, l], [w, l], [w, -l], [-w, -l]].map(([a, b]) => [x + Math.cos(t) * a! + Math.sin(t) * b!, z - Math.sin(t) * a! + Math.cos(t) * b!]);
  const list: { ring: P2[]; y0: number; y1: number; style?: number; rgb?: number }[] = [...boxes(), { ring: square(-296, -101.6, 62, 18, 0.286), y0: 11, y1: 28.5 }, { ring: square(-289, -77.5, 10.4, 4, 0.286), y0: 11, y1: 29.5, style: 7 }, { ring: square(-290.7, -84, 4.6, 4.6, 0.286), y0: 28, y1: 37.5, style: 7, rgb: 0x7a7468 }, { ring: square(-176, -104.6, 25, 12.6, 0.03), y0: 11, y1: 27.5 }, { ring: square(-189.6, -103.4, 3.6, 3.6, 0.03), y0: 27, y1: 47, style: 7 }, { ring: square(-189.6, -103.4, 1.6, 1.6, 0.03), y0: 47, y1: 60, style: 7 }, { ring: square(c.x, c.z, 3.4, 3.4, 0.257), y0: c.base, y1: c.base + 10, style: 7 }, { ring: square(c.x, c.z, 1.5, 1.5, 0.257), y0: c.base + 10, y1: c.base + 44, style: 7 }, { ring: square(c.x, c.z, 0.6, 0.6, 0.257), y0: c.base + 44, y1: c.base + c.height, style: 7 }];
  for (const { ring, y0, y1, style = 2, rgb = 0xbdb5a3 } of list) {
    const r = offset(outward(ring), -inset, true), put = (x: number, y: number, z: number, u: number, L: number) => { pos.push(x, y, z); look.push(style / 255, (rgb >> 16) / 255, ((rgb >> 8) & 255) / 255, (rgb & 255) / 255); wall.push(u / K, L / K, (y - y0 + 10) / K, (L ? y1 - y0 : 0) / K); };
    r.forEach((a, i) => { const b = r[(i + 1) % r.length]!, L = style === 2 ? Math.hypot(b[0] - a[0], b[1] - a[1]) : 0; for (const [q, y, u] of [[a, y0, 0], [b, y0, L], [b, y1, L], [a, y0, 0], [b, y1, L], [a, y1, 0]] as const) put(q[0], y, q[1], u, L); });
    for (const t of ShapeUtils.triangulateShape(r.map(([x, z]) => new Vector2(x, z)), []) as [number, number, number][]) { const [A, B, C] = t.map((k) => r[k]!) as [P2, P2, P2], up = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]) < 0; for (const q of up ? [A, B, C] : [A, C, B]) put(q[0], y1, q[1], 0, 0); }
  }
  const g = new BufferGeometry(), f = (a: number[], n: number) => new BufferAttribute(new Float32Array(a), n); g.setAttribute('position', f(pos, 3)); g.setAttribute('look', f(look, 4)); g.setAttribute('wall', f(wall, 4)); g.computeVertexNormals(); g.computeBoundingSphere(); return g;
}

export function buildSquare(d: StageData, building: Material, s: Surfaces, lamps: { value: number }): LOD {
  const dusk = lamps as unknown as N, l = d.landmarks['nelsons-column']!, Y = l.base, near = new Group(), stone = masonry(s, dusk), glass = glazing(dusk), all: Mesh[] = [];
  const add = (g: BufferGeometry | null, m: Material, name: string, layer?: number): void => { if (!g) return; const o = new Mesh(g, m); o.name = name; o.receiveShadow = true; if (layer) o.layers.set(layer); all.push(o); near.add(o); };
  const part = (name: string, seed: number, build: (q: Soup) => void, layer = NO_MIRROR): void => { const q = new Soup(seed); build(q); add(q.solid(), stone, name, layer); add(q.glass(), glass, `${name}-glass`, MAIN_ONLY); };
  const glow = new Glow(), prints = new Prints();
  part('gallery', 3, gallery); part('church', 5, stMartin);
  part('fronts', 7, (q) => { for (const b of BLOCKS) if (!/africa|duncannon/.test(b.name)) buildBlock(q, b); }, MAIN_ONLY); // over 100 m from the runner, too far for contact shading to show
  part('fronts-east', 8, (q) => { for (const b of BLOCKS) if (/africa|duncannon/.test(b.name)) buildBlock(q, b); });
  part('yard', 9, (q) => { yard(q, glow, prints, [l.x, Y, l.z], l.height, LAMPS); fountains(q, BASINS, Y); });
  const lit = new MeshBasicNodeMaterial(); lit.colorNode = (attribute('color', 'vec3') as N).mul(mix(float(0.12), float(1), dusk)); add(glow.geometry(), lit, 'lamps', MAIN_ONLY); add(prints.geometry(), printMaterial(dusk), 'prints', MAIN_ONLY);
  const pool = new Soup(); for (const b of BASINS) pool.lid(outward(b.ring), Y + 0.42); add(pool.solid(), poolMaterial(BASINS, [TREE.x, Y, TREE.z], dusk), 'pools', MAIN_ONLY); add(spray(BASINS, Y), sprayMaterial(dusk), 'spray', MAIN_ONLY);
  // shadows come from plain boxes just inside the walls, drawn into the shadow maps only
  const ghost = new MeshBasicNodeMaterial({ colorWrite: false, depthWrite: false }), shade = new Mesh(massing(d, 0.7), ghost); shade.castShadow = true; shade.name = 'shade'; near.add(shade);
  const lod = new LOD(); lod.name = 'square'; const far = new Mesh(massing(d, 0), building); far.receiveShadow = true; far.name = 'square-far';
  for (const o of [near, far]) { o.position.set(270, 0, 30); } lod.position.set(-270, 0, -30); lod.addLevel(near, 0); lod.addLevel(far, 760, 0.05); return lod;
}
