import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { QuestState } from '../../network/questMessages.ts';
import { BINDS } from '../../player/input.ts';
import type { NodeInfo } from '../worldData.ts';
import { goalNodes, QUESTS, type QuestLine } from './questBook.ts';
import { type Chart, LEGS, type Standing, guideOf } from './waypoint.ts';

/** A test's quest after the file's, whose goals are of kinds the houses' quests ask none of. */
const TEST_ROAD: QuestLine = {
  id: 'test-quest',
  name: 'A Test Quest',
  begin: 'stormBegin',
  tasks: [
    {
      id: 'take-back-storm',
      task: 'Take back the storm-glass',
      goals: [
        { kind: 'reach', node: 'saltgrass-downs', place: 'The Tithe Barns', text: 'The Tithe Barns' },
        { kind: 'kill', node: 'saltgrass-downs', place: 'Tithe Camp', count: 5, text: 'Tithe at Tithe Camp' },
        { kind: 'gather', resource: 'brineglass', count: 3, text: 'Brineglass to gather' },
      ],
    },
    { id: 'catch-tithe-sea', task: 'At sea', goals: [{ kind: 'sea', side: 'tithe', text: 'A Tithe ship beaten' }] },
    {
      id: 'search-hoard-isle',
      task: 'Search the hoard isle',
      goals: [
        { kind: 'land', island: 'isle', text: 'Land on a guarded isle' },
        { kind: 'scavenge', count: 2, text: 'Wrecks to search' },
      ],
    },
    {
      id: 'face-high-assessor',
      task: 'Face the High Assessor',
      goals: [
        { kind: 'enter', node: 'maw-shallows', text: 'The Maw of the Shallows' },
        { kind: 'cast', count: 2, text: 'Lash the Tithe with lightning' },
        { kind: 'kill', node: 'maw-shallows', types: ['High Assessor Corvane'], text: 'High Assessor Corvane' },
      ],
    },
    {
      id: 'tail-collector',
      task: 'Tail a collector',
      goals: [
        {
          kind: 'tail',
          node: 'saltgrass-downs',
          from: 'Saltgrass',
          to: 'Chalkpit Ruin',
          foe: 'Collector',
          text: 'Follow',
        },
      ],
    },
    {
      id: 'reckoner-isle',
      task: "Take the reckoner's isle",
      goals: [
        { kind: 'land', island: 'isle', text: 'Land on a guarded isle' },
        { kind: 'kill', types: ['Reeve'], rank: 'Elite', island: 'isle', text: "The isle's leader" },
      ],
    },
  ],
} as unknown as QuestLine;
(QUESTS as QuestLine[]).push(TEST_ROAD);

/** The room's word on a character at the task `task` of the quest `quest`, its goals' counts `counts`. */
function onTask(quest: string, task: string, counts: readonly number[] = []): QuestState {
  const number = QUESTS.findIndex((line) => line.id === quest);
  const index = QUESTS[number]?.tasks.findIndex((each) => each.id === task) ?? -1;
  assert.ok(number >= 0 && index >= 0, `${quest} ${task} in the file`);
  return { quest: number + 1, task: index, counts, done: [], choices: [], at: null };
}

const node = (parts: Partial<NodeInfo> & Pick<NodeInfo, 'id' | 'kind' | 'name'>): NodeInfo => ({
  continent: 'continent-1',
  ring: [],
  spawns: [[0, 0]],
  centre: [0, 0],
  ...parts,
});

