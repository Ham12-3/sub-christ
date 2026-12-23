// The runner: a real scanned-and-rigged person (Microsoft Rocketbox, MIT) built by tools/blender/runner.py, with recorded running and posed jumps, slides and falls.
// Clips are chosen from what the run is doing, cross-faded, and driven by the physics: the airborne pose follows vertical speed, not a clock.
import { AnimationMixer, FrontSide, Group, LoopOnce, LoopRepeat, MathUtils, Matrix4, MeshStandardNodeMaterial, PointLight, Quaternion, Vector3, type AnimationAction, type Bone, type Mesh, type MeshStandardMaterial, type SkinnedMesh } from 'three/webgpu';
import { mix, smoothstep, texture, vec3 } from 'three/tsl';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { GRAVITY, SPEED_MAX, SPEED_MIN, TRAIN_ROOF } from '../core/config.ts';
import type { Run } from '../core/run.ts';
import type { Track } from './track.ts';
import { buildTrolley } from './trolley.ts';

type Side = 'L' | 'R';
type State = 'sprint' | 'leap' | 'land' | 'slide' | 'rise' | 'trip' | 'fall' | 'stop' | 'idle';
const { clamp, lerp } = MathUtils, damp = (dt: number, rate: number) => 1 - Math.exp(-dt * rate);
const FPS = 30, LOOP = 16 / FPS; // the running loop: right foot down at frames 14 to 3, left foot down at frames 6 to 11
const TOE_OFF = { L: 11 / FPS, R: 3 / FPS }; // where the loop is when that foot leaves the ground
const LAND_TIME = 0.32, RISE_TIME = 0.4, TRIP_TIME = 0.7, LEAP_TIME = 0.667;
const X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0);

export class Runner {
  readonly group = new Group(); readonly trolley: Group;
  /** Keep running on the spot even though the run is standing still: for fixed camera shots. */
  forceRun = false;
  private readonly lean = new Group(); private readonly mixer: AnimationMixer; private readonly clips = new Map<string, AnimationAction>(); private readonly weight = new Map<string, number>();
  private readonly bone = new Map<string, Bone>(); private readonly restWorld = new Map<string, Quaternion>(); private readonly restLocal = new Map<string, Quaternion>();
  private state: State = 'sprint'; private side: Side = 'L'; private t = 0; private fade = 0.1; private phase = 0; private still = 0; private launch = 8;
  private lastRun: Run | null = null; private lastS = NaN; private lastY = 0; private lastX = 0; private wasGrounded = true; private wasSliding = false; private lastStumble = 1e9;
  private slope = 0; private roll = 0; private turn = 0; private look = 0; private drop = 0; private clock = 0;
  private trolleyGap = 16; private readonly amber: { emissiveIntensity: number }; private readonly glow = new PointLight(0xff8412, 0, 8, 1.8);
  private readonly tail: { p: Vector3; v: Vector3 }[] = Array.from({ length: 5 }, () => ({ p: new Vector3(), v: new Vector3() })); private readonly tailAxis: Vector3[] = []; private readonly packInverse = new Matrix4(); private settled = false;

  static async load(track: Track, url = 'models/runner.glb'): Promise<Runner> { return new Runner(track, await new GLTFLoader().loadAsync(url)); }

