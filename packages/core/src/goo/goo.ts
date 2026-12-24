import { define } from '../define.js';
import type { Ctrl, Layer } from './ctrl.js';
import { filterMarkup } from './filter.js';
import { clamp } from './layout.js';
import { glossDefault, indexOf, isOn, lookOf, mixRgb, rangeOf, rgbOf, sigmaOf, typeOf, type GooLook, type GooType, type Rgb } from './options.js';
import { Grow } from './grow.js';
import { Slide } from './slide.js';
import { Split } from './split.js';

export type { GooLook, GooType, GrowLook, SlideLook, SplitLook } from './options.js';
/** `ihui-goo-toggle`: the user is opening or closing it. Cancelable; fired before the change. */
export type GooToggleDetail = { open: boolean };
export type { GooChangeDetail, GooReadDetail } from './slide.js';

const SPLIT = ':host(:not([type=grow]):not([type=slide])) ';
const GROW = ':host([type=grow]) ';
const SLIDE = ':host([type=slide]) ';
const BAR = ':host([type=slide][look=bar]) ';
const styles =
  ':host{position:relative;display:inline-grid;isolation:isolate;vertical-align:middle;-webkit-tap-highlight-color:transparent}:host([hidden]){display:none}' +
  '.layer{position:absolute;left:0;top:0;width:100%;height:100%;overflow:visible;pointer-events:none;z-index:-1}' +
  'g{fill:var(--ihui-goo-fill,var(--ihui-goo-auto))}:host(:not([type=slide])) slot{color:var(--ihui-goo-ink,var(--ihui-goo-auto-ink))}' +
  '.count{position:absolute;left:0;top:0;display:grid;place-items:center;min-width:18px;height:18px;padding:0 5px;box-sizing:border-box;border-radius:9px;background:var(--ihui-goo-badge,#e11d48);color:var(--ihui-goo-badge-ink,#fff);font:700 11px/1 system-ui,sans-serif;font-variant-numeric:tabular-nums;white-space:nowrap;pointer-events:none}' +
  '::slotted([data-goo=trigger]:focus-visible),::slotted([data-goo=item]:focus-visible),::slotted([data-goo=pill]:focus-visible),::slotted([role=tab]:focus-visible){outline:2px solid;outline-offset:3px}' +
  `${SPLIT}::slotted(*){grid-area:1/1;place-self:center}` +
  `${SPLIT}::slotted([data-goo=trigger]),${SPLIT}::slotted([data-goo=item]){display:grid;place-items:center;margin:0;padding:0;border:0;border-radius:50%;background:none;color:inherit;font:inherit;cursor:pointer}` +
  `${SPLIT}::slotted([data-goo=item]){opacity:0}` +
  `:host([type=grow]){justify-items:center;vertical-align:top}` +
  `${GROW}::slotted([data-goo=pill]){display:flex;align-items:center;white-space:nowrap;margin:0;border:0;background:none;color:inherit;font:inherit;cursor:pointer}` +
  ':host([type=grow][look=left]) ::slotted([data-goo=pill]){justify-self:start}' +
  `${GROW}::slotted([data-goo=body]){margin-top:-2px;opacity:0}` +
  ':host([type=slide]){display:inline-flex;gap:2px;padding:4px;border-radius:14px}' +
  `${SLIDE}::slotted([role=tab]){min-height:36px;margin:0;padding:0 16px;border:0;border-radius:10px;background:none;color:inherit;font:inherit;font-size:14px;font-weight:500;line-height:1;cursor:pointer;opacity:.64;transition:opacity .14s,color .14s}` +
  // a dot sits below its label, so there the label keeps the text colour
  `${SLIDE}::slotted([role=tab][data-lit]){opacity:1}:host([type=slide]:not([look=dot])) ::slotted([role=tab][data-lit]){color:var(--ihui-goo-ink,var(--ihui-goo-auto-ink))}` +
  ':host([type=slide]:not([look=bar]):not([look=dot])) .layer{background:var(--ihui-goo-track,var(--ihui-goo-auto-track));border-radius:inherit}' +
  ':host([type=slide][look=bar]){display:flex;justify-content:space-around;padding:6px 0;border-radius:0}' +
  `${BAR}::slotted([role=tab]){display:grid;place-items:center;width:64px;height:42px;padding:0;border-radius:21px}` +
  ':host([type=slide][look=dot]){padding:0}:host([type=slide][look=dot]) ::slotted([role=tab]){padding:0 14px 14px}' +
  '@media (forced-colors:active){.layer{display:none}::slotted([aria-expanded=true]),::slotted([data-goo=item]:not([inert])),::slotted([aria-selected=true]){outline:2px solid CanvasText}}';

