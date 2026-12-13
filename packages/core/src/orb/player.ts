// Plays the pictures of one orb on its canvas: movement between states, the shared frame loop, theme and reduced motion.
import { clamp, draw, hash, MAX_POINTS, mix, points, STRIDE, type Picture } from './shapes.js';

/** What the player reads from the element. */
export interface Look extends Pick<Picture, 'variant' | 'state' | 'palette' | 'size'> {
  paused: boolean;
  level: number;
}

const { exp, floor, max, min, round, sqrt } = Math;
const NONE = new Float32Array(0);
const CHECK_MS = 500;
/** The voice is kept at this many samples a second, so it looks the same on every screen. */
const HZ = 60;

/* ---------- One loop, one observer and one timer for every orb on the page ---------- */

const players = new Map<Element, Player>();
let raf = 0, last = 0;
let timer: ReturnType<typeof setInterval> | undefined;
let observer: IntersectionObserver | undefined;
let calm: MediaQueryList | undefined;

function tick(now: number): void {
  const dt = last ? min(0.05, (now - last) / 1000) : 1 / 60;
  last = now;
  raf = 0;
  players.forEach((p) => p.moving && p.paint(dt));
  wake();
}
/** Keep the loop going only while some orb moves. */
function wake(): void {
  let any = false;
  players.forEach((p) => (any = any || p.moving));
  if (!any) last = 0;
  else if (!raf) raf = requestAnimationFrame(tick);
}
function open(): void {
  timer = setInterval(() => players.forEach((p) => p.visible && p.check()), CHECK_MS);
  if (typeof matchMedia !== 'undefined') {
    calm = matchMedia('(prefers-reduced-motion: reduce)');
    calm.onchange = () => {
      players.forEach((p) => p.paint(0));
      wake();
    };
  }
  if (typeof IntersectionObserver !== 'undefined') {
    observer = new IntersectionObserver((entries) => {
      for (const e of entries) {
        const p = players.get(e.target);
        if (!p) continue;
        p.visible = e.isIntersecting;
        if (p.visible) p.check();
      }
      wake();
    }, { rootMargin: '80px' });
  }
}
function close(): void {
  cancelAnimationFrame(raf);
  clearInterval(timer);
  if (calm) calm.onchange = null;
  if (observer) observer.disconnect();
  raf = last = 0;
  calm = observer = undefined;
}

/** Dark text means a light surface. */
let pixel: CanvasRenderingContext2D | null | undefined;
function isDark(colour: string): boolean {
  let rgb: ArrayLike<number> = (colour.match(/[\d.]+/g) || []).map(Number);
  if (colour.indexOf('rgb') !== 0) {
    // oklch(), lab(), color()...: paint one pixel and read it back
    if (!pixel) pixel = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    if (!pixel) return false;
    pixel.clearRect(0, 0, 1, 1);
    pixel.fillStyle = colour;
    pixel.fillRect(0, 0, 1, 1);
    rgb = pixel.getImageData(0, 0, 1, 1).data;
  }
  return rgb[0] * 0.3 + rgb[1] * 0.6 + rgb[2] * 0.1 < 128;
}

/** Which points are visible, in order around the centre. The first three are always the same ones, so they are left out. */
const around = (from: Float32Array, n: number): number[] => {
  const list: [number, number][] = [];
  for (let i = 3; i < n; i++) if (from[i * STRIDE + 3] > 0.02) list.push([i, Math.atan2(from[i * STRIDE + 1], from[i * STRIDE])]);
  return list.sort((a, b) => a[1] - b[1]).map((p) => p[0]);
};

// this frame: the orb's points, then the ones fading out
const frame = new Float32Array(MAX_POINTS * 2 * STRIDE);
/** Colours as text, with 64 steps of red, green and blue: building the text again for every dot is slow. */
const inks: Record<number, string> = {};
const step = (value: number): number => (clamp(value) * 255) & 252;

