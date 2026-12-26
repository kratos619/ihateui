import { define } from '../define.js';
import { rgbOf } from '../goo/options.js';
import { ease, knee } from '../vox/motion.js';
import { BANDS, clamp } from '../vox/options.js';
import { listen, type Tap } from '../vox/sound.js';
import { lightOf, PALETTE_NAMES, paletteOf, PALETTES, type WavePalette } from '../wave/look.js';
import { awake, draw, sleep, wake } from './gpu.js';
import { Motion, ringsOf, shapeOf } from './motion.js';
import { drawnRings, type HaloLevel, type HaloLook, type HaloMood, type HaloState, type HaloTheme, LOOKS, MAX, MOOD_COLORS, MOODS, type NumberName, numberOf, oneOf, RANGES, type Settings, SPILL, STATES, THEMES } from './options.js';

export type { HaloLevel, HaloLook, HaloMood, HaloState, HaloTheme } from './options.js';
/** Colour set, the same names as Vox's. */
export type HaloPalette = WavePalette;

const styles =
  ':host{display:inline-grid;flex:none;position:relative;isolation:isolate}:host([hidden]){display:none}' +
  '.box{display:grid;place-items:center;position:relative}' +
  'canvas{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);z-index:-1;pointer-events:none}.plain canvas{display:none}' +
  '.plain::before{content:"";position:absolute;inset:7%;z-index:-1;pointer-events:none;border-radius:50%;opacity:var(--l,0);border:2px solid var(--a);box-shadow:0 0 14px var(--b),inset 0 0 14px var(--b)}' +
  '@media (forced-colors:active){canvas,.plain::before{display:none}.box{border:2px solid;border-radius:50%;box-sizing:border-box}:host([state=off]) .box{border:0}}';

// ponytail: adopt, Base and watchTheme repeat vox.ts, so the published bundles stay byte for byte; share them at the next breaking release.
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

// One watcher per page, never disconnected; with no element connected it does nothing. It sees a class, style or data-theme on
// <html> and <body>; a theme set further down needs the theme attribute.
const live = new Set<IhuiHalo>();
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

// The pointer is followed only once some ring asks for it with `pull`. `moves` counts everything that can change where a ring is
// under the pointer, so a ring looks up its place once per move and not once per frame.
const pointer = { x: 0, y: 0, on: false, moves: 0 };
let following = false;
function followPointer(): void {
  if (following) return;
  following = true;
  const moved = () => {
    pointer.moves++;
  };
  addEventListener('pointermove', (e) => {
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.on = e.pointerType !== 'touch';
    moved();
  }, { passive: true });
  addEventListener('scroll', moved, { passive: true, capture: true });
  addEventListener('resize', moved);
  document.documentElement.addEventListener('pointerleave', () => {
    pointer.on = false;
  });
}

const TAU = Math.PI * 2;
const hex = (rgb: ArrayLike<number>): string => Array.prototype.map.call(rgb, (v: number) => (256 + Math.round(v)).toString(16).slice(1)).join('');
const wave = (a: number, z: number): number[] => [Math.cos(a) * Math.cos(z), Math.sin(a) * Math.cos(z), Math.sin(z)];
const NUMBERS = Object.keys(RANGES) as NumberName[];
const NAMES = ['look', 'state', 'palette', 'mood', 'theme', ...NUMBERS];
/** Closes part of the gap for each number, and says whether any gap is left. */
const follow = (now: Float32Array, want: ArrayLike<number>, dt: number, secs: number): boolean => {
  let open = false;
  for (let i = 0; i < now.length; i++) {
    now[i] = ease(now[i], want[i], dt, secs);
    if (Math.abs(now[i] - want[i]) > 0.002) open = true;
  }
  return open;
};

/** `<ihui-halo>`: a ring of light for voice, with room for your own content in the middle. */
export class IhuiHalo extends Base {
  static get observedAttributes(): string[] {
    return NAMES;
  }

