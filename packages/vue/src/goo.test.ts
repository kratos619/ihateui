// @vitest-environment happy-dom
import { createApp, h, nextTick, reactive, type App } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { createSSRApp } from 'vue';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { IhuiGoo } from '@ihateui/core';
import { Goo } from './index.js';

// Must run first: importing the module alone registers nothing, so an unused import can be dropped.
test('importing the module registers nothing', () => {
  expect(customElements.get('ihui-goo')).toBeUndefined();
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
  expect(warn).not.toHaveBeenCalled();
  vi.restoreAllMocks();
});
const menu = () => [h('button', { 'data-goo': 'trigger', id: 't' }, '+'), h('button', { 'data-goo': 'item', id: 'i' }, 'A')];
const tabs = () => ['a', 'b', 'c'].map((id) => h('button', { role: 'tab', id }, id));
const mount = (props: Record<string, unknown>, kids = menu): IhuiGoo => {
  app = createApp({ render: () => h(Goo, { ...props }, kids) });
  app.mount(box);
  return box.querySelector('ihui-goo')!;
};
const all = (el: IhuiGoo) => [el.type, el.look, el.open, el.state, el.gradient, el.gloss, el.goo, el.speed];

test('props reach the element, and a removed prop returns to its default', async () => {
  const props: Record<string, unknown> = reactive({ look: 'right', open: true, gradient: true, gloss: false, goo: 1.5, speed: 2 });
  const el = mount(props);
  expect(el).toBeInstanceOf(IhuiGoo);
  expect(all(el)).toEqual(['split', 'right', true, '', true, false, 1.5, 2]);
  for (const k of Object.keys(props)) delete props[k];
  await nextTick();
  expect(all(el)).toEqual(['split', 'arc', false, '', false, true, 1, 1]);
});

test('open false stays closed, and children land in the slot', () => {
  const el = mount({ open: false });
  expect([el.open, el.hasAttribute('open')]).toEqual([false, false]);
  expect(el.shadowRoot!.querySelector('slot')!.assignedElements().map((e) => e.id)).toEqual(['t', 'i']);
});

test('a trigger click emits update:open with true, so v-model:open works', () => {
  const onUpdate = vi.fn();
  const el = mount({ 'onUpdate:open': onUpdate });
  (el.querySelector('#t') as HTMLElement).click();
  expect(onUpdate.mock.calls).toEqual([[true]]);
});

test('a tab click emits update:selected with its index; read is emitted with the event', () => {
  const onSel = vi.fn(), onRead = vi.fn();
  const el = mount({ type: 'slide', selected: 2, 'onUpdate:selected': onSel, onRead }, tabs);
  expect(el.selected).toBe(2);
  (el.querySelector('#b') as HTMLElement).click();
  expect(onSel.mock.calls).toEqual([[1]]);
  el.dispatchEvent(new CustomEvent('ihui-goo-read', { detail: { index: 1, count: '3' } }));
  expect(onRead.mock.calls.map((c) => c[0].detail)).toEqual([{ index: 1, count: '3' }]);
});

test('server HTML has no open attribute when it is false', async () => {
  const off = await renderToString(createSSRApp({ render: () => h(Goo, { open: false }, menu) }));
  const on = await renderToString(createSSRApp({ render: () => h(Goo, { open: true }, menu) }));
  expect(off).toMatch(/^<ihui-goo (?![^>]*open)[^>]*>/);
  expect(on).toMatch(/^<ihui-goo [^>]*open[^>]*>/);
});

test('a listener on the element event itself can keep it closed (docs: @ihui-goo-toggle)', async () => {
  const opened: boolean[] = [];
  const el = mount({ onIhuiGooToggle: (e: CustomEvent) => e.preventDefault(), 'onUpdate:open': (v: boolean) => opened.push(v) });
  (box.querySelector('#t') as HTMLElement).click();
  await nextTick();
  expect(el.open).toBe(false);
  expect(opened).toEqual([true]); // the wanted value still reaches update:open
});
