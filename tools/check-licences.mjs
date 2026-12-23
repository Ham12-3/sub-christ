// Fails if a shipped file has no complete licence entry, or its licence is not one CLAUDE.md allows.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
const walk = (d) => readdirSync(d).flatMap((f) => { const p = `${d}/${f}`; return statSync(p).isDirectory() ? walk(p) : [p]; });
const list = JSON.parse(readFileSync('data/licences.json', 'utf8')).files, bad = [];
// "own work" is for files made by or for the owner of this project. ODbL is OpenStreetMap's data licence. MIT was agreed by the owner on 22 December 2026 for Microsoft Rocketbox.
const OK = /CC0|public domain|CC BY(-SA)? \d|OGL|ODbL|MIT|own work/i, NO = /-NC|-ND|non-?commercial|all rights reserved/i;
const files = walk('public').map((p) => p.slice('public/'.length)).filter((p) => !p.endsWith('.DS_Store'));
for (const f of files) {
  const e = list[f];
  if (!e) { bad.push(`${f}: no entry in data/licences.json`); continue; }
  for (const k of ['source', 'author', 'licence', 'link']) if (!e[k]) bad.push(`${f}: "${k}" is missing`);
  if (e.licence && (!OK.test(e.licence) || NO.test(e.licence))) bad.push(`${f}: licence "${e.licence}" is not allowed`);
}
for (const f of Object.keys(list)) if (!existsSync(`public/${f}`)) bad.push(`${f}: listed but not shipped`);
if (bad.length) { console.error(bad.join('\n')); process.exit(1); }
console.log(`Licences: ${files.length} shipped files, all recorded.`);