export class Player {
  visible = false;
  private look!: Look;
  private light = false;
  private px = 0;
  private time = 2 + players.size * 0.37; // several orbs on one page should not move in step
  /** The picture to show next: 0 the same one, 1 the same points in new colours, 2 a new one. */
  private next = 0;
  // points as shown, how far each still is from its place, and how fast that shrinks
  private shown = NONE;
  private off = NONE;
  private speed = NONE;
  private settling = false;
  private ghosts: Float32Array[] = [];
  private voice = new Float32Array(170);
  private loud = 0;
  private late = 0;

  constructor(private host: HTMLElement & Look, private canvas: HTMLCanvasElement, private pen: CanvasRenderingContext2D) {}

  get moving(): boolean {
    return this.visible && !this.look.paused && !(calm && calm.matches);
  }

  start(): void {
    if (!players.size) open();
    players.set(this.host, this);
    this.visible = !observer;
    if (observer) observer.observe(this.host);
    this.light = isDark(getComputedStyle(this.host).color);
    this.px = 0;
    this.update();
  }

  stop(): void {
    players.delete(this.host);
    if (observer) observer.unobserve(this.host);
    if (!players.size) close();
  }

  /** The element's attributes changed. */
  update(): void {
    const { variant, state, palette, size, paused } = this.host, was = this.look;
    this.look = { variant, state, palette, size, paused, level: 0 };
    if (was && (was.variant !== variant || was.state !== state)) this.next = 2;
    else if (was && was.palette !== palette) this.next = this.next || 1;
    if (!this.fit() && !this.moving) this.paint(0);
    wake();
  }

  /** Follow the page: its theme, and the pixel density of the screen it is on. */
  check(): void {
    const light = isDark(getComputedStyle(this.host).color);
    const changed = light !== this.light;
    this.light = light;
    if (changed) this.next = this.next || 1;
    if (!this.fit() && changed && !this.moving) this.paint(0);
  }

  /** Match the canvas to the size. Returns true if it had to change, which also redraws. */
  private fit(): boolean {
    const { size } = this.look, style = this.canvas.style;
    const px = round(size * min(3, devicePixelRatio || 1));
    if (px === this.px && style.width === size + 'px') return false;
    style.width = style.height = size + 'px';
    this.px = this.canvas.width = this.canvas.height = px;
    this.shown = NONE; // no movement from the old size
    this.paint(0);
    return true;
  }

  /** Start the new picture from where the points already are: each takes the nearest one by angle, the rest fade where they stand. */
  private carry(n: number): void {
    const old = this.shown, oldSpeed = this.speed, m = old.length / STRIDE;
    const off = new Float32Array(n * STRIDE), speed = new Float32Array(n * STRIDE);
    const take = (i: number, from: number, strength: number): void => {
      for (let c = 0; c < STRIDE; c++) {
        const a = i * STRIDE + c, b = from * STRIDE + c;
        off[a] = old[b] * (c === 3 ? strength : 1) - points[a];
        speed[a] = oldSpeed[b] || 0;
      }
    };
    if (this.next === 1 && m === n) for (let i = 0; i < n; i++) take(i, i, 1);
    else {
      const before = around(old, m), after = around(points, n), used = new Set<number>();
      for (let i = 0; i < 3; i++) take(i, i, 1);
      if (before.length)
        after.forEach((i, k) => {
          const from = before[floor((k * before.length) / after.length)];
          take(i, from, used.has(from) ? 0 : 1);
          used.add(from);
        });
      const left = before.filter((i) => !used.has(i)).map((i) => old.slice(i * STRIDE, (i + 1) * STRIDE));
      this.ghosts = this.ghosts.concat(left).slice(-MAX_POINTS);
    }
    this.off = off;
    this.speed = speed;
    this.settling = true;
  }

