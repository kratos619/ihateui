// The pictures: what each state looks like at one moment. No DOM in here.

export type OrbVariant = 'gyro' | 'meridian';
export type OrbState = 'idle' | 'listening' | 'thinking' | 'speaking' | 'searching' | 'working' | 'connecting' | 'solving' | 'success' | 'error' | 'warning' | 'info';
export type OrbPalette = 'iris' | 'cobalt' | 'teal' | 'rose' | 'graphite' | 'spectrum';

export const VARIANTS: readonly OrbVariant[] = ['gyro', 'meridian'];
export const STATES: readonly OrbState[] = ['idle', 'listening', 'thinking', 'speaking', 'searching', 'working', 'connecting', 'solving', 'success', 'error', 'warning', 'info'];
export const PALETTES: readonly OrbPalette[] = ['iris', 'cobalt', 'teal', 'rose', 'graphite', 'spectrum'];

export interface Picture {
  variant: OrbVariant;
  state: OrbState;
  /** Width in CSS px. */
  size: number;
  /** Seconds. */
  time: number;
  /** On a light surface. */
  light: boolean;
  palette: OrbPalette;
  /** Loudness 0 to 1, `ago` seconds back. */
  hear: (ago: number) => number;
}

/** Numbers per point: x, y (-1 to 1), radius (CSS px), strength, red, green, blue, softness (0 to 1; 1 is a glow that fades out to its edge). */
export const STRIDE = 8;
export const MAX_POINTS = 1400;
/** The last picture drawn. Shared by every orb, so copy what you keep. */
export const points: Float32Array = new Float32Array(STRIDE * MAX_POINTS);

type Vec = number[];
type Rgb = number[];

const { PI, sin, cos, sqrt, exp, log, hypot, floor, round, min, max, abs, asin, acos, atan2 } = Math;
const TAU = PI * 2;
export const clamp = (x: number): number => max(0, min(1, x));
export const mix = (a: number, b: number, k: number): number => a + (b - a) * k;
export const hash = (i: number): number => fract(sin(i * 12.9898 + 4.1) * 43758.5453);
const fract = (x: number): number => x - floor(x);
const ease = (v: number): number => {
  const x = clamp(v);
  return x * x * x * (x * (x * 6 - 15) + 10);
};
/** A passing light: `u` runs 0 to 1 since it last passed. Short rise, long fade. */
const pass = (u: number, k: number): number => {
  const f = fract(u);
  return f > 0.94 ? mix(exp(-0.94 * k), 1, ease((f - 0.94) / 0.06)) : exp(-f * k);
};

/* ---------- Colours: base, second, strongest, then the six cube faces (+x -x +y -y +z -z) ---------- */

const inks = (dark: string, light: string): Rgb[][] =>
  [dark, light].map((set) => set.split(' ').map((h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)));
const INKS: Record<string, Rgb[][]> = {
  iris: inks('9a83f7 ece8ff ece8ff 8b6cf7 c9a6f5 f1eeff 4f9dff 86a4ff 5a63f5', '4456e0 7c5fe6 23267a 7c5fe6 b758ab 23267a 3f86dd 4456e0 9a8cf0'),
  cobalt: inks('5b7cf5 d3e2ff d3e2ff 3d6cf5 a9cbff e6efff 2fb0f0 7fb0ff 4a52e0', '2458d6 3f5fe0 102e8a 3f5fe0 2f9ad8 102e8a 6fa0f5 1f72e0 5a4fd0'),
  teal: inks('2fa7b4 d8faf2 d8faf2 1f9aa8 a5f3e2 e2fcf6 3b86d6 5cd6c8 2f9e78', '0d8588 1d6ec2 064e52 0d8588 4fb39a 064e52 1d6ec2 159a86 5a9fd0'),
  rose: inks('e2658f ffdfe8 ffdfe8 dc4b78 ffa5c0 ffe9ef b457c9 f78aa8 a45fe0', 'c72c5e 8a3fc4 681232 c72c5e e07a9c 681232 8a3fc4 d24480 b06ad0'),
  graphite: inks('9ea2ad fafbfc fafbfc 7b7f89 d5d7de fafbfc 62666f b0b4be 50545d', '6c7280 484d58 181a20 565963 9a9ea8 181a20 b0b4be 70747f 33363d'),
  spectrum: inks('ec4899 f5b35a ffe1b0 b357fb ff50aa ffd9a0 3ac0f5 ff965a 4e6cff', '2563eb db2777 8a2f6a 8034ea e12d82 c2410c 0f90cc e6642d 2855eb'),
  success: inks('22c06e 74eba7 c4ffdc', '14803f 0f6a45 07421f'),
  error: inks('f2483f ff9187 ffd3cd', 'c22f2f a32424 6d1212'),
  warning: inks('ff8f1f ffbe73 ffe3bf', 'bd5200 a34a08 5f2a02'),
  info: inks('2b9bff 8ccaff d3ebff', '0b68cf 0f5aa8 06305f'),
};

/* ---------- Tools. One picture is drawn at a time, so its values live here ---------- */

