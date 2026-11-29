// The reel's sounds that no recording the owner has picked gives: made here by the ambience's own synthesis (noise
// through the second-order filters, struck partials, a slow die), each a pure function of the sample rate and a seed,
// so a test can measure it. A bed (a room's quiet, a candle, the deep's hum) loops on itself without a seam; a call
// (paper, a quill, dividers, coins, an oar's stroke, a far call) is one sound. Each is levelled as a picked recording
// is (`like` in soundSamples.ts): a bed to MADE_BED_RMS over its whole, a call to MADE_CALL_LOUD over its loudest
// 0.4 s, its peak never past MADE_PEAK.

import { type Random, between, filtered, mixInto, noise, seeded, shaped, struck } from '../audio/ambience/dsp.ts';
import { measureOf } from '../../soundMeasure.ts';

/** A bed's level over its whole and a call's over its loudest 0.4 s: the levels a picked recording is matched to. */
export const MADE_BED_RMS = 0.1;
export const MADE_CALL_LOUD = 0.063;
export const MADE_PEAK = 0.5;
export const CALL_WINDOW_S = 0.4;

export type MadeBed = 'room' | 'candle' | 'hum';
export type MadeCall = 'paper' | 'quill' | 'dividers' | 'coins' | 'oars' | 'farCall';
export type Made = MadeBed | MadeCall;
export const MADE_BEDS: readonly MadeBed[] = ['room', 'candle', 'hum'];
export const MADE_CALLS: readonly MadeCall[] = ['paper', 'quill', 'dividers', 'coins', 'oars', 'farCall'];

/** How long each bed's loop is, seconds: long enough that its grain is never heard coming round. */
const BED_S = 9;

/** `samples` scaled so their whole is `rms`. */
function toRms(samples: Float32Array, rms: number): Float32Array {
  let sum = 0;
  for (const sample of samples) sum += sample * sample;
  const scale = rms / Math.max(1e-9, Math.sqrt(sum / Math.max(1, samples.length)));
  for (let i = 0; i < samples.length; i++) samples[i] = (samples[i] ?? 0) * scale;
  return samples;
}

/** A call scaled to MADE_CALL_LOUD over its loudest window, its peak held under MADE_PEAK. */
function levelCall(samples: Float32Array, rate: number): Float32Array {
  const { peak, loud } = measureOf([samples], rate, CALL_WINDOW_S);
  const scale = Math.min(MADE_CALL_LOUD / Math.max(1e-9, loud), MADE_PEAK / Math.max(1e-9, peak));
  for (let i = 0; i < samples.length; i++) samples[i] = (samples[i] ?? 0) * scale;
  return samples;
}

/** A bed made to loop: its last second laid over its first, crossfaded at equal power, so it has no seam. */
function looped(samples: Float32Array, rate: number): Float32Array {
  const fade = Math.min(Math.round(rate), Math.floor(samples.length / 3));
  const out = samples.slice(0, samples.length - fade);
  for (let i = 0; i < fade; i++) {
    const share = i / fade;
    const tail = samples[samples.length - fade + i] ?? 0;
    out[i] = (out[i] ?? 0) * Math.sin((Math.PI / 2) * share) + tail * Math.cos((Math.PI / 2) * share);
  }
  return out;
}

/** A slow wander, 0 to 1, over `length` samples: noise smoothed to a few turns a second. */
function wander(length: number, rate: number, random: Random, hertz: number): Float32Array {
  const out = new Float32Array(length);
  const keep = Math.exp((-2 * Math.PI * hertz) / rate);
  let [value, target] = [0.5, 0.5];
  const every = Math.max(1, Math.round(rate / (hertz * 4)));
  for (let i = 0; i < length; i++) {
    if (i % every === 0) target = random();
    value = (1 - keep) * target + keep * value;
    out[i] = value;
  }
  return out;
}

/** A struck metal or coin's partials at `hertz` each, ringing `tau` seconds, `seconds` long. */
function partials(rate: number, hertz: readonly number[], tau: number, seconds: number): Float32Array {
  const out = new Float32Array(Math.round(seconds * rate));
  hertz.forEach((each, nth) => {
    for (let i = 0; i < out.length; i++) {
      const time = i / rate;
      out[i] =
        (out[i] ?? 0) + (Math.sin(2 * Math.PI * each * time) * Math.exp(-time / (tau / (1 + nth * 0.4)))) / (nth + 1);
    }
  });
  return shaped(out, struck(0.0008, seconds, seconds));
}

