// A reel's own score, written against its plates' times after Darkest Dungeon's manner: gothic and orchestral, grave
// and driven, never cheerful. A cello sings the lead in its middle register with mournful strings moving under it, the
// choir and the organ hold the harmony, a harp plucks like a harpsichord, a bass walks under it all, and war drums come
// where the picture fights. Each plate's picture has a section of its own, laid from the moment its plate begins to
// bleed in to the moment it has bled away, so each hands over to the next under the bleed and none is cut; each swells
// into its bleed. The song is laid at a beat a second, so a note's beat is its second in the reel. The story's theme
// (D, A, B flat, A) runs through it and is heard whole, raised to D major, only over Overlook. Played once, through the
// reel's own player (game/reels/reelSound.ts), on the Drowned Vale's recorded band and the reel's own harp and strings.

import { BLEED_S } from '../../../cinema/plates/reel.ts';
import { type Song, type TrackSpec, type Tune, type Writer, makeSong, midiNote, tune } from './score.ts';
import { KIT as VALE_KIT, TRACKS } from './valeParts.ts';

/** A plate as the score hears it: its picture, and when it begins to bleed in and has bled away, seconds. */
export interface ScoredPlate {
  readonly picture: string;
  readonly open: number;
  readonly close: number;
}

/** The reel as the score is laid against it: its plates, when its last fall into the black begins, and when the black
 *  is reached. */
export interface ScorePlan {
  readonly plates: readonly ScoredPlate[];
  readonly fall: number;
  readonly end: number;
}

/** How long a plate takes to bleed in, seconds: the plates' own bleed. */
export const SCORE_BLEED_S = BLEED_S;
/** How far over the music's own level the score plays. */
const SCORE_LEVEL = 2;
/** How far each picture's section is lifted, dB: measured as the introduction plays on the recorded band, so each
 *  section stands level with its plate's sounds, the burning port and Overlook a few decibels over them. */
export const SECTION_LIFT_DB: Readonly<Record<string, number>> = {
  expanse: -3,
  coast: 2,
  burned: 3.5,
  changed: 3,
  charts: 2,
  tithe: 3,
  ledger: 3.5,
  ports: 3,
  overlook: 0,
  orders: -8,
};
/** How long the last chord rings on into the black once the reel has reached it, seconds. */
const RING_S = 4;

/** The reel's harp, plucked short and dry like a harpsichord. */
const HARP: TrackSpec = {
  program: 46,
  volume: 88,
  pan: 34,
  role: 'bed',
  voice: { release: 0.5 },
  sample: { cue: 'music.harp', attack: 0.003, release: 0.5 },
};
/** The second cello: the strings' inner voice moving under the lead, placed apart from it. */
const STRINGS: TrackSpec = {
  program: 42,
  volume: 92,
  pan: 84,
  role: 'bed',
  voice: { attack: 0.3, decay: 0.3, sustain: 0.85, release: 0.8, index: 1.2, idxDecay: 0.9, unison: 2, cents: 7 },
  sample: { cue: 'music.cello', attack: 0.25, release: 0.8 },
};
const SCORE_TRACKS = { ...TRACKS, harp: HARP, strings: STRINGS };
type Track = keyof typeof SCORE_TRACKS;
type Drum = 'tick' | 'tock' | 'boom' | 'heart' | 'taiko' | 'frame';
type Write = Writer<Track, Drum>;

/** The ledger's clock (a low wood ticking and a higher one tocking, both dead within a tenth of a second), the boom,
 *  and the Vale's war drums: a low taiko as the heartbeat, the taiko and the frame drum. */
const KIT = {
  volume: 92,
  role: 'pulse',
  keys: { tick: 77, tock: 76, boom: 35, heart: 87, taiko: 36, frame: 41 },
  drums: {
    tick: { hz: 1100, decay: 0.05, gain: 0.5 },
    tock: { hz: 1350, decay: 0.04, gain: 0.4 },
    boom: VALE_KIT.drums.boom,
    heart: VALE_KIT.drums.heart,
    taiko: VALE_KIT.drums.taiko,
    frame: VALE_KIT.drums.frame,
  },
  samples: {
    boom: VALE_KIT.samples.boom,
    heart: VALE_KIT.samples.heart,
    taiko: VALE_KIT.samples.taiko,
    frame: VALE_KIT.samples.frame,
  },
} as const;

