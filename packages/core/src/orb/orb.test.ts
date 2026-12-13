// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { defineOrb, IhuiOrb } from './orb.js';

// Must run first: importing the module alone registers nothing.
test('importing the module registers nothing', () => {
  expect(customElements.get('ihui-orb')).toBeUndefined();
});

// Frameworks can set properties before the element upgrades.
test('properties set before defineOrb are applied after it', () => {
  const el = document.createElement('ihui-orb') as IhuiOrb;
  Object.assign(el, { variant: 'meridian', state: 'thinking', palette: 'teal', size: 40, label: 'Busy', paused: true, level: 0.7 });
  document.body.append(el);
  defineOrb();
  defineOrb();
  expect(customElements.get('ihui-orb')).toBe(IhuiOrb);
  expect(['variant', 'state', 'palette', 'size', 'label', 'paused'].map((a) => el.getAttribute(a))).toEqual(['meridian', 'thinking', 'teal', '40', 'Busy', '']);
  expect(el.level).toBe(0.7);
  expect(Object.prototype.hasOwnProperty.call(el, 'level')).toBe(false);
  el.remove();
});

// happy-dom has no canvas drawing, so record what would be drawn: one string per frame.
let frames: string[];
class FakeIO {
  static last: FakeIO | undefined;
  seen = new Set<Element>();
  disconnected = false;
  constructor(public cb: (e: { target: Element; isIntersecting: boolean }[]) => void) { FakeIO.last = this; }
  observe(target: Element) { this.seen.add(target); }
  unobserve(target: Element) { this.seen.delete(target); }
  disconnect() { this.disconnected = true; }
}
const show = (el: Element, isIntersecting = true) => FakeIO.last!.cb([{ target: el, isIntersecting }]);
let media: { matches: boolean; onchange: (() => void) | null };