const BEDS: Readonly<Record<MadeBed, (rate: number, random: Random) => Float32Array>> = {
  // A shut room's quiet: dark air, the faintest movement in it.
  room(rate, random) {
    const length = Math.round((BED_S + 1) * rate);
    const air = filtered(
      noise(length, random),
      [
        ['lowpass', 260, 0.7],
        ['highpass', 40, 0.7],
      ],
      rate,
    );
    const breath = wander(length, rate, random, 0.15);
    return looped(
      shaped(air, (share) => 0.75 + 0.25 * (breath[Math.round(share * (length - 1))] ?? 0)),
      rate,
    );
  },
  // A candle's flame: a soft flutter of air round it, now and then a tiny crackle of its wick.
  candle(rate, random) {
    const length = Math.round((BED_S + 1) * rate);
    const flutter = wander(length, rate, random, 2.4);
    const air = filtered(
      noise(length, random),
      [
        ['bandpass', 520, 0.6],
        ['lowpass', 1800, 0.7],
      ],
      rate,
    );
    for (let i = 0; i < length; i++) air[i] = (air[i] ?? 0) * (0.25 + (flutter[i] ?? 0) ** 2);
    for (let crackle = 0; crackle < 7; crackle++) {
      const tick = filtered(noise(Math.round(0.006 * rate), random), [['bandpass', 2600, 1.2]], rate);
      mixInto(air, shaped(tick, struck(0.0005, 0.0015, 0.006)), random() * (length - tick.length), 0.12);
    }
    return looped(air, rate);
  },
  // The deep's hum under the changed ruin: low tones a little apart, beating slowly, whole cycles in the loop.
  hum(rate, random) {
    const length = Math.round((BED_S + 1) * rate);
    const out = new Float32Array(length);
    const loop = BED_S;
    // Each tone a whole number of turns in the loop's length, so it never jumps at the seam.
    const tones: readonly (readonly [number, number])[] = [
      [Math.round(55 * loop) / loop, 1],
      [Math.round(55.6 * loop) / loop, 0.8],
      [Math.round(82.4 * loop) / loop, 0.35],
      [Math.round(110.5 * loop) / loop, 0.15],
    ];
    const phases = tones.map(() => random() * 2 * Math.PI);
    for (let i = 0; i < length; i++) {
      const time = i / rate;
      let sum = 0;
      tones.forEach(([hertz, loud], nth) => (sum += loud * Math.sin(2 * Math.PI * hertz * time + (phases[nth] ?? 0))));
      out[i] = sum;
    }
    // Its last second is the loop's first again: the tones run on whole, so no crossfade is needed.
    return out.slice(0, Math.round(loop * rate));
  },
};

