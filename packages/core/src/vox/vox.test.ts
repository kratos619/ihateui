// @vitest-environment happy-dom
// happy-dom has no WebGL, so these run on the plain glow. The light itself is tested in tests/browsers/vox.spec.ts.
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import * as gpu from './gpu.js';
import * as sound from './sound.js';
import { defineVox, IhuiVox } from './vox.js';

// happy-dom's frames come at once, so wait on the clock, not on a number of frames
const after = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const add = (attrs: Record<string, string> = {}): IhuiVox => {
  const el = document.createElement('ihui-vox') as IhuiVox;
  for (const k of Object.keys(attrs)) el.setAttribute(k, attrs[k]);
  document.body.append(el);
  return el;
};
const layer = (el: IhuiVox) => el.shadowRoot!.querySelector('.light') as HTMLElement;
const power = (el: IhuiVox) => parseFloat(layer(el).style.getPropertyValue('--l')) || 0;
// happy-dom lays nothing out, and an element without a size draws nothing
let size = [460, 124];
beforeEach(() => {
  size = [460, 124];
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => size[0]);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(() => size[1]);
});
afterEach(() => {
  document.body.innerHTML = '';
  vi.restoreAllMocks();
});

// Must run first: importing the module alone registers nothing.
test('importing the module registers nothing', () => {
  expect(customElements.get('ihui-vox')).toBeUndefined();
});

test('properties set before defineVox apply on connect (review focus 3)', async () => {
  const stop = vi.fn(), listen = vi.spyOn(sound, 'listen').mockReturnValue({ read: () => 0.5, stop });
  const el = document.createElement('ihui-vox') as IhuiVox, stream = {} as MediaStream;
  Object.assign(el, { state: 'listening', look: 'ridge', level: 0.4, stream, strength: 1.5 });
  document.body.append(el);
  defineVox();
  expect([el.getAttribute('state'), el.look, el.level, el.stream, el.strength]).toEqual(['listening', 'ridge', 0.4, stream, 1.5]);
  expect(listen).toHaveBeenCalledWith(stream);
  expect(Object.keys(el)).not.toContain('level');
});

test('defineVox twice is safe and adds nothing to the head', () => {
  const before = document.head.innerHTML;
  expect(() => {
    defineVox();
    defineVox();
  }).not.toThrow();
  add();
  expect(document.head.innerHTML).toBe(before);
});

test('attributes and properties reflect each other, with defaults for unknown values', () => {
  const el = add();
  const all = () => [el.look, el.state, el.palette, el.theme, el.strength, el.rise, el.sensitivity];
  expect(all()).toEqual(['glow', 'idle', 'spectrum', null, 1, 1, 1]);
  el.look = 'dots';
  el.state = 'speaking';
  el.palette = 'mono';
  el.theme = 'light';
  el.strength = 9;
  el.rise = 0.1;
  el.sensitivity = 2;
  expect(['look', 'state', 'palette', 'theme'].map((a) => el.getAttribute(a))).toEqual(['dots', 'speaking', 'mono', 'light']);
  expect(all()).toEqual(['dots', 'speaking', 'mono', 'light', 2, 0.3, 2]);
  el.theme = null;
  expect(el.hasAttribute('theme')).toBe(false);
  for (const a of ['look', 'state', 'palette', 'theme', 'strength', 'rise', 'sensitivity']) el.setAttribute(a, 'veil');
  expect(all()).toEqual(['glow', 'idle', 'spectrum', null, 1, 1, 1]);
});

test('level: clamped as a number, kept as a function', () => {
  const el = add(), read = () => 0.3;
  el.level = 7;
  expect(el.level).toBe(1);
  el.level = NaN;
  expect(el.level).toBe(0);
  el.level = read;
  expect(el.level).toBe(read);
});

test('the light is decoration: hidden from assistive tech, under the content, and the host is left alone', () => {
  const el = add({ class: 'box' });
  expect(layer(el).getAttribute('aria-hidden')).toBe('true');
  expect(el.shadowRoot!.querySelector('slot')).not.toBeNull();
  expect(Array.from(el.attributes, (a) => a.name)).toEqual(['class']);
});

test('without WebGL a plain glow follows the voice', async () => {
  const el = add({ state: 'listening' });
  await after(480);
  expect(layer(el).classList.contains('plain')).toBe(true);
  const quiet = power(el);
  el.level = 1;
  await after(480);
  expect(quiet).toBeGreaterThan(0);
  expect(power(el)).toBeGreaterThan(quiet + 0.1);
});

test('a level that throws or gives no number is silence, reported once, and others keep moving (review focus 1)', async () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  const bad = add({ state: 'listening' }), odd = add({ state: 'listening' }), good = add({ state: 'listening' });
  bad.level = () => {
    throw new Error('meter gone');
  };
  odd.level = () => NaN;
  good.level = () => 1;
  await after(640);
  expect(error).toHaveBeenCalledTimes(1);
  expect(power(good)).toBeGreaterThan(power(bad) + 0.1);
  expect(power(odd)).toBeGreaterThan(0);
});

test('off fades out and then asks for no more frames; a new state wakes it', async () => {
  const el = add({ state: 'listening' });
  await after(80);
  el.state = 'off';
  await vi.waitFor(() => expect(gpu.awake(el)).toBe(false), 4000);
  expect(power(el)).toBe(0);
  el.state = 'idle';
  expect(gpu.awake(el)).toBe(true);
});

test('a stream is held only while a voice is expected, and let go on removal (review focus 4)', () => {
  const stop = vi.fn(), listen = vi.spyOn(sound, 'listen').mockReturnValue({ read: () => 0.5, stop });
  const el = add(), stream = {} as MediaStream;
  el.stream = stream;
  expect(listen).not.toHaveBeenCalled(); // idle
  el.state = 'listening';
  el.state = 'speaking';
  expect(listen).toHaveBeenCalledTimes(1);
  el.state = 'thinking';
  expect(stop).toHaveBeenCalledTimes(1);
  el.state = 'listening';
  el.remove();
  expect([listen.mock.calls.length, stop.mock.calls.length, gpu.awake(el)]).toEqual([2, 2, false]);
  document.body.append(el);
  expect([listen.mock.calls.length, gpu.awake(el)]).toEqual([3, true]);
  el.stream = null;
  expect([stop.mock.calls.length, el.stream]).toEqual([3, null]);
});

test('a stream wins over level', async () => {
  vi.spyOn(sound, 'listen').mockReturnValue({ read: () => 0, stop() {} });
  const el = add({ state: 'listening' }), level = vi.fn(() => 1);
  el.level = level;
  el.stream = {} as MediaStream;
  await after(80);
  expect(level).not.toHaveBeenCalled();
});

test('without a size it sleeps, and a refresh starts it (review focus 5)', async () => {
  size = [0, 0];
  const el = add({ state: 'listening' });
  await after(48);
  expect(gpu.awake(el)).toBe(false);
  size = [300, 100];
  el.refresh();
  await after(48);
  expect(gpu.awake(el)).toBe(true);
  expect(power(el)).toBeGreaterThan(0);
});