// ponytail: adopt and Base repeat wave.ts, so the published bundles stay byte for byte; share them at the next breaking release.
let sheet: CSSStyleSheet | undefined;
/** Adopt the shared constructed sheet, which a strict CSP allows; returns a <style> fallback where it cannot be constructed. */
function adopt(root: ShadowRoot): string {
  try {
    if (!sheet) {
      sheet = new CSSStyleSheet();
      sheet.replaceSync(styles);
    }
    root.adoptedStyleSheets = [sheet];
    return '';
  } catch {
    return `<style>${styles}</style>`;
  }
}
// Lets the module load where HTMLElement does not exist (SSR, Node).
const Base: typeof HTMLElement =
  typeof HTMLElement === 'undefined' ? (class {} as unknown as typeof HTMLElement) : HTMLElement;

const PROPS = ['type', 'look', 'open', 'selected', 'state', 'gradient', 'gloss', 'goo', 'speed'];
type Make = new (host: IhuiGoo, layer: Layer, look: GooLook) => Ctrl;
const CTRL: { [t: string]: Make } = { split: Split, grow: Grow, slide: Slide };
// Aurora; two stops when the app sets its own colours without a middle one, so no color-mix() is needed.
// Colours go through CSSOM: a strict CSP (style-src without 'unsafe-inline') blocks style attributes in markup.
const STOPS = [
  ['0', 'from', '#4f35d9'],
  ['.5', 'via', '#b0246e'],
  ['1', 'to', '#d1462a'],
];
function paintStops(grad: SVGElement, three: boolean): void {
  grad.textContent = '';
  for (const [at, name, color] of three ? STOPS : [STOPS[0], STOPS[2]]) {
    const stop = document.createElementNS('http://www.w3.org/2000/svg', 'stop');
    stop.setAttribute('offset', at);
    stop.style.setProperty('stop-color', `var(--ihui-goo-${name},${color})`);
    grad.appendChild(stop);
  }
}
let uid = 0;
let motion: MediaQueryList | undefined;
const reduced = (): boolean => typeof matchMedia === 'function' && (motion || (motion = matchMedia('(prefers-reduced-motion: reduce)'))).matches;

// ponytail: one theme watcher per page, never disconnected; with no element connected it does nothing.
const live: IhuiGoo[] = [];
let watching = false;
function watchTheme(): void {
  if (watching) return;
  watching = true;
  const all = () => live.forEach((el) => el.recolor());
  const mo = new MutationObserver(all);
  const opts = { attributes: true, attributeFilter: ['class', 'style', 'data-theme'] };
  mo.observe(document.documentElement, opts);
  if (document.body) mo.observe(document.body, opts);
  if (typeof matchMedia === 'function') matchMedia('(prefers-color-scheme: dark)').onchange = all;
}
const rgb = (c: Rgb): string => `rgb(${c.join(', ')})`;

/** `<ihui-goo>`: liquid motion for a menu button, a status card or tabs. */
export class IhuiGoo extends Base {
  static get observedAttributes(): string[] {
    return PROPS;
  }
  /** @internal A test hook: returns seconds, to freeze or step time. */
  static clock: (() => number) | null = null;

  private layer: Layer;
  private ctrl: Ctrl | null = null;
  private fid: string;
  private raf = 0;
  private last = 0;
  private seen = true;
  private three = true;
  private mo?: MutationObserver;
  private ro?: ResizeObserver;
  private io?: IntersectionObserver;

  constructor() {
    super();
    const id = (this.fid = `ihui-goo-f${++uid}`);
    const root = this.attachShadow({ mode: 'open' });
    root.innerHTML =
      adopt(root) +
      `<svg class="layer" aria-hidden="true"><defs><filter id="${id}" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB"></filter>` +
      `<linearGradient id="${id}-p" gradientUnits="userSpaceOnUse"></linearGradient></defs><g filter="url(#${id})"></g></svg><slot></slot>`;
    const q = (s: string) => root.querySelector(s) as never;
    this.layer = { root, svg: q('svg'), filter: q('filter'), grad: q('linearGradient'), g: q('g'), slot: q('slot') };
    paintStops(this.layer.grad, true);
  }

