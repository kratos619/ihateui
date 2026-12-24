import { Ctrl, put, rect, shape, type Layer } from './ctrl.js';
import type { IhuiGoo } from './goo.js';
import { mix, r2, smooth } from './layout.js';
import type { GooLook } from './options.js';
import { Spring } from './spring.js';

type Goal = { top: number; cx: number; bw: number; bh: number; bury: number };
type Size = { px: number; py: number; pw: number; ph: number; bx: number; by: number; bw: number; bh: number; W: number; H: number };

/** Grow: a status pill pours into a card. */
export class Grow extends Ctrl {
  pill: HTMLElement | null;
  body: HTMLElement | null;
  bShape: SVGElement;
  pShape: SVGElement;
  sat: SVGElement;
  pw = new Spring(0, 300, 24); // the pill's width follows its label
  bury = new Spring(0, 300, 26); // the pill reaches down into the body, hiding its round bottom
  swell = new Spring(0, 380, 12); // px, the pill's wobble
  top = new Spring(0, 420, 24); // the body: the drop falls first...
  cx = new Spring(0, 320, 26);
  bw = new Spring(0, 240, 19); // ...then spreads...
  bh = new Spring(0, 200, 16); // ...then fills
  out = new Spring(0, 120, 14); // the working drip
  m: Size | null = null;

  constructor(host: IhuiGoo, layer: Layer, look: GooLook) {
    super(host, layer, look);
    this.pill = host.querySelector('[data-goo=pill]');
    this.body = host.querySelector('[data-goo=body]');
    this.bShape = shape(layer.g, 'rect');
    this.pShape = shape(layer.g, 'rect');
    this.sat = shape(layer.g, 'circle');
    this.all = [this.pw, this.bury, this.swell, this.top, this.cx, this.bw, this.bh, this.out];
    if (this.pill) this.pill.addEventListener('click', this.onClick);
    this.open(host.open, true);
  }
  onClick = (): void => {
    this.host.ask(!this.host.open);
  };
  destroy(): void {
    if (this.pill) this.pill.removeEventListener('click', this.onClick);
    if (this.body) this.body.style.opacity = this.body.style.filter = this.body.style.transform = '';
  }
  /** Where the pill's centre is: left pills grow from their left edge. */
  pc(pw: number): number {
    const m = this.m as Size;
    return this.look === 'left' ? m.px + pw / 2 : m.px + m.pw / 2;
  }
  goal(on: boolean): Goal {
    const m = this.m as Size;
    const d = m.ph * 0.62;
    return on
      ? { top: m.by, cx: m.bx + m.bw / 2, bw: m.bw, bh: m.bh, bury: 22 }
      : { top: m.py + (m.ph - d) / 2, cx: this.pc(m.pw), bw: d, bh: d, bury: 0 };
  }
  measure(): void {
    const p = this.pill;
    const b = this.body;
    if (!p || !b || !p.offsetWidth || !b.offsetWidth) return;
    const first = !this.m;
    const h = this.host;
    this.m = { px: p.offsetLeft, py: p.offsetTop, pw: p.offsetWidth, ph: p.offsetHeight, bx: b.offsetLeft, by: b.offsetTop, bw: b.offsetWidth, bh: b.offsetHeight, W: h.offsetWidth, H: h.offsetHeight };
    const { W, H } = this.m;
    this.region(-40, -40, W + 80, H + 80);
    this.paint(0, 0, W, H);
    this.pw.set(this.m.pw);
    if (first) {
      this.pw.snap();
      this.open(h.open, true);
    } else if (!this.q.length) {
      // the body or the pill changed size: follow it without restarting the move
      const g = this.goal(h.open);
      this.top.set(g.top);
      this.cx.set(g.cx);
      this.bw.set(g.bw);
      this.bh.set(g.bh);
      this.bury.set(g.bury);
    }
  }
  open(on: boolean, now: boolean): void {
    if (this.pill) this.pill.setAttribute('aria-expanded', String(on));
    if (this.body) this.body.toggleAttribute('inert', !on);
    this.q = [];
    if (!this.m) return;
    if (now) {
      const g = this.goal(on);
      this.top.snap(g.top);
      this.cx.snap(g.cx);
      this.bw.snap(g.bw);
      this.bh.snap(g.bh);
      this.bury.snap(g.bury);
      this.extra = true;
      return;
    }
    // each target is read when its turn comes, so a size change meanwhile is followed
    const go = (ms: number, s: Spring, k: keyof Goal) => this.later(ms, () => s.set(this.goal(on)[k]));
    if (on) {
      this.swell.kick(-40); // the pill tightens, then lets go
      go(0, this.top, 'top');
      go(40, this.cx, 'cx');
      go(70, this.bw, 'bw');
      go(120, this.bh, 'bh');
      go(60, this.bury, 'bury');
    } else {
      go(0, this.bh, 'bh');
      go(60, this.bw, 'bw');
      go(60, this.cx, 'cx');
      go(110, this.top, 'top');
      go(150, this.bury, 'bury');
      this.later(330, () => this.swell.kick(70)); // gulp as the card drains back in
    }
  }
  frame(dt: number, rm: boolean): boolean {
    const working = this.host.state === 'working' && !this.host.open;
    this.out.set(working ? 1 : 0);
    const busy = this.step(dt, rm) || (working && !rm);
    const m = this.m;
    if (!m || !this.body) return busy;
    const { ph, py } = m;
    const pw = this.pw.x;
    const sw = this.swell.x;
    const pc = this.pc(pw);
    rect(this.pShape, pc - pw / 2 - sw, py - sw, pw + sw * 2, ph + this.bury.x + sw * 2, ph / 2 + sw);
    // while working, a drop swells out of the pill's end, pinches off and is pulled back
    const a = this.out.x;
    const sr = ph * 0.2;
    const cyc = 0.5 - 0.5 * Math.cos((this.t * Math.PI * 2) / 1.5);
    put(this.sat, { cx: pc + pw / 2 - sr * 1.3 + cyc * a * sr * 3.4, cy: py + ph / 2, r: a < 0.02 ? 0 : sr * mix(0.4, 1, a) });
    const w = Math.max(0, this.bw.x);
    const h = Math.max(0, this.bh.x);
    rect(this.bShape, this.cx.x - w / 2, this.top.x, w, h, 22);
    // the card's content arrives once the liquid has nearly filled its box
    const f = smooth((h / (m.bh || 1) - 0.6) / 0.34);
    const s = this.body.style;
    s.opacity = String(r2(f));
    s.filter = f > 0.02 && f < 0.98 ? `blur(${r2((1 - f) * 6)}px)` : '';
    s.transform = `translateY(${r2((1 - f) * -8)}px) scale(${r2(0.97 + 0.03 * f)})`;
    return busy;
  }
}
