// @vitest-environment happy-dom
import { expect, test } from 'vitest';
import { filterMarkup } from './filter.js';
import { defineGoo, IhuiGoo } from './goo.js';

const SPLIT = '<button data-goo="trigger" aria-label="Add"><svg data-goo="icon"></svg></button><button data-goo="item">A</button><button data-goo="item">B</button>';
const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
const toggles = (el: Element) => {
  const seen: unknown[] = [];
  el.addEventListener('ihui-goo-toggle', (e) => seen.push((e as CustomEvent).detail));
  return seen;
};

// Must run first: importing the module alone registers nothing.
test('importing the module registers nothing', () => {
  expect(customElements.get('ihui-goo')).toBeUndefined();
});

test('properties set before defineGoo apply on connect, with no event (review focus 2)', () => {
  const el = document.createElement('ihui-goo') as IhuiGoo;
  el.innerHTML = SPLIT;
  el.open = true;
  el.look = 'up';
  const seen = toggles(el);
  defineGoo();
  document.body.append(el);
  expect(el.open).toBe(true);
  expect(el.getAttribute('look')).toBe('up');
  expect(el.querySelector('[data-goo=trigger]')!.getAttribute('aria-expanded')).toBe('true');
  expect(seen).toEqual([]);
  el.remove();
});

test('defineGoo twice is safe and adds nothing to the head', () => {
  const styles = document.head.querySelectorAll('style').length;
  expect(() => {
    defineGoo();
    defineGoo();
  }).not.toThrow();
  const el = document.createElement('ihui-goo');
  document.body.append(el);
  expect(document.head.querySelectorAll('style').length).toBe(styles);
  expect(el.shadowRoot!.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true');
  expect(el.shadowRoot!.querySelector('slot')).not.toBeNull();
  el.remove();
});

test('attributes and properties reflect each other, with defaults for unknown values', () => {
  const el = document.createElement('ihui-goo') as IhuiGoo;
  document.body.append(el);
  expect([el.type, el.look, el.open, el.selected, el.state, el.gradient, el.gloss, el.goo, el.speed]).toEqual(['split', 'arc', false, 0, '', false, true, 1, 1]);
  el.type = 'zigzag' as never;
  expect(el.getAttribute('type')).toBe('zigzag');
  expect(el.type).toBe('split');
  el.setAttribute('look', 'right');
  expect(el.look).toBe('right');
  el.goo = 9;
  expect(el.goo).toBe(2);
  el.speed = 0.1;
  expect(el.speed).toBe(0.25);
  el.open = true;
  expect(el.hasAttribute('open')).toBe(true);
  el.setAttribute('open', 'false');
  expect(el.open).toBe(false);
  el.gradient = true;
  expect(el.hasAttribute('gradient')).toBe(true);
  el.gloss = false;
  expect(el.getAttribute('gloss')).toBe('false');
  el.state = 'working';
  expect(el.getAttribute('state')).toBe('working');
  el.selected = 2;
  expect(el.getAttribute('selected')).toBe('2');
  el.setAttribute('type', 'slide');
  el.setAttribute('look', 'bar');
  el.removeAttribute('gloss');
  expect(el.gloss).toBe(false);
  el.remove();
});

test('gloss takes what frameworks send: the text "false", and null for the default', () => {
  const el = document.createElement('ihui-goo') as IhuiGoo;
  document.body.append(el);
  el.gloss = 'false' as never;
  expect([el.getAttribute('gloss'), el.gloss]).toEqual(['false', false]);
  el.gloss = null as never;
  expect([el.hasAttribute('gloss'), el.gloss]).toEqual([false, true]);
  el.remove();
});

test('the filter cuts alpha at about one half, and gloss scales with the blur', () => {
  const el = document.createElement('ihui-goo');
  document.body.append(el);
  expect(el.shadowRoot!.querySelector('feColorMatrix')!.getAttribute('values')).toBe('1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -10');
  el.remove();
  expect(filterMarkup(10, true)).toContain('stdDeviation="8"');
  expect(filterMarkup(10, true)).toContain('dy="5.5"');
  expect(filterMarkup(4, true)).toContain('dy="0.8"');
  expect(filterMarkup(10, false)).not.toContain('feMerge');
});

test('open="false" means closed (review focus 1)', () => {
  const el = document.createElement('ihui-goo') as IhuiGoo;
  el.innerHTML = SPLIT;
  el.setAttribute('open', 'false');
  document.body.append(el);
  expect(el.open).toBe(false);
  expect(el.querySelector('[data-goo=trigger]')!.getAttribute('aria-expanded')).toBe('false');
  el.remove();
});

test('no NaN in the layer at zero size (review focus 4)', async () => {
  const el = document.createElement('ihui-goo') as IhuiGoo;
  el.innerHTML = SPLIT;
  document.body.append(el);
  el.open = true;
  await frame();
  await frame();
  expect(el.shadowRoot!.innerHTML).not.toContain('NaN');
  el.remove();
});

test('removed while open: no error, and no frame after removal', async () => {
  let calls = 0;
  IhuiGoo.clock = () => (calls++, calls / 60);
  try {
    const el = document.createElement('ihui-goo') as IhuiGoo;
    el.innerHTML = SPLIT;
    document.body.append(el);
    (el.querySelector('[data-goo=trigger]') as HTMLElement).click();
    await frame();
    expect(calls).toBeGreaterThan(0);
    el.remove();
    const after = calls;
    await frame();
    await frame();
    await frame();
    expect(calls).toBe(after);
  } finally {
    IhuiGoo.clock = null;
  }
});

test('no markup carries a style attribute, which a strict CSP (style-src without unsafe-inline) blocks', () => {
  const wrote: string[] = [];
  const spy = (proto: object) => {
    const d = Object.getOwnPropertyDescriptor(proto, 'innerHTML')!;
    Object.defineProperty(proto, 'innerHTML', { ...d, set(v: string) { wrote.push(v); d.set!.call(this, v); } });
    return () => Object.defineProperty(proto, 'innerHTML', d);
  };
  defineGoo();
  const undo = [spy(ShadowRoot.prototype), spy(Element.prototype)];
  try {
    const el = document.createElement('ihui-goo') as IhuiGoo;
    el.innerHTML = SPLIT;
    el.gradient = true;
    document.body.append(el);
    el.style.setProperty('--ihui-goo-from', 'red'); // two stops now
    el.style.setProperty('--ihui-goo-to', 'blue');
    el.recolor();
    const stops = [...el.shadowRoot!.querySelectorAll('stop')].map((s) => (s as SVGElement).style.getPropertyValue('stop-color').replace(/ /g, ''));
    expect(stops).toEqual(['var(--ihui-goo-from,#4f35d9)', 'var(--ihui-goo-to,#d1462a)']);
    el.remove();
  } finally {
    undo.forEach((u) => u());
  }
  expect(wrote.filter((h) => /\sstyle=/.test(h))).toEqual([]);
});
