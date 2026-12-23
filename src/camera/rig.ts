import { MathUtils, PerspectiveCamera } from 'three/webgpu';
import { FINISH_S, SPEED_MAX, SPEED_MIN, START_S } from '../core/config.ts';
import type { Run } from '../core/run.ts';
import type { Track } from '../world/track.ts';

const { degToRad, radToDeg, lerp, smoothstep, clamp } = MathUtils;
/** Rises to 1 between a and b, falls back to 0 between c and d. */
const window4 = (s: number, a: number, b: number, c: number, d: number) => smoothstep(s, a, b) * (1 - smoothstep(s, c, d));

/** The Hungerford Bridge camera turn, decided by the project owner on 22 December 2026. */
export const BRIDGE_TURN = { from: 2156, held: 2196, until: 2440, back: 2492 };
export const bridgeYaw = (aspect: number, reduced: boolean): number => (reduced ? -20 : aspect < 1 ? -65 : -40);

export interface Look { yaw: number; pitch: number; lift: number; back: number; fov: number }

export function lookAt(s: number, speed: number, aspect: number, reduced: boolean): Look {
  const narrow = aspect < 1, rush = clamp((speed - SPEED_MIN) / (SPEED_MAX - SPEED_MIN), 0, 1);
  const lift = 2 * Math.max(window4(s, 60, 110, 230, 290), 0.35 * window4(s, 1480, 1530, 1700, 1760));
  const turn = window4(s, BRIDGE_TURN.from, BRIDGE_TURN.held, BRIDGE_TURN.until, BRIDGE_TURN.back);
  // the run opens low and looking up, so the whole Shard is in frame, and is back to normal before the first obstacle
  const open = 1 - smoothstep(s, START_S + 6, START_S + 38);
  // past the last obstacle, rise over the terrace edge and turn a little, so the sunken square, Nelson's Column and the tree are all in frame
  const finish = smoothstep(s, FINISH_S - 45, FINISH_S - 12);
  // an upright phone sees very little to the sides, so it stands further back with a wider view
  const fov = narrow ? 76 : lerp(62, 70, reduced ? 0 : rush);
  return {
    yaw: bridgeYaw(aspect, reduced) * turn + (narrow ? -10 : 13) * finish,
    pitch: lerp(lerp(-13 - lift * 0.5, 7, open), narrow ? -5 : -4, turn) + (narrow ? 7 : 9.5) * finish,
    lift: lerp(lift - 0.7 * open, 1.7, turn) + 2.3 * finish, back: lerp((narrow ? 4.6 : 3.2) + lift * 0.9 + 2.8 * open, narrow ? 7.5 : 6.4, turn) + 1.7 * finish, fov,
  };
}

export class Rig {
  readonly camera = new PerspectiveCamera(62, 16 / 9, 0.25, 6000);
  reduced = false;
  /** How the camera moves along this stage. */
  look: typeof lookAt = lookAt;
  private x = 0; private y = 0;
  /** Jump straight to the runner instead of easing: at the start, after a restart, and in shots. */
  snap(run: Run): void { this.x = run.x; this.y = run.y; }

  update(track: Track, run: Run, dt: number, force?: Partial<Look>): void {
    this.x += (run.x - this.x) * (1 - Math.exp(-dt * 11));
    this.y += (run.y - this.y) * (1 - Math.exp(-dt * (run.y > this.y ? 7 : 9)));
    const c = this.camera, l = { ...this.look(run.s, run.speed, c.aspect, this.reduced), ...force };
    const p = track.at(run.s, this.x * 0.86, this.y), ahead = track.heading(run.s + 7);
    const h = p.heading + Math.atan2(Math.sin(ahead - p.heading), Math.cos(ahead - p.heading)) * 0.6 + degToRad(l.yaw);
    c.position.set(p.x - Math.sin(h) * l.back, p.y + 2.3 + l.lift, p.z + Math.cos(h) * l.back);
    c.rotation.set(degToRad(l.pitch), -h, 0, 'YXZ');
    if (Math.abs(c.fov - l.fov) > 0.01) { c.fov = l.fov; c.updateProjectionMatrix(); }
  }
  get halfWidth(): number { return radToDeg(Math.atan(Math.tan(degToRad(this.camera.fov / 2)) * this.camera.aspect)); }
}
