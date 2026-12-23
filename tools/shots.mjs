// npm run shots [-- id ...] [--phone] [--q "extra=1"]   Saves shots/<id>.png (1920x1080) and shots/<id>-phone.png (upright).
// SHOTS_OUT=folder saves them somewhere else.
// Prints where each landmark is on screen, how much of it is really visible, and fails if one is missing or on the wrong side.
import { mkdir } from 'node:fs/promises';
import { open } from './browser.mjs';

const args = process.argv.slice(2), qi = args.indexOf('--q'), extra = qi >= 0 ? `&${args.splice(qi, 2)[1]}` : '';
const stage = process.env.STAGE ?? '6', phoneOnly = args.includes('--phone'), ids = args.filter((a) => !a.startsWith('--'));
const out = process.env.SHOTS_OUT ?? 'shots'; await mkdir(out, { recursive: true });
let bad = 0;
for (const [tag, width, height] of phoneOnly ? [['-phone', 430, 932]] : [['', 1920, 1080], ['-phone', 430, 932]]) {
  const b = await open({ width, height });
  await b.page.goto(`${b.base}index.html`);
  const all = await b.page.evaluate(async (st) => Object.entries((st === '2' ? (await import('/src/stages/stage2.ts')).SHOTS2 : st === '4' ? (await import('/src/stages/stage4.ts')).SHOTS4 : (await import('/src/camera/shots.ts')).SHOTS)).filter(([, s]) => innerWidth > innerHeight || !s.wideOnly).map(([k]) => k), stage);
  for (const id of ids.length ? ids : all) {
    await b.page.goto(`${b.base}index.html?stage=${stage}&seed=7&shot=${id}${extra}`);
    await b.page.waitForFunction('window.__SHOT_READY__', null, { timeout: 60_000 });
    await b.page.screenshot({ path: `${out}/${id}${tag}.png` });
    const seen = stage !== '6' ? [] : await b.page.evaluate(async (name) => (await import('/src/dev/sightline.ts')).sightline(name), id);
    for (const r of seen) { if (!r.ok) bad++; console.log(`${(id + tag).padEnd(30)} ${r.ok ? 'ok     ' : 'CHECK  '} ${r.text}`); }
  }
  const p = [...new Set(b.problems)].filter((x) => !/favicon/.test(x)); if (p.length) console.log('browser said:', p.slice(0, 5));
  await b.close();
}
if (bad) { console.error(`${bad} landmark checks failed`); process.exit(1); }
