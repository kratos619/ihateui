// @vitest-environment happy-dom
import { createApp, createSSRApp, h, nextTick, reactive, type App } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { IhuiOrb } from '@ihateui/core';
import { Orb } from './index.js';

// Must run first: importing the module alone registers nothing, so an unused import can be dropped.
test('importing the module registers nothing', () => {
  expect(customElements.get('ihui-orb')).toBeUndefined();
});

let box: HTMLElement, app: App | undefined, warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  box = document.body.appendChild(document.createElement('div'));
  warn = vi.spyOn(console, 'warn');
});
afterEach(() => {
  app?.unmount();
  app = undefined;
  box.remove();
  expect(warn).not.toHaveBeenCalled(); // Vue reports unknown elements and hydration problems here
  vi.restoreAllMocks();
});
const mount = (props: Record<string, unknown> = {}): IhuiOrb => {
  app = createApp({ render: () => h(Orb, { ...props }) });
  app.mount(box);
  return box.querySelector('ihui-orb')!;
};
const all = (el: IhuiOrb) => [el.variant, el.state, el.palette, el.size, el.label, el.paused];

test('props update the element, and a removed prop returns to its default', async () => {
  const props: Record<string, unknown> = reactive({ variant: 'meridian', state: 'thinking', palette: 'teal', size: 40, label: 'Thinking', paused: '', level: 0.4 });
  const el = mount(props);
  expect(el).toBeInstanceOf(IhuiOrb);
  expect(all(el)).toEqual(['meridian', 'thinking', 'teal', 40, 'Thinking', true]);
  expect(el.level).toBe(0.4);
  expect(el.hasAttribute('level')).toBe(false);
  props.level = 0.9;
  for (const k of ['variant', 'state', 'palette', 'size', 'label', 'paused']) delete props[k];
  await nextTick();
  await nextTick();
  expect(all(el)).toEqual(['gyro', 'idle', 'iris', 64, '', false]);
  expect(el.level).toBe(0.9);
});

test('the four status states reach the element', async () => {
  const props: Record<string, unknown> = reactive({});
  const el = mount(props);
  for (const state of ['success', 'error', 'warning', 'info']) {
    props.state = state;
    await nextTick();
    expect(el.state).toBe(state);
  }
});

test('a level set on the element is not overwritten', async () => {
  const props: Record<string, unknown> = reactive({ state: 'idle' });
  const el = mount(props);
  el.level = 0.6;
  props.state = 'listening';
  await nextTick();
  expect([el.state, el.level]).toEqual(['listening', 0.6]);
});

test('class, style and events pass through', () => {
  const onClick = vi.fn();
  const el = mount({ class: 'mark', style: { opacity: 0.5 }, onClick });
  expect([el.className, el.style.opacity]).toEqual(['mark', '0.5']);
  el.click();
  expect(onClick).toHaveBeenCalledOnce();
});

test('server HTML hydrates without a warning', async () => {
  const error = vi.spyOn(console, 'error');
  const root = { render: () => h(Orb, { state: 'solving', label: 'Solving', paused: true, level: 0.3, class: 'x' }) };
  box.innerHTML = await renderToString(createSSRApp(root));
  expect(box.innerHTML).toContain('state="solving"');
  expect(box.innerHTML).not.toContain('level');
  const before = box.querySelector('ihui-orb');
  app = createSSRApp(root);
  app.mount(box);
  const el = box.querySelector('ihui-orb')!;
  expect(el).toBe(before);
  expect(all(el)).toEqual(['gyro', 'solving', 'iris', 64, 'Solving', true]);
  expect(el.level).toBe(0.3);
  expect(error).not.toHaveBeenCalled();
});
