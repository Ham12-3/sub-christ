// The stone fronts round Trafalgar Square: Canada House, the corner blocks to the south, Pall Mall East, the Sainsbury Wing, Admiralty Arch and South Africa House.
// Outlines are OpenStreetMap's. Heights are Environment Agency LIDAR above the ground there. Storeys, window shapes and roofs are read from the photos in refs/trafalgar-square
// (119010821 Canada House, 132062608 and 179394707 the southern corner, 106745050 South Africa House). Where no photo shows a front, it gets the same plain Portland classicism.
import { balustrade, band, cornice, offset, outward, pilaster, Soup, type Kind, type Opening, type P2, type Sash } from './trafalgar-kit.ts';

interface Storey { h: number; wall?: Kind; o: Opening | null; bay?: number; top?: readonly P2[]; order?: boolean }
interface Roof { h: number; set: number; kind: 'slate' | 'lead'; dormers?: number }
export interface Block { name: string; ring: readonly P2[]; y: number; stone: number; bay: number; storeys: Storey[]; rail?: number; roof?: Roof; stacks?: readonly P2[]; flood?: number; pole?: P2 }

const warm = (nx: number, ny: number, lit: number, frame = 0.75): Sash => ({ nx, ny, frame, lit }), shop: Sash = { nx: 3, ny: 2, frame: 0.12, lit: 0.8, cool: true };
const PORT = 0xb9b1a1, PALE = 0xc6bfb1, BATH = 0xb89b6d, BUFF = 0xb59f80;
const ground = (h: number, lit = 0.6): Storey => ({ h, wall: 'rustic', o: { w: 1.7, h: h - 1.5, sill: 0.7, deep: 0.4, sash: warm(2, 4, lit) }, top: band(0.35, 0.16) });
const tall = (h: number, hood: 0 | 1 | 2 = 1): Storey => ({ h, o: { w: 1.25, h: h - 1.75, sill: 0.75, hood, trim: 0.14, sash: warm(2, 4, 0.32) } });
const plain = (h: number, lit = 0.36): Storey => ({ h, o: { w: 1.2, h: h - 1.35, sill: 0.75, trim: 0.12, sash: warm(2, 4, lit) } });
const attic = (h: number): Storey => ({ h, o: { w: 1.15, h: h - 1.5, sill: 0.7, sash: warm(2, 2, 0.4) }, top: cornice(0.55, 0.5) });
const big = (s: Storey, o = 0.85, h = 0.85): Storey => ({ ...s, top: cornice(h, o) });