const OVERLOOK = node({
  id: 'overlook-social',
  kind: 'social',
  name: 'Overlook',
  spawns: [[1000, 0]],
  stations: [
    { kind: 'weaponsmith', keeper: [1010, 5], counter: [1010, 4] },
    { kind: 'stormcallers', keeper: [1040, 5], counter: [1040, 4] },
  ],
});
const SALTGRASS = node({
  id: 'saltgrass-downs',
  kind: 'patrol',
  name: 'Saltgrass Downs',
  spawns: [[5000, 0]],
  places: [{ name: 'Saltgrass', at: [5200, 300], radius: 40 }],
  resources: [{ at: [5100, 100] }, { at: [5900, 900] }],
});
const GULLWING = node({ id: 'gullwing-vale', kind: 'patrol', name: 'Gullwing Vale', spawns: [[-8000, 0]] });
const MAW = node({ id: 'maw-shallows', kind: 'boss', name: 'The Maw of the Shallows', spawns: [[-8100, 50]] });
const MILL = node({ id: 'burned-mill', kind: 'mission', name: 'The Burned Mill', spawns: [[5600, 900]] });
const CHART: Chart = {
  nodes: [OVERLOOK, SALTGRASS, GULLWING, MAW, MILL],
  layouts: [
    {
      id: 'gullwing-vale',
      areas: [{ kind: 'gate', name: '', at: [-8300, 400], radius: 40, leads_to: 'maw-shallows' }],
    },
    {
      id: 'burned-mill',
      areas: [{ kind: 'gate', name: '', at: [5550, 880], radius: 40, leads_to: 'saltgrass-downs' }],
    },
  ],
};

/** The guide's point and its steps' words, as the compass and the tracker show them. */
const guide = (...args: Parameters<typeof guideOf>) => {
  const { at, notes } = guideOf(...args);
  return { at, notes };
};

const land = (zone: NodeInfo, feet: readonly [number, number], more: Partial<Extract<Standing, { on: 'land' }>> = {}) =>
  ({ on: 'land', node: zone, at: feet, marked: null, foes: [], ...more }) as const;
const sea = (ship: readonly [number, number], more: Partial<Extract<Standing, { on: 'sea' }>> = {}) =>
  ({ on: 'sea', at: ship, isles: [], hostiles: [], ...more }) as const;

test('a tail points at its start in its zone, the room’s mark once it walks, its landing from the sea and from Overlook', () => {
  const tail = onTask('test-quest', 'tail-collector');
  assert.deepEqual(guide(tail, land(SALTGRASS, [5000, 0]), CHART), { at: [5200, 300], notes: [null] });
  assert.deepEqual(guide(tail, land(SALTGRASS, [5000, 0], { marked: [5300, 320] }), CHART).at, [5300, 320]);
  assert.deepEqual(guide(tail, sea([0, -2000]), CHART), { at: [5000, 0], notes: [LEGS.sail('Saltgrass Downs')] });
  assert.deepEqual(guide(tail, land(OVERLOOK, [1000, 0]), CHART), { at: [5000, 0], notes: [LEGS.ship] });
});

test('a keeper is pointed at at their counter in the social space, and the space’s landing from away', () => {
  const smiths = onTask('house', 'find-your-way');
  assert.deepEqual(guide(smiths, land(OVERLOOK, [1000, 0]), CHART).at, [1010, 4]);
  assert.deepEqual(guide(smiths, sea([0, 0]), CHART).at, [1000, 0]);
  const pledge = onTask('house', 'choose-house');
  assert.deepEqual(guide(pledge, land(OVERLOOK, [1000, 0]), CHART).at, [1040, 4], 'any chapel');
  const stranger = onTask('house', 'hear-the-stranger');
  assert.deepEqual(guide(stranger, land(OVERLOOK, [1000, 0]), CHART), { at: null, notes: [LEGS.here] });
});

test('the stranger is sought in a city’s social space, never in an explore hub, which keeps only its own keepers', () => {
  const underbough = node({
    id: 'underbough',
    kind: 'social',
    name: 'Underbough',
    spawns: [[3000, 0]],
    stations: [{ kind: 'mage', keeper: [3010, 5], counter: [3010, 4] }],
  });
  const chart = { ...CHART, nodes: [...CHART.nodes, underbough] };
  for (const [quest, task] of [
    ['house', 'hear-the-stranger'],
    ['under-the-downs', 'thules-orders'],
  ] as const) {
    const talk = onTask(quest, task);
    assert.deepEqual(guide(talk, land(underbough, [3000, 0]), chart), { at: [1000, 0], notes: [LEGS.ship] }, task);
    assert.deepEqual(guide(talk, sea([2900, 0]), chart), { at: [1000, 0], notes: [LEGS.sail('Overlook')] }, task);
  }
  const smiths = onTask('house', 'find-your-way');
  const unknown = { ...chart, nodes: chart.nodes.map((each) => ({ ...each, stations: undefined })) };
  assert.deepEqual(guide(smiths, sea([2900, 0]), unknown).at, [1000, 0], 'stations not yet known: a city’s keepers');
});

