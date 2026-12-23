/** Small seeded generator (mulberry32). Same seed, same run, on every machine. */
export class Rng {
  private a: number;
  constructor(seed: number) { this.a = (seed ^ 0x9e3779b9) >>> 0; }
  next(): number {
    this.a = (this.a + 0x6d2b79f5) >>> 0;
    let t = this.a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a: number, b: number): number { return a + (b - a) * this.next(); }
  chance(p: number): boolean { return this.next() < p; }
  pick<T>(items: readonly T[]): T {
    const v = items[Math.floor(this.next() * items.length)];
    if (v === undefined) throw new Error('pick from an empty list');
    return v;
  }
  /** Pick a key with probability proportional to its weight. */
  weighted<K extends string>(w: Partial<Record<K, number>>): K {
    const e = Object.entries(w) as [K, number][];
    let r = this.next() * e.reduce((n, [, x]) => n + x, 0);
    for (const [k, x] of e) if ((r -= x) < 0) return k;
    return e[e.length - 1]![0];
  }
}
