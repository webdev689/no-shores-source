// A reel's own score, written against its plates' times: slow, dark and grand, a low drone under a bowed line that
// is sparse at first. Each plate's picture has a section of its own, laid from the moment its plate begins to bleed
// in to the moment it has bled away, so each hands over to the next under the bleed and none is cut. The song is
// laid at a beat a second, so a note's beat is its second in the reel. The story's theme (D, A, B flat, A) runs
// through it and is heard whole, raised to D major, only over Overlook. Played once, through the reel's own player
// (game/reels/reelSound.ts), on the Drowned Vale's recorded band where its recordings have come.

import { BLEED_S } from '../../../cinema/plates/reel.ts';
import { type Song, type TrackSpec, type Tune, type Writer, makeSong, midiNote, tune } from './score.ts';
import { TRACKS } from './valeParts.ts';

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
/** How far over the music's own level the score plays: measured offline on the FM bank, its loudest sections
 *  between lines some -27 dBFS at the first Music volume, the chart's and the ledger's some -35. */
const SCORE_LEVEL = 2;
/** How far each picture's section is lifted, dB: measured as the introduction plays on the recorded band, so each
 *  section stands level with its plate's sounds, the burning port a little over them and Overlook's ending more;
 *  the owner heard the quiet sections as no music at all. */
export const SECTION_LIFT_DB: Readonly<Record<string, number>> = {
  burned: -3.5,
  changed: 4.5,
  charts: 12,
  tithe: 12,
  ledger: 14,
  ports: 13.5,
  overlook: 9,
  orders: 12,
};
/** How long the last chord rings on into the black once the reel has reached it, seconds. */
const RING_S = 4;

const HARP: TrackSpec = {
  program: 46,
  volume: 84,
  pan: 34,
  role: 'bed',
  voice: { release: 1.2 },
  sample: { cue: 'music.harp', attack: 0.003, release: 1.4 },
};
const SCORE_TRACKS = { ...TRACKS, harp: HARP };
type Track = keyof typeof SCORE_TRACKS;
type Drum = 'tick' | 'tock' | 'boom' | 'heart';
type Write = Writer<Track, Drum>;

/** The ledger's clock: a low wood ticking and a higher one tocking, both dead within a tenth of a second; the boom
 *  and a low taiko for the fire. */
const KIT = {
  volume: 92,
  role: 'pulse',
  keys: { tick: 77, tock: 76, boom: 35, heart: 87 },
  drums: {
    tick: { hz: 1100, decay: 0.05, gain: 0.5 },
    tock: { hz: 1350, decay: 0.04, gain: 0.4 },
    boom: { hz: 38, decay: 1.4, gain: 1.1, drop: 0.6, click: 0.1 },
    heart: { hz: 52, decay: 0.5, gain: 1, drop: 0.75, click: 0.12 },
  },
  samples: { boom: { cue: 'music.boom' }, heart: { cue: 'music.taiko', shift: -7, gain: 0.8 } },
} as const;

/** The theme, its answer, the Tithe's motif (cold, measured, turning on the flat second) and the theme raised. */
const HEAD = tune('D3:1.5 A3:.5 Bb3:2 | A3:3');
const ANSWER = tune('F3:1 Bb3:1 D4:1.5 C4:.5 | C4:1 A3:1 F3:2');
export const TITHE_MOTIF = tune('D3:1 D3:1 Eb3:2 | D3:1 C3:1 D3:2');
/** The raised theme's rise and sigh, then its close home: bars one, two, seven and eight of the shore's. */
export const WHOLE = tune('D4:1.5 A4:.5 B4:1 A4:1 | G4:1 F#4:1 E4:2 | G4:1.5 B4:.5 A4:1 E4:1 | D4:4');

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
 *  past `until`, and none held past `stop`. */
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
    legato = 0.95,
  }: {
    tune: Tune;
    beat: number;
    until: number;
    stop: number;
    loud: number;
    legato?: number;
  },
): number {
  let time = start;
  for (const bar of bars)
    for (const [note, beats] of bar) {
      const length = beats * beat;
      if (time >= until) return time;
      if (note !== null) w.note(track, 0, time, Math.max(0.1, Math.min(length * legato, stop - time)), note, loud);
      time += length;
    }
  return time;
}

/** Struck every `every` seconds from `from` while before `to`: the index and the time of each. */
function pulse(from: number, to: number, every: number, strike: (nth: number, time: number) => void): void {
  for (let nth = 0, time = from; time < to - 1e-9; nth++, time = from + nth * every) strike(nth, time);
}

/** Each picture's section. A section's held notes span the plate whole, so they overlap the next plate's under the
 *  bleed; its lines begin once the plate has come and none is begun once it begins to go. */
