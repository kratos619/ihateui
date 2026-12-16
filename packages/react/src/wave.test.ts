// @vitest-environment happy-dom
import { act, createElement, createRef } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { IhuiWave } from '@ihateui/core';
import { Wave } from './index.js';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

// Must run first: importing the module alone registers nothing, so an unused import can be dropped.
test('importing the module registers nothing', () => {
  expect(customElements.get('ihui-wave')).toBeUndefined();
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
const views = [createElement('p', { key: 'a', id: 'first' }, 'Pay'), createElement('p', { key: 'b', id: 'second', slot: 'revealed' }, 'Paid')];
const render = (props: Record<string, unknown> = {}): IhuiWave => {
  act(() => (root ??= createRoot(box)).render(createElement(Wave, props, views)));
  return box.querySelector('ihui-wave')!;
};
const part = (el: IhuiWave, name: string) => el.shadowRoot!.querySelector(`[part=${name}]`)!;
const slotted = (el: IhuiWave, name = '') => el.shadowRoot!.querySelector(name ? `slot[name=${name}]` : 'slot:not([name])')!.assignedElements().map((e) => e.id);
const all = (el: IhuiWave) => [el.revealed, el.type, el.tone, el.palette, el.speed, el.lean, el.source];

test('props reach the element, and a removed prop returns to its default', () => {
  let el = render({ type: 'center', tone: 'success', palette: 'aurora', speed: 2, lean: 0.2, source: '#first', className: 'w' });
  expect(el).toBeInstanceOf(IhuiWave);
  expect(all(el)).toEqual([false, 'center', 'success', 'aurora', 2, 0.2, '#first']);
  expect(el.getAttribute('class')).toBe('w');
  el = render({});
  expect(all(el)).toEqual([false, 'vertical', null, null, 1, 0.6, '']);
});

test('children land in their slots, and revealed={false} leaves the first view showing', () => {
  const el = render({ revealed: false });
  expect(el.revealed).toBe(false);
  expect(part(el, 'first').hasAttribute('inert')).toBe(false);
  expect([slotted(el), slotted(el, 'revealed')]).toEqual([['first'], ['second']]);
});

test('revealed runs the wave, onEnd hears it, and the latest handler is the one called', async () => {
  const first = vi.fn(), latest = vi.fn();
  const ref = createRef<IhuiWave>();
  render({ ref, onEnd: first });
  const el = render({ ref, revealed: true, onEnd: latest });
  expect(ref.current).toBe(el);
  await new Promise((r) => el.addEventListener('ihui-wave-end', r, { once: true }));
  expect(first).not.toHaveBeenCalled();
  expect(latest.mock.calls.map((c) => c[0].detail)).toEqual([{ revealed: true }]);
  expect(part(el, 'revealed').hasAttribute('inert')).toBe(false);
});

test('server HTML has no revealed attribute when it is false', () => {
  const off = renderToString(createElement(Wave, { revealed: false }, views));
  const on = renderToString(createElement(Wave, { revealed: true, tone: 'info' }, views));
  expect(off).toMatch(/^<ihui-wave (?![^>]*revealed)[^>]*>/);
  expect(on).toMatch(/^<ihui-wave [^>]*revealed=""[^>]*>/);
  expect(on).toContain('tone="info"');
  expect(on).toContain('slot="revealed"');
});
