import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ASKS, type GearAsk } from '../../network/gearMessages.ts';
import type { Vec3 } from './contact.ts';
import {
  type FlowFrame,
  type FlowGear,
  GRACE_S,
  GatherFlow,
  NOT_YET,
  REFUSAL_S,
  STOCK_FULL,
  UNHEARD_S,
} from './gatherFlow.ts';
import type { NodeLook } from './nodeShapes.ts';
import { type SkillAct, leastSeconds } from './skillAct.ts';

const FRAME = 1 / 60;
/** A rock three metres due north of the eye, at its height: looked at square, every strike is in the crack. */
const ROCK: NodeLook = {
  index: 4,
  skill: 'quarrying',
  shape: { kind: 'rock', middle: [0, -3, 1.6], radius: 0.6 },
  heights: [],
  leaves: null,
  face: [0, 1, 0],
};

/** A room that answers by hand, and the gear it keeps for the player: the rock standing for them. */
function fakeRoom() {
  const asked: GearAsk[] = [];
  const room = {
    asked,
    gear: { answered: 0, answer: 0, nodes: [{ index: 4, x: 0, y: -3, z: 0, skill: 1 }] } as FlowGear,
    answer(answer: number) {
      room.gear = { ...room.gear, answered: room.gear.answered + 1, answer };
    },
  };
  return { room, flow: new GatherFlow((ask) => asked.push(ask)) };
}

const EYE: Vec3 = [0, 0, 1.6];
const frame = (now: number, gear: FlowGear | null, changes: Partial<FlowFrame> = {}): FlowFrame => ({
  now,
  seconds: FRAME,
  gear,
  press: false,
  held: false,
  cancel: false,
  eye: EYE,
  feet: [0, 0, 0],
  yaw: 0,
  pitch: 0,
  ...changes,
});

/** Strikes at the rock from `from`, pressing every frame, until the room is told it is done or `most` seconds pass;
 *  the clock then. */
function strikeOut(flow: GatherFlow, room: ReturnType<typeof fakeRoom>['room'], from: number, most = 4): number {
  let now = from;
  const told = room.asked.length;
  while (room.asked.length === told && now < from + most) {
    now += FRAME;
    flow.step(frame(now, room.gear, { press: true }));
  }
  return now;
}

test('E asks the room to gather; its yes begins the act, and one worked clean is told done, clean', () => {
  const { room, flow } = fakeRoom();
  flow.begin(ROCK, 10, room.gear);
  assert.deepEqual(room.asked, [{ kind: ASKS.gather, node: 4 }]);
  assert.equal(flow.node, ROCK, 'asked of');
  flow.step(frame(0, room.gear, { press: true }));
  assert.equal(flow.act, null, 'no act before the room says yes');
  room.answer(0);
  flow.step(frame(FRAME, room.gear));
  assert.ok(flow.working && flow.act, 'begun on its word');
  flow.begin(ROCK, 10, room.gear);
  assert.equal(room.asked.length, 1, 'E again asks nothing while one is under way');
  const done = strikeOut(flow, room, FRAME);
  assert.deepEqual(room.asked.at(-1), { kind: ASKS.gatherDone, node: 4, slot: 1 }, 'told done, slot 1 for clean');
  assert.ok(done >= leastSeconds('quarrying', 0), 'no sooner than its least time');
  assert.equal(flow.working, false, 'the hands are free once done');
  room.answer(0);
  flow.step(frame(done + FRAME, room.gear));
  assert.equal(flow.node, null, 'the room took it');
  assert.equal(flow.worked, ROCK, 'and its work still answers');
  // Read afresh: the asserts above narrowed it to none.
  const work = (flow.act as SkillAct | null)?.work;
  assert.ok(work?.kind === 'rock' && work.crack === 1 && work.broken, 'the rock broken through');
});

test('an act stopped (Escape, a window, a blow, the saddle, its node gone) tells the room to stop', () => {
  for (const ending of ['cancel', 'gone'] as const) {
    const { room, flow } = fakeRoom();
    flow.begin(ROCK, 0, room.gear);
    room.answer(0);
    flow.step(frame(0, room.gear));
    const gear = ending === 'gone' ? { ...room.gear, nodes: [] } : room.gear;
    flow.step(frame(FRAME, gear, { cancel: ending === 'cancel' }));
    assert.deepEqual(room.asked, [{ kind: ASKS.gather, node: 4 }, { kind: ASKS.stopGather }], ending);
    assert.equal(flow.act, null, `${ending}: its work drawn no more`);
    assert.equal(flow.node, null);
  }
  const { room, flow } = fakeRoom();
  flow.begin(ROCK, 0, room.gear);
  flow.stop();
  assert.deepEqual(room.asked.at(-1), { kind: ASKS.stopGather }, 'left while asking: the room is told too');
});

test('a bag filled while an act is worked ends it, the room told to stop, and says there is no room for more', () => {
  const { room, flow } = fakeRoom();
  flow.begin(ROCK, 0, room.gear);
  room.answer(0);
  flow.step(frame(0, room.gear));
  assert.ok(flow.working, 'begun');
  flow.step(frame(FRAME, { ...room.gear, full: [ROCK.index] }));
  assert.deepEqual(room.asked.at(-1), { kind: ASKS.stopGather }, 'the room told, as its own tick ends it');
  assert.equal(flow.act, null, 'its work drawn no more');
  assert.equal(flow.refusal, STOCK_FULL, 'the prompt says why');
});

