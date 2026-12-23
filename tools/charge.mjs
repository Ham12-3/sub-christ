// node tools/charge.mjs [out folder]   Pictures of a train coming down the runner's own lane, on each line, 3, 1.6 and 0.7 s before it arrives.
import { mkdir } from 'node:fs/promises';
import { open } from './browser.mjs';
const out = process.argv[2] ?? 'shots/charge'; await mkdir(out, { recursive: true });
const b = await open({ width: 1280, height: 720 });
for (const stage of ['6', '2', '4']) {
  let goal = null;
  for (let seed = 7; !goal && seed < 20; seed++) {
  await b.page.goto(`${b.base}index.html?stage=${stage}&seed=${seed}&god=1`); await b.page.waitForFunction('window.__READY__', null, { timeout: 60_000 });
  goal = await b.page.evaluate(() => { const c = window.__GAME__.course, first = c.obstacles[0].meet ?? c.obstacles[0].s0; let lane = 1, i = 0; for (const o of c.obstacles) { if (o.kind !== 'oncoming') continue; while (i < c.path.length && c.path[i].s < o.meet - 40) { const a = c.path[i++].action; lane += a === 'right' ? 1 : a === 'left' ? -1 : 0; } if (lane === o.lane && o.meet > first + 60) return { meet: o.meet, lane }; } return null; });
  }
  console.log(stage, goal); if (!goal) continue;
  await b.page.evaluate(() => window.__GAME__.begin());
  for (const left of [3, 1.6, 0.7]) {
    await b.page.evaluate(({ goal, left }) => { const r = window.__GAME__.run; r.s = goal.meet - left * r.speed - r.speed * 0.4; const want = goal.lane; const step = () => { if (r.lane !== want) { r.press(r.lane < want ? 'right' : 'left'); setTimeout(step, 30); } }; step(); }, { goal, left });
    await b.page.waitForFunction(({ m, left }) => { const r = window.__GAME__.run; return m - r.s <= left * r.speed; }, { m: goal.meet, left }, { polling: 'raf' });
    await b.page.screenshot({ path: `${out}/${stage}-${left}.png` });
  }
}
await b.close();