let n = 0, S = 64, T = 0, light = false, ink: Rgb[] = INKS.iris[0], hear: (ago: number) => number = () => 0;
let X = 0, Y = 0, Z = 0, ca = 1, sa = 0, cb = 1, sb = 0, K = 1;

/** Set the camera: turn, tilt, scale. */
const view = (turn: number, tilt: number, scale: number): void => {
  ca = cos(turn);
  sa = sin(turn);
  cb = cos(tilt);
  sb = sin(tilt);
  K = scale;
};
/** Put a 3D point into X, Y, Z. Returns how near it is, 0 (back) to 1 (front). */
const proj = (x: number, y: number, z: number): number => {
  const z1 = z * ca - x * sa;
  X = (x * ca + z * sa) * K;
  Y = (y * cb - z1 * sb) * K;
  Z = y * sb + z1 * cb;
  return (Z + 1) / 2;
};
const dotted = (a: Vec, b: Vec): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** Turn a point around an axis. */
const around = (p: Vec, n: Vec, a: number): Vec => {
  const c = cos(a), s = sin(a), d = dotted(p, n) * (1 - c);
  return [p[0] * c + (n[1] * p[2] - n[2] * p[1]) * s + n[0] * d, p[1] * c + (n[2] * p[0] - n[0] * p[2]) * s + n[1] * d, p[2] * c + (n[0] * p[1] - n[1] * p[0]) * s + n[2] * d];
};
const XYZ = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
const spin = (p: Vec, axis: number, a: number): Vec => around(p, XYZ[axis], a);

// Every number was tuned at 280, 64 and 20 px; sizes between are blended.
const at = (big: number, mid: number, small: number): number =>
  S <= 64 ? mix(small, mid, clamp(log(S / 20) / log(3.2))) : mix(mid, big, clamp(log(S / 64) / log(4.375)));
/** Like `at`, for dot sizes: these also follow very small and very large orbs. */
const u = (big: number, mid: number, small: number): number => at(big, mid, small) * min(1, S / 20) * max(1, S / 280) ** 0.6;
const count = (big: number, mid: number, small: number): number => round(at(big, mid, small));

function dot(x: number, y: number, r: number, strength: number, hot = 0, colour?: Rgb, soft = 0): void {
  const g = light ? 0.5 + 0.5 * y : 0.55 + 0.35 * y, j = n++ * STRIDE;
  points[j] = x;
  points[j + 1] = y;
  points[j + 2] = r;
  points[j + 3] = clamp(strength);
  points[j + 7] = soft;
  for (let i = 0; i < 3; i++) points[j + 4 + i] = mix(colour ? colour[i] : mix(ink[0][i], ink[1][i], g), ink[2][i], hot);
}
/** A soft light that fades out at `far`, which counts like x and y. */
const glow = (x: number, y: number, far: number, strength: number, hot = 0): void => dot(x, y, (far * S) / 2, strength, hot, undefined, 1);
/** The first three points are always core, travelling light, second core, so they carry over between states. `core` below 0 hides it. */
const lead = (core: number, lx = 0, ly = 0, lr = 1, la = 0, apart = 0): void => {
  const r = u(3.1, 1.35, 1);
  dot(-apart, 0, r * (1 + 0.45 * max(0, core)), core < 0 ? 0 : 0.8 + 0.2 * core, 1);
  dot(lx, ly, lr, la, 1);
  dot(apart, 0, r, apart ? 0.8 : 0, 1);
};
const rim = (a = 0.16): void => {
  const m = count(84, 44, 20), R = at(0.86, 0.86, 0.82);
  for (let i = 0; i < m; i++) {
    const q = (i / m) * TAU + T * 0.05;
    dot(cos(q) * R, sin(q) * R, u(0.9, 0.44, 0.42), a);
  }
};
/** Point `i` of `m` spread evenly over a ball. */
const spread = (i: number, m: number): [number, number, number] => {
  const y = 1 - (2 * i + 1) / m, r = sqrt(1 - y * y), g = GOLDEN[i];
  return [r * g[0], y, r * g[1]];
};
const GOLDEN = Array.from({ length: 512 }, (_, i) => [cos(i * 2.39996), sin(i * 2.39996)]);

/** How many dots a ball has. Below 44 px it is seen from the front: a ring and a smaller one inside it, so it stays tidy. */
const skins = (big: number, mid: number): number => (S < 44 ? count(0, 26, 12) * 1.5 : count(big, mid, 0));
const skin = (i: number, m: number): [number, number, number] => {
  if (S >= 44) return spread(i, m);
  const outer = (m * 2) / 3, a = i < outer ? (i / outer) * TAU : ((i - outer + 0.25) / (m - outer)) * TAU, r = i < outer ? 1 : 0.52;
  return [r * cos(a), r * sin(a), sqrt(1 - r * r)];
};

/* ---------- Solving: a real 3x3x3 cube, shared by both variants ---------- */