test('a goal in a zone through a gate points at the gate in its patrol, and the patrol’s landing from the sea', () => {
  const maw = onTask('test-quest', 'face-high-assessor');
  assert.deepEqual(guide(maw, land(GULLWING, [-8000, 0]), CHART), {
    at: [-8300, 400],
    notes: [LEGS.gate('The Maw of the Shallows'), LEGS.anywhere],
  });
  assert.deepEqual(guide(maw, sea([-6000, 0]), CHART).at, [-8000, 0]);
  const inside = { foes: [{ name: 'High Assessor Corvane', rank: 5, at: [-8150, 60] as const }] };
  assert.deepEqual(guide(onTask('test-quest', 'face-high-assessor', [1]), land(MAW, [-8100, 0], inside), CHART), {
    at: [-8150, 60],
    notes: [null, LEGS.anywhere, null],
  });
});

test('a goal done at sea points at the nearest of its kind in sight, and says to search where none is', () => {
  const ship = onTask('test-quest', 'catch-tithe-sea');
  const hostiles = [
    { faction: 1, at: [300, 0] as const },
    { faction: 1, at: [900, 0] as const },
  ];
  assert.deepEqual(guide(ship, sea([0, 0], { hostiles }), CHART).at, [300, 0]);
  assert.deepEqual(guide(ship, sea([0, 0]), CHART), { at: null, notes: [LEGS.search] });
  assert.deepEqual(guide(ship, land(OVERLOOK, [1000, 0]), CHART), { at: null, notes: [LEGS.ship] });
  // The leave's key as bound, in words on the keys and on the pad.
  assert.equal(LEGS.ship, 'Hold N to return to your ship');
  BINDS.device = 'pad';
  assert.equal(LEGS.ship, 'Hold View to return to your ship');
  BINDS.device = 'keys';
  const isle = onTask('test-quest', 'search-hoard-isle');
  const isles = [
    { kind: 'cove', at: [100, 0] as const },
    { kind: 'ruin', at: [400, 0] as const },
  ];
  assert.deepEqual(guide(isle, sea([0, 0], { isles }), CHART).at, [400, 0], 'an isle, not a cove');
  // In home waters none is ever in sight: the way out to the open sea, for a ship and an isle alike.
  const open = () => [0, -8_000] as const;
  assert.deepEqual(guide(ship, sea([0, 0], { open }), CHART), { at: [0, -8_000], notes: [LEGS.open] });
  assert.deepEqual(guide(isle, sea([0, 0], { open }), CHART).at, [0, -8_000]);
  assert.deepEqual(guide(ship, sea([0, 0], { hostiles, open }), CHART).at, [300, 0], 'one in sight first');
  assert.deepEqual(guide(ship, sea([0, 0], { open: () => null }), CHART), { at: null, notes: [LEGS.search] });
});

test('a goal done anywhere says so and leaves the compass to the next, and gathering points at the nearest materials', () => {
  const storm = onTask('test-quest', 'take-back-storm', [1, 5]);
  const gathered = guide(storm, land(SALTGRASS, [5000, 0]), CHART);
  assert.deepEqual(gathered.at, [5100, 100], 'the nearest Brineglass');
  const cast = QUESTS.flatMap((quest) => quest.tasks.map((task) => ({ quest, task }))).find(({ task }) =>
    task.goals.some((goal) => goal.kind === 'cast'),
  );
  assert.ok(cast);
  const casting = guide(onTask(cast.quest.id, cast.task.id), land(SALTGRASS, [5000, 0]), CHART);
  const index = cast.task.goals.findIndex((goal) => goal.kind === 'cast');
  assert.equal(casting.notes[index], LEGS.anywhere);
});

test('in an instance reached through a gate, the way back is that gate to the zone the goal is in', () => {
  const tail = onTask('test-quest', 'tail-collector');
  assert.deepEqual(guide(tail, land(MILL, [5600, 900]), CHART), {
    at: [5550, 880],
    notes: [LEGS.gate('Saltgrass Downs')],
  });
});

