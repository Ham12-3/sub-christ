// One run: input, movement, collisions, pick-ups and score. No drawing, no clock, no randomness.
import {
  BODY_HALF_WIDTH, BOOTS_JUMP_SPEED, BOOTS_SECONDS, COYOTE_SECONDS, FAST_DROP, GRAVITY, HIT_FORGIVENESS, INPUT_BUFFER_SECONDS,
  JUMP_SPEED, LANE_CHANGE_SECONDS, LANES, MAGNET_SECONDS, SLIDE_HEIGHT, SLIDE_SECONDS, STAND_HEIGHT, STEP, STEP_UP,
  STUMBLE_WINDOW_SECONDS, TRAIN_HALF_WIDTH,
} from './config.ts';
import { across, paceAt, SURFACE, type Layout } from './layout.ts';
import { oncomingFront, type Action, type Course, type Item, type Obstacle } from './course.ts';

export type GameEvent = 'jump' | 'land' | 'slide' | 'lane' | 'bell' | 'pie' | 'parcel' | 'power' | 'stumble' | 'shield' | 'crash' | 'finish';
export type Status = 'running' | 'crashed' | 'finished';

export class Run {
  s: number;
  time = 0;
  lane = 1; // the lane being aimed for
  x = 0; // metres right of the centre line
  y = 0; // feet above the rails
  vy = 0;
  grounded = true;
  slideLeft = 0;
  status: Status = 'running';
  bells = 0; pies = 0; parcels = 0;
  bonus = 0;
  magnetLeft = 0; bootsLeft = 0; shield = false;
  sinceStumble = 1e9;
  crashedInto: Obstacle | null = null;
  god = false;
  readonly taken = new Set<number>();
  events: GameEvent[] = [];

  readonly layout: Layout;
  private u = 1; private fromU = 1; private laneT = 1; private fromLane = 1; // u: place across the lanes, 0 left to 2 right
  private buffered: Action | null = null; private bufferLeft = 0;
  private airTime = 0; private jumped = false;
  private safeUntil = -1e9; // after a shield or a stumble, distance before another hit counts
  private next = 0; private live: Obstacle[] = []; private nextItem = 0;

  constructor(readonly course: Course, startS?: number) { this.layout = course.layout ?? SURFACE; this.s = startS ?? this.layout.start; }

  /** Stand in a lane at once, without running there. */
  stand(lane: number): void { this.lane = this.u = this.fromU = lane; this.laneT = 1; this.x = this.laneX(lane); }
  private laneX(lane: number): number { return across(this.layout, lane, this.s); }

  get speed(): number { return paceAt(this.layout, this.s); }
  get score(): number { return Math.floor(this.s - this.layout.start) + this.bells * 5 + this.bonus; }
  get height(): number { return this.slideLeft > 0 ? SLIDE_HEIGHT : STAND_HEIGHT; }
  get leaning(): number { return this.laneT < 1 ? Math.sign(this.lane - this.fromU) * Math.sin(this.laneT * Math.PI) : 0; }
  get chased(): boolean { return this.sinceStumble < STUMBLE_WINDOW_SECONDS; }

  press(a: Action): void { this.buffered = a; this.bufferLeft = INPUT_BUFFER_SECONDS; if (this.status === 'running') this.tryInput(); }

  private tryInput(): void {
    const a = this.buffered;
    if (!a) return;
    if (a === 'left' || a === 'right') {
      const to = this.lane + (a === 'left' ? -1 : 1);
      if (to < 0 || to >= LANES) { this.buffered = null; return; }
      if (this.laneT < 0.5) return; // wait in the buffer until the current change is half done
      this.fromLane = this.lane; this.fromU = this.u; this.lane = to; this.laneT = 0; this.events.push('lane');
    } else if (a === 'jump') {
      if (!this.grounded && (this.jumped || this.airTime > COYOTE_SECONDS)) return;
      this.vy = this.bootsLeft > 0 ? BOOTS_JUMP_SPEED : JUMP_SPEED;
      this.grounded = false; this.jumped = true; this.slideLeft = 0; this.events.push('jump');
    } else {
      if (!this.grounded) this.vy = Math.min(this.vy, FAST_DROP);
      this.slideLeft = SLIDE_SECONDS; this.events.push('slide');
    }
    this.buffered = null;
  }

  step(dt = STEP): void {
    if (this.status !== 'running') return;
    this.time += dt; this.sinceStumble += dt;
    this.magnetLeft = Math.max(0, this.magnetLeft - dt); this.bootsLeft = Math.max(0, this.bootsLeft - dt);
    if (this.buffered) { this.tryInput(); if ((this.bufferLeft -= dt) <= 0) this.buffered = null; }

    this.s += this.speed * dt;
    if (this.laneT < 1) {
      this.laneT = Math.min(1, this.laneT + dt / LANE_CHANGE_SECONDS);
      const e = this.laneT * this.laneT * (3 - 2 * this.laneT);
      this.u = this.fromU + (this.lane - this.fromU) * e;
    }
    this.x = this.laneX(this.u);
    if (this.slideLeft > 0 && this.grounded) this.slideLeft = Math.max(0, this.slideLeft - dt);

    const all = this.course.obstacles;
    while (this.next < all.length && (all[this.next]!.meet ?? all[this.next]!.s0) < this.s + 4) this.live.push(all[this.next++]!);
    this.live = this.live.filter((o) => this.back(o) > this.s - 3);

    const wasY = this.y, floor = this.floor();
    if (this.grounded) {
      if (floor < this.y - STEP_UP) { this.grounded = false; this.jumped = false; this.airTime = 0; this.vy = 0; } else this.y = floor;
    }
    if (!this.grounded) {
      this.airTime += dt; this.vy -= GRAVITY * dt; this.y += this.vy * dt;
      if (this.vy <= 0 && this.y <= floor) { this.y = floor; this.vy = 0; this.grounded = true; this.jumped = false; this.events.push('land'); }
    }
    if (this.s > this.safeUntil && !this.god) this.collide(wasY);
    this.collect();
    if (this.s >= this.layout.finish && this.status === 'running') { this.status = 'finished'; this.bonus += 1000; this.events.push('finish'); }
  }

