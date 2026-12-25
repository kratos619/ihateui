// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { BANDS } from './options.js';

// A sound context that records what is wired to what. No sound exists in happy-dom.
let made: FakeContext[];
class FakeContext {
  state = 'running';
  sampleRate = 48000;
  destination = { name: 'speakers' };
  sources: { track: unknown; to: unknown[]; on: boolean }[] = [];
  constructor() { made.push(this); }
  resume = vi.fn(async () => { this.state = 'running'; });
  suspend = vi.fn(async () => { this.state = 'suspended'; });
  createAnalyser() {
    return { fftSize: 0, frequencyBinCount: 512, getFloatTimeDomainData: (a: Float32Array) => a.fill(1), getByteFrequencyData: (a: Uint8Array) => a.fill(255) };
  }
  createMediaStreamSource(s: { getAudioTracks(): unknown[] }) {
    if (!s.getAudioTracks().length) throw new Error('InvalidStateError');
    const rec = { track: s.getAudioTracks()[0], to: [] as unknown[], on: true };
    this.sources.push(rec);
    return { connect: (n: unknown) => rec.to.push(n), disconnect: () => (rec.on = false) };
  }
}
class FakeStream {
  constructor(private tracks: unknown[]) {}
  getAudioTracks() { return this.tracks; }
}
const track = () => ({ readyState: 'live', stop: vi.fn() });
const stream = (...t: unknown[]) => new FakeStream(t) as unknown as MediaStream;
const bands = new Float32Array(BANDS);
let sound: typeof import('./sound.js');

beforeEach(async () => {
  made = [];
  vi.stubGlobal('AudioContext', FakeContext);
  vi.stubGlobal('MediaStream', FakeStream);
  vi.resetModules();
  sound = await import('./sound.js');
});
afterEach(() => vi.unstubAllGlobals());

test('loudness: -52 dB is silence and -14 dB is full', () => {
  const at = (db: number) => sound.loudness(new Float32Array(64).fill(10 ** (db / 20)));
  expect([at(-90), at(-52), at(-33), at(-14), at(0)].map((x) => +x.toFixed(2))).toEqual([0, 0, 0.5, 1, 1]);
});

test('reads the level and eight bands, and is never connected to the speakers', () => {
  const tap = sound.listen(stream(track()));
  expect(tap.read(bands)).toBe(1);
  expect(Array.from(bands)).toEqual(Array(BANDS).fill(1));
  expect(made[0].sources[0].to).not.toContain(made[0].destination);
  tap.stop();
});

test('no sound track: silent and no error, then a track that arrives later is heard (review focus 2)', () => {
  const tracks: unknown[] = [];
  const tap = sound.listen(new FakeStream(tracks) as unknown as MediaStream);
  expect(tap.read(bands)).toBe(0);
  tracks.push(track());
  expect(tap.read(bands)).toBe(1);
  tap.stop();
});

test('a swapped track is followed and the old one let go (review focus 2)', () => {
  const tracks: any[] = [track()];
  const tap = sound.listen(new FakeStream(tracks) as unknown as MediaStream);
  tap.read(bands);
  const next = track();
  tracks[0].readyState = 'ended';
  tracks.push(next);
  tap.read(bands);
  expect(made[0].sources.map((s) => [s.track === next, s.on])).toEqual([[false, false], [true, true]]);
  tap.stop();
});

test('stopping lets go of the stream, never stops its track, and rests the context after the last one', () => {
  const t = track();
  const a = sound.listen(stream(t)), b = sound.listen(stream(t));
  a.read(bands);
  b.read(bands);
  expect(made).toHaveLength(1);
  a.stop();
  expect(made[0].suspend).not.toHaveBeenCalled();
  b.stop();
  b.stop();
  expect(made[0].suspend).toHaveBeenCalledTimes(1);
  expect(made[0].sources.every((s) => !s.on)).toBe(true);
  expect(t.stop).not.toHaveBeenCalled();
});

test('a context the browser holds back starts on the next press or key', () => {
  for (const type of ['pointerdown', 'keydown']) {
    const tap = sound.listen(stream(track()));
    const ctx = made[0];
    ctx.state = 'suspended';
    ctx.resume.mockClear();
    document.dispatchEvent(new Event(type));
    expect(ctx.resume).toHaveBeenCalledTimes(1);
    tap.stop();
    ctx.resume.mockClear();
    document.dispatchEvent(new Event(type));
    expect(ctx.resume).not.toHaveBeenCalled();
  }
});

test('without Web Audio it is silent', async () => {
  vi.stubGlobal('AudioContext', undefined);
  vi.resetModules();
  const tap = (await import('./sound.js')).listen(stream(track()));
  expect(tap.read(bands)).toBe(0);
  tap.stop();
});
