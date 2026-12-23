// node tools/pick.mjs <shot> x,y [x,y ...]   Says what is drawn at those pixels of the 1920 x 1080 picture: place, wall style, colour, size.
import { open } from './browser.mjs';
const [shot, ...at] = process.argv.slice(2), b = await open({}); await b.page.goto(`${b.base}index.html?stage=${process.env.STAGE ?? 6}&seed=7&shot=${shot}`); await b.page.waitForFunction('window.__SHOT_READY__', null, { timeout: 90_000 });
for (const p of at) console.log(p, await b.page.evaluate(async ([x, y]) => {
  const T = await import('/node_modules/three/build/three.webgpu.js').catch(() => import('three/webgpu')), g = window.__GAME__, r = new T.Raycaster(); r.layers.enableAll(); r.setFromCamera(new T.Vector2(x / 960 - 1, 1 - y / 540), g.rig.camera);
  const h = r.intersectObjects([g.scene], true).filter((q) => q.object.visible && q.object.name !== 'thames').slice(0, 2);
  return JSON.stringify(h.map((q) => { const n = q.object.geometry, l = n.getAttribute('look'), w = n.getAttribute('wall'), i = q.face?.a ?? 0; let o = q.object, path = []; while (o) { if (o.name) path.push(o.name); o = o.parent; } if (!l || !w) return { mesh: path, dist: q.distance, at: q.point.toArray(), colour: q.object.material?.color?.getHexString?.() }; return { mesh: q.object.name, dist: Math.round(q.distance), at: q.point.toArray().map(Math.round), style: Math.round(l.getX(i) * 255) % 16, rgb: [l.getY(i), l.getZ(i), l.getW(i)].map((v) => Math.round(v * 255)), wall: [0, 1, 2, 3].map((k) => +(w.getComponent(i, k) * 1310.7).toFixed(1)) }; }));
}, p.split(',').map(Number)));
await b.close();
