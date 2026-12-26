// @vitest-environment node
import { expect, test } from 'vitest';

test('imports and defineHalo are safe without a DOM', async () => {
  const { defineHalo, IhuiHalo } = await import('../ihui-halo.js');
  expect(typeof IhuiHalo).toBe('function');
  expect(() => defineHalo()).not.toThrow();
});
