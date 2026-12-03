import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { ROD_PHASES, SWING_SECONDS, type ForgeMoves, skillMove } from './skillMoves.ts';

// The forge's index as the figures workflow publishes the four moves (felling.py and its fellows' frames).
const FRAMES: Record<string, number> = { fell: 4, quarry: 4, reap: 4, angle: 6 };
const published: ForgeMoves = { drawsWhole: (anim) => anim in FRAMES, frames: (anim) => FRAMES[anim] ?? 1 };

test('each swung tool plays its own move round and round for as long as the work goes on', () => {
  const swing = SWING_SECONDS.forestry;
  const frames = [0, 0.3, 0.6, 0.9, 1.2, 1.5].map((share) =>
    skillMove({ skill: 'forestry', seconds: share * swing }, published),
  );
  assert.deepEqual(
    frames.map((shown) => shown?.frame),
    [0, 1, 2, 3, 0, 2],
  );
  assert.ok(frames.every((shown) => shown?.move === 'fell' && shown.prop === 'prop_woodaxe'));
  assert.deepEqual(skillMove({ skill: 'quarrying', seconds: 0 }, published), {
    move: 'quarry',
    frame: 0,
    prop: 'prop_pickaxe',
  });
  assert.deepEqual(skillMove({ skill: 'gathering', seconds: 0.5 * SWING_SECONDS.gathering }, published), {
    move: 'reap',
    frame: 2,
    prop: 'prop_sickle',
  });
});

test("the rod shows a frame for each of the line's states, bowed while a fish pulls", () => {
  const shown = ROD_PHASES.map((phase) => skillMove({ skill: 'fishing', phase }, published));
  assert.deepEqual(
    shown.map((rod) => rod?.frame),
    [0, 1, 2, 3, 4, 5],
  );
  assert.deepEqual(
    shown.map((rod) => rod?.prop),
    ['prop_rod', 'prop_rod', 'prop_rod', 'prop_rod', 'prop_rod_bent', 'prop_rod_bent'],
  );
});

test('a move the forge does not draw whole leaves the figure as it stands', () => {
  const unpublished: ForgeMoves = { drawsWhole: (anim) => anim !== 'reap', frames: () => 4 };
  assert.equal(skillMove({ skill: 'gathering', seconds: 0 }, unpublished), null);
  assert.equal(skillMove({ skill: 'fishing', phase: 'wait' }, { ...unpublished, drawsWhole: () => false }), null);
});
