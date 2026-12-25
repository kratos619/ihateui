import { expect, test } from 'vitest';
import { ease, History, knee, Motion, travel } from './motion.js';
import { BANDS, pick, rangeOf, ROW_AGE, ROWS, STATES } from './options.js';

const run = (m: Motion, secs: number, state: (typeof STATES)[number], heard = 0, still = false, fps = 60) => {
  for (let i = 0; i < Math.round(secs * fps); i++) m.step(1 / fps, state, heard, still);
};

test('unknown names mean the first one, and numbers stay in range', () => {
  expect([pick('off', STATES), pick('loud', STATES), pick(null, STATES)]).toEqual(['off', 'idle', 'idle']);
  expect([rangeOf(null, 0.2, 2), rangeOf('abc', 0.2, 2), rangeOf('9', 0.2, 2), rangeOf('0', 0.2, 2)]).toEqual([1, 1, 2, 0.2]);
});

test('a follower lands on the same value at 60 and 120 frames a second', () => {
  let a = 0, b = 0;
  for (let i = 0; i < 30; i++) a = ease(a, 1, 1 / 60, 0.34, 0.9);
  for (let i = 0; i < 60; i++) b = ease(b, 1, 1 / 120, 0.34, 0.9);
  expect(Math.abs(a - b)).toBeLessThan(0.001);
});

test('the knee keeps silence silent, lifts a quiet voice and holds a loud one back', () => {
  expect(knee(0)).toBe(0);
  expect(knee(1)).toBeCloseTo(0.81);
  expect(knee(0.2)).toBeGreaterThan(0.2);
  for (let x = 0; x < 1; x += 0.05) expect(knee(x + 0.05)).toBeGreaterThan(knee(x));
});

test('thinking starts in the centre and stops at each turn', () => {
  expect(travel(0.5).place).toBeCloseTo(0);
  for (const [at, side] of [[1, 0.84], [2, -0.84], [3, 0.84]]) {
    const t = travel(at);
    expect(t.place).toBeCloseTo(side);
    expect(Math.abs(t.speed)).toBe(0);
    expect(travel(at - 0.001).place).toBeCloseTo(side, 3);
  }
  expect(travel(0.5).speed).toBeGreaterThan(0);
  expect(travel(1.5).speed).toBeLessThan(0);
});

test('listening follows a voice up quickly and lets it go slowly', () => {
  const m = new Motion();
  run(m, 0.3, 'listening', 0.8);
  expect(m.fast).toBeGreaterThan(m.slow);
  const top = m.fast;
  run(m, 0.3, 'listening', 0);
  expect(m.fast).toBeLessThan(top);
  expect(m.slow).toBeGreaterThan(0.2);
});

test('a hill falls, never sinks below its target, and comes to rest', () => {
  const m = new Motion();
  run(m, 0.6, 'listening', 0.9);
  let low = 9;
  for (let i = 0; i < 120; i++) {
    m.step(1 / 60, 'listening', 0, false);
    low = Math.min(low, m.hill);
  }
  expect(low).toBeGreaterThan(0.1);
  expect(m.hill).toBeLessThan(0.2);
  expect(Math.abs(m.drop)).toBeLessThan(0.2);
});

test('off fades out and is then done; every other state keeps going', () => {
  const m = new Motion();
  run(m, 1, 'listening', 0.8);
  expect([m.fade > 0.9, m.done]).toEqual([true, false]);
  run(m, 2, 'off', 0.8);
  expect(m.done).toBe(true);
  run(m, 0.1, 'idle');
  expect(m.done).toBe(false);
});

test('reduced motion: the shape holds still and only the brightness follows the voice', () => {
  const m = new Motion();
  run(m, 1, 'listening', 0, true);
  const shape = () => [m.fast, m.slow, m.hill, m.t, m.flow, m.place];
  const before = shape(), dim = m.bright;
  run(m, 1, 'listening', 0.8, true);
  expect(shape()).toEqual(before);
  expect(m.bright).toBeGreaterThan(dim + 0.2);
  expect(m.done).toBe(false);
  run(m, 3, 'thinking', 0, true);
  expect([m.place, m.speed, m.think, m.done]).toEqual([0, 0, 1, true]);
});

test('ridge: what the voice did reaches each line a moment after the one in front', () => {
  const h = new History(), a = new Float32Array(ROWS * 4), b = new Float32Array(ROWS * 3), bands = new Float32Array(BANDS).fill(0.5);
  const jump = 1; // the voice jumps from 0 to 1 at 1 s
  let t = 0;
  for (; t < jump + 5 * ROW_AGE + 0.02; t += 1 / 60) h.push(t, bands, t < jump ? 0 : 1, 0, 0);
  h.read(t - 1 / 60, a, b);
  expect(b[4 * 3]).toBe(1);
  expect(b[6 * 3]).toBe(0);
  expect(a[0]).toBe(0.5);
  h.clear();
  h.push(9, bands, 0.7, 0, 0);
  h.read(9, a, b);
  expect(b[11 * 3]).toBeCloseTo(0.7); // a fresh start has no past: every line is where the first one is
});
