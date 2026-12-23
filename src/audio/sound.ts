// Every sound is made here from noise and tones: nothing is recorded or downloaded. Outdoors is wide and airy; underground the wind drops to a roar and everything rings off the walls.
import { oncomingFront, type Course } from '../core/course.ts';
import type { Run } from '../core/run.ts';

export interface Space {
  /** 0 under the sky, 1 fully enclosed. */
  closed: number;
  /** 0 a bare tunnel, 1 a wide station. */
  hall: number;
  /** Underfoot: loose stone or a hard floor. */
  hard: boolean;
  /** How close the train behind is, 0 to 1. */
  chase: number;
}
export const OUTSIDE: Space = { closed: 0, hall: 0, hard: false, chase: 0 };

export class Sound {
  private c?: AudioContext; private noise!: AudioBuffer; private out!: GainNode; private wet!: GainNode; private bus!: GainNode;
  private wind!: BiquadFilterNode; private windGain!: GainNode; private roar!: GainNode; private city!: GainNode; private rumble!: GainNode; private hum!: GainNode; private step = 0; private foot = 1; private scrape?: GainNode;
  on = localStorage.getItem('sound') !== 'off';

  toggle(): boolean { this.on = !this.on; localStorage.setItem('sound', this.on ? 'on' : 'off'); if (this.c) this.out.gain.setTargetAtTime(this.on ? 0.8 : 0, this.c.currentTime, 0.05); return this.on; }
  /** Browsers only allow sound after a click or a key, so this is called when a run begins. */
  begin(): void {
    if (this.c) { void this.c.resume(); return; }
    let c: AudioContext; try { c = new AudioContext(); } catch { return; } this.c = c; const rate = c.sampleRate;
    this.noise = c.createBuffer(1, rate * 3, rate); { const d = this.noise.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b = 0.97 * b + 0.03 * w; d[i] = w * 0.35 + b * 3; } }
    const squash = c.createDynamicsCompressor(); this.out = c.createGain(); this.out.gain.value = this.on ? 0.8 : 0; this.out.connect(squash).connect(c.destination); this.bus = c.createGain(); this.bus.connect(this.out);
    const ring = c.createConvolver(), ir = c.createBuffer(2, Math.floor(rate * 2.6), rate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); let low = 0; for (let i = 0; i < d.length; i++) { const t = i / rate; low += (Math.random() * 2 - 1 - low) * Math.max(0.05, 0.5 * Math.exp(-t * 1.6)); d[i] = low * Math.exp(-t * 2.4) * (t < 0.012 ? 0 : 1) + (i % Math.floor(rate * (0.021 + k * 0.004)) === 0 && t < 0.2 ? 0.35 * Math.exp(-t * 14) : 0); } } ring.buffer = ir;
    this.wet = c.createGain(); this.wet.gain.value = 0; this.bus.connect(ring).connect(this.wet).connect(this.out);
    const loop = (type: BiquadFilterType, f: number, q: number, to: AudioNode): [BiquadFilterNode, GainNode] => { const s = c.createBufferSource(); s.buffer = this.noise; s.loop = true; const l = c.createBiquadFilter(); l.type = type; l.frequency.value = f; l.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(l).connect(g).connect(to); s.start(0, Math.random() * 2); return [l, g]; };
    [this.wind, this.windGain] = loop('lowpass', 900, 0.4, this.out); [, this.roar] = loop('bandpass', 128, 2.2, this.out); [, this.city] = loop('bandpass', 420, 0.5, this.out); [, this.rumble] = loop('lowpass', 105, 1.2, this.bus);
    this.hum = c.createGain(); this.hum.gain.value = 0; this.hum.connect(this.out); for (const [f, a] of [[50, 0.5], [100, 1], [150, 0.25], [300, 0.12]] as const) { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f; g.gain.value = a; o.connect(g).connect(this.hum); o.start(); }
  }
  private burst(type: BiquadFilterType, f: number, q: number, level: number, length: number, delay = 0, slide = 1): void {
    const c = this.c!, t = c.currentTime + delay, s = c.createBufferSource(), l = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; l.type = type; l.frequency.setValueAtTime(f, t); l.frequency.exponentialRampToValueAtTime(Math.max(30, f * slide), t + length); l.Q.value = q; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + Math.min(0.004, length / 4)); g.gain.exponentialRampToValueAtTime(0.0008, t + length); s.connect(l).connect(g).connect(this.bus); s.start(t, Math.random() * 2.5, length + 0.02);
  }
  private tone(f: number, level: number, length: number, delay = 0): void { const c = this.c!, t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain(); o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0006, t + length); o.connect(g).connect(this.bus); o.start(t); o.stop(t + length + 0.02); }
  private footfall(hard: boolean, weight: number): void {
    const v = (0.75 + Math.random() * 0.4) * weight; this.foot = -this.foot; this.burst('lowpass', 170 + Math.random() * 40, 1, 0.34 * v, 0.07);
    if (hard) { this.burst('bandpass', 1150 + this.foot * 90 + Math.random() * 200, 1.4, 0.16 * v, 0.035); this.burst('highpass', 3200, 0.7, 0.035 * v, 0.02, 0.018); }
    else for (let i = 0; i < 6; i++) this.burst('bandpass', 1500 + Math.random() * 3200, 1.8, (0.05 + Math.random() * 0.09) * v, 0.018 + Math.random() * 0.03, Math.random() * 0.075);
  }
  private readonly warned = new Set<number>(); private clock = 0;
  /** Two notes, high then low, as on British trains: reedy, and falling a little as it comes. */
  private horn(): void {
    const c = this.c!; for (const [f, delay, length] of [[415, 0, 0.42], [329, 0.4, 0.75]] as const) { const t = c.currentTime + delay, g = c.createGain(), l = c.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = 2300; l.Q.value = 0.8; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.2, t + 0.03); g.gain.setValueAtTime(0.2, t + length - 0.1); g.gain.exponentialRampToValueAtTime(0.0008, t + length); l.connect(g).connect(this.bus);
      for (const k of [1, 1.006, 2.01]) { const o = c.createOscillator(), a = c.createGain(); o.type = k > 2 ? 'square' : 'sawtooth'; o.frequency.setValueAtTime(f * k, t); o.frequency.linearRampToValueAtTime(f * k * 0.985, t + length); a.gain.value = k > 2 ? 0.12 : 0.5; o.connect(a).connect(l); o.start(t); o.stop(t + length + 0.02); } }
  }
  /** Called every drawn frame. */
  frame(run: Run, course: Course, space: Space, dt: number, running: boolean): void {
    const c = this.c; if (!c) return; const t = c.currentTime, glide = (p: AudioParam, v: number, time = 0.12) => p.setTargetAtTime(v, t, time), k = space.closed, fast = running ? Math.min(1, run.speed / 28) : 0;
    glide(this.wet.gain, 0.05 + k * (0.9 + 0.5 * space.hall), 0.2); glide(this.wind.frequency, 1100 - 760 * k + 300 * fast * (1 - k), 0.25); glide(this.windGain.gain, (0.035 + 0.075 * fast) * (1 - 0.35 * k)); glide(this.roar.gain, k * (1 - 0.6 * space.hall) * (0.35 + 1.1 * fast), 0.3); glide(this.city.gain, 0.03 * (1 - k), 0.3); glide(this.hum.gain, 0.006 * k + 0.008 * k * space.hall, 0.4);
    let near = 0; for (const o of course.obstacles) if (o.kind === 'train' || o.kind === 'oncoming') { const at = o.meet === undefined ? o.s0 : oncomingFront(o.meet, run.s), d = at > run.s ? at - run.s : Math.max(0, run.s - at - (o.s1 - o.s0)); near = Math.max(near, (o.kind === 'oncoming' ? 1 : 0.22) / (1 + d / 11)); } glide(this.rumble.gain, running ? Math.min(2.4, near * 1.5 + space.chase * 1.8) * (1 + k * 0.5) : 0, 0.09);
    if (run.time < this.clock) this.warned.clear(); this.clock = run.time;
    if (running) for (const o of course.obstacles) if (o.meet !== undefined) { // the driver sounds the horn at someone on the line; then the train goes by
      const left = (o.meet - run.s) / Math.max(1, run.speed), id = o.id * 2;
      if (left < 2.6 && left > 0.8 && o.lane === run.lane && !this.warned.has(id)) { this.warned.add(id); this.horn(); }
      if (left <= 0 && left > -0.5 && !this.warned.has(id + 1)) { this.warned.add(id + 1); this.burst('bandpass', 520, 0.6, 0.55, 1.1, 0, 0.45); this.burst('lowpass', 150, 0.9, 0.9, 1.3, 0, 0.6); for (let i = 0; i < 4; i++) this.burst('lowpass', 210, 1.4, 0.5, 0.09, 0.12 + i * 0.2); }
    }
    if (!running) { if (this.scrape) { this.scrape = undefined; } return; }
    if (run.grounded && run.slideLeft <= 0) { this.step += dt / Math.max(0.235, 0.36 - 0.0052 * run.speed); if (this.step >= 1) { this.step %= 1; this.footfall(space.hard, 1); } }
    for (const e of run.events) {
      if (e === 'bell') { const f = 2093 * (1 + (run.bells % 5) * 0.06); this.tone(f, 0.05, 0.5); this.tone(f * 2.76, 0.022, 0.28); this.tone(f * 5.4, 0.01, 0.12); }
      else if (e === 'jump') this.burst('bandpass', 700, 0.8, 0.12, 0.16, 0, 1.8); else if (e === 'land') this.footfall(space.hard, 2); else if (e === 'slide') { this.burst('bandpass', space.hard ? 900 : 2200, 0.7, 0.2, 0.55, 0, 0.6); } else if (e === 'lane') this.burst('bandpass', 520, 0.9, 0.05, 0.12, 0, 1.5);
      else if (e === 'crash') { this.burst('lowpass', 240, 0.8, 1.1, 0.5, 0, 0.35); this.burst('bandpass', 1700, 0.8, 0.4, 0.22); for (const f of [311, 477, 803]) this.tone(f, 0.05, 0.7); } else if (e === 'stumble') { this.burst('lowpass', 300, 1, 0.6, 0.2); this.burst('bandpass', 1300, 1, 0.2, 0.12); }
      else if (e === 'finish') [523, 659, 784, 1047].forEach((f, i) => { this.tone(f * 2, 0.06, 1.3, i * 0.13); this.tone(f * 5.52, 0.012, 0.6, i * 0.13); }); else if (e === 'shield') this.burst('highpass', 1800, 0.7, 0.4, 0.16);
    }
  }
}