/** One sticker: its colour, the small cube it is on, and the way it faces. */
interface Sticker { f: number; p: Vec; n: Vec }
type Move = [axis: number, layer: number, dir: number];
const AXES = [0, 1, 2];
const MOVES: Move[] = [[0, 1, 1], [1, 1, -1], [2, 1, 1], [1, 1, 1], [0, 1, -1], [1, -1, 1], [2, 1, -1], [0, 1, 1], [1, 1, 1]];
const turn = (cube: Sticker[], [axis, layer, dir]: Move): Sticker[] =>
  cube.map((s) => (s.p[axis] !== layer ? s : { f: s.f, p: spin(s.p, axis, (dir * PI) / 2).map(round), n: spin(s.n, axis, (dir * PI) / 2).map(round) }));
const solved = (): Sticker[] => {
  const cube: Sticker[] = [];
  for (const x of AXES)
    for (const side of [1, -1])
      for (let i = 0; i < 9; i++) {
        const p = [0, 0, 0], face = [0, 0, 0];
        p[x] = face[x] = side;
        p[(x + 1) % 3] = (i % 3) - 1;
        p[(x + 2) % 3] = floor(i / 3) - 1;
        cube.push({ f: x * 2 + (side < 0 ? 1 : 0), p, n: face });
      }
  return cube;
};
/** The cube before the first turn and after each one. Scrambled by playing the turns backwards. */
export const cubeSteps: Sticker[][] = [MOVES.reduceRight((c, [x, l, d]) => turn(c, [x, l, -d]), solved())];
for (const m of MOVES) cubeSteps.push(turn(cubeSteps[cubeSteps.length - 1], m));
const place = (s: Sticker): string => s.p.join() + '|' + s.n.join();
const FIRST = new Map(cubeSteps[0].map((s) => [place(s), s.f] as [string, number]));

const MOVE = 0.56, REST = 0.2, HOLD = 0.7, SHOW = 2.1, MELT = 1, END = MOVES.length * (MOVE + REST), LOOP = HOLD + END + SHOW + MELT;
/** Does the line from `p` along `v` pass through the box? */
const hits = (p: Vec, v: Vec, lo: Vec, hi: Vec): boolean => {
  let a = 1e-3, b = 1e9;
  for (const i of AXES) {
    const q = 1 / (v[i] || 1e-9), s = (lo[i] - p[i]) * q, e = (hi[i] - p[i]) * q;
    a = max(a, min(s, e));
    b = min(b, max(s, e));
  }
  return b > a + 1e-3;
};
function solving(): void {
  const half = 0.545, cell = (half * 2) / 3, per = S < 44 ? 1 : S < 110 ? 2 : 3, tile = cell * (per > 2 ? 0.45 : 0.36), far = 7;
  const t = (T % LOOP) - HOLD, over = t - END;
  let k = 0, e = 0, shine = 9, melt = 0;
  if (over >= 0) {
    k = MOVES.length;
    shine = over / 1.3;
    melt = ease((over - SHOW) / MELT); // colours fade back to the scramble, so the loop has no jump
  } else if (t > 0) {
    k = floor(t / (MOVE + REST));
    e = ease((t - k * (MOVE + REST)) / MOVE);
  }
  const moving = e > 0, [axis, layer, dir] = moving ? MOVES[k] : [0, 9, 0], angle = (e * dir * PI) / 2;
  lead(-1);
  view(-0.7 + 0.1 * sin(T * 0.35), 0.52 + 0.05 * sin(T * 0.27), 1);
  // the turning layer and the rest are two boxes, and each can hide the other's stickers
  const V = [-cb * sa, sb, cb * ca], lo = [-half, -half, -half], hi = [half, half, half], lo2 = lo.slice(), hi2 = hi.slice();
  if (layer > 0) hi[axis] = lo2[axis] = half - cell;
  else lo[axis] = hi2[axis] = cell - half;
  for (const s of cubeSteps[k]) {
    const on = moving && s.p[axis] === layer, x = s.n.findIndex(Boolean), face = on ? spin(s.n, axis, angle) : s.n;
    const from = ink[3 + s.f], to = ink[3 + (melt ? FIRST.get(place(s))! : s.f)], colour = from.map((v, i) => mix(v, to[i], melt));
    proj(face[0], face[1], face[2]);
    const lit = 0.6 + 0.4 * max(0, -0.3 * X + 0.72 * Y + 0.62 * Z);
    for (let i = 0; i < per; i++)
      for (let j = 0; j < per; j++) {
        let p = s.p.map((v) => v * cell);
        p[x] = s.n[x] * half;
        if (per > 1) {
          p[(x + 1) % 3] += (i / (per - 1) - 0.5) * tile;
          p[(x + 2) % 3] += (j / (per - 1) - 0.5) * tile;
        }
        if (on) p = spin(p, axis, angle);
        const eye = V.map((v, q) => v * far - p[q]), facing = (eye[0] * face[0] + eye[1] * face[1] + eye[2] * face[2]) / far;
        const hidden = facing <= 0 || (moving && (on ? hits(p, eye, lo, hi) : hits(spin(p, axis, -angle), spin(eye, axis, -angle), lo2, hi2)));
        proj(p[0], p[1], p[2]);
        const near = far / (far - Z), g = exp(-(((X - Y) * 0.5 + 0.85 - shine * 1.7) ** 2) * 26);
        dot(X * near, Y * near, (per < 2 ? S * 0.045 : u(1.6, 0.88, 0.9)) * near * (1 + 0.22 * g),
          hidden ? 0 : (lit * 0.86 + 0.3 * g) * clamp(facing * 3.5) ** 2, 0.75 * g, colour);
      }
  }
}

