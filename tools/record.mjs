// STAGE=2 node tools/record.mjs <out.webm> [from-metres] [to-metres]   Plays one automatic run in the built game and saves it as a video with its sound.
import { writeFile } from 'node:fs/promises';
import { open } from './browser.mjs';
const [out = 'shots/run.webm', from = '-99999', to = '99999'] = process.argv.slice(2), b = await open({ built: true, width: 1280, height: 720 });
await b.page.addInitScript(() => { const c = AudioNode.prototype.connect; AudioNode.prototype.connect = function (to, ...r) { if (to instanceof AudioDestinationNode) { const a = this.context.createAnalyser(), s = this.context.createMediaStreamDestination(); c.call(this, a); c.call(this, s); Object.assign(window, { __TAP__: { a, s } }); } return c.call(this, to, ...r); }; });
await b.page.goto(`${b.base}index.html?stage=${process.env.STAGE ?? 6}&seed=7&auto=1`); await b.page.waitForFunction('window.__READY__', null, { timeout: 90_000 }); await b.page.keyboard.press('Shift');
const r = await b.page.evaluate(async ([from, to]) => {
  const g = window.__GAME__, wait = (f) => new Promise((ok) => { const t = setInterval(() => { if (f()) { clearInterval(t); ok(); } }, 50); });
  await wait(() => g.run.s >= from && window.__TAP__); const { a, s } = window.__TAP__; await a.context.resume();
  const v = document.querySelector('canvas').captureStream(60), rec = new MediaRecorder(new MediaStream([...v.getVideoTracks(), ...s.stream.getAudioTracks()]), { mimeType: 'video/webm;codecs=vp9,opus', videoBitsPerSecond: 14e6 }), parts = [], level = [], buf = new Float32Array(a.fftSize), freq = new Float32Array(a.frequencyBinCount);
  rec.ondataavailable = (e) => parts.push(e.data); rec.start(1000);
  const t = setInterval(() => { a.getFloatTimeDomainData(buf); a.getFloatFrequencyData(freq); let p = 0, w = 0; freq.forEach((d, i) => { const k = 10 ** (d / 20); p += k * i; w += k; }); level.push([Math.round(g.run.s), Math.sqrt(buf.reduce((x, y) => x + y * y, 0) / buf.length), Math.max(...buf.map(Math.abs)), (p / w) * a.context.sampleRate / a.fftSize]); }, 1000);
  await wait(() => g.state === 'over' || g.run.s >= to); clearInterval(t); const done = new Promise((ok) => { rec.onstop = ok; }); rec.stop(); await done;
  const url = await new Promise((ok) => { const f = new FileReader(); f.onload = () => ok(f.result); f.readAsDataURL(new Blob(parts)); }); return { url, level, status: g.run.status, ctx: a.context.state, slow: window.__FRAMES__.filter((x) => x.dt > 25).map((x) => [Math.round(x.s), Math.round(x.dt)]) };
}, [Number(from), Number(to)]);
await writeFile(out, Buffer.from(r.url.slice(r.url.indexOf(',') + 1), 'base64')); console.log(r.status, r.ctx, 'slow frames', JSON.stringify(r.slow)); console.log('s, loudness, peak, brightness Hz'); for (const l of r.level) console.log(l[0], l[1].toFixed(3), l[2].toFixed(2), l[3].toFixed(0));
if (b.problems.length) console.log([...new Set(b.problems)].slice(0, 6)); await b.close();