  /** Width and height in CSS px, 24 to 480. The light reaches past it. */
  declare size: number;
  /** How bright, 0.2 to 2. */
  declare strength: number;
  /** Pace of all movement, 0.2 to 3. */
  declare speed: number;
  /** For a quiet or a loud source, 0.2 to 4. */
  declare sensitivity: number;
  /** How many rings: glass 1 to 16, silk 6 to 16 threads, mono 2 or 3. */
  declare rings: number;
  /** How thick the lines are, 0.5 to 2. */
  declare line: number;
  /** How far the rings fan apart, or how wide the ribbon is, 0 to 2. */
  declare open: number;
  /** How deep a voice bends the ring, 0 to 1.5. */
  declare bend: number;
  /** Silk: how often the ribbon turns over, 1 or 2. */
  declare twist: number;
  /** The light round the lines, 0 to 2. */
  declare glow: number;
  /** How strong the white spot is, 0 to 2. */
  declare spot: number;
  /** How long the thinking light's tail is, 0.3 to 2. */
  declare tail: number;
  /** The soft rings sent out while speaking, 0 to 2. */
  declare ripples: number;
  /** How much the ring bends to the pointer, 0 to 1. */
  declare pull: number;

  private box: HTMLElement;
  private canvas: HTMLCanvasElement;
  private pen: CanvasRenderingContext2D | null;
  private loud: HaloLevel = 0;
  private side: HaloLevel = 0;
  private source: MediaStream | null = null;
  private tap: Tap | undefined;
  private told: { [name: string]: boolean } = {};
  private seen = true;
  private stale = true;
  private o = {} as Settings;
  private m = new Motion();
  private raw = new Float32Array(BANDS);
  /** Now and wanted: five colours, the ink of `mono`, and the surface (0 dark to 1 light, and 1 when greys are drawn as ink). */
  private colors: Float32Array | undefined;
  private wantColors: Float32Array = new Float32Array(15);
  private ink: Float32Array | undefined;
  private wantInk: ArrayLike<number> = [0, 0, 0];
  private day: Float32Array | undefined;
  private wantDay: ArrayLike<number> = [0, 0];
  /** Where the pointer is, in the ring's own units, and how much it pulls now. */
  private near = { x: 0, y: 0, atX: 0, atY: 0, pull: 0, moves: -1 };
  private M = new Float32Array(MAX * 4);
  private Z = new Float32Array(MAX * 3);
  private C = new Float32Array(MAX * 2);
  private ro?: ResizeObserver;
  private mo?: MutationObserver;
  private io?: IntersectionObserver;

  constructor() {
    super();
    const root = this.attachShadow({ mode: 'open' });
    root.innerHTML = adopt(root) + '<div class="box"><canvas aria-hidden="true"></canvas><slot></slot></div>';
    this.box = root.querySelector('.box') as HTMLElement;
    this.canvas = root.querySelector('canvas') as HTMLCanvasElement;
    this.pen = this.canvas.getContext('2d');
  }

  /** `glass`, `silk` or `mono`. */
  get look(): HaloLook {
    return oneOf(this.getAttribute('look'), LOOKS) || 'glass';
  }
  set look(v: HaloLook) {
    this.setAttribute('look', v);
  }
  /** `idle`, `listening`, `thinking`, `speaking` or `off`. */
  get state(): HaloState {
    return oneOf(this.getAttribute('state'), STATES) || 'idle';
  }
  set state(v: HaloState) {
    this.setAttribute('state', v);
  }
  get palette(): HaloPalette {
    return oneOf(this.getAttribute('palette'), PALETTE_NAMES) || 'spectrum';
  }
  set palette(v: HaloPalette) {
    this.setAttribute('palette', v);
  }
  /** How the voice feels, if your app knows: `positive`, `calm` or `negative`. Say it in words too. */
  get mood(): HaloMood | null {
    return oneOf(this.getAttribute('mood'), MOODS);
  }
  set mood(v: HaloMood | null) {
    this.put('mood', v);
  }
  /** The surface: `dark` or `light`. Null reads it from the background. */
  get theme(): HaloTheme | null {
    return oneOf(this.getAttribute('theme'), THEMES);
  }
  set theme(v: HaloTheme | null) {
    this.put('theme', v);
  }
  /** How loud the voice is, 0 to 1, or a function that returns it, read once per frame. Used while listening and speaking. */
  get level(): HaloLevel {
    return this.loud;
  }
  set level(v: HaloLevel) {
    this.loud = typeof v === 'function' ? v : clamp(Number(v) || 0);
    this.told.level = false;
  }
  /** Where the voice comes from: -1 left to 1 right, or a function. The ring leans that way. */
  get direction(): HaloLevel {
    return this.side;
  }
  set direction(v: HaloLevel) {
    this.side = typeof v === 'function' ? v : clamp(Number(v) || 0, -1, 1);
    this.told.direction = false;
  }
  /** A stream with sound your app already has: a microphone, or the other side of a call. Wins over `level`. Halo never stops it. */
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

