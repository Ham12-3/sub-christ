#!/usr/bin/env node
// Downloads openly licensed reference photos from Wikimedia Commons.
// Needs Node 18 or newer and no packages.
//
//   node tools/fetch-refs.mjs                 every landmark
//   node tools/fetch-refs.mjs shard           one landmark
//   node tools/fetch-refs.mjs --stage 6       one stage
//   node tools/fetch-refs.mjs shard --max 20  photos per landmark (default 12)
//
// Saves refs/<id>/*.jpg and records author, licence and link in refs/manifest.json.
// To reject a photo, delete the file. It stays in the manifest, so it is not downloaded again.
// Set REFS_CONTACT to your email or site: Wikimedia asks scripts to identify themselves.

import { mkdir, readFile, writeFile, access } from 'node:fs/promises';
import path from 'node:path';

const API = process.env.COMMONS_API ?? 'https://commons.wikimedia.org/w/api.php';
const UA = `TinselLineRefs/1.0 (${process.env.REFS_CONTACT ?? 'personal game project'})`;
const PAUSE_MS = Number(process.env.REFS_PAUSE_MS ?? 700);
const MIN_WIDTH = 1200;
const MIN_YEAR = 2005; // skips paintings, old maps and views that have since changed

const args = process.argv.slice(2);
const option = (name) => {
  const i = args.indexOf(name);
  return i === -1 ? undefined : args.splice(i, 2)[1];
};
const max = Number(option('--max') ?? 12);
const stageArg = option('--stage');
const wantedId = args[0];
if (!Number.isInteger(max) || max < 1) fail('--max needs a whole number, 1 or more.');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const plain = (html = '') =>
  html.replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/\s+/g, ' ').trim();

function fail(message) {
  console.error(message);
  process.exit(1);
}

// CC0, public domain, CC BY and CC BY-SA only. Anything NC or ND is refused.
function licenceAllowed(name = '') {
  const n = name.toLowerCase().trim();
  if (/\b(nc|nd)\b/.test(n)) return false;
  return /^(cc0|public domain|pd\b|cc[ -]by([ -]sa)?\b)/.test(n);
}

function tooOld(date) {
  const year = Number(/\b(1[5-9]|20)\d\d\b/.exec(date)?.[0]);
  return year > 0 && year < MIN_YEAR;
}

async function get(url) {
  for (let attempt = 1; attempt <= 4; attempt++) {
    const res = await fetch(url, { headers: { 'User-Agent': UA } });
    if (res.ok) return res;
    if ((res.status === 429 || res.status >= 500) && attempt < 4) {
      const wait = Number(res.headers.get('retry-after')) * 1000 || PAUSE_MS * 2 ** attempt;
      await sleep(wait);
      continue;
    }
    throw new Error(`HTTP ${res.status} for ${url}`);
  }
}

async function search(query) {
  const params = new URLSearchParams({
    action: 'query', format: 'json', formatversion: '2',
    generator: 'search', gsrnamespace: '6', gsrlimit: '40',
    gsrsearch: `${query} filetype:bitmap`,
    prop: 'imageinfo', iiprop: 'url|size|mime|extmetadata', iiurlwidth: '1920',
  });
  for (let attempt = 1; ; attempt++) {
    const body = await (await get(`${API}?${params}`)).json();
    if (!body.error) return (body.query?.pages ?? []).sort((a, b) => a.index - b.index);
    if (attempt === 4) throw new Error(body.error.info);
    await sleep(PAUSE_MS * 3 ** attempt); // Commons search is often briefly busy
  }
}

const exists = (file) => access(file).then(() => true, () => false);

async function main() {
  const { landmarks } = JSON.parse(await readFile('data/landmarks.json', 'utf8'));
  const chosen = landmarks.filter(
    (l) => (!wantedId || l.id === wantedId) && (!stageArg || l.stage === Number(stageArg)),
  );
  if (!chosen.length) fail(`No landmark matches. Known ids: ${landmarks.map((l) => l.id).join(', ')}`);

  await mkdir('refs', { recursive: true });
  const manifestFile = 'refs/manifest.json';
  const manifest = (await exists(manifestFile)) ? JSON.parse(await readFile(manifestFile, 'utf8')) : {};
  const short = [];

  for (const place of chosen) {
    const dir = path.join('refs', place.id);
    await mkdir(dir, { recursive: true });
    const perQuery = Math.ceil(max / place.queries.length);
    let total = 0;

    for (const query of place.queries) {
      let fromQuery = 0;
      let pages = [];
      try {
        pages = await search(query);
      } catch (error) {
        console.error(`  search failed for "${query}": ${error.message}`);
      }
      for (const page of pages) {
        if (fromQuery >= perQuery || total >= max) break;
        const info = page.imageinfo?.[0];
        const meta = info?.extmetadata ?? {};
        const licence = plain(meta.LicenseShortName?.value);
        if (!info || !/^image\/(jpeg|png|webp)$/.test(info.mime)) continue;
        if (info.width < MIN_WIDTH || !licenceAllowed(licence)) continue;
        if (tooOld(plain(meta.DateTimeOriginal?.value))) continue;

        const ext = info.mime === 'image/jpeg' ? 'jpg' : info.mime.split('/')[1];
        const file = path.posix.join('refs', place.id, `${page.pageid}.${ext}`);
        if (manifest[file]?.query && manifest[file].query !== query) continue;
        if (!(await exists(file))) {
          if (manifest[file]) continue; // deleted by hand, so rejected
          try {
            const image = await get(info.thumburl ?? info.url);
            await writeFile(file, Buffer.from(await image.arrayBuffer()));
          } catch (error) {
            console.error(`  skipped ${page.title}: ${error.message}`);
            continue;
          }
          await sleep(PAUSE_MS);
        }
        manifest[file] = {
          landmark: place.id, query,
          title: page.title.replace(/^File:/, ''),
          author: plain(meta.Artist?.value) || 'Unknown',
          licence, licenceUrl: meta.LicenseUrl?.value ?? null,
          source: info.descriptionurl, taken: plain(meta.DateTimeOriginal?.value) || null,
          originalSize: [info.width, info.height], originalUrl: info.url,
        };
        fromQuery++;
        total++;
      }
      await sleep(PAUSE_MS);
    }
    await writeFile(manifestFile, JSON.stringify(manifest, null, 2) + '\n');
    console.log(`${place.id}: ${total} photos`);
    if (total < Math.min(8, max)) short.push(place.id);
  }
  if (short.length) console.log(`\nNeeds more photos from other sources: ${short.join(', ')}`);
}

main().catch((error) => fail(error.message));
