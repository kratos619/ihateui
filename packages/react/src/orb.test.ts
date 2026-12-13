// @vitest-environment happy-dom
import { act, createElement, createRef, StrictMode, type ReactNode } from 'react';
import { createRoot, hydrateRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { IhuiOrb } from '@ihateui/core';
import { Orb } from './index.js';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

// Must run first: importing the module alone registers nothing, so an unused import can be dropped.
test('importing the module registers nothing', () => {
  expect(customElements.get('ihui-orb')).toBeUndefined();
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
const render = (node: ReactNode): IhuiOrb => {
  act(() => (root ??= createRoot(box)).render(node));
  return box.querySelector('ihui-orb')!;
};
const all = (el: IhuiOrb) => [el.variant, el.state, el.palette, el.size, el.label, el.paused];

test('props reach the element, and a removed prop returns to its default', () => {
  let el = render(createElement(Orb, { variant: 'meridian', state: 'thinking', palette: 'teal', size: 40, label: 'Thinking', paused: true, level: 0.4 }));
  expect(el).toBeInstanceOf(IhuiOrb);
  expect(all(el)).toEqual(['meridian', 'thinking', 'teal', 40, 'Thinking', true]);
  expect(el.level).toBe(0.4);
  expect(el.hasAttribute('level')).toBe(false);
  el = render(createElement(Orb, { level: 0.9 }));
  expect(all(el)).toEqual(['gyro', 'idle', 'iris', 64, '', false]);
  expect(el.level).toBe(0.9);
});

test('the four status states reach the element', () => {
  for (const state of ['success', 'error', 'warning', 'info'] as const) expect(render(createElement(Orb, { state })).state).toBe(state);
});

test('ref gives the element, and a level set through it is not overwritten', () => {
  const ref = createRef<IhuiOrb>();
  const el = render(createElement(Orb, { ref }));
  expect(ref.current).toBe(el);
  ref.current!.level = 0.6;
  render(createElement(Orb, { ref, state: 'listening' }));
  expect(el.level).toBe(0.6);
});

test('className, style and events pass through', () => {
  const onClick = vi.fn();
  const el = render(createElement(Orb, { className: 'mark', style: { opacity: 0.5 }, onClick }));
  expect([el.getAttribute('class'), el.style.opacity]).toEqual(['mark', '0.5']);
  act(() => el.click());
  expect(onClick).toHaveBeenCalledOnce();
});

test('server HTML hydrates without a warning, in StrictMode', () => {
  const app = createElement(StrictMode, null, createElement(Orb, { state: 'solving', label: 'Solving', paused: true, className: 'x' }));
  const error = vi.spyOn(console, 'error');
  box.innerHTML = renderToString(app);
  expect(box.innerHTML).toContain('state="solving"');
  act(() => { root = hydrateRoot(box, app, { onRecoverableError: (e) => { throw e; } }); });
  expect(all(box.querySelector('ihui-orb')!)).toEqual(['gyro', 'solving', 'iris', 64, 'Solving', true]);
  expect(error).not.toHaveBeenCalled();
});
