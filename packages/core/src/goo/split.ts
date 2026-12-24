import { Ctrl, ellipse, put, shape, type Layer } from './ctrl.js';
import type { IhuiGoo } from './goo.js';
import { mix, r2, smooth, splitDamping, splitDelay, splitOffsets, type Point } from './layout.js';
import { LOOKS, type GooLook, type SplitLook } from './options.js';
import { Spring } from './spring.js';

const style = (el: HTMLElement, k: 'transform' | 'opacity' | 'filter', v: string): void => {
  if (el.style[k] !== v) el.style[k] = v;
};

/** Split: a button bursts into action droplets. */
export class Split extends Ctrl {
  trigger: HTMLElement | null;
  icon: HTMLElement | null;
  items: HTMLElement[];
  tShape: SVGElement;
  iShapes: SVGElement[];
  swell = new Spring(1, 420, 13); // a wobbly body: inhales, recoils, gulps
  rot = new Spring(0, 260, 22);
  ps: Spring[]; // travel 0..1
  ss: Spring[]; // droplet size, a touch later
  near: boolean[];
  T = 0;
  I = 0;
  cx = 0;
  cy = 0;
  off: Point[] = [];
  want: SplitLook | null = null;
  isOpen = false;

  constructor(host: IhuiGoo, layer: Layer, look: GooLook) {
    super(host, layer, look);
    this.trigger = host.querySelector('[data-goo=trigger]');
    this.icon = this.trigger && this.trigger.querySelector('[data-goo=icon]');
    // a wrapped icon would sit on a text baseline, off centre, and turn about the wrong point (::slotted cannot reach it)
    if (this.icon) this.icon.style.display = 'grid';
    this.items = Array.prototype.slice.call(host.querySelectorAll('[data-goo=item]'));
    this.tShape = shape(layer.g, 'circle');
    this.iShapes = this.items.map(() => shape(layer.g, 'ellipse'));
    this.ps = this.items.map(() => new Spring(0, 250, 17));
    this.ss = this.items.map(() => new Spring(0, 190, 16));
    this.all = [this.swell, this.rot, ...this.ps, ...this.ss];
    this.near = this.items.map(() => true);
    host.addEventListener('click', this.onClick);
    host.addEventListener('keydown', this.onKey);
    this.open(host.open, true);
  }
  onClick = (e: Event): void => {
    const t = e.target as Element;
    if (t.closest('[data-goo=item]')) {
      if (this.host.open && this.host.ask(false) && this.trigger) this.trigger.focus();
    } else if (t.closest('[data-goo=trigger]')) this.host.ask(!this.host.open);
  };
  onKey = (e: KeyboardEvent): void => {
    if (e.key === 'Escape' && this.host.open && this.host.ask(false) && this.trigger) this.trigger.focus();
  };
  destroy(): void {
    this.host.removeEventListener('click', this.onClick);
    this.host.removeEventListener('keydown', this.onKey);
    for (const el of [this.trigger, this.icon, ...this.items]) if (el) el.style.transform = el.style.opacity = el.style.filter = '';
    if (this.icon) this.icon.style.display = '';
  }
  measure(): void {
    const t = this.trigger;
    const T = t ? t.offsetWidth : 0;
    if (!t || !T) return;
    const n = this.items.length;
    const I = (this.items[0] && this.items[0].offsetWidth) || T * 0.8;
    const look = this.look as SplitLook;
    this.T = T;
    this.I = I;
    this.cx = t.offsetLeft + T / 2;
    this.cy = t.offsetTop + t.offsetHeight / 2;
    this.ps.forEach((p) => p.tune(250, splitDamping(look)));
    this.off = splitOffsets(look, n, T, I, this.host.blur());
    const xs = [0, ...this.off.map((o) => o.x)];
    const ys = [0, ...this.off.map((o) => o.y)];
    const e = Math.max(T, I) / 2;
    const x0 = this.cx + Math.min(...xs) - e;
    const y0 = this.cy + Math.min(...ys) - e;
    const w = this.cx + Math.max(...xs) + e - x0;
    const h = this.cy + Math.max(...ys) + e - y0;
    this.paint(x0, y0, w, h);
    // the filter works only where the shapes can reach, plus room for the blur, a stretched drop and the shadow
    this.region(x0 - 40, y0 - 40, w + 80, h + 80);
  }
  /** A new direction waits until every drop is home, so nothing jumps. */
  relook(look: GooLook): void {
    if ((LOOKS.split as readonly string[]).indexOf(look) >= 0) {
      this.want = look as SplitLook;
      this.extra = true;
    }
  }
  open(on: boolean, now: boolean): void {
    const n = this.items.length;
    this.isOpen = on;
    this.q = [];
    if (this.trigger) this.trigger.setAttribute('aria-expanded', String(on));
    this.items.forEach((it) => {
      it.tabIndex = on ? 0 : -1;
      it.toggleAttribute('inert', !on);
    });
    if (now) {
      this.ps.forEach((p) => p.snap(on ? 1 : 0));
      this.ss.forEach((s) => s.snap(on ? 1 : 0));
      this.rot.snap(on ? 45 : 0);
      this.extra = true;
      return;
    }
    this.rot.set(on ? 45 : 0);
    if (on) this.swell.kick(-1.7); // inhale before the burst
    this.items.forEach((_, i) => {
      this.later(splitDelay(this.look as SplitLook, n, i, on), () => {
        this.ps[i].set(on ? 1 : 0);
        this.ss[i].set(on ? 1 : 0);
        if (on) this.swell.kick(-0.55); // each drop that leaves takes a little mass
      });
    });
  }
  frame(dt: number, rm: boolean): boolean {
    if (this.want && this.ps.every((p) => p.x < 0.02)) {
      this.look = this.want;
      this.want = null;
      this.measure();
    }
    let busy = this.step(dt, rm);
    const { T, I, cx, cy } = this;
    if (!T || !this.trigger) return busy;
    const s0 = this.swell.x;
    put(this.tShape, { cx, cy, r: (T / 2) * s0 });
    style(this.trigger, 'transform', `scale(${r2(s0)})`);
    if (this.icon) style(this.icon, 'transform', `rotate(${r2(this.rot.x)}deg)`);
    this.items.forEach((it, i) => {
      const p = this.ps[i].x;
      const o = this.off[i];
      const dist = Math.hypot(o.x, o.y);
      const x = cx + o.x * p;
      const y = cy + o.y * p;
      const sz = mix(0.42, 1, Math.max(0, this.ss[i].x));
      const r = (I / 2) * sz;
      // a drop in flight stretches along its path and thins across it
      const st = Math.min(0.28, Math.abs(this.ps[i].v) * dist * 0.00045);
      ellipse(this.iShapes[i], x, y, r * (1 + st), r / (1 + st * 0.6), (Math.atan2(o.y, o.x) * 180) / Math.PI);
      const gap = Math.hypot(x - cx, y - cy) - (T / 2) * s0 - r;
      const vis = smooth((gap + 2) / 14); // the icon shows once the drop has pinched off
      style(it, 'transform', `translate(${r2(x - cx)}px, ${r2(y - cy)}px) scale(${r2(sz)})`);
      style(it, 'opacity', String(r2(vis)));
      style(it, 'filter', vis > 0.02 && vis < 0.98 ? `blur(${r2((1 - vis) * 4)}px)` : '');
      const near = gap < 0;
      if (near && !this.near[i] && !this.isOpen) {
        this.swell.kick(1.3); // gulp
        busy = true;
      }
      this.near[i] = near;
    });
    return busy;
  }
}
