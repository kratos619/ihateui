// @vitest-environment node
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, test, vi } from 'vitest';

test('renders on a server without a DOM and without warnings', async () => {
  const error = vi.spyOn(console, 'error');
  const { Beam } = await import('./index.js');
  const html = renderToString(createElement(Beam, { variant: 'trace', className: 'box' }, 'Hi'));
  expect(html).toMatch(/^<ihui-beam [^>]*variant="trace"[^>]*>Hi<\/ihui-beam>$/);
  expect(html).toContain('class="box"');
  expect(error).not.toHaveBeenCalled();
});
