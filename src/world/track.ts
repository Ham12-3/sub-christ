import type { StageData } from './data.ts';

export interface Pose { x: number; y: number; z: number; heading: number }

/** The centre line of the middle lane. `s` in metres along it, `right` metres to the right, `up` metres above the rails. */
export class Track {
  readonly start: number; readonly end: number;
  private readonly p: number[]; private readonly step: number;
  constructor(d: Pick<StageData, 'line' | 'start' | 'step'>) { this.p = d.line; this.step = d.step; this.start = d.start; this.end = d.start + (d.line.length / 3 - 1) * d.step; }

  private point(i: number, k: number): number { const n = this.p.length / 3 - 1; return this.p[Math.min(n, Math.max(0, i)) * 3 + k]!; }
  /** Catmull-Rom, so the camera feels no corners at the 2 m samples. */
  private curve(s: number, k: number): number {
    const f = Math.min(this.end, Math.max(this.start, s)) - this.start, i = Math.floor(f / this.step), t = f / this.step - i;
    const a = this.point(i - 1, k), b = this.point(i, k), c = this.point(i + 1, k), d = this.point(i + 2, k);
    return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
  }
  heading(s: number): number {
    const a = Math.max(this.start, s - 1.5), b = Math.min(this.end, s + 1.5);
    return Math.atan2(this.curve(b, 0) - this.curve(a, 0), -(this.curve(b, 2) - this.curve(a, 2)));
  }
  at(s: number, right = 0, up = 0): Pose {
    const h = this.heading(s);
    return { x: this.curve(s, 0) + Math.cos(h) * right, y: this.curve(s, 1) + up, z: this.curve(s, 2) + Math.sin(h) * right, heading: h };
  }
}
/** Signed angle from one heading to another, -180 to 180 degrees, negative to the left. */
export const angleTo = (from: Pose, x: number, z: number): number => {
  const d = Math.atan2(x - from.x, -(z - from.z)) - from.heading;
  return (Math.atan2(Math.sin(d), Math.cos(d)) * 180) / Math.PI;
};