/* ---------- Working: a ball cut like a Megaminx, 12 pentagon sides of 11 stickers ---------- */

const FIFTH = TAU / 5, NEXT = 1 / sqrt(5); // NEXT: the cosine between two sides that touch
/** The middle of each side: one at the front, five around it, then their opposites. */
const SIDES: Vec[] = [[0, 0, 1], ...[0, 1, 2, 3, 4].map((i) => [-2 * NEXT * sin(i * FIFTH), 2 * NEXT * cos(i * FIFTH), NEXT])];
SIDES.push(...SIDES.map((v) => v.map((q) => -q)));
/** One fifth of a side, for large, middle and small orbs. Dots as [away from the middle, sideways, ...] of the middle sticker, an edge, the middle again, a corner. */
const FIFTHS = [
  [[0.1375, 0, 0.215, 0.05, 0.215, -0.05], [0.38, 0.09, 0.38, 0, 0.38, -0.09, 0.46, 0.045, 0.46, -0.045, 0.54, 0], [0.085, 0, 0.17, 0, 0.255, 0],
    [0.46, 0, 0.515, 0.07, 0.515, -0.07, 0.57, 0.14, 0.57, 0, 0.57, -0.14, 0.625, 0.07, 0.625, -0.07, 0.68, 0]],
  [[], [0.46, 0], [0.17, 0], [0.57, 0]],
  [[], [0.46, 0], [], []],
];
/** Every dot of the ball as [sticker, place]. Stickers of side 0 are 0 (the middle), 1 to 5 (edges) and 6 to 10 (corners); side 1 goes on from 11. */
const balls = FIFTHS.map((parts) => {
  const list: [number, Vec][] = [];
  SIDES.forEach((n, f) => {
    const next = SIDES.find((v) => abs(dotted(v, n) - NEXT) < 0.01)!;
    list.push([f * 11, n]);
    for (let k = 0; k < 5; k++)
      parts.forEach((d, part) => {
        for (let i = 0; i < d.length; i += 2) {
          const out = around(next.map((v, q) => (v - n[q] * NEXT) / (2 * NEXT)), n, (k + (part > 1 ? 0.5 : 0)) * FIFTH + atan2(d[i + 1], d[i])), far = hypot(d[i], d[i + 1]);
          list.push([f * 11 + (part % 2 && part * 2.5 - 1.5 + k), n.map((v, q) => (v + out[q] * far) / hypot(1, far))]);
        }
      });
  });
  return list;
});
/** The middle of each sticker. */
const tiles: Vec[] = [];
for (const [j, p] of balls[1]) tiles[j] = tiles[j] || p;
/** Is sticker `j` in the part that turns with side `f`? */
const turns = (j: number, f: number): boolean => dotted(tiles[j], SIDES[f]) > 0.69;
// sides 1 and 3 do not touch, and neither do 4 and 2, so each turn can be taken back later: the list ends where it began
const TURNS = [[0, 1], [1, 1], [3, -1], [1, -1], [3, 1], [0, -1], [4, 1], [2, -1], [4, -1], [2, 1]];
/** The colour of each sticker, before the first turn and after each one. */
export const ballSteps: number[][] = [tiles.map((_, i) => [2, 1, 3, 0, 5, 4][floor(i / 11) % 6])];
TURNS.forEach(([f, dir], k) => {
  const from = ballSteps[k], to = (ballSteps[k + 1] = from.slice());
  tiles.forEach((p, i) => {
    if (turns(i, f)) to[tiles.findIndex((t) => dotted(t, around(p, SIDES[f], dir * FIFTH)) > 0.999)] = from[i];
  });
});
const BEAT = 1.05;

/* ---------- Success, error, warning and info, shared by both variants ---------- */

