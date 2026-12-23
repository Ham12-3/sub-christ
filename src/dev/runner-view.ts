// The runner alone, in the game's light: runner-view.html, driven by tools/runner-sheet.mjs. ?cam=side|back|front|game &act=run|jump|boots|roof|slide|lane|trip|crash|stop|idle &s=start
import { BoxGeometry, Mesh, MeshStandardNodeMaterial, PlaneGeometry } from 'three/webgpu';
import { float, mix, positionLocal, smoothstep, vec3 } from 'three/tsl';
import { Rig } from '../camera/rig.ts';
import { STEP } from '../core/config.ts';
import type { Course } from '../core/course.ts';
import { Run } from '../core/run.ts';
import { createView } from '../render/scene.ts';
import { Runner } from '../world/runner.ts';
import { Track } from '../world/track.ts';

const q = new URLSearchParams(location.search), act = q.get('act') ?? 'run', cam = q.get('cam') ?? 'side', s0 = Number(q.get('s') ?? 0);
const view = await createView(document.getElementById('g')!, 'high', false), { scene, renderer } = view;
const track = new Track({ line: Array.from({ length: 2500 }, (_, i) => [0, 0, -i * 2]).flat(), start: -500, step: 2 }), runner = await Runner.load(track), rig = new Rig();
const floor = new MeshStandardNodeMaterial({ roughness: 0.85 }), line = positionLocal.y.fract().sub(0.5).abs(); floor.colorNode = mix(vec3(0.16, 0.15, 0.14), vec3(0.3, 0.29, 0.27), smoothstep(float(0.44), float(0.46), line));
const ground = new Mesh(new PlaneGeometry(40, 5000), floor); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground, runner.group, runner.trolley);
const course: Course = { obstacles: [], items: [], path: [], seed: 1 };
if (act === 'crash') { course.obstacles.push({ id: 1, kind: 'block', lane: 1, s0: s0 + 6, s1: s0 + 8.6, y0: 0, y1: 2.4 }); const w = new Mesh(new BoxGeometry(2.6, 2.4, 2.6), new MeshStandardNodeMaterial({ color: 0x6a5a48 })); w.position.set(0, 1.2, -(s0 + 7.3 + 500)); w.castShadow = true; scene.add(w); }
const run = new Run(course, act === 'stop' ? 3096 : s0); if (act === 'boots') run.bootsLeft = 9; if (q.has('cart')) run.sinceStumble = -60; if (act === 'roof') { run.y = 3.8; run.grounded = false; }
const camera = rig.camera; let clock = 0, fired = false; view.setClock(15 * 60 + 38);
function step(dt: number) {
  for (let t = 0; t < dt - 1e-6; t += STEP) {
    if (act !== 'idle') run.step(STEP); clock += STEP;
    if (!fired && clock > 0.3) { fired = true; if (act === 'jump' || act === 'boots') run.press('jump'); if (act === 'slide') run.press('slide'); if (act === 'lane') run.press('right'); if (act === 'trip') run.sinceStumble = 0; }
  }
  for (let i = 0; i < 2; i++) runner.update(run, dt / 2);
  const g = runner.group.position, p = { x: g.x, z: q.has('cart') ? runner.trolley.position.z : g.z }, h = Number(q.get('h') ?? 1.15), d = Number(q.get('d') ?? 4.2);
  rig.update(track, run, dt); if (cam !== 'game') { const [x, y, z] = ({ side: [-d, h, 0.2], right: [d, h, 0.2], back: [0.5, h + 0.9, d], front: [-1.2, h + 0.2, -d] } as Record<string, [number, number, number]>)[cam]!; camera.position.set(p.x + x, y + run.y * 0.6, p.z + z); camera.lookAt(p.x, Number(q.get('look') ?? 0.9) + run.y * 0.6, p.z); camera.fov = 42; }
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); view.follow(p.x, run.y, p.z); view.render(camera);
}
renderer.setSize(innerWidth, innerHeight, false); for (let i = 0; i < 3; i++) step(0);
Object.assign(window, { step: async (dt: number) => { step(dt); await new Promise(requestAnimationFrame); }, run, runner, __READY__: true });
if (q.has('play')) { let last = performance.now(); renderer.setAnimationLoop((n: number) => { step(Math.min(0.05, (n - last) / 1000)); last = n; }); }
