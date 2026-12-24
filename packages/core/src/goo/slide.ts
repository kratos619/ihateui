import { Ctrl, rect, shape, type Layer } from './ctrl.js';
import type { IhuiGoo } from './goo.js';
import { badgeRadius, clamp, dropRects, mix, r2, smooth, type Box, type Point } from './layout.js';
import { indexOf, type GooLook, type SlideLook } from './options.js';
import { Spring } from './spring.js';

/** `ihui-goo-change`: the user picked a tab. */
export type GooChangeDetail = { index: number };
/** `ihui-goo-read`: a badge was swallowed. */
export type GooReadDetail = { index: number; count: string };

type Badge = { el: SVGElement; s: Spring; eat: Spring; text: string | null; tag: HTMLElement | null; w: number; h: number };
const SWAP = 'opacity .16s,transform .32s cubic-bezier(.3,1.6,.5,1)';

/** Slide: the chosen-tab marker travels as a drop, and swallows the unread badge of the tab it lands on. */
export class Slide extends Ctrl {
  tabs: HTMLElement[];
  sel: number;
  a: SVGElement;
  b: SVGElement;
  m: SVGElement;
  L = new Spring(0);
  R = new Spring(0);
  dir: 1 | -1 = 1;
  box: Box[] = [];
  spots: Point[] = [];
  rad = 10;
  placed = false;
  dead = false;
  lit: boolean[] = [];
  badges = new Map<HTMLElement, Badge>();

