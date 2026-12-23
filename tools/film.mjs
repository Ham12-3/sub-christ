// node tools/film.mjs [seconds-between] [--phone]   Saves a contact sheet's worth of frames from one automatic run to shots/film/.
import { mkdir, rm } from 'node:fs/promises';
import { open } from './browser.mjs';
const phone = process.argv.includes('--phone'), gap = Number(process.argv[2]) || 8, b = await open({ built: true, width: phone ? 430 : 1280, height: phone ? 932 : 720 });
await rm('shots/film', { recursive: true, force: true }); await mkdir('shots/film', { recursive: true });
await b.page.goto(`${b.base}index.html?seed=${phone ? 11 : 7}&auto=1`); await b.page.waitForFunction('window.__READY__');
for (let i = 0; ; i++) { const [s, st] = await b.page.evaluate('[window.__GAME__.run.s, window.__GAME__.state]'); await b.page.screenshot({ path: `shots/film/${String(i).padStart(3, '0')}_s${s.toFixed(0)}.png` }); if (st === 'over') { console.log(await b.page.evaluate('window.__GAME__.run.status'), i + 1, 'frames'); break; } await b.page.waitForTimeout(gap * 1000); }
await b.close();
