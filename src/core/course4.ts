// Stage 4: the District line from Monument to Temple. Two tracks and the space between them, 2.5 m apart, with a train on one side at a time.
import type { Course } from './course.ts';
import { compose, type Zone } from './course2.ts';
import type { Layout } from './layout.ts';

/** Metres along the real curve of the line (public/data/stage4.json). Stations are where they really are; the openings to the sky are not (see tools/geo/build_stage4.py). */
export const S4 = { start: 34, mouth: 130, gap: [1476, 1532], exit: 2040, finish: 2140, half: 60 } as const;
export const STATIONS = [{ name: 'Cannon Street', s: 257 }, { name: 'Mansion House', s: 516 }, { name: 'Blackfriars', s: 1171 }, { name: 'Temple', s: 1930 }] as const;
export const LANE4 = 2.5;
export const LAYOUT4: Layout = { start: S4.start, finish: S4.finish, width: () => LANE4, pace: () => 1 };
export const stationAt = (s: number): number => STATIONS.findIndex((q) => Math.abs(s - q.s) <= S4.half);
/** The way in and the way out are kept clear, so nothing hides the change of light. */
export const zoneAt4 = (s: number): Zone => (s < S4.mouth - 62 ? 'open' : s < S4.mouth + 28 ? 'clear' : s > S4.exit - 46 ? 'clear' : stationAt(s) >= 0 ? 'station' : 'tunnel');
export const buildCourse4 = (seed: number): Course => compose(seed, {
  layout: LAYOUT4, charge: (s, lane) => (s > S4.mouth && lane !== 1 ? 0.7 : 0), salt: 0x4d15, zone: zoneAt4, single: true, lengths: [40, 60, 80, 100], parcel: [300, 1500], trainLimit: (s) => (s < S4.mouth ? 0 : S4.exit - 50),
  mix: (_zone, d, _s, lane) => ({ empty: 1.3 - 0.8 * d, low: 1, high: 0.8, block: 1.3, train: lane === 1 ? 0 : 1.7, oncoming: lane === 1 ? 0 : 1.1 }),
});
