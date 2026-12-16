import { afterEach, expect, test } from 'vitest';
import { borrow, hold, letGo, MAX_GL, type Holder, type Renderer } from './gl.js';

type Fake = Holder & { name: string; gave: boolean; running: boolean; r: Renderer };
const made: Fake[] = [];
const holder = (name: string, running = false, lost = false): Fake => {
  const h: Fake = {
    name, gave: false, running, r: { lost: () => lost } as unknown as Renderer,
    busy: () => h.running,
    give: () => { h.gave = true; return h.r; },
  };
  made.push(h);
  return h;
};
const holders = (n: number) => Array.from({ length: n }, (_, i) => holder('h' + i));
const gave = (hs: Fake[]) => hs.filter((h) => h.gave).map((h) => h.name);
afterEach(() => { made.splice(0).forEach(letGo); });

test('below MAX_GL nothing is borrowed: the caller makes a renderer', () => {
  expect(MAX_GL).toBe(8);
  holders(7).forEach(hold);
  expect(borrow()).toBeNull();
});

test('at MAX_GL the oldest idle holder hands its renderer over and leaves; a running one is never asked', () => {
  const hs = holders(8);
  hs[0].running = true;
  hs.forEach(hold);
  expect(borrow()).toBe(hs[1].r);
  hold(holder('thief'));
  expect(borrow()).toBe(hs[2].r);
  expect(gave(hs)).toEqual(['h1', 'h2']);
});

test('all running: nothing to borrow', () => {
  const hs = holders(8);
  hs.forEach((h) => { h.running = true; hold(h); });
  expect(borrow()).toBeNull();
});

test('holding again makes it the newest; letGo frees a place', () => {
  const hs = holders(8);
  hs.forEach(hold);
  hold(hs[0]);
  expect(borrow()).toBe(hs[1].r);
  hold(holder('thief'));
  letGo(hs[2]);
  expect(borrow()).toBeNull();
});

test('a lost renderer is never handed over', () => {
  const hs = [holder('lost', false, true), ...holders(7)];
  hs.forEach(hold);
  expect(borrow()).toBe(hs[1].r);
  expect(gave(hs)).toEqual(['lost', 'h0']);
});