test('a room joined again, its count of answers begun again, lets go of an act and of a word it waits on', () => {
  for (const waits of ['working', 'telling'] as const) {
    const { room, flow } = fakeRoom();
    for (let answers = 0; answers < 3; answers++) room.answer(0);
    flow.begin(ROCK, 0, room.gear);
    room.answer(0);
    flow.step(frame(0, room.gear));
    const done = waits === 'telling' ? strikeOut(flow, room, 0) : FRAME;
    const told = room.asked.length;
    flow.step(frame(done + FRAME, { ...room.gear, answered: 0, answer: 0 }));
    assert.equal(flow.node, null, `${waits}: let go`);
    assert.equal(flow.act, null, `${waits}: nothing drawn of it`);
    assert.equal(flow.refusal, null, `${waits}: nothing to say`);
    assert.equal(room.asked.length, told, `${waits}: the new room holds no act to stop`);
  }
});

test('a node worked out is drawn worked until it stands for the player again, then whole', () => {
  const { room, flow } = fakeRoom();
  flow.begin(ROCK, 0, room.gear);
  room.answer(0);
  flow.step(frame(0, room.gear));
  const done = strikeOut(flow, room, 0);
  room.answer(0);
  flow.step(frame(done + FRAME, room.gear));
  const standing = room.gear.nodes;
  room.gear = { ...room.gear, nodes: [] };
  flow.step(frame(done + 2 * FRAME, room.gear));
  assert.equal(flow.worked, ROCK, 'spent: the broken rock still shown');
  room.gear = { ...room.gear, nodes: standing };
  flow.step(frame(done + 3 * FRAME, room.gear));
  assert.equal(flow.worked, null, 'standing again (a new day, or the Test Ground): drawn whole');
  assert.equal(flow.act, null);
});

test("the room's word that it is too soon is said again once the least time has passed, and let go the second time", () => {
  const { room, flow } = fakeRoom();
  flow.begin(ROCK, 0, room.gear);
  room.answer(0);
  flow.step(frame(0, room.gear));
  const done = strikeOut(flow, room, 0);
  room.answer(NOT_YET);
  flow.step(frame(done + FRAME, room.gear));
  const again = leastSeconds('quarrying', 0) + GRACE_S;
  assert.ok(again > done + FRAME, 'the room counted from before the page began');
  flow.step(frame(again - FRAME, room.gear));
  assert.equal(room.asked.filter((ask) => ask.kind === ASKS.gatherDone).length, 1, 'not before the least time');
  flow.step(frame(again + FRAME, room.gear));
  assert.equal(room.asked.filter((ask) => ask.kind === ASKS.gatherDone).length, 2, 'said again');
  room.answer(NOT_YET);
  flow.step(frame(again + 2 * FRAME, room.gear));
  assert.deepEqual(room.asked.at(-1), { kind: ASKS.stopGather }, 'a second time it is let go');
  assert.equal(flow.refusal, NOT_YET, 'and said');
  assert.equal(flow.act, null, 'the rock whole again');
});

test("the room's refusals are held a moment for the prompt", () => {
  const { room, flow } = fakeRoom();
  flow.begin(ROCK, 0, room.gear);
  room.answer(100);
  flow.step(frame(5, room.gear));
  assert.equal(flow.refusal, 100);
  assert.equal(flow.node, null, 'nothing under way');
  flow.step(frame(5 + REFUSAL_S + FRAME, room.gear));
  assert.equal(flow.refusal, null, 'gone after a moment');
});

test('an ask or a word of done the room never answers is let go a while after, and the room told to stop', () => {
  const { room, flow } = fakeRoom();
  flow.begin(ROCK, 0, room.gear);
  flow.step(frame(UNHEARD_S - FRAME, room.gear));
  assert.equal(flow.node, ROCK, 'still asking');
  flow.step(frame(UNHEARD_S + FRAME, room.gear));
  assert.deepEqual([flow.node, room.asked.at(-1)], [null, { kind: ASKS.stopGather }], 'let go: E free again');
  const told = fakeRoom();
  told.flow.begin(ROCK, 0, told.room.gear);
  told.room.answer(0);
  told.flow.step(frame(0, told.room.gear));
  const done = strikeOut(told.flow, told.room, 0);
  told.flow.step(frame(done + UNHEARD_S + FRAME, told.room.gear));
  assert.deepEqual([told.flow.node, told.flow.act], [null, null], 'the word of done unanswered: let go');
});

test('a felling tells the room once, as its tree creaks, so every other player hears it', () => {
  const { room, flow } = fakeRoom();
  const shape = { kind: 'tree', foot: [0, -3, 0], radius: 0.3, height: 8 } as const;
  flow.begin({ ...ROCK, skill: 'forestry', shape }, 10, room.gear);
  room.answer(0);
  flow.step(frame(FRAME, room.gear));
  const creaked = strikeOut(flow, room, FRAME);
  assert.deepEqual(room.asked.at(-1), { kind: ASKS.creak }, 'told as it creaks');
  strikeOut(flow, room, creaked);
  assert.equal(room.asked.at(-1)?.kind, ASKS.gatherDone, 'then told done');
  assert.equal(room.asked.filter((ask) => ask.kind === ASKS.creak).length, 1, 'the creak told once');
});
