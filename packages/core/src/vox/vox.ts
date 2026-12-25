import { define } from '../define.js';
import { rgbOf } from '../goo/options.js';
import { lightOf, PALETTE_NAMES, paletteOf, PALETTES, type WavePalette } from '../wave/look.js';
import { awake, draw, sleep, wake } from './gpu.js';
import { ease, History, knee, Motion } from './motion.js';
import { BANDS, clamp, LOOKS, pick, rangeOf, ROWS, STATES, type VoxLevel, type VoxLook, type VoxState, type VoxTheme } from './options.js';
import { listen, type Tap } from './sound.js';

export type { VoxLevel, VoxLook, VoxState, VoxTheme } from './options.js';
/** Colour set, the same names as Wave's. */
export type VoxPalette = WavePalette;

const styles =
  ':host{display:block;position:relative;isolation:isolate}:host([hidden]){display:none}' +
  '.light{position:absolute;inset:0;z-index:-1;border-radius:inherit;overflow:hidden;pointer-events:none}' +
  'canvas{position:absolute;left:0;bottom:0;display:block}.plain canvas{display:none}' +
  '.plain::after{content:"";position:absolute;inset:45% 0 0;opacity:var(--l,0);background:radial-gradient(50% 100% at 50% 100%,var(--a),var(--b) 45%,transparent 75%)}' +
  '@media (forced-colors:active){.light{display:none}}';

// ponytail: adopt and Base repeat goo.ts, so the published bundles stay byte for byte; share them at the next breaking release.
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

let motion: MediaQueryList | undefined;
const reduced = (): boolean => typeof matchMedia === 'function' && (motion || (motion = matchMedia('(prefers-reduced-motion: reduce)'))).matches;

// ponytail: one theme watcher per page, never disconnected; with no element connected it does nothing. It sees a class, style or
// data-theme on <html> and <body>; a theme set further down needs the theme attribute.
const live = new Set<IhuiVox>();
let watching = false;
function watchTheme(): void {
  if (watching) return;
  watching = true;
  const all = () => live.forEach((el) => el.refresh());
  const twice = () => {
    all();
    setTimeout(all, 500); // the page's own colours may fade over
  };
  const mo = new MutationObserver(twice);
  const opts = { attributes: true, attributeFilter: ['class', 'style', 'data-theme'] };
  mo.observe(document.documentElement, opts);
  if (document.body) mo.observe(document.body, opts);
  if (typeof matchMedia !== 'function') return;
  for (const q of ['(prefers-color-scheme: dark)', '(prefers-reduced-motion: reduce)']) {
    const m = matchMedia(q);
    if (m.addEventListener) m.addEventListener('change', twice);
  }
}

const hex = (rgb: ArrayLike<number>): string => Array.prototype.map.call(rgb, (v: number) => (256 + Math.round(v)).toString(16).slice(1)).join('');
const NAMES = ['look', 'state', 'palette', 'theme', 'strength', 'rise', 'sensitivity'];

/** `<ihui-vox>`: a surface with light that rises from its bottom edge with a voice. */
export class IhuiVox extends Base {
  static get observedAttributes(): string[] {
    return NAMES;
  }

  private layer: HTMLElement;
  private canvas: HTMLCanvasElement;
  private pen: CanvasRenderingContext2D | null;
  private loud: VoxLevel = 0;
  private source: MediaStream | null = null;
  private tap: Tap | undefined;
  private told = false;
  private seen = true;
  private stale = true;
  private m = new Motion();
  private past = new History();
  private raw = new Float32Array(BANDS);
  private bands = new Float32Array(BANDS).fill(0.5);
  private rowA = new Float32Array(ROWS * 4);
  private rowB = new Float32Array(ROWS * 3);
  private colors: Float32Array = new Float32Array(15);
  /** Of the surface inside its border, CSS px: `area` is the drawn height, `rise` the height of a full voice. */
  private box = { w: 0, h: 0, rise: 0, area: 0, radius: 0, light: 0 };
  /** Around the marked words: centre and half size, from the bottom left. */
  private clear = new Float32Array(4);
  private ro?: ResizeObserver;
  private mo?: MutationObserver;
  private io?: IntersectionObserver;

