// The river from Hungerford Bridge, both sides: the London Eye, County Hall, Jubilee Gardens, the arts buildings, Waterloo and Westminster bridges, and the skyline opposite.
import { BufferAttribute, Group, type BufferGeometry, type Material, type Mesh } from 'three/webgpu';
import { NO_MIRROR } from '../render/layers.ts';
import type { StageData } from './data.ts';
import { elizabethHall, festivalHall, festivalPier, hayward, linerBlock, nationalTheatre } from './southbank-arts.ts';
import { waterlooBridge, westminsterBridge } from './southbank-bridges.ts';
import { countyHall } from './southbank-county.ts';
import { londonEye } from './southbank-eye.ts';
import { gardens } from './southbank-gardens.ts';
import { kitMaterial, Pen } from './southbank-kit.ts';
import { normanShaw, whitehallCourt } from './southbank-north.ts';
import type { Track } from './track.ts';

/** The map data draws every road bridge as a flat slab on blocks. Drop those triangles where this file builds the bridge properly. */
function dropSlabs(o: Mesh): void {
  const g = o.geometry as BufferGeometry, p = g.getAttribute('position'), idx = g.index; if (!idx) return;
  const ours = [[524, -60, 59.4, 258, 17], [185, 773, 6, 130, 28]].map(([x, z, a, u, v]) => ({ x: x!, z: z!, c: Math.cos((a! * Math.PI) / 180), s: Math.sin((a! * Math.PI) / 180), u: u!, v: v! })), mine = (i: number): boolean => { const x = p.getX(i) + o.position.x, z = p.getZ(i) + o.position.z; return ours.some((b) => Math.abs((x - b.x) * b.c + (z - b.z) * b.s) < b.u && Math.abs(-(x - b.x) * b.s + (z - b.z) * b.c) < b.v); };
  const keep: number[] = []; for (let i = 0; i < idx.count; i += 3) { const t = [idx.getX(i), idx.getX(i + 1), idx.getX(i + 2)]; if (!t.every(mine)) keep.push(...t); } g.setIndex(new BufferAttribute(new Uint32Array(keep), 1));
}

export function buildSouthBank(d: StageData, t: Track, building: Material, lamps: { value: number }): Group {
  const group = new Group(), kit = kitMaterial(lamps); void t; group.name = 'south-bank';
  /** One piece: `cast` for shadows (only within reach of them), `mirror` for things the river shows. */
  const piece = (name: string, draw: (k: Pen) => void, cast = false, mirror = true): void => { const k = new Pen(); draw(k); for (const o of k.meshes(name, kit, building, cast)) { if (!mirror) o.layers.set(NO_MIRROR); group.add(o); } };
  group.add(...londonEye(d, kit, building, lamps));
  piece('festival-hall', (k) => { festivalHall(k); linerBlock(k); }, true); piece('arts-centre', (k) => { elizabethHall(k); hayward(k); festivalPier(k, d.water); }, true); piece('national-theatre', nationalTheatre);
  piece('waterloo-bridge', (k) => waterlooBridge(k, d.water)); piece('county-hall', (k) => { countyHall(k); westminsterBridge(k, d.water); }); piece('gardens', (k) => { gardens(k, d); }, false, false); piece('north-bank', (k) => { whitehallCourt(k); normanShaw(k); });
  group.addEventListener('added', () => { const o = group.parent?.getObjectByName('bridges') as Mesh | undefined; if (o) dropSlabs(o); });
  return group;
}
