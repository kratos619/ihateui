import { define } from '../define.js';
import { borrow, hold, letGo, makeRenderer, type Holder, type Renderer } from './gl.js';
import { lightOf, PALETTE_NAMES, TONE_NAMES, TYPES, type WavePalette, type WaveTone, type WaveType } from './look.js';
import { backdrop, picture, type Root } from './picture.js';
import { aim, at, BLUR_FAR, BLUR_NEAR, frame, leanOf, run as runFrom, sizeScale, speedOf, type Aim, type Box, type Run } from './timeline.js';

export type { WavePalette, WaveTone, WaveType } from './look.js';

// ponytail: adopt and Base repeat orb.ts (and beam.ts), so ihui.min.js and ihui-orb.min.js stay byte for byte as published.
// Share them in one module at the next breaking release of those files.
const styles =
  ':host{display:grid;position:relative;isolation:isolate;max-width:100%}:host([hidden]){display:none}' +
  '.v{grid-area:1/1;display:grid;min-width:0;min-height:0}.v.off{opacity:0;pointer-events:none}.fade{transition:opacity .32s ease}' +
  'canvas{position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:1;border-radius:inherit}';
// A wave around one button sits in the line as the button would; a wave around views is a block.
const inline = ':host{display:inline-grid}';
let sheets: CSSStyleSheet[] | undefined;
/** Adopt the shared constructed sheets, which a strict CSP allows; returns <style> fallbacks where sheets cannot be constructed. */
function adopt(root: ShadowRoot): string {
  try {
    if (!sheets) {
      sheets = [styles, inline].map((css) => {
        const s = new CSSStyleSheet();
        s.replaceSync(css);
        return s;
      });
    }
    root.adoptedStyleSheets = [sheets[0]];
    return '';
  } catch {
    return `<style>${styles}</style><style media="not all">${inline}</style>`;
  }
}
function setInline(root: ShadowRoot, on: boolean): void {
  const fallback = root.querySelectorAll('style')[1];
  if (fallback) fallback.media = on ? 'all' : 'not all';
  else if (sheets) root.adoptedStyleSheets = on ? sheets : [sheets[0]];
}

// Lets the module load where HTMLElement does not exist (SSR, Node).
const Base: typeof HTMLElement =
  typeof HTMLElement === 'undefined' ? (class {} as unknown as typeof HTMLElement) : HTMLElement;

/** What a press or focus can start from; one of these alone as the first view makes a button wave. */
const SOURCE = 'button,a[href],[role=button],input,select,textarea,summary,label,[data-wave-source]';
const PROPS = ['revealed', 'type', 'tone', 'palette', 'speed', 'lean', 'source'];
/** React 16-18 write revealed={false} as revealed="false", so that value means off. */
const isOn = (v: string | null): boolean => v !== null && v !== 'false';
const oneOf = <T extends string>(v: string | null, allowed: readonly T[]): T | null => (allowed.indexOf(v as T) < 0 ? null : (v as T));

/** `<ihui-wave>`: changes one view into another with a wave of light, glass and colour. */
export class IhuiWave extends Base {
  static get observedAttributes(): string[] {
    return ['revealed'];
  }
  /** @internal A test hook: returns seconds, to freeze or step time. */
  static clock: (() => number) | null = null;

  private views0: HTMLElement;
  private views1: HTMLElement;
  private slot0: HTMLSlotElement;
  private slot1: HTMLSlotElement;
  private canvas: HTMLCanvasElement;
  private holder: Holder;
  private r: Renderer | null = null;
  private pics: (HTMLCanvasElement | null)[] = [null, null];
  private stale = [true, true];
  private changes = 0;
  private live: 0 | 1 = 0;
  /** The run's progress: 0 at rest on the first view, 1 on the revealed one. */
  private p = 0;
  private run: Run | null = null;
  private aimed: Aim | null = null;
  private raf = 0;
  private press: { el: Element | null; x: number; y: number; at: number } | null = null;
  private warming: Promise<void> | null = null;
  private prepped = false;
  private primed = false;
  private sized = false;
  /** Why the wave cannot run in this element; it crossfades instead. */
  private broken = '';
  private warned = false;
  private quiet = false;
  private on = false;
  private mo?: MutationObserver;
  private ro?: ResizeObserver;

