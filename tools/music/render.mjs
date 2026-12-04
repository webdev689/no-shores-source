// The page side of measure.mjs: renders a Drowned Vale song offline through the game's own song player (an
// OfflineAudioContext, the player pumped as the game's timer would, its arranger on a seeded die), and measures it:
// its loudness and peak, the share of its energy over the music's partials ceiling, and what its notes cost to
// schedule. Bundled by esbuild into one script and run in headless Chromium.

import { VOICES } from '../../client/src/game/audio/music/voices.ts';
import { MOOD_LEVEL, MOOD_ROLES } from '../../client/src/game/audio/music/directorLaw.ts';
import { Arranger } from '../../client/src/game/audio/music/form.ts';
import { SongPlayer } from '../../client/src/game/audio/music/songPlayer.ts';
import { planOf, synthNote, lowpassInto } from '../../client/src/game/audio/music/synth.ts';
import { valeMusic } from '../../client/src/game/audio/music/vale.ts';
import { KIT, TRACKS } from '../../client/src/game/audio/music/valeParts.ts';
import { INSTRUMENTS } from '../../client/src/game/audio/music/calm.ts';
import { makeSong } from '../../client/src/game/audio/music/score.ts';
import { greenScore } from '../../client/src/game/audio/music/greenScore.ts';
import { wrathScore } from '../../client/src/game/audio/music/wrathScore.ts';
import { noteToHz } from '../../client/src/game/audio/music/fmBank.ts';

const RATE = 48000;

/** A die that throws the same numbers for the same seed (mulberry32). */
function die(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Every Vale song by a name: its fights by encounter, the bosses' phases, the calm pieces. */
function songs() {
  const music = valeMusic();
  const named = {};
  for (const [name, fight] of Object.entries(music.fights)) named[name] = fight.song;
  for (const boss of ['scrivener', 'steward']) {
    music[boss].phases.forEach((song, i) => (named[`${boss}${i + 1}`] = song));
    named[`${boss}Last`] = music[boss].last;
  }
  for (const song of music.calm) named[song.name] = song;
  // Two of the FM bank's own, measured the same way, so the Vale's figures stand beside the figures the music's note
  // gives theirs.
  named['bank-green'] = greenScore().song;
  named['bank-wrath1'] = wrathScore().phases[0];
  return named;
}

/** A 4096-point FFT's share of a channel's energy over `overHz`, frame after whole frame (the first channel's). */
function shareOver(data, overHz) {
  const size = 4096;
  const [real, imag] = [new Float64Array(size), new Float64Array(size)];
  const window = Float64Array.from({ length: size }, (unused, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size));
  const cut = Math.round((overHz / RATE) * size);
  let [high, all] = [0, 0];
  for (let start = 0; start + size <= data.length; start += size) {
    for (let i = 0; i < size; i++) [real[i], imag[i]] = [data[start + i] * window[i], 0];
    for (let i = 1, j = 0; i < size; i++) {
      let bit = size >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (i < j) [real[i], real[j], imag[i], imag[j]] = [real[j], real[i], imag[j], imag[i]];
    }
    for (let length = 2; length <= size; length <<= 1) {
      const angle = (-2 * Math.PI) / length;
      for (let i = 0; i < size; i += length)
        for (let k = 0; k < length / 2; k++) {
          const [cos, sin] = [Math.cos(angle * k), Math.sin(angle * k)];
          const [a, b] = [i + k, i + k + length / 2];
          const [turnReal, turnImag] = [real[b] * cos - imag[b] * sin, real[b] * sin + imag[b] * cos];
          [real[b], imag[b]] = [real[a] - turnReal, imag[a] - turnImag];
          [real[a], imag[a]] = [real[a] + turnReal, imag[a] + turnImag];
        }
    }
    for (let k = 1; k < size / 2; k++) {
      const power = real[k] * real[k] + imag[k] * imag[k];
      all += power;
      if (k >= cut) high += power;
    }
  }
  return all > 0 ? high / all : 0;
}

/** The loudness (RMS, dBFS) and peak (dBFS) of a stereo buffer, from `from` seconds. */
function levels(buffer, from = 0) {
  let [sum, peak, count] = [0, 0, 0];
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const data = buffer.getChannelData(channel);
    for (let i = Math.floor(from * RATE); i < data.length; i++) {
      sum += data[i] * data[i];
      peak = Math.max(peak, Math.abs(data[i]));
      count++;
    }
  }
  const decibels = (value) => 20 * Math.log10(Math.max(value, 1e-10));
  return { rms: decibels(Math.sqrt(sum / Math.max(1, count))), peak: decibels(peak) };
}

