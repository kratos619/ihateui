import type { IhuiGoo } from './goo.js';
import { clamp, r2 } from './layout.js';
import type { GooLook } from './options.js';
import type { Spring } from './spring.js';

/** The element's shadow parts that a controller draws into. */
export interface Layer {
  root: ShadowRoot;
  svg: SVGSVGElement;
  filter: SVGFilterElement;
  grad: SVGLinearGradientElement;
  g: SVGGElement;
  slot: HTMLSlotElement;
}

type Attrs = { [name: string]: string | number };
const written = new WeakMap<Element, Attrs>();

export function shape(g: SVGGElement, tag: string): SVGElement {
  return g.appendChild(document.createElementNS('http://www.w3.org/2000/svg', tag));
}
/** Every write is dirty-checked: WebKit repaints a filter on any write. A size that is not a number is skipped. */
export function put(el: Element, attrs: Attrs): void {
  let last = written.get(el);
  if (!last) written.set(el, (last = {}));
  for (const k in attrs) {
    let v = attrs[k];
    if (typeof v === 'number') {
      if (!isFinite(v)) continue;
      v = r2(v);
    }
    if (last[k] !== v) {
      last[k] = v;
      el.setAttribute(k, String(v));
    }
  }
}
export function rect(el: Element, x: number, y: number, w: number, h: number, r: number): void {
  w = Math.max(0, w);
  h = Math.max(0, h);
  put(el, { x, y, width: w, height: h, rx: clamp(r, 0, Math.min(w, h) / 2) });
}
/** Placed with cx/cy and turned about its own centre: a translate would carry a userSpace gradient along with the drop. */
export function ellipse(el: Element, cx: number, cy: number, rx: number, ry: number, deg: number): void {
  put(el, { cx, cy, rx: Math.max(0, rx), ry: Math.max(0, ry), transform: `rotate(${r2(deg)} ${r2(cx)} ${r2(cy)})` });
}

/** One type's motion: a small clock with delayed jobs, and the springs it settles. */
export abstract class Ctrl {
  t = 0;
  q: { at: number; fn: () => void }[] = [];
  all: Spring[] = [];
  /** Keep the loop awake for one more frame. */
  extra = false;
  /** Slide's chosen tab. */
  sel?: number;
  constructor(public host: IhuiGoo, public layer: Layer, public look: GooLook) {}
  later(ms: number, fn: () => void): void {
    this.q.push({ at: this.t + ms / 1000, fn });
  }
  step(dt: number, rm: boolean): boolean {
    this.t += dt;
    if (this.q.length) {
      const due = rm ? this.q : this.q.filter((j) => j.at <= this.t);
      this.q = rm ? [] : this.q.filter((j) => j.at > this.t);
      due.forEach((j) => j.fn());
    }
    let busy = this.q.length > 0 || this.extra;
    this.extra = false;
    for (const s of this.all) {
      if (rm) {
        s.snap();
        continue;
      }
      s.step(dt);
      if (s.still) s.snap();
      else busy = true;
    }
    return busy;
  }
  region(x: number, y: number, w: number, h: number): void {
    put(this.layer.filter, { x, y, width: w, height: h });
  }
  /** A gradient is painted in space across the shapes' whole reach, so a drop changes colour as it travels. */
  paint(x: number, y: number, w: number, h: number): void {
    put(this.layer.grad, { x1: x, y1: y, x2: x + w, y2: y + h });
  }
  abstract measure(): void;
  abstract frame(dt: number, rm: boolean): boolean;
  open?(on: boolean, now: boolean): void;
  select?(i: number, user: boolean): void;
  relook?(look: GooLook): void;
  destroy(): void {}
}