/** Dots along a line from `a` through the other corners, evenly spaced. */
function stroke(corners: Vec[], m: number, strength = 1): void {
  const lengths = corners.slice(1).map((b, i) => hypot(b[0] - corners[i][0], b[1] - corners[i][1]));
  const total = lengths.reduce((a, b) => a + b);
  for (let k = 0; k < m; k++) {
    let d = (k / (m - 1)) * total, i = 0;
    while (d > lengths[i] && i < lengths.length - 1) d -= lengths[i++];
    const [a, b] = [corners[i], corners[i + 1]], f = d / lengths[i];
    dot(mix(a[0], b[0], f), mix(a[1], b[1], f), u(2.1, 1.05, 0.85), strength, 0.5);
  }
}
/** The soft light behind a sign. */
const sign = (): void => {
  lead(-1);
  glow(0, 0, 0.82, 0.09);
};
const shared = {
  solving,
  success(): void {
    sign();
    rim(0.34);
    stroke([[-0.38, 0.01], [-0.1, -0.27], [0.4, 0.31]], count(19, 11, 7));
  },
  error(): void {
    const a = 0.82 + 0.18 * cos(T * 2.4);
    sign();
    rim(0.34);
    stroke([[0, 0.42], [0, -0.12]], count(11, 7, 4), a);
    dot(0, -0.38, u(2.7, 1.3, 1), a, 0.5);
  },
  // a road sign with a light going round it: the only one without a round rim
  warning(): void {
    const m = count(54, 30, 15), R = at(0.9, 0.9, 0.92);
    sign();
    for (let i = 0; i < m; i++) {
      const f = (i / m) * 3, k = floor(f), a = PI / 2 - k * (TAU / 3), b = a - TAU / 3, q = pass(T * 0.4 - i / m, 5);
      dot(mix(cos(a), cos(b), f - k) * R, mix(sin(a), sin(b), f - k) * R - 0.14, u(1.9, 1, 0.85) * (1 + 0.25 * q), 0.6 + 0.4 * q, 0.7 * q);
    }
    stroke([[0, 0.3], [0, at(-0.1, -0.1, 0)]], count(7, 4, 2));
    dot(0, -0.34, u(2.5, 1.2, 0.9), 1, 0.5);
  },
  info(): void {
    sign();
    rim(0.34);
    dot(0, 0.42, u(3.2, 1.6, 1.2) * (1 + 0.12 * sin(T * 2)), 1, 0.5);
    stroke(S < 44 ? [[0, 0.1], [0, -0.38]] : [[-0.14, 0.1], [0, 0.1], [0, -0.38]], count(11, 7, 3));
    stroke([[-0.2, -0.38], [0.2, -0.38]], count(7, 5, 3));
  },
};

/* ---------- Gyro: depth, soft light, and its own idea for each state ---------- */

// the corners the light visits; a quarter circle joins each to the next
const WALK = [[1, 0, 0], [0, 1, 0], [-1, 0, 0], [0, 0, 1], [1, 0, 0], [0, 0, -1], [-1, 0, 0], [0, -1, 0], [0, 0, 1], [0, 1, 0], [0, 0, -1], [0, -1, 0]];
const ORBIT = [[1, 0, 0], [0, 1, 0], [-1, 0, 0], [0, -1, 0]];

