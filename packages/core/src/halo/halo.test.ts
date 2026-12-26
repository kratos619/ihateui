// @vitest-environment happy-dom
// happy-dom has no WebGL, so these run on the plain ring. The light itself is tested in tests/browsers/halo.spec.ts.
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import * as sound from '../vox/sound.js';
import * as gpu from './gpu.js';
import { defineHalo, IhuiHalo } from './halo.js';

// happy-dom's frames come at once, so wait on the clock, not on a number of frames
const after = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const add = (attrs: Record<string, string> = {}): IhuiHalo => {
  const el = document.createElement('ihui-halo') as IhuiHalo;
  for (const k of Object.keys(attrs)) el.setAttribute(k, attrs[k]);
  document.body.append(el);
  return el;
};
const box = (el: IhuiHalo) => el.shadowRoot!.querySelector('.box') as HTMLElement;
const power = (el: IhuiHalo) => parseFloat(box(el).style.getPropertyValue('--l')) || 0;
const NUMBERS = { size: 160, strength: 1, speed: 1, sensitivity: 1, rings: 6, line: 1, open: 1, bend: 1, twist: 1, glow: 1, spot: 1, tail: 1, ripples: 1, pull: 0 };
// happy-dom lays nothing out, and an element without a size draws nothing
let width = 160;
beforeEach(() => {
  width = 160;
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => width);
});
afterEach(() => {
  document.body.innerHTML = '';
  vi.restoreAllMocks();
});

// Must run first: importing the module alone registers nothing.
test('importing the module registers nothing', () => {
  expect(customElements.get('ihui-halo')).toBeUndefined();
});

test('properties set before defineHalo apply on connect', () => {
  const stop = vi.fn(), listen = vi.spyOn(sound, 'listen').mockReturnValue({ read: () => 0.5, stop });
  const el = document.createElement('ihui-halo') as IhuiHalo, stream = {} as MediaStream, side = () => 1;
  Object.assign(el, { state: 'listening', look: 'silk', size: 90, level: 0.4, direction: side, stream });
  document.body.append(el);
  defineHalo();
  expect([el.getAttribute('state'), el.look, el.size, el.level, el.direction, el.stream]).toEqual(['listening', 'silk', 90, 0.4, side, stream]);
  expect(listen).toHaveBeenCalledWith(stream);
  expect(Object.keys(el)).not.toContain('level');
});

test('defineHalo twice is safe and adds nothing to the head', () => {
  const before = document.head.innerHTML;
  expect(() => {
    defineHalo();
    defineHalo();
  }).not.toThrow();
  add();
  expect(document.head.innerHTML).toBe(before);
});

test('names reflect both ways, with defaults for unknown values', () => {
  const el = add(), all = () => [el.look, el.state, el.palette, el.mood, el.theme];
  expect(all()).toEqual(['glass', 'idle', 'spectrum', null, null]);
  Object.assign(el, { look: 'mono', state: 'speaking', palette: 'ember', mood: 'calm', theme: 'light' });
  expect(['look', 'state', 'palette', 'mood', 'theme'].map((a) => el.getAttribute(a))).toEqual(['mono', 'speaking', 'ember', 'calm', 'light']);
  expect(all()).toEqual(['mono', 'speaking', 'ember', 'calm', 'light']);
  el.mood = null;
  el.theme = null;
  expect([el.hasAttribute('mood'), el.hasAttribute('theme')]).toEqual([false, false]);
  for (const a of ['look', 'state', 'palette', 'mood', 'theme']) el.setAttribute(a, 'veil');
  expect(all()).toEqual(['glass', 'idle', 'spectrum', null, null]);
});

test('numbers reflect both ways, stay in range, and have defaults', () => {
  const el = add() as IhuiHalo & Record<string, number>, all = () => Object.keys(NUMBERS).map((k) => el[k]);
  expect(all()).toEqual(Object.values(NUMBERS));
  for (const k of Object.keys(NUMBERS)) el[k] = 999;
  expect(all()).toEqual([480, 2, 3, 4, 16, 2, 2, 1.5, 2, 2, 2, 2, 2, 1]);
  expect(el.getAttribute('bend')).toBe('999');
  for (const k of Object.keys(NUMBERS)) el[k] = -5;
  expect(all()).toEqual([24, 0.2, 0.2, 0.2, 1, 0.5, 0, 0, 1, 0, 0, 0.3, 0, 0]);
  for (const k of Object.keys(NUMBERS)) el.setAttribute(k, 'veil');
  expect(all()).toEqual(Object.values(NUMBERS));
  (el as any).rings = undefined;
  expect(el.hasAttribute('rings')).toBe(false);
  el.look = 'silk';
  expect(el.rings).toBe(14);
});

test('every attribute is watched', () => {
  expect([...IhuiHalo.observedAttributes].sort()).toEqual(['look', 'state', 'palette', 'mood', 'theme', ...Object.keys(NUMBERS)].sort());
});

