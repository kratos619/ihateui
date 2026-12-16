// The motion of a run, as pure maths: where the front starts, how long the run lasts, and what
// every frame looks like at progress p (0 at rest on the first view, 1 on the revealed one).
// Every frame is a function of p alone, so a run can turn round anywhere without a jump.
// The shape of the motion follows what REA found in distortion-waves (MIT); the numbers were tuned with the owner.
import { PALETTES, paletteOf, TONES, type WavePalette, type WaveTone, type WaveType } from './look.js';

/** A rectangle by its centre and size, in CSS px inside the wave. */
export type Box = { x: number; y: number; w: number; h: number };
export type Point = { x: number; y: number };

// Per type. Times in seconds. Lengths in CSS px for an element about 500 px across; aim scales
// them to the real size. gather: the view leans toward the button before the wave leaves.
// travel: the front's run, eased out. K: the front's final shape (under 1 a dome, over 1 a sheet, 1 a ring).
const BASE = {
  gather: 0.5, travel: 2.28, rimFade: 3, hairLate: 0.47, hairFade: 3, life: 2.2,
  K: 1 / 1.4, size: 1, amp: 34, lens: 150, disp: 0.6, blur: 18, blurAhead: 90, blurBehind: 240,
  lead: 130, tail: 300, band: 0.92, swell: 22, pull: 24, inhale: 56, cover: 60, rim: 0.82, rimW: 14, soft: 340, dots: 56,
};
export type Tune = typeof BASE;
const TUNE: Record<WaveType, Tune> = {
  vertical: BASE,
  horizontal: { ...BASE, dots: 48 },
  center: { ...BASE, gather: 0.25, travel: 3.4, rimFade: 2.5, hairLate: 0.95, K: 1, size: 0.6, disp: 0.3, band: 0.6, rim: 0.6, dots: 72 },
  diagonal: { ...BASE, gather: 0, K: 2.3, size: 0.8, disp: 0.5, band: 0.75, rim: 0.6, dots: 48 },
};
// A wave that wraps a single button is over in about a second.
const BUTTON = { gather: 0.12, travel: 0.95, rimFade: 1.1, hairLate: 0.12, hairFade: 1, life: 0.8, dots: 14 };
/** The two blurred copies of each picture, in CSS px at size 1. */
export const BLUR_NEAR = 7, BLUR_FAR = 18;

export const clamp = (v: number, a: number, b: number): number => Math.min(Math.max(v, a), b);
const smooth = (a: number, b: number, x: number): number => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
/** A CSS cubic-bezier as a function of x, found by halving. */
function bezier(x1: number, y1: number, x2: number, y2: number): (x: number) => number {
  const at = (t: number, a: number, b: number) => 3 * a * t * (1 - t) * (1 - t) + 3 * b * t * t * (1 - t) + t * t * t;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let lo = 0, hi = 1;
    for (let i = 0; i < 22; i++) {
      const mid = (lo + hi) / 2;
      if (at(mid, x1, x2) < x) lo = mid;
      else hi = mid;
    }
    return at((lo + hi) / 2, y1, y2);
  };
}
const easeOut = bezier(0.22, 1, 0.36, 1), easeInOut = bezier(0.42, 0, 0.58, 1);

const span = (w: number, h: number): number => Math.max(Math.min(w, h), 0.4 * Math.max(w, h));
/** Lengths in the tuning are for an element about 500 px across. A button has no floor. */
export const sizeScale = (w: number, h: number, button: boolean): number =>
  button ? clamp(span(w, h) / 500, 0.06, 1.3) : clamp(clamp(span(w, h), 90, 720) / 500, 0.45, 1.3);

const read = (attr: string | null, fallback: number, lo: number, hi: number): number => {
  const n = attr === null || attr.trim() === '' ? NaN : Number(attr);
  return isFinite(n) ? clamp(n, lo, hi) : fallback;
};
/** The `speed` attribute: 0.3 to 3, 1 when missing or not a number. */
export const speedOf = (attr: string | null): number => read(attr, 1, 0.3, 3);
/** The `lean` attribute: 0 to 1, 0.6 when missing or not a number. */
export const leanOf = (attr: string | null): number => read(attr, 0.6, 0, 1);

/** What the element knows when a run starts. Boxes are inside the wave, in CSS px. */
export interface AimInput {
  w: number;
  h: number;
  type: WaveType;
  tone: WaveTone | null;
  palette: WavePalette | null;
  /** From `speedOf`; the tone's pace is applied here. */
  speed: number;
  lean: number;
  /** The wave wraps a single button: the button itself changes. */
  button: boolean;
  /** The `source` element. */
  named: Box | null;
  /** The button or link that was pressed in the last 1.5 s. */
  pressed: Box | null;
  /** The focused control inside, for a keyboard start. */
  focused: Box | null;
  /** Where the pointer went down in the last 1.5 s. */
  press: Point | null;
  /** The corner radius of the element or its first view. */
  radius: number;
  /** 0 on a dark page, 1 on a light one. */
  light: number;
  /** No revealed view: the wave runs over the one view. */
  same: boolean;
}

