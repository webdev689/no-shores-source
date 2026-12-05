import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { GearState } from '../../network/gearMessages.ts';
import type { QuestState } from '../../network/questMessages.ts';
import { byId, fakeInterface } from '../../ui/uiForTests.ts';
import { BEFORE_DOOR_M } from '../entrances.ts';
import { mouthOf } from '../missions.ts';
import { QUESTS } from '../quests/questBook.ts';
import type { NodeInfo } from '../worldData.ts';
import { type GateGame, PathwayGate, gateWords, hunted, missionsWaiting, underGate, walkedOut } from './pathwayGate.ts';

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
  const ids = (node: string, held: GearState | null) => missionsWaiting(node, held).map((mission) => mission.id);
  assert.deepEqual(ids('underbough', gear(onTask('under-the-downs', 'the-way-down'))), ['mission-1']);
  assert.deepEqual(ids('underbough', gear(onTask('tollhaven', 'the-tally-yard'))), ['mission-2']);
  const house = onTask('stormcallers-quest', 'first-fight-1');
  assert.deepEqual(ids('underbough', gear(undefined, house)), ['stormcallers-1'], 'the house’s quest’s fight');
  assert.deepEqual(ids('underbough', gear(undefined, onTask('stormcallers-quest', 'first-orders'))), []);
  const both = gear(onTask('under-the-downs', 'the-way-down'), house);
  assert.deepEqual(ids('underbough', both), ['mission-1', 'stormcallers-1'], 'both, the story’s first');
  assert.deepEqual(ids('underbough', gear(onTask('under-the-downs', 'hear-the-stranger-again'))), []);
  assert.deepEqual(ids('overlook', gear(onTask('under-the-downs', 'the-way-down'))), [], 'begun elsewhere');
  assert.deepEqual(ids('underbough', null), []);
});

test('the guards and the watch at the gate are fought there: their steps wait for no mission', () => {
  const gear = (story: QuestState, quest?: QuestState) => ({ story, quest }) as GearState;
  for (const [quest, task] of [
    ['under-the-downs', 'the-guard-post'],
    ['tollhaven', 'the-watch-over'],
  ] as const)
    assert.deepEqual(missionsWaiting('underbough', gear(onTask(quest, task))), [], task);
  const house = onTask('stormcallers-quest', 'first-fight-1');
  const ids = missionsWaiting('underbough', gear(onTask('under-the-downs', 'the-guard-post'), house));
  assert.deepEqual(
    ids.map((mission) => mission.id),
    ['stormcallers-1'],
    'the house’s still waits',
  );
});

test('a foe hunts the player while it is alert, standing, of the foes’ side and set on them', () => {
  const foe = (alert: number, target: number | null, health = 10, side = 'foes') => ({
    alert,
    view: { side, health, target },
  });
  const set = (...foes: ReturnType<typeof foe>[]) =>
    hunted({ player: 7, foes: new Map(foes.map((each, place) => [place, each])) });
  assert.ok(set(foe(1, null), foe(2, 7)));
  assert.ok(!set(foe(2, 8)), 'set on another');
  assert.ok(!set(foe(1, 7)), 'not yet alert');
  assert.ok(!set(foe(2, 7, 0)), 'fallen');
  assert.ok(!set(foe(2, 7, 10, 'players')), 'the players’ own');
  assert.ok(!set());
});

/** A gate on a game whose player stands in Underbough on the story at `task` (and the house’s quest at `house`),
 *  walked by `walk`. */
function gateOn(task: string | null, house?: QuestState) {
  const story = task === null ? undefined : onTask('under-the-downs', task);
  const gear = { story, quest: house } as GearState;
  const state = {
    foot: { node: UNDERBOUGH, dungeon: null, fallen: false, gear: { gear } } as ReturnType<GateGame['foot']>,
    at: [140, 12] as readonly [number, number],
    ...{ hunted: false, covered: false },
  };
  const [entered, rests, went] = [[] as [number, string][], [] as boolean[], [] as ('explore' | 'back')[]];
  const forest = { laid: true };
  const gate = new PathwayGate({
    foot: () => state.foot,
    at: () => state.at,
    hunted: () => state.hunted,
    covered: () => state.covered,
    enter: (number, name) => void entered.push([number, name]),
    explore: () => (went.push('explore'), forest.laid),
    turnBack: () => void went.push('back'),
    rest: (resting) => void rests.push(resting),
  });
  const walk = (...points: (readonly [number, number])[]) => {
    for (const point of points) {
      state.at = point;
      gate.look();
    }
  };
  gate.look();
  return { gate, state, walk, entered, rests, went, forest };
}

/** The ids of the missions the gate asks after. */
const asked = (gate: PathwayGate) => gate.asking?.missions.map(({ mission }) => mission.id) ?? null;

test('walking out through the gate with a mission waiting asks it; Begin goes into its run by its mouth', () => {
  const { gate, walk, entered, rests } = gateOn('the-way-down');
  walk([148, 12]);
  assert.equal(gate.asking, null, 'not yet through');
  walk([151, 12]);
  assert.deepEqual(asked(gate), ['mission-1']);
  assert.equal(rests.at(-1), true, 'the game’s keys rest while it stands');
  gate.answer(0);
  assert.deepEqual(entered, [[mouthOf('underbough', 'mission-1'), 'Under the Downs']]);
  assert.equal(gate.asking, null);
  assert.equal(rests.at(-1), false);
});

