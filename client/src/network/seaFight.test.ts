import assert from 'node:assert/strict';
import { test } from 'node:test';
import { feelOf, fightViewOf, navalEventOf, withOthers } from './seaFight.ts';

const read = (numbers: number[]) => {
  let index = 0;
  return () => numbers[index++] ?? 0;
};

test('the sea’s own events reach the fight’s feel by its kinds; a ball’s splash and hit go with its shot’s', () => {
  const sail = navalEventOf(13, read([40, 1, 2]));
  assert.deepEqual(sail && feelOf(sail), { kind: 'SailLost', tick: 40, ship: 1, sail: 2 });
  const flotsam = navalEventOf(17, read([40, 9, 5, 6, 2]));
  assert.deepEqual(flotsam && feelOf(flotsam), { kind: 'Flotsam', tick: 40, id: 9, at: [5, 6], kind_of: 'chest' });
  const hit = navalEventOf(12, read([40, 1, 4, -1, 2, 1]));
  assert.deepEqual(hit, { kind: 'Hit', tick: 40, ship: 1, at: [4, -1, 2], part: 'sail' });
  assert.equal(hit && feelOf(hit), null);
  assert.equal(navalEventOf(99, read([])), null);
  assert.equal(navalEventOf(20, read([])), null, "a fire barrel's are the fight's own");
});

/** A ship's numbers as the sea room sends them: its helm and pose, its hurts, state and fires, each battery's
 *  seconds left (port, starboard, bow, stern) and share loaded, its load, brace and fire barrels, its burst, its
 *  hull. */
const shipNumbers = (left: readonly number[], barrels: number) => [
  ...[1000, 2000, 0.5, 3, 0, 0, 0, 2],
  ...[0.1, 0, 0, 0],
  ...[240, 240, 96, 96, 10, 10],
  ...[0, 0],
  ...left,
  ...[1, 1, 1, 0.5],
  ...[0, 0, barrels],
  ...[0, 1],
  0,
];

test("a sea fight's view reads four batteries, the fire barrels afloat and left, a barrel's lay and its events, and each ball's load", () => {
  const view = [
    ...[12.5, 0],
    ...shipNumbers([0, 0, 0, 2], 3),
    ...shipNumbers([1, 0, 0, 0], 4),
    // The captain's mind: engaging, hostile, its port and bow guns run out.
    ...[1, 1, 1, 0, 1],
    // One ball aloft: where, its own radius, chain shot, half a second out, its launch.
    ...[1, 5, 6, 7, 0.07, 2, 0.5, 40, 0, 3],
    ...[1, 7, 10, 20, 0.1],
    // A stern lay: its side, elevation, reach, ring, not on target, one barrel from its mouth to where it lands.
    ...[1, 3, 0, 0, 2, 0, 1, 0, 10, 2.25, 0, 12, 0, 1, 0, 0, 12, 0, 1, 0, 0, 0, 0],
    ...[8, 20, 0, 0, 12, 0, 21, 1, 0, 1000, 2000, 0.3, 7, 4, 3, 0, 7, 3, 2, 1.5, 5, 2],
    // A gun fired heated shot, grape struck the captain's rig, and chain fell in the water.
    ...[1, 0, 1, 2, 3, 40, 0, 3, 3, 2, 1, 0, 2, 4, 5, 6, 1, 3, 7, 8, 0, 2],
  ];
  // The room sends its other captains apart: none here.
  const read = fightViewOf(withOthers(view, null));
  assert.deepEqual(read.player.guns, {
    left: [0, 0, 0, 2],
    progress: [1, 1, 1, 0.5],
    load: 'round',
    braced: false,
    barrels: 3,
  });
  assert.deepEqual([read.captain.guns.barrels, read.captain.run_out], [4, ['port', 'bow']]);
  const chain = { at: [5, 6, 7], radius: 0.07, shot: 'chain', flown: 0.5, launch: [40, 0, 3] };
  assert.deepEqual([read.others, read.balls, read.barrels], [[], [chain], [[7, 10, 20, 0.1]]]);
  assert.deepEqual(read.lay, {
    side: 'stern',
    elevation: 0,
    reach: 0,
    radius: 2,
    on_target: false,
    launches: [[0, 10, 2.25, 0, 12, 0]],
    ends: [{ time: 0, point: [0, 12, 0], water: true, strike: null }],
  });
  assert.deepEqual(read.events, [
    { kind: 'barrel', ship: 0, point: [0, 12, 0] },
    { kind: 'blast', ship: 1, by: 0, point: [1000, 2000, 0.3] },
    { kind: 'refused', why: 'no-barrels', side: 'stern' },
    { kind: 'refused', why: 'reloading', side: 'bow', left: 1.5 },
    { kind: 'run-out', side: 'bow' },
    { kind: 'muzzle', ship: 0, point: [1, 2, 3], launch: [40, 0, 3], shot: 'heated' },
    { kind: 'hit', ship: 1, by: 0, zone: 'rig', point: [4, 5, 6], shot: 'grape' },
    { kind: 'splash', point: [7, 8, 0], shot: 'chain' },
  ]);
  assert.throws(() => fightViewOf(withOthers([...view, 0], null)), /run on/);
});
