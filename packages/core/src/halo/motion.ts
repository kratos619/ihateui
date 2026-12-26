// How the ring moves, and where each ring lies. Pure maths on seconds: no DOM, no clock.
import { ease } from '../vox/motion.js';
import { BANDS } from '../vox/options.js';
import { type HaloState, type Settings, SPILL } from './options.js';

const TAU = Math.PI * 2;
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Everything that moves, for one element. Read the fields after `step`. */
export class Motion {
  /** Clocks. They are added up, never multiplied, so a change of pace is not a jump. Random starts: two rings do not move as one. */
  t = Math.random() * 60;
  drive = Math.random() * 30;
  /** Of the soft rings that leave while speaking, 0 to 1. */
  pulse = Math.random();
  /** The hinge: the angle where the rings touch and the light pools. */
  head = 1.5;
  /** The voice, for the light and for the shape. */
  fast = 0;
  slow = 0;
  bands = new Float32Array(BANDS);
  /** State weights, 0 to 1. Together never more than 1; what is left is `idle`. */
  listening = 0;
  thinking = 0;
  speaking = 0;
  fade = 0;
  /** Only reduced motion moves this away from 1. */
  bright = 1;
  lean = 0;
  still = false;
  /** Nothing will change until something wakes the element. */
  done = false;
  private push = 0;
  // each weight follows a follower, so a change starts softly as well as ends softly
  private lead = { listening: 0, thinking: 0, speaking: 0, fade: 0 };

  /** `heard`: loudness after the knee. `raw`: the bands. `side`: where the voice comes from, -1 to 1. */
  step(dt: number, state: HaloState, heard: number, raw: ArrayLike<number>, side: number, speed: number, still: boolean): void {
    const { lead, bands } = this, on = state !== 'off', voiced = state === 'listening' || state === 'speaking';
    this.still = still;
    lead.fade = ease(lead.fade, on ? 1 : 0, dt, 0.07);
    this.fade = ease(this.fade, lead.fade, dt, 0.3, 0.2);
    const gone = !on && this.fade < 0.004;
    if (still) {
      // reduced motion: each state has one fixed shape, and the voice changes only how bright it is
      if (on) {
        for (const k of ['listening', 'thinking', 'speaking'] as const) this[k] = lead[k] = state === k ? 1 : 0;
        this.fast = this.slow = voiced ? 0.45 : 0;
        bands.fill(voiced ? 0.4 : 0);
      } // off keeps the last shape while it fades
      this.lean = this.push = 0;
      const glow = voiced ? 0.45 + 0.55 * heard : 1;
      this.bright = ease(this.bright, glow, dt, 0.3, 0.6);
      this.done = gone || (on && !voiced && this.fade > 0.996 && Math.abs(this.bright - glow) < 0.004);
      return;
    }
    this.bright = 1;
    for (const k of ['listening', 'thinking', 'speaking'] as const) {
      lead[k] = ease(lead[k], state === k ? 1 : 0, dt, 0.08);
      this[k] = ease(this[k], lead[k], dt, 0.3, 0.23);
    }
    this.fast = ease(this.fast, heard, dt, 0.11, 0.38);
    this.slow = ease(this.slow, heard, dt, 0.3, 0.85);
    for (let i = 0; i < BANDS; i++) bands[i] = ease(bands[i], raw[i], dt, 0.26, 0.8);

    const { slow, thinking } = this, pace = dt * speed;
    this.t += pace * (0.5 + 0.5 * Math.max(slow, thinking));
    this.drive += pace * (0.3 + 4.2 * slow + 0.5 * thinking);
    // it drifts, goes further with a voice, and while thinking runs like a bead on a hoop: quicker on the way down, slower over the top
    this.head -= pace * (TAU / 1.75) * mix(0.035 + 0.22 * slow, 1 - 0.42 * Math.sin(this.head + 1.57), thinking);
    this.pulse = (this.pulse + pace * 0.52) % 1;
    // a spring toward the side the voice comes from
    const to = voiced && slow > 0.05 ? side : 0, k = Math.abs(to) > Math.abs(this.lean) ? 5.2 : 3.2;
    this.push += (k * k * (to - this.lean) - 2 * 0.82 * k * this.push) * dt;
    this.lean += this.push * dt;
    this.done = gone;
  }
}

