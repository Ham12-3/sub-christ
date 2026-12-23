import { expect, it } from 'vitest';
import { Autopilot } from '../src/core/autopilot.ts';
import { READING_SECONDS, STEP } from '../src/core/config.ts';
import { buildCourse2, LAYOUT2, S2, zoneAt } from '../src/core/course2.ts';
import { paceAt } from '../src/core/layout.ts';
import { Run } from '../src/core/run.ts';

const row = (o: { s0: number; s1: number; meet?: number }) => o.meet ?? (o.s0 + o.s1) / 2;
it('Elizabeth line: every one of 1000 seeded runs can be survived', () => {
  const lost: string[] = []; let idle = 0;
  for (let seed = 1; seed <= 1000; seed++) {
    const c = buildCourse2(seed), r = new Run(c), a = new Autopilot(c);
    while (r.status === 'running' && r.time < 400) { a.drive(r); r.step(STEP); }
    if (r.status !== 'finished' || r.events.includes('stumble')) lost.push(`seed ${seed}: ${r.crashedInto?.kind} at ${r.s.toFixed(0)}`);
    if (seed <= 100) { const q = new Run(c); while (q.status === 'running') q.step(STEP); if (q.status === 'finished') idle++; }
  }
  expect(lost.slice(0, 10)).toEqual([]); expect(idle).toBe(0);
}, 120_000);
it('Elizabeth line: no trains underground, nothing to run on, and nothing in the way while the place changes', () => {
  for (let seed = 1; seed <= 300; seed++) for (const o of buildCourse2(seed).obstacles) {
    expect(o.kind).not.toBe('ramp');
    if (o.kind === 'train' || o.kind === 'oncoming') expect(o.s1).toBeLessThan(S2.railsEnd - 10); else expect(zoneAt(row(o))).not.toBe('clear');
  }
});
it('Elizabeth line: at least 0.9 s between rows', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const rows = [...new Set(buildCourse2(seed).obstacles.filter((o) => ['low', 'high', 'block'].includes(o.kind)).map((o) => Math.round(row(o) * 10) / 10))].sort((x, y) => x - y);
    rows.slice(1).forEach((s, i) => expect((s - rows[i]!) / paceAt(LAYOUT2, s)).toBeGreaterThan(READING_SECONDS));
  }
});
it('lanes are 3.4 m apart outdoors, 1.7 m in the tunnel and 2.8 m on the platform', () => { expect([500, 1200, 1600, 2000].map(LAYOUT2.width)).toEqual([3.4, 1.7, 2.8, 1.7]); });
