import { define } from '../define.js';
import { styles } from './styles.js';

export type BeamVariant = 'glow' | 'trace' | 'pulse' | 'glass' | 'halo' | 'horizon' | 'foil' | 'liquid' | 'halftone' | 'neon';
export type BeamState = 'rest' | 'working' | 'success' | 'error' | 'attention';
export type BeamPalette = 'spectrum' | 'aurora' | 'ember' | 'mono';

const VARIANTS: readonly string[] = ['glow', 'trace', 'pulse', 'glass', 'halo', 'horizon', 'foil', 'liquid', 'halftone', 'neon'];
const STATES: readonly string[] = ['rest', 'working', 'success', 'error', 'attention'];
const PALETTES: readonly string[] = ['spectrum', 'aurora', 'ember', 'mono'];

/** Attribute value if it is one of `allowed`, else the first (default) entry. */
function pick<T extends string>(value: string | null, allowed: readonly string[]): T {
  return (value !== null && allowed.indexOf(value) > -1 ? value : allowed[0]) as T;
}

export const FLASH_MS = 140;
export const EASE_MS = 700;
export const WORKING_RATE = 2.4;

const LAMPS = '<i></i>'.repeat(7);

/**
 * Lens for the liquid variant: pushes the backdrop inward near each edge. The map is built from plain floods
 * (red = x shift, green = y shift, 128 = none) instead of an image, so a strict CSP allows it.
 */
const flood = (x: number, y: number, w: number, h: number, rgb: string, id: string): string =>
  `<feFlood x="${x}" y="${y}" width="${w}" height="${h}" flood-color="rgb(${rgb})" result="${id}"/>`;
const axis = (a: string, b: string, c: string, dev: string, id: string): string =>
  `<feMerge><feMergeNode in="${a}"/><feMergeNode in="${b}"/><feMergeNode in="${c}"/></feMerge><feGaussianBlur stdDeviation="${dev}" result="${id}"/>`;
const LENS =
  '<svg aria-hidden="true" width="0" height="0"><filter id="ihui-lens" x="0" y="0" width="1" height="1" primitiveUnits="objectBoundingBox" color-interpolation-filters="sRGB">' +
  flood(0, 0, 1, 1, '128,0,0', 'a') + flood(0, 0, 0.08, 1, '255,0,0', 'b') + flood(0.92, 0, 0.08, 1, '0,0,0', 'c') + axis('a', 'b', 'c', '.044 0', 'x') +
  flood(0, 0, 1, 1, '0,128,0', 'd') + flood(0, 0, 1, 0.18, '0,255,0', 'e') + flood(0, 0.82, 1, 0.18, '0,0,0', 'f') + axis('d', 'e', 'f', '0 .1', 'y') +
  '<feComposite in="x" in2="y" operator="arithmetic" k2="1" k3="1" result="m"/>' +
  '<feDisplacementMap in="SourceGraphic" in2="m" scale=".2" xChannelSelector="R" yChannelSelector="G"/></filter></svg>';

/** Cubic ease-out from `from` to `to`, `elapsed` ms into an EASE_MS glide. */
export function easeRate(from: number, to: number, elapsed: number): number {
  const k = Math.min(1, Math.max(0, elapsed / EASE_MS));
  return from + (to - from) * (1 - Math.pow(1 - k, 3));
}

// One constructed sheet shared by every instance: parsed once, and allowed under a strict CSP
// (style-src without 'unsafe-inline' blocks <style> elements, not constructed sheets).
let sheet: CSSStyleSheet | undefined;

