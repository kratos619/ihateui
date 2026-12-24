import { expect, test } from 'vitest';
import { Spring } from './spring.js';

test('a 250/17 spring overshoots a little and settles', () => {
  const s = new Spring(0, 250, 17).set(1);
  let peak = 0;
  let settled = -1;
  for (let i = 1; i <= 120; i++) {
    s.step(1 / 60);
    peak = Math.max(peak, s.x);
    if (settled < 0 && s.still) settled = i / 60;
  }
  expect(peak).toBeGreaterThan(1.1);
  expect(peak).toBeLessThan(1.17);
  expect(settled).toBeGreaterThan(0);
  expect(settled).toBeLessThanOrEqual(1.5);
});

test('one long step stays stable', () => {
  const s = new Spring(0, 250, 17).set(1);
  s.step(0.25);
  expect(Math.abs(s.x)).toBeLessThan(2);
});

test('snap and kick', () => {
  const s = new Spring(0).set(5);
  s.snap();
  expect([s.x, s.v, s.still]).toEqual([5, 0, true]);
  s.kick(3);
  expect(s.still).toBe(false);
});
