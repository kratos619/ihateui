// @vitest-environment node
import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { expect, test } from 'vitest';

test('renders on a server without a DOM', async () => {
  const { Beam } = await import('./index.js');
  const html = await renderToString(createSSRApp({ render: () => h(Beam, { variant: 'trace', class: 'box' }, () => 'Hi') }));
  expect(html).toMatch(/^<ihui-beam [^>]*variant="trace"[^>]*>.*Hi.*<\/ihui-beam>$/);
  expect(html).toContain('class="box"');
});