  private front(o: Obstacle): number { return o.meet === undefined ? o.s0 : oncomingFront(o.meet, this.s); }
  private back(o: Obstacle): number { return o.meet === undefined ? o.s1 : this.front(o) + (o.s1 - o.s0); }
  private beside(o: Obstacle): number { return Math.abs(this.x - this.laneX(o.lane)) - ((o.kind === 'train' || o.kind === 'oncoming' ? TRAIN_HALF_WIDTH : Math.min(1.3, this.layout.width(this.s) * 0.47)) + BODY_HALF_WIDTH - HIT_FORGIVENESS); }

  /** Highest surface under the feet that can be stood on from here. */
  private floor(): number {
    let f = 0;
    for (const o of this.live) {
      if (this.beside(o) > 0 || this.s < this.front(o) || this.s > this.back(o)) continue;
      if (o.kind === 'ramp') { const h = o.y1 * Math.min(1, (this.s - o.s0) / (o.s1 - o.s0)); if (h <= this.y + STEP_UP + 0.2) f = Math.max(f, h); }
      else if ((o.kind === 'train' || o.kind === 'oncoming') && this.y >= o.y1 - STEP_UP) f = Math.max(f, o.y1);
    }
    return f;
  }

  private collide(wasY: number): void {
    for (const o of this.live) {
      if (this.beside(o) > 0) continue;
      if (this.s < this.front(o) + HIT_FORGIVENESS || this.s > this.back(o) - HIT_FORGIVENESS) continue;
      const top = o.kind === 'ramp' ? o.y1 * ((this.s - o.s0) / (o.s1 - o.s0)) : o.y1;
      const lift = o.kind === 'train' || o.kind === 'oncoming' || o.kind === 'ramp' ? STEP_UP + 0.02 : HIT_FORGIVENESS;
      if (Math.max(this.y, wasY) >= top - lift || this.y + this.height <= o.y0 + HIT_FORGIVENESS) continue;
      this.hit(o);
      return;
    }
  }

  private hit(o: Obstacle): void {
    // Hitting a face square on ends the run. Brushing a side, or clipping a corner late in a lane change, is a stumble.
    const depth = this.s - this.front(o);
    const alongside = this.laneT < 1 && this.lane === o.lane && depth > this.speed * STEP * 3 + HIT_FORGIVENESS;
    const clipped = this.laneT < 1 && this.beside(o) > -0.7;
    if (!alongside && !clipped) {
      if (this.shield) { this.shield = false; this.safeUntil = Math.max(this.back(o), this.s) + 2; this.events.push('shield'); return; }
      return this.end(o);
    }
    if (this.chased) return this.end(o);
    this.sinceStumble = 0; this.events.push('stumble');
    if (alongside) { const back = this.fromLane; this.fromLane = this.lane; this.fromU = this.u; this.lane = back; this.laneT = 0.35; }
    else this.safeUntil = this.s + 3;
  }
  private end(o: Obstacle): void { this.status = 'crashed'; this.crashedInto = o; this.events.push('crash'); }

  private collect(): void {
    const list = this.course.items, reach = this.magnetLeft > 0 ? 14 : 0;
    while (this.nextItem < list.length && list[this.nextItem]!.s < this.s - 3) this.nextItem++;
    for (let i = this.nextItem; i < list.length && list[i]!.s < this.s + 1 + reach; i++) {
      const it = list[i]!;
      if (this.taken.has(it.id)) continue;
      const near = Math.abs(it.s - this.s) < 0.9 && Math.abs(this.laneX(it.lane) - this.x) < Math.min(1.3, this.layout.width(this.s) * 0.6) && it.y > this.y - 0.5 && it.y < this.y + this.height + 0.6;
      if (near || (reach && it.kind === 'bell')) this.take(it);
    }
  }
  private take(it: Item): void {
    this.taken.add(it.id);
    if (it.kind === 'bell') { this.bells++; this.events.push('bell'); }
    else if (it.kind === 'pie') { this.pies++; this.bonus += 100; this.events.push('pie'); }
    else if (it.kind === 'parcel') { this.parcels++; this.bonus += 500; this.events.push('parcel'); }
    else {
      if (it.kind === 'magnet') this.magnetLeft = MAGNET_SECONDS; else if (it.kind === 'boots') this.bootsLeft = BOOTS_SECONDS; else this.shield = true;
      this.events.push('power');
    }
  }
}
