// Phase 1 risk test: every planned effect at once, at the full High budget.
// /stress.html?backend=webgl  &fx=csm,ao,ssr,traa,bloom,blur,lights  &tris=3  &w=1920&h=1080
import * as THREE from 'three/webgpu';
import {
  builtinAOContext, builtinIndirectSpecularContext, metalness, mrt, normalView, output, pass, roughness, rtt, screenUV,
  vec2, vec3, velocity, velocityViewZ,
} from 'three/tsl';
import { CSMShadowNode } from 'three/addons/csm/CSMShadowNode.js';
import { ClusteredLighting } from 'three/addons/lighting/ClusteredLighting.js';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { motionBlur } from 'three/addons/tsl/display/MotionBlur.js';
import { reprojectedBeauty } from 'three/addons/tsl/display/ReprojectedBeautyNode.js';
import { ssr } from 'three/addons/tsl/display/SSRNode.js';
import { traa } from 'three/addons/tsl/display/TRAANode.js';

const q = new URLSearchParams(location.search);
const fx = new Set((q.get('fx') ?? 'csm,ao,ssr,traa,bloom,blur,lights').split(','));
const W = Number(q.get('w') ?? 1920), H = Number(q.get('h') ?? 1080);
const TRIS = Number(q.get('tris') ?? 3) * 1e6, DRAWS = 500, LIGHTS = 300;

const renderer = new THREE.WebGPURenderer({ antialias: false, forceWebGL: q.get('backend') === 'webgl' });
renderer.setPixelRatio(1);
renderer.setSize(W, H);
renderer.toneMapping = THREE.AgXToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
if (fx.has('lights')) renderer.lighting = new ClusteredLighting();
document.body.append(renderer.domElement);
await renderer.init();

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9fb4c8);
const camera = new THREE.PerspectiveCamera(62, W / H, 0.3, 3000);
const sun = new THREE.DirectionalLight(0xffc890, 4);
sun.position.set(-200, 60, -80);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.0005;
if (fx.has('csm')) {
  const csm = new CSMShadowNode(sun, { cascades: 3, maxFar: 400, mode: 'practical' });
  sun.shadow.shadowNode = csm as unknown as typeof sun.shadow.shadowNode;
}
scene.add(sun, sun.target, new THREE.HemisphereLight(0xbcd0e8, 0x50463c, 1));

// 500 separate draws sharing 12 materials, about TRIS triangles in all
const seg = Math.round(Math.sqrt(TRIS / DRAWS / 2));
const geo = new THREE.TorusKnotGeometry(2.2, 0.8, seg * 2, Math.max(3, Math.round(seg / 2)));
const mats = Array.from({ length: 12 }, (_, i) =>
  new THREE.MeshStandardNodeMaterial({ color: new THREE.Color().setHSL(i / 12, 0.3, 0.5), roughness: 0.15 + i * 0.06, metalness: i % 3 ? 0 : 1 }));
const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 4000).rotateX(-Math.PI / 2), new THREE.MeshStandardNodeMaterial({ color: 0x555049, roughness: 0.25 }));
ground.receiveShadow = true;
scene.add(ground);
for (let i = 0; i < DRAWS; i++) {
  const m = new THREE.Mesh(geo, mats[i % 12]);
  m.position.set((i % 10 - 4.5) * 9, 3.5, -Math.floor(i / 10) * 9);
  m.rotation.set(i, i * 2, 0);
  m.castShadow = m.receiveShadow = true;
  m.frustumCulled = false; // measure the whole budget, not what happens to be in view
  scene.add(m);
}
if (fx.has('lights')) for (let i = 0; i < LIGHTS; i++) {
  const l = new THREE.PointLight(0xffb060, 60, 14);
  l.position.set((i % 6 - 2.5) * 14, 5, -Math.floor(i / 6) * 9);
  scene.add(l);
}

