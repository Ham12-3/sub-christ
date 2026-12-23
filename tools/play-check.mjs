// node tools/play-check.mjs   Presses real keys and swipes in the built game and measures how quickly it answers. Run `npm run build` first.
import { open } from './browser.mjs';
const b = await open({ built: true }), { page } = b; let bad = 0;
const say = (ok, t) => { if (!ok) bad++; console.log(`${ok ? 'ok   ' : 'FAIL '} ${t}`); };
const G = (e) => page.evaluate(`(() => { const g = window.__GAME__; return ${e}; })()`);
await page.goto(`${b.base}index.html?seed=7`); await page.waitForFunction('window.__READY__');
await page.screenshot({ path: 'shots/start-screen.png' });
say(await page.locator('#safety').isVisible(), 'railway safety message is on the first screen');
say(await G('g.state') === 'ready', 'waits for the player');
await page.keyboard.press('Enter'); await page.waitForTimeout(400); say(await G('g.state') === 'running', 'Enter starts the run');
// frames between the key event and the runner first moving
await page.evaluate(() => { window.__LAT__ = []; let f = 0, armed = null; addEventListener('keydown', () => { const r = window.__GAME__.run; armed = { f, x: r.x, y: r.y }; }, true);
  const tick = () => { f++; const r = window.__GAME__.run; if (armed && (r.x !== armed.x || r.y !== armed.y)) { window.__LAT__.push(f - armed.f); armed = null; } requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
for (const k of ['ArrowRight', 'ArrowLeft', 'ArrowUp']) { await page.keyboard.press(k); await page.waitForTimeout(300); }
const lat = await page.evaluate('window.__LAT__'); say(lat.length === 3 && Math.max(...lat) <= 2, `keys answered after ${lat.join(', ')} frame callbacks`);
await page.keyboard.press('Escape'); const s0 = await G('g.run.s'); await page.waitForTimeout(400); say(await G('g.state') === 'paused' && await G('g.run.s') === s0, 'Escape pauses, and nothing moves'); await page.screenshot({ path: 'shots/paused.png' });
await page.keyboard.press('Escape'); await page.waitForTimeout(200); say(await G('g.run.s') > s0, 'Escape again carries on from the same place');
await page.waitForFunction('window.__GAME__.state === "over"', null, { timeout: 60_000 }); const at = await G('g.run.s'); await page.waitForTimeout(300); await page.screenshot({ path: 'shots/crashed.png' });
const t = await page.evaluate(() => new Promise((res) => { const t0 = performance.now(); document.getElementById('go').click(); const f = () => (window.__GAME__.state === 'running' && window.__GAME__.run.s > -500 ? res(performance.now() - t0) : requestAnimationFrame(f)); f(); }));
say(t < 1000, `ran unsteered into something at s = ${at.toFixed(0)}, and was running again ${t.toFixed(0)} ms after "Run again"`);
await b.close();
// upright phone with touch
const p = await open({ built: true, width: 430, height: 932 }); const ctx = await p.browser.newContext({ viewport: { width: 430, height: 932 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }), q = await ctx.newPage(), cdp = await ctx.newCDPSession(q);
await q.goto(`${p.base}index.html?seed=7&god=1`); await q.waitForFunction('window.__READY__'); await q.screenshot({ path: 'shots/start-screen-phone.png' }); await q.tap('#go'); await q.waitForTimeout(300);
const swipe = async (dx, dy) => { const pt = (x, y) => [{ x, y }]; await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pt(215, 500) }); for (let i = 1; i <= 4; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pt(215 + dx * i / 4, 500 + dy * i / 4) }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
const lane = () => q.evaluate('window.__GAME__.run.lane'); const l0 = await lane(); await swipe(-80, 0); await q.waitForTimeout(250); say(await lane() === l0 - 1, 'swipe left moves one lane'); await swipe(80, 0); await q.waitForTimeout(250); say(await lane() === l0, 'swipe right moves back');
await swipe(0, -80); await q.waitForTimeout(150); say(await q.evaluate('window.__GAME__.run.y > 0.3'), 'swipe up jumps'); await q.waitForTimeout(700); await swipe(0, 80); await q.waitForTimeout(80); say(await q.evaluate('window.__GAME__.run.slideLeft > 0'), 'swipe down slides'); await q.screenshot({ path: 'shots/slide-phone.png' });
await q.tap('#pause'); await q.waitForTimeout(100); say(await q.evaluate('window.__GAME__.state') === 'paused', 'pause button works by touch');
const probs = [...new Set([...b.problems, ...p.problems])]; if (probs.length) console.log('browser said:', probs.slice(0, 5)); await p.close();
process.exit(bad ? 1 : 0);