test('inside a dungeon only what stands in it is pointed at, the rest waiting until the player is out', () => {
  const tail = onTask('test-quest', 'tail-collector');
  assert.deepEqual(guide(tail, land(SALTGRASS, [100, 100], { inside: true }), CHART), { at: null, notes: [null] });
  const inside = { inside: true, foes: [{ name: 'High Assessor Corvane', rank: 5, at: [12, 30] as const }] };
  const boss = onTask('test-quest', 'face-high-assessor', [1]);
  assert.deepEqual(guide(boss, land(MAW, [10, 10], inside), CHART).at, [12, 30]);
});

test('gathering points at the materials of the zone the player stands in before another patrol’s', () => {
  const storm = onTask('test-quest', 'take-back-storm', [1, 5]);
  assert.deepEqual(guide(storm, land(SALTGRASS, [5900, 1000]), CHART).at, [5900, 900]);
});

test('a gather of brineglass points at a patrol of its own island, never at a nearer one of another resource', () => {
  const storm = onTask('test-quest', 'take-back-storm', [1, 5]);
  const cairn = node({
    ...{ id: 'cairn-moor', kind: 'patrol', name: 'Cairn Moor', continent: 'continent-2', spawns: [[-1000, 0]] },
    resources: [{ at: [-1100, 0] }],
  });
  const chart = { ...CHART, nodes: [...CHART.nodes, cairn] };
  const ashore = guide(storm, land(cairn, [-1000, 0]), chart);
  assert.deepEqual([ashore.at, ashore.notes.at(-1)], [[5000, 0], LEGS.ship], 'back to the ship, for the Downs');
  assert.equal(guide(storm, sea([-1200, 0]), chart).notes.at(-1), LEGS.sail('Saltgrass Downs'), 'past Cairn Moor');
});

test('from the sea, a gather points at a patrol of its island though the world’s nodes carry no resource places', () => {
  const storm = onTask('test-quest', 'take-back-storm', [1, 5]);
  const world = { ...CHART, nodes: CHART.nodes.map((each) => ({ ...each, resources: undefined })) };
  const guided = guide(storm, sea([3000, 0]), world);
  assert.deepEqual([guided.at, guided.notes.at(-1)], [[5000, 0], LEGS.sail('Saltgrass Downs')]);
});

test('on a sea’s island: its wrecks not yet searched, its leader if it is of the goal’s kind, else back to the ship', () => {
  const wrecks = [
    [100, 0],
    [300, 0],
  ] as const;
  const isle = (kind: string) =>
    node({ id: 'isle-1-00000000000000ff', kind: 'patrol', name: 'An isle', isle: kind, wrecks });
  const search = onTask('test-quest', 'search-hoard-isle', [1]);
  assert.deepEqual(guide(search, land(isle('ruin'), [0, 0]), CHART).at, [100, 0]);
  assert.deepEqual(guide(search, land(isle('ruin'), [0, 0], { spent: [0] }), CHART).at, [300, 0], 'one searched');
  assert.deepEqual(guide(search, land(isle('ruin'), [0, 0], { spent: [0, 1] }), CHART), {
    at: null,
    notes: [null, LEGS.ship],
  });
  const leader = onTask('test-quest', 'reckoner-isle', [1]);
  const reeve = { foes: [{ name: 'Reeve', rank: 3, at: [50, 50] as const }] };
  assert.deepEqual(guide(leader, land(isle('ruin'), [0, 0], reeve), CHART).at, [50, 50]);
  assert.deepEqual(guide(leader, land(isle('cove'), [0, 0], reeve), CHART), { at: null, notes: [null, LEGS.ship] });
  const ship = onTask('test-quest', 'catch-tithe-sea');
  assert.deepEqual(guide(ship, land(isle('ruin'), [0, 0]), CHART), { at: null, notes: [LEGS.ship] });
});

test('a keeper or materials are never sought in a zone locked to the player', () => {
  const locked = node({ id: 'sunspire-social', kind: 'social', name: 'Sunspire', spawns: [[0, 50]], locked: true });
  const chart = { ...CHART, nodes: [...CHART.nodes, locked] };
  assert.deepEqual(guide(onTask('house', 'find-your-way'), sea([0, 0]), chart).at, [1000, 0], 'Overlook, not Sunspire');
});

