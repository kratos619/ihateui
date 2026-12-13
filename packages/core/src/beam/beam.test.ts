// @vitest-environment happy-dom
import { afterEach, describe, expect, test, vi } from 'vitest';
import { defineBeam, easeRate, FLASH_MS, IhuiBeam, WORKING_RATE } from './beam.js';
import { styles } from './styles.js';

// Must run first: importing the module alone registers nothing.
test('importing the module registers nothing', () => {
  expect(customElements.get('ihui-beam')).toBeUndefined();
});

test('defineBeam registers ihui-beam once and is idempotent', () => {
  defineBeam();
  defineBeam();
  expect(customElements.get('ihui-beam')).toBe(IhuiBeam);
});

const make = (): IhuiBeam => {
  defineBeam();
  const el = document.createElement('ihui-beam');
  document.body.append(el);
  return el;
};

afterEach(() => {
  document.body.innerHTML = '';
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('attributes and properties', () => {
  test('defaults are glow, spectrum, rest, no drift', () => {
    const el = make();
    expect(el.variant).toBe('glow');
    expect(el.palette).toBe('spectrum');
    expect(el.state).toBe('rest');
    expect(el.drift).toBe(false);
  });

  test('properties reflect to attributes and back', () => {
    const el = make();
    el.variant = 'trace';
    el.state = 'working';
    el.palette = 'ember';
    el.drift = true;
    expect(el.getAttribute('variant')).toBe('trace');
    expect(el.getAttribute('state')).toBe('working');
    expect(el.getAttribute('palette')).toBe('ember');
    expect(el.hasAttribute('drift')).toBe(true);
    el.drift = false;
    expect(el.hasAttribute('drift')).toBe(false);
    for (const v of ['trace', 'pulse', 'glass', 'halo', 'horizon', 'foil', 'liquid', 'halftone', 'neon']) {
      el.setAttribute('variant', v);
      expect(el.variant).toBe(v);
    }
    el.setAttribute('variant', 'pulse');
    el.setAttribute('palette', 'mono');
    expect(el.variant).toBe('pulse');
    expect(el.palette).toBe('mono');
  });

  test('drift="false" means off (React 16-18 write drift={false} this way)', () => {
    const el = make();
    el.setAttribute('drift', 'false');
    expect(el.drift).toBe(false);
    el.setAttribute('drift', '');
    expect(el.drift).toBe(true);
    el.setAttribute('drift', 'true');
    expect(el.drift).toBe(true);
  });

  test('the drift property always wins over the attribute that is there', () => {
    const el = make();
    el.setAttribute('drift', 'false'); // Vue writes this first, and sets the property later
    el.drift = true;
    expect(el.drift).toBe(true);
    el.drift = false;
    expect(el.hasAttribute('drift')).toBe(false);
    el.drift = undefined as unknown as boolean; // React 19, a removed prop on the plain tag
    expect(el.drift).toBe(false);
  });

  test('unknown or removed values fall back to defaults', () => {
    const el = make();
    el.setAttribute('variant', 'rainbow');
    el.setAttribute('state', 'busy');
    el.setAttribute('palette', 'neon');
    expect(el.variant).toBe('glow');
    expect(el.state).toBe('rest');
    expect(el.palette).toBe('spectrum');
    el.variant = 'trace';
    el.removeAttribute('variant');
    expect(el.variant).toBe('glow');
  });
});

describe('shadow structure and stylesheet', () => {
  test('CSP-safe: one constructed stylesheet shared by every instance, no <style> element', () => {
    const a = make().shadowRoot!;
    const b = make().shadowRoot!;
    expect(a.querySelectorAll('style')).toHaveLength(0);
    expect(a.adoptedStyleSheets).toHaveLength(1);
    expect(b.adoptedStyleSheets[0]).toBe(a.adoptedStyleSheets[0]);
  });

  test('a slot between two hidden layers: seven fixed lamps each, one travelling light', () => {
    const root = make().shadowRoot!;
    expect([...root.children].map((e) => e.className || e.tagName)).toEqual(['back', 'SLOT', 'fx']);
    for (const layer of ['.back', '.fx']) {
      expect(root.querySelector(layer)!.getAttribute('aria-hidden')).toBe('true');
      expect(root.querySelectorAll(`${layer} i`)).toHaveLength(7);
    }
    expect(root.querySelectorAll('.light')).toHaveLength(1);
  });

  test('only liquid carries the lens filter, added once and kept out of other variants', () => {
    const el = make();
    const lens = () => el.shadowRoot!.querySelectorAll('svg');
    expect(lens()).toHaveLength(0);
    el.variant = 'liquid';
    el.variant = 'glass';
    el.variant = 'liquid';
    expect(lens()).toHaveLength(1);
    expect(lens()[0].getAttribute('aria-hidden')).toBe('true');
    expect(el.shadowRoot!.innerHTML).not.toContain('feImage'); // a data: image would break a strict CSP
  });

  test('every variant except the default has its own rules', () => {
    for (const v of ['trace', 'pulse', 'glass', 'halo', 'horizon', 'foil', 'liquid', 'halftone', 'neon']) expect(styles).toContain(`[variant=${v}]`);
  });

  test('stylesheet uses no @property and only ihui-beam- keyframes', () => {
    expect(styles).not.toContain('@property');
    const names = [...styles.matchAll(/@keyframes\s+([\w-]+)/g)].map((m) => m[1]);
    expect(names.length).toBeGreaterThan(0);
    for (const n of names) expect(n.startsWith('ihui-beam-')).toBe(true);
  });

  test('stylesheet encodes the spec defaults', () => {
    for (const s of [
      'var(--ihui-beam-c1,#ff5c8a)', 'var(--ihui-beam-c2,#9b6bff)', 'var(--ihui-beam-c3,#3ec6ff)', 'var(--ihui-beam-c4,#3fdcae)',
      'var(--ihui-beam-c1,#2ee6c5)', 'var(--ihui-beam-c3,#9d6bff)', 'var(--ihui-beam-c1,#ff4d3d)', 'var(--ihui-beam-c3,#ffc94a)',
      'var(--ihui-beam-c1,currentColor)', 'var(--ihui-beam-radius,16px)',
      // Four custom colours are a complete set: the fifth lamp colour follows c1 unless it is given.
      'var(--ihui-beam-c5,var(--ihui-beam-c1,#ffb057))',
      'var(--ihui-beam-width,1px)', 'var(--ihui-beam-rest,.85)', 'var(--ihui-beam-glow,.5)',
      'var(--ihui-beam-length,190px)', 'offset-rotate:auto',
      // Lamps sit on the host's real corners (utility classes included), and the layer is above children's z-index.
      'offset-path:border-box', '@supports not (offset-path:border-box)', 'pointer-events:none', 'z-index:10',
      'hue-rotate(-24deg)', 'hue-rotate(24deg)',
      'animation-play-state:paused!important', 'animation:none!important',
      'prefers-reduced-motion', 'prefers-reduced-transparency',
    ]) expect(styles).toContain(s);
    expect(styles).not.toContain('inset(0 round');
    // D-017: blur is GPU-heavy at many instances. Only glass and liquid may blur, and only what is behind them.
    expect(styles.replace(/backdrop-filter:(url\(#ihui-lens\) )?blur\(/g, '')).not.toContain('blur(');
    expect(styles).not.toContain('.fx{animation');
  });
});

describe('outcome states', () => {
  test('success, error and attention reflect and have their own colour and rules', () => {
    const el = make();
    for (const v of ['success', 'error', 'attention'] as const) {
      el.state = v;
      expect(el.getAttribute('state')).toBe(v);
      expect(el.state).toBe(v);
      expect(styles).toContain(`[state=${v}]`);
      expect(styles).toContain(`var(--ihui-beam-${v},`);
    }
  });

  test('working to success flashes; rest to error does not', () => {
    const el = make();
    el.state = 'error';
    expect(el.hasAttribute('data-settle')).toBe(false);
    el.state = 'working';
    el.state = 'success';
    expect(el.hasAttribute('data-settle')).toBe(true);
  });
});

describe('finish flash', () => {
  test('working to rest flashes for exactly FLASH_MS', () => {
    vi.useFakeTimers();
    const el = make();
    el.state = 'working';
    el.state = 'rest';
    expect(el.hasAttribute('data-settle')).toBe(true);
    vi.advanceTimersByTime(FLASH_MS - 1);
    expect(el.hasAttribute('data-settle')).toBe(true);
    vi.advanceTimersByTime(1);
    expect(el.hasAttribute('data-settle')).toBe(false);
  });

  test('rest to working does not flash', () => {
    const el = make();
    el.state = 'working';
    expect(el.hasAttribute('data-settle')).toBe(false);
  });

  test('rapid toggling restarts the flash instead of ending it early', () => {
    vi.useFakeTimers();
    const el = make();
    el.state = 'working';
    el.state = 'rest';
    vi.advanceTimersByTime(100);
    el.state = 'working';
    el.state = 'rest';
    vi.advanceTimersByTime(FLASH_MS - 1);
    expect(el.hasAttribute('data-settle')).toBe(true);
    vi.advanceTimersByTime(1);
    expect(el.hasAttribute('data-settle')).toBe(false);
  });
});

describe('speed easing', () => {
  test('WORKING_RATE is 2.4', () => expect(WORKING_RATE).toBe(2.4));

  test('easeRate runs from start to target over 700ms, ease-out, clamped', () => {
    expect(easeRate(1, 2.8, 0)).toBe(1);
    expect(easeRate(1, 2.8, 700)).toBeCloseTo(2.8);
    expect(easeRate(1, 2.8, 5000)).toBeCloseTo(2.8);
    expect(easeRate(1, 2.8, 350)).toBeGreaterThan(1.9);
    let prev = 1;
    for (let t = 0; t <= 700; t += 50) {
      const r = easeRate(1, 2.8, t);
      expect(r).toBeGreaterThanOrEqual(prev);
      prev = r;
    }
  });

  test('applies the rate only to ihui-beam animations', () => {
    vi.useFakeTimers();
    const el = make();
    const mine = { animationName: 'ihui-beam-travel', updatePlaybackRate: vi.fn() };
    const other = { animationName: 'host-fade', updatePlaybackRate: vi.fn() };
    Object.assign(el.shadowRoot!, { getAnimations: () => [mine, other] });
    el.state = 'working';
    vi.advanceTimersByTime(1000);
    expect(mine.updatePlaybackRate).toHaveBeenLastCalledWith(WORKING_RATE);
    expect(other.updatePlaybackRate).not.toHaveBeenCalled();
  });

  test('does nothing when getAnimations is unavailable', () => {
    vi.useFakeTimers();
    const el = make();
    Object.assign(el.shadowRoot!, { getAnimations: undefined });
    el.state = 'working';
    expect(() => vi.advanceTimersByTime(1000)).not.toThrow();
  });
});

describe('offscreen pause and lifecycle', () => {
  class FakeIO {
    static last: FakeIO;
    observed: Element[] = [];
    disconnected = false;
    constructor(public cb: (entries: { isIntersecting: boolean }[]) => void) { FakeIO.last = this; }
    observe(el: Element) { this.observed.push(el); }
    disconnect() { this.disconnected = true; }
    unobserve() {}
    takeRecords() { return []; }
  }

  test('pauses offscreen, resumes on screen', () => {
    vi.stubGlobal('IntersectionObserver', FakeIO);
    const el = make();
    expect(FakeIO.last.observed).toContain(el);
    FakeIO.last.cb([{ isIntersecting: false }]);
    expect(el.hasAttribute('data-offscreen')).toBe(true);
    FakeIO.last.cb([{ isIntersecting: true }]);
    expect(el.hasAttribute('data-offscreen')).toBe(false);
  });

  test('disconnect cleans up; reconnect observes again', () => {
    vi.useFakeTimers();
    vi.stubGlobal('IntersectionObserver', FakeIO);
    const el = make();
    const first = FakeIO.last;
    el.state = 'working';
    el.state = 'rest';
    el.remove();
    expect(first.disconnected).toBe(true);
    expect(el.hasAttribute('data-settle')).toBe(false);
    expect(() => vi.advanceTimersByTime(2000)).not.toThrow();
    document.body.append(el);
    expect(FakeIO.last).not.toBe(first);
    expect(FakeIO.last.observed).toContain(el);
  });

  test('works without IntersectionObserver', () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    expect(() => make().remove()).not.toThrow();
  });
});
