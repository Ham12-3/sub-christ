// What the two underground stages share: eyes that adjust, people and trains that leave the daylight, and lamps that light the runner.
import { DataTexture, type DirectionalLight, Group, Mesh, type Material, type MeshStandardMaterial, type MeshStandardNodeMaterial } from 'three/webgpu';
import { dot, float, Fn, lights, normalWorld, smoothstep, texture, uniform, varying, vec3 } from 'three/tsl';
import type { Space } from '../audio/sound.ts';
import type { Look } from '../camera/rig.ts';
import type { Shot } from '../camera/shots.ts';
import { across, type Layout } from '../core/layout.ts';
import type { Course, Obstacle } from '../core/course.ts';
import type { Run } from '../core/run.ts';
import { cityMaterial } from '../render/city.ts';
import { lampLights } from '../render/lamplight.ts';
import { MAIN_ONLY, NO_MIRROR } from '../render/layers.ts';
import { loadSurfaces, type Surfaces } from '../render/surfaces.ts';
import { loadCrowd } from '../world/crowd.ts';
import { loadStage, type StageData } from '../world/data.ts';
import { plant } from '../world/nature.ts';
import { Props } from '../world/props.ts';
import { Runner } from '../world/runner.ts';
import { kitMaterial } from '../world/southbank-kit.ts';
import { Track } from '../world/track.ts';
import { daylight, DIM, follower, Shade, type N, type Open } from '../world/under.ts';
import { models } from '../world/underprops.ts';
import type { Setup, Stage } from './stage.ts';

export type Raw = Pick<StageData, 'line' | 'start' | 'step' | 'side' | 'trees' | 'credit'> & Record<string, unknown>;
export const clamp = (x: number): number => Math.min(1, Math.max(0, x)), ease = (x: number, a: number, b: number): number => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export interface Line { group: Group; lamps: [number, number, number][]; crowd: [number, number, number, number, number, number][]; update(s: number): void }
export interface World { track: Track; data: Raw; surfaces: Surfaces; building: Material; kit: Material }
export interface Plan {
  name: string; layout: Layout; course(seed: number): Course; shots: Record<string, Shot>; clock: [number, number]; title: string; intro: string; won: string; livery: string; look(s: number, speed: number, aspect: number, reduced: boolean): Look;
  /** Last changes to the line before anything is placed on it. */
  prepare?(d: Raw): void;
  build(w: World): Line; open(t: Track): Open; skin(o: Obstacle): string | undefined;
  /** 0 outdoors, 1 underground. */
  inside(s: number): number;
  /** Whether the sun can still be seen from here. */
  sunny(s: number): number;
  /** Whether the streets and houses can be seen from here. */
  town(s: number): boolean;
  /** How far a dark place opens the eye, and how strong the lamps are on people. */
  eye: number; glow: number; lampColor: number; lampReach: number;
  space(s: number): Space;
  frame?(run: Run, course: Course, time: number): void;
}
/** Sunlight stops at the tunnel mouth, whatever the shadow map can or cannot see. */
const noSun = (day: N): N => Fn(([s]: N) => s.mul(day));
/** Hardware and people that go from daylight into the tunnel: the sky stops lighting them inside, and light bounced off the walls takes over. */
function takeInside(root: Group, day: N, glow: number, done: Set<Material>, sun: DirectionalLight): void {
  root.traverse((o) => { const m = (o as Mesh).material as MeshStandardNodeMaterial | undefined; if (!m || Array.isArray(m) || done.has(m) || !(m as { isMeshStandardNodeMaterial?: boolean }).isMeshStandardNodeMaterial) return; done.add(m); const v: N = varying(day); m.aoNode = v; (m as N).receivedShadowNode = noSun(v); if (/^(cab|mid|far|shade)_/.test(o.name)) m.lightsNode = lights([sun]) as never; /* trains stand so close to the lamps that a point light would bleach them */ if (m.colorNode) m.emissiveNode = (m.colorNode as N).rgb.mul((normalWorld as N).y.mul(0.35).add(0.8)).mul(glow).mul(float(1).sub(v)).add((m.emissiveNode as N) ?? 0); });
}

