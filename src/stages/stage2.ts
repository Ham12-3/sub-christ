// The Elizabeth line: Abbey Wood in the open, down the ramp at Plumstead, under Woolwich, and back up to daylight.
import type { Look } from '../camera/rig.ts';
import type { Shot } from '../camera/shots.ts';
import { SPEED_MAX, SPEED_MIN } from '../core/config.ts';
import { buildCourse2, LAYOUT2, S2, zoneAt } from '../core/course2.ts';
import { buildElizabeth, openings, riseAt } from '../world/elizabeth.ts';
import type { Outer } from '../world/abbey.ts';
import { buildRails } from '../world/rails.ts';
import { follower } from '../world/under.ts';
import { HALL_PROPS, TUNNEL_PROPS } from '../world/underprops.ts';
import type { Setup, Stage } from './stage.ts';
import { buildUnderground, clamp, ease } from './underground.ts';

export const SHOTS2: Record<string, Shot> = {
  'abbey-wood': { s: 84, see: [] }, 'plumstead-open': { s: 520, see: [] }, 'plumstead-ramp': { s: 930, see: [] }, 'plumstead-portal': { s: 1035, see: [] }, 'elizabeth-tunnel': { s: 1190, see: [] },
  'elizabeth-station': { s: 1650, see: [] }, 'elizabeth-exit': { s: 2095, see: [] }, 'elizabeth-daylight': { s: 2160, see: [] },
};
/** Lower and closer in the tunnel, wider as speed builds, level on the platform. */
function look(s: number, speed: number, aspect: number, reduced: boolean): Look {
  const narrow = aspect < 1, rush = clamp((speed - SPEED_MIN) / (SPEED_MAX - SPEED_MIN)), under = ease(s, S2.portal - 50, S2.portal + 10) * (1 - ease(s, S2.exit - 10, S2.exit + 40)), hall = ease(s, S2.platform - 20, S2.platform + 5) * (1 - ease(s, S2.platformEnd - 10, S2.platformEnd + 10)), open = 1 - ease(s, S2.start + 4, S2.start + 34);
  return { yaw: 0, pitch: -11 + 5 * under - 1.5 * hall + 7 * open, lift: -0.35 * under + 0.1 * hall - 0.3 * open, back: (narrow ? 4.6 : 3.3) + 0.3 * under + 1.2 * open, fov: narrow ? 76 : 63 + (reduced ? 0 : 7 * rush + 4 * under - 3 * hall) };
}
export const buildStage2 = (setup: Setup): Promise<Stage> => {
  let level: number[] = [], rails: ReturnType<typeof buildRails> | undefined;
  return buildUnderground(setup, {
    name: 'stage2', layout: LAYOUT2, course: buildCourse2, shots: SHOTS2, clock: [14 * 60 + 40, 14 * 60 + 55], title: 'The Elizabeth Line', intro: 'Christmas Eve, 14:40. Out of Abbey Wood, down the ramp at Plumstead and under Woolwich.', won: 'Back in the daylight', livery: '-crossline', look,
    prepare(d) { level = d.line.filter((_, i) => i % 3 === 1); d.line = d.line.map((v, i) => (i % 3 === 1 ? v + riseAt(d.start + ((i - 1) / 3) * d.step) : v)); }, // the runner's line climbs onto the platform
    build({ track, data, surfaces, building, kit }) {
      const railY = (s: number): number => { const f = Math.max(0, Math.min(level.length - 1.001, (s - data.start) / data.step)), i = Math.floor(f); return level[i]! + (level[i + 1]! - level[i]!) * (f - i); };
      const line = buildElizabeth(track, surfaces, setup.view.sun, building, kit, data.bridges as [number, number, number, string, string][], railY, data.outer as Outer); rails = buildRails(track, { toes: [[394, 1, 1]], side: data.side }, surfaces, S2.railsEnd, setup.q.quality, building, { third: [-1], bare: data.bare as number[], street: false, concreteTo: 1e9 }); line.group.add(rails.group); return line;
    },
    open: openings,
    skin: (o) => { const z = zoneAt(o.meet ?? (o.s0 + o.s1) / 2), set = z === 'tunnel' ? TUNNEL_PROPS : z === 'station' ? HALL_PROPS : null; if (!set || (o.kind !== 'low' && o.kind !== 'high' && o.kind !== 'block')) return undefined; const l = set[o.kind]; return l[o.id % l.length]; },
    inside: (s) => ease(s, S2.portal - 2, S2.portal + 14) * (1 - ease(s, S2.exit - 14, S2.exit + 2)), sunny: (s) => 1 - ease(s, S2.portal + 60, S2.portal + 90) * (1 - ease(s, S2.exit - 200, S2.exit - 160)), town: (s) => s < S2.portal + 40 || s > S2.exit - 260,
    space: (s) => { const hall = ease(s, S2.platform - 12, S2.platform + 4) * (1 - ease(s, S2.platformEnd - 4, S2.platformEnd + 12)), cut = 0.3 * ease(s, S2.ramp + 40, S2.portal); return { closed: Math.max(cut, ease(s, S2.portal - 6, S2.portal + 12) * (1 - 0.8 * ease(s, S2.exit - 12, S2.exit + 6))), hall, hard: s > S2.railsEnd, chase: follower.power.value / 26 * ease(s, 1270, 1480) }; },
    eye: 5.2, glow: 0.3, lampColor: 0xfff1dc, lampReach: 13,
    frame(run) {
      if (rails) { rails.group.visible = run.s < S2.railsEnd + 60; if (rails.group.visible) rails.update(run.s); }
      // the next train closes in behind through the last of the tunnel, and is left behind when the runner reaches the platform
      follower.power.value = 26 * ease(run.s, 1250, 1300) * (1 - ease(run.s, S2.platform - 30, S2.platform - 5)); follower.s.value = run.s - 55 + 38 * ease(run.s, 1270, 1480);
    },
  });
};
