// @vitest-environment happy-dom
import { createApp, createSSRApp, h, nextTick, reactive, type App } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { IhuiWave } from '@ihateui/core';
import { Wave } from './index.js';

// Must run first: importing the module alone registers nothing, so an unused import can be dropped.
test('importing the module registers nothing', () => {
  expect(customElements.get('ihui-wave')).toBeUndefined();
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
const views = () => [h('p', { id: 'first' }, 'Pay'), h('p', { id: 'second', slot: 'revealed' }, 'Paid')];
const mount = (props: Record<string, unknown>): IhuiWave => {
  app = createApp({ render: () => h(Wave, { ...props }, views) });
  app.mount(box);
  return box.querySelector('ihui-wave')!;
};
const part = (el: IhuiWave, name: string) => el.shadowRoot!.querySelector(`[part=${name}]`)!;
const slotted = (el: IhuiWave, name = '') => el.shadowRoot!.querySelector(name ? `slot[name=${name}]` : 'slot:not([name])')!.assignedElements().map((e) => e.id);
const all = (el: IhuiWave) => [el.revealed, el.type, el.tone, el.palette, el.speed, el.lean, el.source];

test('props reach the element, and a removed prop returns to its default', async () => {
  const props: Record<string, unknown> = reactive({ type: 'center', tone: 'success', palette: 'aurora', speed: 2, lean: 0.2, source: '#first' });
  const el = mount(props);
  expect(el).toBeInstanceOf(IhuiWave);
  expect(all(el)).toEqual([false, 'center', 'success', 'aurora', 2, 0.2, '#first']);
  for (const k of Object.keys(props)) delete props[k];
  await nextTick();
  expect(all(el)).toEqual([false, 'vertical', null, null, 1, 0.6, '']);
});

test('children land in their slots, and revealed false leaves the first view showing', () => {
  const el = mount({ revealed: false });
  expect(el.hasAttribute('revealed')).toBe(false);
  expect(part(el, 'first').hasAttribute('inert')).toBe(false);
  expect([slotted(el), slotted(el, 'revealed')]).toEqual([['first'], ['second']]);
});

test('revealed runs the wave, and end is emitted with the detail', async () => {
  const onEnd = vi.fn();
  const props = reactive<Record<string, unknown>>({ revealed: false, onEnd });
  const el = mount(props);
  props.revealed = true;
  await nextTick();
  await new Promise((r) => el.addEventListener('ihui-wave-end', r, { once: true }));
  expect(onEnd.mock.calls.map((c) => c[0].detail)).toEqual([{ revealed: true }]);
  expect(part(el, 'revealed').hasAttribute('inert')).toBe(false);
});

test('server HTML has no revealed attribute when it is false', async () => {
  const html = (revealed: boolean) => renderToString(createSSRApp({ render: () => h(Wave, { revealed, tone: 'info' }, views) }));
  expect(await html(false)).toMatch(/^<ihui-wave (?![^>]*revealed)[^>]*tone="info"[^>]*>/);
  expect(await html(true)).toMatch(/^<ihui-wave [^>]*revealed="true"[^>]*>/); // read as revealed; Vue sets the property once it hydrates
});
