// @vitest-environment happy-dom
import { createApp, createSSRApp, h, nextTick, reactive, type App } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { IhuiHalo } from '@ihateui/core';
import { Halo } from './index.js';

// Must run first: importing the module alone registers nothing, so an unused import can be dropped.
test('importing the module registers nothing', () => {
  expect(customElements.get('ihui-halo')).toBeUndefined();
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
const mount = (props: Record<string, unknown> = {}): IhuiHalo => {
  app = createApp({ render: () => h(Halo, { ...props }, () => 'Hi') });
  app.mount(box);
  return box.querySelector('ihui-halo')!;
};
const NUMBERS = { size: 200, strength: 1.4, speed: 0.5, sensitivity: 2, rings: 9, line: 1.5, open: 0, bend: 0.5, twist: 2, glow: 0, spot: 1.2, tail: 0.6, ripples: 0, pull: 0.4 };
const DEFAULTS = { size: 160, strength: 1, speed: 1, sensitivity: 1, rings: 6, line: 1, open: 1, bend: 1, twist: 1, glow: 1, spot: 1, tail: 1, ripples: 1, pull: 0 };
const words = (el: IhuiHalo) => [el.look, el.state, el.palette, el.mood, el.theme];
const numbers = (el: IhuiHalo) => Object.fromEntries(Object.keys(NUMBERS).map((k) => [k, el[k as keyof typeof NUMBERS]]));
const stream = () => ({ getAudioTracks: () => [] }) as unknown as MediaStream;

test('props update the element, and a removed prop returns to its default', async () => {
  const props: Record<string, unknown> = reactive({ look: 'silk', state: 'listening', palette: 'mono', mood: 'calm', theme: 'light', ...NUMBERS, bend: '0.5' });
  const el = mount(props);
  expect(el).toBeInstanceOf(IhuiHalo);
  expect(words(el)).toEqual(['silk', 'listening', 'mono', 'calm', 'light']);
  expect(numbers(el)).toEqual(NUMBERS);
  expect(el.textContent).toBe('Hi');
  for (const k of Object.keys(props)) delete props[k];
  await nextTick();
  expect(words(el)).toEqual(['glass', 'idle', 'spectrum', null, null]);
  expect(numbers(el)).toEqual(DEFAULTS);
  expect(['mood', 'theme', 'rings', 'open'].filter((k) => el.hasAttribute(k))).toEqual([]);
});

test('level and direction: a number or a function, never an attribute', async () => {
  const read = () => 0.3, props: Record<string, unknown> = reactive({ level: 0.4, direction: -0.5 });
  const el = mount(props);
  expect([el.level, el.direction, el.hasAttribute('level'), el.hasAttribute('direction')]).toEqual([0.4, -0.5, false, false]);
  props.level = props.direction = read;
  await nextTick();
  await nextTick();
  expect([el.level, el.direction]).toEqual([read, read]);
});

test('stream: set, swapped, and let go when the prop or the component goes', async () => {
  const a = stream(), b = stream(), slot: { s?: MediaStream } = { s: a }, turn = reactive({ n: 0 });
  app = createApp({ render: () => (turn.n, h(Halo, { stream: slot.s })) });
  app.mount(box);
  const el = box.querySelector('ihui-halo')! as IhuiHalo;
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
  const s = stream(), make = () => createSSRApp({ render: () => h(Halo, { state: 'speaking', level: 0.5, direction: 0.2, open: 1.4, rings: 3, stream: s, class: 'bar' }, () => 'Hi') });
  const html = await renderToString(make());
  expect(html).toMatch(/^<ihui-halo [^>]*state="speaking"/);
  expect(html).not.toMatch(/level|stream|direction|theme|mood/);
  box.innerHTML = html;
  app = make();
  app.mount(box);
  const el = box.querySelector('ihui-halo')! as IhuiHalo;
  expect([el.stream, el.level, el.direction, el.open, el.rings, el.className]).toEqual([s, 0.5, 0.2, 1.4, 3, 'bar']);
});
