// @vitest-environment happy-dom
import { act, createElement, createRef } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { IhuiGoo } from '@ihateui/core';
import { Goo } from './index.js';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

// Must run first: importing the module alone registers nothing, so an unused import can be dropped.
test('importing the module registers nothing', () => {
  expect(customElements.get('ihui-goo')).toBeUndefined();
});

let box: HTMLElement, root: Root | undefined;
beforeEach(() => {
  box = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  box.remove();
  vi.restoreAllMocks();
});
const MENU = [createElement('button', { key: 't', 'data-goo': 'trigger', id: 't' }, '+'), createElement('button', { key: 'i', 'data-goo': 'item', id: 'i' }, 'A')];
const TABS = ['a', 'b', 'c'].map((id) => createElement('button', { key: id, role: 'tab', id }, id));
const render = (props: Record<string, unknown> = {}, kids = MENU): IhuiGoo => {
  act(() => (root ??= createRoot(box)).render(createElement(Goo, props, kids)));
  return box.querySelector('ihui-goo')!;
};
const all = (el: IhuiGoo) => [el.type, el.look, el.open, el.state, el.gradient, el.gloss, el.goo, el.speed];

test('props reach the element, and a removed prop returns to its default', () => {
  let el = render({ type: 'split', look: 'right', open: true, gradient: true, gloss: false, goo: 1.5, speed: 2, className: 'g' });
  expect(el).toBeInstanceOf(IhuiGoo);
  expect(all(el)).toEqual(['split', 'right', true, '', true, false, 1.5, 2]);
  expect(el.getAttribute('class')).toBe('g');
  el = render({});
  expect(all(el)).toEqual(['split', 'arc', false, '', false, true, 1, 1]);
});

test('open={false} stays closed, and children land in the slot', () => {
  const el = render({ open: false });
  expect(el.open).toBe(false);
  expect(el.querySelector('#t')!.getAttribute('aria-expanded')).toBe('false');
  expect(el.shadowRoot!.querySelector('slot')!.assignedElements().map((e) => e.id)).toEqual(['t', 'i']);
});

test('a trigger click calls the latest onOpenChange with open: true', () => {
  const first = vi.fn(), latest = vi.fn();
  const ref = createRef<IhuiGoo>();
  render({ ref, onOpenChange: first });
  const el = render({ ref, onOpenChange: latest });
  expect(ref.current).toBe(el);
  act(() => (el.querySelector('#t') as HTMLElement).click());
  expect(first).not.toHaveBeenCalled();
  expect(latest.mock.calls.map((c) => c[0].detail)).toEqual([{ open: true }]);
});

test('a tab click calls onSelectedChange with its index; selected picks the tab', () => {
  const onSelectedChange = vi.fn();
  const el = render({ type: 'slide', look: 'bar', selected: 2, onSelectedChange }, TABS);
  expect(el.selected).toBe(2);
  act(() => (el.querySelector('#b') as HTMLElement).click());
  expect(onSelectedChange.mock.calls.map((c) => c[0].detail)).toEqual([{ index: 1 }]);
});

test('onRead is wired to ihui-goo-read', () => {
  const onRead = vi.fn();
  const el = render({ type: 'slide', onRead }, TABS);
  el.dispatchEvent(new CustomEvent('ihui-goo-read', { detail: { index: 1, count: '3' } }));
  expect(onRead.mock.calls.map((c) => c[0].detail)).toEqual([{ index: 1, count: '3' }]);
});

test('server HTML has no open attribute when it is false', () => {
  const off = renderToString(createElement(Goo, { open: false }, MENU));
  const on = renderToString(createElement(Goo, { open: true, look: 'up' }, MENU));
  expect(off).toMatch(/^<ihui-goo (?![^>]*open)[^>]*>/);
  expect(on).toMatch(/^<ihui-goo [^>]*open=""[^>]*>/);
  expect(on).toContain('look="up"');
});