/** Interleaved 16-bit samples of a stereo buffer, as base64, for an MP3. */
function pcm(buffer) {
  const [left, right] = [buffer.getChannelData(0), buffer.getChannelData(1)];
  const out = new Int16Array(left.length * 2);
  for (let i = 0; i < left.length; i++) {
    out[2 * i] = Math.max(-32768, Math.min(32767, Math.round(left[i] * 32767)));
    out[2 * i + 1] = Math.max(-32768, Math.min(32767, Math.round(right[i] * 32767)));
  }
  let text = '';
  const bytes = new Uint8Array(out.buffer);
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(text);
}

/** Renders `name` for `seconds` in a mood's layers at its level ('calm': all of them, once through), at the full music
 *  volume. */
async function render(name, seconds, mood, seed = 1, keep = false) {
  const song = songs()[name];
  if (!song) throw new Error(`no song ${name}`);
  // The noise's samples and start offsets come from Math.random in the game; here from a die of the render's own, so
  // a song measured again on unchanged music gives the same figures (to a thousandth of a decibel), whatever was
  // rendered before it.
  Math.random = die(seed + 0x9e3779b9);
  const audio = new OfflineAudioContext(2, Math.ceil(seconds * RATE), RATE);
  let now = 0;
  const player = new SongPlayer(audio, audio.destination, {
    timed: false,
    clock: () => now,
    arranger: new Arranger(die(seed)),
  });
  const roles = mood === 'calm' ? MOOD_ROLES.peak : MOOD_ROLES[mood];
  let [spent, worst, wakes] = [0, 0, 0];
  const slow = [];
  const timed = (work) => {
    const begun = performance.now();
    work();
    const took = performance.now() - begun;
    [spent, worst, wakes] = [spent + took, Math.max(worst, took), wakes + 1];
    if (took > 8) slow.push([Math.round(now * 10) / 10, Math.round(took)]);
  };
  const level = mood === 'calm' ? 1 : MOOD_LEVEL[mood];
  timed(() => player.play(song, 0.06, { roles, level, loop: mood !== 'calm' }));
  // Pumped as the game's timer pumps it, a tenth of a second at a time as the render reaches it, so only the notes
  // of the next quarter second are built at any moment.
  for (let due = 0.1; due < seconds; due += 0.1)
    void audio.suspend(due).then(() => {
      now = due;
      timed(() => player.pump(due));
      return audio.resume();
    });
  const begun = performance.now();
  const buffer = await audio.startRendering();
  const rendered = (performance.now() - begun) / 1000;
  return {
    name,
    mood,
    seconds,
    ...levels(buffer),
    over6k: shareOver(buffer.getChannelData(0), 6000),
    scheduleMs: { perSecond: spent / seconds, worstWake: worst, wakes, slow },
    renderSpeed: seconds / rendered,
    ...(keep && { pcm: pcm(buffer) }),
  };
}

/** One note of each instrument, held a second at a middle pitch (a drum at its kit's): its peak, its share over the
 *  ceiling, and what sounds after its plan says it is silent. */
async function voices() {
  const found = {};
  // The drums' noise from a die of its own, as in render().
  Math.random = die(0x9e3779b9);
  for (const [name, voice] of Object.entries(VOICES)) {
    const drum = ['taiko', 'frame', 'boom', 'metal', 'bowed', 'riser'].includes(name);
    const shapes = { taiko: [58, 0.002, 0.6], frame: [96, 0.002, 0.3], boom: [38, 0.002, 1.4] };
    Object.assign(shapes, { metal: [3200, 0.002, 0.1], bowed: [2400, 2.4, 0.1], riser: [2600, 1.6, 0.1] });
    const [pitch, attack, decay] = drum ? shapes[name] : [noteToHz(name === 'bass' ? 38 : 57), 0, 0];
    const struck = {
      hz: pitch,
      when: 0.05,
      held: drum ? attack + decay : 1,
      amp: 1,
      ...(drum && { drum: { attack, decay } }),
    };
    const plan = planOf(voice, pitch, struck.held, struck.drum);
    const seconds = plan.end + 1;
    const audio = new OfflineAudioContext(1, Math.ceil(seconds * RATE), RATE);
    const into = lowpassInto(audio, audio.destination);
    // Each note into a gain of its own, so the note's end lets go of that, never the shared lowpass.
    synthNote(audio, voice, struck, (gain) => gain.connect(audio.createGain()).connect(into) && gain);
    const buffer = await audio.startRendering();
    const data = buffer.getChannelData(0);
    let after = 0;
    for (let i = Math.ceil((0.05 + plan.end + 0.03) * RATE); i < data.length; i++)
      after = Math.max(after, Math.abs(data[i]));
    found[name] = {
      ...levels(buffer),
      end: plan.end,
      afterEnd: 20 * Math.log10(Math.max(after, 1e-10)),
      over6k: shareOver(data, 6000),
    };
  }
  return found;
}

