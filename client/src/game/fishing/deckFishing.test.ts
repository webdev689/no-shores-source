import assert from 'node:assert/strict';
import { test } from 'node:test';
import { schoolModules } from '../../city/schoolModules.ts';
import type { Deck } from '../../ships/deck.ts';
import { deckToWorld } from '../../ships/deck.ts';
import { deckSpot, fishesAt, onDrawnShip } from './deckFishing.ts';
import { schoolProps, schoolWords, schoolsTold } from './schoolLook.ts';

/** A deck 2 m across and 7 m long, its middle at the origin. */
const DECK: Deck = {
  west: -1,
  north: -3.5,
  cell: 0.1,
  columns: 20,
  rows: 70,
  heights: [],
  helm: [0, 2.7],
  cabin: [0, 2],
};

test('a cast off the deck is judged as the sea judges it: over the rail, at rest, out of a fight', () => {
  const starboard = Math.PI / 2;
  assert.equal(deckSpot(DECK, [0, 0], starboard, true, false), 0, 'over the starboard rail');
  assert.equal(deckSpot(DECK, [0, 0], 0, true, false), 189, 'toward the bow the point is still over the deck');
  assert.equal(deckSpot(DECK, [0, 0], starboard, false, false), 195, 'under way');
  assert.equal(deckSpot(DECK, [0, 0], starboard, true, true), 191, 'in a fight');
});

test('only the sea room tells of deck lines', () => {
  assert.equal(fishesAt({ anglers: [] }), true);
  assert.equal(fishesAt({ walk: () => undefined }), false);
  assert.equal(fishesAt(null), false);
});

test("a school is broken water with fish leaping and birds diving, drawn at the ships' size", () => {
  const middle = [1000, 2000] as const;
  const props = schoolProps(middle, 12.3, 3);
  assert.equal(props[0]?.module, 'school-foam');
  assert.deepEqual(props[0]?.at, [1000, 2000, 0]);
  const birds = props.filter((prop) => prop.module === 'school-bird');
  assert.equal(birds.length, 4);
  for (const bird of birds) assert.ok(bird.at[2] >= 1.5 * 3 - 1e-9 && bird.at[2] <= 20 * 3 + 1e-9, `${bird.at}`);
  const leaps = Array.from({ length: 100 }, (unused, step) => schoolProps(middle, step * 0.1, 1)).flat();
  assert.ok(
    leaps.some((prop) => prop.module === 'school-fish' && prop.at[2] > 1),
    'a fish leaps clear of the water',
  );
  const dives = Array.from({ length: 80 }, (unused, step) => schoolProps(middle, step * 0.1, 1)).flat();
  assert.ok(
    dives.some((prop) => prop.module === 'school-bird' && prop.at[2] < 5),
    'a bird dives near the water',
  );
  assert.deepEqual(
    schoolModules().map((module) => module.name),
    ['school-foam', 'school-fish', 'school-bird'],
  );
});

test('the sea says where the nearest school within 3 km rises', () => {
  assert.equal(schoolWords([0, 0], [[0, -2000]]), 'A school rises to the north');
  assert.equal(
    schoolWords(
      [0, 0],
      [
        [1500, 1500],
        [-100, 0],
      ],
    ),
    'A school rises to the west',
  );
  assert.equal(schoolWords([0, 0], [[2000, -2000]]), 'A school rises to the north-east');
  assert.equal(schoolWords([0, 0], [[4000, 0]]), null, 'past 3 km');
});

test("another's deck line rides their ship as it is drawn, pitched and rolled on the swell", () => {
  const lying = { x: 0, y: 0, heading: 0, scale: 2, heave: 0, pitch: 0, roll: 0 };
  const drawn = { x: 40, y: -30, z: 0.4, heading: 1, pitch: 0.12, roll: -0.08, scale: 2 };
  const rail: [number, number, number] = [1, -2, 0.6];
  const laid = onDrawnShip(lying, drawn, rail);
  const expected = deckToWorld({ ...lying, x: 40, y: -30, heading: 1, heave: 0.4, pitch: 0.12, roll: -0.08 }, ...rail);
  assert.deepEqual(laid, expected);
  const level = deckToWorld({ ...lying, x: 40, y: -30, heading: 1 }, ...rail);
  assert.notDeepEqual(laid, level, 'not laid level');
});

test('a school is named only to a player who could fish into it: at rest, in no fight, boarding no other deck', () => {
  const open = { atRest: true, fighting: false, boarding: false };
  assert.equal(schoolsTold(open), true);
  assert.equal(schoolsTold({ ...open, atRest: false }), false, 'under way');
  assert.equal(schoolsTold({ ...open, fighting: true }), false, 'in a fight');
  assert.equal(schoolsTold({ ...open, boarding: true }), false, 'on another deck or below it');
});
