// The dusk sky over London on 24 December: a colour model for a sun between +3 and -3 degrees, with high thin cloud and a broken lower layer
// lit from below. It is drawn once into a wrap-around picture, which is then the background and the light for everything in shade.
import { HalfFloatType, LinearFilter, NodeMaterial, QuadMesh, RenderTarget, RepeatWrapping, Vector3, type WebGPURenderer } from 'three/webgpu';
import { abs, color, cos, dot, exp, float, Fn, max, mix, mx_fractal_noise_float, normalize, PI, pow, sin, smoothstep, uniform, uv, vec2, vec3, vec4 } from 'three/tsl';

/* eslint-disable @typescript-eslint/no-explicit-any -- TSL node types do not compose through helper functions */
type N = any;
/** Radiance in direction `d` for the sun direction `sun`. `alt` is the sun's height in degrees. */
const skyColour = (d: N, sun: N, alt: N): N => {
  const y = max(d.y, 0), flat = normalize(vec3(sun.x, 0, sun.z)), hd = normalize(vec3(d.x, 0.0001, d.z)), toward = dot(hd, flat).mul(0.5).add(0.5).clamp(0.0001, 1);
  const night = smoothstep(2.5, -3.5, alt); // 0 at mid afternoon, 1 in deep dusk
  const zenith = mix(color(0x4f78ad).mul(0.9), color(0x1c2f57).mul(0.55), night), mid = mix(color(0x9db4cc), color(0x5a6c93).mul(0.75), night);
  const away = mix(color(0xb9b4c0), color(0x7b7391).mul(0.62), night), west = mix(color(0xffc27a).mul(1.5), color(0xf08a4a).mul(1.0), night);
  const rim = mix(away, west, pow(toward, 3.2));
  let c: N = mix(rim, mid, smoothstep(0, 0.34, y).max(0.0001).pow(0.75)); c = mix(c, zenith, smoothstep(0.12, 0.95, y));
  const near = dot(d, sun).clamp(0.0001, 1);
  c = c.add(color(0xffa04a).mul(pow(near, 7)).mul(0.55).mul(exp(y.mul(-4.5)))).add(color(0xffc070).mul(pow(near, 90)).mul(1.6).mul(exp(y.mul(-7))));
  // cloud: a flat layer seen in perspective, stretched along the wind
  const p = vec2(d.x, d.z).div(y.add(0.11)), w = vec2(p.x.mul(0.8).add(p.y.mul(0.6)), p.y.mul(0.8).sub(p.x.mul(0.6)));
  const warp = mx_fractal_noise_float(vec3(w.mul(0.5), 3.1), 2, 2, 0.5, 1).mul(0.35), hi = mx_fractal_noise_float(vec3(w.x.mul(0.5).add(warp), w.y.mul(1.1), 7.7), 5, 2.1, 0.5, 1);
  const lo = mx_fractal_noise_float(vec3(w.mul(vec2(0.95, 1.35)).add(warp), 1.3), 7, 2.05, 0.52, 1), fade = smoothstep(0.0, 0.09, y);
  const lit = pow(toward, 2.2).mul(exp(y.mul(-1.7))), under = mix(color(0x9a9db0).mul(mix(float(0.95), float(0.42), night)), mix(color(0xffb27c).mul(1.5), color(0xe8744e).mul(0.95), night), lit);
  c = mix(c, under.mul(1.12), smoothstep(0.05, 0.7, hi).mul(0.26).mul(fade));
  const body = smoothstep(-0.02, 0.55, lo), edge = smoothstep(-0.02, 0.2, lo).sub(smoothstep(0.2, 0.55, lo)), dark = mix(color(0x7f879c).mul(mix(float(0.85), float(0.36), night)), color(0xa3707a).mul(mix(float(0.95), float(0.5), night)), lit);
  c = mix(c, dark.add(under.mul(edge).mul(0.4)), body.mul(0.72).mul(fade));
  return c.clamp(0, 40);
};

export interface Sky { target: RenderTarget; paint(renderer: WebGPURenderer, sun: Vector3, altitude: number): void }
export function createSky(width: number): Sky {
  const target = new RenderTarget(width, width / 2, { type: HalfFloatType, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter }); target.texture.wrapS = RepeatWrapping;
  const sun = uniform(new Vector3(0, 0, 1)), alt = uniform(0), m = new NodeMaterial(); m.depthTest = m.depthWrite = false;
  m.fragmentNode = Fn(() => {
    const u = uv(), phi = u.x.sub(0.5).mul(PI.mul(2)), th = u.y.mul(PI), d = vec3(sin(th).mul(cos(phi)), cos(th).negate(), sin(th).mul(sin(phi))).toVar();
    const s = skyColour(vec3(d.x, abs(d.y), d.z).normalize(), sun, alt), ground = mix(color(0x2e2b29), color(0x3a3330), smoothstep(-0.4, 0, d.y)).mul(mix(float(0.75), float(0.4), smoothstep(2.5, -3.5, alt)));
    return vec4(mix(ground, s, smoothstep(-0.03, 0.0, d.y)), 1);
  })();
  const quad = new QuadMesh(m);
  return { target, paint(r, dir, altitude) { sun.value.copy(dir); alt.value = altitude; const old = r.getRenderTarget(), tone = r.toneMapping; r.setRenderTarget(target); quad.render(r); r.setRenderTarget(old); r.toneMapping = tone; } };
}
