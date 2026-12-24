// @vitest-environment happy-dom
import { afterEach, expect, test } from 'vitest';
import { defineGoo, IhuiGoo } from './goo.js';

const TABS = '<button role="tab">Home</button><button role="tab">Chats</button><button role="tab">Library</button>';
const make = (attrs: Record<string, string> = {}, html = TABS): IhuiGoo => {
  const el = document.createElement('ihui-goo') as IhuiGoo;
  el.setAttribute('type', 'slide');
  for (const k of Object.keys(attrs)) el.setAttribute(k, attrs[k]);
  el.innerHTML = html;
  document.body.append(el);
  return el;
};
const tabs = (el: Element) => Array.from(el.querySelectorAll('[role=tab]')) as HTMLElement[];
const chosen = (el: Element) => tabs(el).map((t) => [t.getAttribute('aria-selected'), t.tabIndex]);
const changes = (el: Element) => {
  const seen: unknown[] = [];
  el.addEventListener('ihui-goo-change', (e) => seen.push((e as CustomEvent).detail));
  return seen;
};
const key = (t: Element, k: string) => t.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }));
const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
const tick = () => new Promise<void>((r) => setTimeout(r));
const count = (el: IhuiGoo) => el.shadowRoot!.querySelector('.count');

// Must run first: before registration.
test('selected set before defineGoo applies on connect (review focus 2)', () => {
  const el = document.createElement('ihui-goo') as IhuiGoo;
  el.setAttribute('type', 'slide');
  el.innerHTML = TABS;
  el.selected = 2;
  const seen = changes(el);
  defineGoo();
  document.body.append(el);
  expect(el.selected).toBe(2);
  expect(chosen(el)).toEqual([['false', -1], ['false', -1], ['true', 0]]);
  expect(seen).toEqual([]);
});

afterEach(() => (document.body.innerHTML = ''));

test('a tablist, with the chosen tab from the attribute', () => {
  const el = make({ selected: '2' });
  expect(el.getAttribute('role')).toBe('tablist');
  expect(chosen(el)).toEqual([['false', -1], ['false', -1], ['true', 0]]);
});

test('else the tab marked aria-selected, else the first', () => {
  const el = make({}, '<button role="tab">A</button><button role="tab" aria-selected="true">B</button>');
  expect(el.selected).toBe(1);
  expect(make().selected).toBe(0);
  expect(make({ selected: '9' }).selected).toBe(2);
});

test('a click picks a tab and says so; a programmatic change does not', () => {
  const el = make();
  const seen = changes(el);
  tabs(el)[1].click();
  expect(seen).toEqual([{ index: 1 }]);
  expect(el.getAttribute('selected')).toBe('1');
  expect(chosen(el)[1]).toEqual(['true', 0]);
  el.selected = 0;
  expect(seen).toEqual([{ index: 1 }]);
  expect(chosen(el)[0]).toEqual(['true', 0]);
});

test('arrow keys, Home and End move and focus', () => {
  const el = make();
  const seen = changes(el);
  tabs(el)[0].focus();
  key(tabs(el)[0], 'ArrowRight');
  expect([el.selected, document.activeElement]).toEqual([1, tabs(el)[1]]);
  key(tabs(el)[1], 'End');
  expect([el.selected, document.activeElement]).toEqual([2, tabs(el)[2]]);
  key(tabs(el)[2], 'ArrowRight');
  expect(el.selected).toBe(0);
  key(tabs(el)[0], 'ArrowLeft');
  expect(el.selected).toBe(2);
  key(tabs(el)[2], 'Home');
  expect([el.selected, document.activeElement]).toEqual([0, tabs(el)[0]]);
  expect(seen.length).toBe(5);
});

test('right to left: ArrowRight goes to the previous tab', () => {
  // happy-dom does not map dir to direction as a browser's own sheet does; the browser tests use dir alone
  const el = make({ dir: 'rtl', style: 'direction: rtl', selected: '1' });
  key(tabs(el)[1], 'ArrowRight');
  expect(el.selected).toBe(0);
  key(tabs(el)[0], 'ArrowLeft');
  expect(el.selected).toBe(1);
});

test('tabs added or removed later (review focus 3)', async () => {
  const el = make();
  const extra = document.createElement('button');
  extra.setAttribute('role', 'tab');
  el.append(extra);
  await tick();
  key(tabs(el)[0], 'End');
  expect(el.selected).toBe(3);
  const seen = changes(el);
  extra.remove();
  await tick();
  expect(el.selected).toBe(2);
  expect(chosen(el)[2]).toEqual(['true', 0]);
  expect(seen).toEqual([]);
});

test('a count badge gets a label in the shadow root, kept up to date', async () => {
  const el = make({}, TABS.replace('>Chats', ' data-goo-badge="3">Chats'));
  await frame();
  expect(count(el)!.textContent).toBe('3');
  expect(count(el)!.getAttribute('aria-hidden')).toBe('true');
  tabs(el)[1].setAttribute('data-goo-badge', '4');
  await tick();
  await frame();
  expect(count(el)!.textContent).toBe('4');
  let t = 0;
  IhuiGoo.clock = () => (t += 1 / 60); // happy-dom frames are not 1/60 s apart: step time, not the wall clock
  try {
    tabs(el)[1].removeAttribute('data-goo-badge');
    for (let i = 0; i < 90 && count(el); i++) await frame();
    expect(count(el)).toBeNull();
  } finally {
    IhuiGoo.clock = null;
  }
});