beforeEach(() => {
  vi.useFakeTimers();
  frames = [];
  media = { matches: false, onchange: null };
  vi.stubGlobal('IntersectionObserver', FakeIO);
  vi.stubGlobal('matchMedia', () => media);
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((function (this: HTMLCanvasElement) { const owner = this; return {
    clearRect: () => { if (this.getRootNode() instanceof ShadowRoot) frames.push(''); }, // not the colour check's own canvas
    beginPath() {}, fill() {},
    createRadialGradient: () => ({ addColorStop() {} }),
    getImageData: () => ({ data: [250, 250, 250, 255] }),
    arc(x: number, y: number, r: number) { frames[frames.length - 1] += `${x.toFixed(2)},${y.toFixed(2)},${r.toFixed(2)} `; },
    fillRect(x: number, y: number, w: number) { if (owner.getRootNode() instanceof ShadowRoot) frames[frames.length - 1] += `${(x + w / 2).toFixed(2)},${(y + w / 2).toFixed(2)},${(w / 2).toFixed(2)} `; },
  }; }) as never);
});
afterEach(() => {
  document.body.innerHTML = '';
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
const make = (attrs: Record<string, string> = {}): IhuiOrb => {
  const el = document.createElement('ihui-orb');
  for (const k of Object.keys(attrs)) el.setAttribute(k, attrs[k]);
  document.body.append(el);
  return el;
};
const canvas = (el: IhuiOrb) => el.shadowRoot!.querySelector('canvas')!;
const last = () => frames[frames.length - 1];

describe('attributes and properties', () => {
  test('defaults', () => {
    const el = make();
    expect([el.variant, el.state, el.palette, el.size, el.label, el.paused, el.level]).toEqual(['gyro', 'idle', 'iris', 64, '', false, 0]);
  });

  test('properties reflect to attributes and back', () => {
    const el = make();
    Object.assign(el, { variant: 'meridian', state: 'solving', palette: 'rose', size: 120, label: 'Solving', paused: true });
    expect(['variant', 'state', 'palette', 'size', 'label', 'paused'].map((a) => el.getAttribute(a))).toEqual(['meridian', 'solving', 'rose', '120', 'Solving', '']);
    el.paused = false;
    expect(el.hasAttribute('paused')).toBe(false);
  });

  test('unknown, removed or undefined values use the default', () => {
    const el = make({ variant: 'ultron', state: 'busy', palette: 'gold', size: 'big' });
    expect([el.variant, el.state, el.palette, el.size]).toEqual(['gyro', 'idle', 'iris', 64]);
    Object.assign(el, { variant: undefined, state: undefined, palette: undefined, size: undefined, label: undefined, paused: undefined }); // React 19, removed props
    expect([el.variant, el.state, el.palette, el.size, el.label, el.paused]).toEqual(['gyro', 'idle', 'iris', 64, '', false]);
    for (const size of ['0', '-5', 'NaN']) { el.setAttribute('size', size); expect(el.size).toBe(64); }
    el.size = 9999;
    expect(el.size).toBe(512);
  });

  test('paused="false" means off (React 16-18 write paused={false} this way)', () => {
    expect(make({ paused: 'false' }).paused).toBe(false);
    expect(make({ paused: '' }).paused).toBe(true);
    const el = make({ paused: 'false' }); // Vue writes this first, and sets the property later
    el.paused = true;
    expect(el.paused).toBe(true);
  });

  test('level is kept between 0 and 1, and anything that is not a number is 0', () => {
    const el = make();
    for (const [given, kept] of [[0.4, 0.4], [7, 1], [-1, 0], [NaN, 0], [Infinity, 1], ['0.5', 0.5], ['loud', 0], [null, 0], [undefined, 0]]) {
      el.level = given as number;
      expect(el.level).toBe(kept);
    }
  });

  test('an image with a label; hidden from screen readers without one', () => {
    const el = make();
    expect(canvas(el).getAttribute('aria-hidden')).toBe('true');
    el.label = 'Thinking';
    expect([canvas(el).getAttribute('role'), canvas(el).getAttribute('aria-label'), canvas(el).hasAttribute('aria-hidden')]).toEqual(['img', 'Thinking', false]);
    el.label = '';
    expect([canvas(el).hasAttribute('role'), canvas(el).hasAttribute('aria-label'), canvas(el).getAttribute('aria-hidden')]).toEqual([false, false, 'true']);
  });

  test('never writes attributes of its own on the host, so frameworks see no surprise', () => {
    const el = make({ state: 'thinking' });
    show(el);
    vi.advanceTimersByTime(1000);
    expect(el.getAttributeNames()).toEqual(['state']);
  });
});

test('CSP-safe: one constructed stylesheet shared by every orb, no <style> element', () => {
  const a = make().shadowRoot!, b = make().shadowRoot!;
  expect(a.querySelectorAll('style')).toHaveLength(0);
  expect(b.adoptedStyleSheets[0]).toBe(a.adoptedStyleSheets[0]);
});

describe('drawing', () => {
  test('draws at once, then every frame while on screen', () => {
    const el = make();
    expect(frames).toHaveLength(1);
    vi.advanceTimersByTime(200);
    expect(frames).toHaveLength(1); // not known to be on screen yet
    show(el);
    vi.advanceTimersByTime(200);
    expect(frames.length).toBeGreaterThan(8);
    show(el, false);
    const n = frames.length;
    vi.advanceTimersByTime(2000);
    expect(frames).toHaveLength(n);
  });

  test('size sets the canvas, sharp on dense screens, also after a move to another screen', () => {
    vi.stubGlobal('devicePixelRatio', 2);
    const el = make({ size: '40' });
    expect([canvas(el).width, canvas(el).style.width, canvas(el).style.height]).toEqual([80, '40px', '40px']);
    el.size = 100;
    expect([canvas(el).width, canvas(el).style.width]).toEqual([200, '100px']);
    show(el);
    vi.stubGlobal('devicePixelRatio', 1);
    vi.advanceTimersByTime(600);
    expect(canvas(el).width).toBe(100);
  });

  test('a new state starts from the old picture and settles on the new one', () => {
    const points = (s: string) => s.trim().split(' ').map((p) => p.split(',').map(Number));
    const el = make({ state: 'success' });
    show(el);
    vi.advanceTimersByTime(100);
    const before = points(last());
    el.state = 'error';
    vi.advanceTimersByTime(17);
    const near = (p: number[]) => Math.min(...before.map((q) => Math.hypot(p[0] - q[0], p[1] - q[1])));
    expect(Math.max(...points(last()).map(near))).toBeLessThan(6);
    vi.advanceTimersByTime(3000);
    expect(points(last())).toHaveLength(53); // a soft light, ring of 44, stroke of 7 and one dot
  });

  test('paused: stops, but a new state still shows its own picture', () => {
    const el = make({ state: 'success', paused: '' });
    show(el);
    const tick = last(), n = frames.length;
    vi.advanceTimersByTime(1000);
    expect(frames).toHaveLength(n);
    el.state = 'error';
    expect(last()).not.toBe(tick);
    expect(last().trim().split(' ')).toHaveLength(53);
    el.paused = false;
    vi.advanceTimersByTime(200);
    expect(frames.length).toBeGreaterThan(n + 5);
  });

  test('reduced motion: still, changes with the state, and follows a live change of the setting', () => {
    media.matches = true;
    const el = make();
    show(el);
    const n = frames.length, idle = last();
    vi.advanceTimersByTime(2000);
    expect(frames).toHaveLength(n);
    el.state = 'solving';
    expect(last()).not.toBe(idle);
    media.matches = false;
    media.onchange!();
    const m = frames.length;
    vi.advanceTimersByTime(200);
    expect(frames.length).toBeGreaterThan(m + 5);
  });

  test('the theme is read from the text colour, also when paused', () => {
    const el = make({ paused: '' });
    let color = 'rgb(20, 20, 20)';
    vi.stubGlobal('getComputedStyle', () => ({ color }));
    show(el);
    const n = frames.length;
    vi.advanceTimersByTime(1100);
    expect(frames).toHaveLength(n);
    color = 'oklch(0.985 0 0)';
    vi.advanceTimersByTime(600);
    expect(frames).toHaveLength(n + 1);
  });

  test('a canvas that cannot draw leaves an empty orb, not an error', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    const el = make();
    show(el);
    expect(() => { vi.advanceTimersByTime(600); el.state = 'error'; el.remove(); }).not.toThrow();
  });
});

describe('lifecycle', () => {
  test('removing the last orb leaves nothing running', () => {
    const a = make(), b = make();
    show(a);
    show(b);
    vi.advanceTimersByTime(100);
    a.remove();
    expect(FakeIO.last!.disconnected).toBe(false);
    b.remove();
    expect(vi.getTimerCount()).toBe(0);
    expect(FakeIO.last!.disconnected).toBe(true);
    expect(media.onchange).toBeNull();
  });

  test('put back or moved, it runs again with one loop', () => {
    const el = make();
    show(el);
    document.body.prepend(el);
    el.remove();
    document.body.append(el);
    expect(FakeIO.last!.seen.has(el)).toBe(true);
    show(el);
    frames.length = 0;
    vi.advanceTimersByTime(160);
    expect(frames.length).toBeGreaterThan(7);
    expect(frames.length).toBeLessThan(13);
  });

  test('without IntersectionObserver or matchMedia it simply runs', () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    vi.stubGlobal('matchMedia', undefined);
    make();
    vi.advanceTimersByTime(160);
    expect(frames.length).toBeGreaterThan(5);
  });
});
