import { describe, expect, test } from 'vitest';
import { badgeRadius, dropRects, gapOf, splitDamping, splitDelay, splitOffsets } from './layout.js';
import { LOOKS } from './options.js';

const near = (got: number[], want: number[]) => {
  expect(got.length).toBe(want.length);
  got.forEach((v, i) => expect(v).toBeCloseTo(want[i], 1));
};
const xs = (ps: { x: number }[]) => ps.map((p) => p.x);
const ys = (ps: { y: number }[]) => ps.map((p) => p.y);

test('the resting gap is 2.1 sigma, rounded up', () => {
  expect(gapOf(10)).toBe(21);
  expect(gapOf(4)).toBe(9);
});

describe('splitOffsets', () => {
  test('lines', () => {
    const r = splitOffsets('right', 3, 60, 48, 10);
    near(xs(r), [75, 144, 213]);
    near(ys(r), [0, 0, 0]);
    const u = splitOffsets('up', 3, 60, 48, 10);
    near(xs(u), [0, 0, 0]);
    near(ys(u), [-75, -144, -213]);
    near(xs(splitOffsets('left', 3, 60, 48, 10)), [-75, -144, -213]);
    near(ys(splitOffsets('down', 3, 60, 48, 10)), [75, 144, 213]);
  });
  test('arc', () => {
    const a = splitOffsets('arc', 3, 60, 48, 10);
    near(xs(a), [-71.71, 0, 71.71]);
    near(ys(a), [-56.03, -91, -56.03]);
  });
  test('corner', () => {
    const c = splitOffsets('corner', 3, 60, 48, 10);
    near(xs(c), [-91, -64.35, 0]);
    near(ys(c), [0, -64.35, -91]);
    expect(Math.hypot(splitOffsets('corner', 4, 60, 48, 10)[0].x, 0)).toBeCloseTo(133.3, 1);
  });
  test('at rest no two shapes are closer than the gap', () => {
    for (const look of LOOKS.split)
      for (let n = 1; n <= 6; n++)
        for (const [T, I] of [[60, 48], [44, 40]])
          for (const s of [10, 4]) {
            const ps = splitOffsets(look, n, T, I, s);
            let min = Infinity;
            ps.forEach((p, i) => {
              min = Math.min(min, Math.hypot(p.x, p.y) - T / 2 - I / 2);
              for (let j = i + 1; j < ps.length; j++) min = Math.min(min, Math.hypot(p.x - ps[j].x, p.y - ps[j].y) - I);
            });
            expect(min, `${look} n=${n} T=${T} s=${s}`).toBeGreaterThanOrEqual(gapOf(s) - 0.01);
          }
  });
});

test('splitDelay: no drop passes through another', () => {
  const d = (look: 'arc' | 'right', open: boolean) => [0, 1, 2].map((i) => splitDelay(look, 3, i, open));
  expect(d('arc', true)).toEqual([60, 105, 150]);
  expect(d('arc', false)).toEqual([72, 36, 0]);
  expect(d('right', true)).toEqual([150, 105, 60]);
  expect(d('right', false)).toEqual([0, 36, 72]);
  expect([splitDamping('arc'), splitDamping('corner'), splitDamping('up')]).toEqual([17, 17, 24]);
});

describe('dropRects', () => {
  const tab = { x: 0, y: 0, w: 80, h: 36 };
  test('a pill at rest fills its tab', () => {
    const rs = dropRects({ L: 0, R: 80, dir: 1, tab, look: 'pill', rad: 10 });
    expect(rs.map((r) => r.h)).toEqual([36, 36, 36]);
  });
  test('a stretched pill thins behind and in the middle', () => {
    const [a, b, m] = dropRects({ L: 0, R: 240, dir: 1, tab, look: 'pill', rad: 10 });
    expect(a.h).toBeCloseTo(29.28, 1);
    expect(b.h).toBe(36);
    expect(m.h).toBeCloseTo(18.95, 1);
  });
  test('a dot necks on a short hop', () => {
    const [, , m] = dropRects({ L: 0, R: 48, dir: 1, tab, look: 'dot', rad: 10 });
    expect(m.h).toBeCloseTo(7.14, 1);
  });
});

test('a badge stays above the goo threshold', () => {
  expect(badgeRadius(4)).toBe(7);
  expect(badgeRadius(10)).toBe(17.5);
  expect(badgeRadius(2)).toBe(6);
});
