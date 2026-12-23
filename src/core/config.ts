// Every number that affects feel. Tune here.
export const STEP = 1 / 120;
export const LANES = 3;
export const LANE_WIDTH = 3.4;

export const START_S = -500;
export const FINISH_S = 3100;

export const SPEED_MIN = 11;
export const SPEED_MAX = 24;
export const SPEED_RAMP_SECONDS = 180;

export const GRAVITY = 25.5;
export const JUMP_SPEED = 8.6; // peak 1.45 m, 0.67 s in the air on the flat
export const BOOTS_JUMP_SPEED = 11.6;
export const FAST_DROP = -16; // pressing down in the air
export const SLIDE_SECONDS = 0.7;
export const LANE_CHANGE_SECONDS = 0.18;
export const INPUT_BUFFER_SECONDS = 0.15;
export const COYOTE_SECONDS = 0.1;

export const STAND_HEIGHT = 1.7;
export const SLIDE_HEIGHT = 0.8;
export const BODY_HALF_WIDTH = 0.3;
export const STEP_UP = 0.45; // feet this close to the top of something still land on it
export const HIT_FORGIVENESS = 0.15; // metres trimmed off obstacle faces, tops and undersides

export const STUMBLE_WINDOW_SECONDS = 5;
export const TRAIN_ROOF = 3.8;
export const TRAIN_HALF_WIDTH = 1.4;
export const RAMP_LENGTH = 9;

export const MAGNET_SECONDS = 10;
export const BOOTS_SECONDS = 10;
export const READING_SECONDS = 0.9; // spec: never less warning than this

const ACCEL = (SPEED_MAX - SPEED_MIN) / SPEED_RAMP_SECONDS;
/** Speed after running `d` metres. Same curve as speed rising steadily with time. */
export const speedAt = (d: number): number => Math.min(SPEED_MAX, Math.sqrt(SPEED_MIN ** 2 + 2 * ACCEL * Math.max(0, d)));
/** Distance run after `t` seconds. */
export function distanceAt(t: number): number {
  const r = Math.min(t, SPEED_RAMP_SECONDS);
  return SPEED_MIN * r + (ACCEL * r * r) / 2 + SPEED_MAX * Math.max(0, t - SPEED_RAMP_SECONDS);
}
