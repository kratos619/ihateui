import { describe, expect, test } from 'vitest';
import { ballSteps, cubeSteps, draw, MAX_POINTS, PALETTES, points, STATES, STRIDE, VARIANTS, type Picture } from './shapes.js';

const base: Picture = { variant: 'gyro', state: 'idle', size: 64, time: 3, light: false, palette: 'iris', hear: () => 0.5 };
const rows = (n: number): number[][] => Array.from({ length: n }, (_, i) => [...points.subarray(i * STRIDE, (i + 1) * STRIDE)]);

test('two variants, twelve states, six palettes, defaults first', () => {
  expect(VARIANTS).toEqual(['gyro', 'meridian']);
  expect(STATES).toEqual(['idle', 'listening', 'thinking', 'speaking', 'searching', 'working', 'connecting', 'solving', 'success', 'error', 'warning', 'info']);
  expect(PALETTES).toEqual(['iris', 'cobalt', 'teal', 'rose', 'graphite', 'spectrum']);
});

for (const variant of VARIANTS)
  for (const state of STATES)
    test(`${variant} ${state}: real numbers, visible dots, all inside the canvas`, () => {
      for (const size of [8, 16, 20, 43, 44, 64, 110, 280, 360, 512])
        for (const loud of [0, 1])
          for (let time = 0; time < 14; time += 0.37) {
            const n = draw({ ...base, variant, state, size, time, hear: () => loud });
            expect(n).toBeGreaterThan(3);
            expect(n).toBeLessThanOrEqual(MAX_POINTS);
            const bad = rows(n).filter((p) => p.some((v) => !Number.isFinite(v)) || p[2] < 0 || p[3] < 0 || p[3] > 1);
            expect(bad).toEqual([]);
            const seen = rows(n).filter((p) => p[3] > 0.02);
            expect(seen.length).toBeGreaterThan(3);
            // edge of the dot, as a share of half the canvas; below 16 px half a pixel is already a lot
            if (size >= 16) expect(Math.max(...seen.map((p) => Math.hypot(p[0], p[1]) + p[2] / (size / 2)))).toBeLessThan(state === 'solving' || state === 'warning' ? 1.15 : 1.02); // their corners reach past the circle, not past the square canvas
          }
    });

describe('colours', () => {
  test('light and dark surfaces differ, and so do the palettes', () => {
    const seen = new Set<string>();
    for (const palette of PALETTES) for (const light of [false, true]) {
      draw({ ...base, palette, light });
      seen.add(rows(20).map((p) => p.slice(4).map((v) => v.toFixed(2))).join());
    }
    expect(seen.size).toBe(PALETTES.length * 2);
  });

  test('success is green, error red, warning amber and info blue, whatever the palette or variant', () => {
    const is: Record<string, (r: number, g: number, b: number) => boolean> = {
      success: (r, g, b) => g > r && g > b, error: (r, g, b) => r > 1.2 * Math.max(g, b), warning: (r, g, b) => r > g && g > b, info: (r, g, b) => b > g && g > r,
    };
    for (const state in is) for (const variant of VARIANTS) for (const light of [false, true]) {
      const looks = new Set(PALETTES.map((palette) => {
        const n = draw({ ...base, variant, state: state as Picture['state'], palette, light });
        for (const p of rows(n)) if (p[3] > 0.02) expect(is[state](p[4], p[5], p[6])).toBe(true);
        return rows(n).join();
      }));
      expect(looks.size).toBe(1);
    }
  });
});

test('speaking: almost still in silence, far out when loud', () => {
  const reach = (time: number, loud: number): number => Math.max(...rows(draw({ ...base, state: 'speaking', time, hear: () => loud })).filter((p) => !p[7]).map((p) => Math.hypot(p[0], p[1])));
  for (let time = 0; time < 12; time += 0.31) {
    expect(reach(time, 0)).toBeLessThan(0.65);
    expect(reach(time, 1)).toBeGreaterThan(0.72);
  }
});

test('speaking and working reach far, but no dot is cut off', () => {
  for (const state of ['speaking', 'working'] as const) for (const size of [16, 20, 44, 64, 280]) {
    let edge = 0;
    for (let time = 0; time < 45; time += 0.05)
      for (const p of rows(draw({ ...base, state, size, time, hear: () => 1 }))) if (p[3] > 0.02) edge = Math.max(edge, Math.max(Math.abs(p[0]), Math.abs(p[1])) + p[2] / (size / 2));
    expect(edge, `${state} at ${size} px`).toBeLessThan(0.99);
  }
});

// Compares what is seen, not the numbers: after a turn the puzzles hand their dots to other stickers.
for (const state of ['idle', 'speaking', 'searching', 'working', 'warning', 'info'] as const)
  test(`gyro ${state}: no jump at any moment`, () => {
    for (const size of [20, 64]) {
      const seen = (time: number): number[][] => rows(draw({ ...base, state, size, time })).filter((p) => p[3] > 0.1);
      const gap = (a: number[], b: number[]): number => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), ...a.slice(3).map((v, i) => Math.abs(v - b[i + 3]) / 2));
      let before = seen(0);
      for (let time = 1 / 120; time < 12; time += 1 / 120) {
        const now = seen(time);
        for (const p of before) if (p[3] > 0.25) expect(Math.min(...now.map((q) => gap(p, q)))).toBeLessThan(0.1);
        before = now;
      }
    }
  }, 60_000);

test('the ball: 12 sides of 11 stickers, each turn moves one side, and the last turn brings back the first picture', () => {
  expect(ballSteps).toHaveLength(11);
  for (const step of ballSteps) {
    expect(step).toHaveLength(132);
    for (let colour = 0; colour < 6; colour++) expect(step.filter((c) => c === colour)).toHaveLength(22);
  }
  for (let i = 1; i < ballSteps.length; i++) {
    const moved = ballSteps[i].filter((c, j) => c !== ballSteps[i - 1][j]).length;
    expect(moved).toBeGreaterThan(9);
    expect(moved).toBeLessThanOrEqual(25); // 10 around the middle of the side and 15 on the sides next to it
  }
  expect(ballSteps[10]).toEqual(ballSteps[0]);
});

describe('the cube', () => {
  const at = (s: { p: number[]; n: number[] }): string => [...s.p, ...s.n].join();
  const face = (s: { n: number[] }): string => s.n.join();

  test('54 stickers in 54 separate places after every turn', () => {
    expect(cubeSteps).toHaveLength(10);
    for (const step of cubeSteps) expect(new Set(step.map(at)).size).toBe(54);
  });

  test('starts scrambled and ends with one colour per side', () => {
    const mixed = (step: (typeof cubeSteps)[number]): number => {
      const sides = new Map<string, Set<number>>();
      for (const s of step) sides.set(face(s), (sides.get(face(s)) ?? new Set()).add(s.f));
      return [...sides.values()].filter((c) => c.size > 1).length;
    };
    expect(mixed(cubeSteps[0])).toBeGreaterThanOrEqual(4);
    expect(mixed(cubeSteps[9])).toBe(0);
  });

  test('each step turns exactly one layer', () => {
    for (let i = 1; i < cubeSteps.length; i++) {
      const moved = cubeSteps[i].filter((s, j) => at(s) !== at(cubeSteps[i - 1][j])).length;
      expect([12, 20]).toContain(moved); // a middle layer has 12 stickers, an outer one 12 + 8 (its centre stays put)
    }
  });
});
