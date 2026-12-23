// node tools/runner-sheet.mjs OUTDIR jump:side,jump:back,... [from=0.25] [gap=0.08] [frames=10] [extra]   Frames of the runner in the game's light, for checking movement by eye.
import { mkdir } from 'node:fs/promises';
import { open } from './browser.mjs';
const [dir, list, from = '0.25', gap = '0.08', n = '10', extra = ''] = process.argv.slice(2), b = await open({ width: 420, height: 440 }); await mkdir(dir, { recursive: true });
await b.page.addInitScript(() => { window.WebSocket = class extends EventTarget { send() {} close() {} }; }); // no live reload while filming
for (const it of list.split(',')) {
  const [act, cam] = it.split(':'); await b.page.goto(`${b.base}runner-view.html?act=${act}&cam=${cam}${extra}`); await b.page.waitForFunction('window.__READY__', null, { timeout: 60000 });
  for (let t = 0; t < Number(from) - 0.001; t += 1 / 60) await b.page.evaluate('step(1/60)');
  for (let i = 0; i < Number(n); i++) { await b.page.screenshot({ path: `${dir}/${act}-${cam}-${i}.png` }); for (let k = 0; k < Math.round(Number(gap) * 60); k++) await b.page.evaluate('step(1/60)'); }
}
const p = [...new Set(b.problems)].filter((x) => !/favicon/.test(x)); if (p.length) console.log(p.slice(0, 5)); await b.close();
