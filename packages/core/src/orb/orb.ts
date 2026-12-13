import { define } from '../define.js';
import { Player } from './player.js';
import { clamp, PALETTES, STATES, VARIANTS, type OrbPalette, type OrbState, type OrbVariant } from './shapes.js';

export type { OrbPalette, OrbState, OrbVariant } from './shapes.js';

// ponytail: pick, adopt and Base repeat beam.ts, so the published ihui.min.js stays as it is. Share them when a third component needs them.
const pick = <T extends string>(value: string | null, allowed: readonly T[]): T => {
  const i = allowed.indexOf(value as T);
  return allowed[i < 0 ? 0 : i];
};

// fit-content, not auto: a flex or grid parent would stretch the box past the orb
const styles = ':host{display:inline-block;width:fit-content;height:fit-content;flex:none;vertical-align:middle;line-height:0}:host([hidden]){display:none}canvas{display:block}';
let sheet: CSSStyleSheet | undefined;
/** Adopt one shared constructed sheet, which a strict CSP allows; returns a <style> fallback where sheets cannot be constructed. */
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

/** `<ihui-orb>`: a small orb of fine dots that shows what an AI is doing. */
export class IhuiOrb extends Base {
  static get observedAttributes(): string[] {
    return ['variant', 'state', 'palette', 'size', 'paused', 'label'];
  }

  private canvas: HTMLCanvasElement;
  private player?: Player;
  private loudness = 0;

  constructor() {
    super();
    const root = this.attachShadow({ mode: 'open' });
    root.innerHTML = adopt(root) + '<canvas aria-hidden="true"></canvas>';
    this.canvas = root.querySelector('canvas') as HTMLCanvasElement;
    const pen = this.canvas.getContext('2d');
    if (pen) this.player = new Player(this, this.canvas, pen);
  }

  get variant(): OrbVariant {
    return pick(this.getAttribute('variant'), VARIANTS);
  }
  set variant(value: OrbVariant) {
    this.setAttribute('variant', value);
  }

  get state(): OrbState {
    return pick(this.getAttribute('state'), STATES);
  }
  set state(value: OrbState) {
    this.setAttribute('state', value);
  }

  get palette(): OrbPalette {
    return pick(this.getAttribute('palette'), PALETTES);
  }
  set palette(value: OrbPalette) {
    this.setAttribute('palette', value);
  }

  /** Width and height in CSS px, at most 512. */
  get size(): number {
    const v = parseFloat(this.getAttribute('size') || '');
    return v > 0 ? Math.min(512, v) : 64;
  }
  set size(value: number) {
    this.setAttribute('size', String(value));
  }

  /** Text for screen readers. Without it the orb is hidden from them. */
  get label(): string {
    return this.getAttribute('label') || '';
  }
  set label(value: string) {
    if (value) this.setAttribute('label', value);
    else this.removeAttribute('label');
  }

  /** Stop the movement. A new state still shows its picture. */
  get paused(): boolean {
    // React 16-18 render paused={false} as paused="false", so that value means off.
    const v = this.getAttribute('paused');
    return v !== null && v !== 'false';
  }
  set paused(value: boolean) {
    if (value) this.setAttribute('paused', ''); // not toggleAttribute: it would leave an existing "false" as it is
    else this.removeAttribute('paused');
  }

  /** How loud the voice is now, 0 to 1. Used by listening and speaking. Your app owns the microphone. */
  get level(): number {
    return this.loudness;
  }
  set level(value: number) {
    this.loudness = clamp(Number(value) || 0);
  }

  connectedCallback(): void {
    // A property set before upgrade is an own property shadowing our setter; replay it.
    const self = this as unknown as Record<string, unknown>;
    for (const p of ['variant', 'state', 'palette', 'size', 'label', 'paused', 'level']) {
      if (Object.prototype.hasOwnProperty.call(this, p)) {
        const value = self[p];
        delete self[p];
        self[p] = value;
      }
    }
    this.name();
    if (this.player) this.player.start();
  }

  disconnectedCallback(): void {
    if (this.player) this.player.stop();
  }

  attributeChangedCallback(name: string, old: string | null, now: string | null): void {
    if (old === now || !this.isConnected) return;
    if (name === 'label') this.name();
    else if (this.player) this.player.update();
  }

  /** The canvas carries the label, so the orb adds no attributes to your element. */
  private name(): void {
    const { canvas, label } = this;
    if (label) {
      canvas.setAttribute('role', 'img');
      canvas.setAttribute('aria-label', label);
      canvas.removeAttribute('aria-hidden');
    } else {
      canvas.removeAttribute('role');
      canvas.removeAttribute('aria-label');
      canvas.setAttribute('aria-hidden', 'true');
    }
  }
}

/** Register `<ihui-orb>`. Idempotent; no-op where custom elements are unavailable. */
export function defineOrb(): void {
  define('ihui-orb', IhuiOrb);
}

declare global {
  interface HTMLElementTagNameMap {
    'ihui-orb': IhuiOrb;
  }
}