  /** `split`, `grow` or `slide`. */
  get type(): GooType {
    return typeOf(this.getAttribute('type'));
  }
  set type(v: GooType) {
    this.setAttribute('type', v);
  }
  /** split: `arc corner right left up down`; grow: `center left`; slide: `pill bar dot`. */
  get look(): GooLook {
    return lookOf(this.type, this.getAttribute('look'));
  }
  set look(v: GooLook) {
    this.setAttribute('look', v);
  }
  /** Split and grow: open. `open="false"` is closed. */
  get open(): boolean {
    return isOn(this.getAttribute('open'));
  }
  set open(v: boolean) {
    this.toggleAttribute('open', !!v);
  }
  /** Slide: the chosen tab, by index. */
  get selected(): number {
    const c = this.ctrl;
    return c && c.sel !== undefined ? c.sel : indexOf(this.getAttribute('selected')) || 0;
  }
  set selected(v: number) {
    this.setAttribute('selected', String(v));
  }
  /** Grow: `working` while the app waits. */
  get state(): 'working' | '' {
    return this.getAttribute('state') === 'working' ? 'working' : '';
  }
  set state(v: 'working' | '') {
    if (v) this.setAttribute('state', v);
    else this.removeAttribute('state');
  }
  /** Fill with a gradient set in space, from `--ihui-goo-from` through `-via` to `-to`. */
  get gradient(): boolean {
    return isOn(this.getAttribute('gradient'));
  }
  set gradient(v: boolean) {
    this.toggleAttribute('gradient', !!v);
  }
  /** A top light and a soft shadow. On by default, except for `bar`. */
  get gloss(): boolean {
    const v = this.getAttribute('gloss');
    return v === null ? glossDefault(this.look) : v !== 'false';
  }
  set gloss(v: boolean) {
    // frameworks send the text "false", and null or undefined for a removed prop
    if (v == null) this.removeAttribute('gloss');
    else this.setAttribute('gloss', String(!!v && (v as unknown) !== 'false'));
  }
  /** How far pieces reach for each other, 0.4 to 2. */
  get goo(): number {
    return rangeOf(this.getAttribute('goo'), 0.4, 2, 1);
  }
  set goo(v: number) {
    this.setAttribute('goo', String(v));
  }
  /** 0.25 to 3. */
  get speed(): number {
    return rangeOf(this.getAttribute('speed'), 0.25, 3, 1);
  }
  set speed(v: number) {
    this.setAttribute('speed', String(v));
  }