  constructor(host: IhuiGoo, layer: Layer, look: GooLook) {
    super(host, layer, look);
    if (!host.hasAttribute('role')) host.setAttribute('role', 'tablist');
    this.tabs = Array.prototype.filter.call(host.children, (t: Element) => t.getAttribute('role') === 'tab') as HTMLElement[];
    const n = this.tabs.length;
    const asked = indexOf(host.getAttribute('selected'));
    const marked = this.tabs.findIndex((t) => t.getAttribute('aria-selected') === 'true');
    this.sel = clamp(asked !== null ? asked : Math.max(0, marked), 0, Math.max(0, n - 1));
    this.a = shape(layer.g, 'rect');
    this.b = shape(layer.g, 'rect');
    this.m = shape(layer.g, 'rect');
    this.all = [this.L, this.R];
    this.mark();
    this.tabs.forEach((_, j) => this.light(j, j === this.sel, true));
    host.addEventListener('click', this.onClick);
    host.addEventListener('keydown', this.onKey);
    // a count's width is measured again once web fonts have arrived
    const fonts = typeof document !== 'undefined' && (document as Document & { fonts?: { ready: Promise<unknown> } }).fonts;
    if (fonts && fonts.ready)
      fonts.ready.then(() => {
        if (!this.dead) {
          this.measure();
          host.kick();
        }
      });
  }
  onClick = (e: Event): void => {
    const i = this.tabs.indexOf((e.target as Element).closest('[role=tab]') as HTMLElement);
    if (i >= 0) this.select(i, true);
  };
  onKey = (e: KeyboardEvent): void => {
    if (this.tabs.indexOf((e.target as Element).closest('[role=tab]') as HTMLElement) < 0) return;
    const n = this.tabs.length;
    const rtl = getComputedStyle(this.host).direction === 'rtl';
    const k = e.key;
    let i = this.sel;
    if (k === 'ArrowDown' || k === (rtl ? 'ArrowLeft' : 'ArrowRight')) i++;
    else if (k === 'ArrowUp' || k === (rtl ? 'ArrowRight' : 'ArrowLeft')) i--;
    else if (k === 'Home') i = 0;
    else if (k === 'End') i = n - 1;
    else return;
    e.preventDefault();
    i = (i + n) % n;
    this.select(i, true);
    this.tabs[i].focus();
  };
  // ponytail: the icon swap's inline styles stay on a type change; nobody turns a tab bar into a menu.
  destroy(): void {
    this.dead = true;
    this.host.removeEventListener('click', this.onClick);
    this.host.removeEventListener('keydown', this.onKey);
    this.badges.forEach((b) => b.tag && b.tag.remove());
  }
  mark(): void {
    this.tabs.forEach((t, j) => {
      t.setAttribute('aria-selected', String(j === this.sel));
      t.tabIndex = j === this.sel ? 0 : -1;
    });
  }
  /** A tab lights while the liquid is under it; with an outline/filled pair the filled icon shows. */
  light(j: number, on: boolean, now: boolean): void {
    if (this.lit[j] === on) return;
    this.lit[j] = on;
    const t = this.tabs[j];
    t.toggleAttribute('data-lit', on);
    const fill = t.querySelector('[data-goo=on]') as HTMLElement | null;
    const line = t.querySelector('[data-goo=off]') as HTMLElement | null;
    if (fill) Object.assign(fill.style, { gridArea: '1/1', opacity: on ? '1' : '0', transform: on ? '' : 'scale(.6)', transition: now ? 'none' : SWAP });
    if (line) Object.assign(line.style, { gridArea: '1/1', opacity: on ? '' : '1', transition: now ? 'none' : 'opacity .16s' });
    if (line && on && fill) line.style.opacity = '0';
  }
  edges(i: number): [number, number] {
    const b = this.box[i];
    return this.look === 'dot' ? [b.x + b.w / 2 - 5, b.x + b.w / 2 + 5] : [b.x, b.x + b.w];
  }
  measure(): void {
    const h = this.host;
    this.box = this.tabs.map((t) => ({ x: t.offsetLeft, y: t.offsetTop, w: t.offsetWidth, h: t.offsetHeight }));
    // a badge sits on the icon's top-right corner, whatever the icon is (svg, img, font, avatar)
    const hr = h.getBoundingClientRect();
    this.spots = this.tabs.map((t) => {
      const r = (t.querySelector('[data-goo=off]') || t.querySelector('svg, img, i, span') || t).getBoundingClientRect();
      return { x: r.right - hr.left - 2, y: r.top - hr.top + 2 };
    });
    this.badges.forEach((b) => this.size(b));
    if (!this.box.length || !this.box[0].w) return;
    this.rad = parseFloat(getComputedStyle(this.tabs[0]).borderTopLeftRadius) || 10;
    const W = h.offsetWidth;
    const H = h.offsetHeight;
    this.region(-40, -40, W + 80, H + 80);
    this.paint(0, 0, W, H);
    const [l, r] = this.edges(this.sel);
    if (!this.placed) {
      this.placed = true;
      this.L.snap(l);
      this.R.snap(r);
      this.extra = true;
      return;
    }
    // a tab changed size (a label came or went): follow it without restarting the move
    this.L.set(l);
    this.R.set(r);
  }
  select(i: number, user: boolean): void {
    const n = this.tabs.length;
    i = clamp(i, 0, n - 1);
    if (!n || i === this.sel) return;
    this.sel = i;
    this.mark();
    if (user) {
      this.host.setAttribute('selected', String(i));
      this.host.dispatchEvent(new CustomEvent<GooChangeDetail>('ihui-goo-change', { bubbles: true, detail: { index: i } }));
    }
    if (!this.placed) this.tabs.forEach((_, j) => this.light(j, j === i, true));
    else {
      const [l, r] = this.edges(i);
      const right = l > this.L.to;
      this.dir = right ? 1 : -1;
      // the leading edge runs, the trailing edge follows: the drop stretches, thins, catches up
      (right ? this.R : this.L).tune(460, 31);
      (right ? this.L : this.R).tune(150, 19.5);
      this.L.set(l);
      this.R.set(r);
    }
    this.host.kick();
  }
  frame(dt: number, rm: boolean): boolean {
    const busy = this.step(dt, rm);
    const b = this.box[this.sel];
    let cy = 0;
    if (this.placed && b) {
      const L = this.L.x;
      const R = this.R.x;
      const [p, q, mid] = dropRects({ L, R, dir: this.dir, tab: b, look: this.look as SlideLook, rad: this.rad });
      rect(this.a, p.x, p.y, p.w, p.h, p.r);
      rect(this.b, q.x, q.y, q.w, q.h, q.r);
      rect(this.m, mid.x, mid.y, mid.w, mid.h, mid.r);
      cy = p.y + p.h / 2;
      // a label lights while the liquid is under it, so labels the drop crosses flash as it passes
      const cap = p.w;
      this.tabs.forEach((_, j) => {
        const x = this.box[j];
        const c = x.x + x.w / 2;
        const on = this.look === 'dot' ? j === this.sel && Math.abs((L + R) / 2 - c) < x.w / 2 : c > L + cap * 0.3 && c < R - cap * 0.3;
        this.light(j, on, rm);
      });
    }
    return this.badgesFrame(cy) || busy;
  }
  size(b: Badge): void {
    const r0 = badgeRadius(this.host.blur());
    b.w = b.tag ? b.tag.offsetWidth : r0 * 2;
    b.h = b.tag ? b.tag.offsetHeight : r0 * 2;
  }
  /**
   * A badge pops in as a small drop: a dot (data-goo-badge) or a count (data-goo-badge="3"). When its tab is chosen and
   * the liquid has landed, the drop is pulled into the marker and melts; the attribute goes and the element says so
   * (ihui-goo-read). A count's digits ride on top in HTML, so they stay sharp.
   */
  badgesFrame(cy: number): boolean {
    let busy = false;
    this.tabs.forEach((t, j) => {
      const want = t.hasAttribute('data-goo-badge');
      const text = (t.getAttribute('data-goo-badge') || '').trim();
      let b = this.badges.get(t);
      if (want && !b) {
        b = { el: shape(this.layer.g, 'rect'), s: new Spring(0, 320, 13), eat: new Spring(0, 140, 17), text: null, tag: null, w: 0, h: 0 }; // on top of the marker
        b.el.style.fill = 'var(--ihui-goo-badge,#e11d48)';
        this.badges.set(t, b);
        this.all.push(b.s, b.eat);
      }
      if (!b) return;
      if (want && text !== b.text) {
        if (b.text !== null && b.eat.to === 0) b.s.kick(5); // a new count bumps the badge
        b.text = text;
        if (text && !b.tag) {
          b.tag = document.createElement('span');
          b.tag.className = 'count';
          b.tag.setAttribute('aria-hidden', 'true');
          this.layer.root.append(b.tag);
        }
        if (!text && b.tag) {
          b.tag.remove();
          b.tag = null;
        }
        if (b.tag) b.tag.textContent = text;
        this.size(b);
        busy = true;
      }
      b.s.set(want ? 1 : 0);
      const p = this.spots[j];
      const e = clamp(b.eat.x, 0, 1);
      if (this.placed && p) {
        // swallowed only once the liquid has landed on its tab, so the eye is already there
        const [l, r] = this.edges(j);
        if (want && j === this.sel && Math.abs(this.L.x - l) < 3 && Math.abs(this.R.x - r) < 3) b.eat.set(1);
        const k = Math.max(0, b.s.x) * (1 - e);
        const o = b.tag ? 3 : 0;
        const x = mix(p.x + o, (this.L.x + this.R.x) / 2, e);
        const y = mix(p.y - o, cy, e);
        rect(b.el, x - (b.w * k) / 2, y - (b.h * k) / 2, b.w * k, b.h * k, (b.h * k) / 2);
        if (b.tag) {
          b.tag.style.transform = `translate(${r2(x)}px,${r2(y)}px) translate(-50%,-50%) scale(${r2(k)})`;
          b.tag.style.opacity = String(r2(1 - smooth(e / 0.3))); // the digits go first, the drop carries on
        }
      } else if (b.tag) b.tag.style.opacity = '0';
      busy = busy || !b.s.still || !b.eat.still;
      if (b.eat.x > 0.96 || (!want && b.s.x < 0.02)) {
        const gone = b;
        this.layer.g.removeChild(gone.el);
        if (gone.tag) gone.tag.remove();
        this.badges.delete(t);
        this.all = this.all.filter((s) => s !== gone.s && s !== gone.eat);
        if (want) {
          t.removeAttribute('data-goo-badge');
          this.host.dispatchEvent(new CustomEvent<GooReadDetail>('ihui-goo-read', { bubbles: true, detail: { index: j, count: text } }));
        }
      }
    });
    return busy;
  }
}