  private constructor(private readonly track: Track, gltf: GLTF) {
    const model = gltf.scene; model.rotation.y = Math.PI; this.lean.add(model); this.group.add(this.lean, this.glow);
    model.updateMatrixWorld(true);
    model.traverse((o) => {
      if ((o as Bone).isBone) { this.bone.set(o.name, o as Bone); this.restWorld.set(o.name, o.getWorldQuaternion(new Quaternion())); this.restLocal.set(o.name, o.quaternion.clone()); }
      const m = o as Mesh; if (!m.isMesh) return;
      m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
      const k = m.material as MeshStandardMaterial; k.envMapIntensity = 1; for (const t of [k.map, k.normalMap, k.roughnessMap]) if (t) t.anisotropy = 8;
      if (k.name === 'hair') { // the fuzz around the curls: blended over the scalp, with real hair colour right up to its edge
        const c = texture(k.map!), h = new MeshStandardNodeMaterial({ roughness: 0.9, side: FrontSide, transparent: true, depthWrite: false }); h.colorNode = mix(vec3(0.016, 0.0105, 0.008), c.rgb, smoothstep(0.5, 0.95, c.a)); h.opacityNode = c.a; m.material = h;
      }
      const s = m as SkinnedMesh; if (s.isSkinnedMesh) { const i = s.skeleton.bones.findIndex((b) => b.name === this.name('Spine2')); if (i >= 0) this.packInverse.copy(s.skeleton.boneInverses[i]!); }
    });
    for (let i = 0; i < 4; i++) { const b = this.bone.get(`scarf${i}`)!, next = this.bone.get(`scarf${i + 1}`); this.tailAxis.push(next ? next.position.clone().normalize() : new Vector3(0, 1, 0)); if (!next) this.tailAxis[i]!.copy(this.tailAxis[i - 1]!); void b; }
    this.mixer = new AnimationMixer(model);
    for (const c of gltf.animations) { c.tracks = c.tracks.filter((k) => !k.name.startsWith('scarf')); const a = this.mixer.clipAction(c); a.setLoop(c.name === 'sprint' ? LoopRepeat : LoopOnce, Infinity); a.clampWhenFinished = true; a.play(); a.timeScale = 0; a.setEffectiveWeight(0); this.clips.set(c.name, a); this.weight.set(c.name, 0); }
    this.weight.set('sprint', 1);
    const cart = buildTrolley(); this.trolley = cart.group; this.amber = cart.amber;
  }
  /** three.js drops the spaces from "Bip01 Spine2". */
  private name(b: string): string { return `Bip01_${b.replace(/ /g, '_')}`; }
  private clipName(s = this.state): string { return s === 'sprint' || s === 'fall' || s === 'stop' || s === 'idle' ? s : s + this.side; }
  private go(s: State, fade: number, side = this.side): void { this.state = s; this.side = side; this.t = 0; this.fade = fade; }
  private turnBone(name: string, axis: Vector3, angle: number): void { // about an axis given in the standing person's own space (x right-to-left, y up)
    const b = this.bone.get(name); if (!b) return;
    q1.setFromAxisAngle(v1.copy(axis).applyQuaternion(q2.copy(this.restWorld.get(name)!).invert()), angle); b.quaternion.multiply(q1);
  }

  private choose(run: Run, dt: number, moving: boolean): void {
    const st = run.status, push: Side = this.phase > TOE_OFF.R && this.phase < 12.5 / FPS ? 'L' : 'R', lead: Side = push === 'L' ? 'R' : 'L', sliding = run.slideLeft > 0 && run.grounded;
    this.t += dt;
    if (st === 'crashed') { if (this.state !== 'fall') { this.go('fall', 0.06); this.drop = 0; } return; }
    if (st === 'finished') { if (this.state !== 'stop' && this.state !== 'idle') this.go('stop', 0.18); else if (this.state === 'stop' && this.t > 1.3) this.go('idle', 0.3); return; }
    this.still = moving || this.forceRun ? 0 : this.still + dt;
    if (this.still > 0.06) { if (this.state !== 'idle') this.go('idle', 0.25); return; }
    if (this.state === 'idle' || this.state === 'stop' || this.state === 'fall') { this.go('sprint', 0.16); this.phase = TOE_OFF.R; }
    if (!run.grounded) {
      const jumped = run.vy > 3 && (this.wasGrounded || run.vy > this.launch + 0.5);
      if (jumped) { this.launch = Math.max(run.vy, 4); this.go('leap', 0.09, lead); } else if (this.wasGrounded || this.state !== 'leap') { this.launch = 0; this.go('leap', 0.16, lead); }
    } else if (sliding) { if (!this.wasSliding || this.state !== 'slide') { if (this.state !== 'slide') this.go('slide', 0.08, lead); } }
    else if (run.sinceStumble < this.lastStumble && run.sinceStumble < 0.2) this.go('trip', 0.08, lead);
    else if (this.state === 'slide') this.go('rise', 0.07);
    else if (this.state === 'leap') this.go('land', 0.06);
    else if ((this.state === 'land' && this.t > LAND_TIME) || (this.state === 'rise' && this.t > RISE_TIME) || (this.state === 'trip' && this.t > TRIP_TIME)) {
      this.phase = this.state === 'land' ? TOE_OFF[this.side] : TOE_OFF[this.side === 'L' ? 'R' : 'L']; this.go('sprint', 0.12); // carry on from the foot that just pushed off
    }
    this.wasGrounded = run.grounded; this.wasSliding = sliding; this.lastStumble = run.sinceStumble;
  }

