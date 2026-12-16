import { describe, expect, test } from 'vitest';
import { PALETTES, paletteOf, TONES, TYPES } from './look.js';
import { aim, at, frame, leanOf, run, sizeScale, speedOf, type AimInput } from './timeline.js';

// A 380 x 420 card with its button at the bottom, pressed a little left of centre.
const card: AimInput = {
  w: 380, h: 420, type: 'vertical', tone: null, palette: null, speed: 1, lean: 0.6, button: false,
  named: null, pressed: { x: 190, y: 380, w: 332, h: 52 }, focused: null, press: { x: 150, y: 380 },
  radius: 28, light: 0, same: false,
};
// A 144 x 48 button pressed at (40, 20).
const btn: AimInput = { ...card, w: 144, h: 48, type: 'center', button: true, pressed: null, press: { x: 40, y: 20 }, radius: 14 };

describe('run length T', () => {
  test('a card', () => expect(aim(card).T).toBeCloseTo(3.62, 2));
  test('a warning card is quicker', () => expect(aim({ ...card, tone: 'warning' }).T).toBeCloseTo(3.29, 2));
  test('a success button', () => expect(aim({ ...btn, tone: 'success' }).T).toBeCloseTo(0.92, 2));
  test('a danger button', () => expect(aim({ ...btn, w: 221, tone: 'danger' }).T).toBeCloseTo(0.74, 2));
  test('speed divides it', () => expect(aim({ ...card, speed: 2 }).T).toBeCloseTo(3.62 / 2, 2));
});

test('sizeScale: a button is scaled to its size, a view has a floor', () => {
  expect(sizeScale(144, 48, true)).toBeCloseTo(0.1152, 4);
  expect(sizeScale(144, 48, false)).toBe(0.45);
  expect(sizeScale(380, 420, false)).toBeCloseTo(0.76, 6);
});

describe('colours and feel', () => {
  test('a palette replaces the tone colours', () => expect(aim({ ...card, tone: 'success', palette: 'ember' }).palette).toEqual(paletteOf(PALETTES.ember)));
  test('a tone brings its colours', () => expect(aim({ ...card, tone: 'danger' }).palette).toEqual(paletteOf(TONES.danger.palette)));
  test('spectrum by default', () => expect(aim(card).palette).toEqual(paletteOf(PALETTES.spectrum)));
  test('sparks follow the tone', () => {
    expect(aim({ ...card, tone: 'success' }).tune.dots).toBe(67);
    expect(aim({ ...card, tone: 'info' }).tune.dots).toBe(28);
    expect(aim({ ...card, tone: 'danger' }).tune.dots).toBe(0);
    expect(aim({ ...btn, tone: 'success' }).tune.dots).toBe(17);
  });
});

describe('where it starts', () => {
  test('a button starts at the press, from nothing', () => {
    const a = aim(btn);
    expect(a.o).toEqual({ x: 40, y: 20 });
    expect(a.R0).toBe(0);
    expect(a.S0).toBe(0);
  });
  test('a button by keyboard rises from the bottom middle', () => {
    const a = aim({ ...btn, type: 'vertical', press: null });
    expect(a.o).toEqual({ x: 72, y: 48 });
    expect(a.dir).toEqual({ x: 0, y: -1 });
  });
  test('a named source wins over the press, on a button too', () => {
    const named = { x: 100, y: 24, w: 20, h: 20 };
    expect(aim({ ...card, type: 'center', named, press: null }).o).toEqual({ x: 100, y: 24 });
    expect(aim({ ...btn, named, press: null }).o).toEqual({ x: 100, y: 24 });
  });
  test('the pressed element beats the focused one', () => {
    expect(aim({ ...card, type: 'center', press: null, focused: { x: 10, y: 10, w: 10, h: 10 } }).o).toEqual({ x: 190, y: 380 });
  });
  test('a card starts as the button: a capsule its size', () => {
    const a = aim({ ...card, press: null });
    expect(a.R0).toBe(26);
    expect(a.S0).toBe(140);
  });
  test('a diagonal view ignores the press and starts top left', () => {
    expect(aim({ ...card, type: 'diagonal' }).o).toEqual({ x: 0, y: 0 });
  });
  test('a diagonal button starts at the corner nearest the press', () => {
    expect(aim({ ...btn, type: 'diagonal', press: { x: 130, y: 40 } }).o).toEqual({ x: 144, y: 48 });
  });
});

describe('frames', () => {
  const cases = TYPES.flatMap((type) => [aim({ ...card, type }), aim({ ...btn, type })]);
  test('at rest nothing shows', () => {
    for (const a of cases) {
      const f = frame(a, 0, 0, 2);
      expect([f.u.uE, f.u.uGlow, f.u.uRim, f.launched]).toEqual([0, 0, 0, false]);
    }
  });
  test('at the end the glass and rim are gone and the front has passed every corner', () => {
    for (const a of cases) {
      const f = frame(a, 1, 1, 2);
      expect([f.u.uE, f.u.uRim, f.cleared]).toEqual([0, 0, true]);
    }
  });
  test('turning round never jumps: every uniform is continuous in p', () => {
    const switches = new Set(['uFly', 'uLaunched']);
    for (const a of cases) {
      const grid = Array.from({ length: 1001 }, (_, i) => i / 1000);
      const at = (p: number) => frame(a, p, 0, 2).u;
      const names = Object.keys(at(0)).filter((k) => typeof at(0)[k] === 'number' && !switches.has(k));
      for (const k of names) {
        const vals = grid.map((p) => at(p)[k] as number);
        const range = Math.max(...vals) - Math.min(...vals);
        if (!range) continue;
        for (const p of grid.slice(0, -1)) {
          const step = Math.abs((at(p + 1e-4)[k] as number) - (at(p)[k] as number));
          expect(step / range, `${a.type} button=${a.button} ${k} at ${p}`).toBeLessThan(0.02);
        }
      }
    }
  });
});

test('speed and lean are read and limited', () => {
  expect([speedOf(null), speedOf('abc'), speedOf('10'), speedOf('0.1'), speedOf('1.5')]).toEqual([1, 1, 3, 0.3, 1.5]);
  expect([leanOf(null), leanOf('abc'), leanOf('0'), leanOf('2'), leanOf('-1')]).toEqual([0.6, 0.6, 0, 1, 0]);
});

describe('runs', () => {
  const a = aim(card);
  test('forward is linear and lasts T', () => {
    const r = run(a, 0, 1, 10);
    expect(at(r, 10 + a.T / 2).p).toBeCloseTo(0.5, 6);
    expect(at(r, 10 + a.T)).toEqual({ p: 1, done: true });
  });
  test('back is 1.45 times quicker and eases out', () => {
    const r = run(a, 1, 0, 0);
    expect(at(r, a.T / 1.45).done).toBe(true);
    expect(at(r, a.T / 1.45 / 2).p).toBeLessThan(0.5);
  });
  test('turning round mid-way takes the part already travelled', () => {
    expect(run(a, 0.4, 0, 0).dur).toBeCloseTo((a.T / 1.45) * 0.4, 6);
  });
});
