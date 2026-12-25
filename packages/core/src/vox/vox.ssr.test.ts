// @vitest-environment node
import { expect, test } from 'vitest';

test('imports and defineVox are safe without a DOM', async () => {
  const { defineVox, IhuiVox } = await import('../ihui-vox.js');
  expect(typeof IhuiVox).toBe('function');
  expect(() => defineVox()).not.toThrow();
});
