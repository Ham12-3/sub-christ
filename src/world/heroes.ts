// Landmarks OSM does not model well enough, built at published size. Everything else comes from the map data.
import { BufferAttribute, BufferGeometry, Color, CylinderGeometry } from 'three/webgpu';
import type { StageData } from './data.ts';
import { cathedral } from './landmark-cathedral.ts';
import { shardFrame } from './landmark-shard.ts';
import type { Track } from './track.ts';

export interface Hero { id: string; geometry: BufferGeometry }

/** Surface styles understood by the building material (same numbers as tools/geo/build_stage6.py). */
export const STYLE = { stone: 7, glass: 4, metal: 11, granite: 13, lamp: 14, plain: 15 } as const;
/** Hand a vertex-coloured shape to the building material: one style, colours kept. */
export function clad(g: BufferGeometry, style: number): BufferGeometry {
  const c = g.getAttribute('color'), n = c.count, look = new Float32Array(n * 4), k = new Color();
  for (let i = 0; i < n; i++) { k.fromBufferAttribute(c, i); look.set([style / 255, k.r ** (1 / 2.2), k.g ** (1 / 2.2), k.b ** (1 / 2.2)], i * 4); }
  g.deleteAttribute('color'); g.setAttribute('look', new BufferAttribute(look, 4)); if (!g.getAttribute('wall')) g.setAttribute('wall', new BufferAttribute(new Float32Array(n * 4), 4)); g.computeVertexNormals(); return g;
}

/** A speck inside the core: the Christmas light itself now shines from the glass (landmark-shard.ts). main.ts still asks for this shape. */
export function shardLight(d: StageData): BufferGeometry { const l = d.landmarks['shard']!; return new CylinderGeometry(0.05, 0.05, 0.1, 3, 1, true).translate(l.x, l.base + 120, l.z); }

/** Shapes whose heights are tested. The girders and footbridge masts of Hungerford Bridge are in landmark-bridge.ts. */
export function buildHeroes(d: StageData, t: Track): Hero[] { void t; return [{ id: 'shard', geometry: shardFrame(d) }, { id: 'southwark-cathedral', geometry: cathedral(d).dressings }]; }
