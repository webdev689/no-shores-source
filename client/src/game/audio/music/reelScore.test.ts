import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SCORE_BLEED_S, type ScorePlan, SCORED_PICTURES, TITHE_MOTIF, WHOLE, reelScore } from './reelScore.ts';
import { PERCUSSION_CHANNEL as DRUMS } from './fmBank.ts';
import { CEILING_NOTE, type Song, midiNote } from './score.ts';

const PICTURES = ['expanse', 'coast', 'burned', 'changed', 'charts', 'tithe', 'ledger', 'ports', 'overlook'];
/** Nine plates of twelve seconds, each bleeding into the next, and the last falling into the black. */
const PLAN: ScorePlan = {
  plates: PICTURES.map((picture, nth) => ({ picture, open: nth * 9.4, close: nth * 9.4 + 12 })),
  fall: 8 * 9.4 + 12 - 2,
  end: 8 * 9.4 + 12,
};
/** Thule's orders: a reel of one plate. */
const ORDERS: ScorePlan = { plates: [{ picture: 'orders', open: 0, close: 9.7 }], fall: 7.7, end: 9.7 };
const song = reelScore(PLAN);
const orders = reelScore(ORDERS);
const seconds = (tick: number, heard: Song = song) => tick * heard.secondsPerTick;
/** The notes struck from `from` to `to` seconds, on a track by its instrument. */
const onCue = (cue: string, from = 0, to = Infinity, heard: Song = song) => {
  const track = heard.tracks.find((each) => each.synth === cue);
  return heard.notes.filter(
    (note) => note.channel === track?.channel && seconds(note.tick, heard) >= from && seconds(note.tick, heard) < to,
  );
};
const drums = (from: number, to: number, heard: Song = song) =>
  heard.notes.filter(
    (note) => note.channel === DRUMS && seconds(note.tick, heard) >= from && seconds(note.tick, heard) < to,
  );
const tuneKeys = (bars: typeof WHOLE) => bars.flat().flatMap(([note]) => (note === null ? [] : [note]));
const span = (nth: number) => PLAN.plates[nth] ?? { open: 0, close: 0 };
/** A plate's own stretch, past both its bleeds. */
const own = (nth: number) => ({ from: span(nth).open + SCORE_BLEED_S, to: span(nth).close - SCORE_BLEED_S });
/** Every picture's lead: the choir. */
const LEAD = 'choir';

