// @vitest-environment happy-dom
import { act, createElement, createRef, StrictMode, type ReactNode } from 'react';
import { createRoot, hydrateRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { IhuiBeam } from '@ihateui/core';
import { Beam } from './index.js';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

// Must run first: importing the module alone registers nothing, so an unused import can be dropped.
test('importing the module registers nothing', () => {
  expect(customElements.get('ihui-beam')).toBeUndefined();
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
const render = (node: ReactNode): IhuiBeam => {
  act(() => (root ??= createRoot(box)).render(node));
  return box.querySelector('ihui-beam')!;
};

test('renders a registered beam around its children, with the defaults', () => {
  const el = render(createElement(Beam, null, createElement('textarea')));
  expect(el).toBeInstanceOf(IhuiBeam);
  expect(el.querySelector('textarea')).not.toBeNull();
  expect([el.variant, el.palette, el.state, el.drift]).toEqual(['glow', 'spectrum', 'rest', false]);
});

test('props reach the element, and a removed prop returns to its default', () => {
  let el = render(createElement(Beam, { variant: 'halo', palette: 'ember', state: 'working', drift: true }));
  expect([el.variant, el.palette, el.state, el.drift]).toEqual(['halo', 'ember', 'working', true]);
  el = render(createElement(Beam, { drift: false }));
  expect([el.variant, el.palette, el.state, el.drift]).toEqual(['glow', 'spectrum', 'rest', false]);
  expect(el.getAttribute('variant')).not.toMatch(/null|undefined/);
});

test('className, style, data, aria and events pass through', () => {
  const onClick = vi.fn();
  const el = render(
    createElement(Beam, { className: 'card wide', style: { '--ihui-beam-radius': '8px', maxWidth: 480 }, 'aria-label': 'Prompt', onClick }),
  );
  expect(el.getAttribute('class')).toBe('card wide');
  expect(el.hasAttribute('classname')).toBe(false);
  expect(el.style.getPropertyValue('--ihui-beam-radius')).toBe('8px');
  expect(el.style.maxWidth).toBe('480px');
  expect(el.getAttribute('aria-label')).toBe('Prompt');
  act(() => el.click());
  expect(onClick).toHaveBeenCalledOnce();
});

test('ref gives the element', () => {
  const ref = createRef<IhuiBeam>();
  const el = render(createElement(Beam, { ref }));
  expect(ref.current).toBe(el);
});

test('server HTML hydrates without a warning, in StrictMode', () => {
  const app = createElement(StrictMode, null, createElement(Beam, { variant: 'neon', state: 'working', drift: true, className: 'x' }, 'Hi'));
  const error = vi.spyOn(console, 'error');
  box.innerHTML = renderToString(app);
  expect(box.innerHTML).toContain('variant="neon"');
  act(() => { root = hydrateRoot(box, app, { onRecoverableError: (e) => { throw e; } }); });
  const el = box.querySelector('ihui-beam')!;
  expect([el.variant, el.state, el.drift]).toEqual(['neon', 'working', true]);
  expect(error).not.toHaveBeenCalled();
});
