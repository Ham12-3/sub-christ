import { describe, expect, it } from 'vitest';
import { distanceAt, INPUT_BUFFER_SECONDS, LANE_WIDTH, speedAt, START_S, STEP, TRAIN_ROOF } from '../src/core/config.ts';
import { buildCourse, type Course, type Kind, type Obstacle } from '../src/core/course.ts';
import { Run } from '../src/core/run.ts';
import { sunPosition } from '../src/core/sun.ts';

let id = 1;
const ob = (kind: Kind, lane: number, at: number, len: number, y0: number, y1: number): Obstacle => ({ id: id++, kind, lane, s0: START_S + at, s1: START_S + at + len, y0, y1 });
const course = (...obstacles: Obstacle[]): Course => ({ obstacles, items: [], path: [], seed: 0 });
const go = (r: Run, seconds: number) => { for (let i = 0; i < seconds / STEP; i++) r.step(); };
const until = (r: Run, at: number) => { while (r.s < START_S + at && r.status === 'running') r.step(); };

describe('lanes', () => {
  it('takes the input at once and finishes in 0.18 s', () => {
    const r = new Run(course());
    r.press('right'); expect(r.lane).toBe(2);
    r.step(); expect(r.x).toBeGreaterThan(0);
    go(r, 0.19); expect(r.x).toBeCloseTo(LANE_WIDTH, 5);
  });
  it('stays on the track at the edges', () => {
    const r = new Run(course());
    for (let i = 0; i < 4; i++) { r.press('left'); go(r, 0.2); }
    expect(r.x).toBeCloseTo(-LANE_WIDTH, 5);
  });
  it('changes lane in the air', () => {
    const r = new Run(course());
    r.press('jump'); go(r, 0.1); r.press('left'); go(r, 0.2);
    expect(r.grounded).toBe(false); expect(r.lane).toBe(0);
  });
  it('remembers a second lane change pressed during the first', () => {
    const r = new Run(course()); r.press('left'); go(r, 0.05); r.press('right'); go(r, 0.4);
    expect(r.lane).toBe(1);
  });
});

describe('jump and slide', () => {
  it('buffers a jump pressed just before landing, and forgets an old one', () => {
    const r = new Run(course());
    r.press('jump'); while (r.vy > -7.6) r.step();
    r.press('jump'); go(r, INPUT_BUFFER_SECONDS);
    expect(r.y).toBeGreaterThan(0.1);
    const q = new Run(course());
    q.press('jump'); go(q, 0.35); q.press('jump'); go(q, 0.4);
    expect(q.grounded).toBe(true);
  });
  it('allows a jump just after running off a roof', () => {
    const r = new Run(course(ob('ramp', 1, 5, 9, 0, TRAIN_ROOF), ob('train', 1, 14, 20, 0, TRAIN_ROOF)));
    until(r, 34.05); while (r.grounded) r.step();
    go(r, 0.06); r.press('jump'); expect(r.vy).toBeGreaterThan(5);
    const late = new Run(course(ob('ramp', 1, 5, 9, 0, TRAIN_ROOF), ob('train', 1, 14, 20, 0, TRAIN_ROOF)));
    until(late, 34.05); while (late.grounded) late.step();
    go(late, 0.15); late.press('jump'); expect(late.vy).toBeLessThan(0);
  });
  it('clears a low barrier across a wide range of timings', () => {
    let ok = 0;
    for (let lead = 1; lead < 8; lead += 0.25) { const r = new Run(course(ob('low', 1, 30, 0.6, 0, 0.9))); until(r, 30 - lead); r.press('jump'); until(r, 36); if (r.status === 'running') ok += 0.25; }
    expect(ok / speedAt(30)).toBeGreaterThan(0.25); // seconds of slack, at walking-in speed
  });
  it('slides under a high barrier but not standing', () => {
    const a = new Run(course(ob('high', 1, 30, 0.5, 1.15, 2.7))); until(a, 28); a.press('slide'); until(a, 35); expect(a.status).toBe('running');
    const b = new Run(course(ob('high', 1, 30, 0.5, 1.15, 2.7))); until(b, 35); expect(b.status).toBe('crashed');
  });
});

