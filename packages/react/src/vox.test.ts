// @vitest-environment happy-dom
import { act, createElement, createRef, StrictMode, type ReactNode } from 'react';
import { createRoot, hydrateRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { IhuiVox } from '@ihateui/core';
import { Vox } from './index.js';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

// Must run first: importing the module alone registers nothing, so an unused import can be dropped.
test('importing the module registers nothing', () => {
  expect(customElements.get('ihui-vox')).toBeUndefined();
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
const render = (node: ReactNode): IhuiVox => {
  act(() => (root ??= createRoot(box)).render(node));
  return box.querySelector('ihui-vox')!;
};
const all = (el: IhuiVox) => [el.look, el.state, el.palette, el.theme, el.strength, el.rise, el.sensitivity];
const stream = () => ({ getAudioTracks: () => [] }) as unknown as MediaStream;

test('props reach the element, and a removed prop returns to its default', () => {
  let el = render(createElement(Vox, { look: 'ridge', state: 'listening', palette: 'mono', theme: 'light', strength: 1.4, rise: 0.8, sensitivity: 2 }, 'Hi'));
  expect(el).toBeInstanceOf(IhuiVox);
  expect(all(el)).toEqual(['ridge', 'listening', 'mono', 'light', 1.4, 0.8, 2]);
  expect(el.textContent).toBe('Hi');
  el = render(createElement(Vox, null, 'Hi'));
  expect(all(el)).toEqual(['glow', 'idle', 'spectrum', null, 1, 1, 1]);
});

test('level: a number or a function, never an attribute', () => {
  const read = () => 0.3;
  let el = render(createElement(Vox, { level: 0.4 }));
  expect([el.level, el.hasAttribute('level')]).toEqual([0.4, false]);
  el = render(createElement(Vox, { level: read }));
  expect(el.level).toBe(read);
});

test('stream: set, swapped, and let go when the prop or the component goes', () => {
  const a = stream(), b = stream();
  const el = render(createElement(Vox, { stream: a }));
  expect([el.stream, el.hasAttribute('stream')]).toEqual([a, false]);
  render(createElement(Vox, { stream: b }));
  expect(el.stream).toBe(b);
  render(createElement(Vox, {}));
  expect(el.stream).toBeNull();
  render(createElement(Vox, { stream: a }));
  render(null);
  expect(el.stream).toBeNull();
});

test('a level and a stream set through ref are not overwritten', () => {
  const ref = createRef<IhuiVox>(), s = stream();
  const el = render(createElement(Vox, { ref }));
  expect(ref.current).toBe(el);
  ref.current!.level = 0.6;
  ref.current!.stream = s;
  render(createElement(Vox, { ref, state: 'listening' }));
  expect([el.level, el.stream]).toEqual([0.6, s]);
});

test('strict mode keeps the stream, and server HTML hydrates without a warning', () => {
  const error = vi.spyOn(console, 'error'), s = stream();
  const node = createElement(StrictMode, null, createElement(Vox, { state: 'speaking', level: 0.5, stream: s, className: 'bar' }, 'Hi'));
  const html = renderToString(node);
  expect(html).toMatch(/^<ihui-vox [^>]*state="speaking"[^>]*>Hi<\/ihui-vox>$/);
  expect(html).not.toMatch(/level|stream|theme/);
  box.innerHTML = html;
  act(() => (root = hydrateRoot(box, node)));
  const el = box.querySelector('ihui-vox')!;
  expect([el.stream, el.level, el.className]).toEqual([s, 0.5, 'bar']);
  expect(error).not.toHaveBeenCalled();
});
