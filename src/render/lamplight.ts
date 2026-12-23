// Real light from the platform lamps nearest the runner. The number of lights never changes, so nothing is recompiled during play.
import { Group, PointLight } from 'three/webgpu';

export function lampLights(lamps: [number, number, number][], count: number, dusk: { value: number }): { group: Group; lights: PointLight[]; update(x: number, y: number, z: number, ahead: [number, number]): void } {
  const group = new Group(), set = Array.from({ length: count }, () => { const l = new PointLight(0xffd6a0, 0, 19, 1.7); group.add(l); return l; });
  return { group, lights: set, update(x, y, z, [ax, az]) {
    const cx = x + ax * 5, cz = z + az * 5, best = lamps.map((l, i) => [Math.hypot(l[0] - cx, l[2] - cz) + Math.abs(l[1] - y - 5), i] as const).filter(([d]) => d < 30).sort((a, b) => a[0] - b[0]).slice(0, count);
    // each lamp fades with its distance, so swapping one for the next is never seen
    set.forEach((l, k) => { const b = best[k]; if (!b) { l.intensity = 0; return; } const p = lamps[b[1]]!; l.position.set(p[0], p[1], p[2]); const edge = best.length === count ? best[count - 1]![0] : 30; l.intensity = (14 + 26 * dusk.value) * Math.min(1, Math.max(0, (edge - b[0]) / 6)); });
  } };
}