  private pose(run: Run, dt: number): void {
    const rush = clamp((run.speed - SPEED_MIN) / (SPEED_MAX - SPEED_MIN), 0, 1), cur = this.clipName();
    this.phase = (this.phase + dt * lerp(1.22, 1.45, rush)) % LOOP;
    let sum = 0; const step = dt / Math.max(0.001, this.fade);
    for (const [k, w] of this.weight) { const n = k === cur ? Math.min(1, w + step) : Math.max(0, w - step); this.weight.set(k, n); sum += n; }
    let time = this.t;
    if (this.state === 'sprint') time = this.phase;
    else if (this.state === 'leap') { // rising: take-off to the top; falling: the top to reaching for the ground, timed to the likely landing speed
      const land = Math.max(5, Math.sqrt(2 * GRAVITY * Math.max(0.6, run.y >= TRAIN_ROOF - 0.2 ? run.y - TRAIN_ROOF + 0.4 : run.y)), this.launch);
      const u = run.vy > 0 && this.launch > 0 ? 0.5 * (1 - run.vy / this.launch) : 0.5 + 0.5 * Math.min(1, -run.vy / land); time = clamp(u, 0, 1) * LEAP_TIME;
    } else if (this.state === 'land') time = this.t * (1 + rush * 0.25); else if (this.state === 'idle') time = 0;
    const a = this.clips.get(cur)!; a.time = this.state === 'sprint' ? time : Math.min(time, a.getClip().duration - 0.0005); if (this.state !== 'sprint' && (this.weight.get('sprint') ?? 0) > 0) this.clips.get('sprint')!.time = this.phase;
    for (const [k, w] of this.weight) { const c = this.clips.get(k)!; c.enabled = w > 0; c.setEffectiveWeight(w / sum); }
    this.mixer.update(0);
  }

  update(run: Run, dt: number): void {
    const fresh = run !== this.lastRun; if (fresh) { this.lastRun = run; this.lastS = run.s; this.lastY = run.y; this.lastX = run.x; this.still = 0; this.wasGrounded = true; this.wasSliding = false; this.lastStumble = 1e9; this.go('sprint', 0.001); this.roll = this.turn = this.slope = this.look = 0; this.trolleyGap = 16; this.settled = false; }
    const ds = run.s - this.lastS, moving = ds > 0, side = dt > 0 ? (run.x - this.lastX) / dt : 0, climb = run.grounded && ds > 0.01 ? clamp((run.y - this.lastY) / ds, -0.2, 0.6) : 0;
    if (dt > 0) this.choose(run, dt, moving);
    this.lastS = run.s; this.lastY = run.y; this.lastX = run.x; this.clock += dt;
    this.pose(run, dt);

    // where the body is: on the track, except when thrown back by a crash or carried on by stopping at the end
    let along = 0, up = 0; const T = this.t;
    if (this.state === 'fall') { along = -0.5 * clamp(T / 0.05, 0, 1) - 1.0 * (1 - (1 - clamp((T - 0.1) / 0.5, 0, 1)) ** 2); const ground = run.y > TRAIN_ROOF - 0.5 ? TRAIN_ROOF : 0; this.drop = Math.max(ground - run.y, -0.5 * GRAVITY * T * T); up = this.drop; }
    else if (this.state === 'stop') along = 2.5 * (1 - (1 - clamp(T / 1.15, 0, 1)) ** 2); else if (this.state === 'idle' && run.status === 'finished') along = 2.5;
    const p = this.track.at(run.s + along, run.x, run.y + up); this.group.position.set(p.x, p.y, p.z); this.group.rotation.y = -p.heading;

    // leaning into a lane change: the feet go first, the body banks over them, chest and eyes turn towards the new lane
    const lively = run.status === 'running' ? 1 : 0, grip = damp(dt, 16);
    this.roll += (-run.leaning * (run.grounded ? 0.2 : 0.13) * lively - this.roll) * grip; this.turn += (-run.leaning * 0.24 * lively - this.turn) * grip; this.look += (-run.leaning * 0.34 * lively - this.look) * damp(dt, 10); this.slope += (climb - this.slope) * damp(dt, 12);
    this.lean.rotation.set(-this.slope * 0.22, this.turn, this.roll);
    const spine = this.name('Spine1'), head = this.name('Head'), neck = this.name('Neck');
    this.turnBone(spine, Y, -this.turn * 0.45); this.turnBone(neck, Y, this.look * 0.4); this.turnBone(head, Y, this.look * 0.5 + Math.sin(this.clock * 0.7) * 0.05);
    if (this.state === 'idle' || this.state === 'fall') { const b = Math.sin(this.clock * (this.state === 'fall' ? 5.2 : 2.1)); this.turnBone(spine, X, b * (this.state === 'fall' ? 0.03 : 0.014)); this.turnBone(head, X, -b * 0.012); }
    this.scarf(run, dt, side, moving || this.forceRun ? run.speed : 0);
    this.chase(run, dt);
  }

