import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { MARK_FLOATS } from '../../combat/marks.ts';
import { MUZZLE_OUT } from '../../combat/tracers.ts';
import type { LinesHeard } from '../../network/anglerMessages.ts';
import { TOLD } from '../../network/seaHarbour.ts';
import { startCombatRules } from '../../rules/combatRules.ts';
import { ACT_NUMBERS, type FishingRules } from '../../rules/fishingRules.ts';
import { SLOOP_DECK, deckToWorld } from '../../ships/deck.ts';
import { linesOf } from '../seaWord.ts';
import { DeckFishing, type DeckFishingRoom, deckTip } from './deckFishing.ts';
import { CAST } from './fishWords.ts';
import { FootFishing, ROD_HELD } from './footFishing.ts';
import { schoolProps, schoolWords } from './schoolLook.ts';

const compiled = new WebAssembly.Module(
  await readFile(new URL('../../../../target/wasm32-unknown-unknown/release/room_wasm.wasm', import.meta.url)).catch(
    () => {
      throw new Error('room_wasm.wasm is not built: run `npm run wasm` first');
    },
  ),
);

/** The player's own Sloop at rest, no line out. */
const room = (lines: LinesHeard = { anglers: [], acknowledged: 0 }): DeckFishingRoom => ({
  lines,
  own: 1,
  ownShip: { hull: 0, x: 0, y: 0, pace: 0 },
  gearSent: { rodSkin: 0 },
});
/** The Sloop's starboard rail, at the middle of its length. */
const RAIL = [SLOOP_DECK.west + SLOOP_DECK.cell * SLOOP_DECK.columns - 0.3, SLOOP_DECK.north + 6, 1] as const;
const STARBOARD = Math.PI / 2;
const here = (held = false, other = false) => ({ feet: RAIL, held, menu: false, other });

test("E offers a cast off the deck only where the room's own rule meets the sea, never before another use", () => {
  const rules = startCombatRules(compiled);
  const fishing = new DeckFishing(rules);
  assert.equal(fishing.frame(room(), here(), 0), null, 'no step yet');
  fishing.tick(1, STARBOARD);
  assert.equal(fishing.frame(room(), here(), 0)?.words, CAST, 'over the starboard rail');
  assert.ok(rules.offDeck(0, [RAIL[0], RAIL[1]], STARBOARD), "the sea's own judgement agrees");
  fishing.tick(2, -STARBOARD);
  assert.equal(fishing.frame(room(), here(), 0), null, 'looking back across the deck');
  assert.equal(rules.offDeck(0, [RAIL[0], RAIL[1]], -STARBOARD), false);
  fishing.tick(3, STARBOARD);
  assert.equal(fishing.frame(room(), here(false, true), 0), null, "at the wheel or the cabin's doors, theirs first");
});

test('Use held where the cast is offered sends the rod held with the step, and casts', () => {
  const fishing = new DeckFishing(startCombatRules(compiled));
  fishing.frame(room(), here(), 0);
  fishing.tick(1, STARBOARD);
  fishing.frame(room(), here(true), 0);
  assert.equal(fishing.tick(2, STARBOARD), ROD_HELD);
  assert.ok(fishing.fishing.out, 'the line is out on the page');
  fishing.frame(room(), here(false), 0);
  assert.equal(fishing.tick(3, STARBOARD), 0, 'let go');
});

test('a cast the sea refuses is told in its own words', () => {
  const words = { kinds: new Map(), ports: [], nameOf: () => null, boardable: () => false };
  assert.deepEqual(
    linesOf(
      [
        [TOLD.CAST_REFUSED, 40, 195],
        [TOLD.CAST_REFUSED, 41, 120],
      ],
      [],
      words,
    ),
    ['Bring the ship to rest.', 'Cast at the water.'],
  );
});

/** Rules standing in for the room's: the act at it is, and the sea everywhere. */
const STILL: Pick<FishingRules, 'fishStep' | 'offDeck'> = {
  fishStep: (act) => Float64Array.from(act ?? new Float64Array(ACT_NUMBERS)),
  offDeck: () => true,
};

