import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { GearState } from '../../network/gearMessages.ts';
import type { QuestState } from '../../network/questMessages.ts';
import { byId, fakeInterface } from '../../ui/uiForTests.ts';
import { BEFORE_DOOR_M } from '../entrances.ts';
import { mouthOf } from '../missions.ts';
import { QUESTS } from '../quests/questBook.ts';
import type { NodeInfo } from '../worldData.ts';
import { type GateGame, PathwayGate, missionWaiting, underGate, walkedOut } from './pathwayGate.ts';

/** Underbough's gate: its arch's middle, the town lying due west of it. */
const GATE = [150, 12, -Math.PI / 2] as const;
const UNDERBOUGH = { id: 'underbough', kind: 'social', name: 'Underbough', pathway: GATE } as unknown as NodeInfo;

/** The room's word on a character at the task `task` of the quest `quest`. */
function onTask(quest: string, task: string): QuestState {
  const number = QUESTS.findIndex((line) => line.id === quest);
  const index = QUESTS[number]?.tasks.findIndex((each) => each.id === task) ?? -1;
  assert.ok(number >= 0 && index >= 0, `${quest} ${task} in the file`);
  return { quest: number + 1, task: index, counts: [], done: [], choices: [], at: null };
}

test('a body walks out through the arch from the town to the ride, never back in, round it or past its side', () => {
  assert.ok(walkedOut(GATE, [149, 12], [151, 12]), 'out under its middle');
  assert.ok(walkedOut(GATE, [149, 15], [150, 15]), 'out by a jamb');
  assert.ok(!walkedOut(GATE, [151, 12], [149, 12]), 'back into the town');
  assert.ok(!walkedOut(GATE, [140, 12], [148, 12]), 'up to it, not through');
  assert.ok(!walkedOut(GATE, [149, 20], [151, 20]), 'through the tower, as no body can');
});

test('one out of a mission begun at the gate stands under its arch facing in, as the room stands them', () => {
  const out = underGate(UNDERBOUGH, mouthOf('underbough', 'mission-2') ?? NaN);
  assert.ok(out);
  assert.ok(Math.abs(out.x - (GATE[0] - BEFORE_DOOR_M)) < 1e-9 && Math.abs(out.y - GATE[1]) < 1e-9);
  assert.equal(out.facing, GATE[2]);
  assert.equal(underGate(UNDERBOUGH, 99), null, 'no mission behind a number past its missions’');
  assert.equal(underGate({ id: 'underbough' }, 0), null, 'nor at a town with no gate');
});

test('a mission waits at the gate while the story’s step, or the house’s, is one of a mission begun there', () => {
  const gear = (story: QuestState | undefined, quest?: QuestState) => ({ story, quest }) as GearState;
  assert.equal(missionWaiting('underbough', gear(onTask('under-the-downs', 'the-way-down')))?.id, 'mission-1');
  assert.equal(missionWaiting('underbough', gear(onTask('tollhaven', 'the-tally-yard')))?.id, 'mission-2');
  const house = gear(undefined, onTask('under-the-downs', 'the-first-post'));
  assert.equal(missionWaiting('underbough', house)?.id, 'mission-1', 'the house’s quest’s lane read as the story’s');
  assert.equal(missionWaiting('underbough', gear(onTask('under-the-downs', 'hear-the-stranger-again'))), null);
  assert.equal(missionWaiting('overlook', gear(onTask('under-the-downs', 'the-way-down'))), null, 'begun elsewhere');
  assert.equal(missionWaiting('underbough', null), null);
});

/** A gate on a game whose player stands in Underbough on the story at `task`, walked by `walk`. */
function gateOn(task: string | null) {
  const story = task === null ? undefined : onTask('under-the-downs', task);
  const state = {
    foot: { node: UNDERBOUGH, dungeon: null, fallen: false, gear: { gear: { story } as GearState } } as ReturnType<
      GateGame['foot']
    >,
    at: [140, 12] as readonly [number, number],
  };
  const [entered, rests] = [[] as [number, string][], [] as boolean[]];
  const gate = new PathwayGate({
    foot: () => state.foot,
    at: () => state.at,
    enter: (number, name) => void entered.push([number, name]),
    rest: (resting) => void rests.push(resting),
  });
  const walk = (...points: (readonly [number, number])[]) => {
    for (const point of points) {
      state.at = point;
      gate.look();
    }
  };
  gate.look();
  return { gate, state, walk, entered, rests };
}

