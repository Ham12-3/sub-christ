// Printed matter for stations: our own adverts and train indicators, drawn on one shared picture.
import { BufferAttribute, BufferGeometry, CanvasTexture, MeshBasicNodeMaterial, SRGBColorSpace } from 'three/webgpu';
import { attribute, texture } from 'three/tsl';
import { DIM } from './under.ts';

const S = 1024, SH = 1152, W = 256, H = 384, FACE = '"Gill Sans", "Trebuchet MS", "Segoe UI", sans-serif';
const ADS: [string, string, string, string, string[]][] = [
  ['#7d1f22', '#f0dfba', '#d9a441', 'pudding', ['THE LAST', 'PUDDING', 'in the shop', 'Hobb & Daughter, Strand']], ['#17324d', '#f1ece0', '#e0b04a', 'moon', ['CAROLS', 'BY LAMPLIGHT', '24 December, 5 pm', 'All voices welcome']],
  ['#e9e0cc', '#23303a', '#a5352b', 'cup', ['Warm hands.', 'Better day.', 'Kettle & Crane tea', 'since last winter']], ['#1f4a3a', '#efe6cf', '#c8463a', 'tree', ['TREES', 'cut this morning', 'Riverside Market', 'until they are gone']],
  ['#c9d6da', '#1c2b3a', '#d8602f', 'coat', ['Coats for', 'actual weather', 'Marlow Outfitters', '']], ['#2b2440', '#e7dff0', '#e3b94f', 'stage', ['THE SNOW', 'MACHINE', 'A new comedy', 'The Lantern Theatre']],
  ['#d9b45a', '#2a2018', '#8d2c23', 'pie', ['MINCE PIES', 'Two for one', 'after four o’clock', 'Bell Yard Bakery']], ['#f2f0ea', '#273b66', '#3f8f7d', 'boat', ['See it from', 'the water', 'Winter boats daily', 'Temple Stairs']],
];
function draw(kind: string, x: CanvasRenderingContext2D, a: string, b: string, ground: string): void {
  const c = (px: number, py: number, r: number, f: string) => { x.fillStyle = f; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill(); }, box = (px: number, py: number, w: number, h: number, f: string) => { x.fillStyle = f; x.fillRect(px, py, w, h); }, poly = (f: string, ...p: number[]) => { x.fillStyle = f; x.beginPath(); for (let i = 0; i < p.length; i += 2) x.lineTo(p[i]!, p[i + 1]!); x.fill(); };
  if (kind === 'pudding') { c(128, 262, 72, '#3a1d14'); x.fillStyle = a; x.beginPath(); x.ellipse(128, 218, 58, 26, 0, 0, 7); x.fill(); for (const [q, r] of [[88, 236], [128, 250], [166, 238]] as const) c(q, r, 13, a); c(120, 190, 9, b); c(138, 192, 9, b); poly('#2f6a43', 60, 176, 118, 186, 84, 204); poly('#2f6a43', 196, 176, 140, 186, 172, 204); }
  else if (kind === 'moon') { c(170, 228, 44, b); c(152, 218, 40, ground); for (let i = 0; i < 26; i++) c((i * 97) % 240 + 8, (i * 53) % 130 + 170, 1.6, a); for (let i = 0; i < 6; i++) { box(30 + i * 34, 276 + (i % 2) * 8, 16, 36, '#0c1a2a'); c(38 + i * 34, 270 + (i % 2) * 8, 8, '#c79d7c'); } }
  else if (kind === 'cup') { x.strokeStyle = b; x.lineWidth = 12; x.beginPath(); x.arc(186, 250, 22, 0, 7); x.stroke(); box(74, 214, 104, 70, b); x.fillStyle = b; x.beginPath(); x.ellipse(126, 284, 52, 24, 0, 0, 7); x.fill(); x.strokeStyle = '#9aa3a6'; x.lineWidth = 5; for (const q of [100, 126, 152]) { x.beginPath(); x.moveTo(q, 204); x.bezierCurveTo(q + 14, 190, q - 14, 178, q, 162); x.stroke(); } }
  else if (kind === 'tree') { for (let i = 0; i < 4; i++) poly('#0f2f24', 128, 156 + i * 28, 72 - i * 10, 216 + i * 28, 184 + i * 10, 216 + i * 28); box(120, 300, 16, 18, '#5a3d28'); for (let i = 0; i < 14; i++) c(128 + Math.sin(i * 2.4) * (12 + i * 4), 190 + i * 7.4, 4, i % 2 ? b : a); }
  else if (kind === 'coat') { poly(a, 98, 170, 158, 170, 190, 310, 66, 310); poly(a, 98, 170, 60, 270, 82, 276, 112, 196); poly(a, 158, 170, 196, 270, 174, 276, 144, 196); box(126, 186, 4, 124, ground); for (const q of [206, 234, 262]) c(136, q, 4, b); poly(b, 98, 168, 158, 168, 150, 190, 106, 190); }
  else if (kind === 'stage') { poly('#5b2030', 20, 160, 74, 160, 48, 316, 20, 316); poly('#5b2030', 236, 160, 182, 160, 208, 316, 236, 316); box(20, 150, 216, 16, '#73283b'); c(128, 268, 34, a); c(128, 220, 24, a); c(121, 216, 3, '#222'); c(136, 216, 3, '#222'); poly(b, 128, 222, 158, 226, 128, 230); box(106, 190, 44, 8, '#111'); box(114, 166, 28, 26, '#111'); }
  else if (kind === 'pie') { for (const [q, r] of [[96, 250], [164, 262]] as const) { x.fillStyle = '#8a5526'; x.beginPath(); x.ellipse(q, r + 14, 50, 24, 0, 0, 7); x.fill(); x.fillStyle = '#c88b43'; x.beginPath(); x.ellipse(q, r, 52, 24, 0, 0, 7); x.fill(); x.save(); x.translate(q, r); x.scale(1, 0.5); x.fillStyle = '#e3b46d'; x.beginPath(); for (let i = 0; i < 10; i++) { const g = i * 0.628 - 1.57, m = i % 2 ? 13 : 30; x.lineTo(Math.cos(g) * m, Math.sin(g) * m); } x.fill(); x.restore(); } }
  else { box(16, 276, 224, 42, b); poly(a, 52, 262, 206, 262, 186, 288, 72, 288); box(84, 238, 92, 24, '#dfe5e6'); for (let i = 0; i < 6; i++) box(90 + i * 14, 244, 8, 10, '#f3c766'); box(150, 210, 10, 28, '#a5352b'); }
}
/** One picture: eight adverts in two rows, then two train indicators. */
function atlas(): CanvasTexture {
  const c = document.createElement('canvas'); c.width = S; c.height = SH; const x = c.getContext('2d')!; x.textAlign = 'center';
  ADS.forEach(([ground, a, b, kind, words], i) => { x.save(); x.translate((i % 4) * W, Math.floor(i / 4) * H); x.beginPath(); x.rect(0, 0, W, H); x.clip(); x.fillStyle = ground; x.fillRect(0, 0, W, H); draw(kind, x, a, b, ground); x.fillStyle = a; for (const [n, y, big] of [[0, 58, 40], [1, 104, 40], [2, 344, 20], [3, 366, 14]] as const) { let z: number = big; do { x.font = `${n < 2 ? 700 : 500} ${z}px ${FACE}`; z--; } while (x.measureText(words[n]!).width > 224); x.fillText(words[n]!, 128, y); } x.restore(); });
  const rows = [['1 Upminster', '2 min', '2 Circle line', '6 min'], ['1 Wimbledon', '1 min', '2 Ealing Bdwy', '4 min']]; x.fillStyle = '#070707'; x.fillRect(0, 768, S, 256);
  rows.forEach((r, i) => { x.fillStyle = '#ff9d1e'; x.font = '700 44px "Courier New", monospace'; for (const k of [0, 1]) { x.textAlign = 'left'; x.fillText(r[k * 2]!, i * 512 + 14, 822 + k * 56, 330); x.textAlign = 'right'; x.fillText(r[k * 2 + 1]!, i * 512 + 498, 822 + k * 56); } x.fillStyle = '#070707'; for (let y = 768; y < 896; y += 4) x.fillRect(i * 512, y, 512, 1); });
  // for Woolwich: a train display for each direction and a direction sign, in the project's own style
  for (const [y, rows] of [[896, [['Abbey Wood', '2 min'], ['Abbey Wood', '7 min']]], [1024, [['Paddington', '1 min'], ['Heathrow', '6 min']]]] as const) { x.fillStyle = '#0b1c3f'; x.fillRect(0, y, 512, 128); x.fillStyle = '#eef2ff'; x.font = `600 42px ${FACE}`; for (const [i, [a, b]] of rows.entries()) { x.textAlign = 'left'; x.fillText(a, 18, y + 50 + i * 54); x.textAlign = 'right'; x.fillText(b, 494, y + 50 + i * 54); } }
  x.fillStyle = '#f1f0ea'; x.fillRect(512, 896, 512, 128); x.fillStyle = '#16181c'; x.fillRect(524, 908, 236, 104); x.fillStyle = '#ffd84a'; x.textAlign = 'left'; x.font = `600 42px ${FACE}`; x.fillText('Way out', 536, 974, 160); x.fillRect(726, 942, 8, 44); x.beginPath(); x.moveTo(730, 924); x.lineTo(748, 948); x.lineTo(712, 948); x.fill(); x.fillStyle = '#16181c'; x.font = `600 32px ${FACE}`; x.fillText('Both platforms', 772, 952); x.fillStyle = '#5a5e66'; x.font = `500 26px ${FACE}`; x.fillText('Lift at far end', 772, 988);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t;
}
/** Our own name board: navy, with a red bar and a small star, never a ring. */
export function board(name: string): MeshBasicNodeMaterial {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const x = c.getContext('2d')!; x.fillStyle = '#ecebe4'; x.fillRect(0, 0, 1024, 256); x.fillStyle = '#1b2549'; x.fillRect(14, 14, 996, 228); x.fillStyle = '#c33b2f'; x.beginPath(); x.roundRect(44, 98, 118, 60, 30); x.fill(); x.fillStyle = '#fff'; x.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 8 : 19; x.lineTo(103 + Math.cos(a) * r, 128 + Math.sin(a) * r); } x.fill();
  x.textBaseline = 'middle'; let z = 118; do { x.font = `600 ${z}px "Gill Sans", "Trebuchet MS", "Segoe UI", sans-serif`; z -= 4; } while (x.measureText(name).width > 790); x.fillText(name, 196, 134); const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; const m = new MeshBasicNodeMaterial(); m.colorNode = texture(t).rgb.mul(0.2); m.fog = false; return m;
}
/* eslint-disable-next-line @typescript-eslint/no-explicit-any -- TSL node types do not compose */
export function printMaterial(): MeshBasicNodeMaterial { const m = new MeshBasicNodeMaterial(); m.colorNode = (texture(atlas()).rgb as any).mul(attribute('glow', 'float')).mul(DIM); m.fog = false; return m; }
export class Prints {
  private readonly p: number[] = []; private readonly n: number[] = []; private readonly t: number[] = []; private readonly g: number[] = [];
  /** Corners run lower left, lower right, upper right, upper left as the reader sees them. `which`: 0 to 7 adverts, 8 to 12 displays and signs. */
  add(c: [number, number, number][], normal: [number, number, number], which: number, glow: number): void {
    const [u, v, w, h] = which < 8 ? [(which % 4) * W, Math.floor(which / 4) * H, W, H] : [((which - 8) % 2) * 512, 768 + Math.floor((which - 8) / 2) * 128, 512, 128], uv: [number, number][] = [[u, v + h], [u + w, v + h], [u + w, v], [u, v]];
    for (const i of [0, 1, 2, 0, 2, 3]) { this.p.push(...c[i]!); this.n.push(...normal); this.t.push(uv[i]![0] / S, 1 - uv[i]![1] / SH); this.g.push(glow); }
  }
  geometry(): BufferGeometry { const g = new BufferGeometry(), F = (v: number[], k: number) => new BufferAttribute(new Float32Array(v), k); g.setAttribute('position', F(this.p, 3)); g.setAttribute('normal', F(this.n, 3)); g.setAttribute('uv', F(this.t, 2)); g.setAttribute('glow', F(this.g, 1)); return g; }
}
