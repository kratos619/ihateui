// @vitest-environment node
import { expect, test } from 'vitest';

test('imports and defineGoo are safe without a DOM', async () => {
  const { defineGoo, IhuiGoo } = await import('../ihui-goo.js');
  expect(typeof IhuiGoo).toBe('function');
  expect(() => defineGoo()).not.toThrow();
});
