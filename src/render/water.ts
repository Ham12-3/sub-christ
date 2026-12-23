// The Thames: brown-green, choppy, with reflections broken by the waves and stretched towards the viewer.
import { MeshBasicNodeMaterial, type Object3D } from 'three/webgpu';
import { cameraPosition, dot, float, max, mix, mx_noise_float, positionWorld, reflector, smoothstep, time, vec2, vec3 } from 'three/tsl';

/* eslint-disable @typescript-eslint/no-explicit-any -- TSL node types do not compose through helper functions */
type N = any;
/** Wave height in metres: tide-driven chop in crossing directions. */
const chop = (p: N, detail: N): N => mx_noise_float(vec3(p.mul(vec2(0.16, 0.24)), time.mul(0.35))).mul(0.32).add(mx_noise_float(vec3(p.mul(vec2(0.55, 0.8)).add(vec2(time.mul(0.3), 5)), time.mul(0.6))).mul(0.13)).add(mx_noise_float(vec3(p.mul(vec2(1.9, 2.6)).add(vec2(3, time.mul(-0.5))), time.mul(1.1))).mul(0.042).mul(detail));

export function waterMaterial(lamps: { value: number }, scale: number): { material: MeshBasicNodeMaterial; mirror: Object3D } {
  const m = new MeshBasicNodeMaterial(), r = reflector({ resolutionScale: scale, bounces: false, generateMipmaps: true } as never) as N, p: N = positionWorld, eye: N = cameraPosition.sub(p), dist: N = eye.length(), v: N = eye.div(dist);
  const q: N = p.xz, e = 0.18, near: N = smoothstep(260, 40, dist), h: N = chop(q, near), sx: N = chop(q.add(vec2(e, 0)), near).sub(h).div(e), sz: N = chop(q.add(vec2(0, e)), near).sub(h).div(e);
  const calm: N = smoothstep(900, 60, dist).mul(0.75).add(0.25), n: N = vec3(sx.negate().mul(calm), 1, sz.negate().mul(calm)).normalize();
  // the mirror picture, bent by the slope and smeared down the screen
  const side: N = n.x.mul(v.z).sub(n.z.mul(v.x)), toward: N = n.x.mul(v.x).add(n.z.mul(v.z)), uv0: N = r.uvNode, k: N = float(1).div(dist.mul(0.012).add(1)); let c: N = vec3(0);
  const taps = [[-0.05, 0.12], [-0.015, 0.2], [0.02, 0.26], [0.06, 0.22], [0.12, 0.13], [0.2, 0.07]] as const;
  for (const [d, w] of taps) c = c.add(r.sample(uv0.add(vec2(side.mul(0.22), toward.mul(0.5).add(d * 0.62)).mul(k)).clamp(0.002, 0.998)).rgb.mul(w));
  const facing: N = max(dot(n, v), 0.02), fres: N = float(0.02).add(float(0.98).mul(float(1).sub(facing).pow(5))).mul(0.86), dusk = lamps as unknown as N;
  const silt: N = mix(vec3(0.075, 0.062, 0.034), vec3(0.03, 0.026, 0.019), dusk).mul(mx_noise_float(vec3(q.mul(0.012), 3)).mul(0.3).add(1)).mul(h.mul(0.9).add(1));
  m.colorNode = silt.add(c.mul(fres.mul(1.05).add(0.05)));
  return { material: m, mirror: r.target as Object3D };
}
