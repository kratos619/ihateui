// @vitest-environment happy-dom
import { afterEach, beforeAll, expect, test } from 'vitest';
import { defineGoo, IhuiGoo } from './goo.js';

const make = (): IhuiGoo => {
  const el = document.createElement('ihui-goo') as IhuiGoo;
  el.innerHTML = '<button data-goo="trigger" aria-label="Add">+</button><button data-goo="item">A</button><button data-goo="item">B</button>';
  document.body.append(el);
  return el;
};
const trigger = (el: Element) => el.querySelector('[data-goo=trigger]') as HTMLElement;
const items = (el: Element) => Array.from(el.querySelectorAll('[data-goo=item]')) as HTMLElement[];
const toggles = (el: Element) => {
  const seen: unknown[] = [];
  el.addEventListener('ihui-goo-toggle', (e) => seen.push((e as CustomEvent).detail));
  return seen;
};

beforeAll(() => defineGoo());
afterEach(() => (document.body.innerHTML = ''));

test('closed items are out of reach', () => {
  const el = make();
  expect(trigger(el).getAttribute('aria-expanded')).toBe('false');
  expect(items(el).map((i) => [i.hasAttribute('inert'), i.tabIndex])).toEqual([[true, -1], [true, -1]]);
});

test('a programmatic open fires nothing', () => {
  const el = make();
  const seen = toggles(el);
  el.open = true;
  expect(trigger(el).getAttribute('aria-expanded')).toBe('true');
  expect(items(el).map((i) => [i.hasAttribute('inert'), i.tabIndex])).toEqual([[false, 0], [false, 0]]);
  expect(seen).toEqual([]);
});

test('a trigger click asks first, then opens', () => {
  const el = make();
  const seen = toggles(el);
  trigger(el).click();
  expect(seen).toEqual([{ open: true }]);
  expect(el.open).toBe(true);
});

test('a prevented toggle keeps the state', () => {
  const el = make();
  el.addEventListener('ihui-goo-toggle', (e) => e.preventDefault());
  trigger(el).click();
  expect(el.open).toBe(false);
});

test('choosing an item closes and returns focus to the trigger', () => {
  const el = make();
  el.open = true;
  const seen = toggles(el);
  items(el)[1].focus();
  items(el)[1].click();
  expect(el.open).toBe(false);
  expect(seen).toEqual([{ open: false }]);
  expect(document.activeElement).toBe(trigger(el));
});

test('Escape closes and returns focus to the trigger', () => {
  const el = make();
  el.open = true;
  const seen = toggles(el);
  items(el)[0].focus();
  items(el)[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  expect(el.open).toBe(false);
  expect(seen).toEqual([{ open: false }]);
  expect(document.activeElement).toBe(trigger(el));
});

test('the filter works only where the drops can reach, plus a margin', () => {
  const el = make();
  const size = (e: Element, w: number) => {
    Object.defineProperty(e, 'offsetWidth', { value: w });
    Object.defineProperty(e, 'offsetHeight', { value: w });
  };
  size(trigger(el), 56);
  items(el).forEach((i) => size(i, 44));
  el.setAttribute('look', 'right');
  (el as any).ctrl.look = 'right';
  (el as any).ctrl.measure();
  const f = el.shadowRoot!.querySelector('filter')!;
  const n = (k: string) => +f.getAttribute(k)!;
  // the trigger spans 0..56 and two drops sit 71 and 136 to its right; every shape is padded by max(T, I)/2 = 28,
  // so the reach is 0..192 wide and 0..56 high. The old square was 496 x 496.
  expect([n('x'), n('y'), n('width'), n('height')]).toEqual([-40, -40, 192 + 80, 56 + 80]);
});