/** The theme's head and its answer, the fire's call on it, the Tithe's motif (cold, measured, turning on the flat
 *  second) and the theme raised. */
const HEAD = tune('D3:1.5 A3:.5 Bb3:2 | A3:2 G3:1 F3:1 | E3:1.5 F3:.5 G3:1 Bb3:1 | A3:4');
const ANSWER = tune('F3:1 Bb3:1 D4:1.5 C4:.5 | C4:1 A3:1 F3:2 | G3:1 A3:1 Bb3:1.5 A3:.5 | A3:4');
const CALL = tune('D4:1 D4:.5 A3:.5 Bb3:2 | A3:1 G3:1 A3:2 | Bb3:1 C4:1 D4:1 Eb4:1 | D4:4');
export const TITHE_MOTIF = tune('D4:1 D4:1 Eb4:2 | D4:1 C4:1 D4:2');
/** The raised theme's rise and sigh, then its close home: bars one, two, seven and eight of the shore's. */
export const WHOLE = tune('D4:1.5 A4:.5 B4:1 A4:1 | G4:1 F#4:1 E4:2 | G4:1.5 B4:.5 A4:1 E4:1 | D4:4');
/** The theme whole an octave under, for the cello beneath the horn. */
const WHOLE_LOW = tune('D3:1.5 A3:.5 B3:1 A3:1 | G3:1 F#3:1 E3:2 | G3:1.5 B3:.5 A3:1 E3:1 | D3:4');

/** A plate's times: when it begins, when it has come in, when it begins to go, and when it has gone. */
interface Span {
  readonly open: number;
  readonly come: number;
  readonly go: number;
  readonly close: number;
  /** Whether it is the last plate, and when the last fall begins. */
  readonly last: boolean;
  readonly fall: number;
}

/** Notes held on `track` from `from` to `to`, seconds. */
function hold(w: Write, track: Track, from: number, to: number, notes: string, loud: number): void {
  for (const name of notes.trim().split(/\s+/)) w.note(track, 0, from, Math.max(0.1, to - from), name, loud);
}

/** A tune laid on `track` from `start`, a beat `beat` seconds, each note `legato` of its length; none begun at or
 *  past `until`, and none held past `stop`. Its loudness swells by `swell` from its first note to `until`. */
function phrase(
  w: Write,
  track: Track,
  start: number,
  {
    tune: bars,
    beat,
    until,
    stop,
    loud,
    swell = 0,
    legato = 0.95,
  }: {
    tune: Tune;
    beat: number;
    until: number;
    stop: number;
    loud: number;
    swell?: number;
    legato?: number;
  },
): number {
  let time = start;
  for (const bar of bars)
    for (const [note, beats] of bar) {
      const length = beats * beat;
      if (time >= until) return time;
      const grown = loud + (swell * (time - start)) / Math.max(1, until - start);
      if (note !== null) w.note(track, 0, time, Math.max(0.1, Math.min(length * legato, stop - time)), note, grown);
      time += length;
    }
  return time;
}

/** Struck every `every` seconds from `from` while before `to`: the index and the time of each. */
function pulse(from: number, to: number, every: number, strike: (nth: number, time: number) => void): void {
  for (let nth = 0, time = from; time < to - 1e-9; nth++, time = from + nth * every) strike(nth, time);
}

/** Chords held one after another from `from` to `to`, each its equal share and a little over into the next; the
 *  loudness swells by `swell` to the last. */
function chords(w: Write, track: Track, from: number, to: number, list: readonly string[], loud: number, swell = 0) {
  const step = (to - from) / list.length;
  list.forEach((notes, nth) => {
    const when = from + nth * step;
    hold(w, track, when, Math.min(to, when + step + 0.3), notes, loud + (swell * nth) / Math.max(1, list.length - 1));
  });
}

/** The harp rolling each chord from its bass up, a string every `roll` seconds, at each chord's time. */
function roll(w: Write, when: number, notes: string, loud: number, roll = 0.09): void {
  notes.split(' ').forEach((note, nth) => w.note('harp', 0, when + nth * roll, 1.2, note, loud - nth * 2));
}

