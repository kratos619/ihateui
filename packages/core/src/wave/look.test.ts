import { expect, test } from 'vitest';
import { lightOf, PALETTE_NAMES, PALETTES, paletteOf, TONE_NAMES, TONES, TYPES } from './look.js';

const hex = /^[0-9a-f]{6}$/;

test('names', () => {
  expect(TYPES).toEqual(['vertical', 'horizontal', 'center', 'diagonal']);
  expect(TONE_NAMES).toEqual(['success', 'info', 'warning', 'danger']);
  expect(PALETTE_NAMES).toEqual(['spectrum', 'aurora', 'ember', 'iris', 'mono']);
});

test('every palette and tone has five hex colours', () => {
  for (const p of PALETTE_NAMES) expect(PALETTES[p].filter((c) => hex.test(c))).toHaveLength(5);
  for (const t of TONE_NAMES) expect(TONES[t].palette.filter((c) => hex.test(c))).toHaveLength(5);
});

test('tones keep the approved feel', () => {
  expect(TONES.danger.feel.pace).toBe(1.25);
  expect(TONES.warning.feel.pace).toBe(1.1);
  expect(TONES.warning.feel.dots).toBe(0);
  expect(TONES.danger.feel.dots).toBe(0);
  expect(TONES.success.feel.dots).toBe(1.2);
});

test('paletteOf gives OKLab, three numbers a colour', () => {
  const lab = paletteOf(PALETTES.mono);
  expect(lab).toBeInstanceOf(Float32Array);
  expect(lab).toHaveLength(15);
  // mono starts with white: L 1, a 0, b 0
  expect(lab[0]).toBeCloseTo(1, 3);
  expect(lab[1]).toBeCloseTo(0, 3);
  expect(lab[2]).toBeCloseTo(0, 3);
});

test('lightOf reads computed colours without a canvas', () => {
  expect(lightOf('rgb(255, 255, 255)')).toBe(1);
  expect(lightOf('rgb(26, 17, 23)')).toBe(0);
  expect(lightOf('color(srgb 1 1 1)')).toBe(1);
  expect(lightOf('rgb(247, 241, 244)')).toBe(1); // the site's light page
  const mid = lightOf('rgb(128, 128, 128)');
  expect(mid).toBeGreaterThan(0);
  expect(mid).toBeLessThan(1);
});