const gyro: Record<OrbState, () => void> = {
  // a glass ball, floating; small lights drift inside it
  idle() {
    const m = skins(380, 112), k = count(12, 7, 3), tiny = S < 44, R = at(0.8, 0.8, 0.76), up = 0.045 * sin(T * 0.9);
    lead(-1);
    glow(-0.08, up + 0.1, 0.62 * (1 + 0.08 * sin(T * 0.9)), at(0.11, 0.12, 0.2));
    if (tiny) view(0.3 * sin(T * 0.5), 0.3 * cos(T * 0.5), R);
    else view(T * 0.17, 0.35 + 0.16 * sin(T * 0.31), R);
    for (let i = 0; i < m; i++) {
      const d = proj(...skin(i, m)), z = Z, s = (Y * 0.8 - X * 0.55) / R; // s: how far towards the light
      const lit = clamp(s * 0.85 + 0.25) ** 1.5 * d, wave = exp(-(((fract(T * 0.11) * 4 - 2 - s - 0.5 * z) * 3) ** 2)) * d;
      dot(X, Y + up, u(0.55 + 0.6 * d + 1.3 * lit + 0.6 * wave, 0.34 + 0.28 * d + 0.5 * lit + 0.2 * wave, 0.52 + 0.1 * d + 0.5 * lit + 0.15 * wave),
        0.05 + (tiny ? 0.2 : 0.16) * d * d + 0.14 * (1 - abs(z)) ** 3 + 0.6 * lit + 0.4 * wave, 0.6 * lit * lit + 0.3 * wave);
    }
    for (let i = 0; i < k; i++) {
      const a = T * (0.2 + 0.14 * hash(i)) + i * 2.4, b = sin(T * (0.23 + 0.12 * hash(i + 40)) + i * 1.9) * 1.2, r = 0.34 + 0.36 * hash(i + 80);
      const d = proj(r * cos(a) * cos(b), r * sin(b), r * sin(a) * cos(b)), on = (0.35 + 0.65 * d) * (0.8 + 0.2 * sin(T * 1.3 + i * 2));
      glow(X, Y + up, at(0.15, 0.26, 0.44) * on, 0.3 * on, 0.4);
      dot(X, Y + up, u(2.7, 1.25, 1.35) * (0.45 + 0.7 * d), 0.35 + 0.65 * on, 0.9);
    }
  },
  // the voice as a waveform; the newest sound is at the core
  listening() {
    const C = count(9, 6, 3), Q = count(8, 5, 2), R = at(0.76, 0.74, 0.64);
    lead(hear(0));
    rim();
    for (let j = -C; j <= C; j++) {
      const x = sin(((j / (C + 1.7)) * PI) / 2), side = sqrt(1 - x * x), far = abs(j) / C, h = Q * hear(far * 0.6) * (1 - 0.72 * far * far);
      for (let i = -Q; i <= Q; i++) {
        if (!i && !j) continue;
        const on = i ? ease(h - abs(i) + 1) : 1, y = sin(((i / (Q + 1.5)) * PI) / 2) * side, d = sqrt(max(0, 1 - x * x - y * y));
        dot(x * R, y * R, u(0.95 + d, 0.46 + 0.42 * d, 0.5 + 0.3 * d) * (0.6 + 0.4 * on), (0.16 + 0.74 * d * d) * on);
      }
    }
  },
  // three orbits at right angles, tilted so none is ever seen edge-on; one light picks a way at each crossing
  thinking() {
    const tiny = S < 44, way = tiny ? ORBIT : WALK, L = way.length, N = count(18, 10, 5);
    const w = T / 0.95, run = floor(w) + mix(fract(w), ease(fract(w)), 0.7);
    if (tiny) view(0.62 * sin(T * 0.5), 0.62 * cos(T * 0.5), 0.78);
    else view(0, 0, 0.84);
    const put = (pos: number): number => {
      const k = floor(pos) % L, f = (fract(pos) * PI) / 2, b = way[(k + 1) % L];
      let p = way[k].map((v, i) => v * cos(f) + b[i] * sin(f));
      if (!tiny) p = spin(spin(spin(spin(p, 1, -PI / 4), 0, 0.6155 + 0.3 * cos(T * 0.4)), 1, 0.3 * sin(T * 0.4)), 2, T * 0.14);
      return proj(p[0], p[1], p[2]);
    };
    const h = put(run);
    lead(0, X, Y, u(1.8 + 1.7 * h, 0.75 + 0.85 * h, 0.65 + 0.5 * h), 0.35 + 0.65 * h);
    for (let k = 0; k < L; k++)
      for (let i = 0; i < N; i++) {
        const pos = k + (i + 0.5) / N, d = put(pos), q = exp(-2.4 * (((run % L) - pos + L) % L)) * (0.25 + 0.75 * d);
        dot(X, Y, u(0.6 + 1.3 * d + 0.5 * q, 0.34 + 0.58 * d + 0.24 * q, 0.45 + 0.4 * d + 0.25 * q), 0.03 + 0.82 * d * d + 0.6 * q, 0.5 * q);
      }
  },
  // a ball whose skin is pushed out by the voice
  speaking() {
    const m = skins(420, 120), now = hear(0), tiny = S < 44;
    if (tiny) view(0.2 * sin(T * 0.5), 0.2 * cos(T * 0.5), 1);
    else view(T * 0.2, 0.3, 1);
    lead(-1);
    glow(0, 0, 0.62 * (0.65 + 0.5 * now), 0.05 + 0.35 * now);
    for (let i = 0; i < m; i++) {
      const [x, y, z] = skin(i, m), h = hear(0.04 + 0.07 * (1 - y));
      const w = (sin(4.2 * x + 2.2 * y + T * 3.4) + sin(4 * z - 2.6 * y - T * 2.9) + sin(3.6 * y + 2.6 * x - 2.2 * z + T * 3.9)) / 3;
      const b = h * clamp(0.45 + 0.75 * w) ** 1.3, r = at(0.62, 0.62, 0.56) + 0.02 * w + at(0.32, 0.32, 0.26) * b, d = proj(x * r, y * r, z * r), q = (Z / r + 1) / 2;
      dot(X, Y, u(0.6 + 1.1 * q + 2 * b * d, 0.34 + 0.46 * q + 0.8 * b * d, 0.6 + 0.35 * q + 0.5 * b), (tiny ? 0.2 : 0.05) + 0.36 * q * q + 0.9 * b * (0.15 + 0.85 * q), 1.2 * b * q);
    }
  },
  // lights spread out and look around, then meet on one spot; it lights up, and they move on
  searching() {
    const P = 3.8, R = at(0.84, 0.84, 0.8), shell = skins(190, 66), m = count(30, 16, 6), tail = count(4, 3, 1);
    const goal = (k: number): Vec => [0.5 * cos(k * 2.2), 0.42 * sin(k * 2.9 + 0.6), 0.3];
    const now = fract(T / P), found = ease((now - 0.6) / 0.05) * (1 - ease((now - 0.84) / 0.13)), ping = clamp((now - 0.61) / 0.22);
    lead(-1);
    view(0.25 * sin(T * 0.4), 0.2, R);
    const [x, y, z] = goal(floor(T / P));
    proj(x, y, z);
    const gx = X, gy = Y;
    glow(gx, gy, 0.44 * (0.5 + 0.5 * found), 0.85 * found, 0.2);
    for (let i = 0; i < shell; i++) {
      const d = proj(...skin(i, shell)), near = exp(-(((hypot(X - gx, Y - gy) - ping) * 6) ** 2)) * found * (1 - ping) * d;
      dot(X, Y, u(0.65 + 0.6 * d + 1.2 * near, 0.38 + 0.26 * d + 0.5 * near, 0.42 + 0.2 * d + 0.4 * near), 0.09 + 0.26 * d * d + 0.9 * near, near);
    }
    /** The place light `i` goes to on its walk number `j`. */
    const stop = (i: number, j: number): Vec => spread(floor(hash(i + j * 17 + 3) * 64), 64).map((q) => q * (0.3 + 0.6 * sqrt(hash(i * 7 + j * 31))));
    for (let i = 0; i < m; i++)
      for (let j = 0; j < tail; j++) {
        const t = T - j * 0.045, f = fract(t / P), w = hash(i + 200), fade = (1 - j / tail) ** 1.5;
        const run = t * 1.15 + hash(i), leg = floor(run), step = ease(fract(run) / 0.7), look = sin(PI * clamp((fract(run) - 0.62) / 0.38)) * fade;
        const go = ease((f - 0.3 - 0.14 * w) / 0.17) * (1 - ease((f - 0.84 - 0.06 * w) / 0.1)), a = (i / m) * TAU + t * 1.6, r = at(0.15, 0.2, 0.27) * (i % 2 && S > 44 ? 0.6 : 1);
        const from = stop(i, leg), to = stop(i, leg + 1), c = goal(floor(t / P)), ring = [cos(a) * r, sin(a) * r, 0];
        const [x, y, z] = from.map((v, q) => mix(mix(v, to[q], step), c[q] + ring[q], go)), d = proj(x, y, z);
        dot(X, Y, u(1 + 1.7 * d, 0.6 + 0.85 * d, 0.65 + 0.5 * d) * (0.5 + 0.5 * fade + 0.35 * look), (0.3 + 0.6 * d * d + 0.3 * go + 0.3 * look) * fade, (0.3 + 0.6 * max(found * go, look)) * fade);
      }
    dot(gx, gy, u(5, 2.3, 1.5) * found, found, 1);
  },
  // a Megaminx ball: one pentagon side turns, a short rest, then the next
  working() {
    const list = balls[S < 44 ? 2 : S < 110 ? 1 : 0], t = (T / BEAT) % TURNS.length, k = floor(t), e = ease((t - k) / 0.72);
    const [side, dir] = TURNS[k], step = ballSteps[e < 1 ? k : k + 1], angle = e * dir * FIFTH, lift = sin(PI * e), axis = SIDES[side];
    lead(-1);
    view(at(-0.26, -0.14, 0) + 0.13 * sin(T * 0.4), at(0.24, 0.12, 0) + 0.1 * sin(T * 0.29), at(0.86, 0.86, 0.81));
    for (const [j, place] of list) {
      const on = e > 0 && e < 1 && turns(j, side), p = on ? around(place, axis, angle) : place, up = on ? 0.06 * lift : 0;
      proj(p[0], p[1], p[2]);
      const z = Z, lit = 0.55 + 0.45 * clamp((0.7 * Y - 0.45 * X) / K + 0.5 * z), hot = on ? 0.3 * lift : 0;
      proj(p[0] + axis[0] * up, p[1] + axis[1] * up, p[2] + axis[2] * up);
      dot(X, Y, (j % 11 ? u(2.3, 1.2, 1.05) : u(2.3, 1.5, 1.7)) * (0.5 + 0.5 * z) * (1 + 0.3 * hot), clamp(z * 3.5) ** 1.5 * (lit + 0.4 * hot), hot, ink[3 + step[j]]);
    }
  },
  // two cores, one light carrying messages between them on a figure eight
  connecting() {
    const m = count(104, 56, 22), w = T / 2.6, run = w + 0.035 * sin(w * 2 * TAU);
    const put = (f: number): number => {
      const a = f * TAU, q = 1 + sin(a) ** 2;
      return proj(cos(a) / q, ((sin(a) * cos(a)) / q) * 1.25, 0.3 * sin(a));
    };
    view(0.3 * sin(T * 0.5), 0.16, at(0.88, 0.88, 0.84));
    const h = put(run);
    lead(0, X, Y, u(1.9 + 1.4 * h, 0.8 + 0.7 * h, 0.7 + 0.4 * h), 0.5 + 0.5 * h, 0.5 * K);
    for (let i = 0; i < m; i++) {
      const f = i / m, d = put(f), q = exp(-7 * fract(run - f));
      dot(X, Y, u(0.8 + 0.9 * d + 0.5 * q, 0.4 + 0.4 * d + 0.25 * q, 0.45 + 0.3 * d + 0.2 * q), 0.06 + 0.5 * d * d + 0.6 * q, 0.5 * q);
    }
  },
  ...shared,
};