test("each deck line is laid into the world on its own ship as drawn, the player's on theirs; none undrawn", () => {
  // Waiting lines (phase 2) cast 6 m along the bearing 90 degrees, the player's and player 2's.
  const act = new Float64Array(ACT_NUMBERS);
  [act[0], act[5], act[6]] = [2, 6, 90];
  const line = { act, from: [1, 2, 1] as const, node: null, caught: null, sizeCm: 0, trophy: false, record: false };
  const lines = { anglers: [{ ...line, player: 1, skin: 0 }], acknowledged: 0 };
  // The player's ship heading east: each mark is the deck's own laid into the world.
  const lying = { x: 100, y: 200, heading: Math.PI / 2, scale: 1, heave: 0, pitch: 0, roll: 0 };
  const plain = new FootFishing(STILL as never);
  plain.heard(lines, 1, 0);
  const expected = plain.marks([0, 0, 5], 0, () => null);
  const fishing = new DeckFishing(STILL);
  fishing.frame(room(lines), here(), 0);
  const shown = fishing.marks(room(lines), deckToWorld(lying, 0, 0, 5), 0, lying, () => null);
  assert.ok(expected.length > 0);
  assert.equal(shown.length, expected.length);
  for (let start = 0; start < expected.length; start += MARK_FLOATS) {
    const [x = 0, y = 0, z = 0] = expected.slice(start, start + 3);
    const laid = deckToWorld(lying, x, y, z);
    laid.forEach((value, axis) => assert.ok(Math.abs((shown[start + axis] ?? 0) - value) < 1e-9, `mark ${start}`));
  }
  // Lifted 3 m by the swell, the ship holds its line's float on the sea's face all the same, not on its waterline.
  const lifted = fishing.marks(room(lines), deckToWorld(lying, 0, 0, 5), 0, { ...lying, heave: 3 }, () => null);
  assert.ok(Math.abs((lifted.at(-5) ?? 0) - (shown.at(-5) ?? 0)) < 1e-9, "the float's height in the world");
  // Another's line rides their own ship where it was drawn; with their ship not drawn, it is not either.
  const theirs = room({ anglers: [{ ...line, player: 2, skin: 0 }], acknowledged: 0 });
  const drawn = { x: -50, y: 0, z: 0, heading: 0, pitch: 0, roll: 0, scale: 1 };
  fishing.frame(theirs, here(), 0);
  const onTheirs = fishing.marks(theirs, [-50, 0, 5], 0, lying, (player) => (player === 2 ? drawn : null));
  assert.equal(onTheirs.length, expected.length);
  assert.ok(Math.abs((onTheirs[0] ?? 0) - ((expected[0] ?? 0) - 50)) < 1e-9);
  assert.deepEqual(
    fishing.marks(theirs, [0, 0, 5], 0, lying, () => null),
    [],
  );
});

test("in the first person the player's own deck line starts at the rod's tip the hand draws, as on foot", () => {
  // A ship heading east, rolled and pitched; the eye looks east, level, from 2.6 m over its deck.
  const lying = { x: 100, y: 200, heading: Math.PI / 2, scale: 1, heave: 0.4, pitch: 0.05, roll: 0.1 };
  const shot = { eye: deckToWorld(lying, 1, 2, 2.6), yaw: Math.PI / 2, pitch: 0 };
  const tipAt = deckTip(shot, lying, 16 / 9);
  // The middle of the design screen is the look itself, carried out as a muzzle is.
  const middle = deckToWorld(lying, ...tipAt([160, 100]));
  const ahead = [shot.eye[0] + MUZZLE_OUT, shot.eye[1], shot.eye[2]];
  middle.forEach((value, axis) => assert.ok(Math.abs(value - (ahead[axis] ?? 0)) < 1e-9, `axis ${axis}`));
  // The line is the one the line ashore draws from that tip, laid into the world from the deck's frame (a ship lying
  // level on a calm sea, as the line ashore knows no swell).
  const level = { ...lying, pitch: 0, roll: 0, heave: 0 };
  const levelTip = deckTip({ ...shot, eye: deckToWorld(level, 1, 2, 2.6) }, level, 16 / 9);
  const act = new Float64Array(ACT_NUMBERS);
  [act[0], act[5], act[6]] = [2, 6, 90];
  const line = { act, from: [1, 2, 1] as const, node: null, caught: null, sizeCm: 0, trophy: false, record: false };
  const lines = { anglers: [{ ...line, player: 1, skin: 0 }], acknowledged: 0 };
  const plain = new FootFishing(STILL as never);
  plain.heard(lines, 1, 0);
  const expected = plain.marks([1, 2, 2.6], 0, () => null, levelTip);
  const fishing = new DeckFishing(STILL);
  fishing.frame(room(lines), here(), 0);
  const eye = deckToWorld(level, 1, 2, 2.6);
  const shown = fishing.marks(room(lines), eye, 0, level, () => null, levelTip);
  assert.equal(shown.length, expected.length);
  for (let start = 0; start < expected.length; start += MARK_FLOATS) {
    const [x = 0, y = 0, z = 0] = expected.slice(start, start + 3);
    const laid = deckToWorld(level, x, y, z);
    laid.forEach((value, axis) => assert.ok(Math.abs((shown[start + axis] ?? 0) - value) < 1e-9, `mark ${start}`));
  }
  const figure = fishing.marks(room(lines), eye, 0, level, () => null);
  assert.notDeepEqual(figure.slice(0, 3), shown.slice(0, 3), "not the figure's hand");
});

test("a school is drawn where the sea tells it, its broken water, leaping fish and birds; and its word's way", () => {
  const props = schoolProps([1_000, -2_000], 0.5, 2);
  assert.equal(props[0]?.module, 'school-foam');
  assert.deepEqual(props[0]?.at, [1_000, -2_000, 0]);
  assert.ok(props.some((prop) => prop.module === 'school-bird'));
  assert.equal(schoolWords([0, 0], [[0, -1_000]]), 'A school rises to the north');
  assert.equal(schoolWords([0, 0], [[1_000, 1_000]]), 'A school rises to the south-east');
  assert.equal(schoolWords([0, 0], [[0, -4_000]]), null, 'past what the sea tells of');
});