/** Underbough, the town the story's missions are begun from, its Pathway Gate east of its spawn. */
const UNDERBOUGH = node({
  id: 'underbough',
  kind: 'social',
  name: 'Underbough',
  spawns: [[3000, 0]],
  pathway: [3150, 12, -Math.PI / 2],
});

test("the story's mission is pointed at its mouth, Underbough's Pathway Gate: from the sea at the town, then the gate", () => {
  const chart = { ...CHART, nodes: [OVERLOOK, SALTGRASS, GULLWING, MAW, MILL, UNDERBOUGH] };
  const gate = [3150, 12] as const;
  const wayDown = onTask('under-the-downs', 'the-way-down');
  assert.deepEqual(guide(wayDown, sea([0, -2000]), chart), { at: [3000, 0], notes: [LEGS.sail('Underbough')] });
  assert.deepEqual(guide(wayDown, land(OVERLOOK, [1000, 0]), chart), { at: [3000, 0], notes: [LEGS.ship] });
  assert.deepEqual(guide(wayDown, land(UNDERBOUGH, [3000, 0]), chart).at, gate, 'the gate, unmarked');
  assert.deepEqual(guide(wayDown, land(UNDERBOUGH, [3000, 0], { marked: [3140, 10] }), chart).at, [3140, 10]);
  // A post of its run, from outside the run: the gate again; from the sea, the town.
  const post = onTask('under-the-downs', 'the-first-post');
  assert.deepEqual(guide(post, land(UNDERBOUGH, [3000, 0]), chart).at, gate);
  assert.deepEqual(guide(post, sea([0, -2000]), chart).at, [3000, 0]);
  assert.deepEqual(goalNodes(post), ['underbough'], 'the held map rings the town it is begun from');
});

test("inside the mission's run each post and the dig point at the room's mark for them", () => {
  const chart = { ...CHART, nodes: [OVERLOOK, SALTGRASS, GULLWING, MAW, MILL, UNDERBOUGH] };
  const ids = ['the-first-post', 'the-second-post', 'the-third-post', 'the-fourth-post', 'bring-down-hask'];
  const story = QUESTS.find((line) => line.id === 'under-the-downs');
  const runTasks = story?.tasks.filter((task) => task.goals.some((goal) => goal.node?.includes('--mission-'))) ?? [];
  assert.equal(runTasks.length, ids.length, `the five tasks of the run: ${runTasks.map((task) => task.id).join()}`);
  for (const task of runTasks) {
    const inRun = land(UNDERBOUGH, [10, 10], { inside: true, marked: [40, 60] });
    assert.deepEqual(guide(onTask('under-the-downs', task.id), inRun, chart).at, [40, 60], task.id);
  }
});

test('the house’s quest: foes felled are done anywhere, the forest’s dead and horde pointed at the Pathway Gate', () => {
  const chart = { ...CHART, nodes: [...CHART.nodes, UNDERBOUGH] };
  const forest = LEGS.forest('Underbough');
  for (const task of ['search-the-dead', 'the-horde', 'search-the-dead-again']) {
    const step = onTask('stormcallers-quest', task);
    assert.deepEqual(guide(step, sea([0, -2000]), chart), { at: [3000, 0], notes: [LEGS.sail('Underbough')] }, task);
    assert.deepEqual(guide(step, land(OVERLOOK, [1000, 0]), chart), { at: [3000, 0], notes: [LEGS.ship] }, task);
    assert.deepEqual(guide(step, land(UNDERBOUGH, [3000, 0]), chart), { at: [3150, 12], notes: [forest] }, task);
    const out = guide(step, land(UNDERBOUGH, [3400, 0]), chart);
    assert.deepEqual(out, { at: null, notes: [forest] }, `${task}, out past the gate`);
  }
  for (const task of ['fell-with-the-art', 'fell-more']) {
    const step = onTask('stormcallers-quest', task);
    assert.deepEqual(guide(step, land(OVERLOOK, [1000, 0]), chart), { at: null, notes: [LEGS.anywhere] }, task);
  }
});
