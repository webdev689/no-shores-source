// A reel's own score, written against its plates' times after Darkest Dungeon's manner: gothic and orchestral, grave
// and driven, never cheerful. The choir carries every picture's melody, a line of its own each time, softer under the
// teller's lines and fuller in the breath between them; the organ, the strings, the high voices and a drone hold the
// harmony under it, a harp plucks like a harpsichord, a bass moves, and war drums come where the picture fights. Each
// section is laid from its plate's bleed in to its bleed out, so each hands over under the bleed; the song is laid at
// a beat a second. The story's theme is heard whole, raised to D major, only over Overlook. Played once, on the
// Drowned Vale's synthesised band through the fights' press (game/reels/reelSound.ts).

import { BLEED_S } from '../../../cinema/plates/reel.ts';
import { type Song, type TrackSpec, type Tune, type Writer, makeSong, midiNote, tune } from './score.ts';
import { KIT as VALE_KIT, PRESS, TRACKS } from './valeParts.ts';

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
  /** When each of the teller's lines is typed, so the choir breathes with them. */
  readonly lines?: readonly { readonly start: number; readonly end: number }[];
}

/** How long a plate takes to bleed in, seconds: the plates' own bleed. */
export const SCORE_BLEED_S = BLEED_S;
/** How far over the music's own level the score plays. */
const SCORE_LEVEL = 2;
/** How far each picture's section is set, dB, after the press: filmed and measured so that between the teller's lines
 *  it stands about 2 dB over her voice (-35 dBFS against her -37), the still chart and ledger a decibel under that,
 *  the Tithe and the ports a decibel over, and the burning port and Overlook 2 dB over; Thule's orders 5 dB
 *  under the chart, as quiet as the dig it plays in. */
export const SECTION_LIFT_DB: Readonly<Record<string, number>> = {
  expanse: -18.5,
  coast: -17,
  burned: -17.5,
  changed: -17.5,
  charts: -18.5,
  tithe: -17,
  ledger: -18.5,
  ports: -17,
  overlook: -18.5,
  orders: -23.5,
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
  synth: 'harp',
};
/** The second cello: the strings' inner voice moving under the lead, placed apart from it. */
const STRINGS: TrackSpec = {
  program: 42,
  volume: 92,
  pan: 84,
  role: 'bed',
  voice: { attack: 0.3, decay: 0.3, sustain: 0.85, release: 0.8, index: 1.2, idxDecay: 0.9, unison: 2, cents: 7 },
  synth: 'cello',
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
  synths: {
    boom: VALE_KIT.synths.boom,
    heart: VALE_KIT.synths.heart,
    taiko: VALE_KIT.synths.taiko,
    frame: VALE_KIT.synths.frame,
  },
} as const;

/** Each picture's line for the choir, slow enough for voices to speak each note: the theme's head at the chart, the
 *  harbour's in F, the fire's cry, the ruin's lament, the chart's answer, the Tithe's chant on its motif (cold, turning
 *  on the flat second), the ledger's count, the ports' hymn, and the theme whole, raised, over Overlook. */
const HEAD = tune('D3:1.5 A3:.5 Bb3:2 | A3:2 G3:1 F3:1 | E3:1.5 F3:.5 G3:1 Bb3:1 | A3:4');
const HARBOUR = tune('C4:1.5 A3:.5 F3:1 A3:1 | Bb3:2 D4:1 F4:1 | F4:1.5 E4:.5 D4:1 A3:1 | C4:3 A3:1 | A3:4');
const FIRE = tune('D4:2 Eb4:2 | D4:2 A3:2 | Bb3:2 C4:1 D4:1 | Eb4:3 D4:1 | D4:4');
const LAMENT = tune('A3:2 Bb3:2 | A3:3 G#3:1 | F3:2 E3:2 | Eb3:2 D3:2');
const ANSWER = tune('F3:1 Bb3:1 D4:2 | C4:1 A3:1 F3:2 | G3:1 A3:1 Bb3:2 | A3:4');
export const TITHE_MOTIF = tune('D4:1 D4:1 Eb4:2 | D4:1 C4:1 D4:2');
const CHANT = tune('D4:1 D4:1 Eb4:2 | D4:1 C4:1 D4:2 | F4:1 Eb4:1 D4:1 C4:1 | D4:4');
const COUNT = tune('D4:2 Eb4:1 D4:1 | C4:2 Bb3:2 | A3:2 Bb3:1 A3:1 | A3:4');
const HYMN = tune('D4:2 F4:1 D4:1 | C4:2 A3:2 | Bb3:1 D4:1 G4:2 | E4:2 C#4:2');
/** The raised theme's rise and sigh, then its close home: bars one, two, seven and eight of the shore's. */
export const WHOLE = tune('D4:1.5 A4:.5 B4:1 A4:1 | G4:1 F#4:1 E4:2 | G4:1.5 B4:.5 A4:1 E4:1 | D4:4');

