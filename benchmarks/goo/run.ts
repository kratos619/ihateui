// Goo benchmark: headed real Chrome, as for Beam, Orb and Wave (see PERFORMANCE.md). Run after `pnpm build`: caffeinate -d node benchmarks/goo/run.ts
// (macOS) Keep the display awake: with it asleep a headed Chrome makes no frames, and the runs stop.
// Each type and look opening and closing, the Slide looks hopping across four tabs, and 20 elements moving at once, on a dark page:
// frame intervals and the element's own main-thread time per frame. The filter's paint cost shows only in the frame intervals. Raw numbers go to results/.
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), root = join(here, '../..'), PORT = 4903;
const RUNS: [string, string][] = [
  ...['arc', 'corner', 'right', 'left', 'up', 'down'].map((l): [string, string] => [`split ${l}`, `type=split&look=${l}`]),
  ...['center', 'left'].map((l): [string, string] => [`grow ${l}`, `type=grow&look=${l}`]),
  ...['pill', 'bar', 'dot'].map((l): [string, string] => [`slide ${l}`, `type=slide&look=${l}&badge=none`]),
  ['split x20', 'type=split&n=20'],
  ['slide bar x20', 'type=slide&look=bar&n=20&badge=none'],
];
const q = (xs: number[], p: number) => (xs.length ? +[...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(p * xs.length))].toFixed(2) : 0);
const server = spawn('python3', [join(root, 'scripts/serve.py'), String(PORT), root], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 600));
try {
  const chrome = await chromium.launch({ channel: 'chrome', headless: false, args: ['--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'] });
  const page = await chrome.newPage({ viewport: { width: 1400, height: 960 } });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  const open = async (query: string) => {
    await page.goto(`http://127.0.0.1:${PORT}/benchmarks/goo/?${query}`);
    await page.waitForFunction(() => (window as any).ready);
    await page.waitForTimeout(500);
  };
  await open('type=split&n=0');
  const idle: number[] = await page.evaluate(() => new Promise((done) => {
    const t: number[] = [];
    const f = (s: number) => (t.push(s), t.length < 120 ? requestAnimationFrame(f) : done(t.slice(1).map((x, i) => x - t[i])));
    requestAnimationFrame(f);
  }));
  const frame = q(idle, 0.5);
  const runs: Record<string, unknown>[] = [];
  for (const [name, query] of RUNS) {
    await open(query);
    console.error(name);
    const got: { gaps: number[]; ticks: number[]; ms: number } = await page.evaluate(async () => {
      const els = Array.from(document.querySelectorAll('ihui-goo')) as any[];
      const ticks: number[] = [];
      for (const el of els) {
        const tick = el.tick;
        el.tick = (t: number) => { const a = performance.now(); tick(t); ticks.push(performance.now() - a); };
      }
      const stamps: number[] = [];
      let on = true;
      const loop = (t: number) => { stamps.push(t); if (on) requestAnimationFrame(loop); };
      requestAnimationFrame(loop);
      const settle = async () => {
        await new Promise((r) => requestAnimationFrame(r));
        while (els.some((g) => g.raf)) await new Promise((r) => requestAnimationFrame(r));
      };
      for (let k = 0; k < 20; k++) await new Promise((r) => requestAnimationFrame(r)); // the first gap after idle is the browser waking up
      const from = stamps.length;
      const t0 = performance.now();
      const type = els[0].type;
      for (let cycle = 0; cycle < 3; cycle++) {
        if (type === 'slide') {
          for (const i of [1, 2, 3, 0]) {
            for (const g of els) g.querySelectorAll('[role=tab]')[i].click();
            await settle();
          }
        } else {
          for (let n = 0; n < 2; n++) {
            for (const g of els) g.querySelector(type === 'split' ? '[data-goo=trigger]' : '[data-goo=pill]').click();
            await settle();
          }
        }
      }
      on = false;
      const s = stamps.slice(from - 1);
      return { gaps: s.slice(1).map((x, i) => x - s[i]), ticks, ms: performance.now() - t0 };
    });
    const g = got.gaps;
    // a frame in which many elements tick: their time adds up, so sum the ticks of each frame for the x20 runs
    runs.push({ run: name, ms: Math.round(got.ms), frames: g.length, p50: q(g, 0.5), p95: q(g, 0.95), max: q(g, 1), late: g.filter((x) => x > 1.5 * frame).length, tickP95: q(got.ticks, 0.95), tickMax: q(got.ticks, 1) });
  }
  const worst = (k: string) => Math.max(...runs.map((r) => r[k] as number));
  const summary = { chrome: chrome.version(), dpr: await page.evaluate(() => devicePixelRatio), frameMs: frame, runs: runs.length, p95Max: worst('p95'), maxGap: worst('max'), lateTotal: runs.reduce((s, r) => s + (r.late as number), 0), tickP95Max: worst('tickP95'), tickMax: worst('tickMax'), errors };
  console.table(runs);
  console.log(summary);
  mkdirSync(join(here, 'results'), { recursive: true });
  writeFileSync(join(here, 'results', `run-${new Date().toISOString().replace(/[:.]/g, '-')}.json`), JSON.stringify({ summary, runs }, null, 2));
  await chrome.close();
} finally {
  server.kill();
}
