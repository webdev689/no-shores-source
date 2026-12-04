import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { ROD_PHASES, SWING_SECONDS, type ForgeMoves, skillMove, workBeats } from './skillMoves.ts';
import { REAP } from './skills/reapAct.ts';
import { LANDS_S, SWING_S } from './skills/swing.ts';

// The forge's index as the figures workflow publishes the four moves (felling.py and its fellows' frames).
const FRAMES: Record<string, number> = { fell: 4, quarry: 4, reap: 4, angle: 6 };
const published: ForgeMoves = { drawsWhole: (anim) => anim in FRAMES, frames: (anim) => FRAMES[anim] ?? 1 };

test("each swung tool's move plays through as fast as the player's own swing, then rests until the next blow", () => {
  const within = (quarter: number) => (quarter / 4) * SWING_S;
  const frames = [0.5, 1.5, 2.5, 3.5].map((quarter) =>
    skillMove({ skill: 'forestry', seconds: within(quarter) }, published),
  );
  assert.deepEqual(
    frames.map((shown) => shown?.frame),
    [0, 1, 2, 3],
    "through in a swing of the player's own",
  );
  assert.ok(frames.every((shown) => shown?.move === 'fell' && shown.prop === 'prop_woodaxe'));
  const frameAt = (skill: 'forestry' | 'gathering', seconds: number) => skillMove({ skill, seconds }, published)?.frame;
  assert.equal(frameAt('forestry', SWING_S + 0.01), 0, 'at rest after it');
  assert.equal(frameAt('forestry', SWING_SECONDS.forestry - 0.01), 0, 'until the next blow');
  assert.equal(frameAt('forestry', SWING_SECONDS.forestry + within(2.5)), 2, 'which swings again');
  assert.deepEqual(skillMove({ skill: 'quarrying', seconds: 0 }, published), {
    move: 'quarry',
    frame: 0,
    prop: 'prop_pickaxe',
  });
  assert.equal(frameAt('gathering', (2.5 / 4) * REAP.swingS), 2, "a reap as fast as the player's own");
  assert.equal(skillMove({ skill: 'gathering', seconds: 0 }, published)?.prop, 'prop_sickle');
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

test("another's figure sounds each swing as it begins and each blow as it lands, a blow every swing it is seen in", () => {
  const every = SWING_SECONDS.forestry;
  assert.deepEqual(workBeats('forestry', null, 0.01), ['swing'], 'its work just begun: the first swing');
  assert.deepEqual(workBeats('forestry', 0.01, LANDS_S + 0.01), ['land'], 'then its blow lands');
  assert.deepEqual(workBeats('forestry', LANDS_S + 0.01, every - 0.01), [], 'at rest between');
  assert.deepEqual(workBeats('forestry', every - 0.01, every + 0.01), ['swing'], 'the next swing');
  assert.deepEqual(workBeats('forestry', null, SWING_S + 0.01), [], 'first heard past its first swing: nothing');
  assert.deepEqual(workBeats('gathering', null, 0.01), ['swing', 'land'], 'the sickle cuts as it is swung');
  assert.deepEqual(workBeats('gathering', 0.01, SWING_SECONDS.gathering + 0.01), ['swing', 'land'], 'and next reap');
});
