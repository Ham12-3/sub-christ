// node tools/bridge-view.mjs   Walks the camera over Hungerford Bridge and prints how much of each landmark is unblocked, wide and upright.
import { open } from './browser.mjs';
for (const [name, width, height] of [['wide', 1920, 1080], ['upright', 430, 932]]) {
  const b = await open({ width, height });
  await b.page.goto(`${b.base}index.html?seed=7&shot=hungerford-west`);
  await b.page.waitForFunction('window.__SHOT_READY__');
  const rows = await b.page.evaluate(async () => {
    const g = window.__GAME__, { sightline } = await import('/src/dev/sightline.ts'), { stageSeconds } = await import('/src/core/course.ts'), out = [];
    for (let s = 2060; s <= 2560; s += 20) {
      g.run.s = s; g.rig.snap(g.run); g.rig.update(g.track, g.run, 1);
      out.push([s, ...sightline('', [['shell-centre', 'left'], ['london-eye', 'left'], ['elizabeth-tower', 'left']]).map((r) => Math.round(r.clear * 100))]);
    }
    return { out, stageSeconds: typeof stageSeconds };
  });
  console.log(`${name}: s, Shell Centre %, London Eye %, Elizabeth Tower %`); for (const r of rows.out) console.log(r.map((v) => String(v).padStart(5)).join(''));
  if (name === 'wide') console.log('under the lanes at s=-420:', JSON.stringify(await b.page.evaluate(async () => {
    const T = await import('/node_modules/.vite/deps/three_webgpu.js').catch(() => null), g = window.__GAME__; if (!T) return 'no three';
    const meshes = []; g.scene.traverse((o) => { if (o.isMesh && o.visible) meshes.push(o); }); const res = [];
    for (const s of [-480, -420, -360, -300, -200]) for (const x of [-3.4, 0, 3.4]) { const p = g.track.at(s, x, 0), r = new T.Raycaster(new T.Vector3(p.x, p.y + 1, p.z), new T.Vector3(0, -1, 0), 0, 3); res.push([s, x, ...r.intersectObjects(meshes, false).slice(0, 3).map((h) => `${h.object.name || h.object.parent?.name || '?'} ${(h.point.y - p.y).toFixed(2)}`)]); }
    return res;
  })));
  await b.close();
}
