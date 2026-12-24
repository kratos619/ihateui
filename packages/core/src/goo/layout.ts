// Pure layout maths for ihui-goo, ported from the approved prototype.
import type { SlideLook, SplitLook } from './options.js';

export type Point = { x: number; y: number };
export type Box = { x: number; y: number; w: number; h: number };
export type Rect = Box & { r: number };

const LINES: { [look: string]: [number, number] | undefined } = { right: [1, 0], left: [-1, 0], up: [0, -1], down: [0, 1] };
export const clamp = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
export const smooth = (t: number): number => {
  t = clamp(t, 0, 1);
  return t * t * (3 - 2 * t);
};
export const r2 = (v: number): number => Math.round(v * 100) / 100;

/** Edges bridge under ~1.4 sigma, so drops at rest keep ~2.1 sigma apart. */
export const gapOf = (sigma: number): number => Math.ceil(2.1 * sigma);

/** Drop centres, from the trigger's centre. T and I are the trigger's and an item's widths. */
export function splitOffsets(look: SplitLook, n: number, T: number, I: number, sigma: number): Point[] {
  const gap = gapOf(sigma);
  const d = LINES[look];
  const corner = look === 'corner';
  const spread = corner ? Math.PI / 2 : (Math.min(150, 52 * (n - 1)) * Math.PI) / 180;
  const step = n > 1 ? spread / (n - 1) : 0;
  // far enough out that neighbours on the arc keep the same gap as in a line
  const R = Math.max(T / 2 + I / 2 + gap + 4 + n * 4, step ? (I + gap) / (2 * Math.sin(step / 2)) : 0);
  const out: Point[] = [];
  for (let i = 0; i < n; i++) {
    if (d) {
      const r = T / 2 + gap + I / 2 + i * (I + gap);
      out.push({ x: d[0] * r, y: d[1] * r });
    } else {
      const a = (corner ? (n > 1 ? Math.PI : Math.PI * 1.25) : -Math.PI / 2 - spread / 2) + i * step;
      out.push({ x: Math.cos(a) * R, y: Math.sin(a) * R });
    }
  }
  return out;
}

/** In a line the far drop leaves first and the near one comes home first: no drop passes through another. */
export function splitDelay(look: SplitLook, n: number, i: number, open: boolean): number {
  const k = open !== !!LINES[look] ? i : n - 1 - i;
  return open ? 60 + k * 45 : k * 36;
}
/** In a line a bouncing drop would touch its neighbour. */
export const splitDamping = (look: SplitLook): number => (LINES[look] ? 24 : 17);

/** The marker between edges L and R: left cap, right cap and the bridge between them. */
export function dropRects(o: { L: number; R: number; dir: 1 | -1; tab: Box; look: SlideLook; rad: number }): [Rect, Rect, Rect] {
  const { L, R, tab: b } = o;
  const dot = o.look === 'dot';
  const h0 = dot ? 10 : b.h;
  const w0 = dot ? 10 : b.w;
  const cy = dot ? b.y + b.h - 7 : b.y + b.h / 2;
  const w = Math.max(1, R - L);
  // a dot measures its stretch against a fixed 24 px, so a hop to the next tab necks and a long jump splits
  const stretch = Math.max(1, w / (dot ? 24 : w0));
  const cap = Math.min(w, w0 * (dot ? 1 : 0.9));
  // volume is kept: the longer the drop, the thinner its middle; the leading end stays full
  const keep = dot ? 0.82 : 0.72; // small drops shrink less, or they fall under the goo threshold
  const ht = h0 * (keep + (1 - keep) / stretch);
  const hm = h0 * clamp(1.2 / Math.pow(stretch, 0.75), dot ? 0.4 : 0.3, 1);
  const hL = o.dir < 0 ? h0 : ht;
  const hR = o.dir > 0 ? h0 : ht;
  const rr = (hh: number) => (dot ? hh / 2 : Math.min(hh / 2, o.rad + 1)); // the marker follows the tab's own corners
  return [
    { x: L, y: cy - hL / 2, w: cap, h: hL, r: rr(hL) },
    { x: R - cap, y: cy - hR / 2, w: cap, h: hR, r: rr(hR) },
    { x: L + cap / 2, y: cy - hm / 2, w: Math.max(0, w - cap), h: hm, r: hm / 2 },
  ];
}

/** Smaller than ~1.6 sigma and the goo would erase it. */
export const badgeRadius = (sigma: number): number => Math.max(6, 1.75 * sigma);