/* ---------- Meridian: only a globe of fine points ---------- */

/** Visit every point of the globe: its place, its row as 0 to 1, its angle and its row number. */
const globe = (rows: number, across: number, visit: (x: number, y: number, z: number, f: number, angle: number, row: number) => void): void => {
  const q = sqrt(S < 28 ? 0.35 : S < 48 ? 0.58 : 1), R = max(7, round(rows * q)), A = max(15, round(across * q));
  lead(-1);
  for (let i = 0; i <= R; i++) {
    const lat = (i / R - 0.5) * PI, c = cos(lat), m = max(1, round(c * A));
    for (let j = 0; j < m; j++) {
      const lon = (j / m) * TAU;
      visit(c * cos(lon), sin(lat), c * sin(lon), i / R, lon, i);
    }
  }
};
const put = (r: number, strength: number): void => dot(X, Y, r * (S / 280) ** 0.58 * (S < 32 ? 1.45 : 1.08), strength);
const GLOBE = 0.82;

const meridian: Record<OrbState, () => void> = {
  idle() {
    view(T * 0.22, 0.38, GLOBE * (0.97 + 0.018 * sin(T * 1.2)));
    globe(13, 32, (x, y, z) => {
      const d = proj(x, y, z);
      put(0.65 + 1.3 * d, 0.06 + 0.56 * d * d);
    });
  },
  listening() {
    view(T * 0.4, 0.38, 1);
    globe(13, 32, (x, y, z, f, _, i) => {
      const b = hear(abs(f - 0.5) * 0.5), w = 0.62 * sin(T * 5.4 - i * 0.52) + 0.38 * sin(T * 3.3 + i * 0.83), r = GLOBE * (0.87 + (0.022 + 0.11 * b) * w);
      proj(x * r, y * r, z * r);
      const q = (Z / GLOBE + 1) / 2, c = max(0, w) * (0.2 + 0.8 * b);
      put((0.65 + 1.5 * q) * (1 + 0.35 * c + 0.2 * b), 0.1 + 0.6 * q * q + 0.3 * c);
    });
  },
  thinking() {
    view(T * 0.84, 0.38 + 0.06 * sin(T * 0.7), GLOBE);
    globe(14, 36, (x, y, z, _, lon) => {
      const d = proj(x, y, z), b = exp(-2.6 * (1 - cos(lon - T * 3.5))) * clamp(Z * 1.5 + 0.3);
      put(0.65 + 1.45 * d + 1.1 * b, 0.07 + 0.42 * d * d + 0.6 * b);
    });
  },
  speaking() {
    view(T * 0.3, 0.3, 1);
    globe(14, 34, (x, y, z) => {
      proj(x, y, z);
      const b = hear(acos(max(-1, min(1, Z))) * 0.42) * (0.25 + 0.75 * clamp(Z + 0.6)), r = 0.72 + 0.15 * b;
      proj(x * r, y * r, z * r);
      const q = (Z / 0.8 + 1) / 2;
      put(0.6 + 1.2 * q + 1.1 * b * q, 0.07 + 0.4 * q * q + 0.6 * b * q);
    });
  },
  searching() {
    const w = T * 1.15;
    view(T * 0.3, 0.4, GLOBE);
    globe(16, 34, (x, y, z) => {
      const d = proj(x, y, z), q = asin(max(-1, min(1, y))), f = max(pass((w - q) / TAU, 11), pass((w - PI + q) / TAU, 11)) * (0.2 + 0.8 * d);
      put(0.6 + 1.15 * d + 1.1 * f, 0.05 + 0.3 * d * d + 0.7 * f);
    });
  },
  working() {
    view(0.2 * sin(T * 0.3), 0.36, GLOBE);
    globe(11, 30, (x, y, z, _, lon, i) => {
      const c = hypot(x, z), a = lon + T * (i % 2 ? 0.75 : -0.75), d = proj(c * cos(a), y, c * sin(a));
      put(0.65 + 1.5 * d, 0.05 + 0.3 * d * d + (i % 2 ? 0.42 : 0.12) * d * d);
    });
  },
  // two small globes, one light going between them
  connecting() {
    const w = T * 2.1, k = sin(w) * (1.5 - 0.5 * sin(w) ** 2), z = cos(w), tiny = S < 44, m = tiny ? count(16, 12, 8) : count(110, 44, 10);
    lead(-1, k * 0.48, 0.14 * z, u(3, 1.4, 1.1), 0.6 + 0.4 * z);
    for (const c of [-1, 1]) {
      const near = exp(-(((k * c - 1) * 1.6) ** 2));
      view(T * 0.5 * c, 0.35, 0.38);
      for (let i = 0; i < m; i++) {
        const a = (i / m) * TAU + T * 0.4 * c;
        let d = 0.8;
        if (tiny) {
          X = cos(a) * 0.36;
          Y = sin(a) * 0.36;
        } else d = proj(...spread(i, m));
        dot(X + c * 0.48, Y, u(0.6 + 1.2 * d, 0.34 + 0.56 * d, 0.42 + 0.3 * d) * (1 + 0.2 * near), 0.06 + 0.6 * d * d + 0.3 * near * d);
      }
    }
  },
  ...shared,
};

/** Draw one picture into `points`. Returns how many points it used. */
export function draw(p: Picture): number {
  n = 0;
  S = p.size;
  T = p.time;
  light = p.light;
  hear = p.hear;
  ink = (INKS[p.state] || INKS[p.palette])[light ? 1 : 0];
  (p.variant === 'meridian' ? meridian : gyro)[p.state]();
  return n;
}
