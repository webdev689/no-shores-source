import { builtFile } from '../../../server/builtForTests.ts';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { capOn } from './phoneRig.test.ts';
import { MARK_FLOATS } from '../combat/marks.ts';
import { ASKS, type GearAsk, type GearState } from '../network/gearMessages.ts';
import type { QuestState } from '../network/questMessages.ts';
import {
  GATHER_STIR_M,
  LORE_REACH_M,
  NODE_REACH_M,
  POINT_REACH_M,
  STORY_BEHIND_ON_FOOT,
  gearInRoom,
  questRings,
  tellsPrologue,
  useAt,
} from './footGear.ts';
import { markedHere } from './overheadMarks.ts';
import { PATCH } from './isleNature.ts';
import { leastSeconds } from './skills/skillAct.ts';
import { LORE_PICTURE } from './compendium/loreArt.ts';
import { QUESTS } from './quests/questBook.ts';
import { OPEN_AT } from './gearScreen.ts';
import { SERVED_M, countersOf } from './plazaLife.ts';
import type { StationInfo } from './nodes.ts';

const WEAPONSMITH: StationInfo = { kind: 'weaponsmith', keeper: [0, -2], counter: [0, 0] };
const CHANDLER: StationInfo = { kind: 'chandler', keeper: [20, -2], counter: [20, 0] };
/** A vein to quarry, with Quarrying at level 12. */
const lying = {
  nodes: [{ index: 3, x: 10, y: 0, z: 0, skill: 1, picture: 0 }],
  resources: [0],
  drops: [{ id: 1, rarity: 3, slot: 0, at: [5, 5, 1] }],
  standing: { skillXp: [0, 1440, 0, 0] },
} as unknown as GearState;

test('E at a counter opens its tab, and near a node begins its act there', () => {
  const asked: GearAsk[] = [];
  const ask = (each: GearAsk) => asked.push(each);
  assert.match(useAt(0.5, 0.5, { stations: [WEAPONSMITH] }, lying, ask)?.words ?? '', /^The Weaponsmith/);
  const gather = useAt(10 + NODE_REACH_M - 0.1, 0, { stations: [WEAPONSMITH] }, lying, ask);
  assert.equal(gather?.words, 'Mine · Quarrying 12', 'its act, its skill and the level in it');
  assert.equal(gather?.gather?.index, 3, 'its act begins at that node (footAct.ts)');
  assert.equal(gather?.hold, undefined, 'never a hold: the act is played');
  assert.equal(capOn(gather), 'Tap', 'on a phone a tap begins it');
  gather?.run();
  assert.deepEqual(asked, [{ kind: ASKS.gather, node: 3 }], 'run alone, it asks the room');
  assert.equal(
    useAt(10 + NODE_REACH_M + 0.1, 0, { stations: [WEAPONSMITH] }, lying, ask),
    null,
    "out of the room's reach",
  );
  assert.equal(
    useAt(20, 0, { stations: [CHANDLER] }, null, ask),
    null,
    'a station that deals with no one offers nothing',
  );
});

test('each node is offered by its act, and a node of water is left to the rod', () => {
  const asked: GearAsk[] = [];
  const near = 10 + NODE_REACH_M - 0.1;
  const offered = (skill: number) => {
    const gear = { ...lying, nodes: [{ index: 3, x: 10, y: 0, z: 0, skill }], standing: undefined } as GearState;
    return useAt(near, 0, {}, gear, (each) => asked.push(each));
  };
  const words = [0, 1, 2, 3].map((skill) => offered(skill)?.words);
  assert.deepEqual(words, ['Fell · Forestry 0', 'Mine · Quarrying 0', 'Reap · Gathering 0', undefined]);
  assert.deepEqual(
    [0, 1, 2, 3].map((skill) => offered(skill)?.gather?.skill),
    [0, 1, 2, undefined],
  );
  assert.equal(offered(3), null, 'the rod offers its cast there (`footFishing.ts`)');
  const pond = { index: 1, x: 10, y: 0, z: 0, skill: 3 };
  const both = {
    ...lying,
    nodes: [pond, { index: 3, x: 10.5, y: 0, z: 0, skill: 0 }],
    standing: undefined,
  } as GearState;
  assert.equal(useAt(near, 0, {}, both, () => {})?.gather?.index, 3, 'water within reach hides no tree beside it');
  const full = { ...both, full: [3] } as GearState;
  assert.equal(
    useAt(near, 0, {}, full, () => {}),
    null,
    'nor offers one the full bag refuses',
  );
  assert.deepEqual(asked, [], 'nothing asked');
});

