// npm run perf [-- "query"]   Builds nothing: run `npm run build` first. Plays the whole stage by itself in the installed Chrome and reports frame times.
import { mkdir, writeFile } from 'node:fs/promises';
import { cpus, totalmem } from 'node:os';
import { open } from './browser.mjs';
const extra = process.argv[2] ?? '', b = await open({ built: true });
const t0 = Date.now(); await b.page.goto(`${b.base}index.html?stage=${process.env.STAGE ?? 6}&seed=7&auto=1${extra && `&${extra}`}`);
await b.page.waitForFunction('window.__READY__ && window.__GAME__', null, { timeout: 60_000 }); const load = (Date.now() - t0) / 1000;
await b.page.waitForFunction('window.__GAME__.state === "over"', null, { timeout: 300_000, polling: 500 });
const r = await b.page.evaluate(() => ({ frames: window.__FRAMES__, status: window.__GAME__.run.status, s: window.__GAME__.run.s, backend: window.__GAME__.backend, dpr: devicePixelRatio, size: [innerWidth, innerHeight], ua: navigator.userAgent.match(/Chrome\/[\d.]+/)?.[0], draws: window.__GAME__.renderer.info.render.drawCalls, tris: window.__GAME__.renderer.info.render.triangles }));
const f = r.frames, dt = f.map((x) => x.dt).sort((x, y) => x - y), n = dt.length, mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const cpu = f.map((x) => x.cpu).sort((x, y) => x - y), worst = f.reduce((x, y) => (y.dt > x.dt ? y : x)), slow = f.filter((x) => x.dt > 25);
const text = [`${cpus()[0].model}, ${Math.round(totalmem() / 2 ** 30)} GB, ${r.ua}, ${r.backend}, ${r.size.join(' x ')} at ${r.dpr}x`,
  `ran to s = ${r.s.toFixed(0)} (${r.status}), ${n} frames, ready in ${load.toFixed(1)} s`,
  `average ${mean(dt).toFixed(2)} ms (${(1000 / mean(dt)).toFixed(1)} fps), 1% low ${(1000 / mean(dt.slice(-Math.ceil(n / 100)))).toFixed(1)} fps, worst frame ${worst.dt.toFixed(1)} ms at s = ${worst.s.toFixed(0)}`,
  `script time per frame: median ${cpu[n >> 1].toFixed(2)} ms, 99th percentile ${cpu[Math.floor(n * 0.99)].toFixed(2)} ms`,
  `frames over 25 ms: ${slow.length}${slow.length ? ` at s = ${slow.slice(0, 12).map((x) => x.s.toFixed(0)).join(', ')}` : ''}`,
  `last frame: ${r.draws} draws, ${(r.tris / 1e6).toFixed(2)}M triangles (shadows included)`].join('\n');
console.log(text); const p = [...new Set(b.problems)].slice(0, 5); if (p.length) console.log('browser said:', p);
await mkdir('shots', { recursive: true }); await writeFile(`shots/perf-latest${process.env.STAGE ? `-stage${process.env.STAGE}` : ''}.txt`, `${text}\n`); await b.close();
if (r.status !== 'finished') process.exit(1);