test('level and direction: clamped as numbers, kept as functions', () => {
  const el = add(), read = () => 0.3;
  el.level = 7;
  el.direction = -7;
  expect([el.level, el.direction]).toEqual([1, -1]);
  el.level = NaN;
  el.direction = NaN;
  expect([el.level, el.direction]).toEqual([0, 0]);
  el.level = el.direction = read;
  expect([el.level, el.direction]).toEqual([read, read]);
});

test('the light is decoration, the content stays, and the host is left alone', async () => {
  const el = add({ class: 'mine', size: '200' });
  await after(48);
  expect(el.shadowRoot!.querySelector('canvas')!.getAttribute('aria-hidden')).toBe('true');
  expect(el.shadowRoot!.querySelector('slot')).not.toBeNull();
  expect([box(el).style.width, box(el).style.height]).toEqual(['200px', '200px']);
  expect(Array.from(el.attributes, (a) => a.name)).toEqual(['class', 'size']);
});

test('the size is right before the first frame, so nothing around it moves', () => {
  const el = add({ size: '90' });
  expect(box(el).style.width).toBe('90px');
  el.size = 120;
  expect(box(el).style.width).toBe('120px');
});

test('without WebGL a plain ring follows the voice', async () => {
  const el = add({ state: 'listening' });
  await after(480);
  expect(box(el).classList.contains('plain')).toBe(true);
  const quiet = power(el);
  el.level = 1;
  await after(480);
  expect(quiet).toBeGreaterThan(0);
  expect(power(el)).toBeGreaterThan(quiet + 0.1);
});

test('a level or direction that throws counts as nothing, is reported once, and others keep moving (review focus 1)', async () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  const gone = () => {
    throw new Error('meter gone');
  };
  const bad = add({ state: 'listening' }), lost = add({ state: 'listening' }), odd = add({ state: 'listening' }), good = add({ state: 'listening' });
  bad.level = gone;
  lost.level = 1;
  lost.direction = gone;
  odd.level = odd.direction = () => NaN;
  good.level = () => 1;
  await after(640);
  expect(error.mock.calls.map((c) => String(c[0])).sort()).toEqual([expect.stringMatching(/^ihui-halo: direction\(\)/), expect.stringMatching(/^ihui-halo: level\(\)/)]);
  expect(power(good)).toBeGreaterThan(power(bad) + 0.1);
  expect(power(lost)).toBeGreaterThan(power(bad) + 0.1);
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

test('a stream is held only while a voice is expected, and let go on removal', () => {
  const stop = vi.fn(), listen = vi.spyOn(sound, 'listen').mockReturnValue({ read: () => 0.5, stop });
  const el = add(), stream = {} as MediaStream, calls = () => [listen.mock.calls.length, stop.mock.calls.length];
  el.stream = stream;
  expect(calls()).toEqual([0, 0]); // idle
  el.state = 'listening';
  el.state = 'speaking';
  expect(calls()).toEqual([1, 0]);
  el.state = 'thinking';
  expect(calls()).toEqual([1, 1]);
  el.state = 'listening';
  el.remove();
  expect([...calls(), gpu.awake(el)]).toEqual([2, 2, false]);
  document.body.append(el);
  expect([...calls(), gpu.awake(el)]).toEqual([3, 2, true]);
  el.stream = null;
  expect([...calls(), el.stream]).toEqual([3, 3, null]);
});

test('a stream wins over level', async () => {
  vi.spyOn(sound, 'listen').mockReturnValue({ read: () => 0, stop() {} });
  const el = add({ state: 'listening' }), level = vi.fn(() => 1);
  el.level = level;
  el.stream = {} as MediaStream;
  await after(80);
  expect(level).not.toHaveBeenCalled();
});

test('hidden it sleeps, and a refresh starts it (review focus 4)', async () => {
  width = 0;
  const el = add({ state: 'listening' });
  await after(48);
  expect(gpu.awake(el)).toBe(false);
  width = 160;
  el.refresh();
  await after(48);
  expect(gpu.awake(el)).toBe(true);
  expect(power(el)).toBeGreaterThan(0);
});

test('the plain ring takes the mood, in mono too', async () => {
  defineHalo();
  const el = document.createElement('ihui-halo');
  document.body.append(el);
  const colour = () => {
    el.refresh();
    el.tick(1 / 60);
    return (el.shadowRoot!.querySelector('.box') as HTMLElement).style.getPropertyValue('--a');
  };
  Object.defineProperty(el, 'clientWidth', { value: 160 });
  const usual = colour();
  el.mood = 'negative';
  const upset = colour();
  expect(upset).toMatch(/^#[0-9a-f]{6}$/);
  expect(upset).not.toBe(usual);
  el.look = 'mono';
  expect(colour()).toBe(upset);
  el.mood = null;
  expect(colour()).toBe('currentColor');
  el.remove();
});
