// Names, limits and sizes for ihui-vox. Pure; safe without a DOM.
export const LOOKS = ['glow', 'ridge', 'dots'] as const;
export const STATES = ['idle', 'listening', 'thinking', 'speaking', 'off'] as const;
export const THEMES = ['dark', 'light'] as const;
/** `glow`: a soft bloom with a lit crest. `ridge`: fine lines, one behind the other. `dots`: the bloom as a halftone. */
export type VoxLook = (typeof LOOKS)[number];
/** What the voice is doing. `off` fades out and stops all work. */
export type VoxState = (typeof STATES)[number];
/** The surface under the light. */
export type VoxTheme = (typeof THEMES)[number];
/** 0 to 1, or a function that returns it, read once per frame. */
export type VoxLevel = number | (() => number);

/** Parts of the voice, low to high. */
export const BANDS = 8;
/** Ridge: how many lines, and the seconds between one line and the next. */
export const ROWS = 12;
export const ROW_AGE = 0.062;

export const clamp = (v: number, min = 0, max = 1): number => Math.min(max, Math.max(min, v));
/** The value when it is a known name, else the first name. */
export const pick = <T extends string>(value: string | null, names: readonly T[]): T => {
  const i = names.indexOf(value as T);
  return names[i < 0 ? 0 : i];
};
/** A number within its limits, else 1. */
export const rangeOf = (value: string | null, min: number, max: number): number => {
  const n = parseFloat(value || '');
  return n === n ? clamp(n, min, max) : 1;
};