/** What each instrument costs: 64 notes of it, eight sounding at once, rendered offline; answers the render's
 *  milliseconds for each second of a note sounding. */
async function costs(only = Object.keys(VOICES)) {
  const found = {};
  for (const name of only) {
    const voice = VOICES[name];
    const audio = new OfflineAudioContext(2, 9 * RATE, RATE);
    const into = lowpassInto(audio, audio.destination);
    let sounding = 0;
    for (let i = 0; i < 64; i++) {
      const struck = { hz: noteToHz(45 + (i % 12)), when: i * 0.125, held: 1, amp: 0.6 };
      const plan = planOf(voice, struck.hz, 1);
      sounding += plan.end;
      // Built a quarter second ahead of it, as the player builds it.
      const build = () =>
        synthNote(audio, voice, struck, (gain) => gain.connect(audio.createGain()).connect(into) && gain);
      if (i < 2) build();
      else void audio.suspend(struck.when - 0.25).then(() => (build(), audio.resume()));
    }
    const begun = performance.now();
    await audio.startRendering();
    found[name] = (performance.now() - begun) / sounding;
  }
  return found;
}

/** Each instrument's loudness against the FM voice its track was written and balanced for: one note of each Vale
 *  track (and each drum) at the middle of its range, rendered through the song player both ways; answers the
 *  decibels the instrument sits over its FM voice. */
async function match() {
  const middles = { bass: 'D2', organ: 'D3', drone: 'D2', bells: 'D4', glass: 'A4', water: 'D3', ostinato: 'D2' };
  Object.assign(middles, { timpani: 'D2', choir: 'D3', cello: 'D3', horn: 'D3', high: 'D4' });
  const calm = { bowl: ['pad', 'D3'], piano: ['piano', 'D3'], harp: ['harp', 'D3'] };
  const heard = async (track, pitch, drum) => {
    const song = makeSong(
      {
        name: 'match',
        bpm: 60,
        bars: 1,
        tracks: { one: track },
        kit: drum ? { ...KIT, synths: drum.synth ? KIT.synths : {} } : { volume: 100, role: 'combat', keys: {} },
      },
      (w) => (drum ? w.hit(drum.name, 0, 0, 100) : w.note('one', 0, 0, 1.5, pitch, 100)),
    );
    const audio = new OfflineAudioContext(2, 3 * RATE, RATE);
    const player = new SongPlayer(audio, audio.destination, { timed: false, clock: () => 0 });
    player.play(song, 0.01, { loop: false });
    return levels(await audio.startRendering()).rms;
  };
  const found = {};
  for (const [name, pitch] of Object.entries(middles)) {
    const { synth, ...plain } = TRACKS[name];
    found[synth] = (await heard(TRACKS[name], pitch)) - (await heard(plain, pitch));
  }
  for (const [synth, [name, pitch]] of Object.entries(calm)) {
    const plain = INSTRUMENTS[name];
    found[synth] = (await heard({ ...plain, synth }, pitch)) - (await heard(plain, pitch));
  }
  const silent = { program: 0, volume: 0, pan: 64, role: 'bed' };
  for (const [name, synth] of Object.entries(KIT.synths))
    found[`${synth}:${name}`] =
      (await heard(silent, 'C4', { name, synth: true })) - (await heard(silent, 'C4', { name, synth: false }));
  return found;
}

Object.assign(globalThis, { render, voices, costs, match, songNames: () => Object.keys(songs()) });
