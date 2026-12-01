// The rod's sounds, made on the game's own synthesiser through the world's volume: the cast's swish, the float landing,
// a nibble's tick, the bite's plunge, the reel's ratchet, the line's strain, the line snapping and the fish landed.
// Which plays when is `fishCues.ts`; each here is a few oscillators and a burst of filtered noise.
import { worldOutput } from '../uiSounds.ts';

/** The rod's sounds. */
export type FishCue = 'cast' | 'plop' | 'nibble' | 'bite' | 'ratchet' | 'strain' | 'snap' | 'landed';

/** A burst of noise through a band filter at `pitch`, `peak` loud, over `length` seconds, `delay` from now. */
function hiss(pitch: number, peak: number, length: number, delay = 0, sweep = 1): void {
  const out = worldOutput();
  if (!out) return;
  const { audio } = out;
  const when = audio.currentTime + 0.005 + delay;
  const samples = Math.max(1, Math.floor(audio.sampleRate * length));
  const buffer = audio.createBuffer(1, samples, audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let index = 0; index < samples; index++) data[index] = Math.random() * 2 - 1;
  const source = audio.createBufferSource();
  source.buffer = buffer;
  const band = audio.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.setValueAtTime(pitch, when);
  band.frequency.exponentialRampToValueAtTime(pitch * sweep, when + length);
  band.Q.value = 1.2;
  const gain = audio.createGain();
  gain.gain.setValueAtTime(0.0001, when);
  gain.gain.exponentialRampToValueAtTime(peak, when + Math.min(0.02, length / 4));
  gain.gain.exponentialRampToValueAtTime(0.0001, when + length);
  source.connect(band).connect(gain).connect(out.out);
  source.start(when);
  source.stop(when + length + 0.02);
}

/** A tone gliding from one pitch to another, `peak` loud, over `length` seconds, `delay` from now. */
function glide(type: OscillatorType, from: number, to: number, peak: number, length: number, delay = 0): void {
  const out = worldOutput();
  if (!out) return;
  const { audio } = out;
  const when = audio.currentTime + 0.005 + delay;
  const voice = audio.createOscillator();
  voice.type = type;
  voice.frequency.setValueAtTime(from, when);
  voice.frequency.exponentialRampToValueAtTime(to, when + length);
  const gain = audio.createGain();
  gain.gain.setValueAtTime(0.0001, when);
  gain.gain.exponentialRampToValueAtTime(peak, when + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, when + length);
  voice.connect(gain).connect(out.out);
  voice.start(when);
  voice.stop(when + length + 0.02);
}

/** Plays one of the rod's sounds; `strain` (0 to 1) pitches the line's creak. */
export function playFish(cue: FishCue, strain = 0): void {
  switch (cue) {
    case 'cast':
      hiss(2400, 0.18, 0.32, 0, 0.35);
      return;
    case 'plop':
      glide('sine', 420, 140, 0.22, 0.12);
      hiss(900, 0.12, 0.18, 0.02, 0.6);
      return;
    case 'nibble':
      glide('sine', 300, 220, 0.12, 0.06);
      return;
    case 'bite':
      glide('sine', 380, 90, 0.3, 0.22);
      hiss(700, 0.2, 0.3, 0, 0.5);
      return;
    case 'ratchet':
      glide('square', 2200, 1900, 0.035, 0.018);
      return;
    case 'strain':
      glide('sawtooth', 180 + 260 * strain, 200 + 300 * strain, 0.05 + 0.05 * strain, 0.16);
      return;
    case 'snap':
      glide('square', 1800, 260, 0.2, 0.08);
      hiss(3000, 0.16, 0.12, 0, 0.3);
      return;
    case 'landed':
      hiss(1200, 0.22, 0.4, 0, 0.5);
      glide('triangle', 520, 780, 0.12, 0.25, 0.12);
  }
}
