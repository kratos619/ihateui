import { expect, test } from 'vitest';
import { Motion, ringsOf, shapeOf } from './motion.js';
import { BANDS } from '../vox/options.js';
import { drawnRings, type HaloLook, type HaloState, LOOKS, MAX, numberOf, RANGES, type Settings, STATES } from './options.js';

const full = new Float32Array(BANDS).fill(1), none = new Float32Array(BANDS);
const run = (m: Motion, secs: number, state: HaloState, heard = 0, still = false, fps = 60, each: () => void = () => {}) => {
  for (let i = 0; i < Math.round(secs * fps); i++) {
    m.step(1 / fps, state, heard, heard ? full : none, 0, 1, still);
    each();
  }
};
const settings = (look: HaloLook, over: Partial<Settings> = {}): Settings => {
  const o = { look } as Settings;
  for (const k of Object.keys(RANGES) as (keyof typeof RANGES)[]) o[k] = numberOf(k, null, look);
  return Object.assign(o, over);
};
const same = () => Object.assign(new Motion(), { t: 5, drive: 3, pulse: 0.1 });

test('numbers stay in range, and rings follow the look', () => {
  expect([numberOf('rings', null, 'glass'), numberOf('rings', null, 'silk'), numberOf('rings', null, 'mono')]).toEqual([6, 14, 2]);
  expect([numberOf('rings', '99', 'mono'), numberOf('rings', '2', 'silk'), numberOf('bend', '9', 'glass'), numberOf('twist', '1.6', 'silk'), numberOf('size', 'x', 'glass'), numberOf('pull', null, 'glass')]).toEqual([3, 6, 1.5, 2, 160, 0]);
});

test('a small ring draws fewer lines, so they stay clear', () => {
  expect([drawnRings(6, 59, 'glass'), drawnRings(14, 59, 'silk'), drawnRings(2, 24, 'mono'), drawnRings(6, 60, 'glass'), drawnRings(14, 60, 'silk')]).toEqual([3, 6, 2, 6, 14]);
});

test('the same at 60 and 120 frames a second', () => {
  const a = same(), b = same();
  run(a, 0.5, 'listening', 0.8, false, 60);
  run(b, 0.5, 'listening', 0.8, false, 120);
  for (const k of ['slow', 'fade', 'listening'] as const) expect(Math.abs(a[k] - b[k])).toBeLessThan(0.005);
});

test('a state that flickers never adds up to more than one, and never dips below nothing (review focus 2)', () => {
  const m = same();
  let most = 0, least = 1;
  for (let i = 0; i < 200; i++) {
    run(m, 0.05, STATES[i % 4], 0.7, false, 60, () => {
      most = Math.max(most, m.listening + m.thinking + m.speaking);
      least = Math.min(least, m.listening, m.thinking, m.speaking);
    });
  }
  expect(most).toBeLessThanOrEqual(1.0001);
  expect(least).toBeGreaterThanOrEqual(0);
});

test('a state starts softly', () => {
  const m = same(), seen = [0];
  run(m, 0.05, 'thinking', 0, false, 60, () => seen.push(m.thinking));
  expect(seen[1] - seen[0]).toBeGreaterThan(0);
  expect(seen[1] - seen[0]).toBeLessThan(seen[3] - seen[2]);
});

test('the thinking light runs one way, a turn in about 1.75 s', () => {
  const m = same();
  run(m, 3, 'thinking');
  const from = m.head;
  let before = m.head, secs = 0;
  while (from - m.head < Math.PI * 2 && secs < 4) {
    run(m, 1 / 60, 'thinking');
    expect(m.head).toBeLessThan(before);
    before = m.head;
    secs += 1 / 60;
  }
  expect(secs).toBeGreaterThan(1.6);
  expect(secs).toBeLessThan(2.05);
});

test('reduced motion: the shape holds and only the brightness follows the voice', () => {
  const m = same(), shape = () => [m.t, m.drive, m.head, m.pulse, m.slow, m.fast, m.lean, m.listening, ...m.bands];
  run(m, 2, 'listening', 0.1, true);
  const held = shape(), quiet = m.bright;
  run(m, 2, 'listening', 0.9, true);
  expect(shape()).toEqual(held);
  expect(m.bright).toBeGreaterThan(quiet + 0.2);
  expect(m.done).toBe(false);
  run(m, 5, 'idle', 0, true);
  expect(m.done).toBe(true);
});

test('off fades to nothing and is then done; a new state starts again', () => {
  for (const still of [false, true]) {
    const m = same();
    run(m, 2, 'speaking', 0.8, still);
    expect(m.fade).toBeGreaterThan(0.99);
    run(m, 2.5, 'off', 0, still);
    expect(m.done).toBe(true);
    expect(m.fade * m.fade).toBeLessThan(0.0001);
    m.step(1 / 60, 'idle', 0, none, 0, 1, still);
    expect(m.done).toBe(false);
  }
});

test('leans to the side the voice comes from, only while there is a voice', () => {
  const m = same(), lean = (state: HaloState, heard: number) => {
    for (let i = 0; i < 180; i++) m.step(1 / 60, state, heard, full, -1, 1, false);
    return m.lean;
  };
  expect(lean('listening', 0.8)).toBeCloseTo(-1, 1);
  expect(lean('thinking', 0)).toBeCloseTo(0, 1);
});

test('settings turned right up shrink to fit; the approved defaults are not touched (review focus 5)', () => {
  for (const look of LOOKS) for (const state of ['idle', 'listening', 'thinking', 'speaking'] as const) {
    const loud = same();
    run(loud, 3, state, state === 'listening' || state === 'speaking' ? 1 : 0);
    const reach = (s: ReturnType<typeof shapeOf>) => s.radius * (1 + 0.6 * s.amp.reduce((a, v) => a + v, 0) + (look === 'silk' ? 1.1 * s.wide : 0));
    expect(reach(shapeOf(loud, settings(look, { open: 2, bend: 1.5 })))).toBeLessThanOrEqual(0.8001);
    const calm = same();
    run(calm, 3, state, state === 'listening' || state === 'speaking' ? 0.727 : 0); // what a level of 0.8 becomes
    const s = shapeOf(calm, settings(look));
    expect(s.radius, `${look} ${state}`).toBe(s.wanted);
  }
});

test('glass rings touch at the hinge: each one is moved toward it by as much as it is smaller', () => {
  const m = same(), o = settings('glass');
  run(m, 2, 'listening', 0.8);
  const shape = shapeOf(m, o), M = new Float32Array(MAX * 4), Z = new Float32Array(MAX * 3), C = new Float32Array(MAX * 2);
  ringsOf(m, o, shape, M, Z, C);
  for (let i = 0; i < o.rings; i++) expect(Math.hypot(C[i * 2], C[i * 2 + 1])).toBeCloseTo((1 - Z[i * 3 + 2]) * shape.radius, 4);
  expect(Z[(o.rings - 1) * 3 + 2]).toBeLessThan(0.9);
});
