import { expect, test } from 'vitest';
import { escAttr, escText } from './picture.js';

// Page text goes into an SVG document: it must never become markup.
test('text is escaped', () => {
  expect(escText('<script>&')).toBe('&lt;script&gt;&amp;');
  expect(escText(']]></foreignObject>')).toBe(']]&gt;&lt;/foreignObject&gt;');
});
test('control characters that XML forbids are removed', () => {
  expect(escText('a\u0001b\u000bc\u001fd\te\nf')).toBe('abcd\te\nf');
});
test('attribute values are escaped, quotes too', () => {
  expect(escAttr('"x" & <y>')).toBe('&quot;x&quot; &amp; &lt;y&gt;');
});
