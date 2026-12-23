// Stage 2: Abbey Wood to Woolwich and out to daylight. Trains in the open, tools and trolleys in the tunnel, luggage in the station.
// The safe lane is chosen first, as in course.ts, and tests/fairness.test.ts plays it.
import { GRAVITY, JUMP_SPEED, LANES, READING_SECONDS, TRAIN_ROOF } from './config.ts';
import { CHARGE, ONCOMING_LENGTH, ONCOMING_RATIO, ONCOMING_START, type Course, type Item, type ItemKind, type Kind, type Move, type Obstacle } from './course.ts';
import { along, paceAt, type Layout } from './layout.ts';
import { Rng } from './rng.ts';

/** Distances along the stage, in metres. The tunnel mouth comes from the map; the lengths underground are compressed. */
export const S2 = { start: 60, railsEnd: 880, ramp: 884, portal: 1064, box: 1440, platform: 1505, platformEnd: 1745, boxEnd: 1806, exit: 2140, finish: 2290 } as const;
export const LAYOUT2: Layout = {
  start: S2.start, finish: S2.finish,
  width: along([[866, 3.4], [960, 1.7], [S2.platform - 24, 1.7], [S2.platform - 4, 2.8], [S2.platformEnd - 6, 2.8], [S2.platformEnd + 14, 1.7], [S2.exit + 20, 1.7]]),
  pace: along([[S2.portal - 40, 1], [S2.portal + 80, 1.2], [S2.platform - 60, 1.2], [S2.platform, 1.05], [S2.platformEnd, 1.05], [S2.boxEnd, 1.2]]),
};
export type Zone = 'open' | 'tunnel' | 'station' | 'clear';
export const zoneAt = (s: number): Zone => (s < 852 ? 'open' : s > S2.portal + 24 && s < S2.box - 6 ? 'tunnel' : s > S2.platform + 14 && s < S2.platformEnd - 12 ? 'station' : s > S2.boxEnd + 8 && s < S2.exit - 30 ? 'tunnel' : 'clear');