/** The harp picking its chords' tones in turn, a note every `every` seconds from `from` while before `to`, the
 *  chords each their equal share, in `order` of each chord's tones; each let ring a little over a second at most. */
function picking(
  w: Write,
  from: number,
  to: number,
  every: number,
  list: readonly string[],
  loud: number,
  { order = [0, 1, 2, 3, 2, 1], until = to }: { order?: readonly number[]; until?: number } = {},
): void {
  const step = (to - from) / list.length;
  pulse(from, Math.min(to, until), every, (nth, time) => {
    const tones = (list[Math.min(list.length - 1, Math.floor((time - from) / step + 1e-6))] ?? '').split(' ');
    const tone = tones[(order[nth % order.length] ?? 0) % tones.length] ?? 'D4';
    w.note('harp', 0, time, Math.min(1.2, every * 2.5), tone, nth % order.length === 0 ? loud + 8 : loud);
  });
}

/** Each picture's section. A section's held notes span the plate whole, so they overlap the next plate's under the
 *  bleed; its lines begin once the plate has come and none is begun once it begins to go, though a beat may run on
 *  a moment into the bleed, the next picture coming over it. */
const SECTIONS: Readonly<Record<string, (w: Write, span: Span) => void>> = {
  // The old chart: still, the cello telling the theme's head over the organ's D minor walking down to the dominant,
  // the strings under it, the choir humming, the harp rolling each chord; a far bell, a timpani at the turn.
  expanse(w, { open, come, go, close }) {
    const harmony = ['A3 D4 F4', 'A3 C4 F4', 'Bb3 D4 G4', 'A3 C#4 E4'];
    chords(w, 'organ', open, close, harmony, 52, 10);
    chords(w, 'bass', open, close, ['D2', 'C2', 'Bb1', 'A1'], 28, 8);
    chords(w, 'choir', open, close, ['D4 A4', 'D4 F4', 'D4 G4', 'C#4 E4 A4'], 76, 12);
    const step = (close - open) / harmony.length;
    ['A3 D4 F4 A4 D5', 'C3 F3 A3 C4 F4', 'D3 G3 Bb3 D4 G4', 'E3 A3 C#4 E4 A4'].forEach((chord, nth) =>
      roll(w, open + nth * step + 0.2, chord, 74),
    );
    w.note('bells', 0, come + 0.4, 3, 'D5', 34);
    phrase(w, 'cello', come + 0.6, { tune: HEAD, beat: 0.55, until: go, stop: close, loud: 78, swell: 20 });
    phrase(w, 'strings', come + 2.8, {
      tune: tune('F3:2 G3:2 | F3:2 E3:2 | C#3:4'),
      beat: 0.55,
      until: go,
      stop: close,
      loud: 62,
      swell: 12,
    });
    w.note('timpani', 0, go, 1, 'A2', 62);
  },
  // The harbour: warmer and at work, F major's light over a walking bass, the harp picking a steady line like a
  // harpsichord, the horn and the cello answering the theme as one with the strings under them, a frame drum keeping
  // the work's time; it turns to the dominant as the fire comes.
  coast(w, { open, come, go, close }) {
    const beat = 1.1;
    const harmony = ['A3 C4 F4', 'Bb3 D4 F4', 'A3 D4 F4', 'A3 C4 F4'];
    hold(w, 'organ', open, come, 'A3 C4 F4', 54);
    chords(w, 'organ', come, come + 8 * beat, harmony, 56, 6);
    hold(w, 'organ', come + 8 * beat, close, 'A3 C#4 E4', 62);
    hold(w, 'bass', open, come, 'F2', 52);
    pulse(come, close, beat, (nth, time) => {
      const walk = ['F2', 'A2', 'Bb1', 'D2', 'D2', 'F2', 'C2', 'A1', 'A1', 'C#2', 'A1', 'E2'];
      w.note('bass', 0, time, beat * 0.9, walk[Math.min(walk.length - 1, nth)] ?? 'A1', 58);
    });
    picking(w, come, come + 8 * beat, beat / 2, ['F4 A4 C5 A4', 'F4 Bb4 D5 Bb4', 'F4 A4 D5 A4', 'F4 A4 C5 A4'], 80, {
      until: go,
    });
    phrase(w, 'horn', come + 0.3, { tune: ANSWER, beat, until: go, stop: close, loud: 80, swell: 10 });
    phrase(w, 'cello', come + 0.3, { tune: ANSWER, beat, until: go, stop: close, loud: 84, swell: 10, legato: 1 });
    phrase(w, 'strings', come + 0.3 + 2 * beat, {
      tune: tune('D4:2 | C4:2 A3:2 | A3:2 C#4:2'),
      beat,
      until: go,
      stop: close,
      loud: 68,
      swell: 12,
    });
    pulse(come, go, 2 * beat, (nth, time) => w.hit('frame', 0, time, nth % 2 === 0 ? 70 : 58));
    hold(w, 'choir', Math.max(go - 1, come + 8 * beat), close, 'A3 C#4 E4', 66);
  },
  // The burning port: driven, the spiccato strings hammering D against E flat, the taiko and the frame drum at war
  // under them, the timpani on the strong beats, the horn's and the cello's call on the theme over the choir's harsh
  // chords, the boom as it comes and as it goes.
  burned(w, { open, come, go, close }) {
    const beat = 0.5;
    w.hit('boom', 0, come - 0.3, 56);
    chords(w, 'choir', open, close, ['D4 F4 A4', 'Bb3 D4 F4', 'G3 Bb3 Eb4 G4', 'D4 Eb4 A4'], 94, 10);
    chords(w, 'bass', open, close, ['D2', 'Bb1', 'Eb2', 'D2'], 36, 8);
    hold(w, 'organ', come, close, 'A3 D4', 60);
    const row = ['D4', 'D4', 'D5', 'D4', 'Eb4', 'D4', 'C5', 'D4'];
    pulse(come - 1, go + 0.5, beat / 2, (nth, time) =>
      w.note('ostinato', 0, time, 0.2, row[nth % row.length] ?? 'D4', nth % 4 === 0 ? 112 : 94),
    );
    pulse(come, go + 0.5, 4 * beat, (nth, time) => {
      w.hit('taiko', 0, time, 54);
      w.hit('taiko', 0, time + 1.5 * beat, 42);
      w.hit('taiko', 0, time + 2 * beat, 48);
      w.hit('frame', 0, time + beat, 70);
      w.hit('frame', 0, time + 3 * beat, 74);
      w.hit('frame', 0, time + 3.5 * beat, 60);
      w.note('timpani', 0, time, 0.8, 'D2', 48);
      w.note('timpani', 0, time + 2 * beat, 0.8, nth % 2 === 0 ? 'A2' : 'Bb2', 44);
    });
    phrase(w, 'horn', come + 0.25, { tune: CALL, beat, until: go, stop: close, loud: 92, swell: 10 });
    phrase(w, 'cello', come + 0.25, { tune: CALL, beat, until: go, stop: close, loud: 88, legato: 1 });
    w.hit('boom', 0, go, 64);
  },
  // The changed ruin: no beat, the harmony gone wrong. The bass falls by half steps under the organ's D minor turning
  // to D, E flat, A flat; the glass's E flat and the high voices' G sharp held over the cello's lament, the strings
  // sinking under it.
  changed(w, { open, come, go, close }) {
    chords(w, 'organ', open, close, ['D3 F3 A3', 'D3 Eb3 Ab3', 'C#3 E3 G3 Bb3'], 64, 10);
    chords(w, 'bass', open, close, ['D2', 'C#2', 'C2', 'B1'], 56, 6);
    chords(w, 'choir', come, close, ['A3 D4', 'Ab3 Eb4', 'G3 Bb3 E4'], 66, 14);
    hold(w, 'glass', come, close, 'Eb4', 46);
    hold(w, 'high', come + 2, close, 'G#4', 46);
    phrase(w, 'cello', come + 0.6, {
      tune: tune('A3:2 Bb3:2 | A3:1.5 G#3:.5 A3:2 | F3:2 E3:2 | Eb3:2 D3:2'),
      beat: 0.55,
      until: go,
      stop: close,
      loud: 98,
      swell: 12,
    });
    phrase(w, 'strings', come + 1.7, {
      tune: tune('F3:2 Eb3:2 | D3:2 C#3:2 | C3:2 B2:2 | Bb2:4'),
      beat: 0.55,
      until: go,
      stop: close,
      loud: 74,
      swell: 12,
    });
  },
  // Saltmere's chart under the lamp: still again, the theme's answer on the cello over the organ and a bass that
  // moves with it, the harp picking each chord like a harpsichord, the choir held under, the strings answering.
  charts(w, { open, come, go, close }) {
    const beat = 1.1;
    const harmony = ['Bb3 D4 F4', 'Bb3 D4 G4', 'A3 C4 F4', 'A3 D4 F4'];
    hold(w, 'organ', open, come, 'A3 D4 F4', 58);
    chords(w, 'organ', come, come + 8 * beat, harmony, 60, 6);
    hold(w, 'organ', come + 8 * beat, close, 'A3 C#4 E4', 64);
    hold(w, 'bass', open, come, 'D2', 52);
    chords(w, 'bass', come, come + 8 * beat, ['Bb1', 'G1', 'F2', 'D2'], 52, 6);
    hold(w, 'bass', come + 8 * beat, close, 'A1', 58);
    chords(w, 'choir', come, come + 8 * beat, ['D4 F4', 'D4 G4', 'C4 F4', 'D4 F4'], 56, 6);
    hold(w, 'choir', come + 8 * beat, close, 'C#4 E4', 62);
    picking(w, come, come + 8 * beat, beat / 2, ['D4 F4 Bb4 F4', 'D4 G4 Bb4 G4', 'C4 F4 A4 F4', 'D4 F4 A4 F4'], 60, {
      order: [0, 1, 2, 1],
      until: go,
    });
    phrase(w, 'cello', come + 0.3, { tune: ANSWER, beat, until: go, stop: close, loud: 100, swell: 10 });
    phrase(w, 'strings', come + 0.3 + 4 * beat, {
      tune: tune('A3:2 F3:2 | E3:2 D3:1 E3:1 | C#3:4'),
      beat,
      until: go,
      stop: close,
      loud: 76,
      swell: 10,
    });
  },
  // The Grey Tithe: its motif, cold and measured, on the horn and then the cello with it, a march of the bass on the
  // beat, a timpani each bar and the frame drum and the low taiko keeping step, the choir's open fifth, one bell, the
  // spiccato strings coming in as it nears.
  tithe(w, { open, come, go, close }) {
    const beat = 0.65;
    w.note('bells', 0, come, 3, 'A4', 48);
    chords(w, 'organ', open, close, ['D3 A3', 'D3 A3', 'Eb3 Bb3', 'D3 A3'], 62, 10);
    chords(w, 'choir', open, close, ['D4 A4', 'D4 A4', 'Bb3 Eb4', 'D4 A4'], 72, 14);
    const march = ['D2', 'D2', 'Eb2', 'Eb2', 'D2', 'C2', 'D2', 'D2'];
    pulse(open, close, beat, (nth, time) => w.note('bass', 0, time, beat * 0.8, march[nth % march.length] ?? 'D2', 62));
    const first = phrase(w, 'horn', come + 0.1, { tune: TITHE_MOTIF, beat, until: go, stop: close, loud: 100 });
    phrase(w, 'horn', first, { tune: TITHE_MOTIF, beat, until: go, stop: close, loud: 106, swell: 8 });
    phrase(w, 'cello', first, { tune: TITHE_MOTIF, beat, until: go, stop: close, loud: 92, legato: 1 });
    pulse(come + 0.1, go + 0.5, 4 * beat, (nth, time) => {
      w.note('timpani', 0, time, 0.8, 'D2', 76 + Math.min(12, nth * 3));
      w.hit('heart', 0, time + 2 * beat, 64);
      w.hit('frame', 0, time + beat, 62);
      w.hit('frame', 0, time + 3 * beat, 66);
    });
    pulse(first, go + 0.5, beat / 2, (nth, time) =>
      w.note('ostinato', 0, time, 0.18, nth % 8 === 4 ? 'Eb3' : 'D3', nth % 2 === 0 ? 84 : 70),
    );
  },
  // The ledger: the Tithe's motif kept in a ticking pulse, the clock's wood a second apart, the harp and the plucked
  // strings counting between the ticks, the bass stepping, the cello telling the motif over the organ.
  ledger(w, { open, come, go, close }) {
    hold(w, 'organ', open, close, 'D3 F3 A3', 60);
    chords(w, 'choir', come, close, ['F3 D4', 'Eb3 C4', 'F3 D4'], 64, 10);
    const steps = ['D2', 'Eb2', 'D2', 'C2'];
    pulse(open, close, 1, (nth, time) => w.note('bass', 0, time, 0.8, steps[nth % steps.length] ?? 'D2', 60));
    pulse(come, go + 1, 1, (nth, time) => w.hit(nth % 4 === 0 ? 'tock' : 'tick', 0, time, nth % 4 === 0 ? 84 : 66));
    pulse(come, go, 1, (nth, time) => {
      w.note('ostinato', 0, time + 0.5, 0.2, nth % 4 === 3 ? 'Eb3' : 'D3', 78);
      w.note('harp', 0, time + 0.25, 0.6, ['A3', 'F4', 'D4', 'F4'][nth % 4] ?? 'A3', 64);
      w.note('harp', 0, time + 0.75, 0.6, ['D4', 'A3', 'Eb4', 'A3'][nth % 4] ?? 'D4', 60);
    });
    phrase(w, 'cello', come + 0.5, { tune: TITHE_MOTIF, beat: 0.6, until: go, stop: close, loud: 100, swell: 8 });
  },
  // Thule's orders: still and grave, the Tithe's motif on the cello slow over the organ's D minor going wrong, a bass
  // falling to the dominant, the strings sinking, the ruin's glass low and soft over it, a single bell as the seal
  // gives, a timpani's tread, the fifth left open.
  orders(w, { open, come, go, close }) {
    const harmony = ['A3 D4 F4', 'A3 Eb4 F4', 'A3 D4'];
    chords(w, 'organ', open, close, harmony, 42, 8);
    const step = (close - open) / harmony.length;
    harmony.forEach((chord, nth) => {
      const [from, to] = [Math.max(come, open + nth * step), Math.min(go, open + (nth + 1) * step)];
      if (to > from) picking(w, from, to, 1.4, [chord.split(' ').reverse().join(' ')], 64, { order: [0, 1, 2] });
    });
    chords(w, 'bass', open, close, ['D2', 'F2', 'A1'], 36, 6);
    chords(w, 'choir', come, close, ['F4 A4', 'Eb4 A4', 'D4 A4'], 60, 10);
    w.note('bells', 0, come + 0.3, 3, 'D5', 32);
    phrase(w, 'cello', come + 0.5, { tune: TITHE_MOTIF, beat: 0.7, until: go, stop: close, loud: 66, swell: 8 });
    phrase(w, 'strings', come + 1.9, {
      tune: tune('F3:2 Eb3:2 | D3:2 C#3:2'),
      beat: 0.7,
      until: go,
      stop: close,
      loud: 48,
      swell: 8,
    });
    hold(w, 'glass', come + 2, close, 'Eb4', 26);
    pulse(come + 0.5, go, 2.8, (nth, time) => w.note('timpani', 0, time, 0.8, 'D2', 44 + nth * 4));
  },
  // The two ports: grand and far, a slow procession. The choir's wide chords moving (B flat, F, G minor, A) over a
  // bass that climbs, the high voices over them, the horn's and the cello's theme soft, the strings under it, the harp
  // rolling each chord, the timpani on each and swelling into Overlook.
  ports(w, { open, come, go, close }) {
    const harmony = ['Bb3 D4 F4', 'A3 C4 F4', 'Bb3 D4 G4', 'A3 C#4 E4'];
    chords(w, 'choir', open, close, harmony, 78, 10);
    chords(w, 'organ', open, close, ['F3 Bb3', 'F3 A3', 'G3 Bb3', 'E3 A3'], 60, 8);
    chords(w, 'bass', open, close, ['Bb1', 'F2', 'G2', 'A2'], 50, 8);
    chords(w, 'high', open, close, ['F4', 'F4', 'D4', 'E4'], 54, 8);
    chords(w, 'strings', open, close, ['D3', 'C3', 'Bb2', 'C#3'], 66, 10);
    const step = (close - open) / harmony.length;
    harmony.forEach((chord, nth) => {
      roll(w, open + nth * step + 0.1, `${chord} ${['D5', 'C5', 'D5', 'C#5'][nth] ?? ''}`.trim(), 68);
      w.note('timpani', 0, open + nth * step + 0.05, 0.8, ['Bb2', 'F2', 'G2', 'A2'][nth] ?? 'D2', 66 + nth * 6);
    });
    const theme = tune('D4:1.5 A3:.5 Bb3:1 A3:1 | G3:1 F3:1 E3:2 | F3:1 G3:1 A3:2');
    phrase(w, 'horn', come + 0.3, { tune: theme, beat: 0.75, until: go, stop: close, loud: 74, swell: 10 });
    phrase(w, 'cello', come + 0.3, { tune: theme, beat: 0.75, until: go, stop: close, loud: 92, swell: 10, legato: 1 });
  },
  // Overlook: the one warm resolution, the theme whole and raised to D major on the horn, the cello an octave under
  // it, the organ's and the choir's chords moving with it over a bass that moves too, the harp picking, the timpani
  // at each chord; landing home on D as the last fall begins and ringing into the black.
  overlook(w, { open, come, close, last, fall }) {
    const home = last ? fall : close - SCORE_BLEED_S;
    const ring = last ? home + RING_S : close;
    const beat = Math.min(0.9, Math.max(0.5, (home - come) / 12));
    const from = home - 12 * beat;
    const harmony = ['D3 F#3 A3', 'E3 G3 B3', 'G2 B2 D3 G3', 'D3 F#3 A3'];
    const voices = ['A3 D4', 'G3 B3', 'G3 B3 D4', 'A3 D4'];
    harmony.forEach((chord, nth) => {
      const [when, to] = [nth === 0 ? open : from + nth * 4 * beat, from + (nth + 1) * 4 * beat];
      hold(w, 'organ', when, to, chord, 56);
      hold(w, 'bass', when, to, ['D2', 'E2', 'G1', 'A1'][nth] ?? 'D2', 56);
      hold(w, 'choir', Math.max(when, come), to, voices[nth] ?? 'A3 D4', 58 + nth * 4);
      if (nth > 0) w.note('timpani', 0, when, 0.8, ['D2', 'E2', 'G2', 'A2'][nth] ?? 'D2', 62 + nth * 4);
    });
    phrase(w, 'horn', from, { tune: WHOLE, beat, until: home + 0.01, stop: ring, loud: 88, swell: 8 });
    phrase(w, 'cello', from, { tune: WHOLE_LOW, beat, until: home + 0.01, stop: ring, loud: 74, legato: 1 });
    picking(w, from, home, beat / 2, ['D4 F#4 A4 F#4', 'E4 G4 B4 G4', 'D4 G4 B4 G4'], 52, { order: [0, 1, 2, 1] });
    hold(w, 'choir', home, ring, 'D3 F#3 A3 D4', 74);
    hold(w, 'organ', home, ring, 'D3 F#3 A3', 60);
    hold(w, 'bass', home, ring, 'D2', 60);
    w.note('timpani', 0, home, 1, 'D2', 74);
    w.note('bells', 0, home, 4, 'D5', 40);
  },
};

