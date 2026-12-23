// node tools/console.mjs [query]   Opens the game and prints what the browser console says. For finding start-up faults.
import { open } from './browser.mjs';
const b = await open({}); b.page.on('console', (m) => console.log(m.type(), m.text().slice(0, 600))); b.page.on('pageerror', (e) => console.log('ERR', String(e.stack ?? e).slice(0, 900)));
await b.page.goto(`${b.base}index.html?${process.argv[2] ?? 'shot=waterloo-east'}`); await new Promise((r) => setTimeout(r, 15000));
console.log(await b.page.evaluate(() => [document.getElementById('note')?.textContent, !!window.__GAME__, !!window.__SHOT_READY__])); await b.close();
