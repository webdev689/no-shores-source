// The voice bank's own instruments, synthesised as the game runs, for what two operators of FM cannot make: a
// choir's breath and vowels, an organ's ranks, a bell's inharmonic partials, a skin's body, a bowed rod's wobble.
// One engine builds every one from a few shared parts (a band-limited harmonic tone, partials of its own, bands of
// noise, a channel's body of resonances, and the pitch, loudness and brightness moving over the note), each
// instrument only the data of which parts it uses (voices.ts), so the music's laws are held once, here, for all.

import { type Sounding, noiseOf } from './drumVoice.ts';
import { RINGING_HZ, RINGING_S } from './fmBank.ts';

/** The highest a note's partials reach, hertz: a harmonic or partial over it is never built. */
export const PARTIALS_HZ = 6000;
/** Each synthesised voice's lowpass: two in a row (24 dB an octave) a little under PARTIALS_HZ, flat below it, so 8 kHz
 *  is some 15 dB down. */
export const LOWPASS_HZ = 5600;
/** A lowpass's Q for a Butterworth (flat, no peak at its corner): Web Audio reads a lowpass's Q in decibels. */
export const BUTTERWORTH_DB = -3.0103;
/** A gain's silence: -80 dB, where an exponential fade ends. */
const SILENT = 0.0001;
/** How many harmonics a tone's wave may hold, the most under the ceiling of these: a few sizes, so a page makes few
 *  waves, each once; past the 64th, a falling slope leaves nothing to hear. */
const WAVE_SIZES = [1, 2, 3, 4, 5, 6, 8, 10, 12, 16, 20, 24, 32, 40, 48, 64];

/** A loudness envelope: seconds, the sustain a share of the peak. A sustain of 0 is struck: the note dies over its
 *  decay whether held or not, its release only cutting it short. */
export interface Envelope {
  readonly attack: number;
  readonly decay: number;
  readonly sustain: number;
  readonly release: number;
}

/** A harmonic tone: harmonic n at n^-tilt, the even ones `even` of that (a hollow tone's few), or written out from
 *  the first (`harmonics`) and falling by the slope past them. Its loudest moment is the voice's whole gain. */
export interface Tone {
  readonly tilt?: number;
  readonly even?: number;
  readonly harmonics?: readonly number[];
}

/** A partial of its own: `ratio` times the note, at `gain`, ringing `ring` seconds to silence (held as the note is
 *  where none), with a twin `beat` hertz over it where it warbles. */
export interface Partial {
  readonly ratio: number;
  readonly gain: number;
  readonly ring?: number;
  readonly beat?: number;
}

/** A band of noise about `hz` (times the note's pitch where it `follow`s it), `q` its narrowness, at `gain`: rising
 *  over `attack` and gone over `decay`, or, `held`, lasting as the note does (a breath, a bow's hair). */
export interface Noise {
  readonly hz: number;
  readonly q: number;
  readonly gain: number;
  readonly attack: number;
  readonly decay: number;
  readonly held?: boolean;
  readonly follow?: boolean;
}

/** A resonance of a body: a band about `hz`, `q` narrow, at `gain`; swaying to `to` and back where it moves (a
 *  vowel's formant). */
export interface Band {
  readonly hz: number;
  readonly q: number;
  readonly gain: number;
  readonly to?: number;
}

/** What a channel's notes all sound through: `dry` of them straight on, and its resonances in parallel, swaying
 *  over `sway` seconds there and back where they move. */
export interface Body {
  readonly dry: number;
  readonly bands: readonly Band[];
  readonly sway?: number;
}

/** An instrument of the engine's: its envelope and loudness, the parts it is made of, and how its pitch, loudness and
 *  brightness move. `glide`, the pitch from `from` times the note to `to` times it over `seconds`; `bright`, a
 *  lowpass from `from` times the note's pitch to `to` times it over `seconds`, never under `floor` hertz, opened
 *  further the louder the note; `copies`, a unison `cents` apart either side, laid `spread` either side of the track's
 *  place. */