test('Turn back has the room stand the player back in the town; out through the gate again, it asks again', () => {
  const { gate, walk, entered, went } = gateOn('the-way-down');
  walk([151, 12]);
  assert.ok(gate.asking);
  gate.answer('back');
  assert.deepEqual(went, ['back']);
  walk([148.5, 12]);
  assert.equal(gate.asking, null, 'stood back under the arch, nothing asked');
  walk([152, 12]);
  assert.deepEqual(asked(gate), ['mission-1'], 'asked again walking out again');
  assert.deepEqual(entered, [], 'nothing begun');
});

test('with no mission waiting the gate asks to explore the forest or turn back', () => {
  for (const task of ['hear-the-stranger-again', null]) {
    const { gate, walk, went } = gateOn(task);
    walk([151, 12]);
    assert.deepEqual(asked(gate), [], `${task}: asked`);
    gate.answer('explore');
    assert.deepEqual(went, ['explore'], `${task}: set out into the forest`);
  }
  const { gate, walk, went, forest } = gateOn(null);
  forest.laid = false;
  walk([151, 12]);
  gate.answer('explore');
  assert.deepEqual(went, ['explore', 'back'], 'the forest not laid yet: turned back, not left out on the ride');
});

test('the gate’s words: Explore on Enter with none waiting, beside Begin with one, after the house’s with two', () => {
  const [one, two] = [{ name: 'Under the Downs' }, { name: "The Foreman's Dig" }];
  assert.deepEqual(gateWords([]), {
    ...{ title: 'Explore the forest?', line: 'Or turn back into the town.' },
    ...{ no: 'Turn back', yes: 'Explore' },
  });
  assert.deepEqual(gateWords([one]).also, ['Explore']);
  assert.deepEqual(gateWords([one, two]).also, ["Begin the Foreman's Dig", 'Explore']);
});

test('nothing is asked mid-fight with the guards, nor while foes hunt the player; once they are met, it is', () => {
  for (const [quest, guarded, next, mission] of [
    ['under-the-downs', 'the-guard-post', 'the-first-post', 'mission-1'],
    ['tollhaven', 'the-watch-over', 'the-tally-yard', 'mission-2'],
  ] as const) {
    const guards = gateOn(null);
    const gear: { story: QuestState } = { story: onTask(quest, guarded) };
    guards.state.foot = { ...guards.state.foot, gear: { gear: gear as GearState } } as ReturnType<GateGame['foot']>;
    guards.walk([151, 12]);
    assert.equal(guards.gate.asking, null, `${guarded}: Begin would skip them`);
    guards.walk([158, 14]);
    gear.story = onTask(quest, next);
    guards.walk([158, 14]);
    assert.deepEqual(asked(guards.gate), [mission], `${next}: asked where the guards fell, with no step back in`);
    guards.gate.answer('back');
    guards.walk([159, 14]);
    assert.equal(guards.gate.asking, null, 'turned back, not asked again standing there');
  }
  // The step changing while another foe still hunts the player there: asked once the hunt ends.
  const hunting = gateOn(null);
  const held: { story: QuestState } = { story: onTask('under-the-downs', 'the-guard-post') };
  hunting.state.foot = { ...hunting.state.foot, gear: { gear: held as GearState } } as ReturnType<GateGame['foot']>;
  hunting.walk([151, 12], [158, 14]);
  hunting.state.hunted = true;
  held.story = onTask('under-the-downs', 'the-first-post');
  hunting.walk([158, 14]);
  assert.equal(hunting.gate.asking, null, 'hunted: nothing asked');
  hunting.state.hunted = false;
  hunting.walk([158, 14]);
  assert.deepEqual(asked(hunting.gate), ['mission-1'], 'the hunt over, asked there');
  // Standing at the mouths as the room's first word on the gear comes, a mission already waiting: nothing comes.
  const late = gateOn(null);
  late.state.foot = { ...late.state.foot, gear: null } as ReturnType<GateGame['foot']>;
  late.walk([151, 12], [158, 14]);
  const story = onTask('under-the-downs', 'the-first-post');
  late.state.foot = { ...late.state.foot, gear: { gear: { story } as GearState } } as ReturnType<GateGame['foot']>;
  late.walk([158, 14]);
  assert.equal(late.gate.asking, null, 'the gear heard late is no mission come waiting');
  const far = gateOn(null);
  const gear: { story: QuestState } = { story: onTask('under-the-downs', 'the-guard-post') };
  far.state.foot = { ...far.state.foot, gear: { gear: gear as GearState } } as ReturnType<GateGame['foot']>;
  far.walk([151, 12], [200, 12]);
  gear.story = onTask('under-the-downs', 'the-first-post');
  far.walk([200, 12]);
  assert.equal(far.gate.asking, null, 'out on the ride past the mouths’ reach, nothing');
  const { gate, state, walk } = gateOn('the-way-down');
  state.hunted = true;
  walk([151, 12]);
  assert.equal(gate.asking, null, 'hunted');
  state.hunted = false;
  walk([145, 12], [151, 12]);
  assert.deepEqual(asked(gate), ['mission-1']);
});