  constructor() {
    super();
    const root = this.attachShadow({ mode: 'open' });
    root.innerHTML =
      adopt(root) +
      '<div class="v" part="first"><slot></slot></div><div class="v off" part="revealed" inert><slot name="revealed"></slot></div><canvas aria-hidden="true"></canvas>';
    const v = root.querySelectorAll('.v'), s = root.querySelectorAll('slot');
    this.views0 = v[0] as HTMLElement;
    this.views1 = v[1] as HTMLElement;
    this.slot0 = s[0];
    this.slot1 = s[1];
    this.canvas = root.querySelector('canvas') as HTMLCanvasElement;
    this.slot0.addEventListener('slotchange', () => setInline(root, this.button()));
    this.holder = {
      busy: () => !!this.run,
      // Another wave takes the renderer with its canvas; keep a blank canvas in its place.
      give: () => {
        const r = this.r as Renderer;
        this.r = null;
        this.primed = false;
        this.swap(this.canvas.cloneNode() as HTMLCanvasElement);
        return r;
      },
    };
  }

  /** Shows the revealed view. Changing it runs the wave. */
  get revealed(): boolean {
    return isOn(this.getAttribute('revealed'));
  }
  set revealed(value: boolean) {
    if (value) this.setAttribute('revealed', '');
    else this.removeAttribute('revealed');
  }

  get type(): WaveType {
    return oneOf(this.getAttribute('type'), TYPES) || 'vertical';
  }
  set type(value: WaveType) {
    this.setAttribute('type', value);
  }

  /** The outcome the wave shows: its colours and feel. */
  get tone(): WaveTone | null {
    return oneOf(this.getAttribute('tone'), TONE_NAMES);
  }
  set tone(value: WaveTone | null) {
    this.put('tone', value);
  }

  /** Colours that replace the tone's. Without either, spectrum. */
  get palette(): WavePalette | null {
    return oneOf(this.getAttribute('palette'), PALETTE_NAMES);
  }
  set palette(value: WavePalette | null) {
    this.put('palette', value);
  }

  /** 0.3 to 3. */
  get speed(): number {
    return speedOf(this.getAttribute('speed'));
  }
  set speed(value: number) {
    this.setAttribute('speed', String(value));
  }

  /** 0 to 1: how far the start moves and tilts toward the press. */
  get lean(): number {
    return leanOf(this.getAttribute('lean'));
  }
  set lean(value: number) {
    this.setAttribute('lean', String(value));
  }

  /** A CSS selector for the element inside to start from. It wins over the press. */
  get source(): string {
    return this.getAttribute('source') || '';
  }
  set source(value: string) {
    this.put('source', value);
  }

  connectedCallback(): void {
    // A property set before upgrade is an own property shadowing our setter; replay it.
    // `on` is still false, so this sets where the element starts and runs nothing.
    const self = this as unknown as Record<string, unknown>;
    for (const p of PROPS) {
      if (Object.prototype.hasOwnProperty.call(this, p)) {
        const value = self[p];
        delete self[p];
        self[p] = value;
      }
    }
    this.on = true;
    setInline(this.shadowRoot as ShadowRoot, this.button());
    this.p = this.revealed ? 1 : 0;
    this.show(this.revealed ? 1 : 0, false);
    this.mo = new MutationObserver((list) => this.mutated(list));
    this.mo.observe(this, { subtree: true, childList: true, attributes: true, characterData: true });
    this.ro = new ResizeObserver(() => {
      this.stale = [true, true];
      this.sized = false;
    });
    this.ro.observe(this);
    this.addEventListener('pointerdown', this.onPress, true);
    this.addEventListener('pointerenter', this.onNear);
    this.addEventListener('focusin', this.onNear);
    this.warmSoon();
  }

  disconnectedCallback(): void {
    this.on = false;
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.run = null;
    if (this.mo) this.mo.disconnect();
    if (this.ro) this.ro.disconnect();
    this.removeEventListener('pointerdown', this.onPress, true);
    this.removeEventListener('pointerenter', this.onNear);
    this.removeEventListener('focusin', this.onNear);
    this.drop();
  }

