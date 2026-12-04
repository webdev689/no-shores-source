import assert from 'node:assert/strict';
import { test } from 'node:test';
import book from '../../../content/quests/quests.json' with { type: 'json' };
import type { QuestState } from '../network/questMessages.ts';
import { regionsOf } from '../overworld/regions.ts';
import { fakeInterface } from '../ui/uiForTests.ts';
import { islandPanelNode, islandScreen } from './islandPanel.ts';
import { STYLE_WORDS, entriesOf, islandPanelOf } from './islandWords.ts';
import { MISSIONS, missionLanding } from './missions.ts';
import type { NodeInfo } from './worldData.ts';

const WHERE = { continent: 'continent-1', ring: [], spawns: [], centre: [0, 0] as const };
const node = (id: string, kind: NodeInfo['kind'], name: string, more: object = {}) =>
  ({ ...WHERE, id, kind, name, ...more }) as unknown as NodeInfo;
const LANDINGS = ['Shingle Landing', 'Hollow Coven', 'The Sunken Gate'].map((name) => ({
  name,
  at: [0, 0],
  radius: 0,
}));
const NODES = [
  node('saltgrass-downs', 'patrol', 'The Saltgrass Downs', { landings: LANDINGS }),
  node('krakens-grotto', 'dungeon', "Kraken's Grotto"),
];
/** Saltmere in two regions: the Downs' to the west, the Weirlands to the east. */
const SALTMERE = {
  id: 'continent-1',
  plan: null,
  nodes: NODES,
  regions: regionsOf(
    JSON.stringify([
      {
        island: 'continent-1',
        regions: [
          { name: 'The Beacon Shore', centre: [0, 0], anchorage: [0, -600], nodes: ['saltgrass-downs'] },
          {
            name: 'The Weirlands',
            centre: [5_000, 0],
            anchorage: [5_000, -600],
            nodes: ['krakens-grotto', 'tollhaven'],
          },
        ],
      },
    ]),
    [],
  ),
};
const [DOWNS_SEA, WEIRLANDS_SEA] = [[100, -700] as const, [4_800, -700] as const];
/** The story quest in the real file, by its number as the rooms count (from 1), and its tasks by id. */
const STORY = book.quests.findIndex((quest) => 'story' in quest && quest.story) + 1;
const TASKS = book.quests[STORY - 1]?.tasks.map((task) => task.id) ?? [];
const onTask = (task: string): QuestState => ({
  ...{ quest: STORY, task: TASKS.indexOf(task), counts: [], done: [], choices: [], at: null },
});
const tiles = (story: QuestState | null, ship: readonly [number, number] = DOWNS_SEA) =>
  entriesOf(islandPanelOf(SALTMERE, false, { activities: null, gates: null, named: (id) => id, story }, ship));

test("the mission's tile stands first in the Downs' region while its way down and its run are the story's task", () => {
  assert.ok(STORY > 0 && TASKS.length === 9, `the story quest: ${TASKS.join(', ')}`);
  const [mission] = MISSIONS;
  assert.ok(mission);
  for (const task of TASKS.slice(1, 8)) {
    const [first] = tiles(onTask(task));
    assert.deepEqual([first?.id, first?.kind, first?.act.does], [mission.id, 'mission', 'mission'], task);
    assert.equal(first?.name, 'Under the Downs');
  }
  for (const task of [TASKS[0], TASKS[8]] as const)
    assert.ok(!tiles(onTask(task ?? '')).some((entry) => entry.kind === 'mission'), `none at ${task}`);
  assert.ok(!tiles(null).some((entry) => entry.kind === 'mission'), 'none before the story');
  assert.ok(!tiles(onTask('the-way-down'), WEIRLANDS_SEA).some((entry) => entry.kind === 'mission'), 'none elsewhere');
  const met = { ...onTask('the-way-down'), counts: [1] };
  assert.ok(!tiles(met).some((entry) => entry.kind === 'mission'), 'none once its goal there is met');
});

test("the mission's tile bears the story's open book on the bronze of a place of no tier", () => {
  const panel = islandPanelOf(
    SALTMERE,
    false,
    { activities: null, gates: null, named: (id) => id, story: onTask('the-way-down') },
    DOWNS_SEA,
  );
  const { ui, step } = fakeInterface(1280, 720);
  const acts = { choose: () => undefined, act: () => undefined, back: () => undefined };
  const root = () => islandPanelNode(ui, panel, null, null, acts);
  step(root);
  step(root, [], 1);
  const picture = ui.laid.find((each) => each.node.id === 'island:mission-1')?.node.picture?.key ?? '';
  // The key names the emblem, its tier (`-` for none, its metal the bronze) and the entry.
  const [emblem, tier, id] = picture.split(' ').slice(3, 6);
  assert.deepEqual([emblem, tier, id], ['story', '-', 'mission-1'], `the story's book on the bronze: ${picture}`);
  const [entry] = tiles(onTask('the-way-down'));
  assert.equal(entry?.tier, undefined, 'a mission is of no tier');
});

