// Test page for trains, barriers and pick-ups in the game's own light, on a plain straight track.
// /src/dev/props.html?set=train|roof|kit|items|oncoming&clock=950&cam=x,y,z&at=x,y,z&fov=50   (x right, y up, z behind the runner)
import { BoxGeometry, Mesh, MeshStandardNodeMaterial, PerspectiveCamera, PlaneGeometry } from 'three/webgpu';
import { texture, uv } from 'three/tsl';
import { buildCourse, type Item, type Kind, type Obstacle } from '../core/course.ts';
import { Run } from '../core/run.ts';
import { createView } from '../render/scene.ts';
import { loadSurfaces } from '../render/surfaces.ts';
import { ITEM_KINDS, Props } from '../world/props.ts';
import { Track } from '../world/track.ts';

const q = new URLSearchParams(location.search), v3 = (k: string, d: string) => (q.get(k) ?? d).split(',').map(Number) as [number, number, number], set = q.get('set') ?? 'train';
const surfaces = await loadSurfaces(), view = await createView(document.getElementById('game')!, 'high', false), { scene, renderer } = view;
const line: number[] = []; for (let i = 0; i <= 500; i++) line.push(0, 0, 500 - i * 2);
const track = new Track({ line, start: 0, step: 2 }), props = await Props.load(track, surfaces, view.lamps), S = 500; // s = 500 is z = 0
const ground = new MeshStandardNodeMaterial({ roughness: 0.95 }); ground.colorNode = texture(surfaces.gravel_stones.diff, uv().mul(300)).rgb;
const g = new Mesh(new PlaneGeometry(600, 600).rotateX(-Math.PI / 2).translate(0, -0.22, 0), ground); g.receiveShadow = true;
const steel = new MeshStandardNodeMaterial({ color: 0xb8b8b8, metalness: 1, roughness: 0.3 }); scene.add(g, props.group);
for (const l of [-3.4, 0, 3.4]) for (const x of [-0.75, 0.75]) { const r = new Mesh(new BoxGeometry(0.07, 0.16, 500), steel); r.position.set(l + x, -0.08, 0); scene.add(r); }
const course = buildCourse(1), obs: Obstacle[] = [], items: Item[] = []; let id = 0;
const put = (kind: Kind, lane: number, z: number, len: number, meet?: number, n = id) => { obs.push({ id: n, kind, lane, s0: S - z, s1: S - z + len, y0: 0, y1: 1, ...(meet === undefined ? {} : { meet: S - meet }) }); id = n + 1; };
if (set === 'train') { put('train', 1, 0, 60); put('train', 2, -34, 80); }
if (set === 'oncoming') put('oncoming', 1, -66, 40, 0);
if (set === 'roof') for (const l of [0, 1, 2]) put('train', l, 40, 200);
if (set === 'kit') { put('low', 0, 0, 0.6, undefined, 0); put('low', 1, 0, 0.6, undefined, 1); put('high', 0, -4, 0.5, undefined, 0); put('high', 1, -4, 0.5, undefined, 1); put('block', 0, -8, 2, undefined, 0); put('block', 1, -8, 2, undefined, 1); put('block', 2, -4, 2, undefined, 2); put('ramp', 2, -8, 9); put('train', 2, -17, 40); }
if (set === 'items') ITEM_KINDS.forEach((kind, i) => items.push({ id: 900 + i, kind, lane: 1, s: S - i * 0.0001, y: 1 }));
course.obstacles = obs; course.items = items; const run = new Run(course, S - Number(q.get('run') ?? 4));
const camera = new PerspectiveCamera(Number(q.get('fov') ?? 50), innerWidth / innerHeight, 0.1, 3000); camera.position.set(...v3('cam', '4.5,3.2,9')); camera.lookAt(...v3('at', '0,1.8,-4'));
renderer.setSize(innerWidth, innerHeight, false); view.setClock(Number(q.get('clock') ?? 950)); view.follow(0, 0, 0);
renderer.info.autoReset = false;
for (let i = 0; i < 4; i++) {
  renderer.info.reset();
  props.update(course, run, Number(q.get('time') ?? 0));
  if (set === 'items') props.group.children.forEach((o) => { const k = ITEM_KINDS.indexOf(o.name as never); if (k >= 0) o.position.set((k % 3 - 1) * 1.05, k < 3 ? 0.75 : -0.35, 0); });
  view.render(camera); await new Promise(requestAnimationFrame);
}
Object.assign(window, { __SHOT_READY__: true, __INFO__: { drawCalls: renderer.info.render.drawCalls, triangles: renderer.info.render.triangles } });
