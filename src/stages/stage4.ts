// The District line from Monument to Temple: brick, soot and cables, two tracks, four stations and one gap to the sky.
import type { Look } from '../camera/rig.ts';
import type { Shot } from '../camera/shots.ts';
import { SPEED_MAX, SPEED_MIN } from '../core/config.ts';
import { buildCourse4, LAYOUT4, S4, stationAt } from '../core/course4.ts';
import { buildDistrict, openings4 } from '../world/district.ts';
import { follower } from '../world/under.ts';
import { TUNNEL_PROPS } from '../world/underprops.ts';
import type { Setup, Stage } from './stage.ts';
import { buildUnderground, clamp, ease } from './underground.ts';

export const SHOTS4: Record<string, Shot> = {
  'district-cutting': { s: 60, see: [] }, 'district-mouth': { s: 104, see: [] }, 'cannon-street': { s: 215, see: [] }, 'district-tunnel': { s: 400, see: [] }, 'mansion-house': { s: 475, see: [] },
  'district-girders': { s: 850, see: [] }, blackfriars: { s: 1130, see: [] }, 'district-gap': { s: 1450, see: [] }, temple: { s: 1890, see: [] }, 'district-daylight': { s: 2020, see: [] },
};
function look(s: number, speed: number, aspect: number, reduced: boolean): Look {
  const narrow = aspect < 1, rush = clamp((speed - SPEED_MIN) / (SPEED_MAX - SPEED_MIN)), open = 1 - ease(s, S4.start + 4, S4.start + 30);
  return { yaw: 0, pitch: -8.5 + 4 * open, lift: -0.1 - 0.3 * open, back: (narrow ? 4.8 : 3.5) + open, fov: narrow ? 76 : 64 + (reduced ? 0 : 7 * rush) };
}
const sky = (s: number): number => Math.max(1 - ease(s, S4.mouth - 2, S4.mouth + 12), ease(s, S4.gap[0] - 12, S4.gap[0] + 4) * (1 - ease(s, S4.gap[1] - 4, S4.gap[1] + 10)), ease(s, S4.exit - 12, S4.exit + 3));
const near = (s: number, d: number): boolean => s < S4.mouth + d || (s > S4.gap[0] - 190 && s < S4.gap[1] + d) || s > S4.exit - 190;
export const buildStage4 = (setup: Setup): Promise<Stage> => buildUnderground(setup, {
  name: 'stage4', layout: LAYOUT4, course: buildCourse4, shots: SHOTS4, clock: [15 * 60 + 15, 15 * 60 + 30], title: 'The District Line', intro: 'Christmas Eve, 15:15. Under the City from Monument to Temple, on the oldest kind of Underground there is.', won: 'Up for air at Temple', livery: '-metro', look,
  build: ({ track, surfaces }) => buildDistrict(track, surfaces, setup.view.sun), open: openings4,
  skin: (o) => { if (o.kind !== 'low' && o.kind !== 'high' && o.kind !== 'block') return undefined; const l = TUNNEL_PROPS[o.kind]; return l[o.id % l.length]; },
  inside: (s) => 1 - sky(s), sunny: (s) => (near(s, 60) ? 1 : 0), town: (s) => near(s, 40), space: (s) => ({ closed: Math.max(0.25, 1 - sky(s)), hall: stationAt(s) >= 0 ? 1 : 0, hard: false, chase: 0 }), eye: 6.4, glow: 0.2, lampColor: 0xffe2b4, lampReach: 14,
  frame() { follower.power.value = 0; },
});