export interface Aim {
  type: WaveType;
  button: boolean;
  tune: Tune;
  o: Point;
  dir: Point;
  R0: number;
  S0: number;
  K: number;
  sc: number;
  bs: number;
  w: number;
  h: number;
  speed: number;
  gather: number;
  travel: number;
  rimFade: number;
  hairLate: number;
  hairFade: number;
  linger: number;
  /** The whole run, in seconds. */
  T: number;
  clearR: number;
  endR: number;
  P: number;
  D: number;
  pull: number;
  inhale: number;
  hold: number;
  corner: number;
  palette: Float32Array;
  light: number;
  same: boolean;
}

/** Where the front starts, its shape, and how long the run lasts. */
export function aim(i: AimInput): Aim {
  const { w, h, type, button } = i;
  const feel = i.tone ? TONES[i.tone].feel : {};
  const tune: Tune = { ...TUNE[type], ...(button ? BUTTON : null) };
  for (const k of ['band', 'rim', 'disp', 'amp', 'dots'] as const) tune[k] *= feel[k] === undefined ? 1 : feel[k]!;
  tune.dots = Math.round(tune.dots);
  // The source wins; a button starts at the press point; a diagonal view only starts from a named source.
  let src: Box | null;
  if (i.named) src = i.named;
  else if (button) src = i.press ? { x: i.press.x, y: i.press.y, w: 0, h: 0 } : null;
  else src = type === 'diagonal' ? null : i.pressed || i.focused;
  const press = i.press;
  const U = button ? span(w, h) : clamp(span(w, h), 90, 720), bs = sizeScale(w, h, button), sc = bs * tune.size;
  let o: Point, dir: Point, R0 = 0, S0 = 0, half = 0;
  if (type === 'center') {
    o = src ? { x: src.x, y: src.y } : { x: w / 2, y: h / 2 };
    dir = { x: 0, y: -1 };
    if (src) R0 = Math.min(src.w, src.h) / 2;
  } else if (type === 'diagonal') {
    const c = src || { x: 0, y: 0 };
    o = { x: c.x < w / 2 ? 0 : w, y: c.y < h / 2 ? 0 : h };
    const dx = w - 2 * o.x, dy = h - 2 * o.y, len = Math.sqrt(dx * dx + dy * dy) || 1;
    dir = { x: dx / len, y: dy / len };
  } else {
    const vertical = type === 'vertical';
    o = src ? { x: src.x, y: src.y } : vertical ? { x: w / 2, y: h } : { x: 0, y: h / 2 };
    dir = vertical ? { x: 0, y: o.y > h / 2 ? -1 : 1 } : { x: o.x > w / 2 ? -1 : 1, y: 0 };
    // The front starts as the button itself: a capsule its width and height.
    if (src) {
      half = (Math.abs(dir.y) * src.w + Math.abs(dir.x) * src.h) / 2;
      R0 = (Math.abs(dir.y) * src.h + Math.abs(dir.x) * src.w) / 2;
      S0 = Math.max(0, half - R0);
    }
  }
  // Lean toward the press: the front starts nearer to it and tilts its way.
  const lean = i.lean;
  if (press && src && lean && type !== 'diagonal') {
    const tn = { x: -dir.y, y: dir.x };
    if (type === 'center') o = { x: o.x + (press.x - o.x) * 0.5 * lean, y: o.y + (press.y - o.y) * 0.5 * lean };
    else {
      const f = clamp(((press.x - o.x) * tn.x + (press.y - o.y) * tn.y) / Math.max(half, U * 0.25), -1, 1);
      o = { x: o.x + tn.x * f * half * 0.5 * lean, y: o.y + tn.y * f * half * 0.5 * lean };
      const a = f * 0.42 * lean, c = Math.cos(a), s = Math.sin(a);
      dir = { x: dir.x * c + tn.x * s, y: dir.y * c + tn.y * s };
    }
  }
  const tn = { x: -dir.y, y: dir.x }, K = tune.K, k = Math.max(1, 1 / K);
  let L = 0; // how far the front must grow, in its own measure, to reach the farthest corner
  for (const [cx, cy] of [[0, 0], [w, 0], [0, h], [w, h]]) {
    const rx = cx - o.x, ry = cy - o.y, a = (rx * tn.x + ry * tn.y) / K, b = rx * dir.x + ry * dir.y;
    L = Math.max(L, Math.sqrt(a * a + b * b));
  }
  const speed = clamp(i.speed * (feel.pace === undefined ? 1 : feel.pace), 0.3, 3);
  const gather = type === 'diagonal' ? 0 : (src ? tune.gather : tune.gather * 0.5) / speed;
  const travel = tune.travel / speed, rimFade = tune.rimFade / speed, hairLate = tune.hairLate / speed, hairFade = tune.hairFade / speed, linger = 0.35 / speed;
  // The run lasts until the rim, the hairline and the sparks are gone.
  const T = gather + Math.max(travel * 0.6, rimFade - linger, hairLate + hairFade - linger, tune.life / speed);
  const clearR = L + (tune.swell + tune.cover) * sc * k;
  return {
    type, button, tune, o, dir, R0, S0, K, sc, bs, w, h, speed, gather, travel, rimFade, hairLate, hairFade, linger, T,
    clearR, endR: clearR + 100 * sc, P: R0 - tune.soft * sc, D: L + (tune.soft + tune.swell) * sc * k,
    pull: gather ? tune.pull * sc : 0, inhale: gather ? tune.inhale * sc : 0, hold: type === 'center' && src ? R0 : 0,
    corner: Math.min(i.radius, w / 2, h / 2),
    palette: paletteOf(i.palette ? PALETTES[i.palette] : i.tone ? TONES[i.tone].palette : PALETTES.spectrum),
    light: i.light, same: i.same,
  };
}

