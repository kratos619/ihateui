// Colours of the wave: palettes, tones, OKLab, and whether the page behind is light.

export const TYPES = ['vertical', 'horizontal', 'center', 'diagonal'] as const;
export const TONE_NAMES = ['success', 'info', 'warning', 'danger'] as const;
export const PALETTE_NAMES = ['spectrum', 'aurora', 'ember', 'iris', 'mono'] as const;
/** How the front moves: a dome rising, a sweep across, a ring, or a sheet from a corner. */
export type WaveType = (typeof TYPES)[number];
/** How it went. Each tone has its own colours and feel. */
export type WaveTone = (typeof TONE_NAMES)[number];
/** Colour set. */
export type WavePalette = (typeof PALETTE_NAMES)[number];

/** Multipliers on a type's tuning; `pace` multiplies speed. */
export type Feel = Partial<Record<'band' | 'rim' | 'disp' | 'amp' | 'dots' | 'pace', number>>;

// Beam's palettes, the orb's iris, and a silver mono.
export const PALETTES: Record<WavePalette, readonly string[]> = {
  spectrum: ['ff5c8a', '9b6bff', '3ec6ff', '3fdcae', 'ffb057'],
  aurora: ['2ee6c5', '3e8bff', '9d6bff', '35d0ff', '5ef0a0'],
  ember: ['ff4d3d', 'ff8a2a', 'ffc94a', 'ff5f7e', 'ff7a45'],
  iris: ['9a83f7', '4f9dff', 'c9a6f5', '8b6cf7', '86a4ff'],
  mono: ['ffffff', 'b9bdc8', 'eceef3', '8e93a0', 'd6d9e1'],
};

// Success celebrates, info stays calm, warning and danger drop the sparks, keep to one
// colour family and move a little quicker.
export const TONES: Record<WaveTone, { palette: readonly string[]; feel: Feel }> = {
  success: { palette: ['2fd27a', '3fe0b0', '1fb86a', '9af0b4', '22c7a4'], feel: { dots: 1.2 } },
  info: { palette: ['3e8bff', '5ec8ff', '2f6bff', '9cc8ff', '38b2ff'], feel: { band: 0.85, amp: 0.85, dots: 0.5 } },
  warning: { palette: ['ffb020', 'ffcc4d', 'ff9a1f', 'ffdc85', 'f5a524'], feel: { band: 0.8, rim: 0.85, disp: 0.5, dots: 0, pace: 1.1 } },
  danger: { palette: ['ff3b4e', 'ff6b6b', 'e5274a', 'ff9a9a', 'ff4f7a'], feel: { band: 0.75, rim: 0.85, disp: 0.35, amp: 0.9, dots: 0, pace: 1.25 } },
};

function oklab(hex: string): number[] {
  const n = parseInt(hex, 16);
  const f = (c: number) => {
    c /= 255;
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  const r = f((n >> 16) & 255), g = f((n >> 8) & 255), b = f(n & 255);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}

/** Five hex colours as OKLab, three numbers each, for the shader. */
export const paletteOf = (hex: readonly string[]): Float32Array => new Float32Array(hex.map(oklab).reduce((a, c) => a.concat(c), [] as number[]));

const smooth = (a: number, b: number, x: number): number => {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
};

// ponytail: Orb has the same one-pixel check (player.ts isDark); copied, not shared, so ihui-orb.min.js stays as published.
let pixel: CanvasRenderingContext2D | null | undefined;
/** 1 on a light page, 0 on a dark one, from any CSS colour. */
export function lightOf(css: string): number {
  let rgb: ArrayLike<number> = (css.match(/[\d.]+/g) || []).map(Number);
  if (css.indexOf('rgb') !== 0) {
    // oklch(), lab(), color(), hex...: paint one pixel and read it back
    if (pixel === undefined) pixel = typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    if (pixel) {
      pixel.clearRect(0, 0, 1, 1);
      pixel.fillStyle = '#fff';
      pixel.fillStyle = css;
      pixel.fillRect(0, 0, 1, 1);
      rgb = pixel.getImageData(0, 0, 1, 1).data;
    } else if (css.indexOf('color(') === 0) rgb = Array.prototype.map.call(rgb, (n: number) => n * 255) as number[];
  }
  if (rgb.length < 3) return 1;
  return smooth(0.35, 0.6, (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) / 255);
}