/** One frame's form. Lengths are shares of half the canvas. */
export interface Shape {
  radius: number;
  /** The radius before it was made to fit. */
  wanted: number;
  /** How far the rings fan apart from the hinge, how far they tilt, and half the ribbon's width. */
  fan: number;
  tilt: number;
  wide: number;
  /** Depth of the 2, 3, 4 and 6 lobed waves. */
  amp: [number, number, number, number];
}

export function shapeOf(m: Motion, o: Settings): Shape {
  const { listening, thinking, speaking, slow, fast, bands: b } = m, voice = listening + speaking;
  const idle = 1 - voice - thinking; // from the sum, not the largest: the largest has a corner, and a corner is a jump
  const mono = o.look === 'mono', silk = o.look === 'silk';
  const depth = voice * o.bend * (mono ? 1.95 : silk ? 1 : 1.12);
  const wide = o.open * (0.085 * idle + listening * (0.1 + 0.09 * slow) + thinking * 0.12 + speaking * (0.115 + 0.12 * slow));
  const amp: Shape['amp'] = [
    0.006 * idle + 0.014 * thinking + depth * (0.02 + 0.062 * (b[0] + b[1])),
    0.008 * thinking + depth * (0.008 + 0.045 * (b[2] + b[3])),
    depth * 0.022 * (b[4] + b[5]),
    depth * 0.009 * (b[6] + b[7]),
  ];
  const wanted =
    (0.86 / SPILL) * (0.93 + 0.07 * m.fade) *
    (1 + 0.012 * idle * Math.sin(m.t * 2.3) + (silk ? 0.07 : 0.12) * slow * voice + voice * 0.03 * fast + speaking * 0.04 * slow - 0.02 * thinking);
  const reach = 1 + 0.6 * (amp[0] + amp[1] + amp[2] + amp[3]) + (silk ? 1.1 * wide : 0);
  return {
    wanted,
    radius: Math.min(wanted, 0.8 / reach), // settings turned right up shrink to fit the canvas
    fan: o.open * (idle * 0.1 + listening * (0.11 + 0.1 * slow) + thinking * 0.13 + speaking * (0.13 + 0.13 * slow)),
    tilt: o.open * (idle * 0.16 + listening * (0.2 + 0.22 * slow) + thinking * 0.2 + speaking * (0.22 + 0.26 * slow)),
    wide,
    amp,
  };
}

const rnd = (i: number, k: number): number => {
  const x = Math.sin(i * 12.99 + k * 78.2) * 43758.5;
  return x - Math.floor(x);
};

/** Per ring: `M` takes a pixel back into the ring's own plane, `Z` holds the tilt and the ring's size, `C` its centre. */
export function ringsOf(m: Motion, o: Settings, shape: Shape, M: Float32Array, Z: Float32Array, C: Float32Array): void {
  const { t, drive, thinking } = m, { tilt, fan, radius } = shape, idle = 1 - m.listening - m.speaking - thinking;
  const mono = o.look === 'mono', silk = o.look === 'silk', x = Math.cos(m.head), y = Math.sin(m.head);
  for (let i = 0; i < o.rings; i++) {
    const u = o.rings > 1 ? i / (o.rings - 1) : 0;
    const less = mono || silk ? 0 : fan * (0.35 * u + 0.65 * u * u * u); // most rings stay together, one strays inside
    const lean = Math.max(0.03, silk ? tilt * 0.5 : mono ? tilt * 1.7 + (0.3 * thinking + 0.2 * idle) * o.open : tilt * (0.5 + 0.7 * rnd(i, 1)) + tilt * 0.15 * Math.sin(t * 0.5 + i * 1.7));
    const toward = mono ? (i * Math.PI) / o.rings + t * 0.12 + drive * 0.09 : i * 2.4 + (i % 2 ? 1 : -1) * (t * 0.07 + drive * 0.13 * (0.6 + 0.6 * rnd(i, 2)));
    // the ring's axis, then two directions that lie in its plane
    const nx = Math.sin(lean) * Math.cos(toward), ny = Math.sin(lean) * Math.sin(toward), nz = Math.cos(lean), l = Math.hypot(nx, nz);
    const ux = nz / l, uz = -nx / l, vx = ny * uz, vy = nz * ux - nx * uz, vz = -ny * ux;
    M.set([1 / ux, -vx / (ux * vy), 0, 1 / vy], i * 4);
    Z.set([uz, vz, 1 - less], i * 3);
    C.set([x * less * radius, y * less * radius], i * 2);
  }
}