/** Shader uniforms by name. */
export type Uniforms = Record<string, number | number[] | Float32Array>;
export interface Frame {
  u: Uniforms;
  /** The front has passed every corner: the canvas no longer needs the old view. */
  cleared: boolean;
  /** The front has left the button. */
  launched: boolean;
  same: boolean;
}

/** The frame at progress p. `live` is the view the page shows under the canvas; `px` device pixels per CSS px. */
export function frame(a: Aim, p: number, live: 0 | 1, px: number): Frame {
  const t = a.tune, sc = a.sc;
  const tl = p * a.T, c = tl - a.gather;
  const u = a.gather > 0 ? smooth(0, a.gather, tl) : 1;
  const h = clamp(c / a.travel, 0, 1), f = easeOut(h);
  const fall = 1 - smooth(0.2, 0.55, h); // the glass, blur and light are gone long before the front settles
  const R = c < 0 ? a.R0 + a.inhale * (1 - u) : a.R0 + (a.endR - a.R0) * f;
  const gg = a.gather > 0 ? 0.165 : 0;
  const clearAt = (late: number, fade: number) => a.P + (a.D - a.P) * easeInOut((c + a.linger - late) / fade);
  return {
    u: {
      uSize: [a.w, a.h], uPx: px, uO: [a.o.x, a.o.y], uDir: [a.dir.x, a.dir.y],
      uS0: a.S0, uR0: a.R0, uK: 1 + (a.K - 1) * smooth(0, 0.5, f), uS: a.S0 * (1 - smooth(0, 0.45, f)), uR: R, uT: tl, uSc: sc,
      uRing: a.type === 'center' ? 1 : 0, uSwell: t.swell * sc * smooth(0, 0.3, f), uHold: a.hold,
      uE: smooth(0, 0.05, h) * fall, uGrav: a.pull * u * (1 - smooth(0, 0.22 / a.speed, c)),
      uGlow: c < 0 ? gg * u : (gg + (1 - gg) * smooth(0, 0.07, h)) * fall,
      uBand: t.band, uAmp: t.amp * sc, uLens: t.lens * sc, uDisp: t.disp,
      uBlur: t.blur * sc, uNear: BLUR_NEAR * a.bs, uFar: BLUR_FAR * a.bs, uBlurA: t.blurAhead * sc, uBlurB: t.blurBehind * sc,
      uLead: t.lead * sc, uTail: t.tail * sc, uCover: t.cover * sc,
      uRim: t.rim * smooth(0, 0.1, h) * (1 - smooth(0.9, 1, p)), uRimW: t.rimW * sc, uSoft: t.soft * sc,
      uClear: clearAt(0, a.rimFade), uHair: clearAt(a.hairLate, a.hairFade),
      uCorner: a.corner, uLive: live, uSame: a.same ? 1 : 0, uLight: a.light, uPal: a.palette,
      uLife: Math.max(c, 0), uSpan: t.life / a.speed, uFly: c > 0 ? 1 : 0, uLaunched: c > 0 ? 1 : 0,
      uGather: a.gather > 0 ? u * (1 - smooth(a.gather * 0.75, a.gather, tl)) : 0,
    },
    cleared: R > a.clearR,
    launched: c > 0,
    same: a.same,
  };
}

/** One run from progress `from` to `to`, started at `now` seconds. */
export interface Run {
  from: number;
  to: number;
  t0: number;
  dur: number;
  back: boolean;
}
/** Going back rewinds 1.45 times quicker; a run that turns round covers only the part travelled. */
export const run = (a: Aim, from: number, to: number, now: number): Run => ({
  from, to, t0: now, dur: a.T * (to ? 1 : 1 / 1.45) * Math.abs(to - from), back: !to,
});
/** Where a run is at `now`: linear forward, eased out going back. */
export function at(r: Run, now: number): { p: number; done: boolean } {
  let k = clamp((now - r.t0) / Math.max(r.dur, 1e-3), 0, 1);
  if (k > 1 - 1e-9) k = 1; // (t0 + dur - t0) / dur can land a hair under 1
  return { p: r.from + (r.to - r.from) * (r.back ? easeOut(k) : k), done: k >= 1 };
}
