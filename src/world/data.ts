import { BufferAttribute, BufferGeometry } from 'three/webgpu';

export interface Landmark { osm: string; x: number; z: number; base: number; height: number; heightSource: string; s: number; axis?: number; footprint?: [number, number][] }
export interface StageData {
  origin: { e: number; n: number }; start: number; step: number; charingCross: number; water: number;
  line: number[]; landmarks: Record<string, Landmark>; hungerford: [number, number, number, number][]; footbridges: [number, number][][]; credit: string[];
  /** Neighbouring tracks as x,y,z runs; platform lamps; trees as x, ground, z, height; lamp standards along the river, with the direction inland. */
  side: number[][]; lamps: [number, number, number][]; trees: [number, number, number, number][]; quay: [number, number, number, number, number][]; crowd: [number, number, number, number, number, number][];
  /** Roof terraces with Christmas lights: x, roof level, z, size of the fir (0 for none, -1 for a string along the eaves without posts), then the string's posts as x,z pairs. */
  terraces: [number, number, number, number, number[]][];
  /** Waterloo East platforms: s, then left and right edge of each, in metres to the right of the track. */
  sections: number[][];
  /** Room for lineside equipment: x, ground, z, track heading, s, clear distance. */
  verge: [number, number, number, number, number, number][];
  /** Where a neighbouring track joins an outer lane: s of the blade tips, side (1 right, -1 left), and which way along s the blades point. */
  toes: [number, number, number][];
  /** Tracks that end: x, y, z, direction the end faces, s. Bare parapet facing the line: the same, facing out of the wall. */
  stops: [number, number, number, number, number][]; tags: [number, number, number, number, number][];
}
export interface CityMesh { name: string; layer: string; at: [number, number, number]; geometry: BufferGeometry }

export async function loadStage(base = 'data/', name = 'stage6'): Promise<{ data: StageData; meshes: CityMesh[] }> {
  const get = async (f: string) => { const r = await fetch(base + f); if (!r.ok) throw new Error(`${f}: ${r.status}`); return r; };
  const [data, bin] = await Promise.all([get(`${name}.json`).then((r) => r.json() as Promise<StageData>), get(`${name}-city.bin`).then((r) => new Response(r.body!.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())]);
  return { data, meshes: readMeshes(bin) };
}

/** Undo `planes` in tools/geo/build_stage6.py: low bytes of every column, then high bytes; each number is the zigzagged step from the one before. */
function unplane(b: Uint8Array, at: number, n: number, cols: number, bytes: number, out: Int16Array | Uint16Array | Uint32Array | Uint8Array): number {
  for (let c = 0; c < cols; c++) { let v = 0; for (let i = 0; i < n; i++) { let z = 0; for (let k = 0; k < bytes; k++) z |= b[at + (k * cols + c) * n + i]! << (8 * k); v = (v + ((z >>> 1) ^ -(z & 1))) | 0; out[i * cols + c] = v; } }
  return at + n * cols * bytes;
}
/** Format written by tools/geo/build_stage6.py: header length, JSON header, then for each mesh the packed positions, indices, style and colour (4 bytes), and wall position (4 shorts, 2 cm steps). */
export function readMeshes(bin: ArrayBuffer): CityMesh[] {
  const n = new DataView(bin).getUint32(0, true), start = 4 + n, all = new Uint8Array(bin), pad = (x: number) => (x + 3) & ~3;
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(bin, 4, n))) as { name: string; layer: string; at: [number, number, number]; k: number; nv: number; ni: number; o: number }[];
  return head.map((h) => {
    const p = new Int16Array(h.nv * 3), index = new Uint32Array(h.ni), look = new Uint8Array(h.nv * 4), wall = new Uint16Array(h.nv * 4), geometry = new BufferGeometry();
    let o = start + h.o; o = start + pad(unplane(all, o, h.nv, 3, 2, p) - start); o = start + pad(unplane(all, o, h.ni, 1, 4, index) - start); o = start + pad(unplane(all, o, h.nv, 4, 1, look) - start); unplane(all, o, h.nv, 4, 2, wall);
    geometry.setAttribute('position', new BufferAttribute(Float32Array.from(p, (v) => v / h.k), 3));
    geometry.setAttribute('look', new BufferAttribute(look, 4, true)); geometry.setAttribute('wall', new BufferAttribute(wall, 4, true)); geometry.setIndex(new BufferAttribute(index, 1));
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    return { name: h.name, layer: h.layer, at: h.at, geometry };
  });
}
