// Orb benchmark: headed real Chrome, as for Beam (see PERFORMANCE.md). Run after `pnpm build`: node benchmarks/orb/run.ts
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..'), PORT = 4901, MEASURE = 5000;
const server = spawn('python3', [join(root, 'scripts/serve.py'), String(PORT), root], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 600));
const rows: Record<string, unknown>[] = [];
try {
  const chrome = await chromium.launch({ channel: 'chrome', headless: false, args: ['--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'] });
  const page = await chrome.newPage({ viewport: { width: 1400, height: 960 } });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Performance.enable');
  const task = async () => (await cdp.send('Performance.getMetrics')).metrics.find((m) => m.name === 'TaskDuration')!.value;
  const run = async (query: string) => {
    await page.goto(`http://127.0.0.1:${PORT}/benchmarks/orb/?${query}`);
    await page.waitForFunction(() => 'measureFrames' in window);
    await page.evaluate(() => (window as any).measureFrames(1500));
    const before = await task();
    const iv: number[] = await page.evaluate((ms) => (window as any).measureFrames(ms), MEASURE);
    const after = await task(), sorted = [...iv].sort((a, b) => a - b), p50 = sorted[iv.length >> 1];
    rows.push({ query, fps: Math.round((iv.length / MEASURE) * 1000), p50: +p50.toFixed(1), max: +sorted[iv.length - 1].toFixed(1), late: iv.filter((x) => x > 12.5).length, frames: iv.length, 'taskMs/s': Math.round(((after - before) * 1000) / (MEASURE / 1000)) });
  };
  for (const q of ['n=0', 'n=1&state=thinking', 'n=1&state=solving', 'n=1&size=280&state=solving', 'n=10', 'n=50', 'n=1&variant=meridian&state=thinking', 'n=10&variant=meridian', 'n=50&variant=meridian', 'n=100', 'n=100&variant=meridian', 'n=50&off']) await run(q);
  // Nothing may stay behind after orbs are removed.
  await page.goto(`http://127.0.0.1:${PORT}/benchmarks/orb/?n=0`);
  const snap = async () => { await cdp.send('HeapProfiler.collectGarbage'); const m = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value])); return { heapKB: Math.round(m.JSHeapUsedSize / 1024), nodes: m.Nodes, listeners: m.JSEventListeners }; };
  const start = await snap();
  for (let c = 0; c < 5; c++) await page.evaluate(async () => { (window as any).add(200); await (window as any).measureFrames(300); (window as any).clear(); });
  await page.evaluate(() => (window as any).measureFrames(800));
  console.log(chrome.version(), 'dpr', await page.evaluate(() => devicePixelRatio));
  console.table(rows);
  console.log('memory before and after 5 x 200 orbs', start, await snap());
  await chrome.close();
} finally { server.kill(); }
