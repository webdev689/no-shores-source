import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import listed from '../../../../content/audio/freesound.json' with { type: 'json' };
import { LINE_SOUNDS } from '../fishing/footFishing.ts';
import type { Vec3 } from './contact.ts';
import { LANDS_S, SWING_S } from './swing.ts';
import { cutPoint } from './treeFall.ts';
import {
  ACT_SOUNDS,
  type ActInput,
  ACT_MOST_S,
  type ActNode,
  type ActStep,
  FLASH_S,
  HINT_S,
  type Skill,
  type SkillAct,
  WALK_OFF_M,
  leastSeconds,
  offLook,
  startAct,
} from './skillAct.ts';

const DEGREE = Math.PI / 180;
const FRAME = 1 / 120;
const EYE: Vec3 = [0, 0, 1.6];
/** A tree three metres due north of the eye, a rock as far, and a patch of five plants two metres off, none as near
 *  the look's middle as another. */
const TREE: ActNode = { index: 3, shape: { kind: 'tree', foot: [0, -3, 0], radius: 0.3, height: 8 } };
const ROCK: ActNode = { index: 4, shape: { kind: 'rock', middle: [0, -3, 1.6], radius: 0.6 } };
const PLANTS: Vec3[] = [-0.6, -0.3, 0, 0.35, 0.7].map((x) => [x, -2, 0] as const);
const PATCH: ActNode = { index: 5, shape: { kind: 'patch', plants: PLANTS } };
const NODE_OF: Record<Skill, ActNode> = { forestry: TREE, quarrying: ROCK, gathering: PATCH };
/** The tilt down that looks at the trunk's near side `height` up it, and at the patch's ground. */
const atTrunk = (height: number) => Math.atan2(EYE[2] - height, 3 - 0.36);
const AT_PATCH = Math.atan2(EYE[2], 2);

/** A frame's input; the feet under the eye unless given. */
const input = (changes: Partial<ActInput> = {}): ActInput => {
  const eye = changes.eye ?? EYE;
  return {
    seconds: FRAME,
    press: false,
    held: false,
    cancel: false,
    eye,
    feet: [eye[0], eye[1], 0],
    yaw: 0,
    pitch: 0,
    ...changes,
  };
};
/** The look at the work: a metre up the trunk, the rock's heart, the patch's middle. */
const AIM: Record<Skill, Partial<ActInput>> = {
  forestry: { pitch: atTrunk(1.2) },
  quarrying: {},
  gathering: { pitch: AT_PATCH },
};

/** Plays `skill`'s act as well as it can be played: aimed at the work, attack pressed every frame (a reap's Use held).
 *  Answers its last step and when the act ended. */
function playPerfectly(skill: Skill, level: number): { last: ActStep; endedAt: number } {
  const act = startAct(skill, level, NODE_OF[skill]);
  for (let frame = 1; frame < 2000; frame++) {
    const last = act.step(input({ press: true, held: skill === 'gathering', ...AIM[skill] }));
    if (last.ended) return { last, endedAt: frame * FRAME };
  }
  return assert.fail('the act never ended');
}

/** Steps `act` for `seconds` with `changes`, answering every step. */
function run(act: SkillAct, seconds: number, changes: Partial<ActInput> = {}): ActStep[] {
  return Array.from({ length: Math.round(seconds / FRAME) }, () => act.step(input(changes)));
}

test('no act played perfectly ends before its least time; each ends done and clean, its last swing run out', () => {
  assert.deepEqual(
    [leastSeconds('forestry', 0), leastSeconds('quarrying', 0), leastSeconds('gathering', 5)].map((least) =>
      least.toFixed(2),
    ),
    ['1.35', '0.90', '2.10'],
  );
  for (const skill of ['forestry', 'quarrying', 'gathering'] as const)
    for (const level of [0, 100]) {
      const { last, endedAt } = playPerfectly(skill, level);
      assert.deepEqual([last.ended, last.clean], ['done', true], `${skill} at ${level}`);
      const least = leastSeconds(skill, PLANTS.length);
      assert.ok(endedAt >= least - 1e-9 && endedAt < least + 0.05, `${skill} at ${level} ended at ${endedAt}`);
    }
});