  attributeChangedCallback(_name: string, was: string | null, now: string | null): void {
    // Before connect, the attribute only says where the element starts.
    if (this.quiet || !this.on || isOn(was) === isOn(now)) return;
    // Let a framework finish writing the new view before it is pictured. The value is read then, so quick toggles make one run.
    requestAnimationFrame(() => this.go(this.revealed));
  }

  /** Runs the wave to the revealed view (true) or back (false). */
  play(show = true): void {
    if (this.revealed !== show) this.revealed = show;
    else this.go(show);
  }

  /** Straight to a view, with no wave and no event. */
  reset(show = false): void {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.run = null;
    this.p = show ? 1 : 0;
    if (this.r) this.r.clear();
    this.show(show ? 1 : 0, false);
    if (this.revealed !== show) {
      this.quiet = true;
      this.revealed = show;
      this.quiet = false;
    }
  }

  private put(name: string, value: string | null): void {
    if (value) this.setAttribute(name, value);
    else this.removeAttribute(name);
  }

  private now(): number {
    return IhuiWave.clock ? IhuiWave.clock() : performance.now() / 1000;
  }

  private reduced(): boolean {
    return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  private views(i: 0 | 1): Element[] {
    return (i ? this.slot1 : this.slot0).assignedElements({ flatten: true });
  }

  /** The wave wraps one button or link: then it is the button that changes. */
  private button(): boolean {
    const els = this.views(0);
    return els.length === 1 && els[0].matches(SOURCE);
  }

  private onPress = (e: PointerEvent): void => {
    const t = e.target as Element | null;
    const el = t && t.closest ? t.closest(SOURCE) : null;
    const host = this.getBoundingClientRect();
    this.press = { el: el && this.contains(el) ? el : null, x: e.clientX - host.left - this.clientLeft, y: e.clientY - host.top - this.clientTop, at: performance.now() };
  };

  private onNear = (): void => this.warmSoon();

  private mutated(list: MutationRecord[]): void {
    for (const m of list) {
      if (m.target === this) continue;
      let n: Node | null = m.target;
      while (n && n.parentNode !== this) n = n.parentNode;
      if (!n) continue;
      this.stale[(n as Element).slot === 'revealed' ? 1 : 0] = true;
      this.changes++;
    }
  }

  /** Take the pictures when the browser is idle, so a run can start at once. */
  private warmSoon(): void {
    if (this.warming || this.broken || !(this.stale[0] || this.stale[1]) || !this.clientWidth || this.reduced()) return;
    const go = () => {
      if (this.on) this.refresh().catch((e) => this.failed(e));
    };
    if (typeof requestIdleCallback === 'function') requestIdleCallback(go, { timeout: 500 });
    else setTimeout(go, 200);
  }

  private scale(): number {
    const w = this.clientWidth, h = this.clientHeight;
    return Math.min(Math.min(devicePixelRatio || 1, 2), Math.sqrt(2.4e6 / Math.max(1, w * h)));
  }

  /** This element's renderer: its own, one handed over by an idle wave, or a new one; null where WebGL 2 is missing or failed. */
  private renderer(): Renderer | null {
    if (this.r && this.r.lost()) this.drop();
    if (this.r) {
      hold(this.holder);
      return this.r;
    }
    if (this.broken) return null;
    let r = borrow();
    if (r) this.swap(r.canvas);
    else {
      // A canvas that had a context never gets another: always start on a blank one.
      this.swap(this.canvas.cloneNode() as HTMLCanvasElement);
      try {
        r = makeRenderer(this.canvas);
      } catch (e) {
        this.broken = (e as Error).message;
      }
      if (!r) {
        this.broken = this.broken || 'WebGL 2 is not available';
        return null;
      }
    }
    const made = r;
    this.r = made;
    this.pics.forEach((pic, i) => pic && made.upload(i as 0 | 1, pic, this.sigmas(pic)));
    hold(this.holder);
    return made;
  }

  private swap(c: HTMLCanvasElement): void {
    this.canvas.replaceWith(c);
    this.canvas = c;
    this.sized = false;
  }

  private drop(): void {
    letGo(this.holder);
    if (this.r) this.r.dispose();
    this.r = null;
    this.primed = false;
  }

  private size(): void {
    const s = this.scale(), W = Math.max(1, Math.round(this.clientWidth * s)), H = Math.max(1, Math.round(this.clientHeight * s));
    if (this.canvas.width !== W || this.canvas.height !== H) {
      this.canvas.width = W;
      this.canvas.height = H;
    }
    this.sized = true;
  }

  private capture(i: 0 | 1): Promise<HTMLCanvasElement | null> {
    const els = this.views(i);
    if (!els.length) return Promise.resolve(null);
    const host = this.getBoundingClientRect(), bl = this.clientLeft, bt = this.clientTop;
    const roots: Root[] = els.map((el) => {
      const r = el.getBoundingClientRect();
      return { el, x: r.left - host.left - bl, y: r.top - host.top - bt, w: r.width, h: r.height };
    });
    return picture(roots, { w: this.clientWidth, h: this.clientHeight }, this.scale(), backdrop(this), this.pics[i] || undefined);
  }

  /** Pictures whatever is stale; resolves when both views are ready, rejects when a picture cannot be made. */
  private refresh(): Promise<void> {
    if (this.warming) return this.warming;
    const work = async (): Promise<void> => {
      const fonts = document.fonts;
      if (fonts && fonts.status !== 'loaded') await fonts.ready;
      for (let pass = 0; pass < 3 && (this.stale[0] || this.stale[1]); pass++) {
        const seen = this.changes, which = ([0, 1] as const).filter((i) => this.stale[i]);
        const shots = await Promise.all(which.map((i) => this.capture(i)));
        if (!this.isConnected) return;
        const r = this.renderer();
        which.forEach((i, k) => {
          const shot = shots[k];
          this.pics[i] = shot;
          if (r && shot) r.upload(i, shot, this.sigmas(shot));
          if (this.changes === seen) this.stale[i] = false;
        });
        // One frame drawn and cleared builds the shaders now, not on the run's first frame.
        if (r && !this.primed) {
          this.size();
          const a = this.aimed || (this.aimed = this.aim());
          r.draw(frame(a, this.p, this.live, this.canvas.width / Math.max(1, a.w)), 0);
          r.clear();
          this.primed = true;
        }
      }
    };
    const done = () => {
      this.warming = null;
    };
    const w = work().then(done, (e) => {
      done();
      throw e;
    });
    this.warming = w;
    return w;
  }

  /** A picture could not be made: a Content Security Policy, a decode error or a tainted canvas. From now on, crossfade. */
  private failed(e: unknown): void {
    if (!this.isConnected) return;
    this.broken = (e as Error).message || String(e);
    if (this.run) this.fade(this.run.to as 0 | 1);
  }

  private show(i: 0 | 1, fade: boolean): void {
    if (!this.views(1).length) i = 0; // no revealed view: the wave runs over the one there is
    this.live = i;
    [this.views0, this.views1].forEach((v, k) => {
      v.classList.toggle('fade', fade);
      v.classList.toggle('off', k !== i);
      v.toggleAttribute('inert', k !== i);
    });
  }

  /** If focus was in the old view, move it into the new one: its [autofocus], else its first control, else the element. */
  private moveFocus(i: 0 | 1): void {
    const from = this.views(i ? 0 : 1), a = document.activeElement;
    if (!a || !from.some((el) => el.contains(a))) return;
    const into = this.views(i);
    const target = into.map((el) => (el.matches(SOURCE) ? el : el.querySelector('[autofocus],' + SOURCE))).filter(Boolean)[0] as HTMLElement | undefined;
    if (target) target.focus({ preventScroll: true });
    else {
      this.tabIndex = -1;
      this.focus({ preventScroll: true });
    }
  }

  /** The two blurred copies of a picture, in its device pixels. */
  private sigmas(pic: HTMLCanvasElement): [number, number] {
    const w = this.clientWidth, k = (sizeScale(w, this.clientHeight, this.button()) * pic.width) / Math.max(1, w);
    return [BLUR_NEAR * k, BLUR_FAR * k];
  }

  private aim(): Aim {
    const host = this.getBoundingClientRect(), bl = this.clientLeft, bt = this.clientTop;
    const box = (el: Element | null): Box | null => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: r.left - host.left - bl + r.width / 2, y: r.top - host.top - bt + r.height / 2, w: r.width, h: r.height };
    };
    const press = this.press && performance.now() - this.press.at < 1500 ? this.press : null;
    let named: Element | null = null;
    try {
      named = this.source ? this.querySelector(this.source) : null;
    } catch {
      // not a selector: no source
    }
    const a = document.activeElement, first = this.views(0)[0];
    const radius = Math.max(parseFloat(getComputedStyle(this).borderTopLeftRadius) || 0, first ? parseFloat(getComputedStyle(first).borderTopLeftRadius) || 0 : 0);
    return aim({
      w: this.clientWidth, h: this.clientHeight, type: this.type, tone: this.tone, palette: this.palette, speed: this.speed, lean: this.lean,
      button: this.button(), named: box(named), pressed: press ? box(press.el) : null,
      focused: a && a !== this && this.contains(a) ? box(a.closest(SOURCE)) : null,
      press: press ? { x: press.x, y: press.y } : null, radius, light: lightOf(backdrop(this)), same: !this.views(1).length,
    });
  }

  private go(show: boolean): void {
    if (!this.on) return;
    const to = show ? 1 : 0;
    if ((this.run ? this.run.to : this.p) === to) return;
    if (this.reduced() || !this.clientWidth || !this.clientHeight || !this.renderer()) {
      this.fade(to);
      return;
    }
    if (!this.run) this.aimed = this.aim();
    this.run = runFrom(this.aimed as Aim, this.p, to, this.now());
    this.prepped = false;
    this.refresh().then(
      () => {
        this.prepped = true;
      },
      (e) => this.failed(e),
    );
    if (!this.raf) this.raf = requestAnimationFrame(this.tick);
  }

  /** The 0.32 s crossfade, for reduced motion, a hidden element, or a wave that cannot run here. */
  private fade(to: 0 | 1): void {
    if (this.broken && !this.warned) {
      this.warned = true;
      console.warn(`ihui-wave: ${this.broken}. Crossfading instead.`);
    }
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.run = null;
    this.p = to;
    if (this.r) this.r.clear();
    this.show(to, true);
    this.moveFocus(to);
    this.end(to);
  }

  private end(to: number): void {
    this.dispatchEvent(new CustomEvent('ihui-wave-end', { detail: { revealed: to === 1 } }));
  }

  private ready(): boolean {
    return !!(this.r && this.pics[0] && (this.pics[1] || (this.aimed && this.aimed.same)));
  }

  private tick = (): void => {
    this.raf = 0;
    const r = this.run, a = this.aimed;
    if (!this.on || !r || !a) return;
    if (!this.sized) this.size();
    const now = this.now(), ready = this.ready() && this.prepped;
    let { p, done } = at(r, now);
    // Until both pictures are in, wait at the launch (going back, or already past it, where it is).
    if (!ready) {
      const wait = r.to ? Math.max(r.from, Math.min(p, a.gather / a.T)) : r.from;
      if (p !== wait) {
        this.run = runFrom(a, wait, r.to, now);
        p = wait;
      }
      done = false;
    }
    this.p = p;
    const f = frame(a, p, this.live, this.canvas.width / Math.max(1, a.w));
    // Hand over to the live view once the canvas no longer needs the other one.
    if (r.to === 1 && this.live === 0 && f.cleared && !a.same) {
      this.show(1, false);
      this.moveFocus(1);
    }
    if (r.to === 0 && this.live === 1 && !f.launched) {
      this.show(0, false);
      this.moveFocus(0);
    }
    f.u.uLive = this.live;
    if (this.r && this.ready()) this.r.draw(f, a.tune.dots);
    if (done) {
      this.run = null;
      this.p = r.to;
      this.show(a.same ? 0 : (r.to as 0 | 1), false);
      if (this.r) this.r.clear();
      this.end(r.to);
      return;
    }
    this.raf = requestAnimationFrame(this.tick);
  };
}

/** Registers `<ihui-wave>`. Safe to call more than once, and on a server. */
export function defineWave(): void {
  define('ihui-wave', IhuiWave);
}

declare global {
  interface HTMLElementTagNameMap {
    'ihui-wave': IhuiWave;
  }
}