  /** @internal */
  put(name: string, v: unknown): void {
    if (v === null || v === undefined) this.removeAttribute(name);
    else this.setAttribute(name, String(v));
  }

  connectedCallback(): void {
    // A property set before upgrade is an own property shadowing our setter; replay it.
    const self = this as unknown as Record<string, unknown>;
    for (const p of [...NAMES, 'level', 'direction', 'stream']) {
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
    this.ro.observe(this);
    this.mo = new MutationObserver(() => this.refresh());
    this.mo.observe(this, { attributes: true, attributeFilter: ['class', 'style'] });
    if (typeof IntersectionObserver === 'function') {
      this.io = new IntersectionObserver((es) => {
        this.seen = es[es.length - 1].isIntersecting;
        if (this.seen) this.refresh();
        else sleep(this);
      }, { rootMargin: '200px' }); // the light reaches past the box
      this.io.observe(this);
    }
    this.fit();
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
    this.fit();
    this.tune();
    this.refresh();
  }

  /** @internal Reads colours and settings again on the next frame. */
  refresh(): void {
    this.stale = true;
    if (this.seen && this.isConnected && !awake(this)) wake(this);
  }

  /** @internal One frame. */
  tick(dt: number): void {
    if (!this.clientWidth) return sleep(this); // hidden; the resize observer wakes it
    if (this.stale) this.measure();
    const { m, o, state } = this, still = reduced(), voiced = state === 'listening' || state === 'speaking';
    const heard = voiced ? this.hear() : (this.raw.fill(0), 0);
    m.step(dt, state, heard, this.raw, voiced && !still ? clamp(this.ask('direction', this.side), -1, 1) : 0, o.speed, still);
    this.reach(dt, state);
    // colours and the surface change over, never cut
    if (!this.colors) {
      this.colors = this.wantColors.slice();
      this.ink = Float32Array.from(this.wantInk);
      this.day = Float32Array.from(this.wantDay);
    }
    const a = follow(this.colors, this.wantColors, dt, 0.5), b = follow(this.ink as Float32Array, this.wantInk, dt, 0.3), c = follow(this.day as Float32Array, this.wantDay, dt, 0.2);
    const gone = state === 'off' && m.done;
    if (gone && this.pen) this.pen.clearRect(0, 0, this.canvas.width, this.canvas.height);
    const plain = !this.paint(gone);
    this.box.classList.toggle('plain', plain);
    if (plain) this.box.style.setProperty('--l', gone ? '0' : (m.fade * m.bright * Math.min(1, o.strength * (0.45 + 0.55 * Math.max(m.fast, m.thinking * 0.7)))).toFixed(3));
    if (gone || (m.done && !(a || b || c))) sleep(this);
  }

  /** The box takes its size at once, so nothing around it moves later. */
  private fit(): void {
    const { width } = this.box.style, size = `${this.size}px`;
    if (width !== size) this.box.style.width = this.box.style.height = size;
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

  /** A number from the app. Its function may fail: that counts as nothing, and is said once. */
  private ask(name: string, v: HaloLevel): number {
    if (typeof v !== 'function') return v;
    try {
      return Number(v()) || 0;
    } catch (e) {
      if (!this.told[name]) console.error(`ihui-halo: ${name}() failed, so it counts as 0.`, e);
      this.told[name] = true;
      return 0;
    }
  }

  private hear(): number {
    const { raw, m, o } = this;
    let level: number;
    if (this.tap) level = this.tap.read(raw);
    else {
      level = clamp(this.ask('level', this.loud));
      // no spectrum to read: move the bands the way a voice does
      for (let i = 0; i < BANDS; i++) raw[i] = level * (0.62 + 0.38 * Math.sin(m.t * (1.3 + i * 0.47) + i * 2.1));
    }
    for (let i = 0; i < BANDS; i++) raw[i] = clamp(raw[i] * o.sensitivity);
    return clamp(knee(clamp(level * o.sensitivity)));
  }

  /** The pull of the pointer. */
  private reach(dt: number, state: HaloState): void {
    const { near, m, o } = this, R = 0.86 / SPILL;
    let want = 0;
    if (o.pull && pointer.on && !m.still && state !== 'off') {
      if (near.moves !== pointer.moves) {
        near.moves = pointer.moves;
        const b = this.getBoundingClientRect(), half = (b.width * SPILL) / 2;
        near.atX = (pointer.x - b.left - b.width / 2) / half;
        near.atY = (b.top + b.height / 2 - pointer.y) / half;
      }
      const far = Math.hypot(near.atX, near.atY), k = near.pull < 0.02 ? 1 : 1 - Math.exp(-dt / 0.06);
      want = clamp((R * 1.75 - far) / (R * 0.6)) * clamp(far / (R * 0.35)) * (1 - 0.7 * m.slow);
      near.x += (near.atX - near.x) * k;
      near.y += (near.atY - near.y) * k;
    }
    near.pull = m.still ? 0 : ease(near.pull, want * o.pull, dt, 0.15, 0.22);
  }

  private measure(): void {
    this.stale = false;
    const { o, look, mood, box } = this, cs = getComputedStyle(this);
    o.look = look;
    for (const k of NUMBERS) o[k] = this[k];
    o.rings = drawnRings(o.rings, o.size, look);
    if (o.pull) followPointer();

    const [from, via, to] = ['from', 'via', 'to'].map((name) => {
      const v = cs.getPropertyValue(`--ihui-halo-${name}`).trim();
      return v ? rgbOf(v) : null;
    });
    let names = PALETTES[this.palette];
    if (from && to) {
      const mid = via || from.map((v, i) => (v + to[i]) / 2);
      names = [from, mid, to, mid, from].map(hex);
    }
    const lab = (this.wantColors = paletteOf(names)), tint = mood && paletteOf(MOOD_COLORS[mood]);
    if (tint) for (let i = 0; i < 15; i++) lab[i] += (tint[i] - lab[i]) * 0.88;
    let vivid = 0;
    for (let i = 0; i < 15; i += 3) vivid = Math.max(vivid, Math.abs(lab[i + 1]) + Math.abs(lab[i + 2]));
    const day = this.theme ? this.theme === 'light' : this.onLight(cs);
    // on a light surface greys turn to ink, or nobody would see them
    this.wantDay = [day ? 1 : 0, vivid < 0.05 ? 1 : 0];
    this.wantInk = tint ? tint.slice(0, 3) : from && to ? lab.slice(0, 3) : [day ? 0.27 : 0.93, 0, 0];
    // for the plain ring
    const plain = mood ? MOOD_COLORS[mood] : names, ink = look === 'mono' ? !mood && !(from && to) : day && vivid < 0.05;
    box.style.setProperty('--a', ink ? 'currentColor' : '#' + plain[1]);
    box.style.setProperty('--b', '#' + plain[0]);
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
    const { pen, canvas, m, o, near, M, Z, C } = this, wide = o.size * SPILL;
    if (!pen) return false;
    const n = Math.round(wide * Math.min(2, window.devicePixelRatio || 1));
    if (canvas.width !== n) {
      canvas.width = canvas.height = n;
      canvas.style.width = canvas.style.height = `${wide}px`;
    }
    if (gone) return true;
    const { t, drive, slow, fast } = m, mono = o.look === 'mono', silk = o.look === 'silk', day = this.day as Float32Array;
    const shape = shapeOf(m, o);
    ringsOf(m, o, shape, M, Z, C);
    const line = Math.max(o.size < 60 ? 1.25 : 0.9, (mono ? 1.9 : silk ? 0.95 : 1.7) * Math.sqrt(o.size / 160)) * o.line * (mono ? 0.5 : 0.62);
    return draw(pen, n, n, (gl, at) => {
      const one = (name: string, v: number) => gl.uniform1f(at(name), v);
      one('uPx', n);
      one('uR', shape.radius);
      one('uLine', (line * 2) / wide);
      one('uFade', m.fade * m.fade * m.bright * o.strength);
      one('uLight', day[0]);
      one('uInked', day[1]);
      one('uGap', mono ? 1.75 : 0.035 + 0.05 * slow);
      one('uN', o.rings);
      one('uThink', m.thinking);
      one('uHead', m.head % TAU);
      one('uSpeak', m.still ? 0 : m.speaking * o.ripples);
      one('uLoud', slow);
      one('uHalo', o.glow * (1 - 0.45 * day[0]) * (0.85 + 0.4 * fast + 0.3 * m.thinking));
      one('uTurn', 0.05 * Math.sin(t * 0.17) + 0.04 * Math.sin(drive * 0.14));
      one('uGain', 3 / (o.rings * 0.55 + 1));
      one('uLean', m.lean);
      one('uTilt', 1.9 + 0.5 * Math.sin(t * 0.21) + 0.3 * Math.sin(drive * 0.22));
      one('uTwist', (t * 0.16 + drive * 0.2) % TAU);
      one('uWide', shape.wide);
      one('uTurns', o.twist);
      one('uSpot', o.spot);
      one('uTail', 44 / (o.tail * o.tail));
      gl.uniform1i(at('uLook'), LOOKS.indexOf(o.look));
      gl.uniform2f(at('uPulse'), m.pulse, (m.pulse + 0.5) % 1);
      gl.uniform3f(at('uPtr'), near.x, near.y, near.pull);
      gl.uniform3fv(at('uInk'), this.ink as Float32Array);
      gl.uniform3fv(at('uCol'), this.colors as Float32Array);
      gl.uniform3fv(at('uAx'), [
        ...wave(drive * (mono ? 0.62 : 0.8), 0.3 * Math.sin(t * 0.4)),
        ...wave(1.1 - drive * (mono ? 0.5 : 0.62), 0.35 * Math.sin(t * 0.31 + 1)),
        ...wave(2.3 + drive * 0.5, 0.3 * Math.sin(t * 0.27 + 2)),
        ...wave(0.6 - drive * 0.7, 0.2),
      ]);
      gl.uniform4fv(at('uAmp'), shape.amp);
      gl.uniform4fv(at('uM'), M);
      gl.uniform3fv(at('uZ'), Z);
      gl.uniform2fv(at('uC'), C);
    });
  }
}

// Fourteen numbers that all work the same way: read from the attribute, within limits; null or undefined takes the attribute away.
for (const name of NUMBERS)
  Object.defineProperty(IhuiHalo.prototype, name, {
    configurable: true,
    enumerable: true,
    get(this: IhuiHalo) {
      return numberOf(name, this.getAttribute(name), this.look);
    },
    set(this: IhuiHalo, v: unknown) {
      this.put(name, v);
    },
  });

/** Registers `<ihui-halo>`. Safe to call twice; does nothing without a DOM. */
export function defineHalo(): void {
  define('ihui-halo', IhuiHalo);
}

declare global {
  interface HTMLElementTagNameMap {
    'ihui-halo': IhuiHalo;
  }
}