test('of two nodes within reach, E offers the one nearest the look', () => {
  // Two trees beside the feet, one north and one east; the look is a bearing clockwise from north.
  const trees = [
    { index: 4, x: 0, y: -2, z: 0, skill: 0 },
    { index: 7, x: 2, y: 0, z: 0, skill: 0 },
  ];
  const gear = { ...lying, nodes: trees, standing: undefined } as GearState;
  const offered = (look: number | null) => useAt(0, 0, {}, gear, () => {}, undefined, null, look)?.gather?.index;
  assert.equal(offered(0), 4, 'looking north');
  assert.equal(offered(Math.PI / 2), 7, 'looking east');
  assert.equal(offered(Math.PI * 0.4), 7, 'nearer east than north');
  assert.equal(offered(null), 4, 'with no look, the first');
});

test('a node is not offered while the room says a full stock refuses it', () => {
  const near = 10 + NODE_REACH_M - 0.1;
  const ask = () => undefined;
  assert.equal(useAt(near, 0, {}, { ...lying, full: [] } as GearState, ask)?.gather?.index, 3);
  assert.equal(useAt(near, 0, {}, { ...lying, full: [3] } as GearState, ask), null, 'full');
});

test('the room is told the prologue was played once for each word on the gear that says it is not kept', () => {
  const unkept = { prologueDone: false } as unknown as GearState;
  const restored = { prologueDone: false } as unknown as GearState;
  assert.equal(tellsPrologue(unkept, true, null), true);
  assert.equal(tellsPrologue(unkept, true, unkept), false, 'told once for that word');
  assert.equal(tellsPrologue(restored, true, unkept), true, 'told again once the kept character comes');
  assert.equal(tellsPrologue({ prologueDone: true } as unknown as GearState, true, null), false);
  assert.equal(tellsPrologue(unkept, false, null), false, 'not played in this browser');
  assert.equal(tellsPrologue(null, true, null), false);
});

test('on foot the room is always told, so no character is kept out by a prologue that did not run', () => {
  // Every way onto foot comes after the story: played through, Begin at the title, a `?at=` link, or a story that
  // could not start or go on.
  const unkept = { prologueDone: false } as unknown as GearState;
  assert.equal(tellsPrologue(unkept, STORY_BEHIND_ON_FOOT, null), true);
});

test('the bounty board is used where a player stands before it, though no keeper stands there, and marked', () => {
  const ask = () => undefined;
  const here = countersOf({ stations: [WEAPONSMITH], board: [5, 0] });
  assert.equal(useAt(5.5, 0, here, null, ask)?.words, 'The Bounty Board: the day’s bounties');
  assert.equal(useAt(9, 0, here, null, ask), null, 'past its reach');
  const keepers = markedHere(null, { stations: [WEAPONSMITH] }, () => 0).length;
  assert.equal(markedHere(null, here, () => 0).length, keepers + 1, 'its mark beside the keepers');
  assert.deepEqual(countersOf({ stations: [WEAPONSMITH] }).stations, [WEAPONSMITH], 'no board in any other plaza');
});

