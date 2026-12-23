// Placing things along a line: single meshes and repeated pieces, skipped when they are far from the runner.
import { BufferAttribute, Group, InstancedMesh, Object3D, type BufferGeometry, type Material } from 'three/webgpu';
import type { Track } from './track.ts';

/** Places the pieces that repeat along the line, in groups that can be skipped when far away. */
export class Lay {
  readonly group = new Group(); readonly parts: { a: number; b: number; far: number; o: Object3D }[] = [];
  constructor(private readonly t: Track) {}
  add(o: Object3D, a: number, b: number, far = 500): void { o.matrixAutoUpdate = false; o.updateMatrix(); this.group.add(o); this.parts.push({ a, b, far, o }); }
  repeat(list: [BufferGeometry, Material, boolean?][], at: number[], every: number, up: (s: number) => number = () => 0, far = 500, cell = 60, right: (s: number) => number = () => 0): void {
    const cells = new Map<number, number[]>(), o = new Object3D(); for (const s of at) { const k = Math.floor(s / cell); (cells.get(k) ?? cells.set(k, []).get(k)!).push(s); }
    for (const [k, l] of cells) for (const [g, m, cast] of list) {
      const i = new InstancedMesh(g, m, l.length); l.forEach((s, n) => { const p = this.t.at(s, right(s), up(s)), a = this.t.at(s - every / 2, 0, up(s - every / 2)), b = this.t.at(s + every / 2, 0, up(s + every / 2)); o.position.set(p.x, p.y, p.z); o.rotation.set(Math.atan2(b.y - a.y, every), -p.heading, 0, 'YXZ'); o.updateMatrix(); i.setMatrixAt(n, o.matrix); });
      i.castShadow = cast ?? false; i.receiveShadow = true; i.computeBoundingSphere(); this.add(i, k * cell, (k + 1) * cell, far);
    }
  }
  update(s: number): void { for (const q of this.parts) q.o.visible = q.b > s - 14 && q.a < s + q.far; }
}
export const seq = (a: number, b: number, d: number): number[] => { const o: number[] = []; for (let s = a; s < b - 1e-6; s += d) o.push(s); return o; };
/** Gives a mesh its position in the tunnel's own frame, which the underground materials read. */
export function setSect(g: BufferGeometry, sect: Float32Array, sn: Float32Array): void { g.setAttribute('sect', new BufferAttribute(sect, 4)); g.setAttribute('sn', new BufferAttribute(sn, 3)); }