// Canada House faces the square along one line, 55 m long; three parts of different height, as LIDAR and the photo show
const N0: P2 = [-349, -29.4], D: P2 = [0.2735, 0.9619], front = (t: number, out: number): P2 => [N0[0] + D[0] * t + D[1] * out, N0[1] + D[1] * t - D[0] * out];
const canada = (a: number, b: number, out: number, back: number): P2[] => [front(a, out), front(b, out), front(b, -back), front(a, -back)];
const canadaLow: Storey[] = [{ h: 5.2, o: { w: 1.55, h: 3.3, sill: 0.8, deep: 0.4, sash: warm(2, 4, 0.55) }, top: band(0.4, 0.14) }, { h: 5.4, o: { w: 1.5, h: 3.5, sill: 0.6, deep: 0.38, trim: 0.13, sash: warm(2, 4, 0.4) }, order: true }, { h: 1.6, o: null, top: cornice(0.8, 0.9) }, { h: 3.2, o: { w: 1.2, h: 1.6, sill: 0.8, sash: warm(2, 2, 0.35) }, top: cornice(0.45, 0.4) }];
export const BLOCKS: Block[] = [
  { name: 'canada-north', ring: canada(0, 19, 0, 20), y: 9.1, stone: BATH, bay: 4.1, storeys: canadaLow, rail: 1.1, flood: 0.35 },
  { name: 'canada-centre', ring: canada(17.5, 39.5, 1.1, 19), y: 9.1, stone: BATH, bay: 4.2, storeys: [...canadaLow.slice(0, 3), { h: 4.2, o: { w: 1.45, h: 2.9, sill: 0.4, trim: 0.12, sash: warm(2, 4, 0.45) }, top: band(0.4, 0.3) }, { h: 3.3, o: { w: 1.25, h: 1.5, sill: 0.8, sash: warm(2, 2, 0.4) }, top: cornice(0.5, 0.45) }], rail: 1.2, flood: 0.35, pole: front(28, -4) },
  { name: 'canada-south', ring: canada(38, 55.2, 0.3, 19), y: 9.1, stone: BATH, bay: 4.2, storeys: canadaLow, rail: 1.1, flood: 0.35 },
  { name: 'behind-canada', ring: [[-374.3, -22.3], [-365, -7], [-361.5, 2], [-357.5, 14], [-355, 27.5], [-385.7, 24.7], [-401, -6.3]], y: 9.6, stone: PALE, bay: 5.2, storeys: [{ h: 19, o: null }, { h: 5.6, o: { w: 2, h: 1.5, sill: 2.4, trim: 0.1, sash: warm(1, 1, 0.15, 0.1) }, top: cornice(0.6, 0.6) }], rail: 1, roof: { h: 7.6, set: 3, kind: 'lead', dormers: 7 } },
  { name: 'cockspur-corner', ring: [[-327.6, 61.2], [-330, 62.4], [-333.7, 81.3], [-331.7, 84.2], [-291.3, 91.5], [-287.6, 90.8], [-284.3, 89.2], [-281, 86], [-277.7, 80.9], [-276.6, 77.9], [-277.1, 74.6], [-278.8, 72], [-281.4, 70.6], [-288.6, 68.4]], y: 8.6, stone: PORT, bay: 3.5, storeys: [ground(4.6, 0.8), { h: 2.7, wall: 'rustic', o: { w: 1.15, h: 1.35, sill: 0.6, sash: warm(2, 2, 0.4) }, top: band(0.3, 0.2) }, tall(4.5, 1), big(plain(3.2), 0.8, 0.75), attic(3.3)], rail: 1.15, roof: { h: 4.6, set: 2.4, kind: 'slate', dormers: 3.5 }, stacks: [[-306, 78], [-318, 74], [-291, 80]], flood: 0.5, pole: [-284, 79] },
  { name: 'cockspur-hotel', ring: [[-344.4, 79.3], [-340.7, 58.8], [-342.3, 56.6], [-371.4, 52.9], [-393.4, 53.8], [-399.5, 72.6], [-363.5, 78.8]], y: 9.3, stone: BUFF, bay: 4.4, storeys: [{ h: 5, o: { w: 3.2, h: 3.5, sill: 0.5, deep: 0.45, ledge: false, sash: shop }, top: band(0.5, 0.3) }, ...[3.5, 3.5, 3.4].map((h): Storey => ({ h, o: { w: 2, h: 2, sill: 0.8, deep: 0.35, sash: { nx: 2, ny: 1, frame: 0.2, lit: 0.45 } } })), big({ h: 3.4, o: { w: 2, h: 1.9, sill: 0.8, deep: 0.35, sash: { nx: 2, ny: 1, frame: 0.2, lit: 0.45 } } }, 0.8)], rail: 1, roof: { h: 6.5, set: 2.6, kind: 'slate', dormers: 4.4 }, stacks: [[-352, 68], [-374, 66]] },
  { name: 'spring-gardens', ring: [[-393.4, 53.8], [-399.5, 72.6], [-418.5, 70.2], [-419.5, 58.2], [-415.1, 54.7], [-409.7, 53.4]], y: 9.3, stone: PORT, bay: 3.4, storeys: [ground(5, 0.7), tall(4.4, 2), tall(4, 1), big(plain(3.5)), attic(3.4)], rail: 1.1, roof: { h: 5.5, set: 2.4, kind: 'slate', dormers: 3.4 }, stacks: [[-404, 64]] },
  { name: 'spring-gardens-south', ring: [[-404.3, 85.1], [-383, 121.1], [-351, 101.9], [-347.1, 78.9], [-363.5, 78.8], [-367, 88.6], [-381.7, 97.8], [-391.4, 81.7]], y: 8.7, stone: PALE, bay: 3.6, storeys: [ground(5), ...[3.5, 3.5, 3.5, 3.5].map((h) => plain(h)), big(plain(3.5)), attic(3.3)], rail: 1 },
  { name: 'pall-mall-east', ring: [[-442, -40.8], [-431.2, -43.1], [-410.3, -43.8], [-405.3, -35.3], [-401.5, -29], [-426.8, -13.5]], y: 9.9, stone: PALE, bay: 3.3, storeys: [ground(4.6, 0.75), tall(4.2, 1), plain(3.6), big(plain(3.2))], rail: 1.1, roof: { h: 4.8, set: 2.2, kind: 'slate', dormers: 3.3 }, stacks: [[-412, -30], [-420, -36]], flood: 0.3 },
  { name: 'whitcomb-street', ring: [[-433.8, -106.4], [-410.3, -43.8], [-423.1, -38], [-439.8, -83.3], [-444.4, -100.5]], y: 11, stone: BUFF, bay: 3.2, storeys: [ground(4.2), tall(3.9), plain(3.5), big(plain(3.2))], rail: 0.9, roof: { h: 4, set: 2, kind: 'slate', dormers: 3.2 }, stacks: [[-420, -56], [-426, -72]] },
  { name: 'pall-mall-far', ring: [[-471, 13.6], [-487.6, -12.8], [-452.4, -34.3], [-437.3, -8]], y: 9.8, stone: PORT, bay: 3.8, storeys: [ground(5.2), tall(4.4, 2), plain(3.8), plain(3.6), big(plain(3.4)), attic(3.2)], rail: 1.1, roof: { h: 4.6, set: 2.6, kind: 'slate', dormers: 3.8 }, stacks: [[-452, -8], [-462, -2]] },
  { name: 'sainsbury-wing', ring: [[-368.3, -101.2], [-380.6, -106.8], [-419.5, -96.4], [-406.9, -59.9], [-391.6, -36], [-375.3, -45.5], [-371.8, -51.4], [-370.2, -60.7], [-367.3, -66], [-371.7, -89.2]], y: 12.3, stone: PALE, bay: 6.4, storeys: [{ h: 6.4, wall: 'ashlar', o: { w: 2.2, h: 4.2, sill: 0.5, deep: 0.6, ledge: false, sash: { nx: 3, ny: 5, frame: 0.1, lit: 0.9 } }, top: band(0.3, 0.12) }, { h: 7.4, o: { w: 1.7, h: 3.2, sill: 2, deep: 0.3, blind: true, hood: 1, trim: 0.14 }, order: true }, { h: 1.6, o: null, top: cornice(0.9, 0.9) }], rail: 1.3, flood: 0.9 },
  { name: 'admiralty-north', ring: [[-343.2, 118.4], [-338.4, 94], [-332.1, 94.5], [-314.2, 96.5], [-309.1, 98.3], [-311.3, 105], [-310.8, 114.3], [-310.1, 119.7], [-325.6, 124.7]], y: 7, stone: PORT, bay: 3.6, storeys: [ground(5), tall(4.2, 2), big(plain(3.6), 1, 1), attic(3.4)], rail: 1.2, roof: { h: 2.5, set: 3, kind: 'slate' }, stacks: [[-326, 108], [-318, 104]] },
  { name: 'admiralty-arch', ring: [[-310.1, 119.7], [-306, 126], [-298.1, 132.3], [-289.6, 135.7], [-281.8, 135.5], [-274.3, 132.2], [-267.9, 133.8], [-262, 154.4], [-290.7, 165.6], [-308.5, 156.9], [-320.7, 127.8]], y: 6, stone: PORT, bay: 6.2, storeys: [{ h: 9.4, wall: 'rustic', o: { w: 3.4, h: 8, sill: 0, arch: true, deep: 1.6, ledge: false, sash: { nx: 1, ny: 1, frame: 0.05, lit: 0 } }, top: band(0.5, 0.3) }, { ...big(plain(4), 1, 1), bay: 3.1 }, { ...attic(3.6), bay: 3.1 }], rail: 1.3, roof: { h: 1.6, set: 5, kind: 'lead' }, stacks: [[-296, 146], [-280, 146]] },
  { name: 'south-africa-house', ring: [[-171.8, -68], [-170.7, -24.6], [-185.7, -16.6], [-188.5, -16.5], [-190.4, -17.5], [-192.2, -21.3], [-191.8, -66.9]], y: 9.6, stone: PORT, bay: 3.9, storeys: [ground(5.2, 0.5), { h: 4.4, o: { w: 1.5, h: 3, sill: 0.6, arch: true, trim: 0.14, sash: warm(2, 4, 0.5) }, top: band(0.25, 0.1) }, plain(3.4), big(attic(2.8), 1, 0.9)], rail: 1.1 },
  { name: 'south-africa-upper', ring: [[-173.6, -65.6], [-172.6, -26], [-186, -19], [-189.8, -22.5], [-189.4, -64.6]], y: 25.4, stone: PORT, bay: 3.9, storeys: [plain(3.4), attic(3.2)], rail: 1 },
  { name: 'duncannon-street', ring: [[-170.7, -24.6], [-150.6, -39.7], [-129.4, -62.2], [-128, -64.1], [-127.8, -67.5], [-129.3, -68.9], [-135.1, -69.5], [-171.8, -68]], y: 9.9, stone: PORT, bay: 3.7, storeys: [ground(5, 0.8), tall(4.3, 1), plain(3.6), big(plain(3.4)), attic(3.2)], rail: 1.1, roof: { h: 4.2, set: 2.4, kind: 'slate', dormers: 3.7 }, stacks: [[-150, -58], [-162, -50]] }];