export async function buildUnderground({ q, view, rig }: Setup, plan: Plan): Promise<Stage> {
  const base = { high: 'textures/', medium: 'textures/m/', low: 'textures/l/' }[q.quality], [{ data: raw, meshes }, surfaces] = await Promise.all([loadStage('data/', plan.name), loadSurfaces(base)]), data = raw as unknown as Raw; plan.prepare?.(data);
  const track = new Track(data), { scene } = view, blank = new DataTexture(new Uint8Array(4), 1, 1); blank.needsUpdate = true;
  const building = cityMaterial(surfaces, view.lamps, [1e6, 1e6], blank, true), kit = kitMaterial(view.lamps), city = new Group();
  for (const m of meshes) { const o = new Mesh(m.geometry, building); o.position.set(...m.at); o.name = m.name; o.castShadow = m.layer !== 'ground'; o.receiveShadow = true; o.matrixAutoUpdate = false; o.updateMatrix(); city.add(o); }
  const trees = plant(data.trees, q.quality !== 'low'); city.add(trees.group);
  const line = plan.build({ track, data, surfaces, building, kit }), day = daylight(plan.open(track));
  const props = await Props.load(track, surfaces, view.lamps, q.quality === 'low' ? 'textures/l/' : undefined, plan.livery), runner = await Runner.load(track, q.quality === 'low' ? 'models/runner-l.glb' : undefined), crowd = await loadCrowd({ crowd: line.crowd }, q.quality === 'low' ? 'models/crowd-l.bin' : undefined, { day, glow: plan.glow * DIM });
  const gear = kit.clone() as MeshStandardNodeMaterial, k0 = kit as MeshStandardNodeMaterial; gear.colorNode = k0.colorNode; gear.roughnessNode = k0.roughnessNode; gear.metalnessNode = k0.metalnessNode; gear.emissiveNode = (k0.emissiveNode as N).mul(1.6); for (const [k, g] of Object.entries(models())) props.adopt(k, g, gear);
  props.skin = plan.skin;
  const shade = new Shade(48, day), still = line.crowd.filter((c) => plan.inside(c[4]) > 0.5 && !c[5]).map((c): [number, number, number, number, number] => [c[0], c[1], c[2], 0.42, 0.42]);
  const done = new Set<Material>(); takeInside(props.group, day, plan.glow * 0.67 * DIM, done, view.sun); takeInside(runner.trolley, day, plan.glow * 0.67 * DIM, done, view.sun);
  const body = uniform(0), above: N = varying(normalWorld.y).mul(0.5).add(0.5); runner.group.traverse((o) => { const m = (o as Mesh).material as MeshStandardMaterial & { aoNode?: N; isNodeMaterial?: boolean }; if (!m || done.has(m) || !(m as { isMeshStandardMaterial?: boolean }).isMeshStandardMaterial) return; done.add(m); m.aoNode = varying(day); (m as N).receivedShadowNode = noSun(varying(day)); if (!m.isNodeMaterial && m.map) { const c: N = texture(m.map).rgb; (m as N).emissiveNode = c.mul(m.name === 'head' ? smoothstep(0.02, 0.16, dot(c, vec3(0.33))) : 1).mul(above.pow(1.4).mul(1.05).add(0.22)).mul(body); } });
  const glow = lampLights(line.lamps, q.quality === 'high' ? 5 : 3, { value: 1 }); for (const l of glow.lights) { l.color.set(plan.lampColor); l.distance = plan.lampReach; }
  rig.look = plan.look; rig.camera.layers.enable(NO_MIRROR); rig.camera.layers.enable(MAIN_ONLY);
  scene.add(city, line.group, props.group, runner.group, runner.trolley, crowd.group, glow.group, shade.mesh);

  let eye = 1, last = NaN;
  return {
    layout: plan.layout, track, data, shots: plan.shots, course: plan.course, clock: plan.clock, title: plan.title, intro: plan.intro, won: plan.won, space: plan.space, roofAt: () => 0,
    update(run, course, dt, time) {
      city.visible = plan.town(run.s); line.update(run.s); crowd.update(run.s); props.update(course, run, time); runner.update(run, dt);
      const g = runner.group.position, near: typeof still = [[g.x, track.at(run.s).y, g.z, 0.5 / (1 + run.y), 0.5 / (1 + run.y)]];
      for (const o of course.obstacles) { const m = (o.s0 + o.s1) / 2; if (o.kind === 'train' || o.kind === 'oncoming' || plan.inside(m) < 0.5 || m < run.s - 6 || m > run.s + 90) continue; const p = track.at(m, across(plan.layout, o.lane, m)); near.push([p.x, p.y, p.z, 0.95, 1.1]); }
      for (const c of still) if (Math.hypot(c[0] - g.x, c[2] - g.z) < 60) near.push(c); shade.set(near, -track.heading(run.s)); plan.frame?.(run, course, time);
    },
    light(run, dt) {
      const p = runner.group.position, k = plan.inside(run.s); trees.update(p.x, p.z); view.follow(p.x, p.y, p.z); const hd = track.heading(run.s); glow.update(p.x, p.y, p.z, [Math.sin(hd), -Math.cos(hd)]); for (const l of glow.lights) l.intensity *= 0.16 * DIM * k * (plan.glow / 0.3);
      // eyes: slow to open in the dark, quicker to close in the light
      const want = 1 + plan.eye * k * (0.45 + 0.55 * plan.inside(run.s + 45)); // looking out at daylight, they start to close before the mouth
      eye = Number.isNaN(last) || Math.abs(run.s - last) > 30 ? want : eye + (want - eye) * (1 - Math.exp(-dt * (want > eye ? 2.4 : 3.2))); last = run.s; view.eye = eye;
      view.sun.intensity *= Math.max(0.001, plan.sunny(run.s)); body.value = DIM * (0.57 * plan.glow * k + (0.12 * follower.power.value) / 26);
    },
    warm(s, draw) { props.warm(s); runner.trolley.visible = true; const all = [...city.children, ...line.group.children], was = all.map((c) => c.visible); all.forEach((c) => { c.frustumCulled = false; c.visible = true; }); draw(); all.forEach((c, i) => { c.frustumCulled = true; c.visible = was[i]!; }); },
    pose() { runner.forceRun = true; },
  };
}
