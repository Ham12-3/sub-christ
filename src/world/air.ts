// Cold air: a few flakes of snow, and gulls over the river.
import { BufferAttribute, BufferGeometry, DoubleSide, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshBasicNodeMaterial, MeshStandardNodeMaterial, PlaneGeometry } from 'three/webgpu';
import { abs, attribute, cameraPosition, cos, float, fract, mix, positionGeometry, sin, smoothstep, time, uv, vec3 as vec3Typed, cameraWorldMatrix, vec4 } from 'three/tsl';
import { MAIN_ONLY } from '../render/layers.ts';
import { Rng } from '../core/rng.ts';

/* eslint-disable @typescript-eslint/no-explicit-any -- TSL node types do not compose through helper functions */
type N = any;
const vec3: (...a: N[]) => N = vec3Typed as N;
const share = (g: BufferGeometry, name: string, data: Float32Array, size: number) => { g.setAttribute(name, new InstancedBufferAttribute(data, size)); return g; };
export interface Air { group: Group; outdoors(yes: boolean): void }

export function buildAir(lamps: { value: number }, water: number, quality: string): Air {
  const group = new Group(), rng = new Rng(5), dusk = lamps as unknown as N, one = new Matrix4(), right: N = cameraWorldMatrix.mul(vec4(1, 0, 0, 0)).xyz, up: N = cameraWorldMatrix.mul(vec4(0, 1, 0, 0)).xyz;
  const make = (g: BufferGeometry, m: MeshBasicNodeMaterial | MeshStandardNodeMaterial, n: number) => { const x = new InstancedMesh(g, m, n); for (let i = 0; i < n; i++) x.setMatrixAt(i, one); x.frustumCulled = false; x.layers.set(MAIN_ONLY); group.add(x); return x; };
  // snow: flakes in a box that travels with the camera, each keeping its own place in the world until it leaves the box
  const flakes = quality === 'high' ? 1500 : quality === 'medium' ? 800 : 300, box = vec3(34, 15, 34), seeds = new Float32Array(flakes * 4).map(() => rng.next()), f: N = attribute('seed', 'vec4');
  const drift: N = vec3(sin(time.mul(0.7).add(f.w.mul(40))).mul(0.5).add(time.mul(0.55)), time.mul(f.w.mul(0.5).add(0.75)).negate(), cos(time.mul(0.6).add(f.w.mul(70))).mul(0.5).add(time.mul(0.2)));
  const at: N = fract(f.xyz.add(drift.sub(cameraPosition).div(box))).sub(0.5).mul(box), size: N = f.w.mul(0.009).add(0.008), snow = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  snow.positionNode = cameraPosition.add(at).add(right.mul(positionGeometry.x).add(up.mul(positionGeometry.y)).mul(size)); const r: N = uv().sub(0.5).length().mul(2);
  snow.colorNode = mix(vec3(0.8, 0.8, 0.86), vec3(0.62, 0.55, 0.56), dusk); snow.opacityNode = smoothstep(1, 0.3, r).mul(0.75).mul(smoothstep(1.2, 3, at.length())).mul(smoothstep(17, 10, at.length()));
  const flurry = make(share(new PlaneGeometry(2, 2), 'seed', seeds, 4), snow, flakes);
  // gulls: two hinged wings and a body, wheeling over the river
  const n = 16, wing = new BufferGeometry(); wing.setAttribute('position', new BufferAttribute(new Float32Array([-0.07, 0, 0.3, 0.07, 0, 0.3, 0, 0.02, -0.34, 0.06, 0, -0.12, 0.05, 0, 0.12, 0.46, 0, 0.06, 0.06, 0, -0.12, 0.46, 0, 0.06, 0.44, 0, -0.1, 0.46, 0, 0.06, 0.95, 0, 0.16, 0.44, 0, -0.1, -0.06, 0, -0.12, -0.46, 0, 0.06, -0.05, 0, 0.12, -0.06, 0, -0.12, -0.44, 0, -0.1, -0.46, 0, 0.06, -0.46, 0, 0.06, -0.44, 0, -0.1, -0.95, 0, 0.16]), 3)); wing.computeVertexNormals();
  const path = new Float32Array(n * 4), mid = new Float32Array(n * 4); for (let i = 0; i < n; i++) { path.set([rng.range(18, 60), rng.range(0.1, 0.2) * (rng.chance(0.5) ? 1 : -1), rng.range(0, 6.28), rng.range(0, 6.28)], i * 4); mid.set([rng.range(170, 400), water + rng.range(14, 34), rng.range(60, 330), 0], i * 4); }
  share(share(wing, 'path', path, 4), 'mid', mid, 4); const p: N = attribute('path', 'vec4'), c: N = attribute('mid', 'vec4'), a: N = p.z.add(time.mul(p.y)), x: N = positionGeometry.x, beat: N = sin(time.mul(7).add(p.w)).mul(smoothstep(-0.2, 0.5, sin(time.mul(0.5).add(p.w)))).mul(0.55).add(0.18), y: N = abs(x).mul(beat).sub(abs(x).sub(0.45).max(0).mul(beat).mul(0.7)), turn: N = p.y.sign();
  const fwd: N = vec3(sin(a).negate(), 0, cos(a)).mul(turn), side: N = vec3(cos(a), float(0.35).mul(turn), sin(a)), gull = new MeshStandardNodeMaterial({ color: 0xb9bcc0, roughness: 0.8, side: DoubleSide });
  gull.positionNode = c.xyz.add(vec3(cos(a).mul(p.x), sin(time.mul(0.3).add(p.w)).mul(2), sin(a).mul(p.x))).add(side.mul(x)).add(fwd.mul(positionGeometry.z.negate())).add(vec3(0, y.add(positionGeometry.y), 0)); gull.colorNode = mix(vec3(0.42, 0.43, 0.45), vec3(0.03), smoothstep(0.75, 0.85, abs(x))); make(wing, gull, n);
  return { group, outdoors(yes) { flurry.visible = yes; } };
}
