// Lays out obstacles and pick-ups for one run, and records a path through them.
// Rule: a safe lane is chosen first and everything else is built around it, so a way through always exists.
// tests/fairness.test.ts then proves it by playing the path through the real physics.
import {
  distanceAt, FINISH_S, GRAVITY, JUMP_SPEED, LANES, RAMP_LENGTH, READING_SECONDS, speedAt, START_S, TRAIN_ROOF,
} from './config.ts';
import type { Layout } from './layout.ts';
import { Rng } from './rng.ts';

export type Kind = 'low' | 'high' | 'block' | 'train' | 'ramp' | 'oncoming';
export interface Obstacle {
  id: number; kind: Kind; lane: number;
  s0: number; s1: number; // along the track; for 'oncoming', where it stands before it moves
  y0: number; y1: number; // above the rails
  meet?: number; // 'oncoming': where its front meets the runner
}
export type ItemKind = 'bell' | 'pie' | 'parcel' | 'magnet' | 'shield' | 'boots';
export interface Item { id: number; kind: ItemKind; lane: number; s: number; y: number }
export type Action = 'left' | 'right' | 'jump' | 'slide';
export interface Move { s: number; action: Action }
export interface Course { obstacles: Obstacle[]; items: Item[]; path: Move[]; seed: number; layout?: Layout }

export const ONCOMING_RATIO = 0.6; // train speed as a share of the runner's
export const ONCOMING_START = 190; // it is moving from this far before the meeting point, about 300 m away: beyond what can be seen
/** A train that comes down the runner's own lane: how likely at each row, and the shortest distance between two of them. */
export const CHARGE = { chance: 0.42, apart: 210 } as const;
export const ONCOMING_LENGTH = 40;

/** Roofs across all three lanes that lift the runner above the bridge truss, clear of hazards for the camera turn. */
export const BRIDGE_ROOF = { ramp: 2092, start: 2092 + RAMP_LENGTH, end: 2500 };
const STREET_S = 2850; // past the buffers: no trains
const CEILING_S = 2600; // Embankment Place sits low over the tracks: keep off train roofs

/** Front of an oncoming train when the runner is at `s`. */
export const oncomingFront = (meet: number, s: number): number =>
  meet + ONCOMING_RATIO * Math.min(ONCOMING_START, meet - s);

const speed = (s: number): number => speedAt(s - START_S);

