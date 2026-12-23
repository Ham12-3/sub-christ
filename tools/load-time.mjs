// node tools/load-time.mjs [url] [query] [mbit] [profile-file]   How long a first visit takes, step by step. Every shader is made unique, so nothing on this Mac has it stored already.
import { writeFileSync } from 'node:fs';
import { open } from './browser.mjs';
const [url = '', query = '', mbit = '0', prof = ''] = process.argv.slice(2), b = await open({ built: true, width: 1280, height: 720 }), { page } = b, cdp = await page.context().newCDPSession(page);
await page.addInitScript(() => {
  const k = 1 + Math.random() * 1e-4, L = window.__PIPES__ = [], D = window.GPUDevice?.prototype; if (!D) return;
  const mod = D.createShaderModule; D.createShaderModule = function (d) { let n = 0; return mod.call(this, { ...d, code: d.code.replace(/(?<![\w.])(\d+\.\d*[1-9])(?![\w.])/g, (m) => (n++ < 3 ? String(Number(m) * k) : m)) }); };
  for (const f of ['createRenderPipeline', 'createRenderPipelineAsync', 'createComputePipeline']) { const was = D[f]; D[f] = function (d) { const t0 = performance.now(), r = was.call(this, d); L.push({ f, t0, ms: performance.now() - t0, label: d.label, v: d.vertex.module.label, n: d.fragment?.targets?.length ?? 0, s: d.multisample?.count }); return r; }; }
});
await cdp.send('Network.enable'); let bytes = 0; cdp.on('Network.loadingFinished', (e) => { bytes += e.encodedDataLength; });
if (Number(mbit)) await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 40, downloadThroughput: Number(mbit) * 125000, uploadThroughput: 1e6 });
if (prof) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 1000 }); await cdp.send('Profiler.start'); }
await page.goto((url || `${b.base}index.html`) + query); await page.waitForFunction('window.__READY__', null, { timeout: 240000 });
if (prof) writeFileSync(prof, JSON.stringify((await cdp.send('Profiler.stop')).profile));
const r = await page.evaluate(() => ({ marks: performance.getEntriesByType('mark').map((m) => [m.name, m.startTime]), net: Math.max(...performance.getEntriesByType('resource').map((e) => e.responseEnd)), pipes: window.__PIPES__ }));
let last = 0; for (const [n, t] of r.marks) { console.log(`${n.padEnd(8)} ${(t / 1000).toFixed(2).padStart(6)} s  +${((t - last) / 1000).toFixed(2)}`); last = t; }
const by = {}; for (const p of r.pipes) { const q = by[p.f] ??= { n: 0, ms: 0 }; q.n++; q.ms += p.ms; }
console.log(`last file at ${(r.net / 1000).toFixed(2)} s, ${(bytes / 1e6).toFixed(1)} MB; pipelines`, JSON.stringify(by)); await b.close();