type Mix = Record<'empty' | 'low' | 'high' | 'block' | 'train' | 'oncoming', number>;
/** What differs between one underground stage and the next. */
export interface Plan {
  layout: Layout; salt: number; zone(s: number): Zone; mix(zone: Zone, hard: number, s: number, lane: number): Mix;
  /** A train that starts at `s` must end before this. */
  trainLimit(s: number): number;
  /** Only one lane has a train on it at a time, so the narrow tunnel never closes up. */
  single?: boolean;
  /** How likely a train is to come down the runner's own lane here. */
  charge?(s: number, lane: number): number; lengths: number[]; parcel: [number, number];
}
export function compose(seed: number, plan: Plan): Course {
  const { layout, zone: zoneAt } = plan, S = { start: layout.start, finish: layout.finish }, rng = new Rng(seed ^ plan.salt), obstacles: Obstacle[] = [], items: Item[] = [], path: Move[] = []; let id = 0;
  const speed = (s: number): number => paceAt(layout, s);
  const put = (kind: Kind, lane: number, s0: number, s1: number, y0: number, y1: number, meet?: number) => obstacles.push({ id: id++, kind, lane, s0, s1, y0, y1, ...(meet === undefined ? {} : { meet }) });
  const item = (kind: ItemKind, lane: number, s: number, y: number) => items.push({ id: id++, kind, lane, s, y });
  const bells = (l: number, a: number, b: number, y = 0.9) => { for (let s = a; s < b; s += 2.8) item('bell', l, s, y); };
  const arc = (l: number, s: number, v: number) => { const t = (2 * JUMP_SPEED) / GRAVITY; for (let k = -2; k <= 2; k++) { const u = t / 2 + (k * t) / 5; item('bell', l, s + (u - t / 2) * v, 0.9 + JUMP_SPEED * u - (GRAVITY * u * u) / 2); } };
  const move = (from: number, to: number, s: number) => { for (let l = from; l !== to; l += Math.sign(to - from)) path.push({ s: s + 3 * Math.abs(l - from), action: to > from ? 'right' : 'left' }); };
  const fill = (kind: 'low' | 'high' | 'block', l: number, s: number) => (kind === 'low' ? put('low', l, s - 0.3, s + 0.3, 0, 0.9) : kind === 'high' ? put('high', l, s - 0.25, s + 0.25, 1.15, 2.7) : put('block', l, s - 0.9, s + 0.9, 0, 2.2));

  const busy = [-1e9, -1e9, -1e9], parcelAt = rng.range(...plan.parcel); let lane = 1, prev: number = S.start + 34, power = 0, parcel = false, line = -1e9, lastCharge = -1e9;
  for (;;) {
    const v = speed(prev), d = Math.min(1, (prev - S.start) / 1900), gap = Math.max(READING_SECONDS + 0.2, rng.range(1.65, 2) - 0.55 * d) * v; let s = prev + gap;
    if (s > S.finish - 30) break;
    if (zoneAt(s) === 'clear') { // nothing to dodge while the place changes: a line of bells leads through it
      const a = Math.max(s - gap + 0.45 * v, lane === 1 ? 0 : busy[1]! + 3); // wait until the train in the middle lane has gone by
      while (zoneAt(s) === 'clear' && s < S.finish - 8) s += 2;
      move(lane, 1, a); lane = 1; bells(lane, a + 0.3 * v, Math.min(s, S.finish - 6) - 0.5 * v); busy.fill(-1e9); if (s >= S.finish - 8) break; prev = s - 0.35 * v; continue;
    }
    const zone = zoneAt(s), open = (l: number) => busy[l]! < prev + 2, others = [lane - 1, lane + 1].filter((l) => l >= 0 && l < LANES && open(l)), next = others.length && rng.chance(0.64) ? rng.pick(others) : lane, at = prev + 0.3 * v, settled = at + 0.3 * v;
    move(lane, next, at);
    const from = lane, standAt = s + ONCOMING_RATIO * ONCOMING_START, tail = standAt + ONCOMING_LENGTH;
    const charge = next !== from && s > lastCharge + CHARGE.apart && open(from) && (!plan.single || s > line + 6) && tail < plan.trainLimit(s) && rng.chance(plan.charge?.(s, from) ?? 0);
    if (charge) { put('oncoming', from, standAt, tail, 0, TRAIN_ROOF, s); busy[from] = line = tail; lastCharge = s; }
    const act = charge ? 'none' : rng.weighted({ none: 2.6 - 1.2 * d, low: 1.4 + d, high: 1.1 + 0.8 * d }), air = (2 * JUMP_SPEED) / GRAVITY;
    if (act === 'low') { fill('low', next, s); path.push({ s: s - (air / 2) * v, action: 'jump' }); bells(next, settled, s - (air / 2) * v - 1); arc(next, s, v); }
    else if (act === 'high') { fill('high', next, s); path.push({ s: s - 0.32 * v, action: 'slide' }); bells(next, settled, s - 0.4 * v); bells(next, s - 0.15 * v, s + 0.3 * v, 0.45); }
    else if (rng.chance(0.75)) bells(next, settled, s + 0.25 * v);
    for (let l = 0; l < LANES; l++) {
      if (l === next || busy[l]! > s - 2) continue;
      const k = rng.weighted(plan.mix(zone, d, s, l)), clear = !plan.single || (s > line + 6 && l !== 1);
      if (k === 'low' || k === 'high' || k === 'block') fill(k, l, s);
      else if (k === 'train') { const e = s + rng.pick(plan.lengths); if (clear && e < plan.trainLimit(s)) { put('train', l, s, e, 0, TRAIN_ROOF); busy[l] = line = e; } else fill('block', l, s); }
      else if (k === 'oncoming') { const stand = s + ONCOMING_RATIO * ONCOMING_START, e = stand + ONCOMING_LENGTH; if (clear && e < plan.trainLimit(s)) { put('oncoming', l, stand, e, 0, TRAIN_ROOF, s); busy[l] = line = e; } else fill('block', l, s); }
    }
    power += s - prev; const free = s + 0.42 * v;
    if (!parcel && s > parcelAt) { const l = [0, 1, 2].find((q) => Math.abs(q - next) === 1 && busy[q]! < s - 2); if (l !== undefined) { item('parcel', l, free, 1); parcel = true; } }
    else if (power > 420) { item(rng.pick(['magnet', 'shield', 'boots'] as const), next, free, 1); power = 0; } else if (rng.chance(0.12)) item('pie', next, free, 1);
    lane = next; prev = s;
  }
  if (!parcel) item('parcel', lane, S.finish - 40, 1);
  obstacles.sort((a, b) => (a.meet ?? a.s0) - (b.meet ?? b.s0)); items.sort((a, b) => a.s - b.s); path.sort((a, b) => a.s - b.s);
  return { obstacles, items, path, seed, layout };
}

/** Abbey Wood to Woolwich and out again: trains in the open only. */
export const buildCourse2 = (seed: number): Course => compose(seed, {
  layout: LAYOUT2, charge: (s) => (zoneAt(s) === 'open' && s > S2.start + 90 ? 0.85 : 0), salt: 0x2e11, zone: zoneAt, trainLimit: () => 862, lengths: [40, 60, 80], parcel: [300, 1300],
  mix: (zone, d, s) => (zone === 'open' ? { empty: 1.3 - 0.8 * d, low: 0.8, high: 0.7, block: 1, train: 2.1, oncoming: s > S2.start + 120 ? 1.1 : 0 } : { empty: 1.3 - 0.6 * d, low: 1.1, high: 0.9, block: 1.6, train: 0, oncoming: 0 }),
});
