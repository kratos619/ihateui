// @vitest-environment happy-dom
// Browsers without constructable stylesheets (e.g. Safari < 16.4) get the same CSS as a <style> element.
import { expect, test, vi } from 'vitest';

test('falls back to one <style> element when CSSStyleSheet cannot be constructed', async () => {
  vi.stubGlobal('CSSStyleSheet', class {
    constructor() {
      throw new TypeError('Illegal constructor');
    }
  });
  const { defineBeam } = await import('./beam.js');
  const { styles } = await import('./styles.js');
  defineBeam();
  const root = document.body.appendChild(document.createElement('ihui-beam')).shadowRoot!;
  const style = root.querySelectorAll('style');
  expect(style).toHaveLength(1);
  expect(style[0].textContent).toBe(styles);
  vi.unstubAllGlobals();
});
