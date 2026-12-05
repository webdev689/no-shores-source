import assert from 'node:assert/strict';
import { test } from 'node:test';
import { regionsOf } from '../overworld/regions.ts';
import { fakeInterface } from '../ui/uiForTests.ts';
import { islandScreen } from './islandPanel.ts';
import { entriesOf, islandPanelOf } from './islandWords.ts';
import type { NodeInfo } from './worldData.ts';

const node = (id: string, kind: NodeInfo['kind'], name: string) =>
  ({ continent: 'continent-1', ring: [], spawns: [], centre: [0, 0], id, kind, name }) as unknown as NodeInfo;
/** Saltmere in two regions: the Beacon Shore holding Overlook, its town Underbough and a patrol zone, the Weirlands a
 *  patrol zone of its own. */
const SALTMERE = {
  id: 'continent-1',
  plan: { id: 'overlook', name: 'Overlook', harbour: [0, 0], ruined: false, social: { moorings: [] } },
  nodes: [
    node('saltgrass-downs', 'patrol', 'The Saltgrass Downs'),
    node('underbough', 'social', 'Underbough'),
    node('weir-fen', 'patrol', 'Weir Fen'),
    node('overlook-social', 'social', 'Overlook'),
  ],
  outline: [],
  regions: regionsOf(
    JSON.stringify([
      {
        island: 'continent-1',
        regions: [
          {
            ...{ name: 'The Beacon Shore', centre: [0, 0], anchorage: [0, -600] },
            nodes: ['saltgrass-downs', 'underbough'],
          },
          { name: 'The Weirlands', centre: [5_000, 0], anchorage: [5_000, -600], nodes: ['weir-fen'] },
        ],
      },
    ]),
    [],
  ),
};
const FACTS = { activities: null, gates: null, named: (id: string) => id };
const [BEACON, WEIRLANDS] = [
  [100, -700],
  [4_800, -700],
] as const;

test("a region's town has an Explore tile, docked or ashore, and the port stays the city's", () => {
  for (const docked of [true, false]) {
    const panel = islandPanelOf(SALTMERE as never, docked, FACTS, BEACON);
    const explore = entriesOf(panel).filter((entry) => entry.kind === 'explore');
    assert.deepEqual(
      explore.map((entry) => [entry.id, entry.name, entry.line, entry.levels, entry.shut, entry.act]),
      [['underbough', 'Underbough', 'Explore', null, null, { words: 'Explore', does: 'land' }]],
      docked ? 'docked' : 'ashore',
    );
    assert.equal(panel.groups[0]?.title, 'Explore', 'its places after it');
    assert.equal(panel.port?.id ?? null, docked ? 'overlook-social' : null, "the port is the city's social space");
  }
  const weirlands = islandPanelOf(SALTMERE as never, false, FACTS, WEIRLANDS);
  assert.ok(!entriesOf(weirlands).some((entry) => entry.kind === 'explore'), 'none off a region with no town');
});

test('the Explore tile lands at its town', () => {
  const done: string[] = [];
  const screen = islandScreen({
    landmass: () => SALTMERE as never,
    sea: () => ({ position: BEACON, view: { docked: false } }) as never,
    chosen: () => null,
    facts: () => null,
    named: (id) => id,
    zoneMap: { sheet: () => assert.fail('a town lands with no map'), parchment: () => null },
    choose: () => undefined,
    back: () => undefined,
    does: {
      land: (id) => void done.push(`land ${id}`),
      dungeon: () => undefined,
      depths: () => undefined,
      playlist: () => undefined,
    },
  });
  screen.node(fakeInterface().ui);
  screen.act('underbough');
  assert.deepEqual(done, ['land underbough']);
});

test("the Explore tile names its forest's dungeons of the day, the block and depth to ride to, and the day's modifier", () => {
  const ofTheDay = [
    { continent: 'continent-1', hub: 'underbough', tier: 'normal', depth: 4, block: 'Hartswood', levels: [2, 5] },
    { continent: 'continent-1', hub: 'underbough', tier: 'elite', depth: 13, block: 'The Stand', levels: [11, 14] },
    { continent: 'continent-1', hub: 'elsewhere', tier: 'abyss', depth: 22, block: 'Gorge', levels: [27, 30] },
  ];
  const modifiers = { 'burn-shadow': { name: 'Burn (Shadow)', words: '' } };
  const activities = { ofTheDay, dayModifier: 'burn-shadow', modifiers, bands: {} };
  const facts = { ...FACTS, activities } as never;
  const explore = entriesOf(islandPanelOf(SALTMERE as never, false, facts, BEACON)).find(
    (entry) => entry.id === 'underbough',
  );
  assert.deepEqual(explore?.rows, [
    ['Dungeons of the day', 'Hartswood · Depth 4, Normal dungeon\nThe Stand · Depth 13, Elite dungeon'],
    ['Today', 'Burn (Shadow)'],
  ]);
  // Its card says each on a line of its own, under the row's name.
  assert.deepEqual(explore?.glyphs[0]?.says.split('\n'), [
    'Dungeons of the day',
    'Hartswood · Depth 4, Normal dungeon',
    'The Stand · Depth 13, Elite dungeon',
  ]);
  assert.equal(explore?.glyphs[1]?.says, 'Today: Burn (Shadow)', 'a row of one line after its name');
  assert.deepEqual(
    explore?.glyphs.map((glyph) => glyph.icon),
    ['dungeon', 'burn'],
    'its dungeons and the modifier they carry at Elite and Abyss',
  );
  const none = entriesOf(islandPanelOf(SALTMERE as never, false, FACTS, BEACON)).find(
    (entry) => entry.id === 'underbough',
  );
  assert.deepEqual([none?.rows, none?.glyphs], [[], []], 'nothing drawn yet, nothing said');
  const normal = { ...activities, ofTheDay: ofTheDay.slice(0, 1) };
  const plain = entriesOf(islandPanelOf(SALTMERE as never, false, { ...FACTS, activities: normal } as never, BEACON));
  const alone = plain.find((entry) => entry.id === 'underbough');
  assert.deepEqual(
    [alone?.rows.map(([name]) => name), alone?.glyphs.map((glyph) => glyph.icon)],
    [['Dungeons of the day'], ['dungeon']],
    'a Normal dungeon alone carries no modifier',
  );
});
