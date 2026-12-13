// @vitest-environment happy-dom
import { createApp, createSSRApp, h, nextTick, reactive, type App } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { IhuiBeam } from '@ihateui/core';
import { Beam } from './index.js';

// Must run first: importing the module alone registers nothing, so an unused import can be dropped.
test('importing the module registers nothing', () => {
  expect(customElements.get('ihui-beam')).toBeUndefined();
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
const mount = (props: Record<string, unknown> = {}, slot = () => [h('textarea')]): IhuiBeam => {
  app = createApp({ render: () => h(Beam, props, slot) });
  app.mount(box);
  return box.querySelector('ihui-beam')!;
};

// Must be the first mount: Vue writes drift="false" while the tag is not registered yet, and sets the property later.
test('drift can be switched on after the first render', async () => {
  const props: Record<string, unknown> = reactive({ drift: false });
  app = createApp({ render: () => h(Beam, { ...props }) });
  app.mount(box);
  const el = box.querySelector('ihui-beam')!;
  expect(el.getAttribute('drift')).toBe('false');
  props.drift = true;
  await nextTick();
  expect(el.drift).toBe(true);
  props.drift = false;
  await nextTick();
  expect(el.drift).toBe(false);
});

test('renders a registered beam around its slot, with the defaults and no compiler setup', () => {
  const el = mount();
  expect(el).toBeInstanceOf(IhuiBeam);
  expect(el.querySelector('textarea')).not.toBeNull();
  expect([el.variant, el.palette, el.state, el.drift]).toEqual(['glow', 'spectrum', 'rest', false]);
});

test('props update the element, and a removed prop returns to its default', async () => {
  const props: Record<string, unknown> = reactive({ variant: 'halo', palette: 'ember', state: 'working', drift: true });
  app = createApp({ render: () => h(Beam, { ...props }) });
  app.mount(box);
  const el = box.querySelector('ihui-beam')!;
  expect([el.variant, el.palette, el.state, el.drift]).toEqual(['halo', 'ember', 'working', true]);
  for (const k of Object.keys(props)) delete props[k];
  await nextTick();
  expect([el.variant, el.palette, el.state, el.drift]).toEqual(['glow', 'spectrum', 'rest', false]);
  expect(el.getAttribute('variant')).not.toMatch(/null|undefined/);
});

test('a bare drift attribute means on, as in a template', () => {
  expect(mount({ drift: '' }).drift).toBe(true);
});

test('class, style, aria and events pass through', () => {
  const onClick = vi.fn();
  const el = mount({ class: 'card wide', style: { '--ihui-beam-radius': '8px' }, 'aria-label': 'Prompt', onClick });
  expect(el.className).toBe('card wide');
  expect(el.style.getPropertyValue('--ihui-beam-radius')).toBe('8px');
  expect(el.getAttribute('aria-label')).toBe('Prompt');
  el.click();
  expect(onClick).toHaveBeenCalledOnce();
});

test('server HTML hydrates without a warning', async () => {
  const error = vi.spyOn(console, 'error');
  const root = { render: () => h(Beam, { variant: 'neon', state: 'working', drift: true, class: 'x' }, () => 'Hi') };
  box.innerHTML = await renderToString(createSSRApp(root));
  expect(box.innerHTML).toContain('variant="neon"');
  const before = box.querySelector('ihui-beam');
  app = createSSRApp(root);
  app.mount(box);
  const el = box.querySelector('ihui-beam')!;
  expect(el).toBe(before);
  expect([el.variant, el.state, el.drift]).toEqual(['neon', 'working', true]);
  expect(error).not.toHaveBeenCalled();
});
