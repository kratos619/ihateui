// Wave benchmark: headed real Chrome, as for Beam and Orb (see PERFORMANCE.md). Run after `pnpm build`: caffeinate -d node benchmarks/wave/run.ts
// (macOS) Keep the display awake: with it asleep a headed Chrome makes no frames, and the runs stop.
// Every type x colour x mode on a dark page: frame pacing and the wave's own main-thread time per frame,
// then the time to picture both views of a 380x420 card and of a 1200x800 view. Raw numbers go to results/.
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), root = join(here, '../..'), PORT = 4902;
const TYPES = ['vertical', 'horizontal', 'center', 'diagonal'];
const COLOURS = ['palette=spectrum', 'palette=aurora', 'palette=ember', 'palette=iris', 'palette=mono', 'tone=success', 'tone=info', 'tone=warning', 'tone=danger'];
/** The wave's state, for a run that did not end. */
const stuck = (page: import('@playwright/test').Page) => page.evaluate(() => { const w = document.querySelector('ihui-wave') as any; return { run: w.run, p: w.p, prepped: w.prepped, stale: w.stale, warming: !!w.warming, broken: w.broken, pics: w.pics.map(Boolean), r: !!w.r }; });
const limit = <T>(work: Promise<T>, ms = 15000) => Promise.race([work, new Promise<never>((_, no) => setTimeout(() => no(new Error('no end after ' + ms + ' ms')), ms))]);
const q = (xs: number[], p: number) => +[...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(p * xs.length))].toFixed(2);
const server = spawn('python3', [join(root, 'scripts/serve.py'), String(PORT), root], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 600));
try {
  const chrome = await chromium.launch({ channel: 'chrome', headless: false, args: ['--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'] });
  const page = await chrome.newPage({ viewport: { width: 1400, height: 960 } });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  const open = async (query: string) => {
    await page.goto(`http://127.0.0.1:${PORT}/benchmarks/wave/?${query}`);
    await page.waitForFunction(() => (window as any).ready);
    await page.waitForTimeout(700); // the pictures warm while idle, as after a hover
  };
  await open('n=0');
  const idle: number[] = await page.evaluate(() => new Promise((done) => {
    const t: number[] = [];
    const f = (s: number) => (t.push(s), t.length < 120 ? requestAnimationFrame(f) : done(t.slice(1).map((x, i) => x - t[i])));
    requestAnimationFrame(f);
  }));
  const frame = q(idle, 0.5);
  const gpu = await page.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2')!, x = g.getExtension('WEBGL_debug_renderer_info'); return x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : '?'; });
  const runs: Record<string, unknown>[] = [];
  for (const mode of ['card', 'button']) for (const type of TYPES) for (const colour of COLOURS) {
    await open(`mode=${mode}&type=${type}&${colour}`);
    // The frame clock runs 20 frames first: its first gap after idle is the browser waking up, not the wave.
    await page.evaluate(() => {
      const w = document.querySelector('ihui-wave') as any, m = { s: [] as number[], ticks: [] as number[], on: true, done: false }, tick = w.tick;
      w.tick = () => { const a = performance.now(); tick(); m.ticks.push(performance.now() - a); };
      const loop = (t: number) => { m.s.push(t); if (m.on) requestAnimationFrame(loop); };
      requestAnimationFrame(loop);
      w.addEventListener('ihui-wave-end', () => { m.on = false; m.done = true; }, { once: true });
      (window as any).m = m;
    });
    await page.waitForFunction(() => (window as any).m.s.length >= 20);
    const from: number = await page.evaluate(() => (window as any).m.s.length);
    const go = (await page.locator('.go').boundingBox())!;
    await page.mouse.click(go.x + go.width * 0.3, go.y + go.height / 2);
    console.error(mode, type, colour);
    try {
      await page.waitForFunction(() => (window as any).m.done, null, { timeout: 15000 });
    } catch (e) {
      throw new Error(`${mode} ${type} ${colour}: ${(e as Error).message} ${JSON.stringify(await stuck(page))}`);
    }
    const got: { s: number[]; ticks: number[] } = await page.evaluate(() => (window as any).m);
    const stamps = got.s.slice(from - 1), ticks = got.ticks;
    const gaps = stamps.slice(1).map((s, i) => s - stamps[i]);
    runs.push({ run: `${mode} ${type} ${colour.split('=')[1]}`, ms: Math.round(stamps[stamps.length - 1] - stamps[0]), frames: gaps.length, p50: q(gaps, 0.5), p95: q(gaps, 0.95), max: q(gaps, 1), late: gaps.filter((g) => g > 1.5 * frame).length, lateAt: gaps.map((g, i) => (g > 1.5 * frame ? +(i / gaps.length).toFixed(2) : -1)).filter((x) => x >= 0).join(' '), tickP95: q(ticks, 0.95), tickMax: q(ticks, 1) });
  }
  const pictures: Record<string, number> = {};
  for (const size of ['380x420', '1200x800']) {
    await open(`size=${size}`);
    console.error('pictures', size);
    const ms: number[] = await limit(page.evaluate(async () => {
      const w = document.querySelector('ihui-wave') as any, out: number[] = [];
      for (let i = 0; i < 7; i++) {
        // New text each time: the same picture again would come from the browser's image cache.
        w.querySelectorAll('h2').forEach((h: Element) => (h.textContent = 'Run ' + i));
        w.stale = [true, true];
        const t0 = performance.now();
        await w.refresh();
        out.push(performance.now() - t0);
      }
      return out;
    }), 60000);
    pictures[size + ' first'] = +ms[0].toFixed(1);
    pictures[size + ' median'] = q(ms.slice(1), 0.5);
  }
  const worst = (k: string) => Math.max(...runs.map((r) => r[k] as number));
  const summary = { chrome: chrome.version(), gpu, dpr: await page.evaluate(() => devicePixelRatio), frameMs: frame, runs: runs.length, p50Max: worst('p50'), p95Max: worst('p95'), maxGap: worst('max'), lateTotal: runs.reduce((s, r) => s + (r.late as number), 0), tickP95Max: worst('tickP95'), tickMax: worst('tickMax'), picturesBothViewsMs: pictures, errors };
  console.table(runs);
  console.log(summary);
  mkdirSync(join(here, 'results'), { recursive: true });
  writeFileSync(join(here, 'results', `run-${new Date().toISOString().replace(/[:.]/g, '-')}.json`), JSON.stringify({ summary, runs }, null, 2));
  await chrome.close();
} finally {
  server.kill();
}
