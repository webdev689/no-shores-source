// The instruments the synthesiser's engine (synth.ts) plays the Drowned Vale on, each designed for a dark, drowned
// cathedral of a raid and written as data: which of the engine's parts it is made of, and how they move. Every one
// is built as the game runs, from sines, waves and noise: no recording.

import type { SynthVoice } from './synth.ts';

/** A string plucked a seventh of its length from its end: harmonic n at |sin(n pi / 7)| / n. */
const plucked = Array.from({ length: 24 }, (unused, i) => Math.abs(Math.sin(((i + 1) * Math.PI) / 7)) / (i + 1));

export const VOICES = {
  /** The low choir: a breathy throat's rich source in three voices, each with its vibrato, through the formants of a
   *  dark "oh" swaying to "ah" and back over seven seconds, a breath of noise under it. */
  choir: {
    envelope: { attack: 0.35, decay: 0.4, sustain: 0.85, release: 0.9 },
    gain: 2.244,
    tone: { tilt: 1.1 },
    copies: { count: 3, cents: 11, spread: 0.4 },
    vibrato: { rate: 4.8, cents: 14, delay: 0.35 },
    noise: [{ hz: 1400, q: 0.7, gain: 0.05, attack: 0.25, decay: 0.3, held: true }],
    body: {
      dry: 0.06,
      sway: 7,
      bands: [
        { hz: 420, to: 600, q: 5, gain: 1 },
        { hz: 780, to: 1050, q: 6, gain: 0.6 },
        { hz: 2450, q: 8, gain: 0.25 },
      ],
    },
  },
  /** The high choir: higher voices on "ah" closing to "oo", their breath brighter, slower to speak. */
  high: {
    envelope: { attack: 0.5, decay: 0.4, sustain: 0.85, release: 1 },
    gain: 1.946,
    tone: { tilt: 1.3 },
    copies: { count: 3, cents: 9, spread: 0.5 },
    vibrato: { rate: 5.2, cents: 16, delay: 0.4 },
    noise: [{ hz: 2600, q: 0.8, gain: 0.04, attack: 0.3, decay: 0.3, held: true }],
    body: {
      dry: 0.08,
      sway: 9,
      bands: [
        { hz: 800, to: 450, q: 5, gain: 1 },
        { hz: 1150, to: 850, q: 6, gain: 0.55 },
        { hz: 2900, q: 8, gain: 0.22 },
      ],
    },
  },
  /** The organ: its ranks drawn as harmonics (the principal, the octave, the twelfth, the fifteenth and a soft
   *  mixture), two ranks a few cents apart beating as a celeste, each pipe's chiff as it speaks and the wind under
   *  it. */
  organ: {
    envelope: { attack: 0.08, decay: 0.2, sustain: 0.95, release: 0.9 },
    gain: 0.459,
    tone: { tilt: 2, harmonics: [1, 0.55, 0.32, 0.28, 0.08, 0.14, 0.03, 0.16, 0.02, 0.05, 0.01, 0.06] },
    copies: { count: 2, cents: 3, spread: 0.3 },
    noise: [
      { hz: 1400, q: 1.5, gain: 0.08, attack: 0.01, decay: 0.08 },
      { hz: 1800, q: 0.5, gain: 0.012, attack: 0.05, decay: 0.1, held: true },
    ],
  },
  /** The double bass: a bowed string's saw-like tone through a big body's low resonances, the bow's bite at its start
   *  and its hair under the note, a slow, small vibrato, two desks a few cents apart. */
  bass: {
    envelope: { attack: 0.12, decay: 0.3, sustain: 0.8, release: 0.5 },
    gain: 0.822,
    tone: { tilt: 1, even: 0.9 },
    copies: { count: 2, cents: 4, spread: 0 },
    vibrato: { rate: 4.5, cents: 6, delay: 0.4 },
    bright: { from: 8, to: 14, seconds: 0.2, floor: 500 },
    noise: [
      { hz: 900, q: 1.2, gain: 0.06, attack: 0.005, decay: 0.06 },
      { hz: 1500, q: 1, gain: 0.02, attack: 0.05, decay: 0.2, held: true },
    ],
    body: {
      dry: 0.7,
      bands: [
        { hz: 110, q: 2, gain: 0.5 },
        { hz: 250, q: 2.5, gain: 0.35 },
        { hz: 700, q: 2, gain: 0.2 },
      ],
    },
  },
  /** The low cellos' ostinato: short strokes, the bow biting then lifting, its brightness gone with it. */
  ostinato: {
    envelope: { attack: 0.008, decay: 0.14, sustain: 0.35, release: 0.1 },
    gain: 1.542,
    tone: { tilt: 1, even: 0.9 },
    copies: { count: 2, cents: 6, spread: 0 },
    bright: { from: 16, to: 7, seconds: 0.12, floor: 700 },
    noise: [{ hz: 2200, q: 1, gain: 0.12, attack: 0.002, decay: 0.04 }],
    body: {
      dry: 0.6,
      bands: [
        { hz: 220, q: 2, gain: 0.5 },
        { hz: 550, q: 2, gain: 0.35 },
        { hz: 1300, q: 2, gain: 0.2 },
      ],
    },
  },
  /** The cello: a long bowed line, scooping a little into each note, its vibrato coming in late, through the wooden
   *  body's resonances, the bow's hair under it. */
  cello: {
    envelope: { attack: 0.14, decay: 0.35, sustain: 0.85, release: 0.5 },
    gain: 1.089,
    tone: { tilt: 1, even: 0.85 },
    copies: { count: 2, cents: 4, spread: 0 },
    vibrato: { rate: 5.4, cents: 18, delay: 0.3 },
    glide: { from: 0.992, to: 1, seconds: 0.08 },
    bright: { from: 6, to: 12, seconds: 0.3, floor: 900 },
    noise: [
      { hz: 1200, q: 1.5, gain: 0.05, attack: 0.005, decay: 0.08 },
      { hz: 2500, q: 0.9, gain: 0.02, attack: 0.1, decay: 0.2, held: true },
    ],
    body: {
      dry: 0.6,
      bands: [
        { hz: 200, q: 2.5, gain: 0.5 },
        { hz: 420, q: 2.5, gain: 0.35 },
        { hz: 1100, q: 2, gain: 0.25 },
        { hz: 2600, q: 2, gain: 0.12 },
      ],
    },
  },
  /** The horn: a brass tone opening as the lips speak, brighter the harder it is blown, a lip's scoop into the note
   *  and a breath at its start, through a bell turned away, dark. */
  horn: {
    envelope: { attack: 0.06, decay: 0.25, sustain: 0.8, release: 0.45 },
    gain: 0.741,
    tone: { tilt: 1.2 },
    copies: { count: 2, cents: 4, spread: 0 },
    vibrato: { rate: 4.5, cents: 5, delay: 0.6 },
    glide: { from: 0.985, to: 1, seconds: 0.05 },
    bright: { from: 1.5, to: 5, seconds: 0.09, floor: 300 },
    noise: [{ hz: 900, q: 1, gain: 0.02, attack: 0.02, decay: 0.06 }],
    body: {
      dry: 0.8,
      bands: [
        { hz: 500, q: 1.5, gain: 0.4 },
        { hz: 1200, q: 2, gain: 0.15 },
      ],
    },
  },
  /** The drone: a hollow tone in three wide voices, its lowpass opening over six seconds, swelling and ebbing like
   *  breath, over the deep water's rumble and a faint air above. */
  drone: {
    envelope: { attack: 2.5, decay: 1, sustain: 0.9, release: 3 },
    gain: 0.398,
    tone: { tilt: 1.3, even: 0.6 },
    copies: { count: 3, cents: 9, spread: 0.6 },
    tremolo: { rate: 0.13, depth: 0.25 },
    bright: { from: 3, to: 6, seconds: 6, floor: 150 },
    noise: [
      { hz: 90, q: 0.7, gain: 0.08, attack: 2, decay: 1, held: true },
      { hz: 900, q: 0.6, gain: 0.015, attack: 2, decay: 1, held: true },
    ],
  },
  /** The bells: a chapel bell's partials (the hum an octave under, the prime, the minor third that makes a bell
   *  mourn, the quint, the nominal and its upper partials), each ringing on its own time, the low ones warbling
   *  against a twin, struck by a dull clapper. */
  bells: {
    envelope: { attack: 0.002, decay: 6, sustain: 0, release: 2.5 },
    gain: 0.392,
    partials: [
      { ratio: 0.5, gain: 0.5, ring: 6, beat: 0.7 },
      { ratio: 1, gain: 1, ring: 4, beat: 1.1 },
      { ratio: 1.183, gain: 0.6, ring: 3, beat: 0.9 },
      { ratio: 1.506, gain: 0.3, ring: 2 },
      { ratio: 2, gain: 0.55, ring: 2.5 },
      { ratio: 2.5, gain: 0.2, ring: 1.2 },
      { ratio: 2.66, gain: 0.15, ring: 1 },
      { ratio: 4, gain: 0.12, ring: 0.8 },
    ],
    noise: [{ hz: 1200, q: 1, gain: 0.25, attack: 0.001, decay: 0.03 }],
  },
  /** The Lattice's glass: a glass harmonica's near-pure tone, slow to speak under a wet finger, shimmering as two
   *  sines a breath apart beat, its two faint partials over it. */
  glass: {
    envelope: { attack: 0.9, decay: 0.5, sustain: 0.85, release: 1.6 },
    gain: 0.29,
    partials: [
      { ratio: 1, gain: 1, beat: 1.6 },
      { ratio: 2, gain: 0.12 },
      { ratio: 3, gain: 0.05 },
    ],
    noise: [{ hz: 3000, q: 1.5, gain: 0.01, attack: 0.5, decay: 0.2, held: true }],
  },
  /** The waterphone: a bowed rod's inharmonic partials, a neighbour rod a tritone off sounding faintly, the pitch
   *  bending slowly as the water in its bowl tips, the bow's rasp under it. */
  water: {
    envelope: { attack: 0.5, decay: 0.6, sustain: 0.75, release: 1.8 },
    gain: 0.31,
    partials: [
      { ratio: 1, gain: 1 },
      { ratio: 1.41, gain: 0.25 },
      { ratio: 2.76, gain: 0.35 },
      { ratio: 5.4, gain: 0.12 },
    ],
    vibrato: { rate: 0.45, cents: 45, delay: 0 },
    tremolo: { rate: 3.1, depth: 0.12 },
    noise: [{ hz: 2400, q: 2.5, gain: 0.03, attack: 0.3, decay: 0.2, held: true }],
  },
  /** The timpani: a kettle's tuned modes (the principal and its near-harmonic overtones), each dying on its own
   *  time, the pitch settling as the head relaxes, the mallet's felt thump and click. */
  timpani: {
    envelope: { attack: 0.002, decay: 1.8, sustain: 0, release: 0.6 },
    gain: 0.78,
    partials: [
      { ratio: 1, gain: 1, ring: 1.6 },
      { ratio: 1.504, gain: 0.55, ring: 1.1 },
      { ratio: 1.742, gain: 0.35, ring: 0.9 },
      { ratio: 2, gain: 0.28, ring: 0.7 },
      { ratio: 2.245, gain: 0.18, ring: 0.5 },
      { ratio: 2.494, gain: 0.12, ring: 0.4 },
    ],
    glide: { from: 1.015, to: 1, seconds: 0.15 },
    noise: [
      { hz: 300, q: 0.8, gain: 0.5, attack: 0.001, decay: 0.06 },
      { hz: 1500, q: 1, gain: 0.08, attack: 0.001, decay: 0.015 },
    ],
  },
  /** The taiko: a great skin's modes falling in pitch as it slackens, the wooden body's thud under them and the
   *  stick's click on top. Its heartbeat is the same drum, struck low. */
  taiko: {
    envelope: { attack: 0.002, decay: 0.6, sustain: 0, release: 0.2 },
    gain: 1.517,
    partials: [
      { ratio: 1, gain: 1, ring: 0.6 },
      { ratio: 1.59, gain: 0.35, ring: 0.25 },
      { ratio: 2.14, gain: 0.2, ring: 0.15 },
      { ratio: 2.65, gain: 0.1, ring: 0.1 },
    ],
    glide: { from: 1.15, to: 0.8, seconds: 0.3 },
    noise: [
      { hz: 180, q: 0.9, gain: 0.35, attack: 0.001, decay: 0.12 },
      { hz: 2500, q: 1.2, gain: 0.12, attack: 0.001, decay: 0.012 },
    ],
  },
  /** The frame drums: a thin, wide skin under the hand, its modes quick to die and its slap a burst of the skin's
   *  noise, a rim's tick over it. */
  frame: {
    envelope: { attack: 0.002, decay: 0.3, sustain: 0, release: 0.1 },
    gain: 1.485,
    partials: [
      { ratio: 1, gain: 1, ring: 0.3 },
      { ratio: 1.59, gain: 0.3, ring: 0.15 },
      { ratio: 2.14, gain: 0.2, ring: 0.1 },
      { ratio: 2.92, gain: 0.1, ring: 0.06 },
    ],
    glide: { from: 1.08, to: 0.85, seconds: 0.2 },
    noise: [
      { hz: 7, q: 0.7, gain: 0.45, attack: 0.001, decay: 0.06, follow: true },
      { hz: 3000, q: 1.5, gain: 0.08, attack: 0.001, decay: 0.01 },
    ],
  },
  /** The boom: a sub falling an octave and more, under a low rumble of noise and the impact's thud. */
  boom: {
    envelope: { attack: 0.005, decay: 1.4, sustain: 0, release: 0.3 },
    gain: 1.531,
    partials: [{ ratio: 1, gain: 1, ring: 1.4 }],
    glide: { from: 1.6, to: 0.6, seconds: 0.8 },
    noise: [
      { hz: 70, q: 0.6, gain: 0.5, attack: 0.005, decay: 0.9 },
      { hz: 250, q: 0.8, gain: 0.35, attack: 0.002, decay: 0.15 },
    ],
  },
  /** Struck metal: a girder's clang of inharmonic partials and a burst of bright noise, gone in a tenth of a second
   *  as every high struck tone is. */
  metal: {
    envelope: { attack: 0.001, decay: 0.1, sustain: 0, release: 0.05 },
    gain: 0.457,
    partials: [
      { ratio: 0.19, gain: 0.6, ring: 0.1 },
      { ratio: 0.5, gain: 0.8, ring: 0.1 },
      { ratio: 0.71, gain: 0.5, ring: 0.08 },
      { ratio: 1, gain: 0.4, ring: 0.06 },
      { ratio: 1.37, gain: 0.25, ring: 0.05 },
    ],
    noise: [{ hz: 1, q: 1.2, gain: 0.4, attack: 0.001, decay: 0.06, follow: true }],
  },
  /** The bowed cymbal: noise rung through the plate's narrow modes, swelling to its peak and cut a tenth of a second
   *  after it. */
  bowed: {
    envelope: { attack: 2.4, decay: 0.1, sustain: 0, release: 0.05 },
    gain: 3.698,
    noise: [
      { hz: 0.46, q: 8, gain: 0.5, attack: 0.001, decay: 1, held: true, follow: true },
      { hz: 0.79, q: 10, gain: 0.4, attack: 0.001, decay: 1, held: true, follow: true },
      { hz: 1.08, q: 12, gain: 0.35, attack: 0.001, decay: 1, held: true, follow: true },
      { hz: 1.42, q: 12, gain: 0.3, attack: 0.001, decay: 1, held: true, follow: true },
      { hz: 1.83, q: 14, gain: 0.2, attack: 0.001, decay: 1, held: true, follow: true },
    ],
  },
  /** The riser: a band of noise swelling into the bar line as its lowpass opens from dark to bright, never a pitched
   *  sweep. */
  riser: {
    envelope: { attack: 1.6, decay: 0.1, sustain: 0, release: 0.05 },
    gain: 1.031,
    bright: { from: 0.25, to: 1.2, seconds: 1.6, floor: 300 },
    noise: [{ hz: 1, q: 0.6, gain: 1, attack: 0.001, decay: 1, held: true, follow: true }],
  },
  /** The felt piano: a hammer muffled in felt, so its tone is soft and few-partialled, dulling as it dies; two strings
   *  a note a little apart, and the felt's thump and the action's tick. */
  piano: {
    envelope: { attack: 0.004, decay: 3, sustain: 0, release: 0.6 },
    gain: 2.13,
    tone: { tilt: 2.2 },
    copies: { count: 2, cents: 1.5, spread: 0 },
    bright: { from: 6, to: 1.8, seconds: 1.4, floor: 250 },
    noise: [
      { hz: 220, q: 0.9, gain: 0.25, attack: 0.002, decay: 0.05 },
      { hz: 1600, q: 2, gain: 0.03, attack: 0.002, decay: 0.02 },
    ],
  },
  /** The harp: a string plucked near its end, its brightness dying faster than its body, the finger's pluck on it. */
  harp: {
    envelope: { attack: 0.002, decay: 2.2, sustain: 0, release: 0.9 },
    gain: 0.913,
    tone: { tilt: 1, harmonics: plucked },
    bright: { from: 12, to: 2.5, seconds: 0.9, floor: 300 },
    noise: [{ hz: 2000, q: 1, gain: 0.06, attack: 0.001, decay: 0.01 }],
  },
  /** The singing bowl, rubbed: its few inharmonic partials held, the lowest two beating slowly against their twins,
   *  the rubbing stick under them. */
  bowl: {
    envelope: { attack: 1.2, decay: 1, sustain: 0.85, release: 2.2 },
    gain: 0.185,
    partials: [
      { ratio: 1, gain: 1, beat: 0.8 },
      { ratio: 2.71, gain: 0.45, beat: 1.6 },
      { ratio: 5.12, gain: 0.18 },
      { ratio: 8.27, gain: 0.06 },
    ],
    noise: [{ hz: 600, q: 2, gain: 0.01, attack: 0.8, decay: 0.2, held: true }],
  },
} as const satisfies Readonly<Record<string, SynthVoice>>;

/** An instrument of the synthesiser's own, by name. */
export type Instrument = keyof typeof VOICES;
