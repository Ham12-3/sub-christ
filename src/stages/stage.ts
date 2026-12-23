// What the game loop needs from a stage. Everything about one place on the map lives behind this.
import type { PerspectiveCamera } from 'three/webgpu';
import type { Space } from '../audio/sound.ts';
import type { Rig } from '../camera/rig.ts';
import type { Shot } from '../camera/shots.ts';
import type { Course } from '../core/course.ts';
import type { Layout } from '../core/layout.ts';
import type { Run } from '../core/run.ts';
import type { View } from '../render/scene.ts';
import type { Params } from '../ui/params.ts';
import type { StageData } from '../world/data.ts';
import type { Track } from '../world/track.ts';

export interface Setup { q: Params; view: View; rig: Rig }
export interface Stage {
  layout: Layout; track: Track; data: Partial<StageData>; shots: Record<string, Shot>; course(seed: number): Course;
  /** Minutes after midnight at the start and the finish. */
  clock: [number, number]; title: string; intro: string; won: string;
  /** What the place sounds like at `s`. Left out: open air. */
  space?(s: number): Space;
  /** Height of the roofs a run may start on, when starting part way. */
  roofAt(s: number): number;
  /** Move everything for this frame, before the camera. */
  update(run: Run, course: Course, dt: number, time: number): void;
  /** Light and weather for this frame, after the camera. */
  light(run: Run, dt: number, camera: PerspectiveCamera): void;
  /** Draw every material once, so nothing is prepared mid-run. */
  warm(s: number, draw: () => void): void;
  /** Hold a running pose for a still picture. */
  pose(): void;
}
