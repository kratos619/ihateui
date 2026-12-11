// @vitest-environment happy-dom
import { expect, test } from 'vitest';
import { define } from './define.js';

test('registers once and ignores repeat calls', () => {
  class A extends HTMLElement {}
  class B extends HTMLElement {}
  define('ihui-test', A);
  define('ihui-test', B);
  expect(customElements.get('ihui-test')).toBe(A);
});
