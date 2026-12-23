// Southwark Cathedral, the Cannon Street towers and bridge, the canopies of London Bridge station, the glass of the Shard, and Hungerford Bridge.
import { Group, Mesh, type BufferGeometry, type Material } from 'three/webgpu';
import type { StageData } from './data.ts';
import { girders, mastMaterial, masts } from './landmark-bridge.ts';
import { cannonStreet } from './landmark-cannon.ts';
import { cathedral } from './landmark-cathedral.ts';
import { glowMaterial, ironMaterial, rubbleMaterial } from './landmark-kit.ts';
import { addShard } from './landmark-shard.ts';
import { station } from './landmark-station.ts';
import type { Track } from './track.ts';

export function buildSouthwark(d: StageData, t: Track, building: Material, lamps: { value: number }): Group {
  const group = new Group(), add = (name: string, g: BufferGeometry, m: Material, cast = true) => { const o = new Mesh(g, m); o.name = name; o.castShadow = cast; o.receiveShadow = true; group.add(o); };
  addShard(d, lamps, group);
  const c = cathedral(d); add('cathedral-walls', c.walls, rubbleMaterial()); add('cathedral-windows', c.windows, building, false);
  const s = station(t); add('station-canopies', s.steel, building); add('station-lights', s.lights, glowMaterial(lamps, 1.6, 4.5), false);
  add('cannon-street', cannonStreet(), building);
  const g = girders(d, t), m = masts(t); add('hungerford-truss', g.iron, ironMaterial()); add('hungerford-towers', g.brick, building); add('footbridge-masts', m.white, mastMaterial(lamps)); add('footbridge-rails', m.rails, building, false); add('footbridge-lights', m.lights, glowMaterial(lamps, 0.8, 4), false);
  return group;
}