  constructor() {
    super();
    const root = this.attachShadow({ mode: 'open' });
    root.innerHTML = adopt(root) + '<div class="light" aria-hidden="true"><canvas></canvas></div><slot></slot>';
    this.layer = root.querySelector('.light') as HTMLElement;
    this.canvas = root.querySelector('canvas') as HTMLCanvasElement;
    this.pen = this.canvas.getContext('2d');
  }

  /** `glow`, `ridge` or `dots`. */
  get look(): VoxLook {
    return pick(this.getAttribute('look'), LOOKS);
  }
  set look(v: VoxLook) {
    this.setAttribute('look', v);
  }
  /** `idle`, `listening`, `thinking`, `speaking` or `off`. */
  get state(): VoxState {
    return pick(this.getAttribute('state'), STATES);
  }
  set state(v: VoxState) {
    this.setAttribute('state', v);
  }
  get palette(): VoxPalette {
    return pick(this.getAttribute('palette'), PALETTE_NAMES);
  }
  set palette(v: VoxPalette) {
    this.setAttribute('palette', v);
  }
  /** The surface: `dark` or `light`. Null reads it from the background. */
  get theme(): VoxTheme | null {
    const v = this.getAttribute('theme');
    return v === 'dark' || v === 'light' ? v : null;
  }
  set theme(v: VoxTheme | null) {
    if (v) this.setAttribute('theme', v);
    else this.removeAttribute('theme');
  }
  /** How bright, 0.2 to 2. */
  get strength(): number {
    return rangeOf(this.getAttribute('strength'), 0.2, 2);
  }
  set strength(v: number) {
    this.setAttribute('strength', String(v));
  }
  /** How high, 0.3 to 2.5. */
  get rise(): number {
    return rangeOf(this.getAttribute('rise'), 0.3, 2.5);
  }
  set rise(v: number) {
    this.setAttribute('rise', String(v));
  }
  /** For a quiet or a loud source, 0.2 to 4. */
  get sensitivity(): number {
    return rangeOf(this.getAttribute('sensitivity'), 0.2, 4);
  }
  set sensitivity(v: number) {
    this.setAttribute('sensitivity', String(v));
  }
  /** How loud the voice is, 0 to 1, or a function that returns it, read once per frame. Used while listening and speaking. */
  get level(): VoxLevel {
    return this.loud;
  }
  set level(v: VoxLevel) {
    this.loud = typeof v === 'function' ? v : clamp(Number(v) || 0);
    this.told = false;
  }
  /** A stream with sound your app already has: a microphone, or the other side of a call. Wins over `level`. Vox never stops it. */
  get stream(): MediaStream | null {
    return this.source;
  }
  set stream(v: MediaStream | null) {
    if ((v || null) === this.source) return;
    this.source = null;
    this.tune();
    this.source = v || null;
    this.tune();
  }