export function buildCourse(seed: number): Course {
  const rng = new Rng(seed);
  const obstacles: Obstacle[] = [], items: Item[] = [], path: Move[] = [];
  let id = 0;
  const put = (kind: Kind, lane: number, s0: number, s1: number, y0: number, y1: number, meet?: number) =>
    obstacles.push({ id: id++, kind, lane, s0, s1, y0, y1, ...(meet === undefined ? {} : { meet }) });
  const item = (kind: ItemKind, lane: number, s: number, y: number) => items.push({ id: id++, kind, lane, s, y });

  const busy = [-1e9, -1e9, -1e9]; // each lane is blocked up to here
  let lane = 1, prev = START_S + 30, sincePower = 0, lastCharge = -1e9;
  const parcelAt = rng.range(600, 1900);
  let parcelDone = false;

  const bellsOnFlat = (l: number, a: number, b: number, y = 0.9) => { for (let s = a; s < b; s += 2.6) item('bell', l, s, y); };
  const bellArc = (l: number, s: number, v: number) => {
    const t = (2 * JUMP_SPEED) / GRAVITY;
    for (let k = -2; k <= 2; k++) { const u = t / 2 + (k * t) / 5; item('bell', l, s + (u - t / 2) * v, 0.9 + JUMP_SPEED * u - (GRAVITY * u * u) / 2); }
  };
  const move = (from: number, to: number, s: number) => { for (let l = from; l !== to; l += Math.sign(to - from)) path.push({ s: s + 3 * Math.abs(l - from), action: to > from ? 'right' : 'left' }); };

  for (;;) {
    const v = speed(prev), d = Math.min(1, (prev - START_S) / 2600); // 0 easy, 1 hard
    const gap = Math.max(READING_SECONDS + 0.2, rng.range(1.7, 2.1) - 0.65 * d) * v;
    let s = prev + gap;
    if (prev < BRIDGE_ROOF.end && s > BRIDGE_ROOF.ramp - 1.4 * v) {
      // the bridge: ramps and roofs on every lane, only bells ahead
      for (let l = 0; l < LANES; l++) {
        put('ramp', l, BRIDGE_ROOF.ramp, BRIDGE_ROOF.start, 0, TRAIN_ROOF);
        put('train', l, BRIDGE_ROOF.start, BRIDGE_ROOF.end, 0, TRAIN_ROOF);
      }
      bellsOnFlat(lane, prev + 0.5 * v, BRIDGE_ROOF.ramp - 4);
      let l = lane;
      for (let q = BRIDGE_ROOF.start + 6; q < BRIDGE_ROOF.end - 12; q += 62) { // a lazy weave to follow with the camera turned
        const n = l === 1 ? rng.pick([0, 2]) : 1;
        if (q > BRIDGE_ROOF.start + 10) { move(l, n, q - 6); l = n; }
        bellsOnFlat(l, q, Math.min(q + 48, BRIDGE_ROOF.end - 6), TRAIN_ROOF + 0.9);
      }
      lane = l; prev = BRIDGE_ROOF.end + 0.8 * speed(BRIDGE_ROOF.end); busy.fill(-1e9);
      continue;
    }
    const street = s > STREET_S;
    if (s > FINISH_S - 45) break;
    if (street) s = Math.max(s, prev + 1.5 * v);

    // 1. choose the safe lane for this row: here or next door, and already clear
    const open = (l: number) => busy[l]! < prev + 2;
    const choices = [lane - 1, lane, lane + 1].filter((l) => l >= 0 && l < LANES && open(l));
    const others = choices.filter((l) => l !== lane);
    const next = others.length && rng.chance(0.62) ? rng.pick(others) : lane;
    const changeAt = prev + 0.3 * v;
    move(lane, next, changeAt);
    const settled = changeAt + 0.3 * v;

    // a train bearing down on the runner's own lane, with the way out always clear
    const from = lane, standAt = s + ONCOMING_RATIO * ONCOMING_START, tail = standAt + ONCOMING_LENGTH;
    const charge = next !== from && !street && s > START_S + 150 && s > lastCharge + CHARGE.apart && busy[from]! < prev + 2 && (tail < BRIDGE_ROOF.ramp - 30 || (s > BRIDGE_ROOF.end + 60 && tail < STREET_S - 12)) && rng.chance(CHARGE.chance);
    if (charge) { put('oncoming', from, standAt, tail, 0, TRAIN_ROOF, s); busy[from] = tail; lastCharge = s; }

    // 2. now and then the safe way is over the roofs
    if (!charge && !street && s < BRIDGE_ROOF.ramp - 170 - 2 * v && s > START_S + 130 && s + 150 < CEILING_S && rng.chance(0.13 + 0.07 * d)) {
      const len = rng.pick([40, 60, 80]), a = s + RAMP_LENGTH, b = a + len;
      put('ramp', next, s, a, 0, TRAIN_ROOF); put('train', next, a, b, 0, TRAIN_ROOF);
      for (let l = 0; l < LANES; l++) if (l !== next && busy[l]! < s) {
        if (rng.chance(0.6)) { put('train', l, s + 4, b - rng.pick([0, 20]), 0, TRAIN_ROOF); busy[l] = b; }
      }
      bellsOnFlat(next, settled, s - 2); bellsOnFlat(next, a + 3, b - 3, TRAIN_ROOF + 0.9);
      busy[next] = b; lane = next; prev = b + 0.55 * v; // lanes with a train still to come stay closed
      continue;
    }

    // 3. what the runner must do in the safe lane
    const act = charge ? 'none' : rng.weighted({ none: 3 - 1.4 * d, low: 1.3 + d, high: 1 + 0.8 * d });
    const airtime = (2 * JUMP_SPEED) / GRAVITY;
    if (act === 'low') {
      put('low', next, s - 0.3, s + 0.3, 0, street ? 0.8 : 0.9);
      path.push({ s: s - (airtime / 2) * v, action: 'jump' });
      bellsOnFlat(next, settled, s - (airtime / 2) * v - 1); bellArc(next, s, v);
    } else if (act === 'high') {
      put('high', next, s - 0.25, s + 0.25, 1.15, 2.7);
      path.push({ s: s - 0.32 * v, action: 'slide' });
      bellsOnFlat(next, settled, s - 0.4 * v); bellsOnFlat(next, s - 0.15 * v, s + 0.3 * v, 0.45);
    } else if (rng.chance(0.75)) bellsOnFlat(next, settled, s + 0.25 * v);

    // 4. fill the other lanes
    for (let l = 0; l < LANES; l++) {
      if (l === next || busy[l]! > s - 2) continue;
      const k = rng.weighted(street
        ? { empty: 3, low: 2, block: 1.5 }
        : { empty: 1.6 - 1.1 * d, low: 1, high: 0.9, block: 1.3 + 0.4 * d, train: 1.6 + 0.9 * d, oncoming: s < 2560 && s > START_S + 200 ? 0.5 + 0.6 * d : 0 });
      if (k === 'low') put('low', l, s - 0.3, s + 0.3, 0, street ? 0.8 : 0.9);
      else if (k === 'high') put('high', l, s - 0.25, s + 0.25, 1.15, 2.7);
      else if (k === 'block') put('block', l, s - 1, s + 1, 0, 2.5);
      else if (k === 'train') {
        const e = s + rng.pick([20, 40, 60]);
        if (e < STREET_S - 12 && !(e > BRIDGE_ROOF.ramp - 30 && s < BRIDGE_ROOF.end)) { put('train', l, s, e, 0, TRAIN_ROOF); busy[l] = e; }
        else put('block', l, s - 1, s + 1, 0, 2.5);
      } else if (k === 'oncoming') {
        const stand = s + ONCOMING_RATIO * ONCOMING_START, e = stand + ONCOMING_LENGTH;
        if (e < BRIDGE_ROOF.ramp - 30 || (s > BRIDGE_ROOF.end && e < STREET_S - 12)) { put('oncoming', l, stand, e, 0, TRAIN_ROOF, s); busy[l] = e; }
        else put('block', l, s - 1, s + 1, 0, 2.5);
      }
    }

    // 5. pick-ups: power-ups in the open just after a row, so taking one is never a trap
    sincePower += s - prev;
    const free = s + 0.42 * v;
    if (!parcelDone && s > parcelAt) {
      const l = [0, 1, 2].find((q) => q !== next && Math.abs(q - next) === 1 && busy[q]! < s - 2);
      if (l !== undefined) { item('parcel', l, free, 1); parcelDone = true; }
    } else if (sincePower > 420) { item(rng.pick(['magnet', 'shield', 'boots'] as const), next, free, 1); sincePower = 0; }
    else if (rng.chance(0.12)) item('pie', next, free, 1);
    lane = next; prev = s;
  }
  if (!parcelDone) item('parcel', lane, FINISH_S - 40, 1);
  obstacles.sort((a, b) => (a.meet ?? a.s0) - (b.meet ?? b.s0)); items.sort((a, b) => a.s - b.s); path.sort((a, b) => a.s - b.s);
  return { obstacles, items, path, seed };
}

export const stageSeconds = (): number => { let t = 0; while (distanceAt(t) < FINISH_S - START_S) t += 0.1; return t; };