export interface SynthVoice {
  readonly envelope: Envelope;
  readonly gain: number;
  readonly tone?: Tone;
  readonly partials?: readonly Partial[];
  readonly noise?: readonly Noise[];
  readonly copies?: { readonly count: number; readonly cents: number; readonly spread: number };
  readonly vibrato?: { readonly rate: number; readonly cents: number; readonly delay: number };
  readonly tremolo?: { readonly rate: number; readonly depth: number };
  readonly glide?: { readonly from: number; readonly to: number; readonly seconds: number };
  readonly bright?: { readonly from: number; readonly to: number; readonly seconds: number; readonly floor: number };
  readonly body?: Body;
}

/** One note asked of a voice: its pitch, when, how long it is held and how loud (its velocity's gain); a drum's,
 *  shaped as its kit drum is, rising over its `attack` and dying over its `decay`. */
export interface Struck {
  readonly hz: number;
  readonly when: number;
  readonly held: number;
  readonly amp: number;
  readonly drum?: { readonly attack: number; readonly decay: number };
}

/** A note as it will sound, seconds from its start: the envelope it plays, where its release begins and where it is
 *  silent; its tone's harmonics' loudness (from the first); and its own partials, each at its pitch with its ring. */
export interface Plan {
  readonly envelope: Envelope;
  readonly releaseAt: number;
  readonly end: number;
  readonly harmonics: readonly number[];
  readonly partials: readonly {
    readonly hz: number;
    readonly gain: number;
    readonly ring?: number;
    readonly beat?: number;
  }[];
}

/** How far over the note its highest moment reaches: its glide's top, its vibrato's and its copies' cents. */
function reachOf(voice: SynthVoice): number {
  const glide = Math.max(1, voice.glide?.from ?? 1, voice.glide?.to ?? 1);
  return glide * 2 ** (((voice.vibrato?.cents ?? 0) + (voice.copies?.cents ?? 0)) / 1200);
}

/** A tone's harmonic `n`'s loudness. */
function harmonicOf(tone: Tone, n: number): number {
  const written = tone.harmonics?.[n - 1];
  if (written !== undefined) return written;
  const last = tone.harmonics?.length ?? 0;
  const from = last > 0 ? (tone.harmonics?.[last - 1] ?? 0) * last ** (tone.tilt ?? 1) : 1;
  return (from * (n % 2 === 0 ? (tone.even ?? 1) : 1)) / n ** (tone.tilt ?? 1);
}

/** How a note of `voice` at `pitch` hertz, held `held` seconds, will sound (a drum's shaped by its kit drum). */
export function planOf(voice: SynthVoice, pitch: number, held: number, drum?: Struck['drum']): Plan {
  const envelope = drum ? { ...voice.envelope, attack: drum.attack, decay: drum.decay, sustain: 0 } : voice.envelope;
  const decayEnd = envelope.attack + envelope.decay;
  const struck = envelope.sustain <= 0;
  const releaseAt = struck ? Math.min(decayEnd, Math.max(envelope.attack, held)) : Math.max(decayEnd, held);
  const end = struck ? Math.min(decayEnd, releaseAt + envelope.release) : releaseAt + envelope.release;
  const top = pitch * reachOf(voice);
  const fits = Math.floor(PARTIALS_HZ / top);
  // A note too high for even its first harmonic under the ceiling plays no tone, nor one so high it would be a lone
  // pure tone over the whine's line held past a tenth of a second.
  const whines = fits < 2 && top > RINGING_HZ && end > RINGING_S;
  const count = voice.tone && !whines ? (WAVE_SIZES.findLast((size) => size <= fits) ?? 0) : 0;
  const harmonics = voice.tone
    ? Array.from({ length: count }, (unused, i) => harmonicOf(voice.tone as Tone, i + 1))
    : [];
  const partials = (voice.partials ?? []).flatMap((partial) => {
    const sounds = pitch * partial.ratio;
    const highest = sounds * reachOf(voice) + (partial.beat ?? 0);
    if (highest > PARTIALS_HZ) return [];
    // A pure tone this high held, at its glide's, vibrato's or twin's highest, is a whine: it dies within a tenth of a
    // second.
    const ring = highest > RINGING_HZ ? Math.min(partial.ring ?? RINGING_S, RINGING_S) : partial.ring;
    return [
      {
        hz: sounds,
        gain: partial.gain,
        ...(ring !== undefined && { ring }),
        ...(partial.beat && { beat: partial.beat }),
      },
    ];
  });
  return { envelope, releaseAt, end, harmonics, partials };
}

