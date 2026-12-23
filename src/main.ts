import { Autopilot } from './core/autopilot.ts';
import { distanceAt, STEP } from './core/config.ts';
import { Run } from './core/run.ts';
import { Rig } from './camera/rig.ts';
import { createView } from './render/scene.ts';
import { gatherShaders } from './render/prepare.ts';
import type { Stage } from './stages/stage.ts';
import { Hud } from './ui/hud.ts';
import { OUTSIDE, Sound } from './audio/sound.ts';
import { listen } from './ui/input.ts';
import { readParams } from './ui/params.ts';
import { oncomingFront } from './core/course.ts';

/** Only the stage being played is downloaded. */
const STAGES: Record<number, () => Promise<(s: import('./stages/stage.ts').Setup) => Promise<Stage>>> = {
  2: async () => (await import('./stages/stage2.ts')).buildStage2,
  4: async () => (await import('./stages/stage4.ts')).buildStage4,
  6: async () => (await import('./stages/stage6.ts')).buildStage6,
};

async function main() {
  const q = readParams(location.search), host = document.getElementById('game')!, rig = new Rig();
  rig.reduced = !q.motion;
  let state: 'ready' | 'running' | 'paused' | 'over' = 'ready';
  const hud = new Hud({ primary: () => primary(), pause: () => togglePause() });

  const load = STAGES[q.stage]; if (!load) throw new Error(`Stage ${q.stage} is not built yet. Try: ${Object.keys(STAGES).join(', ')}`);
  const [build, view] = await Promise.all([load(), createView(host, q.quality, q.webgl, q.tone, !new URLSearchParams(location.search).has('plain'))]), { scene, renderer } = view;
  performance.mark('code');
  // the first third of the bar is the download, measured by what has arrived
  const size0 = { high: 21e6, medium: 15e6, low: 11.7e6 }[q.quality], arrived = new PerformanceObserver(() => hud.loading(0.35 * Math.min(1, performance.getEntriesByType('resource').reduce((n, e) => n + (e as PerformanceResourceTiming).encodedBodySize, 0) / size0))); arrived.observe({ type: 'resource', buffered: true });
  const stage = await build({ q, view, rig }), { track, layout, data } = stage, [CLOCK_START, CLOCK_END] = stage.clock, buildCourse = stage.course, START_S = layout.start, FINISH_S = layout.finish;

  const shot = !q.shot ? undefined : /^at-?\d+$/.test(q.shot) ? { s: Number(q.shot.slice(2)), see: [] } : stage.shots[q.shot]; // at1234 looks from any distance along the track
  if (q.shot && !shot) throw new Error(`No shot called "${q.shot}". Try: ${Object.keys(stage.shots).join(', ')}`);
  let seed = q.seed ?? 1 + Math.floor(Math.random() * 1e6), course = buildCourse(seed), run = new Run(course), pilot = new Autopilot(course);
  const startS = shot ? shot.s : Math.min(FINISH_S - 5, START_S + distanceAt(q.t));

  function reset() {
    course = buildCourse(seed);
    if (startS !== START_S) { // starting part way: clear the first two seconds so nobody lands inside a train
      const clear = startS + 45;
      course.obstacles = course.obstacles.filter((o) => (o.meet ?? o.s0) > clear || (o.kind === 'train' && o.s1 - o.s0 > 300) || (shot && o.s0 > startS + 25));
      course.items = course.items.filter((i) => i.s > startS + 9 && (i.y < 2 || course.obstacles.some((o) => o.kind === 'train' && i.s > o.s0 - 12 && i.s < o.s1 + 12))); // no bells left hanging where a roof was
    }
    run = new Run(course, startS); run.god = q.god; pilot = new Autopilot(course);
    run.y = stage.roofAt(startS);
    if (shot?.lane !== undefined) run.stand(shot.lane);
    rig.snap(run); acc = 0;
  }
  let acc = 0; const sound = new Sound(), showSound = (on: boolean) => { const b = document.getElementById('sound')!; b.textContent = on ? 'Sound on' : 'Sound off'; b.setAttribute('aria-pressed', String(on)); }; showSound(sound.on); document.getElementById('sound')!.addEventListener('click', () => showSound(sound.toggle())); addEventListener('keydown', (e) => { if (e.code === 'KeyM' && !e.repeat && !e.metaKey && !e.ctrlKey) showSound(sound.toggle()); });
  for (const a of document.querySelectorAll<HTMLAnchorElement>('#lines a')) if (Number(a.dataset.stage) === q.stage) a.setAttribute('aria-current', 'page');
  function begin() { sound.begin(); if (q.seed === null && state === 'over') seed = 1 + Math.floor(Math.random() * 1e6); if (state !== 'paused') reset(); state = 'running'; hud.panel(null); }
  function primary() { if (state !== 'running') begin(); }
  function togglePause() { if (state === 'running') { state = 'paused'; hud.panel('Paused', `${run.score} points so far.`, 'Carry on'); } else if (state === 'paused') begin(); }
  listen(host, { action: (a) => { if (state === 'running' && !q.auto) run.press(a); }, pause: togglePause, confirm: () => { if (state === 'running') return false; primary(); return true; } });
  document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'running' && !q.auto) togglePause(); });

  const size = () => { renderer.setSize(innerWidth, innerHeight, false); rig.camera.aspect = innerWidth / innerHeight; rig.camera.updateProjectionMatrix(); };
  addEventListener('resize', size); size();

  const draw = (dt: number, time: number) => {
    view.setClock(q.clock ?? CLOCK_START + ((run.s - START_S) / (FINISH_S - START_S)) * (CLOCK_END - CLOCK_START));
    stage.update(run, course, dt, time); rig.update(track, run, dt, shot && { ...shot.look, ...(rig.camera.aspect < 1 ? shot.phone : {}) }); stage.light(run, dt, rig.camera); view.render(rig.camera);
  };

  performance.mark('built');
  // prepare every material before play: anything new later would freeze a frame
  const gpu = (renderer.backend as unknown as { device?: { queue: { onSubmittedWorkDone(): Promise<void> } } }).device, next = () => new Promise(requestAnimationFrame);
  const show = () => { reset(); rig.update(track, run, 1); view.setClock(CLOCK_START); view.follow(rig.camera.position.x, 0, rig.camera.position.z); stage.warm(run.s, () => view.render(rig.camera)); };
  const visit = async (from: number, each: () => Promise<unknown>) => { if (shot) return; for (let s = START_S + 100; s < FINISH_S; s += 100) { run.s = s; draw(1 / 60, 0); hud.loading(from + 0.1 * ((s - START_S) / (FINISH_S - START_S))); await each(); } reset(); rig.update(track, run, 1); }; // the places that need something new
  reset(); view.setClock(CLOCK_START); const shaders = gatherShaders(renderer);
  arrived.disconnect(); hud.loading(0.5, 5); await next(); await next(); show(); // one long piece of work: the bar and the lights keep moving by themselves
  performance.mark('asked'); await shaders.step(); await visit(0.5, shaders.step); performance.mark('toured');
  await shaders.finish((done, all) => hud.loading(0.6 + 0.3 * (done / all))); performance.mark('compiled');
  // then draw it all for real and let the graphics card finish, or the first second of play stalls
  show(); await gpu?.queue.onSubmittedWorkDone(); await visit(0.9, async () => { await gpu?.queue.onSubmittedWorkDone(); await next(); }); performance.mark('drawn');
  for (let i = 0; i < 3; i++) { draw(1 / 60, 0); await gpu?.queue.onSubmittedWorkDone(); await next(); }

  Object.assign(window, { __GAME__: { get run() { return run; }, get course() { return course; }, get state() { return state; }, rig, track, data, scene, renderer, begin, redraw: () => draw(0, 0), backend: view.backend } });
  if (shot) {
    // a fixed picture drops the runner anywhere along the line, so nothing may already be standing (or arriving) where they and the camera are
    course.obstacles = course.obstacles.filter((o) => { const f = o.meet === undefined ? o.s0 : oncomingFront(o.meet, run.s); return run.y > 1 || o.lane !== run.lane || f > run.s + 7 || f + o.s1 - o.s0 < run.s - 12; });
    hud.hideAll(); stage.pose();
    for (let i = 0; i < 4; i++) { draw(1, 0); await new Promise(requestAnimationFrame); }
    Object.assign(window, { __SHOT_READY__: true });
    return;
  }
  if (q.auto) begin();
  else hud.panel(stage.title, stage.intro, 'Run', true);
  performance.mark('ready'); Object.assign(window, { __READY__: true });

  const frames: { dt: number; cpu: number; s: number }[] = []; Object.assign(window, { __FRAMES__: frames });
  let last = performance.now(), avg = 16.7, shown = 0;
  renderer.setAnimationLoop((now: number) => {
    const raw = now - last, dt = Math.min(0.1, Math.max(0, raw / 1000)); last = now;
    const t0 = performance.now();
    if (state === 'running') {
      acc += dt;
      while (acc >= STEP) { if (q.auto) pilot.drive(run); run.step(STEP); acc -= STEP; }
      if (run.status !== 'running') {
        state = 'over'; const won = run.status === 'finished';
        hud.panel(won ? stage.won : 'Mind the gap', `${run.score.toLocaleString('en-GB')} points, ${run.bells} bells${run.parcels ? ', hidden parcel found' : ''}.`, 'Run again');
      }
      sound.frame(run, course, stage.space?.(run.s) ?? OUTSIDE, dt, run.status === 'running'); hud.update(run); run.events.length = 0;
    }
    else sound.frame(run, course, stage.space?.(run.s) ?? OUTSIDE, dt, false);
    draw(state === 'paused' ? 0 : dt, now / 1000);
    if (state === 'running') frames.push({ dt: raw, cpu: performance.now() - t0, s: run.s });
    avg += (raw - avg) * 0.05;
    if (q.stats && now - shown > 250) {
      shown = now; const i = renderer.info, mem = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
      hud.stats(`${avg.toFixed(1)} ms  ${(1000 / avg).toFixed(0)} fps  ${view.backend}\n${i.render.drawCalls} draws  ${(i.render.triangles / 1e6).toFixed(2)}M triangles\n${i.memory.geometries} geometries  ${mem ? (mem.usedJSHeapSize / 1e6).toFixed(0) + ' MB script' : ''}\ns ${run.s.toFixed(0)}  ${run.speed.toFixed(1)} m/s  seed ${seed}`);
    }
  });
}

main().catch((e: unknown) => { console.error(e); const n = document.getElementById('note'); if (n) n.textContent = `Could not start: ${e instanceof Error ? e.message : String(e)}`; });