test('Escape or walking off stops an act and the work stands as it was; letting go of a reap waits', () => {
  const escaped = startAct('forestry', 0, TREE);
  run(escaped, SWING_S, { press: true, ...AIM.forestry });
  assert.notEqual((escaped.work.kind === 'tree' && escaped.work.cut) || null, null, 'cut');
  const stopped = escaped.step(input({ cancel: true }));
  assert.deepEqual([stopped.ended, stopped.clean, stopped.tool.strike], ['stopped', false, null]);
  assert.equal(escaped.step(input({ press: true })).ended, 'stopped', 'it stays stopped');
  assert.equal(escaped.view, null, 'the meter goes');
  assert.deepEqual(escaped.work, { kind: 'tree', cut: null, shudder: null, felled: null }, 'the cut closes');
  const idle = startAct('quarrying', 0, ROCK);
  run(idle, ACT_MOST_S - 1);
  assert.equal(idle.step(input()).ended, null, 'standing a while');
  run(idle, 1);
  assert.equal(idle.step(input()).ended, 'stopped', 'let go before the room drops it');
  const walker = startAct('quarrying', 0, ROCK);
  run(walker, SWING_S, { press: true });
  assert.equal(walker.step(input({ eye: [0, -3 + WALK_OFF_M - 0.1, 1.6] })).ended, null, 'within reach');
  assert.equal(walker.step(input({ eye: [0, -3 + WALK_OFF_M + 0.1, 1.6] })).ended, 'stopped');
  assert.equal(walker.work.kind === 'rock' && walker.work.crack, 0, 'the crack gone');
  const reaper = startAct('gathering', 0, PATCH);
  run(reaper, 0.5, { held: true, pitch: AT_PATCH });
  assert.equal(run(reaper, 2, { pitch: AT_PATCH }).at(-1)?.ended, null, 'let go, it waits');
  assert.deepEqual(reaper.work, { kind: 'patch', down: [2, 1] });
  reaper.step(input({ cancel: true }));
  assert.deepEqual(reaper.work, { kind: 'patch', down: [] }, 'the plants stand again');
  assert.throws(() => startAct('forestry', 0, ROCK));
  assert.throws(() => startAct('gathering', 0, { index: 1, shape: { kind: 'patch', plants: [] } }));
});

test('a third-person eye swung forward by the look is no step: the feet decide the bruise and the walking off', () => {
  const reap = startAct('gathering', 0, PATCH);
  reap.step(input({ held: true, pitch: AT_PATCH }));
  reap.step(input({ held: true, pitch: AT_PATCH, eye: [0.3, -1.9, 1.6], feet: [0, 0, 0] }));
  assert.equal(reap.view?.kind === 'reap' && reap.view.bruised, false, 'the eye over a plant, the feet clear');
  const rock = startAct('quarrying', 0, ROCK);
  assert.equal(rock.step(input({ eye: [0, -3 + WALK_OFF_M + 0.5, 1.6], feet: [0, 0, 0] })).ended, null, 'feet near');
  assert.equal(rock.step(input({ eye: EYE, feet: [0, -3 + WALK_OFF_M + 0.1, 0] })).ended, 'stopped', 'feet away');
});

