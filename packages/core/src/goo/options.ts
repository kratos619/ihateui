// Attribute parsing and colour helpers for ihui-goo. Pure; safe without a DOM.
export const TYPES = ['split', 'grow', 'slide'] as const;
export const LOOKS = {
  split: ['arc', 'corner', 'right', 'left', 'up', 'down'],
  grow: ['center', 'left'],
  slide: ['pill', 'bar', 'dot'],
} as const;

export type GooType = (typeof TYPES)[number];
export type SplitLook = (typeof LOOKS.split)[number];
export type GrowLook = (typeof LOOKS.grow)[number];
export type SlideLook = (typeof LOOKS.slide)[number];
export type GooLook = SplitLook | GrowLook | SlideLook;
export type Rgb = [number, number, number];

const has = (list: readonly string[], v: string | null): boolean => v !== null && list.indexOf(v) >= 0;

export const typeOf = (v: string | null): GooType => (has(TYPES, v) ? (v as GooType) : 'split');
export const lookOf = (type: GooType, v: string | null): GooLook => {
  const list: readonly GooLook[] = LOOKS[type];
  return has(list, v) ? (v as GooLook) : list[0];
};
/** On unless absent or "false": React 16-18 and Vue (before upgrade) write booleans as strings. */
export const isOn = (v: string | null): boolean => v !== null && v !== 'false';
export const rangeOf = (v: string | null, min: number, max: number, def: number): number => {
  const n = v === null ? NaN : parseFloat(v);
  return n === n ? Math.min(max, Math.max(min, n)) : def;
};
/** A whole number from 0, else null. */
export const indexOf = (v: string | null): number | null => (v !== null && /^\d+$/.test(v.trim()) ? +v : null);

/** Blur radius before the goo scale. */
export const sigmaOf = (type: GooType, look: GooLook): number =>
  type === 'split' ? 10 : type === 'grow' ? 9 : look === 'bar' ? 4 : look === 'dot' ? 3 : 7;
export const glossDefault = (look: GooLook): boolean => look !== 'bar';

// ponytail: Orb and Wave have the same one-pixel read; copied, not shared, so their bundles stay as published.
let pixel: CanvasRenderingContext2D | null | undefined;
/** Any CSS colour as rgb, or null when it is fully transparent or unreadable. */
export function rgbOf(css: string): Rgb | null {
  let c: ArrayLike<number> = (css.match(/[\d.]+/g) || []).map(Number);
  if (css.indexOf('rgb') !== 0) {
    // oklch(), lab(), color(), hex...: paint one pixel and read it back
    if (pixel === undefined) pixel = typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    if (!pixel) return null;
    pixel.clearRect(0, 0, 1, 1);
    pixel.fillStyle = 'rgba(0,0,0,0)';
    pixel.fillStyle = css;
    pixel.fillRect(0, 0, 1, 1);
    const d = pixel.getImageData(0, 0, 1, 1).data;
    c = [d[0], d[1], d[2], d[3]];
  }
  return c.length < 3 || c[3] === 0 ? null : [c[0], c[1], c[2]];
}
/** `t` of `a` over `b`. */
export const mixRgb = (a: Rgb, b: Rgb, t: number): string =>
  `rgb(${a.map((v, i) => Math.round(v * t + b[i] * (1 - t))).join(', ')})`;
