import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SCORE_BLEED_S, type ScorePlan, SCORED_PICTURES, TITHE_MOTIF, WHOLE, reelScore } from './reelScore.ts';
import { PERCUSSION_CHANNEL as DRUMS } from './fmBank.ts';
import { CEILING_NOTE, midiNote } from './score.ts';

const PICTURES = ['expanse', 'coast', 'burned', 'changed', 'charts', 'tithe', 'ledger', 'ports', 'overlook'];
/** Nine plates of twelve seconds, each bleeding into the next, and the last falling into the black. */
const PLAN: ScorePlan = {
  plates: PICTURES.map((picture, nth) => ({ picture, open: nth * 9.4, close: nth * 9.4 + 12 })),
  fall: 8 * 9.4 + 12 - 2,
  end: 8 * 9.4 + 12,
};
const song = reelScore(PLAN);
const seconds = (tick: number) => tick * song.secondsPerTick;
/** The notes sounding from `from` to `to` seconds, on a track by its cue. */
const onCue = (cue: string, from = 0, to = Infinity) => {
  const channel = song.tracks.find((track) => track.sample?.cue === cue)?.channel;
  return song.notes.filter((note) => note.channel === channel && seconds(note.tick) >= from && seconds(note.tick) < to);
};
const drums = (from: number, to: number) =>
  song.notes.filter((note) => note.channel === DRUMS && seconds(note.tick) >= from && seconds(note.tick) < to);
const tuneKeys = (bars: typeof WHOLE) => bars.flat().flatMap(([note]) => (note === null ? [] : [note]));
const span = (nth: number) => PLAN.plates[nth] ?? { open: 0, close: 0 };

test('every picture of the introduction has a section of its own, played once and never looped', () => {
  for (const picture of PICTURES) assert.ok(SCORED_PICTURES.has(picture), picture);
  assert.equal(song.form, undefined, 'no takes');
  assert.ok(seconds(song.durationTicks) >= PLAN.end, 'the song outlasts the reel');
  assert.ok(
    song.notes.every((note) => note.channel === DRUMS || note.note <= CEILING_NOTE),
    'nothing over B5',
  );
});

test("each plate's section is laid over its plate alone, from its bleed in to its bleed out, so each hands over under the bleed", () => {
  // Each plate's music begins as it begins to bleed in, and the plate before it is still sounding a second into
  // that bleed, a note it struck held over the hand-over (or rung on, struck again by the next).
  for (let nth = 0; nth < PICTURES.length; nth++) {
    const { open } = span(nth);
    assert.ok(
      song.notes.some((note) => Math.abs(seconds(note.tick) - open) < 0.02),
      `plate ${nth + 1} begins with its bleed`,
    );
    if (nth === 0) continue;
    const before = song.notes.filter((note) => seconds(note.tick) < open - 0.02);
    assert.ok(
      before.some((note) => seconds(note.tick + note.duration) >= open + 1),
      `plate ${nth} hands over under the bleed`,
    );
  }
  const last = Math.max(...song.notes.map((note) => seconds(note.tick + note.duration)));
  assert.ok(last > PLAN.end, 'the last rings on into the black');
  for (const note of song.notes) {
    const time = seconds(note.tick);
    assert.ok(time >= 0 && time < PLAN.end, `nothing before the first plate or after the black: ${time}`);
  }
});

test('the open is sparse: the chart has the drone and a lone line, far fewer notes than the fire or Overlook', () => {
  const count = (nth: number) =>
    song.notes.filter((note) => {
      const time = seconds(note.tick);
      return time >= span(nth).open + SCORE_BLEED_S && time < span(nth).close - SCORE_BLEED_S;
    }).length;
  assert.ok(count(0) * 4 < count(2), `the chart ${count(0)}, the fire ${count(2)}`);
  assert.ok(count(0) * 3 < count(8), `the chart ${count(0)}, Overlook ${count(8)}`);
  // The cello tells the theme's head: D, A, B flat, A.
  const cello = onCue('music.cello', span(0).open, span(0).close).map((note) => note.note % 12);
  assert.deepEqual(cello, [2, 9, 10, 9]);
});

test('the fire is harsh and low, a beat under it; the changed ruin has no beat at all, its harmony gone wrong', () => {
  const fire = drums(span(2).open, span(2).close);
  assert.ok(fire.length >= 6, 'the fire has its taiko');
  const ostinato = onCue('music.cello.short', span(2).open, span(2).close);
  assert.ok(ostinato.length > 20 && ostinato.every((note) => note.note <= midiNote('Eb2')), 'low strings driving');
  assert.ok(
    ostinato.some((note) => note.note === midiNote('Eb2')),
    'D rubbing against E flat',
  );
  const ruin = { from: span(3).open + SCORE_BLEED_S, to: span(3).close - SCORE_BLEED_S };
  assert.equal(drums(ruin.from, ruin.to).length, 0, 'no beat at the ruin');
  assert.equal(onCue('music.cello.short', ruin.from, ruin.to).length, 0, 'no pulse');
  const glass = onCue('music.glass', span(3).open, span(3).close).map((note) => note.note % 12);
  assert.ok(glass.includes(3), 'the glass holds E flat over the drone D: a minor ninth');
  assert.ok(
    onCue('music.choir.high', span(3).open, span(3).close).some((note) => note.note % 12 === 8),
    'and the tritone',
  );
});

test("the Tithe's motif is cold and measured on the horn, and the ledger keeps it in a ticking pulse a second apart", () => {
  const motif = tuneKeys(TITHE_MOTIF);
  const horn = onCue('music.horn', span(5).open, span(5).close).map((note) => note.note);
  assert.deepEqual(horn.slice(0, motif.length), motif);
  const ledger = { from: span(6).open + SCORE_BLEED_S, to: span(6).close - SCORE_BLEED_S };
  const ticks = drums(ledger.from, ledger.to).map((note) => seconds(note.tick));
  assert.ok(ticks.length >= 4);
  for (let i = 1; i < ticks.length; i++)
    assert.ok(Math.abs((ticks[i] ?? 0) - (ticks[i - 1] ?? 0) - 1) < 0.01, 'a tick a second');
  const cello = onCue('music.cello', span(6).open, span(6).close).map((note) => note.note);
  assert.deepEqual(cello.slice(0, 3), motif.slice(0, 3), 'the motif kept on the cello');
});

test('the two ports are grand and far, the choir wide; Overlook is the one warm resolution, the theme whole and raised, landing home as the last fall begins', () => {
  const choir = onCue('music.choir.low', span(7).open, span(7).close);
  assert.ok(new Set(choir.map((note) => seconds(note.tick).toFixed(1))).size >= 4, 'its chords move');
  assert.ok(
    choir.every((note) => note.velocity <= 80),
    'far: none of it loud',
  );
  const horn = onCue('music.horn', span(8).open, PLAN.end);
  assert.deepEqual(
    horn.map((note) => note.note),
    tuneKeys(WHOLE),
    'the theme whole, raised to D major',
  );
  const home = horn.at(-1);
  assert.ok(home && Math.abs(seconds(home.tick) - PLAN.fall) < 0.02, 'home on D as the fall begins');
  const raised = song.notes.filter((note) => seconds(note.tick) >= span(8).open);
  assert.ok(
    raised.every((note) => note.channel === DRUMS || ![3, 5, 10].includes(note.note % 12)),
    'no minor colour',
  );
});