  /** The loose end of the scarf: five points in the runner's own space, pulled by gravity and the wind of running, kept off the backpack. */
  private scarf(run: Run, dt: number, side: number, speed: number): void {
    const root = this.bone.get('scarf0')!; this.group.updateMatrixWorld(true); m1.copy(this.group.matrixWorld).invert();
    v1.setFromMatrixPosition(root.matrixWorld).applyMatrix4(m1);
    const back = this.bone.get(this.name('Spine2'))!; m2.copy(m1).multiply(back.matrixWorld).multiply(this.packInverse); m3.copy(m2).invert(); // m2: standing pose to now
    const steps = this.settled ? Math.min(6, Math.max(1, Math.ceil(dt / 0.011))) : 90, h = this.settled ? Math.min(dt, 0.066) / steps : 0.011; if (!this.settled) this.tail.forEach((q, i) => { q.p.set(v1.x, v1.y - 0.03 * i, v1.z + 0.12 * i); q.v.set(0, 0, 0); });
    this.settled = true; const L = 0.134;
    if (h > 0) for (let n = 0; n < steps; n++) {
      const now = this.clock + n * h, gust = speed * 0.55;
      for (let i = 1; i < 5; i++) {
        const q = this.tail[i]!; v2.copy(q.p);
        const w = now * (9 + speed * 0.35) - i * 1.25; // ripples run down the cloth
        q.v.x += h * (Math.sin(w) * gust * 0.75 + Math.sin(now * 3.1 + i) * gust * 0.35 - side * 1.5); q.v.y += h * (-9.8 + speed * 0.33 + Math.sin(w * 1.3 + 0.8) * gust * 1.1 - run.vy * 1.6); q.v.z += h * speed * 1.7;
        q.v.multiplyScalar(Math.exp(-h * 5)); q.p.addScaledVector(q.v, h);
        const a = i === 1 ? v1 : this.tail[i - 1]!.p; q.p.sub(a).setLength(L).add(a);
        v3.copy(q.p).applyMatrix4(m3); // backpack, in the standing pose: 0.30 wide, top at 1.46, back face at -0.33
        if (Math.abs(v3.x) < 0.17 && v3.y < 1.475 && v3.y > 1 && v3.z < -0.05 && v3.z > -0.36) { if (1.475 - v3.y < v3.z + 0.36) v3.y = 1.475; else v3.z = -0.36; q.p.copy(v3.applyMatrix4(m2)); }
        if (q.p.y < 0.03) q.p.y = 0.03;
        const top = v1.y + 0.02 - i * 0.012; if (q.p.y > top) q.p.y = top; // wind lifts it level with the shoulders, never above
        q.v.copy(q.p).sub(v2).multiplyScalar(1 / h).clampLength(0, 9);
      }
      this.tail[0]!.p.copy(v1);
    }
    this.group.getWorldQuaternion(q4); root.parent!.getWorldQuaternion(q3);
    for (let i = 0; i < 4; i++) {
      const b = this.bone.get(`scarf${i}`)!, rest = this.restLocal.get(`scarf${i}`)!, a = i ? this.tail[i]!.p : v1;
      v2.copy(this.tail[i + 1]!.p).sub(a).normalize().applyQuaternion(q4).applyQuaternion(q2.copy(q3).invert()); v3.copy(this.tailAxis[i]!).applyQuaternion(rest);
      b.quaternion.setFromUnitVectors(v3, v2).multiply(rest); q3.multiply(b.quaternion);
    }
  }

  /** The runaway trolley rolls up close after a stumble and drops back when the danger has passed. */
  private chase(run: Run, dt: number): void {
    const target = run.status === 'crashed' ? 4.8 : run.chased ? 4.6 : 16;
    this.trolleyGap += (target - this.trolleyGap) * damp(dt, run.chased || run.status === 'crashed' ? 5 : 1.2); this.trolley.visible = this.trolleyGap < 13;
    const q = this.track.at(run.s - this.trolleyGap, run.x * 0.9, 0), jolt = run.status === 'running' ? 1 : 0; this.trolley.position.set(q.x, q.y + Math.abs(Math.sin(run.s * 1.7)) * 0.008 * jolt, q.z); this.trolley.rotation.set(Math.sin(run.s * 2.1) * 0.004 * jolt, -q.heading, Math.sin(run.s * 1.3) * 0.006 * jolt, 'YXZ');
    const pulse = 0.5 + 0.5 * Math.sin(run.time * Math.PI * 2 * 1.4); // 1.4 pulses a second, under the 3 a second safety limit
    this.amber.emissiveIntensity = 1.2 + 7 * pulse; this.glow.position.set(0, 1.5, this.trolleyGap - 1.6); this.glow.intensity = this.trolley.visible ? (3 + 16 * pulse) * clamp((13 - this.trolleyGap) / 5, 0, 1) : 0;
  }
}
const v1 = new Vector3(), v2 = new Vector3(), v3 = new Vector3(), q1 = new Quaternion(), q2 = new Quaternion(), q3 = new Quaternion(), q4 = new Quaternion(), m1 = new Matrix4(), m2 = new Matrix4(), m3 = new Matrix4();