  /** Close the gap to the new picture: a critically damped spring, slightly different for each point. */
  private settle(n: number, dt: number): void {
    const { off, speed } = this;
    let far = 0;
    for (let i = 0; i < n; i++) {
      const w = 7.5 + 5.5 * hash(i + 7), e = exp(-w * dt);
      for (let j = i * STRIDE; j < (i + 1) * STRIDE; j++) {
        const x = off[j], k = speed[j] + w * x;
        off[j] = (x + k * dt) * e;
        speed[j] = (speed[j] - w * k * dt) * e;
        points[j] += off[j];
        far = max(far, Math.abs(off[j]));
      }
    }
    this.settling = far > 0.0015;
  }

  private listen(dt: number): void {
    const v = this.voice;
    this.loud += (this.host.level - this.loud) * (1 - exp(-dt / 0.03));
    for (this.late += dt; this.late >= 1 / HZ; this.late -= 1 / HZ) {
      v.copyWithin(1, 0);
      v[0] = this.loud;
    }
  }
  private hear = (ago: number): number => {
    const f = max(0, min(this.voice.length - 2, (ago - this.late) * HZ)), i = floor(f);
    return mix(this.voice[i], this.voice[i + 1], f - i);
  };

  /** Draw the moment `dt` seconds on. */
  paint(dt: number): void {
    const still = !!calm && calm.matches, { moving, look, light } = this;
    this.time += dt;
    this.listen(dt);
    const n = draw({
      variant: look.variant, state: look.state, palette: look.palette, size: look.size, light,
      time: still ? 6.7 : this.time, // a moment at which every state is easy to recognise
      hear: still ? (ago) => 0.3 + 0.45 * Math.sin(ago * 8 + 1) ** 2 : this.hear, // an example voice
    });
    const size = n * STRIDE;
    if (this.next && moving && this.shown.length) this.carry(n);
    else if (this.next || !moving || this.off.length !== size) {
      this.settling = false;
      this.ghosts = [];
      if (this.off.length !== size) {
        this.off = new Float32Array(size);
        this.speed = new Float32Array(size);
      }
    }
    this.next = 0;
    if (this.settling) this.settle(n, dt);
    if (this.shown.length !== size) this.shown = new Float32Array(size);
    this.shown.set(points.subarray(0, size));

    frame.set(this.shown);
    let end = size;
    this.ghosts = this.ghosts.filter((g) => (g[3] *= exp(-dt / 0.11)) > 0.015);
    for (const g of this.ghosts) {
      frame.set(g, end);
      end += STRIDE;
    }
    const { pen, px } = this, half = px / 2, scale = px / look.size;
    pen.clearRect(0, 0, px, px);
    for (let j = 0; j < end; j += STRIDE) {
      const strength = clamp(frame[j + 3]), r = max(0, frame[j + 2]) * scale;
      if (strength < 0.004) continue;
      pen.globalAlpha = strength ** 0.6;
      const x = half + frame[j] * half, y = half - frame[j + 1] * half, soft = clamp(frame[j + 7]);
      const ink = (step(frame[j + 4]) << 16) | (step(frame[j + 5]) << 8) | step(frame[j + 6]);
      const colour = (inks[ink] = inks[ink] || '#' + (ink + 0x1000000).toString(16).slice(1));
      if (soft < 0.02) pen.fillStyle = colour;
      else {
        const light = (pen.fillStyle = pen.createRadialGradient(x, y, r * (1 - soft), x, y, r + 0.01));
        ['', '8f', '40', '0f', '00'].forEach((a, i) => light.addColorStop(i / 4, colour + a));
      }
      const edge = sqrt(r * r + 0.083);
      if (r < 0.75) pen.fillRect(x - edge * 0.886, y - edge * 0.886, edge * 1.772, edge * 1.772); // too small to see the corners, and much faster
      else {
        pen.beginPath();
        pen.arc(x, y, edge, 0, Math.PI * 2);
        pen.fill();
      }
    }
  }
}