test("a blow's tool runs with its swing, moved onto its aim, and its landing dips the hands and the look", () => {
  const act = startAct('forestry', 0, TREE);
  const first = act.step(input({ press: true, ...AIM.forestry }));
  assert.deepEqual([first.beats, first.tool.tool, first.tool.strike], [['swing'], 'woodaxe', 0]);
  const mark = first.tool.mark!;
  assert.ok(Math.abs(mark[0]) < 1e-6 && Math.abs(mark[1]) < 1e-3, 'aimed where the look is: on the crosshair');
  const steps = run(act, SWING_S + 2 * FRAME, AIM.forestry);
  const landing = steps.findIndex((step) => step.beats.includes('land'));
  assert.ok(Math.abs((landing + 1) * FRAME - LANDS_S) <= FRAME, 'it lands on the hit frame');
  const landed = steps[landing]!;
  assert.ok(
    landed.tool.dip > 0 && landed.look > 0 && landed.look <= 0.6 * DEGREE + 1e-12,
    'the hands and the look dip',
  );
  assert.deepEqual([landed.struck?.chips, landed.struck?.clean, landed.struck?.floor], [5, true, 0]);
  assert.equal(steps[landing + 20]?.tool.dip, 0, 'and come back');
  assert.deepEqual([steps.at(-1)?.tool.strike, steps.at(-1)?.tool.mark], [null, null], 'the swing ran out');
  const turned = startAct('forestry', 0, TREE);
  turned.step(input({ press: true, ...AIM.forestry }));
  const away = turned.step(input({ yaw: 10 * DEGREE, ...AIM.forestry })).tool.mark!;
  assert.ok(away[0] < -0.1, 'the look turned right: the tool stays on the cut, to its left');
  const reap = startAct('gathering', 0, PATCH).step(input({ held: true, pitch: AT_PATCH }));
  assert.deepEqual(
    [reap.tool.tool, reap.tool.strike, reap.struck?.at, reap.struck?.chips],
    ['sickle', 0, PLANTS[2], 3],
  );
  assert.ok(reap.tool.mark![1] > 0, 'up the stems of the plant');
  assert.deepEqual(offLook(EYE, 0, 0, [0, 1, 1.6]), null, 'behind the eye');
});

test('the HUD rings the work and the cut, counts in pips, flashes each blow by its kind, and hints a while', () => {
  const act = startAct('forestry', 0, TREE);
  act.step(input({ yaw: Math.PI / 2 }));
  const first = act.view;
  assert.deepEqual(first, { kind: 'chop', ring: 'off', pips: 5, lit: 0, flash: null, hint: 'Chop where you aim' });
  act.step(input(AIM.forestry));
  assert.equal(act.view?.kind === 'chop' && act.view.ring, 'in', 'the first chop opens the cut: in it anywhere');
  run(act, SWING_S, { press: true, ...AIM.forestry });
  assert.deepEqual([act.view?.lit, act.view?.hint], [2, 'Chop into the cut for a clean fell']);
  act.step(input({ pitch: atTrunk(0.4) }));
  assert.equal(act.view?.kind === 'chop' && act.view.ring, 'work', 'on the wood, below the cut');
  run(act, LANDS_S + FRAME, { press: true, pitch: atTrunk(0.4) });
  assert.deepEqual([act.view?.flash?.tone, act.view?.lit, act.view?.hint], ['plain', 3, 'It creaks. Keep chopping']);
  run(act, FLASH_S + 2 * FRAME);
  assert.equal(act.view?.flash?.tone ?? null, null, 'the flash goes');
  run(act, HINT_S);
  assert.equal(act.view?.hint ?? null, null, 'and the hint once it has stood');
  run(act, LANDS_S + FRAME, { press: true, yaw: Math.PI / 2 });
  assert.deepEqual([act.view?.flash?.tone, act.view?.lit, act.view?.hint], ['miss', 3, 'Aim at the trunk']);
  const rock = startAct('quarrying', 0, ROCK);
  rock.step(input());
  assert.deepEqual([rock.view?.kind, rock.view?.hint], ['strike', 'Strike the heart of the rock']);
  const reap = startAct('gathering', 0, PATCH);
  reap.step(input({ held: true, pitch: AT_PATCH }));
  reap.step(input({ eye: [0.3, -1.9, 1.6] }));
  assert.deepEqual(reap.view, {
    kind: 'reap',
    bruised: true,
    pips: 5,
    lit: 1,
    flash: { tone: 'clean', age: FRAME },
    hint: 'Bruised. Stand clear of the plants',
  });
});

