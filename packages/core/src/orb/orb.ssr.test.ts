// @vitest-environment node
import { expect, test } from 'vitest';

test('imports and defineOrb are safe without a DOM', async () => {
  const { defineOrb, IhuiOrb } = await import('./orb.js');
  expect(typeof IhuiOrb).toBe('function');
  expect(() => defineOrb()).not.toThrow();
});