// &warm=1 draws each new material once during loading, the fix being tested for the freeze on chunk arrival
const newMats = Array.from({ length: 6 }, (_, i) => new THREE.MeshPhysicalNodeMaterial({ color: 0xffffff, clearcoat: i / 6, roughness: 0.4 }));
if (q.has('warm')) for (const m of newMats) {
  const w = new THREE.Mesh(geo, m);
  w.position.set(0, 3, -20); w.scale.setScalar(0.01); w.castShadow = w.receiveShadow = true; w.frustumCulled = false;
  scene.add(w);
}
const pre = pass(scene, camera);
pre.transparent = false;
pre.setMRT(mrt({ output: normalView, velocity: vec3(velocity, velocityViewZ), mr: vec2(metalness, roughness) }));
const beauty = pass(scene, camera);
beauty.setMRT(mrt({ output, velocity }));
const depth = pre.getTextureNode('depth'), normal = pre.getTextureNode();
/* eslint-disable @typescript-eslint/no-explicit-any -- node types do not compose across effects */
let ctx: any = null;
if (fx.has('ao')) {
  const a = ao(depth, normal, camera);
  a.resolutionScale = 0.5;
  ctx = builtinAOContext((a.getTextureNode() as any).sample(screenUV).r);
}
if (fx.has('ssr')) {
  const history = rtt(reprojectedBeauty(beauty as any, pre as any) as any);
  const r = ssr(history as any, depth as any, normal as any, { roughnessNode: (pre.getTextureNode('mr') as any).g, reflectNonMetals: true, camera } as any);
  r.resolutionScale = 0.5;
  ctx = builtinIndirectSpecularContext((r.getTextureNode() as any).sample(screenUV), ctx);
}
if (ctx) beauty.contextNode = ctx;
let out: any = beauty.getTextureNode();
const vel = beauty.getTextureNode('velocity');
if (fx.has('traa')) out = traa(out, beauty.getTextureNode('depth') as any, vel as any, camera);
if (fx.has('blur')) out = motionBlur(rtt(out) as any, vel as any);
if (fx.has('bloom')) out = out.add(bloom(out, 0.25, 0.3, 1));
const pipeline = new THREE.RenderPipeline(renderer, out);
/* eslint-enable */

const timer = new THREE.GPUTimer(renderer);
const gpu: number[] = [], cpu: number[] = [], gaps: number[] = [], long: number[][] = [];
let n = 0, last = 0, busy = false, hitch = 0;
let chunk: THREE.Group | null = null;

function frame(now: number) {
  if (last && n > 60) { gaps.push(now - last); if (now - last > 40) long.push([n, Math.round(now - last)]); }
  if (n > 200 && n < 240 && last) hitch = Math.max(hitch, now - last);
  last = now;
  camera.position.set(Math.sin(n / 90) * 2, 5.5, 10 - (n % 600) * 0.4);
  camera.lookAt(0, 3, camera.position.z - 30);
  // a new chunk with 6 materials never seen before, prepared with compileAsync as the game will do
  if (n === 180) {
    chunk = new THREE.Group();
    for (let i = 0; i < 40; i++) {
      const m = new THREE.Mesh(geo, newMats[i % 6]);
      m.castShadow = m.receiveShadow = true;
      m.position.set((i % 8 - 4) * 5, 12, camera.position.z - 30 - i);
      chunk.add(m);
    }
    void renderer.compileAsync(chunk, camera, scene).then(() => { scene.add(chunk!); });
  }
  const t0 = performance.now(), measure = !busy && n > 60;
  if (measure) timer.begin();
  pipeline.render();
  if (measure) { busy = true; void timer.end().then((r) => { busy = false; if (r) gpu.push(r.delta); }); }
  if (n > 60) cpu.push(performance.now() - t0);
  if (++n === 480) finish();
  else requestAnimationFrame(frame);
}
const pct = (a: number[], p: number) => { const s = [...a].sort((x, y) => x - y); return +(s[Math.floor((s.length - 1) * p)] ?? NaN).toFixed(2); };
function finish() {
  const r = {
    backend: (renderer.backend as unknown as { isWebGPUBackend?: boolean }).isWebGPUBackend ? 'webgpu' : 'webgl2', fx: [...fx].join(','), size: `${W}x${H}`,
    gpuMs: { median: pct(gpu, 0.5), p99: pct(gpu, 0.99), samples: gpu.length }, cpuMs: { median: pct(cpu, 0.5), p99: pct(cpu, 0.99) },
    frameMs: { median: pct(gaps, 0.5), p99: pct(gaps, 0.99), worst: pct(gaps, 1) }, worstWhenChunkArrives: +hitch.toFixed(1), longFrames: long,
    draws: renderer.info.render.drawCalls, tris: renderer.info.render.triangles,
  };
  Object.assign(window, { __RESULT__: r });
  console.log(JSON.stringify(r));
}
requestAnimationFrame(frame);