/** A plate's times: when it begins, when it has come in, when it begins to go, and when it has gone; whether it is
 *  the last plate, when the last fall begins, and when the teller's lines are typed. */
interface Span {
  readonly open: number;
  readonly come: number;
  readonly go: number;
  readonly close: number;
  readonly last: boolean;
  readonly fall: number;
  readonly lines: readonly { readonly start: number; readonly end: number }[];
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

/** How much softer the choir sings under a line of the teller's, and how much fuller in the breath between. */
const UNDER_LINE = 20;
const BETWEEN_LINES = 4;

/** How much louder or softer a note begun at `time` is played for the teller: softer under one of her lines, fuller
 *  in the breath between them. */
const breath = ({ lines }: Span, time: number): number =>
  lines.length === 0
    ? 0
    : lines.some((line) => time >= line.start - 0.2 && time < line.end)
      ? -UNDER_LINE
      : BETWEEN_LINES;

/** The choir's melody: `tune` sung from `start`, a beat `beat` seconds, each note joined to the next, none begun at
 *  or past `until` nor held past `stop`; each bar rising to its middle and easing off, the whole swelling by `swell`,
 *  and each note softer where it begins under one of the teller's lines, fuller where it begins between them. */
function sing(
  w: Write,
  span: Span,
  start: number,
  {
    tune: bars,
    beat,
    until,
    stop,
    loud,
    swell = 0,
  }: { tune: Tune; beat: number; until: number; stop: number; loud: number; swell?: number },
): number {
  let time = start;
  for (const bar of bars) {
    const barBeats = bar.reduce((sum, [, beats]) => sum + beats, 0);
    let into = 0;
    for (const [note, beats] of bar) {
      const length = beats * beat;
      if (time >= until) return time;
      const arc = 6 * Math.sin((Math.PI * (into + beats / 2)) / barBeats);
      const grown = loud + (swell * (time - start)) / Math.max(1, until - start) + arc + breath(span, time);
      if (note !== null) w.note('choir', 0, time, Math.max(0.2, Math.min(length + 0.08, stop - time)), note, grown);
      [time, into] = [time + length, into + beats];
    }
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
  // The old chart: still. The choir tells the theme's head, low and slow, over the drone, the organ's D minor walking
  // down to the dominant, the strings and the high voices held under it, the harp rolling each chord; a far bell, a
  // timpani at the turn.
  expanse(w, span) {
    const { open, come, go, close } = span;
    hold(w, 'drone', open, close, 'D2 A2', 40);
    const harmony = ['A3 D4 F4', 'A3 C4 F4', 'Bb3 D4 G4', 'A3 C#4 E4'];
    chords(w, 'organ', open, close, harmony, 50, 10);
    chords(w, 'bass', open, close, ['D2', 'C2', 'Bb1', 'A1'], 30, 8);
    chords(w, 'strings', open, close, ['F3 A3', 'F3 A3', 'G3 Bb3', 'E3 A3'], 50, 10);
    chords(w, 'high', come, close, ['A4', 'F4', 'G4', 'E4'], 40, 10);
    const step = (close - open) / harmony.length;
    ['A3 D4 F4 A4 D5', 'C3 F3 A3 C4 F4', 'D3 G3 Bb3 D4 G4', 'E3 A3 C#4 E4 A4'].forEach((chord, nth) =>
      roll(w, open + nth * step + 0.2, chord, 66),
    );
    w.note('bells', 0, come + 0.4, 3, 'D5', 34);
    sing(w, span, come + 0.5, { tune: HEAD, beat: 0.55, until: go, stop: close, loud: 80, swell: 16 });
    w.note('timpani', 0, go, 1, 'A2', 62);
  },
  // The harbour: warmer and at work, F major's light over a walking bass, the harp picking a steady line like a
  // harpsichord, the choir's own line rising over it, the strings held, a frame drum keeping the work's time; it
  // turns to the dominant as the fire comes.
  coast(w, span) {
    const { open, come, go, close } = span;
    const beat = 1.1;
    const harmony = ['A3 C4 F4', 'Bb3 D4 F4', 'A3 D4 F4', 'A3 C4 F4'];
    hold(w, 'drone', open, close, 'F2 C3', 32);
    hold(w, 'organ', open, come, 'A3 C4 F4', 48);
    chords(w, 'organ', come, come + 8 * beat, harmony, 50, 6);
    hold(w, 'organ', come + 8 * beat, close, 'A3 C#4 E4', 58);
    hold(w, 'strings', open, come, 'C3 F3', 50);
    chords(w, 'strings', come, come + 8 * beat, ['C3 F3', 'D3 F3', 'D3 F3', 'C3 F3'], 52, 6);
    hold(w, 'strings', come + 8 * beat, close, 'C#3 E3', 60);
    hold(w, 'bass', open, come, 'F2', 50);
    pulse(come, close, beat, (nth, time) => {
      const walk = ['F2', 'A2', 'Bb1', 'D2', 'D2', 'F2', 'C2', 'A1', 'A1', 'C#2', 'A1', 'E2'];
      w.note('bass', 0, time, beat * 0.9, walk[Math.min(walk.length - 1, nth)] ?? 'A1', 56);
    });
    picking(w, come, come + 8 * beat, beat / 2, ['F4 A4 C5 A4', 'F4 Bb4 D5 Bb4', 'F4 A4 D5 A4', 'F4 A4 C5 A4'], 68, {
      until: go,
    });
    pulse(come, go, 2 * beat, (nth, time) => w.hit('frame', 0, time, nth % 2 === 0 ? 64 : 52));
    sing(w, span, come + 0.3, { tune: HARBOUR, beat: 0.55, until: go, stop: close, loud: 82, swell: 12 });
    hold(w, 'high', Math.max(go - 1, come + 8 * beat), close, 'A3 E4', 54);
  },
  // The burning port: driven, the spiccato strings hammering D against E flat, the taiko and the frame drum at war
  // under them, the timpani on the strong beats, the choir crying its line over the organ, the held strings and the
  // high voices' open fifth, the boom as it comes and as it goes.
  burned(w, span) {
    const { open, come, go, close } = span;
    const beat = 0.5;
    w.hit('boom', 0, come - 0.3, 56);
    hold(w, 'drone', open, close, 'D2 A2', 48);
    chords(w, 'strings', open, close, ['D3 A3', 'Bb2 F3', 'Eb3 G3', 'D3 A3'], 64, 10);
    chords(w, 'bass', open, close, ['D2', 'Bb1', 'Eb2', 'D2'], 36, 8);
    hold(w, 'organ', come, close, 'A3 D4', 56);
    chords(w, 'high', come, close, ['A4', 'F4', 'G4', 'A4'], 58, 10);
    const row = ['D4', 'D4', 'D5', 'D4', 'Eb4', 'D4', 'C5', 'D4'];
    pulse(come - 1, go + 0.5, beat / 2, (nth, time) =>
      w.note('ostinato', 0, time, 0.2, row[nth % row.length] ?? 'D4', (nth % 4 === 0 ? 108 : 90) + breath(span, time)),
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
    sing(w, span, come + 0.25, { tune: FIRE, beat, until: go, stop: close, loud: 96, swell: 12 });
    w.hit('boom', 0, go, 64);
  },
  // The changed ruin: no beat, the harmony gone wrong. The bass falls by half steps under the organ's D minor turning
  // to D, E flat, A flat; the glass's E flat and the high voices' G sharp held over the choir's lament, the strings
  // sinking under it.
  changed(w, span) {
    const { open, come, go, close } = span;
    hold(w, 'drone', open, close, 'D2 Ab2', 36);
    chords(w, 'organ', open, close, ['D3 F3 A3', 'D3 Eb3 Ab3', 'C#3 E3 G3 Bb3'], 60, 10);
    chords(w, 'bass', open, close, ['D2', 'C#2', 'C2', 'B1'], 54, 6);
    hold(w, 'glass', come, close, 'Eb4', 46);
    hold(w, 'high', come + 2, close, 'G#4', 46);
    sing(w, span, come + 0.6, { tune: LAMENT, beat: 0.55, until: go, stop: close, loud: 88, swell: 14 });
    phrase(w, 'strings', come + 1.7, {
      tune: tune('F3:2 Eb3:2 | D3:2 C#3:2 | C3:2 B2:2 | Bb2:4'),
      beat: 0.55,
      until: go,
      stop: close,
      loud: 64,
      swell: 10,
      legato: 1,
    });
  },
  // Saltmere's chart under the lamp: still again, the choir's answer over the organ and a bass that moves with it,
  // the harp picking each chord like a harpsichord, the strings and the high voices held under.
  charts(w, span) {
    const { open, come, go, close } = span;
    const beat = 1.1;
    const harmony = ['Bb3 D4 F4', 'Bb3 D4 G4', 'A3 C4 F4', 'A3 D4 F4'];
    hold(w, 'drone', open, close, 'D2 A2', 34);
    hold(w, 'organ', open, come, 'A3 D4 F4', 54);
    chords(w, 'organ', come, come + 8 * beat, harmony, 56, 6);
    hold(w, 'organ', come + 8 * beat, close, 'A3 C#4 E4', 60);
    hold(w, 'bass', open, come, 'D2', 50);
    chords(w, 'bass', come, come + 8 * beat, ['Bb1', 'G1', 'F2', 'D2'], 50, 6);
    hold(w, 'bass', come + 8 * beat, close, 'A1', 56);
    chords(w, 'strings', come, come + 8 * beat, ['D3 F3', 'D3 G3', 'C3 F3', 'D3 F3'], 52, 6);
    hold(w, 'strings', come + 8 * beat, close, 'C#3 E3', 58);
    chords(w, 'high', come, come + 8 * beat, ['F4', 'G4', 'F4', 'F4'], 42, 6);
    picking(w, come, come + 8 * beat, beat / 2, ['D4 F4 Bb4 F4', 'D4 G4 Bb4 G4', 'C4 F4 A4 F4', 'D4 F4 A4 F4'], 58, {
      order: [0, 1, 2, 1],
      until: go,
    });
    sing(w, span, come + 0.3, { tune: ANSWER, beat: 0.65, until: go, stop: close, loud: 90, swell: 12 });
  },
  // The Grey Tithe: the choir chanting its motif, cold and measured, low and in unison, over a march of the bass on
  // the beat, a timpani each bar and the frame drum and the low taiko keeping step, the organ's open fifth, one bell,
  // the spiccato strings coming in as it nears.
  tithe(w, span) {
    const { open, come, go, close } = span;
    const beat = 0.65;
    w.note('bells', 0, come, 3, 'A4', 48);
    hold(w, 'drone', open, close, 'D2 A2', 44);
    chords(w, 'organ', open, close, ['D3 A3', 'D3 A3', 'Eb3 Bb3', 'D3 A3'], 58, 10);
    chords(w, 'strings', open, close, ['D3 A3', 'D3 A3', 'Eb3 G3', 'D3 A3'], 56, 12);
    const march = ['D2', 'D2', 'Eb2', 'Eb2', 'D2', 'C2', 'D2', 'D2'];
    pulse(open, close, beat, (nth, time) => w.note('bass', 0, time, beat * 0.8, march[nth % march.length] ?? 'D2', 60));
    const sung = sing(w, span, come + 0.1, { tune: CHANT, beat, until: go, stop: close, loud: 92, swell: 12 });
    pulse(come + 0.1, go + 0.5, 4 * beat, (nth, time) => {
      w.note('timpani', 0, time, 0.8, 'D2', 76 + Math.min(12, nth * 3));
      w.hit('heart', 0, time + 2 * beat, 64);
      w.hit('frame', 0, time + beat, 62);
      w.hit('frame', 0, time + 3 * beat, 66);
    });
    pulse(Math.min(sung, come + 8 * beat), go + 0.5, beat / 2, (nth, time) =>
      w.note('ostinato', 0, time, 0.18, nth % 8 === 4 ? 'Eb3' : 'D3', nth % 2 === 0 ? 80 : 66),
    );
  },
  // The ledger: kept in a ticking pulse, the clock's wood a second apart, the harp and the plucked strings counting
  // between the ticks, the bass stepping, the choir counting down from the Tithe's motif over the organ.
  ledger(w, span) {
    const { open, come, go, close } = span;
    hold(w, 'drone', open, close, 'D2 A2', 34);
    hold(w, 'organ', open, close, 'D3 F3 A3', 56);
    chords(w, 'strings', open, close, ['F3 A3', 'Eb3 G3', 'F3 A3'], 50, 8);
    const steps = ['D2', 'Eb2', 'D2', 'C2'];
    pulse(open, close, 1, (nth, time) => w.note('bass', 0, time, 0.8, steps[nth % steps.length] ?? 'D2', 58));
    pulse(come, go + 1, 1, (nth, time) => w.hit(nth % 4 === 0 ? 'tock' : 'tick', 0, time, nth % 4 === 0 ? 84 : 66));
    pulse(come, go, 1, (nth, time) => {
      w.note('ostinato', 0, time + 0.5, 0.2, nth % 4 === 3 ? 'Eb3' : 'D3', 74);
      w.note('harp', 0, time + 0.25, 0.6, ['A3', 'F4', 'D4', 'F4'][nth % 4] ?? 'A3', 60);
      w.note('harp', 0, time + 0.75, 0.6, ['D4', 'A3', 'Eb4', 'A3'][nth % 4] ?? 'D4', 56);
    });
    sing(w, span, come + 0.5, { tune: COUNT, beat: 0.6, until: go, stop: close, loud: 88, swell: 10 });
  },
  // Thule's orders: still and grave, the Tithe's motif sung slow and soft by the choir over the organ's D minor going
  // wrong, a bass falling to the dominant, the strings sinking, the ruin's glass low over it, a single bell as the seal
  // gives, a timpani's tread, the fifth left open.
  orders(w, span) {
    const { open, come, go, close } = span;
    const harmony = ['A3 D4 F4', 'A3 Eb4 F4', 'A3 D4'];
    hold(w, 'drone', open, close, 'D2 A2', 34);
    chords(w, 'organ', open, close, harmony, 42, 8);
    const step = (close - open) / harmony.length;
    harmony.forEach((chord, nth) => {
      const [from, to] = [Math.max(come, open + nth * step), Math.min(go, open + (nth + 1) * step)];
      if (to > from) picking(w, from, to, 1.4, [chord.split(' ').reverse().join(' ')], 60, { order: [0, 1, 2] });
    });
    chords(w, 'bass', open, close, ['D2', 'F2', 'A1'], 36, 6);
    w.note('bells', 0, come + 0.3, 3, 'D5', 32);
    sing(w, span, come + 0.5, { tune: TITHE_MOTIF, beat: 0.7, until: go, stop: close, loud: 66, swell: 10 });
    phrase(w, 'strings', come + 1.9, {
      tune: tune('F3:2 Eb3:2 | D3:2 C#3:2'),
      beat: 0.7,
      until: go,
      stop: close,
      loud: 48,
      swell: 8,
      legato: 1,
    });
    hold(w, 'glass', come + 2, close, 'Eb4', 26);
    pulse(come + 0.5, go, 2.8, (nth, time) => w.note('timpani', 0, time, 0.8, 'D2', 44 + nth * 4));
  },
  // The two ports: grand and far, a slow procession. The choir's hymn over the organ's wide chords moving (B flat, F,
  // G minor, A) with a bass that climbs, the high voices far over it, the strings under, the harp rolling each chord,
  // the timpani on each and swelling into Overlook. The chords move with the hymn, a bar of it each.
  ports(w, span) {
    const { open, come, go, close } = span;
    const beat = Math.min(0.75, Math.max(0.5, (go - come) / 14));
    const bar = 4 * beat;
    const harmony = ['Bb3 D4 F4', 'A3 C4 F4', 'Bb3 D4 G4', 'A3 C#4 E4'];
    const barAt = (nth: number) => (nth === 0 ? open : come + 0.3 + nth * bar);
    hold(w, 'drone', open, close, 'Bb1 F2', 36);
    harmony.forEach((chord, nth) => {
      const [from, to] = [barAt(nth), nth === harmony.length - 1 ? close : barAt(nth + 1) + 0.3];
      hold(w, 'organ', from, to, chord, 58 + nth * 2);
      hold(w, 'bass', from, to, ['Bb1', 'F2', 'G2', 'A2'][nth] ?? 'D2', 50 + nth * 2);
      hold(w, 'strings', from, to, ['D3 F3', 'C3 F3', 'D3 G3', 'C#3 E3'][nth] ?? 'D3', 58 + nth * 3);
      hold(w, 'high', Math.max(from, come), to, ['F4', 'F4', 'D4', 'E4'][nth] ?? 'F4', 46 + nth * 2);
      roll(w, from + 0.1, `${chord} ${['D5', 'C5', 'D5', 'C#5'][nth] ?? ''}`.trim(), 64);
      w.note('timpani', 0, from + 0.05, 0.8, ['Bb2', 'F2', 'G2', 'A2'][nth] ?? 'D2', 64 + nth * 6);
    });
    sing(w, span, come + 0.3, { tune: HYMN, beat, until: go, stop: close, loud: 90, swell: 10 });
  },
  // Overlook: the one warm resolution, the theme whole and raised to D major on the choir, the organ's chords and the
  // high voices moving with it over a bass that moves too, the strings held, the harp picking, the timpani at each
  // chord; landing home on D as the last fall begins and ringing into the black.
  overlook(w, span) {
    const { open, come, close, last, fall } = span;
    const home = last ? fall : close - SCORE_BLEED_S;
    const ring = last ? home + RING_S : close;
    const beat = Math.min(0.9, Math.max(0.5, (home - come) / 12));
    const from = home - 12 * beat;
    const harmony = ['D3 F#3 A3', 'E3 G3 B3', 'G2 B2 D3 G3', 'D3 F#3 A3'];
    hold(w, 'drone', open, ring, 'D2 A2', 36);
    harmony.forEach((chord, nth) => {
      const [when, to] = [nth === 0 ? open : from + nth * 4 * beat, from + (nth + 1) * 4 * beat];
      hold(w, 'organ', when, to, chord, 54);
      hold(w, 'bass', when, to, ['D2', 'E2', 'G1', 'A1'][nth] ?? 'D2', 54);
      hold(w, 'strings', when, to, ['F#3 A3', 'G3 B3', 'G3 B3', 'F#3 A3'][nth] ?? 'A3', 54 + nth * 3);
      hold(w, 'high', Math.max(when, come), to, ['A3 D4', 'G3 B3', 'G3 D4', 'A3 D4'][nth] ?? 'A3 D4', 46 + nth * 3);
      if (nth > 0) w.note('timpani', 0, when, 0.8, ['D2', 'E2', 'G2', 'A2'][nth] ?? 'D2', 62 + nth * 4);
    });
    sing(w, span, from, { tune: WHOLE, beat, until: home + 0.01, stop: ring, loud: 92, swell: 8 });
    picking(w, from, home, beat / 2, ['D4 F#4 A4 F#4', 'E4 G4 B4 G4', 'D4 G4 B4 G4'], 50, { order: [0, 1, 2, 1] });
    hold(w, 'high', home, ring, 'F#3 A3 D4', 64);
    hold(w, 'organ', home, ring, 'D3 F#3 A3', 58);
    hold(w, 'strings', home, ring, 'D3 A3', 60);
    hold(w, 'bass', home, ring, 'D2', 58);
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
      press: PRESS,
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
          lines: plan.lines ?? [],
        };
        (SECTIONS[plate.picture] ?? PLAIN)?.(w, span);
      }),
  );
}

/** The key a note's name is, for tests that name notes. */
export const keyOf = midiNote;