test('walking out through the gate with a mission waiting asks it; Begin goes into its run by its mouth', () => {
  const { gate, walk, entered, rests } = gateOn('the-way-down');
  walk([148, 12]);
  assert.equal(gate.asking, null, 'not yet through');
  walk([151, 12]);
  assert.equal((gate.asking as PathwayGate['asking'])?.mission.id, 'mission-1');
  assert.equal(rests.at(-1), true, 'the game’s keys rest while it stands');
  gate.answer(true);
  assert.deepEqual(entered, [[mouthOf('underbough', 'mission-1'), 'Under the Downs']]);
  assert.equal(gate.asking, null);
  assert.equal(rests.at(-1), false);
});

test('riding on puts the question away and the ride is walked on; back through the gate it asks again', () => {
  const { gate, walk, entered } = gateOn('the-guard-post');
  walk([151, 12]);
  assert.ok(gate.asking);
  gate.answer(false);
  walk([160, 12], [400, 12]);
  assert.equal(gate.asking, null, 'asked once a way through');
  walk([145, 12], [152, 12]);
  assert.equal((gate.asking as PathwayGate['asking'])?.mission.id, 'mission-1', 'asked again walking out again');
  assert.deepEqual(entered, [], 'nothing begun');
});

test('with no mission waiting the gate opens nothing', () => {
  for (const task of ['hear-the-stranger-again', null]) {
    const { gate, walk } = gateOn(task);
    walk([151, 12]);
    assert.equal(gate.asking, null, `${task}`);
  }
});

test('the question is drawn as the dock’s, its Begin and Ride on pressed, and put away off the town', () => {
  const { gate, walk, state, entered } = gateOn('the-way-down');
  walk([151, 12]);
  const { ui, step } = fakeInterface(1280, 720);
  const root = () => gate.layer(ui) ?? { id: 'none' };
  step(root);
  const card = gate.layer(ui);
  assert.equal(card?.id, 'foot:gate');
  assert.match(card?.label ?? '', /^Begin Under the Downs\? Or ride on into the forest\.$/);
  assert.equal(byId(card ?? { id: 'none' }, 'foot:gate-no')?.label, 'Ride on  Esc');
  const box = ui.boxOf('foot:gate-yes');
  assert.ok(box);
  const spot = { x: box.x + 4, y: box.y + 4 };
  step(root, [
    { kind: 'pointer', ...spot },
    { kind: 'down', ...spot, button: 0 },
    { kind: 'up', ...spot, button: 0 },
  ]);
  assert.equal(entered.length, 1, 'Begin pressed');
  walk([145, 12], [151, 12]);
  assert.ok(gate.asking);
  state.foot = null;
  gate.look();
  assert.equal(gate.asking, null, 'at sea, nothing asked');
});

test('Enter begins and Escape rides on while the question stands, and no key reaches the game behind it', () => {
  const listeners: ((event: KeyboardEvent) => void)[] = [];
  const { gate, walk, entered } = gateOn('the-way-down');
  gate.listen({ addEventListener: (_kind: string, heard: unknown) => void listeners.push(heard as never) });
  const press = (key: string) => {
    const seen = { stopped: false };
    const event = {
      key,
      repeat: false,
      stopImmediatePropagation: () => (seen.stopped = true),
      preventDefault: () => 0,
    };
    for (const heard of listeners) heard(event as unknown as KeyboardEvent);
    return seen.stopped;
  };
  assert.equal(press('w'), false, 'no question: the game’s');
  walk([151, 12]);
  assert.equal(press('w'), true, 'held from the game behind it');
  assert.ok(press('Escape') && gate.asking === null && entered.length === 0, 'Escape rides on');
  walk([145, 12], [151, 12]);
  press('Enter');
  assert.deepEqual(entered, [[mouthOf('underbough', 'mission-1'), 'Under the Downs']]);
});
