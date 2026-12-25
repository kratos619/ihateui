// @vitest-environment happy-dom
import { createApp, createSSRApp, h, nextTick, reactive, type App } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { IhuiVox } from '@ihateui/core';
import { Vox } from './index.js';

// Must run first: importing the module alone registers nothing, so an unused import can be dropped.
test('importing the module registers nothing', () => {
  expect(customElements.get('ihui-vox')).toBeUndefined();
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
const mount = (props: Record<string, unknown> = {}): IhuiVox => {
  app = createApp({ render: () => h(Vox, { ...props }, () => 'Hi') });
  app.mount(box);
  return box.querySelector('ihui-vox')!;
};
const all = (el: IhuiVox) => [el.look, el.state, el.palette, el.theme, el.strength, el.rise, el.sensitivity];
const stream = () => ({ getAudioTracks: () => [] }) as unknown as MediaStream;

test('props update the element, and a removed prop returns to its default', async () => {
  const props: Record<string, unknown> = reactive({ look: 'ridge', state: 'listening', palette: 'mono', theme: 'light', strength: 1.4, rise: '0.8', sensitivity: 2 });
  const el = mount(props);
  expect(el).toBeInstanceOf(IhuiVox);
  expect(all(el)).toEqual(['ridge', 'listening', 'mono', 'light', 1.4, 0.8, 2]);
  expect(el.textContent).toBe('Hi');
  for (const k of Object.keys(props)) delete props[k];
  await nextTick();
  expect(all(el)).toEqual(['glow', 'idle', 'spectrum', null, 1, 1, 1]);
});

test('level: a number or a function, never an attribute', async () => {
  const read = () => 0.3, props: Record<string, unknown> = reactive({ level: 0.4 });
  const el = mount(props);
  expect([el.level, el.hasAttribute('level')]).toEqual([0.4, false]);
  props.level = read;
  await nextTick();
  await nextTick();
  expect(el.level).toBe(read);
});

test('stream: set, swapped, and let go when the prop or the component goes', async () => {
  const a = stream(), b = stream(), slot: { s?: MediaStream } = { s: a }, turn = reactive({ n: 0 });
  app = createApp({ render: () => (turn.n, h(Vox, { stream: slot.s })) });
  app.mount(box);
  const el = box.querySelector('ihui-vox')! as IhuiVox;
  const set = async (s?: MediaStream) => {
    slot.s = s;
    turn.n++;
    await nextTick();
    await nextTick();
  };
  expect([el.stream, el.hasAttribute('stream')]).toEqual([a, false]);
  await set(b);
  expect(el.stream).toBe(b);
  await set(undefined);
  expect(el.stream).toBeNull();
  await set(a);
  app.unmount();
  app = undefined;
  expect(el.stream).toBeNull();
});

test('a level and a stream set on the element are not overwritten', async () => {
  const props: Record<string, unknown> = reactive({}), s = stream();
  const el = mount(props);
  el.level = 0.6;
  el.stream = s;
  props.state = 'listening';
  await nextTick();
  expect([el.state, el.level, el.stream]).toEqual(['listening', 0.6, s]);
});

test('server HTML has no level or stream, and hydrates without a warning', async () => {
  const s = stream(), make = () => createSSRApp({ render: () => h(Vox, { state: 'speaking', level: 0.5, stream: s, class: 'bar' }, () => 'Hi') });
  const html = await renderToString(make());
  expect(html).toMatch(/^<ihui-vox [^>]*state="speaking"/);
  expect(html).not.toMatch(/level|stream|theme/);
  box.innerHTML = html;
  app = make();
  app.mount(box);
  const el = box.querySelector('ihui-vox')! as IhuiVox;
  expect([el.stream, el.level, el.className]).toEqual([s, 0.5, 'bar']);
});
