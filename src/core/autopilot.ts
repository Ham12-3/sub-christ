import type { Course } from './course.ts';
import type { Run } from './run.ts';

/** Plays the path the course was built around, using the same inputs as a person. For tests, perf runs and ?auto=1. */
export class Autopilot {
  private i = 0;
  constructor(private readonly course: Course) {}
  drive(run: Run): void {
    const p = this.course.path;
    while (this.i < p.length && p[this.i]!.s <= run.s) {
      const m = p[this.i++]!;
      if (run.s - m.s < 5) run.press(m.action);
    }
  }
}
