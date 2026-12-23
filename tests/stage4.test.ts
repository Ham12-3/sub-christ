import { expect, it } from 'vitest';
import { Autopilot } from '../src/core/autopilot.ts';
import { READING_SECONDS, STEP } from '../src/core/config.ts';
import { buildCourse4, LAYOUT4, zoneAt4 } from '../src/core/course4.ts';
import { paceAt } from '../src/core/layout.ts';
import { Run } from '../src/core/run.ts';

const row = (o: { s0: number; s1: number; meet?: number }) => o.meet ?? (o.s0 + o.s1) / 2, train = (k: string) => k === 'train' || k === 'oncoming';
it('District line: every one of 1000 seeded runs can be survived', () => {
  const lost: string[] = []; let idle = 0;
  for (let seed = 1; seed <= 1000; seed++) {
    const c = buildCourse4(seed), r = new Run(c), a = new Autopilot(c);
    while (r.status === 'running' && r.time < 400) { a.drive(r); r.step(STEP); }
    if (r.status !== 'finished' || r.events.includes('stumble')) lost.push(`seed ${seed}: ${r.crashedInto?.kind} at ${r.s.toFixed(0)}`);
    if (seed <= 100) { const q = new Run(c); while (q.status === 'running') q.step(STEP); if (q.status === 'finished') idle++; }
  }
  expect(lost.slice(0, 10)).toEqual([]); expect(idle).toBe(0);
}, 120_000);
it('District line: trains keep to the two tracks, one side at a time', () => {
  let trains = 0;
  for (let seed = 1; seed <= 300; seed++) { const l = buildCourse4(seed).obstacles.filter((o) => train(o.kind)); trains += l.length;
    for (const a of l) { expect(a.lane).not.toBe(1); expect(zoneAt4(row(a))).not.toBe('clear'); for (const b of l) if (a.lane !== b.lane) expect(a.s1 < b.s0 || b.s1 < a.s0).toBe(true); } }
  expect(trains / 300).toBeGreaterThan(4);
});
it('District line: at least 0.9 s between rows', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const rows = [...new Set(buildCourse4(seed).obstacles.filter((o) => !train(o.kind)).map((o) => Math.round(row(o) * 10) / 10))].sort((x, y) => x - y);
    rows.slice(1).forEach((s, i) => expect((s - rows[i]!) / paceAt(LAYOUT4, s)).toBeGreaterThan(READING_SECONDS));
  }
});
