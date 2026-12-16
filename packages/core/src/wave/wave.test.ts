// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { defineWave, IhuiWave } from './wave.js';

// Must run first: importing the module alone registers nothing.
test('importing the module registers nothing', () => {
  expect(customElements.get('ihui-wave')).toBeUndefined();
});

const ATTRS = ['revealed', 'type', 'tone', 'palette', 'speed', 'lean', 'source'];
const VIEWS = '<div><button id="a">Go</button></div><div slot="revealed"><a href="#x" id="b">Next</a></div>';
const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
const part = (el: IhuiWave, name: string) => el.shadowRoot!.querySelector(`[part=${name}]`)!;
const ends = (el: IhuiWave) => {
  const seen: unknown[] = [];
  el.addEventListener('ihui-wave-end', (e) => seen.push((e as CustomEvent).detail));
  return seen;
};
const nextEnd = (el: IhuiWave) => new Promise((r) => el.addEventListener('ihui-wave-end', (e) => r((e as CustomEvent).detail), { once: true }));
const make = (html = VIEWS, attrs: Record<string, string> = {}): IhuiWave => {
  const el = document.createElement('ihui-wave') as IhuiWave;
  el.innerHTML = html;
  for (const k of Object.keys(attrs)) el.setAttribute(k, attrs[k]);
  document.body.append(el);
  return el;
};
// happy-dom lays nothing out; give the element a size so the wave would run.
const sized = (el: IhuiWave) => {
  Object.defineProperty(el, 'clientWidth', { value: 380 });
  Object.defineProperty(el, 'clientHeight', { value: 240 });
};

// Frameworks can set properties before the element upgrades.
test('properties set before defineWave apply on connect, with no wave and no event', async () => {
  const el = document.createElement('ihui-wave') as IhuiWave;
  el.innerHTML = VIEWS;
  Object.assign(el, { revealed: true, type: 'center', tone: 'success', palette: 'aurora', speed: 2, lean: 0.3, source: '#a' });
  const seen = ends(el);
  document.body.append(el);
  defineWave();
  defineWave();
  expect(customElements.get('ihui-wave')).toBe(IhuiWave);
  expect(ATTRS.map((a) => el.getAttribute(a))).toEqual(['', 'center', 'success', 'aurora', '2', '0.3', '#a']);
  expect(Object.prototype.hasOwnProperty.call(el, 'revealed')).toBe(false);
  expect(part(el, 'revealed').hasAttribute('inert')).toBe(false);
  expect(part(el, 'first').hasAttribute('inert')).toBe(true);
  await frame();
  await frame();
  expect(seen).toEqual([]);
  el.remove();
});

let warn: ReturnType<typeof vi.spyOn>;
let reduce = false;
beforeEach(() => {
  reduce = false;
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: reduce && q.indexOf('reduce') >= 0 }));
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  document.body.innerHTML = '';
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('attributes and properties', () => {
  test('defaults', () => {
    const el = make();
    expect([el.revealed, el.type, el.tone, el.palette, el.speed, el.lean, el.source]).toEqual([false, 'vertical', null, null, 1, 0.6, '']);
  });

  test('properties reflect to attributes and back', () => {
    const el = make();
    Object.assign(el, { type: 'diagonal', tone: 'danger', palette: 'mono', speed: 9, lean: -1, source: '.go' });
    expect(ATTRS.slice(1).map((a) => el.getAttribute(a))).toEqual(['diagonal', 'danger', 'mono', '9', '-1', '.go']);
    expect([el.type, el.tone, el.palette, el.speed, el.lean, el.source]).toEqual(['diagonal', 'danger', 'mono', 3, 0, '.go']);
    el.type = 'zigzag' as never;
    el.setAttribute('tone', 'loud');
    el.setAttribute('palette', 'neon');
    el.setAttribute('speed', 'fast');
    expect([el.type, el.tone, el.palette, el.speed]).toEqual(['vertical', null, null, 1]);
    Object.assign(el, { tone: null, palette: null, source: '' });
    expect(['tone', 'palette', 'source'].map((a) => el.hasAttribute(a))).toEqual([false, false, false]);
  });

  test('revealed="false" reads as false', () => {
    const el = make(VIEWS, { revealed: 'false' });
    expect(el.revealed).toBe(false);
    expect(part(el, 'first').hasAttribute('inert')).toBe(false);
    el.revealed = true;
    expect(el.getAttribute('revealed')).toBe('');
    el.revealed = false;
    expect(el.hasAttribute('revealed')).toBe(false);
  });
});