const SECTIONS: Readonly<Record<string, (w: Write, span: Span) => void>> = {
  // The old chart: a quiet open, the drone alone, then the cello's head of the theme, a far bell and a harp's drop.
  expanse(w, { open, come, go, close }) {
    hold(w, 'drone', open, close, 'D2', 74);
    w.note('bells', 0, come + 0.4, 3, 'D5', 34);
    phrase(w, 'cello', come + 1.2, { tune: HEAD, beat: 1.3, until: go, stop: close, loud: 74 });
    w.note('harp', 0, go - 1.6, 2.5, 'A3', 40);
    w.note('harp', 0, go - 0.8, 3, 'D4', 36);
  },
  // The harbour: warmer, F major's light under the drone, the harp rolling, the horn answering the theme.
  coast(w, { open, come, go, close }) {
    const middle = (come + go) / 2;
    hold(w, 'drone', open, close, 'F2', 68);
    hold(w, 'organ', open, middle, 'F3 A3 C4', 58);
    hold(w, 'organ', middle, close, 'Bb2 D3 F3', 58);
    hold(w, 'bass', come, middle, 'F2', 62);
    hold(w, 'bass', middle, close, 'Bb1', 62);
    const chords = ['F3 A3 C4 F4', 'Bb2 D3 F3 Bb3'];
    pulse(come, go, 0.5, (nth, time) => {
      const tones = (chords[time < middle ? 0 : 1] ?? '').split(' ');
      w.note('harp', 0, time, 1.6, tones[[0, 1, 2, 3, 2, 1][nth % 6] ?? 0] ?? 'F3', nth % 6 === 0 ? 58 : 48);
    });
    phrase(w, 'horn', come + 0.5, { tune: ANSWER, beat: 1.1, until: go, stop: close, loud: 72 });
  },
  // The burning port: harsh and low, the low strings driving D against E flat, the taiko under them, the choir's
  // cluster held, a boom as it comes.
  burned(w, { open, come, go, close }) {
    hold(w, 'drone', open, close, 'D2', 78);
    hold(w, 'bass', open, close, 'D1', 72);
    hold(w, 'choir', come, close, 'D3 Eb3 A3', 64);
    w.hit('boom', 0, come, 100);
    pulse(come, go + 1, 0.25, (nth, time) => {
      const accent = nth % 4 === 0;
      w.note('ostinato', 0, time, 0.2, nth % 8 === 6 ? 'Eb2' : 'D2', accent ? 86 : 62);
    });
    pulse(come, go, 2, (nth, time) => {
      w.hit('heart', 0, time, 82);
      w.hit('heart', 0, time + 0.5, 62);
      w.note('timpani', 0, time + 1, 0.8, 'D2', 74);
    });
    phrase(w, 'horn', come + 2, { tune: tune('Bb2:2 A2:4 | Bb2:2 A2:4'), beat: 1, until: go, stop: close, loud: 80 });
  },
  // The changed ruin: the harmony goes wrong, a held hum and no beat; the drone's D under the glass's E flat and the
  // high voices' G sharp, the organ's cluster, the cello falling a half step.
  changed(w, { open, come, go, close }) {
    hold(w, 'drone', open, close, 'D2', 76);
    hold(w, 'organ', open, close, 'D3 Eb3 Ab3', 54);
    hold(w, 'glass', come, close, 'Eb4', 58);
    hold(w, 'high', come + 2, close, 'G#4', 50);
    w.note('cello', 0, come + 3, Math.max(1, (go - come - 3) / 2), 'A3', 64);
    w.note('cello', 0, (come + 3 + go) / 2, Math.max(1, close - (come + 3 + go) / 2), 'G#3', 60);
  },
  // Saltmere's chart under the lamp: quiet again, the theme's answer on the cello over the organ's D minor, the harp
  // picking the chord.
  charts(w, { open, come, go, close }) {
    hold(w, 'drone', open, close, 'D2', 70);
    hold(w, 'organ', open, close, 'D3 F3 A3', 48);
    phrase(w, 'cello', come + 0.6, { tune: ANSWER, beat: 1.2, until: go, stop: close, loud: 72 });
    pulse(come + 1, go, 1.5, (nth, time) =>
      w.note('harp', 0, time, 1.4, ['D4', 'A3', 'F4', 'A3'][nth % 4] ?? 'D4', 40),
    );
  },
  // The Grey Tithe: its motif, cold and measured, on the horns low, a timpani each bar, the choir's open fifth, one
  // bell.
  tithe(w, { open, come, go, close }) {
    hold(w, 'drone', open, close, 'D2', 74);
    hold(w, 'bass', open, close, 'D2', 66);
    hold(w, 'choir', come, close, 'D3 A3', 54);
    w.note('bells', 0, come, 3, 'A4', 44);
    let time = come + 0.5;
    while (time < go) time = phrase(w, 'horn', time, { tune: TITHE_MOTIF, beat: 1, until: go, stop: close, loud: 84 });
    pulse(come + 0.5, go, 4, (nth, when) => w.note('timpani', 0, when, 0.8, 'D2', 76));
  },
  // The ledger: the Tithe's motif kept in a ticking pulse, the clock's wood a second apart, the low strings plucking.
  ledger(w, { open, come, go, close }) {
    hold(w, 'drone', open, close, 'D2', 70);
    pulse(come, go + 1, 1, (nth, time) => w.hit(nth % 4 === 0 ? 'tock' : 'tick', 0, time, nth % 4 === 0 ? 84 : 66));
    pulse(come, go, 1, (nth, time) => w.note('ostinato', 0, time + 0.5, 0.2, nth % 4 === 3 ? 'Eb3' : 'D3', 56));
    phrase(w, 'cello', come + 1, { tune: TITHE_MOTIF, beat: 1.5, until: go, stop: close, loud: 70 });
  },
  // Thule's orders: the drone low, the Tithe's motif on the cello alone and slow, the ruin's wrong glass high over it,
  // a single bell as the seal gives, the fifth left open.
  orders(w, { open, come, go, close }) {
    hold(w, 'drone', open, close, 'D2', 70);
    w.note('bells', 0, come + 0.3, 3, 'D5', 36);
    phrase(w, 'cello', come + 0.8, { tune: TITHE_MOTIF, beat: 1.4, until: go, stop: close, loud: 68 });
    hold(w, 'glass', come + 2, close, 'Eb5', 30);
    hold(w, 'bass', go - 1, close, 'D2 A2', 56);
  },
  // The two ports: grand and far, the choir's wide chords moving, the high voices over them, the horn's theme soft.
  ports(w, { open, come, go, close }) {
    const chords = ['Bb1 F2 D3', 'F1 C2 A2', 'G1 D2 Bb2', 'A1 E2 C#3'];
    const step = (close - open) / chords.length;
    chords.forEach((chord, nth) => {
      const from = open + nth * step;
      hold(w, 'choir', from, from + step + 0.6, chord.split(' ').slice(1).join(' '), 70);
      hold(w, 'bass', from, from + step + 0.3, chord.split(' ')[0] ?? 'D1', 68);
      w.note('timpani', 0, from + 0.05, 0.8, chord.split(' ')[1] ?? 'D2', 60);
    });
    hold(w, 'high', come, close, 'D4 F4', 50);
    phrase(w, 'horn', come + 0.5, {
      tune: tune('D3:1.5 A3:.5 Bb3:1 A3:1 | G3:1 F3:1 E3:2'),
      beat: 1.1,
      until: go,
      stop: close,
      loud: 70,
    });
  },
  // Overlook: the one warm resolution, the theme whole and raised to D major on the horn, the cello under it, the
  // organ's and the choir's chords moving with it, landing home on D as the last fall begins and ringing into the
  // black.
  overlook(w, { open, come, close, last, fall }) {
    const home = last ? fall : close - SCORE_BLEED_S;
    const ring = last ? home + RING_S : close;
    const beat = Math.min(0.9, Math.max(0.5, (home - come) / 12));
    const from = home - 12 * beat;
    hold(w, 'drone', open, ring, 'D2', 66);
    const chords = ['D3 F#3 A3', 'E3 G3 B3', 'G2 B2 D3 G3', 'D3 F#3 A3'];
    chords.forEach((chord, nth) =>
      hold(w, 'organ', nth === 0 ? open : from + nth * 4 * beat, from + (nth + 1) * 4 * beat, chord, 56),
    );
    phrase(w, 'horn', from, { tune: WHOLE, beat, until: home + 0.01, stop: ring, loud: 86 });
    phrase(w, 'cello', from, { tune: WHOLE, beat, until: home + 0.01, stop: ring, loud: 70, legato: 1 });
    pulse(from, home, beat / 2, (nth, time) =>
      w.note('harp', 0, time, 1.4, (['D3', 'A3', 'D4', 'F#4'] as const)[nth % 4] ?? 'D3', nth % 4 === 0 ? 54 : 44),
    );
    hold(w, 'choir', home, ring, 'D3 F#3 A3 D4', 72);
    hold(w, 'bass', from, ring, 'D2', 66);
    w.note('timpani', 0, home, 1, 'D2', 70);
    w.note('bells', 0, home, 4, 'D5', 40);
  },
};

/** A picture with no section of its own: the drone and the theme's head on the cello, as the chart's. */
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