test('with the story’s mission and the house’s both waiting, either is begun', () => {
  const house = onTask('stormcallers-quest', 'first-fight-1');
  const { gate, walk, entered } = gateOn('the-way-down', house);
  walk([151, 12]);
  assert.deepEqual(asked(gate), ['mission-1', 'stormcallers-1']);
  const { ui, step } = fakeInterface(1280, 720);
  const root = () => gate.layer(ui) ?? { id: 'none' };
  step(root);
  const card = gate.layer(ui);
  assert.match(card?.label ?? '', /^Begin a mission\? Or explore the forest, or turn back\.$/);
  assert.equal(byId(card ?? { id: 'none' }, 'foot:gate-also-0')?.label, "Begin the Foreman's Dig");
  assert.equal(byId(card ?? { id: 'none' }, 'foot:gate-also-1')?.label, 'Explore');
  const box = ui.boxOf('foot:gate-also-0');
  assert.ok(box);
  const spot = { x: box.x + 4, y: box.y + 4 };
  step(root, [
    { kind: 'pointer', ...spot },
    { kind: 'down', ...spot, button: 0 },
    { kind: 'up', ...spot, button: 0 },
  ]);
  assert.deepEqual(entered, [[mouthOf('underbough', 'stormcallers-1'), "The Foreman's Dig"]]);
});

test('a menu over the question has the keys and Escape; the question stands under it and asks again once it shuts', () => {
  const listeners: ((event: KeyboardEvent) => void)[] = [];
  const { gate, state, walk, rests } = gateOn('the-way-down');
  gate.listen({ addEventListener: (_kind: string, heard: unknown) => void listeners.push(heard as never) });
  walk([151, 12]);
  state.covered = true;
  const held = rests.length;
  const stopped = { by: false };
  const escape = {
    key: 'Escape',
    repeat: false,
    stopImmediatePropagation: () => (stopped.by = true),
    preventDefault: () => 0,
  };
  for (const heard of listeners) heard(escape as unknown as KeyboardEvent);
  assert.ok(gate.asking && !stopped.by, 'Escape left to the menu');
  const { ui, step } = fakeInterface(1280, 720);
  step(() => gate.layer(ui) ?? { id: 'none' }, [{ kind: 'pad', button: 'back' }]);
  assert.ok(gate.asking, 'nor the pad’s B, the question under the menu');
  assert.equal(gate.layer(ui), null, 'drawn under the menu');
  gate.look();
  assert.equal(rests.length, held, 'the menu keeps the keys it holds');
  // The menu's layer, drawn first, shuts it on the pad's B; the same press leaves the question standing.
  state.covered = false;
  step(() => gate.layer(ui) ?? { id: 'none' }, [{ kind: 'pad', button: 'back' }]);
  assert.ok(gate.asking, 'the B that shut the menu');
  assert.equal(rests.at(-1), true, 'the question takes them again');
});

test('the question is drawn as the dock’s, its Begin and Explore pressed, and put away off the town', () => {
  const { gate, walk, state, entered, went } = gateOn('the-way-down');
  walk([151, 12]);
  const { ui, step } = fakeInterface(1280, 720);
  const root = () => gate.layer(ui) ?? { id: 'none' };
  step(root);
  const card = gate.layer(ui);
  assert.equal(card?.id, 'foot:gate');
  assert.match(card?.label ?? '', /^Begin Under the Downs\? Or explore the forest, or turn back\.$/);
  assert.equal(byId(card ?? { id: 'none' }, 'foot:gate-no')?.label, 'Turn back  Esc');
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
  step(root);
  const explore = ui.boxOf('foot:gate-also-0');
  assert.ok(explore);
  const there = { x: explore.x + 4, y: explore.y + 4 };
  step(root, [
    { kind: 'pointer', ...there },
    { kind: 'down', ...there, button: 0 },
    { kind: 'up', ...there, button: 0 },
  ]);
  assert.deepEqual(went, ['explore'], 'Explore pressed');
  walk([145, 12], [151, 12]);
  assert.ok(gate.asking);
  state.foot = null;
  gate.look();
  assert.equal(gate.asking, null, 'at sea, nothing asked');
  assert.deepEqual(went, ['explore'], 'put away, not turned back');
});

test('Enter begins and Escape turns back while the question stands, and no key reaches the game behind it', () => {
  const listeners: ((event: KeyboardEvent) => void)[] = [];
  const { gate, walk, entered, went } = gateOn('the-way-down');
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
  assert.ok(press('Escape') && gate.asking === null && entered.length === 0, 'Escape answers');
  assert.deepEqual(went, ['back'], 'Escape turns back');
  walk([145, 12], [151, 12]);
  press('Enter');
  assert.deepEqual(entered, [[mouthOf('underbough', 'mission-1'), 'Under the Downs']]);
});