test("the mission's tile says its caves are a dig still being worked, and is shut as its locked zone's tile would be", () => {
  const [entry] = tiles(onTask('the-way-down'));
  const [mission] = MISSIONS;
  assert.ok(mission && entry?.kind === 'mission');
  assert.deepEqual(entry.rows[0], [
    'Kind',
    `${STYLE_WORDS[mission.style] ?? mission.style}, then a dig still being worked`,
  ]);
  assert.equal(entry.shut, null, 'open while its zone is');
  const locked = { ...SALTMERE, nodes: SALTMERE.nodes.map((each) => ({ ...each, locked: true })) };
  const panel = islandPanelOf(
    locked,
    false,
    { activities: null, gates: null, named: (id) => id, story: onTask('the-way-down') },
    DOWNS_SEA,
  );
  const shut = entriesOf(panel).find((each) => each.kind === 'mission');
  const zone = entriesOf(panel).find((each) => each.id === 'saltgrass-downs');
  assert.ok(shut?.shut, 'shut under a locked zone');
  assert.equal(shut.shut, zone?.shut ?? shut.shut, 'for the zone’s own reason');
});

test("its press lands at the Downs' landing zone its file names as nearest the mouth", () => {
  assert.deepEqual(missionLanding('mission-1', NODES), { node: 'saltgrass-downs', zone: 0 });
  assert.deepEqual(missionLanding('mission-1', [node('saltgrass-downs', 'patrol', 'The Downs')]), {
    node: 'saltgrass-downs',
    zone: undefined,
  });
  assert.equal(missionLanding('mission-9', NODES), null);
  const [entry] = tiles(onTask('the-guard-post'));
  assert.equal(entry?.act.words, `Land at ${MISSIONS[0]?.landing}`);
});

test("pressed on the island's screen, the tile lands at that zone of the Downs, choosing the Downs first", () => {
  const done: string[] = [];
  const screen = islandScreen({
    landmass: () => ({ ...SALTMERE, outline: [] }) as never,
    sea: () => ({ position: DOWNS_SEA, view: { docked: false } }) as never,
    chosen: () => null,
    facts: () => ({ activities: null as never, gates: null, story: onTask('the-way-down') }),
    named: (id) => id,
    zoneMap: { sheet: () => ({}) as never, parchment: () => null },
    choose: (id) => void done.push(`choose ${id}`),
    back: () => undefined,
    does: {
      land: (id, zone) => void done.push(`land ${id} ${zone}`),
      dungeon: () => undefined,
      depths: () => undefined,
      playlist: () => undefined,
    },
  });
  screen.act('mission-1');
  assert.deepEqual(done, ['choose saltgrass-downs', 'land saltgrass-downs 0']);
});

test("the harbour's tile stands among the Weirlands', where Tollhaven is, from the way over to Calder's duel", () => {
  const harbour = book.quests.findIndex((quest) => quest.id === 'tollhaven') + 1;
  const tasks = book.quests[harbour - 1]?.tasks.map((task) => task.id) ?? [];
  const onTask = (task: string): QuestState => ({
    quest: harbour,
    task: tasks.indexOf(task),
    counts: [],
    done: [],
    choices: [],
    at: null,
  });
  const listed = (task: string, ship: readonly [number, number]) =>
    tiles(onTask(task), ship).filter((entry) => entry.kind === 'mission');
  for (const task of ['the-way-over', 'the-watch-over', 'the-tally-yard', 'follow-the-porter', 'portreeve-calder']) {
    const [tile] = listed(task, WEIRLANDS_SEA);
    assert.deepEqual([tile?.id, tile?.name], ['mission-2', 'Tollhaven'], task);
    assert.deepEqual(tile?.rows[0], ['Kind', 'A harbour the Grey Tithe hold, then its quay']);
    assert.deepEqual(listed(task, DOWNS_SEA), [], `${task}: not off the Downs`);
  }
  for (const task of ['hear-kerra-out', 'set-sail']) assert.deepEqual(listed(task, WEIRLANDS_SEA), [], task);
});
