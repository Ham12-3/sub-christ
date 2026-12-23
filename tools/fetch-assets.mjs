// node tools/fetch-assets.mjs   Downloads the original art files into assets-src/ (not committed). Skips what is already there.
// The owner approved these two sources on 22 December 2026: one Microsoft Rocketbox person with run animations (MIT), nine Poly Haven surfaces (CC0).
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
const UA = { headers: { 'User-Agent': 'TinselLineGeo/1.0 (personal game project)' } };
let total = 0;
async function save(url, to, size) {
  if (existsSync(to)) return;
  const r = await fetch(url, UA); if (!r.ok) throw new Error(`${r.status} ${url}`);
  const b = Buffer.from(await r.arrayBuffer()); if (size && b.length !== size) throw new Error(`${to}: expected ${size} bytes, got ${b.length}`);
  await mkdir(dirname(to), { recursive: true }); await writeFile(to, b); total += b.length; console.log(`${(b.length / 1e6).toFixed(1).padStart(6)} MB  ${to}`);
}
const RB = 'https://raw.githubusercontent.com/microsoft/Microsoft-Rocketbox/master/', who = 'Male_Adult_04';
const tree = (await (await fetch('https://api.github.com/repos/microsoft/Microsoft-Rocketbox/git/trees/master?recursive=1', UA)).json()).tree;
const files = tree.filter((f) => f.type === 'blob' && !f.path.endsWith('.meta') && ((f.path.includes(`/Avatars/Adults/${who}/`) && /Export\/[^/]+\.fbx$|Textures\/[^/]+\.tga$|\d\.png$/.test(f.path)) || /all_animations_max_motextr_xy\/m_run_(fast_01|fast_02|neutral|start|stop)\.max\.fbx$/.test(f.path) || f.path === 'LICENSE' || f.path === 'LICENSE.md'));
for (const f of files) await save(RB + f.path, `assets-src/rocketbox/${f.path.split('/').slice(-2).join('/')}`, f.size);
for (const k of ['brick_wall_09', 'brick_wall_006', 'gravel_stones', 'gravel_floor_03', 'weathered_planks', 'concrete_floor_worn_02', 'rusty_metal_04', 'asphalt_04', 'precast_stone_paving']) {
  const f = await (await fetch(`https://api.polyhaven.com/files/${k}`, UA)).json();
  for (const m of ['Diffuse', 'nor_gl', 'arm', 'Displacement']) { const e = f[m]?.['2k']?.jpg ?? f[m]?.['2k']?.png; if (e) await save(e.url, `assets-src/polyhaven/${k}/${m}.${e.url.split('.').pop()}`, e.size); }
}
console.log(`${(total / 1e6).toFixed(0)} MB downloaded`);