const CALLS: Readonly<Record<MadeCall, (rate: number, random: Random) => Float32Array>> = {
  // A page turned or a chart's corner lifted: a dry rustle in two or three swells.
  paper(rate, random) {
    const seconds = between(random, [0.45, 0.9]);
    const length = Math.round(seconds * rate);
    const body = filtered(
      noise(length, random),
      [
        ['highpass', 1400, 0.7],
        ['bandpass', 3200, 0.5],
      ],
      rate,
    );
    const swells = 2 + Math.floor(random() * 2);
    return levelCall(
      shaped(body, (share) => Math.sin(Math.PI * share) * (0.45 + 0.55 * Math.abs(Math.sin(Math.PI * swells * share)))),
      rate,
    );
  },
  // A quill scratching a line: short strokes of bright noise, each a hiss on the paper.
  quill(rate, random) {
    const seconds = between(random, [0.9, 1.6]);
    const out = new Float32Array(Math.round(seconds * rate));
    let time = 0.02;
    while (time < seconds - 0.15) {
      const stroke = between(random, [0.04, 0.13]);
      const hiss = filtered(
        noise(Math.round(stroke * rate), random),
        [['bandpass', between(random, [3200, 5200]), 2]],
        rate,
      );
      mixInto(
        out,
        shaped(hiss, (share) => Math.min(1, share * 8) * (1 - share) ** 0.6),
        time * rate,
        between(random, [0.6, 1]),
      );
      time += stroke + between(random, [0.02, 0.09]);
    }
    return levelCall(out, rate);
  },
  // Dividers set down on the table: a wooden knock and the metal's two points clicking.
  dividers(rate, random) {
    const out = new Float32Array(Math.round(0.4 * rate));
    const knock = filtered(noise(Math.round(0.04 * rate), random), [['lowpass', 420, 0.9]], rate);
    mixInto(out, shaped(knock, struck(0.001, 0.012, 0.04)), 0, 1);
    for (const [when, pitch] of [
      [0.002, 1],
      [0.11, 1.06],
    ] as const)
      mixInto(out, partials(rate, [2140 * pitch, 3460 * pitch, 5230 * pitch], 0.05, 0.25), when * rate, 0.5);
    return levelCall(out, rate);
  },
  // Coins let fall on the ledger: chinks, each its own pitch, over half a second.
  coins(rate, random) {
    const out = new Float32Array(Math.round(0.9 * rate));
    const chinks = 3 + Math.floor(random() * 4);
    for (let nth = 0; nth < chinks; nth++) {
      const pitch = between(random, [0.9, 1.15]);
      const chink = partials(rate, [2780 * pitch, 4120 * pitch, 6020 * pitch], between(random, [0.06, 0.16]), 0.3);
      mixInto(out, chink, (nth === 0 ? 0 : random() * 0.55) * rate, between(random, [0.5, 1]));
    }
    return levelCall(out, rate);
  },
  // An oar's stroke: the blade's swish into the water and its thole's creak.
  oars(rate, random) {
    const seconds = 1.1;
    const out = new Float32Array(Math.round(seconds * rate));
    const swish = filtered(
      noise(Math.round(0.7 * rate), random),
      [
        ['bandpass', 650, 0.7],
        ['lowpass', 2000, 0.7],
      ],
      rate,
    );
    mixInto(
      out,
      shaped(swish, (share) => Math.sin(Math.PI * share) ** 2),
      0.25 * rate,
      1,
    );
    const creak = new Float32Array(Math.round(0.22 * rate));
    const hertz = between(random, [150, 210]);
    for (let i = 0; i < creak.length; i++) {
      const time = i / rate;
      // A creak is a run of stuck-and-slip pulses: a tone torn by its own rough envelope.
      creak[i] = Math.sign(Math.sin(2 * Math.PI * hertz * time)) * (0.5 + 0.5 * Math.sin(2 * Math.PI * 31 * time)) ** 3;
    }
    mixInto(
      out,
      shaped(filtered(creak, [['bandpass', 900, 1.5]], rate), (share) => Math.sin(Math.PI * share)),
      0,
      0.5,
    );
    return levelCall(out, rate);
  },
  // A call far over the dunes: a voice's long rise and fall with a slow waver, dulled by the distance.
  farCall(rate, random) {
    const seconds = between(random, [1.4, 2.2]);
    const out = new Float32Array(Math.round(seconds * rate));
    const low = between(random, [300, 360]);
    let phase = 0;
    for (let i = 0; i < out.length; i++) {
      const share = i / out.length;
      const hertz =
        low *
        (1 + 0.19 * Math.sin(Math.PI * Math.min(1, share * 1.6))) *
        (1 + 0.012 * Math.sin(2 * Math.PI * 5.2 * (i / rate)));
      phase += (2 * Math.PI * hertz) / rate;
      // A few harmonics, as a voice's: its second and third the loudest above it.
      out[i] = Math.sin(phase) + 0.6 * Math.sin(2 * phase) + 0.4 * Math.sin(3 * phase) + 0.15 * Math.sin(4 * phase);
    }
    const far = filtered(
      out,
      [
        ['lowpass', 1300, 0.7],
        ['bandpass', 700, 0.4],
      ],
      rate,
    );
    return levelCall(
      shaped(far, (share) => Math.min(1, share * 6) * Math.min(1, (1 - share) * 2.5)),
      rate,
    );
  },
};

/** The bed or call `made`, at `rate`, from `seed`: the same samples for the same seed every time. */
export function madeSound(made: Made, rate: number, seed: number): Float32Array {
  const random = seeded(seed);
  if ((MADE_BEDS as readonly string[]).includes(made)) return toRms(BEDS[made as MadeBed](rate, random), MADE_BED_RMS);
  return CALLS[made as MadeCall](rate, random);
}
