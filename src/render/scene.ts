import { AgXToneMapping, DirectionalLight, Layers, NeutralToneMapping, PCFShadowMap, PMREMGenerator, RenderPipeline, Scene, Vector3, WebGPURenderer, type PerspectiveCamera, type RenderTarget } from 'three/webgpu';
import { builtinAOContext, cameraPosition, equirectUV, exp, float, fog, mix, mrt, normalize, normalView, output, pass, positionWorld, positionWorldDirection, screenUV, smoothstep, texture, uniform, vec3, vec4 } from 'three/tsl';
import { NO_MIRROR } from './layers.ts';
import { CSMShadowNode } from 'three/addons/csm/CSMShadowNode.js';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { sunPosition } from '../core/sun.ts';
import { createSky } from './sky.ts';

export type Quality = 'low' | 'medium' | 'high';
export interface View {
  renderer: WebGPURenderer; scene: Scene; backend: string; quality: Quality; sun: DirectionalLight;
  /** How wide open the eye is: 1 outdoors, more in the dark. */
  eye: number;
  /** 0 in daylight, 1 when lamps and windows win over the sky. A shader value shared by every lit thing. */
  lamps: { value: number };
  setClock(minutes: number): void; follow(x: number, y: number, z: number): void; render(camera: PerspectiveCamera): void;
}
const step = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export async function createView(host: HTMLElement, quality: Quality, webgl: boolean, tone = 'agx', effects = true): Promise<View> {
  const renderer = new WebGPURenderer({ antialias: quality !== 'low', forceWebGL: webgl, powerPreference: 'high-performance' });
  renderer.toneMapping = tone === 'neutral' ? NeutralToneMapping : AgXToneMapping;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap;
  await renderer.init();
  renderer.setPixelRatio(Math.min(devicePixelRatio, quality === 'high' ? 1.5 : 1) * (quality === 'high' ? 1 : quality === 'medium' ? 0.8 : 0.67));
  host.prepend(renderer.domElement);

  const scene = new Scene(), sun = new DirectionalLight(0xffb066, 1), lamps = uniform(0) as unknown as { value: number }, sky = createSky(quality === 'high' ? 2048 : 1024), pmrem = new PMREMGenerator(renderer);
  const skyMap = texture(sky.target.texture);
  scene.backgroundNode = vec4(skyMap.sample(equirectUV(positionWorldDirection)).rgb, 1);
  // haze takes the colour of the sky low down in the same direction, so far buildings sink into the right part of the horizon
  const away = positionWorld.sub(cameraPosition), dist = away.length(), flat = normalize(vec3(away.x, dist.mul(0.035), away.z));
  const low = exp(positionWorld.y.max(0).mul(-0.006)).mul(0.65).add(0.35);
  scene.fogNode = fog(skyMap.sample(equirectUV(flat)).level(float(0)).rgb.mul(0.92), float(1).sub(exp(dist.mul(0.00034).mul(low).pow(1.15).negate())).mul(smoothstep(30, 220, dist)));

  sun.castShadow = true; sun.shadow.mapSize.setScalar(quality === 'high' ? 2048 : 1024); sun.shadow.bias = -0.00004; sun.shadow.normalBias = 0.04; sun.shadow.radius = 2.2;
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 1300; // must reach past lightMargin plus the depth of the largest cascade, or every shadow is lost
  const csm = new CSMShadowNode(sun, { cascades: quality === 'low' ? 2 : 3, maxFar: quality === 'high' ? 260 : 180, mode: 'practical', lightMargin: 320 });
  (sun.shadow as unknown as { shadowNode: unknown }).shadowNode = csm;
  scene.add(sun, sun.target);

  let pipeline: RenderPipeline | null = null, env: RenderTarget | null = null, painted = NaN;
  const build = (camera: PerspectiveCamera) => {
    /* eslint-disable @typescript-eslint/no-explicit-any -- node types do not compose across effects */
    const beauty = pass(scene, camera, { samples: quality === 'low' ? 0 : 4 }); let out: any;
    if (quality === 'high' && !webgl) {
      const pre = pass(scene, camera, { samples: 0 }); pre.transparent = false; const solid = new Layers(); solid.enable(NO_MIRROR); pre.setLayers(solid); pre.setMRT(mrt({ output: normalView }));
      const a = ao(pre.getTextureNode('depth'), pre.getTextureNode(), camera); a.resolutionScale = 0.5; a.radius.value = 0.9; a.scale.value = 1.25;
      beauty.contextNode = builtinAOContext((a.getTextureNode() as any).sample(screenUV).r) as any;
    }
    beauty.setMRT(mrt({ output })); out = beauty.getTextureNode();
    if (quality !== 'low') out = out.add(bloom(out, 0.16, 0.55, 1.1));
    const v = screenUV.sub(0.5).length(); out = vec4(out.rgb.mul(mix(float(1), float(0.86), smoothstep(0.35, 0.85, v))), 1);
    return new RenderPipeline(renderer, out);
    /* eslint-enable */
  };

  const dir = new Vector3(); let open = 1, turn = 0;
  const view: View = {
    renderer, scene, lamps, quality, sun, eye: 1,
    backend: (renderer.backend as unknown as { isWebGPUBackend?: boolean }).isWebGPUBackend ? 'WebGPU' : 'WebGL 2',
    setClock(minutes) {
      const p = sunPosition(new Date(Date.UTC(2026, 11, 24, 0, 0) + minutes * 60000), 51.5078, -0.1246), a = (p.azimuth * Math.PI) / 180, e = (Math.max(0.35, p.altitude) * Math.PI) / 180;
      dir.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e));
      // light reaching the ground through ever more air: weaker and redder as it sets, gone just after
      const h = p.altitude; sun.intensity = 4.6 * step(-0.9, 4.5, h) + 0.75 * step(-0.9, 0.3, h); sun.color.setRGB(1, 0.36 + 0.3 * step(-0.5, 5, h), 0.13 + 0.33 * step(-0.5, 6, h));
      lamps.value = 1 - step(-2.2, 2.2, h);
      open = 1.0 + 0.55 * (1 - step(-3, 3, h));
      // repaint the sky every minute of game time (about every 8 seconds of play)
      const k = Math.floor(minutes); if (k === painted) return; painted = k;
      const m = sunPosition(new Date(Date.UTC(2026, 11, 24, 0, 0) + (k + 0.5) * 60000), 51.5078, -0.1246), b = (m.azimuth * Math.PI) / 180, c = (m.altitude * Math.PI) / 180;
      sky.paint(renderer, new Vector3(Math.sin(b) * Math.cos(c), Math.sin(c), -Math.cos(b) * Math.cos(c)), m.altitude);
      env = pmrem.fromEquirectangular(sky.target.texture, env as never) as unknown as RenderTarget; scene.environment = env.texture;
    },
    follow(x, y, z) { sun.target.position.set(x, y, z); sun.position.set(x, y, z).addScaledVector(dir, 300); sun.target.updateMatrixWorld(); },
    render(camera) {
      // the two far shadow layers take turns, one per frame; the near one, with the runner in it, is always fresh
      turn++; for (const [i, l] of (csm.lights as { shadow: { autoUpdate: boolean; needsUpdate: boolean } }[]).entries()) if (i) { if (l.shadow.autoUpdate) { l.shadow.autoUpdate = false; l.shadow.needsUpdate = true; } else if (turn % 2 === i % 2) l.shadow.needsUpdate = true; } renderer.toneMappingExposure = open * this.eye; if (!effects) { renderer.render(scene, camera); return; } pipeline ??= build(camera); pipeline.render(); },
  };
  return view;
}