const waves = new WeakMap<BaseAudioContext, WeakMap<Tone, Map<number, PeriodicWave>>>();
/** A tone's wave of its first `harmonics.length` harmonics, made once for each count on a context. */
function waveOf(audio: BaseAudioContext, tone: Tone, harmonics: readonly number[]): PeriodicWave {
  let byTone = waves.get(audio);
  if (!byTone) waves.set(audio, (byTone = new WeakMap()));
  let byCount = byTone.get(tone);
  if (!byCount) byTone.set(tone, (byCount = new Map()));
  const made = byCount.get(harmonics.length);
  if (made) return made;
  const imag = new Float32Array(harmonics.length + 1);
  harmonics.forEach((loudness, i) => (imag[i + 1] = loudness));
  const wave = audio.createPeriodicWave(new Float32Array(harmonics.length + 1), imag);
  byCount.set(harmonics.length, wave);
  return wave;
}

const bands = new WeakMap<BaseAudioContext, Map<string, AudioBuffer>>();
/** A second of noise through a bandpass about `centreHz` (to a quarter tone), `narrow` its Q, as a Web Audio bandpass
 *  passes it (its peak at 0 dB), made once for a context: a note plays it with no filter of its own. Filtered twice
 *  round, its second pass kept, so it loops with no seam. */
export function bandOf(audio: BaseAudioContext, centreHz: number, narrow: number): AudioBuffer {
  let made = bands.get(audio);
  if (!made) bands.set(audio, (made = new Map()));
  const centre = Math.min(PARTIALS_HZ, 2 ** (Math.round(Math.log2(centreHz) * 24) / 24));
  const key = `${centre}:${narrow}`;
  const kept = made.get(key);
  if (kept) return kept;
  const noise = noiseOf(audio).getChannelData(0);
  const turn = (2 * Math.PI * Math.min(centre, audio.sampleRate * 0.45)) / audio.sampleRate;
  const alpha = Math.sin(turn) / (2 * narrow);
  const [gainIn, poleOne, poleTwo] = [
    alpha / (1 + alpha),
    (-2 * Math.cos(turn)) / (1 + alpha),
    (1 - alpha) / (1 + alpha),
  ];
  const buffer = audio.createBuffer(1, noise.length, audio.sampleRate);
  const out = buffer.getChannelData(0);
  let [inOne, inTwo, outOne, outTwo] = [0, 0, 0, 0];
  for (let pass = 0; pass < 2; pass++)
    for (let i = 0; i < noise.length; i++) {
      const x = noise[i] ?? 0;
      const y = gainIn * x - gainIn * inTwo - poleOne * outOne - poleTwo * outTwo;
      [inTwo, inOne, outTwo, outOne] = [inOne, x, outOne, y];
      if (pass === 1) out[i] = y;
    }
  made.set(key, buffer);
  return buffer;
}

/** Makes ahead on `audio` the wave and the noise a note of `voice` at `pitch` hertz wants, so the note that first
 *  sounds them builds neither on its frame. */
export function warmNote(audio: BaseAudioContext, voice: SynthVoice, pitch: number): void {
  const { harmonics } = planOf(voice, pitch, 1);
  if (voice.tone && harmonics.length > 0) waveOf(audio, voice.tone, harmonics);
  for (const band of voice.noise ?? [])
    bandOf(audio, Math.min(PARTIALS_HZ, band.follow ? band.hz * pitch : band.hz), band.q);
}

/** A sine at `rate` hertz, `depth` deep, from `when` (rising over `delay` and a little more), into `param`. */
function wobble(
  audio: BaseAudioContext,
  rate: number,
  depth: number,
  when: number,
  delay: number,
): [OscillatorNode, GainNode] {
  const lfo = audio.createOscillator();
  lfo.frequency.value = rate;
  const deep = audio.createGain();
  deep.gain.setValueAtTime(0, when);
  deep.gain.setValueAtTime(0, when + delay);
  deep.gain.linearRampToValueAtTime(depth, when + delay + 0.4);
  lfo.connect(deep);
  return [lfo, deep];
}