/** A picture with no section of its own: as the chart's. */
const PLAIN = SECTIONS.expanse;

/** The pictures the score has a section for. */
export const SCORED_PICTURES: ReadonlySet<string> = new Set(Object.keys(SECTIONS));

/** The reel's score, each plate's section laid over its own seconds, played once through, never looped. */
export function reelScore(plan: ScorePlan): Song {
  const last = plan.plates.length - 1;
  const seconds = Math.max(plan.end, ...plan.plates.map((plate) => plate.close)) + RING_S + 2;
  return makeSong(
    {
      name: 'reel',
      bpm: 60,
      bars: Math.ceil(seconds / 4),
      tracks: SCORE_TRACKS,
      kit: KIT,
      level: SCORE_LEVEL,
      edge: { wrap: false, clip: true, hold: true, restrike: true },
    },
    (w) =>
      plan.plates.forEach((plate, nth) => {
        const first = nth === 0;
        const span: Span = {
          open: plate.open,
          come: plate.open + (first ? 2 : SCORE_BLEED_S),
          go: nth === last ? plan.fall : plate.close - SCORE_BLEED_S,
          close: nth === last ? plan.end : plate.close,
          last: nth === last,
          fall: plan.fall,
        };
        (SECTIONS[plate.picture] ?? PLAIN)?.(w, span);
      }),
  );
}

/** The key a note's name is, for tests that name notes. */
export const keyOf = midiNote;
