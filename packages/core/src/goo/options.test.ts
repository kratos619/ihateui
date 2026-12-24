import { expect, test } from 'vitest';
import { glossDefault, indexOf, isOn, lookOf, mixRgb, rangeOf, rgbOf, sigmaOf, typeOf } from './options.js';

test('unknown type and look mean the default', () => {
  expect(typeOf('menu')).toBe('split');
  expect(typeOf('slide')).toBe('slide');
  expect(lookOf('split', 'zigzag')).toBe('arc');
  expect(lookOf('grow', 'up')).toBe('center');
  expect(lookOf('slide', 'bar')).toBe('bar');
  expect(lookOf('slide', null)).toBe('pill');
});

test('a boolean attribute is off only when absent or "false"', () => {
  expect(isOn('false')).toBe(false);
  expect(isOn('')).toBe(true);
  expect(isOn(null)).toBe(false);
});

test('numbers are limited to their range', () => {
  expect(rangeOf('abc', 0.4, 2, 1)).toBe(1);
  expect(rangeOf('9', 0.4, 2, 1)).toBe(2);
  expect(rangeOf('0.1', 0.25, 3, 1)).toBe(0.25);
  expect(rangeOf(null, 0.25, 3, 1)).toBe(1);
});

test('an index is a whole number from 0', () => {
  expect(indexOf('2')).toBe(2);
  expect(indexOf('-1')).toBe(null);
  expect(indexOf('1.5')).toBe(null);
  expect(indexOf(null)).toBe(null);
});

test('blur and gloss follow type and look', () => {
  expect(sigmaOf('slide', 'bar')).toBe(4);
  expect(sigmaOf('slide', 'dot')).toBe(3);
  expect(sigmaOf('slide', 'pill')).toBe(7);
  expect(sigmaOf('split', 'up')).toBe(10);
  expect(sigmaOf('grow', 'center')).toBe(9);
  expect(glossDefault('bar')).toBe(false);
  expect(glossDefault('pill')).toBe(true);
});

test('colours are read and mixed', () => {
  expect(rgbOf('rgb(26, 17, 23)')).toEqual([26, 17, 23]);
  expect(rgbOf('rgba(0, 0, 0, 0)')).toBe(null);
  expect(mixRgb([255, 255, 255], [0, 0, 0], 0.12)).toBe('rgb(31, 31, 31)');
});
