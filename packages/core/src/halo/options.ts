// Names, limits and sizes for ihui-halo. Pure; safe without a DOM.
import { clamp } from '../vox/options.js';

export const LOOKS = ['glass', 'silk', 'mono'] as const;
export const STATES = ['idle', 'listening', 'thinking', 'speaking', 'off'] as const;
export const MOODS = ['positive', 'calm', 'negative'] as const;
export const THEMES = ['dark', 'light'] as const;
/** `glass`: thin rings of light. `silk`: a ribbon that turns over. `mono`: two lines that pass over and under each other. */
export type HaloLook = (typeof LOOKS)[number];
/** What the voice is doing. `off` fades out and stops all work. */
export type HaloState = (typeof STATES)[number];
/** How the voice feels, if your app knows. It tints the colours. */
export type HaloMood = (typeof MOODS)[number];
/** The surface behind the ring. */
export type HaloTheme = (typeof THEMES)[number];
/** A number, or a function that returns it, read once per frame. */
export type HaloLevel = number | (() => number);

export const MOOD_COLORS: Record<HaloMood, readonly string[]> = {
  positive: ['2fdc9c', '9be870', '27c3b4', '6bf0bd', 'd3ec74'],
  calm: ['4f8dff', '62cdf6', '8286ff', '46b2ff', 'a3d6ff'],
  negative: ['ff4260', 'ff7a52', 'd63a86', 'ff9a6e', 'ff5272'],
};

/** The canvas is this many times as wide as the element: the light spills past the box. */
export const SPILL = 1.8;
/** Most rings or threads the shader draws. */
export const MAX = 16;

/** Lowest, highest, default. `rings` depends on the look. */
export const RANGES = {
  size: [24, 480, 160],
  strength: [0.2, 2, 1],
  speed: [0.2, 3, 1],
  sensitivity: [0.2, 4, 1],
  rings: [1, MAX, 6],
  line: [0.5, 2, 1],
  open: [0, 2, 1],
  bend: [0, 1.5, 1],
  twist: [1, 2, 1],
  glow: [0, 2, 1],
  spot: [0, 2, 1],
  tail: [0.3, 2, 1],
  ripples: [0, 2, 1],
  pull: [0, 1, 0],
} as const;
const RINGS: Record<HaloLook, readonly [number, number, number]> = { glass: RANGES.rings, silk: [6, MAX, 14], mono: [2, 3, 2] };
export type NumberName = keyof typeof RANGES;
export type Settings = { look: HaloLook } & Record<NumberName, number>;

/** A number within its limits, or its default. Rings and turns are whole. */
export function numberOf(name: NumberName, value: string | null, look: HaloLook): number {
  const [min, max, def] = name === 'rings' ? RINGS[look] : RANGES[name], n = parseFloat(value || '');
  const v = n === n ? clamp(n, min, max) : def;
  return name === 'rings' || name === 'twist' ? Math.round(v) : v;
}
/** Below 60 px fewer lines are drawn, so they stay clear. */
export const drawnRings = (rings: number, size: number, look: HaloLook): number => (size < 60 ? Math.min(rings, look === 'silk' ? 6 : 3) : rings);
/** The value when it is a known name, else null. */
export const oneOf = <T extends string>(value: string | null, names: readonly T[]): T | null => (names.indexOf(value as T) < 0 ? null : (value as T));
