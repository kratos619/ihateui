// T-003 benchmark runner (PERFORMANCE.md protocol). `pnpm bench` (builds first).
// Reference: headed real Chrome with background throttling off. Firefox/WebKit are headless: regression-only.
import { chromium, firefox, webkit, type Browser, type Page } from '@playwright/test';
import { spawn, execSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { brotliCompressSync, gzipSync } from 'node:zlib';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const PORT = 4900, URL = `http://127.0.0.1:${PORT}/benchmarks/beam/`;
const WARM = 1000, MEASURE = 5000;

const pct = (xs: number[], p: number) => [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(p * xs.length))];
const r1 = (x: number) => Math.round(x * 10) / 10;

async function run(page: Page, query: string, cdp: boolean, frameMs: number) {
  await page.goto(URL + '?' + query);
  await page.waitForFunction(() => typeof (window as any).measureFrames === 'function');
  await page.evaluate((ms) => (window as any).measureFrames(ms), WARM);
  const session = cdp ? await page.context().newCDPSession(page) : null;
  const metrics = async () => {
    if (!session) return {} as Record<string, number>;
    const { metrics } = await session.send('Performance.getMetrics');
    return Object.fromEntries(metrics.map((m: { name: string; value: number }) => [m.name, m.value]));
  };
  if (session) await session.send('Performance.enable');
  const before = await metrics();
  const iv: number[] = await page.evaluate((ms) => (window as any).measureFrames(ms), MEASURE);
  const after = await metrics();
  const secs = MEASURE / 1000;
  const row: Record<string, string | number> = {
    run: query || 'baseline',
    frames: iv.length,
    p50: r1(pct(iv, 0.5)),
    p95: r1(pct(iv, 0.95)),
    max: r1(Math.max(...iv)),
    dropped: iv.filter((x) => x > frameMs * 1.5).length,
  };
  if (session) {
    row['taskMs/s'] = r1(((after.TaskDuration - before.TaskDuration) * 1000) / secs);
    row['styleRecalc/s'] = r1((after.RecalcStyleCount - before.RecalcStyleCount) / secs);
    row['layout/s'] = r1((after.LayoutCount - before.LayoutCount) / secs);
    await session.detach();
  }
  return row;
}

async function memory(page: Page) {
  await page.goto(URL);
  const s = await page.context().newCDPSession(page);
  await s.send('Performance.enable');
  const snap = async () => {
    await s.send('HeapProfiler.collectGarbage');
    const { metrics } = await s.send('Performance.getMetrics');
    const m = Object.fromEntries(metrics.map((x: { name: string; value: number }) => [x.name, x.value]));
    return { heapKB: Math.round(m.JSHeapUsedSize / 1024), nodes: m.Nodes, listeners: m.JSEventListeners };
  };
  const start = await snap();
  for (let c = 0; c < 5; c++) {
    await page.evaluate(() => (window as any).add(1000));
    await page.evaluate(() => (window as any).measureFrames(200));
    await page.evaluate(() => (window as any).clear());
  }
  await page.evaluate(() => (window as any).measureFrames(500));
  const end = await snap();
  // After removal nothing should keep running: main-thread work over 2 s, idle page.
  const b = await s.send('Performance.getMetrics');
  await page.evaluate(() => (window as any).measureFrames(2000));
  const a = await s.send('Performance.getMetrics');
  const task = (m: any) => m.metrics.find((x: any) => x.name === 'TaskDuration').value;
  return { start, end, idleTaskMsPerS: r1(((task(a) - task(b)) * 1000) / 2) };
}

const server = spawn('python3', [join(root, 'scripts/serve.py'), String(PORT), root], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 600));
const env: Record<string, unknown> = {
  date: new Date().toISOString(),
  machine: execSync('sysctl -n machdep.cpu.brand_string').toString().trim(),
  macOS: execSync('sw_vers -productVersion').toString().trim(),
  power: execSync('pmset -g batt').toString().split('\n')[0].replace(/^Now drawing from /, '').replace(/'/g, ''),
};
const file = readFileSync(join(root, 'packages/core/dist/ihui.min.js'));
env.size = { raw: file.length, gzip: gzipSync(file, { level: 9 }).length, brotli: brotliCompressSync(file).length };
const results: Record<string, unknown> = { env };

try {
  // Reference: headed real Chrome.
  const chrome: Browser = await chromium.launch({
    channel: 'chrome',
    headless: false,
    args: ['--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'],
  });
  const page = await chrome.newPage({ viewport: { width: 1400, height: 960 } });
  const base = await run(page, '', true, 0);
  const frameMs = Number(base.p50);
  env.chrome = chrome.version();
  env.dpr = await page.evaluate(() => devicePixelRatio);
  env.refreshHz = Math.round(1000 / frameMs);
  const rows = [await run(page, '', true, frameMs)];
  for (const variant of ['glow', 'trace', 'pulse', 'glass', 'halo', 'horizon', 'foil', 'liquid', 'halftone', 'neon'])
    for (const q of ['n=1', 'n=10', 'n=50', 'n=50&drift']) rows.push(await run(page, `${q}&variant=${variant}`, true, frameMs));
  rows.push(await run(page, 'n=50&variant=glow&off', true, frameMs));
  rows.push(await run(page, 'n=50&variant=glow&drift&off', true, frameMs));
  results.chrome = rows;
  results.memory = await memory(page);
  await chrome.close();

  // Other engines, headless: same page, frame intervals only.
  for (const [name, type] of [['firefox', firefox], ['webkit', webkit]] as const) {
    const b = await type.launch();
    const p = await b.newPage({ viewport: { width: 1400, height: 960 } });
    const fb = await run(p, '', false, 0);
    const fms = Number(fb.p50);
    results[name] = {
      version: b.version(),
      rows: [await run(p, '', false, fms), await run(p, 'n=50&variant=glow', false, fms), await run(p, 'n=50&variant=glow&drift', false, fms)],
    };
    await b.close();
  }
} finally {
  server.kill();
}

mkdirSync(join(root, 'benchmark-results'), { recursive: true });
const out = join(root, 'benchmark-results', `beam-${Date.now()}.json`);
writeFileSync(out, JSON.stringify(results, null, 2));
console.log(JSON.stringify(env));
console.table(results.chrome as object[]);
console.log('memory', JSON.stringify(results.memory));
for (const n of ['firefox', 'webkit']) { const r = results[n] as any; console.log(n, r.version); console.table(r.rows); }
console.log('raw results:', out);