test('every picture of the introduction has a section of its own, played once and never looped', () => {
  for (const picture of [...PICTURES, 'orders']) assert.ok(SCORED_PICTURES.has(picture), picture);
  assert.equal(song.form, undefined, 'no takes');
  assert.ok(seconds(song.durationTicks) >= PLAN.end, 'the song outlasts the reel');
  for (const each of [song, orders])
    assert.ok(
      each.notes.every((note) => note.channel === DRUMS || note.note <= CEILING_NOTE),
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

test('each section is written out: a lead from D3 up that swells into the bleed, voices under it, a bass that moves', () => {
  PICTURES.forEach((picture, nth) => {
    const { from, to } = own(nth);
    const lead = onCue(LEAD, from, to);
    assert.ok(lead.length >= 4, `${picture}: a lead line`);
    assert.ok(
      lead.every((note) => note.note >= midiNote('D3')),
      `${picture}: its lead from D3 up`,
    );
    if (picture !== 'overlook')
      assert.ok((lead.at(-1)?.velocity ?? 0) > (lead[0]?.velocity ?? 0), `${picture}: swelling into the bleed`);
    const bass = new Set(onCue('bass', span(nth).open, span(nth).close).map((note) => note.note));
    assert.ok(bass.size >= 2, `${picture}: its bass moves`);
    const voices = new Set(
      song.notes
        .filter((note) => note.channel !== DRUMS && seconds(note.tick) >= from - 2 && seconds(note.tick) < to)
        .map((note) => note.channel),
    );
    assert.ok(voices.size >= 4, `${picture}: ${voices.size} voices`);
  });
});

test('nothing sustained rings high: a held note over A4 is only a struck one, the harp or the bells', () => {
  const cues = ['harp', 'bells', 'ostinato', 'timpani'];
  const struck = new Set(song.tracks.filter((track) => cues.includes(track.synth ?? '')).map((t) => t.channel));
  for (const each of [song, orders])
    for (const note of each.notes) {
      if (note.channel === DRUMS || struck.has(note.channel) || note.note <= midiNote('A4')) continue;
      assert.ok(seconds(note.duration, each) <= 1, `a held ${note.note} of ${seconds(note.duration, each)} s`);
    }
});

test("the harp and the bass keep to the chords: each harp string and bass note is a tone of the organ's chord sounding as it is struck", () => {
  const cue = (name: string) => song.tracks.find((track) => track.synth === name)?.channel;
  const harmony = new Set([cue('organ')]);
  const struck = new Set([cue('harp'), cue('bass')]);
  for (const [each, plan, pictures] of [
    [song, PLAN, ['expanse', 'coast', 'charts', 'ports', 'overlook']],
    [orders, ORDERS, ['orders']],
  ] as const)
    plan.plates.forEach((plate, nth) => {
      if (!pictures.some((picture) => picture === plate.picture)) return;
      const from = plate.open + (nth === 0 ? 2 : SCORE_BLEED_S);
      const to = nth === plan.plates.length - 1 ? plan.fall : plate.close - SCORE_BLEED_S;
      for (const note of each.notes) {
        const time = seconds(note.tick, each);
        if (!struck.has(note.channel) || time < from || time >= to) continue;
        const sounding = each.notes.filter((under) => {
          const [start, end] = [seconds(under.tick, each), seconds(under.tick + under.duration, each)];
          return harmony.has(under.channel) && start <= time + 0.01 && end > time + 0.05;
        });
        if (sounding.length === 0) continue;
        assert.ok(
          sounding.some((under) => under.note % 12 === note.note % 12),
          `${plate.picture}: ${note.note} at ${time.toFixed(2)} s over ${sounding.map((under) => under.note)}`,
        );
      }
    });
});

test('the chart is still and the theme is told: no beat, the choir telling its head, D, A, B flat, A', () => {
  assert.equal(drums(own(0).from, own(0).to).length, 0, 'no beat at the chart');
  const choir = onCue('choir', span(0).open, span(0).close).map((note) => note.note % 12);
  assert.deepEqual(choir.slice(0, 4), [2, 9, 10, 9]);
  assert.equal(drums(own(4).from, own(4).to).length, 0, "no beat at Saltmere's chart");
});

test('the fire is driven: war drums under the strings hammering D against E flat; the changed ruin has no beat at all, its harmony gone wrong', () => {
  const fire = own(2);
  const hits = drums(fire.from, fire.to);
  assert.ok(hits.length >= 12, `the fire has its war drums: ${hits.length}`);
  assert.ok(new Set(hits.map((note) => note.note)).size >= 2, 'more than one drum');
  const ostinato = onCue('ostinato', fire.from, fire.to);
  assert.ok(ostinato.length > 20, 'the strings driving');
  assert.ok(
    ostinato.every((note) => note.note >= midiNote('D4')),
    'in the middle, where a small speaker plays it',
  );
  assert.ok(
    ostinato.some((note) => note.note === midiNote('Eb4')),
    'D rubbing against E flat',
  );
  const ruin = own(3);
  assert.equal(drums(ruin.from, ruin.to).length, 0, 'no beat at the ruin');
  assert.equal(onCue('ostinato', ruin.from, ruin.to).length, 0, 'no pulse');
  const glass = onCue('glass', span(3).open, span(3).close).map((note) => note.note % 12);
  assert.ok(glass.includes(3), 'the glass holds E flat over the D: a minor ninth');
  assert.ok(
    onCue('high', span(3).open, span(3).close).some((note) => note.note % 12 === 8),
    'and the tritone',
  );
});

test("the Tithe's motif is chanted by the choir over a march, and the ledger keeps a ticking pulse a second apart", () => {
  const motif = tuneKeys(TITHE_MOTIF);
  const chant = onCue('choir', own(5).from, span(5).close).map((note) => note.note);
  assert.deepEqual(chant.slice(0, motif.length), motif);
  assert.ok(drums(own(5).from, own(5).to).length >= 6, 'the Tithe keeps step');
  const ledger = own(6);
  const ticks = drums(ledger.from, ledger.to).map((note) => seconds(note.tick));
  assert.ok(ticks.length >= 2);
  for (let i = 1; i < ticks.length; i++)
    assert.ok(Math.abs((ticks[i] ?? 0) - (ticks[i - 1] ?? 0) - 1) < 0.01, 'a tick a second');
  const count = onCue('choir', own(6).from, span(6).close).map((note) => note.note);
  assert.deepEqual(count.slice(0, 3), [motif[0], motif[2], motif[0]], "the motif's turn, D, E flat, D, on the choir");
});

test('no horn anywhere, and no tune told twice: each picture its own line on the choir', () => {
  assert.equal(onCue('horn').length, 0, 'no horn');
  assert.equal(onCue('horn', 0, Infinity, orders).length, 0, 'none at the orders');
  const lines = PICTURES.map((unused, nth) =>
    onCue('choir', own(nth).from, own(nth).to)
      .slice(0, 5)
      .map((note) => note.note)
      .join(' '),
  );
  assert.equal(new Set(lines).size, lines.length, `each picture's line its own: ${lines.join(' / ')}`);
});

test('the two ports are grand and far, the high voices under the hymn; Overlook is the one warm resolution, the theme whole and raised on the choir, landing home as the last fall begins', () => {
  const hymn = onCue('choir', span(7).open, own(7).to);
  const high = onCue('high', span(7).open, span(7).close);
  assert.ok(new Set(high.map((note) => seconds(note.tick).toFixed(1))).size >= 4, 'its chords move');
  assert.ok(
    Math.max(...high.map((note) => note.velocity)) < Math.min(...hymn.map((note) => note.velocity)),
    'far: the high voices under the hymn',
  );
  const raised = onCue('choir', span(8).open, PLAN.end);
  assert.deepEqual(
    raised.map((note) => note.note),
    tuneKeys(WHOLE),
    'the theme whole, raised to D major',
  );
  const home = raised.at(-1);
  assert.ok(home && Math.abs(seconds(home.tick) - PLAN.fall) < 0.02, 'home on D as the last fall begins');
  const after = song.notes.filter((note) => seconds(note.tick) >= span(8).open);
  assert.ok(
    after.every((note) => note.channel === DRUMS || ![3, 5, 10].includes(note.note % 12)),
    'no minor colour',
  );
  const [first, second] = tuneKeys(WHOLE);
  const before = onCue('choir', 0, span(8).open).map((note) => note.note);
  assert.ok(
    !before.some((note, nth) => note === first && before[nth + 1] === second),
    'the theme raised only over Overlook',
  );
});

test('the choir breathes with the teller: softer where a note begins under a line, fuller in the breath between', () => {
  const told = { ...PLAN, lines: [{ start: 3, end: 6 }] };
  const breathing = reelScore(told);
  const sung = (heard: Song, from: number, to: number) => onCue('choir', from, to, heard).map((note) => note.velocity);
  const [under, plain] = [sung(breathing, 3, 6), sung(song, 3, 6)];
  assert.ok(
    under.length > 0 && under.every((loud, nth) => loud < (plain[nth] ?? 0)),
    `under the line: ${under} < ${plain}`,
  );
  const [between, still] = [sung(breathing, 6.1, 9), sung(song, 6.1, 9)];
  assert.ok(between.length > 0 && between.every((loud, nth) => loud > (still[nth] ?? 0)), 'fuller between');
});

test("Thule's orders: still and grave, the Tithe's motif sung slow over a bass that falls, voices under it", () => {
  const [from, to] = [ORDERS.plates[0]?.open ?? 0, ORDERS.fall];
  assert.equal(drums(from, to, orders).length, 0, 'no beat');
  const choir = onCue('choir', from, to, orders);
  assert.deepEqual(choir.map((note) => note.note).slice(0, 4), tuneKeys(TITHE_MOTIF).slice(0, 4));
  assert.ok((choir.at(-1)?.velocity ?? 0) > (choir[0]?.velocity ?? 0), 'swelling');
  const bass = onCue('bass', from, ORDERS.end, orders).map((note) => note.note);
  assert.ok(new Set(bass).size >= 3 && (bass.at(-1) ?? 99) < (bass[0] ?? 0), 'a bass that falls');
  assert.ok(new Set(orders.notes.map((note) => note.channel)).size >= 5, 'voices under it');
});
