// Measures the built game as a browser downloads it (compressed) against the budgets in docs/REALISM_PIPELINE.md.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
const walk = (d) => readdirSync(d).flatMap((f) => { const p = `${d}/${f}`; return statSync(p).isDirectory() ? walk(p) : [p]; });
// The page opens on stage 6, so its files are the first download. The other lines fetch their own files when chosen. Each setting loads its own size of the surfaces, and Low its own runner.
const FIRST = { High: 25, Medium: 18, Low: 12 }, LATER = { High: 60, Medium: 35, Low: 20 };
const line = (f) => (/stage2|train-crossline/.test(f) ? 2 : /stage4|train-metro/.test(f) ? 4 : /stage6|textures\/(l\/)?train\//.test(f) ? 6 : 0);
const only = (f) => (f.includes('textures/m/') ? ['Medium'] : f.includes('textures/l/') || /(runner|crowd)-l\./.test(f) ? ['Low'] : /(runner\.glb|crowd\.bin)$/.test(f) ? ['High', 'Medium'] : /textures\/train/.test(f) ? ['High', 'Medium'] : f.includes('textures/') ? ['High'] : ['High', 'Medium', 'Low']);
const sent = { High: 0, Medium: 0, Low: 0 }, own = { 2: { High: 0, Medium: 0, Low: 0 }, 4: { High: 0, Medium: 0, Low: 0 } };
for (const f of walk('dist')) { const b = readFileSync(f), z = /\.(png|jpe?g|avif|webp|ktx2|ogg|mp3|m4a|woff2|glb)$/.test(f) ? b.length : gzipSync(b).length; const n = line(f); for (const k of only(f)) if (own[n]) own[n][k] += z / 1e6; else sent[k] += z / 1e6; console.log(`${(z / 1e6).toFixed(2).padStart(7)} MB  ${f.slice(5)}`); }
for (const [k, v] of Object.entries(FIRST)) console.log(`${k.padEnd(6)} downloads ${sent[k].toFixed(2)} MB compressed, budget ${v} MB`);
for (const n of [2, 4]) for (const [k, v] of Object.entries(LATER)) { console.log(`Stage ${n} ${k.padEnd(6)} adds ${own[n][k].toFixed(2)} MB, budget ${v} MB`); if (own[n][k] > v) { console.error('Over budget'); process.exitCode = 1; } }
const over = Object.entries(FIRST).filter(([k, v]) => sent[k] > v);
if (over.length) { console.error(`Over budget for ${over.map(([k]) => k).join(', ')}`); process.exit(1); }