test('the tree answers each blow: its cut deepens, it shudders, and the last fells it away from the striker', () => {
  const act = startAct('forestry', 0, TREE);
  run(act, LANDS_S + 3 * FRAME, { press: true, ...AIM.forestry });
  const struck = act.work;
  assert.ok(struck.kind === 'tree' && struck.cut && struck.shudder, 'cut and shuddering');
  assert.ok(Math.abs(struck.cut.height - 1.2) < 1e-6 && struck.cut.depth === 0.4);
  assert.deepEqual(struck.cut.at, cutPoint([0, -3, 0], struck.cut, 0.3));
  run(act, 1);
  assert.equal(act.work.kind === 'tree' && act.work.shudder, null, 'settled');
  run(act, 2 * SWING_S, { press: true, ...AIM.forestry });
  const felled = act.work;
  assert.ok(felled.kind === 'tree' && felled.felled && !felled.cut && !felled.shudder);
  assert.deepEqual(felled.felled.way, [0, -1], 'away from the striker');
  const since = felled.felled.since;
  run(act, 1);
  assert.ok(act.work.kind === 'tree' && Math.abs((act.work.felled?.since ?? 0) - since - 1) < 1e-6, 'still falling');
});

test("a rock's chips fall to the ground at its foot, however tall or wide it is", () => {
  for (const floor of [0, 1.3]) {
    const rock: ActNode = { index: 4, shape: { kind: 'rock', middle: [0, -3, 1.6], radius: 0.6, floor } };
    const struck = run(startAct('quarrying', 0, rock), SWING_S, { press: true }).find((step) => step.struck)?.struck;
    assert.equal(struck?.floor, floor, `on ground at ${floor} m`);
  }
});

test('on a slope a chop under the ground on the uphill side is not on the wood; one over it is', () => {
  const sloped: ActNode = { ...TREE, shape: { kind: 'tree', foot: [0, -3, 0], radius: 0.3, height: 8, rise: 0.5 } };
  const cutAt = (height: number) => {
    const act = startAct('forestry', 0, sloped);
    run(act, LANDS_S + 3 * FRAME, { press: true, pitch: atTrunk(height) });
    return act.work.kind === 'tree' ? act.work.cut : null;
  };
  assert.equal(cutAt(0.3), null, 'buried');
  assert.ok(cutAt(0.7), 'over the ground');
});

test('the rock cracks wider each blow and breaks on the last; plants go one a reap', () => {
  const rock = startAct('quarrying', 0, ROCK);
  run(rock, SWING_S, { press: true });
  assert.deepEqual(rock.work.kind === 'rock' && [rock.work.crack, rock.work.broken], [0.5, false]);
  assert.deepEqual(rock.work.kind === 'rock' && rock.work.face, [0, 1, 0], 'its crack faces the striker, south');
  const last = run(rock, SWING_S, { press: true }).find((step) => step.struck);
  assert.equal(last?.struck?.chips, 7, 'the breaking blow throws the most');
  assert.ok(Math.abs((last?.struck?.floor ?? 0) - 1) < 1e-9, "at the rock's foot");
  assert.deepEqual(rock.work.kind === 'rock' && [rock.work.crack, rock.work.broken], [1, true]);
  const again = startAct('quarrying', 0, ROCK);
  assert.equal(again.work.kind === 'rock' && again.work.seed, rock.work.kind === 'rock' && rock.work.seed);
  const patch = startAct('gathering', 0, PATCH);
  run(patch, 1, { held: true, pitch: AT_PATCH });
  assert.deepEqual(patch.work, { kind: 'patch', down: [2, 1, 3] });
});

test("every life skill's sound is searched for, and every one searched for plays", () => {
  const named = [
    ...Object.values(ACT_SOUNDS).flatMap((sounds) => Object.values(sounds)),
    ...Object.values(LINE_SOUNDS),
  ];
  const searched = new Set(listed.cues.map((cue) => cue.id));
  for (const sound of named) if (sound) assert.ok(searched.has(sound), `${sound} is searched for`);
  const skills = [...searched].filter((id) => id.startsWith('skill.'));
  assert.deepEqual(
    skills.filter((id) => !named.includes(id)),
    [],
    'and each skill cue searched for plays',
  );
});
