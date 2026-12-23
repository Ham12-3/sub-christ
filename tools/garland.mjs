// node tools/garland.mjs   Draws the fir garland for the game's menus into src/ui/garland.svg. Same picture every time.
import { writeFileSync } from 'node:fs';
let seed = 24; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, R = (a, b) => a + (b - a) * rnd();
const W = 1200, H = 260, TOP = 62;
// the bough hangs in three shallow swags and drops at both ends
const spine = (t) => { const x = 40 + t * (W - 80), k = (t * 3) % 1, end = Math.max(0, 1 - Math.min(t, 1 - t) / 0.05); return [x, TOP + Math.sin(k * Math.PI) * 34 + end * end * 70]; };
const shades = ['#0c1f14', '#13301d', '#1d4527', '#2b5c33', '#437a45', '#6b9a5f'], paths = shades.map(() => ''), n = 3400;
for (let i = 0; i < n; i++) {
  const t = (i + rnd()) / n, [x, y] = spine(t), [x2, y2] = spine(Math.min(1, t + 0.004)), along = Math.atan2(y2 - y, x2 - x || 1e-3), layer = Math.min(5, Math.floor((i / n < 2 ? rnd() ** 1.25 : 0) * 6));
  const side = rnd() < 0.5 ? -1 : 1, spread = R(0.35, 1.35), a = along + side * spread, off = R(-13, 13), L = R(20, 40) * (1 - layer * 0.07), ox = x + Math.cos(along + 1.57) * off, oy = y + Math.sin(along + 1.57) * off;
  paths[layer] += `M${ox.toFixed(0)} ${oy.toFixed(0)}l${(Math.cos(a) * L).toFixed(0)} ${(Math.sin(a) * L).toFixed(0)}`;
}
const leaf = (x, y, r, s) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><path d="M0 0C6-8 12-7 16-15C21-9 28-11 34-17C37-10 44-9 52-9C58-6 63-3 70 0C63 3 58 6 52 9C44 9 37 10 34 17C28 11 21 9 16 15C12 7 6 8 0 0Z" fill="url(#h)" stroke="#0b2415" stroke-width="1.5"/><path d="M2 0H66" stroke="#8fb98a" stroke-width="1.2" opacity=".7"/></g>`;
const berry = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#b)"/>`;
const sprig = (x, y, s) => leaf(x, y, 200, s) + leaf(x, y, -22, s) + leaf(x, y, 82, s * 0.85) + berry(x - 7 * s, y + 2, 9 * s) + berry(x + 9 * s, y - 3, 9 * s) + berry(x + 2, y + 13 * s, 9 * s);
const bauble = (x, y, drop, r, c) => `<path d="M${x} ${y}V${y + drop}" stroke="#cdb06a" stroke-width="2"/><rect x="${x - 6}" y="${y + drop - 3}" width="12" height="10" rx="2" fill="#d9b85f"/><circle cx="${x}" cy="${y + drop + 6 + r}" r="${r}" fill="url(#${c})"/><ellipse cx="${x - r * 0.36}" cy="${y + drop + 6 + r * 0.55}" rx="${r * 0.2}" ry="${r * 0.13}" fill="#fff" opacity=".75" transform="rotate(-35 ${x - r * 0.36} ${y + drop + 6 + r * 0.55})"/>`;
const ball = (id, a, b, c) => `<radialGradient id="${id}" cx=".36" cy=".3" r=".8"><stop offset="0" stop-color="${a}"/><stop offset=".45" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></radialGradient>`;
writeFileSync('src/ui/garland.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}"><defs>${ball('b', '#ff8a7a', '#c81f25', '#5a0a10')}${ball('r', '#ff9c86', '#b3161d', '#3d060b')}${ball('g', '#fff0b8', '#d9a63a', '#6b4410')}<linearGradient id="h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3f7f49"/><stop offset="1" stop-color="#143a20"/></linearGradient></defs>${bauble(985, 88, 44, 30, 'r')}${bauble(1062, 92, 14, 23, 'g')}<g fill="none" stroke-width="3" stroke-linecap="round">${paths.map((d, i) => `<path stroke="${shades[i]}" d="${d}"/>`).join('')}</g>${sprig(405, 66, 0.95)}${sprig(795, 66, 0.95)}</svg>\n`);