describe('running', () => {
  test('revealing swaps the views, fires the end event and moves focus into the new view', async () => {
    const el = make();
    (el.querySelector('#a') as HTMLButtonElement).focus();
    const end = nextEnd(el);
    el.revealed = true;
    expect(await end).toEqual({ revealed: true });
    expect(part(el, 'revealed').hasAttribute('inert')).toBe(false);
    expect(part(el, 'first').hasAttribute('inert')).toBe(true);
    expect(document.activeElement).toBe(el.querySelector('#b'));
    expect(warn).not.toHaveBeenCalled(); // zero size is not a fault
  });

  test('starting revealed shows that view with no event', async () => {
    defineWave();
    const el = make(VIEWS, { revealed: '' });
    const seen = ends(el);
    await frame();
    await frame();
    expect(part(el, 'revealed').hasAttribute('inert')).toBe(false);
    expect(seen).toEqual([]);
  });

  test('"" to "false" runs back; absent to "false" changes nothing', async () => {
    const el = make();
    const seen = ends(el);
    el.setAttribute('revealed', 'false');
    await frame();
    await frame();
    expect(seen).toEqual([]);
    let end = nextEnd(el);
    el.setAttribute('revealed', '');
    expect(await end).toEqual({ revealed: true });
    end = nextEnd(el);
    el.setAttribute('revealed', 'false');
    expect(await end).toEqual({ revealed: false });
    expect(part(el, 'first').hasAttribute('inert')).toBe(false);
  });

  test('toggled three times in one frame: one run, one event, on the last value', async () => {
    const el = make();
    const seen = ends(el);
    el.revealed = true;
    el.revealed = false;
    el.revealed = true;
    await frame();
    await frame();
    expect(seen).toEqual([{ revealed: true }]);
  });

  test('play() runs the wave; reset(true) goes straight there with no event', async () => {
    const el = make();
    let end = nextEnd(el);
    el.play();
    expect(el.revealed).toBe(true);
    expect(await end).toEqual({ revealed: true });
    end = nextEnd(el);
    el.play(false);
    expect(await end).toEqual({ revealed: false });
    const seen = ends(el);
    el.reset(true);
    expect(el.revealed).toBe(true);
    expect(part(el, 'revealed').hasAttribute('inert')).toBe(false);
    el.reset();
    expect(el.revealed).toBe(false);
    expect(part(el, 'first').hasAttribute('inert')).toBe(false);
    await frame();
    await frame();
    expect(seen).toEqual([]);
  });

  test('removed before the run starts: no error and no event', async () => {
    const el = make();
    const seen = ends(el);
    const errors: unknown[] = [];
    window.addEventListener('error', (e) => errors.push(e));
    el.revealed = true;
    el.remove();
    await frame();
    await frame();
    expect([seen, errors]).toEqual([[], []]);
  });

  test('reduced motion crossfades without asking for WebGL or warning', async () => {
    reduce = true;
    const gl = vi.spyOn(HTMLCanvasElement.prototype, 'getContext');
    const el = make();
    sized(el);
    const end = nextEnd(el);
    el.revealed = true;
    expect(await end).toEqual({ revealed: true });
    expect(gl.mock.calls.filter((c) => c[0] === 'webgl2')).toEqual([]);
    expect(warn).not.toHaveBeenCalled();
  });

  test('no WebGL 2: crossfades and says why once', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    const el = make();
    sized(el);
    let end = nextEnd(el);
    el.revealed = true;
    expect(await end).toEqual({ revealed: true });
    end = nextEnd(el);
    el.revealed = false;
    expect(await end).toEqual({ revealed: false });
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0][0])).toMatch(/^ihui-wave: WebGL 2/);
  });

  test('a wave with no revealed view stays on its one view', async () => {
    const el = make('<p>only</p>', { revealed: '' });
    expect(part(el, 'first').hasAttribute('inert')).toBe(false);
    const end = nextEnd(el);
    el.revealed = false;
    await end;
    el.reset(true);
    expect(part(el, 'first').hasAttribute('inert')).toBe(false);
  });
});
