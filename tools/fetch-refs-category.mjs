#!/usr/bin/env node
// Companion to fetch-refs.mjs for when Commons search is busy or too vague: reads named Commons categories.
//   node tools/fetch-refs-category.mjs --list "Category name"            print candidates only
//   node tools/fetch-refs-category.mjs <landmark-id> "File title.jpg" …  download chosen files
// Same licence rule as fetch-refs.mjs. Records go to refs/manifest-extra.json; --merge folds them into refs/manifest.json.
// --repair looks up any photo on disk that has no licence record. Do not run two copies at once: the last one to finish wins.
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
const API = 'https://commons.wikimedia.org/w/api.php';
const headers = { 'User-Agent': 'TinselLineRefs/1.0 (personal game project)' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const plain = (h = '') => h.replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/\s+/g, ' ').trim();
const allowed = (n) => { n = n.toLowerCase().trim(); return !/\b(nc|nd)\b/.test(n) && /^(cc0|public domain|pd\b|cc[ -]by([ -]sa)?\b)/.test(n); };
const load = (f) => readFile(f, 'utf8').then(JSON.parse, () => ({}));
async function get(url) {
  for (let i = 1; ; i++) {
    const r = await fetch(url, { headers });
    if (r.ok) return r;
    if (i === 5) throw new Error(`HTTP ${r.status} ${url}`);
    await sleep(Number(r.headers.get('retry-after')) * 1000 || 1500 * 2 ** i);
  }
}
const api = async (o) => (await get(`${API}?${new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', prop: 'imageinfo', iiprop: 'url|size|mime|extmetadata', iiurlwidth: '1920', ...o })}`)).json();
const args = process.argv.slice(2);
if (args[0] === '--merge') {
  const m = await load('refs/manifest.json'), x = await load('refs/manifest-extra.json');
  await writeFile('refs/manifest.json', JSON.stringify({ ...m, ...x }, null, 2) + '\n');
  console.log(`merged ${Object.keys(x).length}`);
} else if (args[0] === '--repair') {
  const known = { ...(await load('refs/manifest.json')), ...(await load('refs/manifest-extra.json')) }, extra = await load('refs/manifest-extra.json'), lost = [];
  for (const d of await readdir('refs', { withFileTypes: true })) if (d.isDirectory())
    for (const f of await readdir(`refs/${d.name}`)) if (/^\d+\.(jpg|png|webp)$/.test(f) && !known[`refs/${d.name}/${f}`]) lost.push([d.name, f]);
  for (let i = 0; i < lost.length; i += 40) {
    const part = lost.slice(i, i + 40), b = await api({ pageids: part.map(([, f]) => f.split('.')[0]).join('|') });
    for (const [id, f] of part) {
      const p = b.query.pages.find((q) => String(q.pageid) === f.split('.')[0]), n = p?.imageinfo?.[0];
      if (!n) { console.log('no record found for', id, f); continue; }
      const m = n.extmetadata;
      extra[`refs/${id}/${f}`] = { landmark: id, query: 'record repaired', title: p.title.slice(5), author: plain(m.Artist?.value) || 'Unknown', licence: plain(m.LicenseShortName?.value), licenceUrl: m.LicenseUrl?.value ?? null, source: n.descriptionurl, taken: plain(m.DateTimeOriginal?.value) || null, originalSize: [n.width, n.height], originalUrl: n.url };
      console.log('repaired', id, f, extra[`refs/${id}/${f}`].licence);
    }
  }
  await writeFile('refs/manifest-extra.json', JSON.stringify(extra, null, 2) + '\n');
} else if (args[0] === '--list') {
  for (const cat of args.slice(1)) {
    const b = await api({ generator: 'categorymembers', gcmtitle: `Category:${cat}`, gcmtype: 'file', gcmlimit: '200' });
    const p = (b.query?.pages ?? []).filter((q) => q.imageinfo && q.imageinfo[0].width >= 1200 && allowed(plain(q.imageinfo[0].extmetadata.LicenseShortName?.value)));
    console.log(`\n# ${cat}: ${p.length}`);
    for (const q of p) console.log(`${plain(q.imageinfo[0].extmetadata.DateTimeOriginal?.value).slice(0, 10)} | ${q.title.slice(5)}`);
    await sleep(500);
  }
} else {
  const [id, ...titles] = args;
  await mkdir(`refs/${id}`, { recursive: true });
  const extra = await load('refs/manifest-extra.json');
  const b = await api({ titles: titles.map((t) => `File:${t}`).join('|') });
  for (const p of b.query.pages) {
    const i = p.imageinfo?.[0], m = i?.extmetadata ?? {}, licence = plain(m.LicenseShortName?.value);
    if (!i || !allowed(licence)) { console.log('refused', p.title, licence); continue; }
    const file = `refs/${id}/${p.pageid}.${i.mime === 'image/jpeg' ? 'jpg' : i.mime.split('/')[1]}`;
    await writeFile(file, Buffer.from(await (await get(i.thumburl ?? i.url)).arrayBuffer()));
    extra[file] = { landmark: id, query: 'chosen by hand', title: p.title.slice(5), author: plain(m.Artist?.value) || 'Unknown', licence, licenceUrl: m.LicenseUrl?.value ?? null, source: i.descriptionurl, taken: plain(m.DateTimeOriginal?.value) || null, originalSize: [i.width, i.height], originalUrl: i.url };
    console.log('ok', file, p.title); await sleep(700);
  }
  await writeFile('refs/manifest-extra.json', JSON.stringify(extra, null, 2) + '\n');
}
