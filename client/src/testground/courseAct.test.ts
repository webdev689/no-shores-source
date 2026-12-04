// The course's tree, rock and patch worked as the game works its nodes (`game/footAct.ts`), frame by frame, against a
// room that answers by hand.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CAMERA_CLEARANCE_M, WALK_LENS, shotOfOrbit } from '../game/camera.ts';
import { FootAct } from '../game/footAct.ts';
import type { Vec3 } from '../game/skills/contact.ts';
import { ASKS, type GearAsk, type GearNode, type GearState } from '../network/gearMessages.ts';
import type { InputFrame } from '../player/input.ts';
import { cameraOrbit } from '../player/playerCamera.ts';
import { courseGround, courseLook } from './courseLooks.ts';

const FRAME = 1 / 60;
const NODES = [
  { index: 0, x: 0, y: -2, skill: 'forestry' },
  { index: 1, x: 6, y: -2, skill: 'quarrying' },
  { index: 2, x: -6, y: -3, skill: 'gathering' },
] as const;
const FROM = [0, 0] as const;
const ground = courseGround(NODES, FROM);
const gearNode = (index: number, x: number, y: number, skill: number): GearNode => ({ index, x, y, z: 0, skill });
const TREE = gearNode(0, 0, -2, 0);
const ROCK = gearNode(1, 6, -2, 1);
const PATCH = gearNode(2, -6, -3, 2);
const HEAD: Vec3 = [0, 0, 1.7];
const FEET: Vec3 = [0, 0, 0];

/** A room that answers by hand, the gear it keeps for the player with `nodes` standing, and the act asking it. */
function room(nodes: GearNode[]) {
  const asked: GearAsk[] = [];
  const state = {
    gear: { answered: 0, answer: 0, nodes, spent: [], standing: { skillXp: [0, 0, 0, 0] } } as unknown as GearState,
    answer(code: number, change: Partial<GearState> = {}) {
      state.gear = { ...state.gear, ...change, answered: state.gear.answered + 1, answer: code };
    },
  };
  return { asked, state, act: new FootAct((ask) => asked.push(ask)) };
}

/** A frame's input: the attack pressed, or not. */
const input = (press: boolean): InputFrame => ({
  held: () => false,
  pressed: (action) => press && action === 'swing',
  released: () => false,
  lookX: 0,
  lookY: 0,
  wheel: 0,
  locked: true,
});

const firstPerson = (yaw: number, pitch: number, head = HEAD) => ({
  eye: head,
  yaw,
  pitch,
  fov: 1,
  near: 0.1,
  far: 1e4,
});
/** The shot from behind, as the game's camera boom takes it. */
const thirdPerson = (head: Vec3, yaw: number, pitch: number) =>
  shotOfOrbit(
    cameraOrbit(head, yaw, pitch, { firstPerson: false, distance: 2, shown: 2 }, [], 0),
    WALK_LENS,
    () => 0,
    CAMERA_CLEARANCE_M,
  );

/** The act on `node`, begun and taken up by the room; each step a frame of the shot `shot` with the feet at `feet`. */
function working(node: GearNode, shot: (now: number) => ReturnType<typeof firstPerson>, head = HEAD, feet = FEET) {
  const played = room([node]);
  const { state, act } = played;
  let now = 0;
  const step = (press = false) => {
    now += FRAME;
    const frame = { now, seconds: FRAME, controls: input(press), able: true, gear: state.gear, head, feet, health: 1 };
    act.frame({ ...frame, shot: shot(now) }, ground);
  };
  act.begin(node, state.gear, ground);
  step();
  state.answer(0);
  step();
  assert.ok(act.flow.working, 'taken up');
  return { ...played, step };
}

const AT_TREE = Math.atan2(0.7, 1.7);

test('a tree felled is drawn a stump while spent, and whole once the room stands it again', () => {
  const { asked, state, act, step } = working(TREE, () => firstPerson(0, AT_TREE));
  for (let frame = 0; frame < 600 && asked.at(-1)?.kind !== ASKS.gatherDone; frame++) step(true);
  assert.equal(asked.at(-1)?.kind, ASKS.gatherDone, 'told done');
  state.answer(0, { nodes: [], spent: [0] });
  for (let frame = 0; frame < 600; frame++) step();
  assert.ok(
    act.drawn.worked.some((plant) => plant.stump !== null),
    'a stump',
  );
  state.gear = { ...state.gear, nodes: [TREE], spent: [] };
  step();
  assert.deepEqual(act.drawn.worked, [], 'whole again');
});

test("the tool in hand swings the figure's move with it, where the forge draws the move", () => {
  const { act, step } = working(TREE, () => firstPerson(0, AT_TREE));
  const moves = { drawsWhole: (move: string) => move === 'fell', frames: () => 6 };
  assert.deepEqual(act.held(moves)?.move, { anim: 'fell', progress: 0 }, 'at rest');
  for (let frame = 0; frame < 10; frame++) step(frame === 0);
  const swinging = act.held(moves);
  assert.ok(swinging?.tool.tool === 'woodaxe' && (swinging.move?.progress ?? 0) > 0, 'mid-swing');
  assert.equal(act.held({ drawsWhole: () => false, frames: () => 0 })?.move, null, 'no move the forge lacks');
});

test('in third person, a look tilted down over a patch is no step: it bruises nothing', () => {
  const look = courseLook(NODES[2], FROM);
  if (look.shape?.kind !== 'patch') throw new Error('a patch');
  const [plant] = look.shape.plants;
  if (!plant) throw new Error('a plant');
  // Clear of every plant by more than a foot bruises at, the camera's eye swinging over them as the look tilts.
  const feet: Vec3 = [plant[0], plant[1] + 0.55, 0];
  const head: Vec3 = [feet[0], feet[1], 1.7];
  const { act, step } = working(PATCH, (now) => thirdPerson(head, 0, 0.3 + Math.min(0.7, now)), head, feet);
  for (let frame = 0; frame < 60; frame++) step();
  const view = act.flow.act?.view;
  assert.ok(view?.kind === 'reap' && !view.bruised, view?.hint ?? 'no view');
});

test("an act no blow ends is let go before the room's thirty seconds: the tool put down and the room told", () => {
  const { asked, act, step } = working(TREE, () => firstPerson(0, AT_TREE));
  for (let frame = 0; frame < 30 * 60; frame++) step();
  assert.equal(act.flow.working, false);
  assert.equal(act.tool, null);
  assert.equal(asked.at(-1)?.kind, ASKS.stopGather);
});

test('a rock struck from the side away from the start cracks on the side struck', () => {
  const look = courseLook(NODES[1], FROM);
  if (look.shape?.kind !== 'rock') throw new Error('a rock');
  const middle = look.shape.middle;
  const head: Vec3 = [8, -2, 1.7];
  const yaw = Math.atan2(middle[0] - head[0], -(middle[1] - head[1]));
  const pitch = Math.atan2(head[2] - middle[2], Math.hypot(middle[0] - head[0], middle[1] - head[1]));
  const { act, step } = working(ROCK, () => firstPerson(yaw, pitch, head), head, [8, -2, 0]);
  for (let frame = 0; frame < 400 && act.flow.working; frame++) step(true);
  assert.deepEqual(act.drawn.cracked[0]?.face, [1, 0, 0], 'toward the striker, east');
});
