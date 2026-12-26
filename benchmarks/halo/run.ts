// Halo benchmark: headed real Chrome, as for the other components (see PERFORMANCE.md). Run after `pnpm build`: caffeinate -d node benchmarks/halo/run.ts
// (macOS) Keep the display awake: with it asleep a headed Chrome makes no frames, and the runs stop.
// Each look with 1, 8 and 20 elements of 160 px listening at a moving level, all in view, at device pixel ratio 1 and 2: frame intervals,
// and the main-thread time of all elements' own ticks per frame (without the copies at the end of the frame). The GPU's cost shows only in the intervals. Raw numbers go to results/.
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), root = join(here, '../..'), PORT = 4905;
const q = (xs: number[], p: number) => (xs.length ? +[...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(p * xs.length))].toFixed(2) : 0);
const server = spawn('python3', [join(root, 'scripts/serve.py'), String(PORT), root], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 600));
try {
  const chrome = await chromium.launch({ channel: 'chrome', headless: false, args: ['--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'] });
  const errors: string[] = [], runs: Record<string, unknown>[] = [];
  let frame = 0;
  for (const dpr of [1, 2]) {
    const page = await chrome.newPage({ viewport: { width: 1700, height: 1080 }, deviceScaleFactor: dpr });
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    for (const [look, n] of [['none', 0], ...['glass', 'silk', 'mono'].flatMap((l) => [1, 8, 20].map((k) => [l, k]))] as [string, number][]) {
      await page.goto(`http://127.0.0.1:${PORT}/benchmarks/halo/?state=listening&look=${look}&n=${n}`);
      await page.waitForFunction(() => (window as any).ready);
      const got = await page.evaluate(async () => {
        const els = Array.from(document.querySelectorAll('ihui-halo')) as any[];
        let spent = 0;
        for (const el of els) {
          el.level = () => 0.5 + 0.5 * Math.sin(performance.now() / 300);
          const tick = el.tick;
          el.tick = (dt: number) => { const a = performance.now(); tick.call(el, dt); spent += performance.now() - a; };
        }
        await new Promise((r) => setTimeout(r, 700));
        const gaps: number[] = [], js: number[] = [];
        await new Promise<void>((done) => {
          let last = 0, from = 0;
          const f = (t: number) => {
            if (last) (gaps.push(t - last), js.push(spent));
            else from = t;
            spent = 0;
            last = t;
            if (t - from < 2000) requestAnimationFrame(f);
            else done();
          };
          requestAnimationFrame(f);
        });
        const seen = els.filter((el) => el.getBoundingClientRect().bottom <= innerHeight).length;
        return { gaps, js, seen };
      });
      const g = got.gaps;
      if (!n && !frame) frame = q(g, 0.5);
      if (frame > 20) throw new Error(`An empty page takes ${frame} ms a frame, so Chrome is saving energy and nothing here would mean anything. Plug in and run again.`);
      runs.push({ run: n ? `${look} x${n}` : 'empty page', dpr, inView: got.seen, frames: g.length, mean: +(g.reduce((a, b) => a + b, 0) / g.length).toFixed(2), p50: q(g, 0.5), p95: q(g, 0.95), max: q(g, 1), late: g.filter((x) => x > 1.5 * frame).length, jsP50: q(got.js, 0.5), jsP95: q(got.js, 0.95) });
    }
    await page.close();
  }
  const summary = { chrome: chrome.version(), frameMs: frame, errors };
  console.table(runs);
  console.log(summary);
  mkdirSync(join(here, 'results'), { recursive: true });
  writeFileSync(join(here, 'results', `run-${new Date().toISOString().replace(/[:.]/g, '-')}.json`), JSON.stringify({ summary, runs }, null, 2));
  await chrome.close();
} finally {
  server.kill();
}