describe('collision', () => {
  it('ends the run on a head-on hit', () => { const r = new Run(course(ob('block', 1, 20, 2, 0, 2.5))); until(r, 30); expect(r.status).toBe('crashed'); });
  it('stumbles off the side of a train and goes back; a second stumble ends it', () => {
    const r = new Run(course(ob('train', 2, 10, 60, 0, TRAIN_ROOF)));
    until(r, 25); r.press('right'); go(r, 0.5);
    expect(r.status).toBe('running'); expect(r.lane).toBe(1); expect(r.chased).toBe(true);
    r.press('right'); go(r, 0.5); expect(r.status).toBe('crashed');
  });
  it('forgives a second stumble after 5 seconds', () => {
    const r = new Run(course(ob('train', 2, 10, 120, 0, TRAIN_ROOF)));
    until(r, 25); r.press('right'); go(r, 5.2); r.press('right'); go(r, 0.5); expect(r.status).toBe('running');
  });
  it('runs up a ramp and along the roof', () => {
    const r = new Run(course(ob('ramp', 1, 10, 9, 0, TRAIN_ROOF), ob('train', 1, 19, 40, 0, TRAIN_ROOF)));
    until(r, 40); expect(r.status).toBe('running'); expect(r.y).toBeCloseTo(TRAIN_ROOF, 3);
    until(r, 75); expect(r.y).toBe(0); expect(r.status).toBe('running');
  });
  it('uses the shield once', () => {
    const r = new Run(course(ob('block', 1, 20, 2, 0, 2.5), ob('block', 1, 60, 2, 0, 2.5))); r.shield = true;
    until(r, 40); expect(r.status).toBe('running'); until(r, 70); expect(r.status).toBe('crashed');
  });
});

describe('score and pick-ups', () => {
  it('counts distance, bells, pies and parcels', () => {
    const c = course(); c.items.push({ id: 1, kind: 'bell', lane: 1, s: START_S + 10, y: 0.9 }, { id: 2, kind: 'pie', lane: 1, s: START_S + 12, y: 1 }, { id: 3, kind: 'parcel', lane: 0, s: START_S + 14, y: 1 });
    const r = new Run(c); until(r, 20);
    expect([r.bells, r.pies, r.parcels]).toEqual([1, 1, 0]); expect(r.score).toBe(20 + 5 + 100);
  });
  it('pulls bells from other lanes with the magnet', () => {
    const c = course(); c.items.push({ id: 1, kind: 'magnet', lane: 1, s: START_S + 5, y: 1 }, { id: 2, kind: 'bell', lane: 2, s: START_S + 20, y: 0.9 });
    const r = new Run(c); until(r, 25); expect(r.bells).toBe(1);
  });
});

describe('seeded course', () => {
  it('is identical for the same seed and different for another', () => {
    expect(buildCourse(7)).toEqual(buildCourse(7)); expect(buildCourse(7).obstacles).not.toEqual(buildCourse(8).obstacles);
  });
  it('speed by distance matches speed by time', () => {
    for (const t of [0, 42, 100, 179, 200]) expect(speedAt(distanceAt(t))).toBeCloseTo(Math.min(24, 11 + (13 * t) / 180), 5);
  });
});

describe('sun', () => {
  it('sets over London at about 15:55 on 24 December, in the south-west', () => {
    const at = (h: number, m: number) => sunPosition(new Date(Date.UTC(2026, 11, 24, h, m)), 51.507, -0.124);
    expect(at(15, 50).altitude).toBeGreaterThan(-0.2); expect(at(16, 0).altitude).toBeLessThan(-0.7 + 0.5);
    expect(at(15, 55).azimuth).toBeGreaterThan(228); expect(at(15, 55).azimuth).toBeLessThan(234);
    expect(at(12, 2).altitude).toBeGreaterThan(14.5); expect(at(12, 2).altitude).toBeLessThan(15.6);
  });
});
