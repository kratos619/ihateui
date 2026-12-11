// @vitest-environment node
import { expect, test } from 'vitest';

test('imports and defineBeam are safe without a DOM', async () => {
  const { defineBeam, IhuiBeam } = await import('./beam.js');
  expect(typeof IhuiBeam).toBe('function');
  expect(() => defineBeam()).not.toThrow();
});
