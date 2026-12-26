// @vitest-environment happy-dom
import { act, createElement, createRef, StrictMode, type ReactNode } from 'react';
import { createRoot, hydrateRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { IhuiHalo } from '@ihateui/core';
import { Halo } from './index.js';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

// Must run first: importing the module alone registers nothing, so an unused import can be dropped.
test('importing the module registers nothing', () => {
  expect(customElements.get('ihui-halo')).toBeUndefined();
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
const render = (node: ReactNode): IhuiHalo => {
  act(() => (root ??= createRoot(box)).render(node));
  return box.querySelector('ihui-halo')!;
};
const NUMBERS = { size: 200, strength: 1.4, speed: 0.5, sensitivity: 2, rings: 9, line: 1.5, open: 0, bend: 0.5, twist: 2, glow: 0, spot: 1.2, tail: 0.6, ripples: 0, pull: 0.4 };
const DEFAULTS = { size: 160, strength: 1, speed: 1, sensitivity: 1, rings: 6, line: 1, open: 1, bend: 1, twist: 1, glow: 1, spot: 1, tail: 1, ripples: 1, pull: 0 };
const words = (el: IhuiHalo) => [el.look, el.state, el.palette, el.mood, el.theme];
const numbers = (el: IhuiHalo) => Object.fromEntries(Object.keys(NUMBERS).map((k) => [k, el[k as keyof typeof NUMBERS]]));
const stream = () => ({ getAudioTracks: () => [] }) as unknown as MediaStream;

test('props reach the element, and a removed prop returns to its default', () => {
  let el = render(createElement(Halo, { look: 'silk', state: 'listening', palette: 'mono', mood: 'calm', theme: 'light', ...NUMBERS }, 'Hi'));
  expect(el).toBeInstanceOf(IhuiHalo);
  expect(words(el)).toEqual(['silk', 'listening', 'mono', 'calm', 'light']);
  expect(numbers(el)).toEqual(NUMBERS);
  expect(el.textContent).toBe('Hi');
  el = render(createElement(Halo, null, 'Hi'));
  expect(words(el)).toEqual(['glass', 'idle', 'spectrum', null, null]);
  expect(numbers(el)).toEqual(DEFAULTS);
  expect(['mood', 'theme', 'rings', 'open'].filter((k) => el.hasAttribute(k))).toEqual([]);
});

test('level and direction: a number or a function, never an attribute', () => {
  const read = () => 0.3;
  let el = render(createElement(Halo, { level: 0.4, direction: -0.5 }));
  expect([el.level, el.direction, el.hasAttribute('level'), el.hasAttribute('direction')]).toEqual([0.4, -0.5, false, false]);
  el = render(createElement(Halo, { level: read, direction: read }));
  expect([el.level, el.direction]).toEqual([read, read]);
});

test('stream: set, swapped, and let go when the prop or the component goes', () => {
  const a = stream(), b = stream();
  const el = render(createElement(Halo, { stream: a }));
  expect([el.stream, el.hasAttribute('stream')]).toEqual([a, false]);
  render(createElement(Halo, { stream: b }));
  expect(el.stream).toBe(b);
  render(createElement(Halo, {}));
  expect(el.stream).toBeNull();
  render(createElement(Halo, { stream: a }));
  render(null);
  expect(el.stream).toBeNull();
});

test('a level and a stream set through ref are not overwritten', () => {
  const ref = createRef<IhuiHalo>(), s = stream();
  const el = render(createElement(Halo, { ref }));
  expect(ref.current).toBe(el);
  ref.current!.level = 0.6;
  ref.current!.stream = s;
  render(createElement(Halo, { ref, state: 'listening' }));
  expect([el.level, el.stream]).toEqual([0.6, s]);
});

test('strict mode keeps the stream, and server HTML hydrates without a warning', () => {
  const error = vi.spyOn(console, 'error'), s = stream();
  const node = createElement(StrictMode, null, createElement(Halo, { state: 'speaking', level: 0.5, direction: 0.2, open: 1.4, rings: 3, stream: s, className: 'bar' }, 'Hi'));
  const html = renderToString(node);
  expect(html).toMatch(/^<ihui-halo [^>]*state="speaking"[^>]*>Hi<\/ihui-halo>$/);
  expect(html).not.toMatch(/level|stream|direction|theme|mood/);
  box.innerHTML = html;
  act(() => (root = hydrateRoot(box, node)));
  const el = box.querySelector('ihui-halo')!;
  expect([el.stream, el.level, el.direction, el.open, el.rings, el.className]).toEqual([s, 0.5, 0.2, 1.4, 3, 'bar']);
  expect(error).not.toHaveBeenCalled();
});
