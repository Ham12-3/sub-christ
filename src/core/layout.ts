// What changes from place to place along a stage: where it starts and ends, how far apart the lanes are, and how fast the runner goes.
// See "Tunnel width" in docs/GAME_SPEC.md: a lane is a whole track outdoors but only 1.7 m in a single tunnel.
import { FINISH_S, LANE_WIDTH, speedAt, START_S } from './config.ts';

export interface Layout {
  start: number; finish: number;
  /** Metres from one lane to the next at `s`. */
  width(s: number): number;
  /** Speed multiplier at `s`. The Elizabeth line is 1.2. */
  pace(s: number): number;
}
export const SURFACE: Layout = { start: START_S, finish: FINISH_S, width: () => LANE_WIDTH, pace: () => 1 };

const ease = (t: number): number => { const q = Math.min(1, Math.max(0, t)); return q * q * (3 - 2 * q); };
/** A value that holds between stops and eases from one to the next: [s, value], in order. */
export const along = (stops: readonly (readonly [number, number])[]) => (s: number): number => {
  let i = 0; while (i < stops.length - 1 && stops[i + 1]![0] <= s) i++;
  const a = stops[i]!, b = stops[i + 1]; if (!b || s <= a[0]) return a[1];
  return a[1] + (b[1] - a[1]) * ease((s - a[0]) / (b[0] - a[0]));
};
/** Metres right of the centre line for a lane (0 left, 1 centre, 2 right), or for a point part way between lanes. */
export const across = (l: Layout, lane: number, s: number): number => (lane - 1) * l.width(s);
export const paceAt = (l: Layout, s: number): number => speedAt(s - l.start) * l.pace(s);
