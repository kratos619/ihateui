// Reads a sound stream the app already has. It never asks for the microphone, never plays or keeps the sound,
// and never stops a track.
import { BANDS, clamp } from './options.js';

export interface Tap {
  /** Fills the bands, 0 to 1 each, and returns the loudness, 0 to 1. */
  read(bands: Float32Array): number;
  stop(): void;
}

/** -52 dB is silence, -14 dB is full. */
export function loudness(samples: Float32Array): number {
  let sum = 0;
  for (let i = 0; i < samples.length; i++) sum += samples[i] * samples[i];
  return clamp((20 * Math.log10(Math.sqrt(sum / samples.length) + 1e-6) + 52) / 38);
}

// One context for the page. Browsers hold it back until the person has pressed something, so while anyone listens a press wakes it.
let ctx: AudioContext | undefined, users = 0;
const wake = (): void => {
  if (ctx && ctx.state !== 'running') ctx.resume().catch(() => {});
};
const PRESS = ['pointerdown', 'keydown'];

export function listen(stream: MediaStream): Tap {
  const Context: typeof AudioContext | undefined = typeof AudioContext === 'undefined' ? undefined : AudioContext;
  if (!Context) return { read: () => 0, stop() {} };
  const audio = ctx || (ctx = new Context());
  if (!users++) for (const type of PRESS) document.addEventListener(type, wake, true);
  wake();
  const meter = audio.createAnalyser();
  meter.fftSize = 1024;
  meter.smoothingTimeConstant = 0.55;
  meter.minDecibels = -92;
  meter.maxDecibels = -22;
  const samples = new Float32Array(1024), tones = new Uint8Array(512), hz = audio.sampleRate / 1024;
  // eight bands spaced like hearing, 90 Hz to 7 kHz
  const cut = Array.from({ length: BANDS + 1 }, (_, i) => clamp(Math.round((90 * Math.pow(7000 / 90, i / BANDS)) / hz), 1, 511));
  let source: MediaStreamAudioSourceNode | undefined, heard: MediaStreamTrack | undefined, stopped = false;
  const drop = (): void => {
    if (source) source.disconnect();
    source = undefined;
  };
  return {
    read(bands) {
      // asked on every read: a track added or swapped by script fires no event
      const track = stream.getAudioTracks().filter((t) => t.readyState === 'live')[0];
      if (track !== heard) {
        drop();
        heard = track;
        // Firefox throws when the track and the context run at different rates; that track then stays silent
        if (track) {
          try {
            source = audio.createMediaStreamSource(new MediaStream([track]));
            source.connect(meter);
          } catch (e) {
            console.warn('ihui-vox: this browser cannot read that sound track.', e);
          }
        }
      }
      if (!source) {
        bands.fill(0);
        return 0;
      }
      meter.getFloatTimeDomainData(samples);
      meter.getByteFrequencyData(tones);
      for (let i = 0; i < BANDS; i++) {
        const from = Math.min(cut[i], 510), to = Math.max(from + 1, cut[i + 1]);
        let sum = 0;
        for (let k = from; k < to; k++) sum += tones[k];
        bands[i] = sum / (to - from) / 255;
      }
      return loudness(samples);
    },
    stop() {
      if (stopped) return;
      stopped = true;
      drop();
      if (--users) return;
      for (const type of PRESS) document.removeEventListener(type, wake, true);
      audio.suspend().catch(() => {});
    },
  };
}