test("the page's reach and hold are the room's", async () => {
  // Written by `cargo test -p room` (public/page_numbers_tests.rs).
  const written = await readFile(
    builtFile(new URL('../../../target/protocol/room-numbers.json', import.meta.url)),
    'utf8',
  );
  const room = JSON.parse(written) as Record<'nodeReach' | 'gatherStirM', number> & { gatherTicks: number[] };
  assert.equal(room.nodeReach, NODE_REACH_M);
  const least = [leastSeconds('forestry', 0), leastSeconds('quarrying', 0), leastSeconds('gathering', PATCH.plants)];
  room.gatherTicks.forEach((ticks, skill) =>
    assert.ok(Math.abs(ticks / 60 - (least[skill] ?? 0)) < 1e-9, "a felling, a quarrying and a patch's reaping, least"),
  );
  assert.equal(room.gatherStirM, GATHER_STIR_M);
});

test("Shape's offer is within a counter's reach of his week's spot, marked there, and gone with him", () => {
  const visitorSpots = [
    [40, 40],
    [60, 0],
  ] as const;
  const here = { stations: [WEAPONSMITH], visitorSpots };
  const shape = { ...lying, nodes: [], shape: { place: 1, wares: [] } } as GearState;
  const opened: { type: string; detail: unknown }[] = [];
  // The page's event, as the menu hears it, without a page.
  Object.assign(globalThis, {
    CustomEvent: function (this: { type: string; detail: unknown }, type: string, told: { detail: unknown }) {
      Object.assign(this, { type, detail: told.detail });
    },
    dispatchEvent: (event: { type: string; detail: unknown }) => opened.push({ ...event }),
  });
  const offer = useAt(60 + SERVED_M - 0.1, 0, here, shape, () => undefined);
  assert.equal(offer?.words, 'Shape', 'his title, as a counter shows its keeper’s');
  offer?.run();
  assert.deepEqual(opened, [{ type: OPEN_AT, detail: { view: 'shape' } }]);
  assert.equal(
    useAt(60 + SERVED_M + 0.1, 0, here, shape, () => undefined),
    null,
    'out of his reach',
  );
  assert.equal(
    useAt(60, 0, here, { ...shape, shape: null }, () => undefined),
    null,
    'he has left',
  );
  assert.equal(
    markedHere(shape, here, () => 0).length,
    markedHere(null, here, () => 0).length + 1,
    'a mark of his own',
  );
});

/** The Stormcallers' road at its first task holding a goal of `kind`, with the varied fields `more`. */
function storm(kind: string, more: Partial<QuestState> = {}): QuestState {
  const quest = QUESTS.findIndex((each) => each.id === 'stormcallers');
  const task = QUESTS[quest]?.tasks.findIndex((each) => each.goals.some((goal) => goal.kind === kind)) ?? -1;
  assert.ok(task >= 0, `a ${kind} step on the Stormcallers' road`);
  return { quest: quest + 1, task, counts: [], done: [0, 0, 0, 0], choices: [0, 0, 0], at: null, ...more };
}

/** The name the offer to use the first point of the Stormcallers' first puzzle gives it. */
const firstPoint = (): string => {
  const quest = storm('puzzle');
  const goal = QUESTS[quest.quest - 1]?.tasks[quest.task]?.goals.find((each) => each.kind === 'puzzle');
  return (goal?.points?.[0]?.name ?? '').replace(/^The /, 'the ');
};

/** The colours of each vertex of `marks`, as `r g b` to two places. */
const coloursOf = (marks: readonly number[]) =>
  new Set(
    Array.from({ length: marks.length / MARK_FLOATS }, (_unused, vertex) =>
      marks
        .slice(vertex * MARK_FLOATS + 3, vertex * MARK_FLOATS + 6)
        .map((value) => value.toFixed(2))
        .join(' '),
    ),
  );

