// @vitest-environment node
import { expect, test } from 'vitest';

test('imports and defineWave are safe without a DOM', async () => {
  const { defineWave, IhuiWave } = await import('../ihui-wave.js');
  expect(typeof IhuiWave).toBe('function');
  expect(() => defineWave()).not.toThrow();
});