  connectedCallback(): void {
    // A property set before upgrade is an own property shadowing our setter; replay it.
    const self = this as unknown as Record<string, unknown>;
    for (const p of [...NAMES, 'level', 'stream']) {
      if (Object.prototype.hasOwnProperty.call(this, p)) {
        const value = self[p];
        delete self[p];
        self[p] = value;
      }
    }
    live.add(this);
    watchTheme();
    this.seen = true;
    this.ro = new ResizeObserver(() => this.refresh());
    this.mo = new MutationObserver((list) => {
      // a style changed inside is the app's own business, often an animation
      const mine = list.filter((r) => r.attributeName !== 'style' || r.target === this);
      if (mine.some((r) => r.type === 'childList' || r.attributeName === 'data-vox')) this.scan();
      if (mine.length) this.refresh();
    });
    this.mo.observe(this, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['data-vox', 'class', 'style'] });
    if (typeof IntersectionObserver === 'function') {
      this.io = new IntersectionObserver((es) => {
        this.seen = es[es.length - 1].isIntersecting;
        if (this.seen) this.refresh();
        else sleep(this);
      });
      this.io.observe(this);
    }
    this.scan();
    this.tune();
    this.refresh();
  }

  disconnectedCallback(): void {
    live.delete(this);
    for (const o of [this.ro, this.mo, this.io]) if (o) o.disconnect();
    this.tune();
    sleep(this);
  }

  attributeChangedCallback(_name: string, was: string | null, now: string | null): void {
    if (was === now || !this.isConnected) return;
    this.tune();
    this.refresh();
  }

  /** @internal Measures again on the next frame. */
  refresh(): void {
    this.stale = true;
    if (this.seen && this.isConnected && !awake(this)) wake(this);
  }

  /** @internal One frame. */
  tick(dt: number): void {
    if (this.stale) this.measure();
    const { m, box, state } = this, still = reduced();
    if (!box.w || !box.h) return sleep(this); // hidden; the resize observer wakes it
    m.step(dt, state, state === 'listening' || state === 'speaking' ? this.hear(dt, still) : 0, still);
    if (this.look === 'ridge') this.past.push(m.t, this.bands, m.hill, m.place, m.think);
    else this.past.clear();
    const gone = state === 'off' && m.done;
    if (gone && this.pen) this.pen.clearRect(0, 0, this.canvas.width, this.canvas.height);
    const plain = !this.paint(gone);
    this.layer.classList.toggle('plain', plain);
    if (plain) this.layer.style.setProperty('--l', gone ? '0' : (this.power() * (0.2 + 0.7 * Math.max(m.slow, m.think * 0.3))).toFixed(3));
    if (m.done) sleep(this);
  }

  private power(): number {
    return this.m.fade * this.m.bright * this.strength;
  }

  /** Holds the stream only while a voice is expected. */
  private tune(): void {
    const want = this.source && this.isConnected && (this.state === 'listening' || this.state === 'speaking');
    if (want && !this.tap) this.tap = listen(this.source as MediaStream);
    else if (!want && this.tap) {
      this.tap.stop();
      this.tap = undefined;
    }
  }

  private hear(dt: number, still: boolean): number {
    const { raw, bands, m } = this;
    let level = 0;
    if (this.tap) level = this.tap.read(raw);
    else {
      try {
        level = clamp(typeof this.loud === 'function' ? Number(this.loud()) || 0 : this.loud);
      } catch (e) {
        if (!this.told) console.error('ihui-vox: level() failed, so it counts as silence.', e);
        this.told = true;
      }
      // no spectrum to read: move the bands the way a voice does
      for (let i = 0; i < BANDS; i++) raw[i] = level * (0.62 + 0.38 * Math.sin(m.t * (3.1 + i * 1.27) + i * 2.4) * Math.sin(m.t * (1.7 + i * 0.6) + i));
    }
    level = knee(clamp(level * this.sensitivity));
    // each band is judged against the loudest one, so a quiet microphone still draws a shape
    let top = 0.12;
    for (let i = 0; i < BANDS; i++) top = Math.max(top, raw[i]);
    for (let i = 0; i < BANDS; i++) bands[i] = still ? 0.5 : ease(bands[i], level > 0.02 ? raw[i] / top : 0.5, dt, 0.09, 0.22);
    return level;
  }

  private scan(): void {
    const ro = this.ro as ResizeObserver;
    ro.disconnect();
    ro.observe(this);
    Array.prototype.forEach.call(this.querySelectorAll('[data-vox=clear]'), (el: Element) => ro.observe(el));
  }

  private measure(): void {
    this.stale = false;
    const { box, clear, layer } = this, cs = getComputedStyle(this), w = (box.w = this.clientWidth), h = (box.h = this.clientHeight);
    // the light fits itself to the surface, and a small one keeps room for its line of text
    box.rise = Math.min(h * 0.52, Math.max(12, h - 38), w * 0.42, 260) * this.rise;
    box.area = Math.min(h, Math.ceil(box.rise * 2.5));
    const r = cs.borderBottomLeftRadius || '', n = parseFloat(r) || 0;
    box.radius = Math.max(0, (r.indexOf('%') > 0 ? (n / 100) * h : n) - this.clientTop);

    const me = this.getBoundingClientRect(), zoom = me.width / this.offsetWidth || 1;
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    Array.prototype.forEach.call(this.querySelectorAll('[data-vox=clear]'), (el: Element) => {
      const b = el.getBoundingClientRect();
      if (!b.width) return;
      x0 = Math.min(x0, b.left);
      x1 = Math.max(x1, b.right);
      y0 = Math.min(y0, b.top);
      y1 = Math.max(y1, b.bottom);
    });
    if (x1 > x0) {
      const left = me.left / zoom + this.clientLeft, floor = me.top / zoom + this.clientTop + h;
      clear.set([(x0 + x1) / 2 / zoom - left, floor - (y0 + y1) / 2 / zoom, (x1 - x0) / 2 / zoom, (y1 - y0) / 2 / zoom]);
    } else clear.fill(0);

    const own = ['from', 'via', 'to'].map((name) => {
      const v = cs.getPropertyValue(`--ihui-vox-${name}`).trim();
      return v ? rgbOf(v) : null;
    });
    const [from, , to] = own;
    let names = PALETTES[this.palette];
    if (from && to) {
      const via = own[1] || from.map((v, i) => (v + to[i]) / 2);
      names = [from, via, to, via, from].map(hex);
    }
    const lab = (this.colors = paletteOf(names));
    let vivid = 0;
    for (let i = 0; i < 15; i += 3) vivid = Math.max(vivid, Math.abs(lab[i + 1]) + Math.abs(lab[i + 2]));
    // on a light surface greys turn to ink, or nobody would see them
    box.light = !(this.theme ? this.theme === 'light' : this.onLight(cs)) ? 0 : vivid < 0.05 ? 2 : 1;
    layer.style.setProperty('--a', '#' + names[1]);
    layer.style.setProperty('--b', '#' + names[0]);
  }

  /** From the first background behind the content that covers what is under it, else from the text colour. */
  private onLight(cs: CSSStyleDeclaration): boolean {
    for (let n: Node | null = this; n; n = n instanceof ShadowRoot ? n.host : n.parentNode) {
      if (!(n instanceof Element)) continue;
      const bg = getComputedStyle(n).backgroundColor || 'transparent';
      const a = /rgba\(.*,\s*([\d.]+)\)$|\/\s*([\d.]+)\)$/.exec(bg);
      if (bg !== 'transparent' && (!a || parseFloat(a[1] || a[2]) > 0.5)) return lightOf(bg) > 0.5;
    }
    return lightOf(cs.color) < 0.5;
  }

  /** False where there is no WebGL 2 to draw with. */
  private paint(gone: boolean): boolean {
    const { pen, canvas, box, m } = this;
    if (!pen) return false;
    const dpr = Math.min(2, window.devicePixelRatio || 1), w = Math.round(box.w * dpr), h = Math.round(box.area * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      canvas.style.width = `${box.w}px`;
      canvas.style.height = `${box.area}px`;
    }
    if (gone) return true;
    if (this.look === 'ridge') this.past.read(m.t, this.rowA, this.rowB);
    return draw(pen, w, h, (gl, at) => {
      const one = (name: string, v: number) => gl.uniform1f(at(name), v);
      gl.uniform2f(at('uSize'), box.w, box.area);
      one('uDpr', dpr);
      one('uTime', m.t);
      one('uFlow', m.flow);
      one('uRadius', box.radius);
      one('uHost', box.h);
      one('uRise', box.rise);
      one('uLight', box.light);
      one('uFade', this.power());
      one('uFast', m.fast);
      one('uSlow', m.slow);
      one('uThink', m.think);
      one('uSpeak', m.speak);
      gl.uniform1fv(at('uBand'), this.bands);
      gl.uniform4fv(at('uClear'), this.clear);
      gl.uniform2f(at('uSpot'), m.place, m.speed);
      gl.uniform4fv(at('uRowA'), this.rowA);
      gl.uniform3fv(at('uRowB'), this.rowB);
      gl.uniform3fv(at('uCol'), this.colors);
      gl.uniform1i(at('uLook'), LOOKS.indexOf(this.look));
    });
  }
}

/** Registers `<ihui-vox>`. Safe to call twice; does nothing without a DOM. */
export function defineVox(): void {
  define('ihui-vox', IhuiVox);
}

declare global {
  interface HTMLElementTagNameMap {
    'ihui-vox': IhuiVox;
  }
}