test("a puzzle's points stand ringed under beams, gold once lit; E uses an unlit one within reach, asking 66", () => {
  const points = [
    { x: 50, y: 0, lit: false },
    { x: 60, y: 0, lit: true },
  ];
  const rods = { ...lying, nodes: [], quest: storm('puzzle', { points }) } as GearState;
  const used: GearAsk[] = [];
  const near = useAt(50 + POINT_REACH_M - 0.1, 0, {}, rods, (each) => used.push(each));
  assert.equal(near?.words, `Use ${firstPoint()}`);
  near?.run();
  assert.deepEqual(used, [{ kind: ASKS.usePoint, column: 0 }]);
  assert.equal(
    useAt(60, 0.5, {}, rods, () => undefined),
    null,
    'lit, it is used no more',
  );
  const theirs = { ...rods, quest: { ...rods.quest!, claimed: false } } as GearState;
  assert.equal(
    useAt(50, 0, {}, theirs, () => undefined),
    null,
    "a room's starting character's rods",
  );
  assert.deepEqual(
    questRings(theirs, () => 0, 0),
    [],
    'nor ringed',
  );
  assert.equal(
    useAt(50 + POINT_REACH_M + 0.1, 0, {}, rods, () => undefined),
    null,
    'out of reach',
  );
  const one = questRings({ ...rods, quest: storm('puzzle', { points: [points[0]!] }) }, () => 0, 0);
  const both = questRings(rods, () => 0, 0);
  assert.ok(one.length > 0 && both.length === one.length * 2, 'each point its rings and beam');
  const lit = questRings({ ...rods, quest: storm('puzzle', { points: [points[1]!] }) }, () => 0, 0);
  assert.notDeepEqual(coloursOf(lit), coloursOf(one), 'lit, it glows another colour');
  assert.deepEqual(
    questRings({ ...rods, quest: storm('puzzle') }, () => 0, 0),
    [],
    'none here',
  );
});

test('a ward a quest defends by name is ringed under a beam where it stands', () => {
  const glass = {
    ...lying,
    nodes: [],
    quest: storm('defend', { ward: { x: 5, y: 5, health: 1 } }),
  } as GearState;
  const marks = questRings(glass, () => 2, 0);
  assert.ok(marks.length > 0);
  assert.ok(Math.abs((marks[2] ?? 0) - 2) < 0.1, 'on the floor');
  assert.deepEqual(
    questRings({ ...glass, quest: storm('defend') }, () => 2, 0),
    [],
    'not in this room',
  );
});

test('within reach of a chapter of the lore lying in the world, E asks the room to find it; it wears a book over it', () => {
  const asked: GearAsk[] = [];
  const gear = { ...lying, loreHere: [{ chapter: 7, at: [40, 0] as const }] } as unknown as GearState;
  const ask = (each: GearAsk) => asked.push(each);
  assert.equal(useAt(40 + LORE_REACH_M + 0.2, 0, { stations: [] }, gear, ask), null, 'out of reach');
  const read = useAt(40 + LORE_REACH_M - 0.1, 0, { stations: [] }, gear, ask);
  assert.match(read?.words ?? '', /^Read /);
  read?.run();
  assert.deepEqual(asked, [{ kind: ASKS.findLore, item: 7 }]);
  const mark = markedHere(gear, { stations: [] }, () => 2).find((each) => each.picture === LORE_PICTURE);
  assert.deepEqual(mark?.at.slice(0, 2), [40, 0], 'over where it lies');
  assert.ok((mark?.at[2] ?? 0) > 2.5 && (mark?.at[2] ?? 0) < 2 + 2, 'floating a little over the ground');
});

test('no gear is asked of off a room, as when playing alone', () => {
  const alone = { rejoining: false } as unknown as Parameters<typeof gearInRoom>[0];
  assert.equal(
    gearInRoom(alone, null, () => undefined, { forge: null, dress: null }),
    null,
  );
});

test("a keeper's counter and the board are used where they stand, so a phone's tap on the keeper uses them", () => {
  const ask = () => undefined;
  assert.deepEqual(useAt(0.5, 0.5, { stations: [WEAPONSMITH] }, null, ask)?.at, [0, -2], 'the keeper, not the player');
  const spoken = useAt(0.5, 0.5, { stations: [WEAPONSMITH] }, null, ask, () => ({ words: 'Speak', run: ask }));
  assert.deepEqual(spoken?.at, [0, -2], 'a keeper spoken with too');
  const board = countersOf({ stations: [], board: [5, 0] });
  assert.deepEqual(useAt(5.5, 0, board, null, ask)?.at, [5, 0]);
});
