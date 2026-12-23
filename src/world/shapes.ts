import { BoxGeometry, BufferAttribute, BufferGeometry, Color, Matrix4, Quaternion, Vector3 } from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Paint a geometry one colour and drop what the grey material does not use, so pieces can be merged. */
export function tint(g: BufferGeometry, color: number): BufferGeometry {
  const o = g.index ? g.toNonIndexed() : g, n = o.getAttribute('position').count, c = new Color(color), a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  const r = new BufferGeometry();
  r.setAttribute('position', o.getAttribute('position')); r.setAttribute('color', new BufferAttribute(a, 3));
  return r;
}
export const box = (w: number, h: number, l: number, x: number, y: number, z: number, color: number): BufferGeometry => tint(new BoxGeometry(w, h, l).translate(x, y, z), color);
export function merge(parts: BufferGeometry[]): BufferGeometry { const g = mergeGeometries(parts); g.computeBoundingSphere(); return g; }

const a = new Vector3(), b = new Vector3(), up = new Vector3(0, 1, 0), dir = new Vector3(), q = new Quaternion(), m = new Matrix4(), one = new Vector3(1, 1, 1);
/** A square bar between two points. */
export function bar(p: [number, number, number], r: [number, number, number], thick: number, color: number, wide = thick): BufferGeometry {
  a.set(...p); b.set(...r); dir.subVectors(b, a); const len = dir.length();
  q.setFromUnitVectors(up, dir.normalize()); m.compose(a.add(b).multiplyScalar(0.5), q, one);
  return tint(new BoxGeometry(wide, len, thick).applyMatrix4(m), color);
}
