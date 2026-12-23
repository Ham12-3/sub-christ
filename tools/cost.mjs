// node tools/cost.mjs [shot...]   What each part of the scene costs in draws and triangles at a fixed view, with every pass counted (main, depth, shadows, mirror).
import { open } from './browser.mjs';
const b = await open({}), shots = process.argv.slice(2).length ? process.argv.slice(2) : ['london-bridge-depart', 'waterloo-east', 'hungerford-west', 'trafalgar-finish'];
for (const id of shots) {
  await b.page.goto(`${b.base}index.html?shot=${id}`); await b.page.waitForFunction('window.__SHOT_READY__', null, { timeout: 90_000 });
  const r = await b.page.evaluate(async () => {
    const g = window.__GAME__, { renderer, scene } = g, wait = () => new Promise(requestAnimationFrame);
    const measure = async () => { renderer.info.reset?.(); g.redraw(); const v = [renderer.info.render.drawCalls, renderer.info.render.triangles]; await wait(); return v; };
    await measure(); const all = await measure(), parts = {}; const list = []; const walk = (o, path) => { for (const c of o.children) if (!c.isMesh && c.children.length > 1 && path.split('/').length < 4) walk(c, `${path}/${c.name || o.children.indexOf(c)}`); else list.push([c, path]); }; walk(scene, '');
    const groups = {}; for (const e of list) { const [o, p] = Array.isArray(e) ? e : [e, '']; const n = `${p}/${(o.name || o.type).replace(/[-\d.]+$/g, '').replace(/^(ground|city|viaduct).*/, '$1')}`; (groups[n] ??= []).push(o); }
    for (const [n, os] of Object.entries(groups)) { const was = os.map((o) => o.visible); os.forEach((o) => { o.visible = false; }); const m = await measure(); os.forEach((o, i) => { o.visible = was[i]; }); parts[n] = [os.length, all[0] - m[0], all[1] - m[1]]; }
    return { all, parts };
  });
  console.log(`\n${id}: ${r.all[0]} draws, ${(r.all[1] / 1e6).toFixed(2)}M triangles`);
  for (const [n, [k, d, t]] of Object.entries(r.parts).sort((x, y) => y[1][2] - x[1][2]).slice(0, 14)) if (d || t) console.log(`  ${n.padEnd(34)} x${String(k).padEnd(4)} ${String(d).padStart(5)} draws ${(t / 1e3).toFixed(0).padStart(7)}k`);
}
await b.close();
