// @vitest-environment happy-dom
import { expect, test } from 'vitest';
import { defineBeam, type IhuiBeam } from './beam.js';

// Frameworks (and template clones) can set properties before the element upgrades.
test('properties set before upgrade are applied after defineBeam', () => {
  const el = document.createElement('ihui-beam') as IhuiBeam;
  el.variant = 'pulse';
  el.state = 'working';
  el.palette = 'aurora';
  el.drift = true;
  document.body.append(el);
  defineBeam();
  expect(el.getAttribute('variant')).toBe('pulse');
  expect(el.getAttribute('state')).toBe('working');
  expect(el.getAttribute('palette')).toBe('aurora');
  expect(el.hasAttribute('drift')).toBe(true);
  expect(Object.prototype.hasOwnProperty.call(el, 'variant')).toBe(false);
  el.variant = 'glow';
  expect(el.getAttribute('variant')).toBe('glow');
});
