import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import bank from '../../../../content/audio/sounds.json' with { type: 'json' };
import { GLINT } from './glintAct.ts';
import { LANDS_S, SWING_S } from './swing.ts';
import {
  ACT_SOUNDS,
  type ActInput,
  type ActStep,
  LEAST_S,
  type Skill,
  type SkillAct,
  WALK_OFF_M,
  aimAt,
  startAct,
} from './skillAct.ts';

const DEGREE = Math.PI / 180;
const FRAME = 1 / 120;
/** A node three metres due north of an eye at its height. */
const NODE = { index: 7, at: [0, -3, 1.6] as const };
const EYE = [0, 0, 1.6] as const;
const input = (changes: Partial<ActInput> = {}): ActInput => ({
  seconds: FRAME,
  press: false,
  held: true,
  cancel: false,
  eye: EYE,
  yaw: 0,
  pitch: 0,
  ...changes,
});

/** Plays `act` as well as it can be played, frame by frame: a chop pressed as the ring enters the band, a strike aimed
 *  at the glint, a reap held still. Answers its last step and when the act ended. */
function playPerfectly(act: SkillAct): { last: ActStep; endedAt: number } {
  for (let frame = 1; frame < 2000; frame++) {
    const view = act.view;
    const aimed = view?.kind === 'glint' ? (GLINT.points[view.glint] ?? [0, 0]) : [0, 0];
    const press = view?.kind === 'chop' ? view.inBand : view?.kind === 'glint';
    const last = act.step(input({ press, yaw: (aimed[0] ?? 0) * DEGREE, pitch: -(aimed[1] ?? 0) * DEGREE }));
    if (last.ended) return { last, endedAt: frame * FRAME };
  }
  return assert.fail('the act never ended');
}

test("the crosshair's aim off a node's middle is measured right and up, in degrees", () => {
  const ahead = aimAt(EYE, 0, 0, NODE.at);
  assert.ok(Math.abs(ahead.yaw) < 1e-9 && Math.abs(ahead.pitch) < 1e-9);
  const right = aimAt(EYE, 3 * DEGREE, 0, NODE.at);
  assert.ok(Math.abs(right.yaw - 3) < 1e-9, 'looking 3 degrees east of it');
  const below = aimAt(EYE, 0, 0, [0, -3, 0.6]);
  assert.ok(Math.abs(below.pitch - Math.atan2(1, 3) / DEGREE) < 1e-9, 'the crosshair stands above a node below');
  const across = aimAt(EYE, 359 * DEGREE, 0, NODE.at);
  assert.ok(Math.abs(across.yaw + 1) < 1e-9, 'a degree left of north, the short way round');
});

test('no act played perfectly finishes before the least time the room allows, and each ends done and clean', () => {
  const played = (skill: Skill, level: number) => playPerfectly(startAct(skill, level, NODE, () => 0.37));
  for (const [skill, level] of [
    ['forestry', 0],
    ['forestry', 100],
    ['quarrying', 0],
    ['quarrying', 100],
    ['gathering', 50],
  ] as const) {
    const { last, endedAt } = played(skill, level);
    assert.equal(last.ended, 'done', `${skill} at ${level}`);
    assert.equal(last.clean, true, `${skill} at ${level}`);
    assert.ok(endedAt >= LEAST_S[skill] - 1e-9, `${skill} at ${level} ended at ${endedAt}`);
  }
  // Three strikes on the glint break the vein by 0.9 s and the last swing is out by 1.35 s: it waits for 1.4 s.
  assert.ok(Math.abs(played('quarrying', 100).endedAt - LEAST_S.quarrying) < 2 * FRAME);
  assert.ok(played('forestry', 100).endedAt > 2.4, 'three clean cuts, each waiting for the ring');
});

test('Escape, walking off and letting go of a reap stop an act, nothing lost; a stopped act stays stopped', () => {
  const escaped = startAct('forestry', 0, NODE);
  escaped.step(input({ press: true }));
  const stopped = escaped.step(input({ cancel: true }));
  assert.deepEqual([stopped.ended, stopped.clean], ['stopped', false]);
  assert.equal(escaped.step(input({ press: true })).ended, 'stopped');
  assert.equal(escaped.view, null, 'the meter goes');
  const walker = startAct('quarrying', 0, NODE);
  assert.equal(walker.step(input({ eye: [0, -3 + WALK_OFF_M - 0.1, 1.6] })).ended, null, 'within reach');
  assert.equal(walker.step(input({ eye: [0, -3 + WALK_OFF_M + 0.1, 1.6] })).ended, 'stopped');
  const reaper = startAct('gathering', 100, NODE);
  reaper.step(input());
  assert.equal(reaper.step(input({ held: false })).ended, 'stopped');
});

test("a blow's tool frames run with its swing, and its landing dips the hands and the look for a moment", () => {
  const act = startAct('forestry', 0, NODE);
  const first = act.step(input({ press: true }));
  assert.deepEqual([first.beats, first.tool.tool, first.tool.strike], [['swing'], 'woodaxe', 0]);
  const steps: ActStep[] = [];
  for (let frame = 0; frame < Math.round(SWING_S / FRAME) + 2; frame++) steps.push(act.step(input()));
  const landing = steps.findIndex((step) => step.beats.includes('land'));
  assert.ok(Math.abs((landing + 1) * FRAME - LANDS_S) <= FRAME, 'it lands on the hit frame');
  const landed = steps[landing];
  assert.ok(landed && landed.tool.dip > 0 && landed.look > 0, 'the hands and the look dip as it lands');
  assert.ok(landed.look < 0.6 * DEGREE);
  assert.equal(steps[landing + 20]?.tool.dip, 0, 'and come back');
  assert.equal(steps.at(-1)?.tool.strike, null, 'the swing ran out');
  const reap = startAct('gathering', 0, NODE);
  reap.step(input());
  assert.equal(reap.step(input()).tool.reaping, 2 * FRAME);
  assert.equal(reap.step(input()).tool.tool, 'sickle');
});

test("the HUD says Clean after a clean blow and Bruised once a reap is, and each act's sounds are on the sheet", () => {
  const act = startAct('forestry', 100, NODE);
  for (let frame = 0; frame < 100 && !(act.view?.kind === 'chop' && act.view.inBand); frame++) act.step(input());
  act.step(input({ press: true }));
  assert.equal(act.view?.cue, 'Clean');
  for (let frame = 0; frame < 80; frame++) act.step(input());
  assert.equal(act.view?.cue, null, 'the word goes after a moment');
  assert.ok((act.view?.progress ?? 0) > 0.39 && (act.view?.progress ?? 0) < 0.41, 'two of five');
  const reap = startAct('gathering', 0, NODE);
  reap.step(input());
  reap.step(input({ yaw: 4 * DEGREE }));
  assert.deepEqual([reap.view?.kind, reap.view?.cue], ['reap', 'Bruised']);
  const sheet = new Set(Object.keys(bank.sounds));
  for (const sounds of Object.values(ACT_SOUNDS))
    for (const sound of Object.values(sounds)) if (sound) assert.ok(sheet.has(sound), sound);
});