/** Adopt the shared sheet; returns a <style> fallback where sheets cannot be constructed. */
function adopt(root: ShadowRoot): string {
  try {
    if (!sheet) {
      const s = new CSSStyleSheet();
      s.replaceSync(styles);
      sheet = s;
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

/** `<ihui-beam>`: a colored border light that shows rest, focus, working, a finish flash and the outcome. */
export class IhuiBeam extends Base {
  static get observedAttributes(): string[] {
    return ['state', 'variant', 'drift'];
  }

  private rate = 1;
  private raf = 0;
  private settle?: ReturnType<typeof setTimeout>;
  private io?: IntersectionObserver;

  constructor() {
    super();
    const root = this.attachShadow({ mode: 'open' });
    root.innerHTML =
      adopt(root) +
      `<div class="back" aria-hidden="true">${LAMPS}</div><slot></slot>` +
      `<div class="fx" aria-hidden="true">${LAMPS}<div class="light"></div></div>`;
  }

  get variant(): BeamVariant {
    return pick<BeamVariant>(this.getAttribute('variant'), VARIANTS);
  }
  set variant(value: BeamVariant) {
    this.setAttribute('variant', value);
  }

  get palette(): BeamPalette {
    return pick<BeamPalette>(this.getAttribute('palette'), PALETTES);
  }
  set palette(value: BeamPalette) {
    this.setAttribute('palette', value);
  }

  /** Slow hue shift of the light. Off by default; costs a filter repaint. */
  get drift(): boolean {
    // React 16-18 render drift={false} as drift="false", so that value means off.
    const v = this.getAttribute('drift');
    return v !== null && v !== 'false';
  }
  set drift(value: boolean) {
    if (value) this.setAttribute('drift', ''); // not toggleAttribute: it would leave an existing "false" as it is
    else this.removeAttribute('drift');
  }

  get state(): BeamState {
    return pick<BeamState>(this.getAttribute('state'), STATES);
  }
  set state(value: BeamState) {
    this.setAttribute('state', value);
  }

  connectedCallback(): void {
    // A property set before upgrade is an own property shadowing our setter; replay it.
    const self = this as unknown as Record<string, unknown>;
    for (const p of ['variant', 'palette', 'drift', 'state']) {
      if (Object.prototype.hasOwnProperty.call(this, p)) {
        const value = self[p];
        delete self[p];
        self[p] = value;
      }
    }
    if (typeof IntersectionObserver !== 'undefined') {
      this.io = new IntersectionObserver((entries) => {
        for (const e of entries) this.toggleAttribute('data-offscreen', !e.isIntersecting);
      });
      this.io.observe(this);
    }
    this.ease();
  }

  disconnectedCallback(): void {
    if (this.io) this.io.disconnect();
    this.io = undefined;
    if (typeof cancelAnimationFrame !== 'undefined') cancelAnimationFrame(this.raf);
    clearTimeout(this.settle);
    this.removeAttribute('data-settle');
  }

  attributeChangedCallback(name: string, old: string | null, now: string | null): void {
    if (old === now) return;
    if (name === 'state' && old === 'working') this.flash();
    const root = this.shadowRoot;
    if (name === 'variant' && now === 'liquid' && root && !root.querySelector('svg')) {
      const t = document.createElement('template');
      t.innerHTML = LENS;
      root.append(t.content);
    }
    this.ease(); // any change can start new animations, and they need the current rate
  }

  private flash(): void {
    clearTimeout(this.settle);
    this.setAttribute('data-settle', '');
    this.settle = setTimeout(() => this.removeAttribute('data-settle'), FLASH_MS);
  }

  /** Glide playback rate toward the state's target; keeps each light's position. */
  private ease(): void {
    if (!this.isConnected || typeof requestAnimationFrame === 'undefined') return;
    const from = this.rate;
    const to = this.state === 'working' ? WORKING_RATE : 1;
    let t0 = -1;
    cancelAnimationFrame(this.raf);
    const step = (t: number): void => {
      if (t0 < 0) t0 = t;
      this.applyRate(easeRate(from, to, t - t0));
      if (t - t0 < EASE_MS && from !== to) this.raf = requestAnimationFrame(step);
    };
    this.raf = requestAnimationFrame(step);
  }

  private applyRate(rate: number): void {
    this.rate = rate;
    const root = this.shadowRoot;
    if (!root || typeof root.getAnimations !== 'function') return;
    for (const a of root.getAnimations()) {
      const name = (a as CSSAnimation).animationName;
      if (name && name.indexOf('ihui-beam-') === 0) a.updatePlaybackRate(rate);
    }
  }
}

/** Register `<ihui-beam>`. Idempotent; no-op where custom elements are unavailable. */
export function defineBeam(): void {
  define('ihui-beam', IhuiBeam);
}

declare global {
  interface HTMLElementTagNameMap {
    'ihui-beam': IhuiBeam;
  }
}