/**
 * Plays one note of `voice` into `connect` (its channel's body, lowpass, level and place, set off `offset` of the
 * stereo either side for a spread unison): every part the voice names, under one envelope, built from `planOf`.
 * Answers what is sounding, to be stopped with the song.
 */
export function synthNote(
  audio: BaseAudioContext,
  voice: SynthVoice,
  { hz, when, held, amp, drum }: Struck,
  connect: (gain: AudioNode, offset: number) => AudioNode,
): Sounding {
  const plan = planOf(voice, hz, held, drum);
  const { envelope } = plan;
  const [end, releaseAt] = [when + plan.end, when + plan.releaseAt];
  const copies = voice.copies ?? { count: 1, cents: 0, spread: 0 };
  // A spread unison lays each copy at its own place, evenly either side of the track's.
  const sides =
    copies.spread > 0 && copies.count > 1
      ? Array.from(
          { length: copies.count },
          (unused, i) => -copies.spread + (2 * copies.spread * i) / (copies.count - 1),
        )
      : [0];
  const peak = Math.max(SILENT, (amp * voice.gain) / Math.sqrt(Math.max(1, copies.count)));
  const sources: AudioScheduledSourceNode[] = [];
  const outs: AudioNode[] = [];
  const tuned: AudioParam[] = [];
  const start = (source: AudioScheduledSourceNode, begins = when) => {
    // Noise begins somewhere in its second, so two notes' breaths are never the same.
    if ('buffer' in source) (source as AudioBufferSourceNode).start(begins, Math.random() * 0.9);
    else source.start(begins);
    source.stop(end + 0.02);
    sources.push(source);
  };
  const inputs = sides.map((offset) => {
    const gain = audio.createGain();
    gain.gain.setValueAtTime(SILENT, when);
    gain.gain.linearRampToValueAtTime(peak, when + envelope.attack);
    if (envelope.sustain > 0) {
      gain.gain.exponentialRampToValueAtTime(peak * envelope.sustain, when + envelope.attack + envelope.decay);
      gain.gain.setValueAtTime(peak * envelope.sustain, releaseAt);
    } else if (releaseAt < end && envelope.decay > 0) {
      // Struck and let go before its decay has run: it dies along its decay until then, and is damped from there.
      const along = Math.min(1, (releaseAt - when - envelope.attack) / envelope.decay);
      gain.gain.exponentialRampToValueAtTime(peak * (SILENT / peak) ** along, releaseAt);
    }
    gain.gain.exponentialRampToValueAtTime(SILENT, end);
    let last: AudioNode = gain;
    if (voice.tremolo) {
      const swell = audio.createGain();
      swell.gain.value = 1 - voice.tremolo.depth;
      const [lfo, deep] = wobble(audio, voice.tremolo.rate, voice.tremolo.depth, when, 0);
      deep.connect(swell.gain);
      start(lfo);
      last = last.connect(swell);
    }
    if (voice.bright) {
      const { from, to, seconds, floor } = voice.bright;
      const open = 0.5 + Math.sqrt(amp) * 0.7;
      const most = audio.sampleRate / 2 - 100;
      const lowpass = audio.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.Q.value = BUTTERWORTH_DB;
      lowpass.frequency.setValueAtTime(Math.min(most, Math.max(floor, hz * from * open)), when);
      lowpass.frequency.exponentialRampToValueAtTime(Math.min(most, Math.max(floor, hz * to * open)), when + seconds);
      last = last.connect(lowpass);
    }
    outs.push(connect(last, offset));
    return gain;
  });
  const into = (nth: number): GainNode => inputs[nth % inputs.length] as GainNode;
  // Partials and noise sound in the middle of a spread unison: into each of its places, as loud in all as in one (the
  // same signal in each adds in phase).
  const share = 1 / inputs.length;
  const centred = (node: AudioNode) => inputs.forEach((input) => node.connect(input));
  const glide = (param: AudioParam, pitch: number) => {
    const moved = voice.glide;
    param.setValueAtTime(pitch * (moved?.from ?? 1), when);
    if (moved) param.exponentialRampToValueAtTime(pitch * moved.to, when + moved.seconds);
  };
  if (voice.tone && plan.harmonics.length > 0) {
    const wave = waveOf(audio, voice.tone, plan.harmonics);
    const cents = copies.count > 1 ? copies.cents : 0;
    for (let copy = 0; copy < copies.count; copy++) {
      const oscillator = audio.createOscillator();
      oscillator.setPeriodicWave(wave);
      glide(oscillator.frequency, hz);
      oscillator.detune.value = copies.count > 1 ? -cents + (2 * cents * copy) / (copies.count - 1) : 0;
      oscillator.connect(into(copy));
      tuned.push(oscillator.detune);
      // Each copy begun a share of a period after the last, so a unison never starts in phase.
      start(oscillator, when + (copy * 0.29) / hz);
    }
  }
  plan.partials.forEach((partial) => {
    const gain = audio.createGain();
    const loud = partial.gain * share;
    gain.gain.setValueAtTime(loud, when);
    if (partial.ring !== undefined) gain.gain.exponentialRampToValueAtTime(loud * SILENT, when + partial.ring);
    centred(gain);
    for (const off of partial.beat ? [0, partial.beat] : [0]) {
      const sine = audio.createOscillator();
      glide(sine.frequency, partial.hz + off);
      sine.connect(gain);
      tuned.push(sine.detune);
      start(sine);
    }
  });
  for (const band of voice.noise ?? []) {
    const noise = audio.createBufferSource();
    noise.buffer = bandOf(audio, Math.min(PARTIALS_HZ, band.follow ? band.hz * hz : band.hz), band.q);
    noise.loop = true;
    const gain = audio.createGain();
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(band.gain * share, when + band.attack);
    if (band.held) gain.gain.setValueAtTime(band.gain * share, end);
    else
      gain.gain.exponentialRampToValueAtTime(
        band.gain * share * SILENT,
        Math.min(end, when + band.attack + band.decay),
      );
    noise.connect(gain);
    centred(gain);
    start(noise);
  }
  if (voice.vibrato && tuned.length > 0) {
    const [lfo, deep] = wobble(audio, voice.vibrato.rate, voice.vibrato.cents, when, voice.vibrato.delay);
    for (const param of tuned) deep.connect(param);
    start(lfo);
  }
  const first = sources[0];
  if (first) first.onended = () => outs.forEach((out) => out.disconnect());
  return { endsAt: end, stop: () => sources.forEach((source) => source.stop()) };
}