  connectedCallback(): void {
    // A property set before upgrade is an own property shadowing our setter; replay it. Nothing is built yet, so nothing moves.
    const self = this as unknown as Record<string, unknown>;
    for (const p of PROPS) {
      if (Object.prototype.hasOwnProperty.call(this, p)) {
        const value = self[p];
        delete self[p];
        self[p] = value;
      }
    }
    live.push(this);
    watchTheme();
    this.mo = new MutationObserver((list) => {
      for (const r of list) if (r.type === 'childList' && r.target === this) return this.build();
      this.kick();
    });
    this.mo.observe(this, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-goo-badge'] });
    this.ro = new ResizeObserver(() => {
      if (this.ctrl) this.ctrl.measure();
      this.kick();
    });
    if (typeof IntersectionObserver === 'function') {
      this.io = new IntersectionObserver((es) => {
        this.seen = es[es.length - 1].isIntersecting;
        if (this.seen) this.kick();
      });
      this.io.observe(this);
    }
    this.build();
  }

  disconnectedCallback(): void {
    const i = live.indexOf(this);
    if (i >= 0) live.splice(i, 1);
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    for (const o of [this.mo, this.ro, this.io]) if (o) o.disconnect();
    if (this.ctrl) this.ctrl.destroy();
    this.ctrl = null;
    this.layer.g.innerHTML = '';
  }

  attributeChangedCallback(name: string, was: string | null, now: string | null): void {
    const c = this.ctrl;
    // Before connect, attributes only say where the element starts.
    if (!c || was === now) return;
    if (name === 'type' || (name === 'look' && !c.relook)) return this.build();
    if (name === 'look' && c.relook) c.relook(this.look);
    if (name === 'gloss' || name === 'goo') {
      this.refilter();
      c.measure();
    }
    if (name === 'gradient') this.paintFill();
    if (name === 'open' && isOn(was) !== isOn(now) && c.open) c.open(isOn(now), false);
    if (name === 'selected' && c.select) {
      const i = indexOf(now);
      if (i !== null) c.select(i, false);
    }
    this.kick();
  }

  /** Wakes the frame loop, after a change it cannot see (a size set from script, say). */
  kick(): void {
    if (this.raf || !this.ctrl) return;
    this.last = this.now();
    this.raf = requestAnimationFrame(this.tick);
  }

  /** @internal A user action: asks first with a cancelable `ihui-goo-toggle`, then changes. */
  ask(on: boolean): boolean {
    if (!this.dispatchEvent(new CustomEvent<GooToggleDetail>('ihui-goo-toggle', { bubbles: true, cancelable: true, detail: { open: on } }))) return false;
    this.open = on;
    return true;
  }

  /** @internal The blur radius, goo included. */
  blur(): number {
    return sigmaOf(this.type, this.look) * this.goo;
  }

  /** @internal Reads the default colours from the page: the text colour, and the first background behind the element. */
  recolor(): void {
    if (!this.ctrl || typeof getComputedStyle !== 'function') return;
    const cs = getComputedStyle(this);
    const text = rgbOf(cs.color) || [0, 0, 0];
    let bg: Rgb | null = null;
    for (let n: Node | null = this.parentNode; n && !bg; n = n instanceof ShadowRoot ? n.host : n.parentNode)
      if (n instanceof Element) bg = rgbOf(getComputedStyle(n).backgroundColor);
    if (!bg) bg = text[0] * 0.2126 + text[1] * 0.7152 + text[2] * 0.0722 > 128 ? [0, 0, 0] : [255, 255, 255];
    const slide = this.type === 'slide';
    const look = this.look;
    const soft = mixRgb(text, bg, 0.12);
    const { svg, slot, grad } = this.layer;
    svg.style.setProperty('--ihui-goo-auto', slide && look !== 'bar' ? rgb(text) : soft);
    svg.style.setProperty('--ihui-goo-auto-track', soft);
    slot.style.setProperty('--ihui-goo-auto-ink', rgb(slide && look === 'pill' ? bg : text));
    const set = (n: string) => !!cs.getPropertyValue(`--ihui-goo-${n}`).trim();
    const three = set('via') || !(set('from') || set('to'));
    if (three !== this.three) {
      this.three = three;
      paintStops(grad, three);
    }
  }

  private build(): void {
    if (this.ctrl) this.ctrl.destroy();
    this.layer.g.innerHTML = '';
    this.refilter();
    this.paintFill();
    const c = (this.ctrl = new (CTRL[this.type] || Split)(this, this.layer, this.look));
    if (this.ro) {
      this.ro.disconnect();
      this.ro.observe(this);
      for (const child of Array.prototype.slice.call(this.children)) this.ro.observe(child);
    }
    this.recolor();
    c.measure();
    this.kick();
  }

  private refilter(): void {
    this.layer.filter.innerHTML = filterMarkup(this.blur(), this.gloss);
  }

  private paintFill(): void {
    this.layer.g.style.fill = this.gradient ? `url(#${this.fid}-p)` : '';
  }

  private now(): number {
    return IhuiGoo.clock ? IhuiGoo.clock() : performance.now() / 1000;
  }

  private tick = (): void => {
    this.raf = 0;
    if (!this.ctrl) return;
    const now = this.now();
    const dt = clamp(now - this.last, 0, 0.25) * this.speed;
    this.last = now;
    if (this.ctrl.frame(dt, reduced()) && this.seen) this.raf = requestAnimationFrame(this.tick);
  };
}

/** Registers `<ihui-goo>`. Safe to call twice; does nothing without a DOM. */
export function defineGoo(): void {
  define('ihui-goo', IhuiGoo);
}

declare global {
  interface HTMLElementTagNameMap {
    'ihui-goo': IhuiGoo;
  }
}
