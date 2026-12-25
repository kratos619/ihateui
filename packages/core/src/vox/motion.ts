// How the light moves. Pure maths on seconds: no DOM, no clock.
import { clamp, ROW_AGE, ROWS, type VoxState } from './options.js';

/** Closes part of the gap each step; the same result at any frame rate. `up` and `down` are time constants in seconds. */
export const ease = (from: number, to: number, dt: number, up: number, down = up): number => from + (to - from) * (1 - Math.exp(-dt / (to > from ? up : down)));

/** Loudness to height: a quiet voice shows, a loud one does not shout. */
export const knee = (level: number): number => level * (1.45 - 0.55 * level) * 0.9;

/**
 * The thinking light after `swing` passes. Minimum-jerk travel (10t³ − 15t⁴ + 6t⁵): speed and push are both zero
 * at each turn, so it never knocks into the side. The sign of the speed is the direction.
 */
export function travel(swing: number): { place: number; speed: number } {
  const pass = Math.floor(swing), t = swing - pass, dir = pass % 2 ? -1 : 1, rest = t * (1 - t);
  return { place: dir * (2 * t * t * t * (10 - 15 * t + 6 * t * t) - 1) * 0.84, speed: rest ? dir * 16 * rest * rest : 0 };
}

const PASS = 1.25; // seconds the thinking light takes from side to side

/** Everything that moves, for one element. Read the fields after `step`. */
export class Motion {
  /** The voice for the crest, for the bloom, and thrown up as a hill. */
  fast = 0;
  slow = 0;
  hill = 0;
  drop = 0;
  /** State weights, 0 to 1. */
  think = 0;
  speak = 0;
  fade = 0;
  /** Only reduced motion moves this away from 1. */
  bright = 1;
  place = 0;
  speed = 0;
  /** Random starts, so two lights side by side do not move as one. */
  t = Math.random() * 40;
  flow = Math.random();
  /** Nothing will change until something wakes the element. */
  done = false;
  private swing = 0.5;
  private rest = 0;

  step(dt: number, state: VoxState, heard: number, still: boolean): void {
    const on = state !== 'off', thinking = state === 'thinking', voiced = state === 'listening' || state === 'speaking';
    this.fade = ease(this.fade, on ? 1 : 0, dt, 0.25, 0.2);
    if (still) {
      // reduced motion: each state has one fixed shape, and the voice changes only how bright it is
      const glow = voiced ? 0.35 + 0.65 * heard : 1;
      this.bright = ease(this.bright, glow, dt, 0.3, 0.6);
      this.think = thinking ? 1 : 0;
      this.speak = this.place = this.speed = this.drop = 0;
      if (on) this.fast = this.slow = this.hill = voiced ? 0.5 : 0.14; // off keeps the last shape while it fades
      this.done = !on ? this.fade < 0.004 : !voiced && this.fade > 0.996 && Math.abs(this.bright - glow) < 0.004;
      return;
    }
    this.bright = 1;
    this.t += dt;
    const breath = 0.5 + 0.5 * Math.sin(this.t * 1.15); // about 5.5 s
    this.rest = ease(this.rest, state === 'idle' ? 0.035 + 0.055 * breath : thinking ? 0.1 : 0.12 + 0.04 * breath, dt, 0.4);
    const want = on ? this.rest + (1 - this.rest) * heard : 0;
    this.fast = ease(this.fast, want, dt, 0.15, 0.46); // follows phrases, not every syllable
    this.slow = ease(this.slow, want, dt, 0.34, 0.9); // the bloom trails the crest, like an afterglow
    this.think = ease(this.think, thinking ? 1 : 0, dt, 0.28, 0.24);
    this.speak = ease(this.speak, state === 'speaking' ? 1 : 0, dt, 0.35);
    if (thinking) this.swing += dt / PASS;
    else if (this.think < 0.02) this.swing = 0.5; // always sets off from the centre
    const at = travel(this.swing);
    this.place = at.place;
    this.speed = at.speed;
    // the hill is thrown up quickly, then falls under gravity and lands with a small bounce
    if (want >= this.hill) {
      this.hill = ease(this.hill, want, dt, 0.07);
      this.drop = 0;
    } else {
      this.drop -= 5.2 * dt;
      this.hill += this.drop * dt;
      if (this.hill < want) {
        this.hill = want;
        this.drop = this.drop < -0.5 ? -this.drop * 0.17 : 0;
      }
    }
    this.flow = (this.flow - dt * (0.022 + 0.13 * this.slow + 0.03 * this.think)) % 1;
    this.done = !on && this.fade < 0.004;
  }
}

/** Ridge: the last second of the voice, read back once per line, each line a little older than the one in front. */
export class History {
  private past: number[][] = [];

  clear(): void {
    this.past.length = 0;
  }
  push(t: number, b: ArrayLike<number>, hill: number, place: number, think: number): void {
    const { past } = this;
    past.unshift([t, (b[0] + b[1]) / 2, (b[2] + b[3]) / 2, (b[4] + b[5]) / 2, (b[6] + b[7]) / 2, hill, place, think]);
    while (past.length > 2 && t - past[past.length - 1][0] > ROWS * ROW_AGE + 0.1) past.pop();
  }
  /** Four bands per line into `a`; height, thinking place and thinking weight into `b`. */
  read(t: number, a: Float32Array, b: Float32Array): void {
    const { past } = this;
    for (let i = 0, k = 0; i < ROWS; i++) {
      const at = t - i * ROW_AGE;
      while (k < past.length - 2 && past[k + 1][0] > at) k++;
      const p = past[k], q = past[k + 1] || p, f = p === q ? 0 : clamp((p[0] - at) / (p[0] - q[0] || 1));
      for (let n = 0; n < 7; n++) {
        const v = p[n + 1] + (q[n + 1] - p[n + 1]) * f;
        if (n < 4) a[i * 4 + n] = v;
        else b[i * 3 + n - 4] = v;
      }
    }
  }
}
