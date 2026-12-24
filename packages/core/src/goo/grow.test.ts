// @vitest-environment happy-dom
import { afterEach, beforeAll, expect, test } from 'vitest';
import { defineGoo, IhuiGoo } from './goo.js';

const make = (attrs: Record<string, string> = {}): IhuiGoo => {
  const el = document.createElement('ihui-goo') as IhuiGoo;
  el.setAttribute('type', 'grow');
  for (const k of Object.keys(attrs)) el.setAttribute(k, attrs[k]);
  el.innerHTML = '<button data-goo="pill">Ask about flights</button><div data-goo="body"><button>Book</button></div>';
  document.body.append(el);
  return el;
};
const pill = (el: Element) => el.querySelector('[data-goo=pill]') as HTMLElement;
const body = (el: Element) => el.querySelector('[data-goo=body]') as HTMLElement;
const toggles = (el: Element) => {
  const seen: unknown[] = [];
  el.addEventListener('ihui-goo-toggle', (e) => seen.push((e as CustomEvent).detail));
  return seen;
};
const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));

beforeAll(() => defineGoo());
afterEach(() => (document.body.innerHTML = ''));

test('a pill click asks, then opens', () => {
  const el = make();
  const seen = toggles(el);
  expect(pill(el).getAttribute('aria-expanded')).toBe('false');
  pill(el).click();
  expect(seen).toEqual([{ open: true }]);
  expect(el.open).toBe(true);
  expect(pill(el).getAttribute('aria-expanded')).toBe('true');
});

test('a prevented toggle stays closed, so the app can run its own flow', () => {
  const el = make();
  el.addEventListener('ihui-goo-toggle', (e) => e.preventDefault());
  pill(el).click();
  expect(el.open).toBe(false);
});

test('the body is inert only while closed', () => {
  const el = make();
  expect(body(el).hasAttribute('inert')).toBe(true);
  el.open = true;
  expect(body(el).hasAttribute('inert')).toBe(false);
  el.open = false;
  expect(body(el).hasAttribute('inert')).toBe(true);
});

test('working does not open it', async () => {
  const el = make({ state: 'working' });
  await frame();
  expect(el.open).toBe(false);
  expect(body(el).hasAttribute('inert')).toBe(true);
});

test('a programmatic open fires nothing', () => {
  const el = make();
  const seen = toggles(el);
  el.open = true;
  expect(seen).toEqual([]);
  expect(pill(el).getAttribute('aria-expanded')).toBe('true');
});

test('a click inside the open body does not close it', () => {
  const el = make({ open: '' });
  (body(el).querySelector('button') as HTMLElement).click();
  expect(el.open).toBe(true);
});
