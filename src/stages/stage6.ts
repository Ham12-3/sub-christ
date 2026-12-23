// London Bridge to Charing Cross and out to the tree in Trafalgar Square.
import { Group, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial } from 'three/webgpu';
import { SURFACE } from '../core/layout.ts';
import { BRIDGE_ROOF, buildCourse } from '../core/course.ts';
import type { Setup, Stage } from './stage.ts';
import { SHOTS } from '../camera/shots.ts';
import { float, mix, positionLocal, sin, time, vec3 } from 'three/tsl';
import { MAIN_ONLY, NO_MIRROR } from '../render/layers.ts';
import { cityMaterial } from '../render/city.ts';
import { lampLights } from '../render/lamplight.ts';
import { waterMaterial } from '../render/water.ts';
import { loadSurfaces } from '../render/surfaces.ts';
import { loadStage } from '../world/data.ts';
import { buildHeroes, shardLight } from '../world/heroes.ts';
import { buildSouthBank } from '../world/southbank.ts';
import { buildSouthwark } from '../world/southwark.ts';
import { streetMap } from '../render/streetmap.ts';
import { buildStrand } from '../world/strand.ts';
import { buildTree } from '../world/tree.ts';
import { buildFestive } from '../world/festive.ts';
import { buildLineside } from '../world/lineside.ts';
import { buildTrackside, updateTrackside } from '../world/trackside.ts';
import { buildWaterloo } from '../world/waterloo.ts';
import { buildLandmarks2 } from '../world/landmarks2.ts';
import { loadCrowd } from '../world/crowd.ts';
import { buildSquare } from '../world/square.ts';
import { buildAir } from '../world/air.ts';
import { buildNature } from '../world/nature.ts';
import { Props } from '../world/props.ts';
import { buildRails } from '../world/rails.ts';
import { Runner } from '../world/runner.ts';
import { pigeons } from '../world/statues.ts';
import { Track } from '../world/track.ts';


export async function buildStage6({ q, view, rig }: Setup): Promise<Stage> {
  const [{ data, meshes }, surfaces] = await Promise.all([loadStage(), loadSurfaces({ high: 'textures/', medium: 'textures/m/', low: 'textures/l/' }[q.quality])]);
  const track = new Track(data), { scene } = view, city = new Group();
  const building = cityMaterial(surfaces, view.lamps, [425, 365], streetMap(track)), water = new MeshStandardNodeMaterial({ color: 0x5a564b, roughness: 0.28, metalness: 0 });
  for (const m of meshes) {
    const o = new Mesh(m.geometry, m.layer === 'water' ? water : building); o.position.set(...m.at); o.name = m.name;
    o.castShadow = m.layer !== 'water' && m.layer !== 'ground'; o.receiveShadow = true; o.matrixAutoUpdate = false; o.updateMatrix(); city.add(o);
  }
  // the mirror picture of the river is only worth its cost where the river fills the view
  const thames = waterMaterial(view.lamps, q.quality === 'high' ? 0.5 : 0.3), river = city.getObjectByName('thames') as Mesh, mirrored = q.quality !== 'low' && !q.webgl;
  thames.mirror.position.y = data.water; thames.mirror.rotation.x = -Math.PI / 2; scene.add(thames.mirror);
  const tip = new Mesh(shardLight(data), new MeshBasicNodeMaterial()), dusk = view.lamps as never;
  (tip.material as MeshBasicNodeMaterial).colorNode = mix(mix(vec3(0.75, 0.12, 0.08), vec3(0.1, 0.35, 0.95), positionLocal.y.sub(245).div(55).add(sin(time.mul(0.25)).mul(0.35)).clamp(0, 1)), vec3(1, 0.9, 0.75), 0.12).mul(mix(float(0.35), float(1.7), dusk));
  tip.name = 'shard-light'; const nature = buildNature(data, track, building, view.lamps); city.add(tip, nature.group, buildTree(data, building, view.lamps), buildFestive(data, track, building, view.lamps), buildSouthBank(data, track, building, view.lamps), buildSouthwark(data, track, building, view.lamps), buildWaterloo(data, track, building, view.lamps), buildLandmarks2(track, building, view.lamps), buildSquare(data, building, surfaces, view.lamps));
  const strand = buildStrand(data, track, building, surfaces, view.lamps); city.add(strand.group);
  const glow = lampLights([...data.lamps, ...strand.lamps], q.quality === 'high' ? 5 : 3, view.lamps); scene.add(glow.group); strand.light(glow.lights);
  for (const h of buildHeroes(data, track)) { const o = new Mesh(h.geometry, building); o.name = h.id; o.castShadow = o.receiveShadow = true; city.add(o); }
  const rails = buildRails(track, data, surfaces, data.charingCross + 4, q.quality, building, { streetTo: 3052 }), props = await Props.load(track, surfaces, view.lamps, q.quality === 'low' ? 'textures/l/' : undefined), runner = await Runner.load(track, q.quality === 'low' ? 'models/runner-l.glb' : undefined), crowd = await loadCrowd(data, q.quality === 'low' ? 'models/crowd-l.bin' : undefined), air = buildAir(view.lamps, data.water, q.quality); const lineside = buildTrackside(data, building), untidy = buildLineside(data, track, building);const birds = pigeons(data, track); city.add(crowd.group, lineside, untidy.group, birds); scene.add(air.group);
  for (const g of [rails.group, props.group, runner.group, runner.trolley]) g.traverse((o) => { if (o.layers.mask === 1 && !(o as { isLight?: boolean }).isLight) o.layers.set(NO_MIRROR); });
  rig.camera.layers.enable(NO_MIRROR); rig.camera.layers.enable(MAIN_ONLY); // the mirror clones this camera, and should see layer 0 only
  const cloned = rig.camera.clone.bind(rig.camera); rig.camera.clone = (() => { const c = cloned(); c.layers.set(0); return c; }) as typeof rig.camera.clone;
  scene.add(city, rails.group, props.group, runner.group, runner.trolley);


  return {
    layout: SURFACE, track, data, shots: SHOTS, course: buildCourse, clock: [15 * 60 + 45, 16 * 60 + 5],
    title: 'The Tinsel Line', intro: 'Christmas Eve, 15:45. The last trains are leaving London Bridge, and you have presents to deliver.', won: 'You made it to the tree',
    roofAt: (s) => (s > BRIDGE_ROOF.start && s < BRIDGE_ROOF.end ? 3.8 : 0),
    // nothing here may cost anything where it cannot be seen
    update(run, course, dt, time) {
      strand.group.visible = birds.visible = run.s > 2560; // the streets beyond Charing Cross are hidden by the station until then
      rails.update(run.s); crowd.update(run.s); updateTrackside(lineside, run.s); untidy.update(run.s); river.material = mirrored && run.s > 1960 && run.s < 2720 ? thames.material : water; props.update(course, run, time); runner.update(run, dt);
    },
    light(run) { air.outdoors(run.s < 2722 || run.s > 2920); const p = runner.group.position; nature.update(p.x, p.z); view.follow(p.x, p.y, p.z); const hd = track.heading(run.s); glow.update(p.x, p.y, p.z, [Math.sin(hd), -Math.cos(hd)]); },
    warm(s, draw) { props.warm(s); runner.trolley.visible = true; city.children.forEach((c) => { c.frustumCulled = false; }); draw(); if (mirrored) { river.material = thames.material; draw(); } city.children.forEach((c) => { c.frustumCulled = true; }); },
    pose() { runner.forceRun = true; },
  };
}