/** A channel's body into `into`: answers the node its notes play into, and how to stop its sway with the song. */
export function bodyInto(
  audio: BaseAudioContext,
  body: Body | undefined,
  into: AudioNode,
): { readonly input: AudioNode; stop(): void } {
  if (!body) return { input: into, stop: () => {} };
  const input = audio.createGain();
  const dry = audio.createGain();
  dry.gain.value = body.dry;
  input.connect(dry).connect(into);
  const sway = body.sway && body.bands.some((band) => band.to !== undefined) ? audio.createOscillator() : null;
  if (sway) sway.frequency.value = 1 / (body.sway ?? 1);
  for (const band of body.bands) {
    const filter = audio.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = band.to === undefined ? band.hz : (band.hz + band.to) / 2;
    filter.Q.value = band.q;
    const gain = audio.createGain();
    gain.gain.value = band.gain;
    input.connect(filter).connect(gain).connect(into);
    if (sway && band.to !== undefined) {
      const reach = audio.createGain();
      reach.gain.value = (band.hz - band.to) / 2;
      sway.connect(reach).connect(filter.frequency);
    }
  }
  sway?.start();
  return { input, stop: () => sway?.stop() };
}

/** The synthesised voices' lowpass into `into`: answers the node to play into. */
export function lowpassInto(audio: BaseAudioContext, into: AudioNode): AudioNode {
  const [first, second] = [audio.createBiquadFilter(), audio.createBiquadFilter()];
  for (const filter of [first, second]) {
    filter.type = 'lowpass';
    filter.frequency.value = LOWPASS_HZ;
    filter.Q.value = BUTTERWORTH_DB;
  }
  first.connect(second).connect(into);
  return first;
}