/** Places the runner sees the square from. A wall that none of them faces is left blank. */
const EYES: P2[] = [[-212, -66], [-240, -41], [-190, -80], [-120, -82], [-60, -50]];
const wallAngle = (a: P2, b: P2): number => -Math.atan2(b[1] - a[1], b[0] - a[0]);

export function buildBlock(s: Soup, b: Block): void {
  const ring = outward(b.ring), eaves = b.storeys.reduce((h, q) => h + q.h, 0), wash = b.flood ?? 0.12, n = ring.length;
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % n]!, L = Math.hypot(q[0] - p[0], q[1] - p[1]), nx = -(q[1] - p[1]) / L, nz = (q[0] - p[0]) / L, mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2, seen = EYES.some((e) => (e[0] - mx) * nx + (e[1] - mz) * nz > 2);
    s.place(p[0], b.y, p[1], wallAngle(p, q)).flood(wash, 0); let y = -1.5;
    if (!seen) { s.paint(b.stone, 'ashlar').face(0, L, y, eaves); return; }
    s.paint(b.stone, 'rustic').face(0, L, y, 0); y = 0;
    for (const f of b.storeys) {
      const bays = L < 2 ? 0 : Math.max(1, Math.round(L / (f.bay ?? b.bay))), fits = f.o && L / Math.max(1, bays) > f.o.w + 0.7; s.paint(b.stone, f.wall ?? 'ashlar').bays(0, L, y, y + f.h, fits ? bays : 0, fits ? f.o : null);
      if (f.order && L > 8) { s.paint(b.stone, 'plain'); for (let k = 0; k <= bays; k++) { const m = Math.min(L - 0.45, Math.max(0.45, (k * L) / bays)); pilaster(s, m, y, y + f.h, 0.85, 0, 0.3); s.shaded(0.42, () => { for (const e of [-1, 1]) s.quad([m + e * 0.52 - 0.1, y, 0.02], [m + e * 0.52 + 0.1, y, 0.02], [m + e * 0.52 + 0.1, y + f.h, 0.02], [m + e * 0.52 - 0.1, y + f.h, 0.02]); }); } }
      y += f.h;
    }
    if (b.rail) { s.paint(b.stone, 'plain'); balustrade(s, 0, L, eaves, -0.3, b.rail, false, 4.2); }
    if (b.roof?.dormers && L > 5) { const m = Math.round(L / b.roof.dormers), set = b.roof.set, z = -0.95; for (let k = 0; k < m; k++) { const x = ((k + 0.5) * L) / m, w = 0.8, y0 = eaves + 0.9, h = Math.min(2.2, b.roof.h * 0.55); s.place(p[0] + nx * z, b.y, p[1] + nz * z, wallAngle(p, q)); s.paint(b.stone, 'plain'); s.bays(x - w, x + w, y0, y0 + h, 1, { w: 1, h: h - 0.5, sill: 0.25, deep: 0.12, ledge: false, sash: warm(2, 2, 0.5) }); s.box(x - w - 0.12, x + w + 0.12, y0 + h, y0 + h + 0.2, -set, 0.15); s.paint(0x4a4e55, 'lead'); s.quad([x + w, y0, 0], [x + w, y0, -set], [x + w, y0 + h, -set], [x + w, y0 + h, 0]); s.quad([x - w, y0, -set], [x - w, y0, 0], [x - w, y0 + h, 0], [x - w, y0 + h, -set]); s.place(p[0], b.y, p[1], wallAngle(p, q)); } }
  });
  s.place(0, b.y, 0).flood(0.05); s.paint(b.stone, 'plain').sweep(ring, band(0.7, 0.12), true, 0); let y = 0; for (const f of b.storeys) { y += f.h; if (f.top) { const h = f.top[f.top.length - 1]![1]; s.sweep(ring, f.top, true, y - h); } }
  const inner = offset(ring, -0.9, true); s.paint(0x6a6862, 'lead').lid(ring, eaves - 0.05);
  if (b.roof) { const r = b.roof; s.paint(r.kind === 'slate' ? 0x474b53 : 0x868d92, r.kind).sweep(inner, [[0, 0], [-r.set * 0.62, r.h * 0.78], [-r.set, r.h]], true, eaves); s.lid(offset(inner, -r.set, true), eaves + r.h); }
  for (const [x, z] of b.stacks ?? []) { const top = eaves + (b.roof?.h ?? 0) + 1.6; s.place(x, b.y, z, 0.26).paint(b.stone, 'ashlar').box(-1.7, 1.7, eaves, top, -0.5, 0.5, 'd'); s.paint(b.stone, 'plain').box(-1.82, 1.82, top, top + 0.2, -0.62, 0.62); s.paint(0x8a5136, 'plain'); for (let k = 0; k < 5; k++) s.lathe([[0.17, 0], [0.13, 0.75], [0.16, 0.8], [0.1, 0.8]], -1.35 + k * 0.67, top + 0.2, 0, 6); }
}

/** The same buildings as plain boxes, for when the square is a kilometre away. Returned as footprint, foot and top. */
export const boxes = (): { ring: P2[]; y0: number; y1: number }[] => BLOCKS.map((b) => ({ ring: outward(b.ring), y0: b.y - 1.5, y1: b.y + b.storeys.reduce((h, q) => h + q.h, 0) + (b.roof ? b.roof.h * 0.6 : 0.5) }));
