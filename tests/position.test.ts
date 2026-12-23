// Positions are checked against the raw OpenStreetMap outlines with a second, separate conversion (Helmert shift plus the
// published National Grid projection), so a mistake in the Python build cannot hide itself. Heights are read from the geometry that is drawn.
import { existsSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { type BufferGeometry, Matrix4, Mesh, MeshStandardNodeMaterial, Texture, Vector3 } from 'three/webgpu';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { Surfaces } from '../src/render/surfaces.ts';
import { readMeshes, type StageData } from '../src/world/data.ts';
import { buildHeroes } from '../src/world/heroes.ts';
import { buildSouthBank } from '../src/world/southbank.ts';
import { buildSquare } from '../src/world/square.ts';
import { Track } from '../src/world/track.ts';

/** WGS84 to National Grid by the Ordnance Survey's seven-parameter shift: good to a few metres anywhere in Britain. */
function toGrid(lat: number, lon: number): [number, number] {
  const r = Math.PI / 180, p = lat * r, l = lon * r, a = 6378137, e2 = 0.00669438, v = a / Math.sqrt(1 - e2 * Math.sin(p) ** 2), h = 50;
  const X = (v + h) * Math.cos(p) * Math.cos(l), Y = (v + h) * Math.cos(p) * Math.sin(l), Z = (v * (1 - e2) + h) * Math.sin(p);
  const s = 1 + 20.4894e-6, sec = r / 3600, rx = -0.1502 * sec, ry = -0.247 * sec, rz = -0.8421 * sec;
  const x = -446.448 + s * X - rz * Y + ry * Z, y = 125.157 + rz * X + s * Y - rx * Z, z = -542.06 - ry * X + rx * Y + s * Z;
  const A = 6377563.396, B = 6356256.909, E2 = 1 - (B * B) / (A * A), q = Math.hypot(x, y);
  let f = Math.atan2(z, q * (1 - E2)); for (let i = 0; i < 8; i++) f = Math.atan2(z + (E2 * A * Math.sin(f)) / Math.sqrt(1 - E2 * Math.sin(f) ** 2), q);
  const g = Math.atan2(y, x), F = 0.9996012717, f0 = 49 * r, g0 = -2 * r, n = (A - B) / (A + B), S = Math.sin(f), C = Math.cos(f), T = Math.tan(f);
  const nu = (A * F) / Math.sqrt(1 - E2 * S * S), rho = (A * F * (1 - E2)) / (1 - E2 * S * S) ** 1.5, eta = nu / rho - 1, d = f - f0, m = f + f0;
  const M = B * F * ((1 + n + 1.25 * n * n + 1.25 * n ** 3) * d - (3 * n + 3 * n * n + 2.625 * n ** 3) * Math.sin(d) * Math.cos(m) + (1.875 * n * n + 1.875 * n ** 3) * Math.sin(2 * d) * Math.cos(2 * m) - (35 / 24) * n ** 3 * Math.sin(3 * d) * Math.cos(3 * m));
  const D = g - g0;
  return [
    400000 + nu * C * D + (nu / 6) * C ** 3 * (nu / rho - T * T) * D ** 3 + (nu / 120) * C ** 5 * (5 - 18 * T * T + T ** 4 + 14 * eta - 58 * T * T * eta) * D ** 5,
    M - 100000 + (nu / 2) * S * C * D * D + (nu / 24) * S * C ** 3 * (5 - T * T + 9 * eta) * D ** 4 + (nu / 720) * S * C ** 5 * (61 - 58 * T * T + T ** 4) * D ** 6,
  ];
}

interface P { lat: number; lon: number }
interface El { type: string; id: number; geometry?: P[]; members?: { role: string; geometry?: P[] }[] }
const json = <T>(f: string): T => JSON.parse(readFileSync(f, 'utf8')) as T;
const data = json<StageData>('public/data/stage6.json');
const osm = new Map<string, El>();

function centroid(e: El): [number, number] {
  const rings = e.geometry ? [e.geometry] : (e.members ?? []).filter((m) => m.role === 'outer' && m.geometry).map((m) => m.geometry!);
  let A = 0, X = 0, Y = 0; const o = [data.origin.e, data.origin.n] as const;
  // a relation's outer ring can be split into pieces: join them end to end first
  const list = rings.map((g) => [...g]), joined: P[][] = [], same = (a: P, b: P) => a.lat === b.lat && a.lon === b.lon;
  while (list.length) {
    const r = list.shift()!;
    for (let k = 0; !same(r[0]!, r.at(-1)!) && k < list.length; k++) { const q = list[k]!, end = r.at(-1)!; if (same(q[0]!, end)) r.push(...q.slice(1)); else if (same(q.at(-1)!, end)) r.push(...q.reverse().slice(1)); else continue; list.splice(k, 1); k = -1; }
    joined.push(r);
  }
  for (const r of joined) {
    const p = r.map((q) => { const [E, N] = toGrid(q.lat, q.lon); return [E - o[0], o[1] - N] as const; }); let a = 0, x = 0, y = 0;
    for (let i = 0; i < p.length; i++) { const [x0, y0] = p[i]!, [x1, y1] = p[(i + 1) % p.length]!, c = x0 * y1 - x1 * y0; a += c; x += (x0 + x1) * c; y += (y0 + y1) * c; }
    const sgn = Math.sign(a); A += (a * sgn) / 2; X += (x * sgn) / 6; Y += (y * sgn) / 6;
  }
  return [X / A, Y / A];
}

// published heights in metres, typed in here on purpose rather than read from the build. r: how far from the centre the top may be.
// at: measure over this part instead. Victoria Tower's 98.5 m is to its corner turrets; its flagstaff goes higher.
const HEIGHTS: Record<string, { h: number; r: number; at?: string }> = {
  shard: { h: 309.6, r: 30 }, 'southwark-cathedral': { h: 50, r: 50 }, 'st-pauls': { h: 111, r: 90 }, 'shell-centre': { h: 107, r: 60 },
  'london-eye': { h: 135, r: 75 }, 'elizabeth-tower': { h: 96, r: 12 }, 'nelsons-column': { h: 51.6, r: 10 }, 'palace-of-westminster': { h: 98.5, r: 3, at: 'way/1127232174' },
};
const drawn: { g: BufferGeometry; at: Matrix4 }[] = [];

/** Anything asked of it gives itself back: stands in for the browser's canvas, since only shapes are measured here. */
const anything: unknown = new Proxy(() => undefined, { get: (_, k) => (k === Symbol.toPrimitive ? () => 1 : k === 'then' ? undefined : anything), set: () => true, apply: () => anything });

beforeAll(() => {
  for (const f of ['buildings', 'east', 'rail', 'river', 'south']) for (const e of json<{ elements: El[] }>(`data/osm/stage6-${f}.json`).elements) if (e.geometry ?? e.members) osm.set(`${e.type}/${e.id}`, e);
  const b = gunzipSync(readFileSync('public/data/stage6-city.bin'));
  for (const m of readMeshes(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer)) if (m.layer === 'city') drawn.push({ g: m.geometry, at: new Matrix4().makeTranslation(...m.at) });
  const track = new Track(data), paint = new MeshStandardNodeMaterial(), lamps = { value: 1 }, none = new Proxy({}, { get: () => new Proxy({}, { get: () => new Texture() }) }) as Surfaces;
  for (const h of buildHeroes(data, track)) drawn.push({ g: h.geometry, at: new Matrix4() });
  vi.stubGlobal('document', anything);
  for (const o of [buildSouthBank(data, track, paint, lamps), buildSquare(data, paint, none, lamps)]) { o.updateMatrixWorld(true); o.traverse((q) => { if (q instanceof Mesh) drawn.push({ g: q.geometry as BufferGeometry, at: q.matrixWorld }); }); }
  vi.unstubAllGlobals();
});

describe('landmarks', () => {
  it('converts a known point correctly', () => {
    // Ordnance Survey's worked example: 52 39 28.8282 N, 1 42 57.8663 E is E 651409.804, N 313177.450
    const [e, n] = toGrid(52 + 39 / 60 + 28.8282 / 3600, 1 + 42 / 60 + 57.8663 / 3600);
    expect(Math.hypot(e - 651409.804, n - 313177.45)).toBeLessThan(4);
  });
  it.each(Object.keys(data.landmarks))('%s stands within 5 m of its place on the map', (id) => {
    const l = data.landmarks[id]!, e = osm.get(l.osm);
    expect(e, `${l.osm} is missing from data/osm`).toBeDefined();
    const [x, z] = centroid(e!);
    expect(Math.hypot(l.x - x, l.z - z)).toBeLessThan(5);
  });
  it.each(Object.entries(HEIGHTS))('%s is drawn within 2 %% of its real height', (id, { h, r, at: part }) => {
    const l = data.landmarks[id]!, [cx, cz] = part ? centroid(osm.get(part)!) : [l.x, l.z]; let top = -Infinity;
    const v = new Vector3(); for (const { g, at } of drawn) { const p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(at); if (Math.hypot(v.x - cx, v.z - cz) < r) top = Math.max(top, v.y); } }
    expect(Math.abs(top - l.base - h) / h, `drawn ${(top - l.base).toFixed(1)} m, real ${h} m`).toBeLessThan(0.02);
  });
  it('has the raw map data it checks against', () => { expect(existsSync('data/osm/stage6-buildings.json')).toBe(true); });
});
