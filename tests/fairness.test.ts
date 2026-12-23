import { expect, it } from 'vitest';
import { Autopilot } from '../src/core/autopilot.ts';
import { READING_SECONDS, speedAt, START_S, STEP } from '../src/core/config.ts';
import { BRIDGE_ROOF, buildCourse, ONCOMING_RATIO, ONCOMING_START } from '../src/core/course.ts';
import { Rng } from '../src/core/rng.ts';
import { Run } from '../src/core/run.ts';

const SEEDS = 1000;

it(`has a survivable path through ${SEEDS} seeded runs, played with real physics`, () => {
  const lost: string[] = [];
  let stumbles = 0;
  for (let seed = 1; seed <= SEEDS; seed++) {
    const c = buildCourse(seed), r = new Run(c), a = new Autopilot(c);
    while (r.status === 'running') { a.drive(r); r.step(STEP); if (r.time > 400) break; }
    stumbles += r.events.filter((e) => e === 'stumble').length;
    if (r.status !== 'finished') lost.push(`seed ${seed}: ${r.crashedInto?.kind} at ${r.s.toFixed(0)}`);
  }
  expect(lost.slice(0, 10)).toEqual([]);
  expect(stumbles).toBe(0);
}, 120_000);

it('still works at a phone-like 30 updates a second', () => {
  for (let seed = 1; seed <= 100; seed++) {
    const c = buildCourse(seed), r = new Run(c), a = new Autopilot(c);
    while (r.status === 'running') { a.drive(r); for (let i = 0; i < 4; i++) r.step(STEP); }
    expect(r.status, `seed ${seed} ${r.crashedInto?.kind} at ${r.s}`).toBe('finished');
  }
}, 60_000);

it('gives at least 0.9 s between rows and 1.5 s of warning for moving trains', () => {
  for (let seed = 1; seed <= SEEDS; seed++) {
    const rows = [...new Set(buildCourse(seed).obstacles.filter((o) => ['low', 'high', 'block'].includes(o.kind)).map((o) => Math.round((o.s0 + o.s1) * 5) / 10))].sort((x, y) => x - y);
    rows.slice(1).forEach((s, i) => expect((s - rows[i]!) / speedAt(rows[i]! - START_S)).toBeGreaterThan(READING_SECONDS));
  }
  expect(ONCOMING_START / speedAt(1e6)).toBeGreaterThan(1.5);
  expect(ONCOMING_RATIO).toBeGreaterThan(0);
});

it('sends trains down the lane the runner is in, and always leaves a way out', () => {
  let total = 0;
  for (let seed = 1; seed <= 300; seed++) {
    const c = buildCourse(seed); let lane = 1, i = 0, aimed = 0;
    for (const o of c.obstacles.filter((q) => q.kind === 'oncoming')) {
      while (i < c.path.length && c.path[i]!.s < o.meet! - 40) { const a = c.path[i++]!.action; lane += a === 'right' ? 1 : a === 'left' ? -1 : 0; }
      if (lane === o.lane) aimed++;
      // nothing stands in the way of a moving train
      for (const q of c.obstacles) if (q !== o && q.lane === o.lane && q.kind !== 'oncoming') expect(q.s1 <= o.meet! || q.s0 >= o.s1, `seed ${seed}: ${q.kind} at ${q.s0} in the way of the train at ${o.meet}`).toBe(true);
    }
    total += aimed;
  }
  expect(total / 300).toBeGreaterThan(4);
}, 60_000);

it('keeps the bridge roofs clear while the camera is turned', () => {
  for (let seed = 1; seed <= 200; seed++) for (const o of buildCourse(seed).obstacles)
    if (o.s1 > BRIDGE_ROOF.ramp - 10 && (o.meet ?? o.s0) < BRIDGE_ROOF.end) expect(['ramp', 'train']).toContain(o.kind);
});

it('forgives inputs up to 0.1 s early or late, and is not survivable by doing nothing', () => {
  let idle = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const c = buildCourse(seed), g = new Rng(seed * 31);
    const path = c.path.map((m) => ({ ...m, s: m.s + g.range(-0.1, 0.1) * speedAt(m.s - START_S) })).sort((a, b) => a.s - b.s);
    const r = new Run(c), a = new Autopilot({ ...c, path });
    while (r.status === 'running') { a.drive(r); r.step(STEP); }
    expect(r.status, `seed ${seed} ${r.crashedInto?.kind} at ${r.s}`).toBe('finished');
    const q = new Run(c); while (q.status === 'running') q.step(STEP);
    if (q.status === 'finished') idle++;
  }
  expect(idle).toBe(0);
}, 60_000);
