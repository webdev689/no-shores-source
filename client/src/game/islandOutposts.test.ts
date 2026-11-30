import assert from 'node:assert/strict';
import { test } from 'node:test';
import { regionsOf } from '../overworld/regions.ts';
import { fakeInterface, wordsIn } from '../ui/uiForTests.ts';
import { islandScreen } from './islandPanel.ts';
import { entriesOf, islandPanelOf } from './islandWords.ts';
import type { NodeInfo } from './worldData.ts';

const node = (id: string, kind: NodeInfo['kind'], name: string) =>
  ({ continent: 'continent-1', ring: [], spawns: [], centre: [0, 0], id, kind, name }) as unknown as NodeInfo;
/** Saltmere in two regions: the Beacon Shore holding Overlook, a patrol zone and an outpost site, the Weirlands a
 *  patrol zone and an outpost site of its own. */
const SALTMERE = {
  id: 'continent-1',
  plan: { id: 'overlook', name: 'Overlook', harbour: [0, 0], ruined: false, social: { moorings: [] } },
  nodes: [
    node('saltgrass-downs', 'patrol', 'The Saltgrass Downs'),
    node('tern-strand', 'outpost', 'Tern Strand'),
    node('shingle-hythe', 'outpost', 'Shingle Hythe'),
    node('weir-fen', 'patrol', 'Weir Fen'),
  ],
  outline: [],
  regions: regionsOf(
    JSON.stringify([
      {
        island: 'continent-1',
        regions: [
          { name: 'The Beacon Shore', centre: [0, 0], anchorage: [0, -600], nodes: ['saltgrass-downs', 'tern-strand'] },
          { name: 'The Weirlands', centre: [5_000, 0], anchorage: [5_000, -600], nodes: ['shingle-hythe', 'weir-fen'] },
        ],
      },
    ]),
    [],
  ),
};
const FACTS = { activities: null, gates: null, named: (id: string) => id };
const NO_ZONE_MAP = { sheet: () => assert.fail('no zone map is opened'), parchment: () => null };

test('in Overlook’s region alone, the Outposts tile opens its sites in the tiles’ place, Back closing them', () => {
  const done: string[] = [];
  let chosen: string | null = null;
  let ship = [100, -700];
  const screen = islandScreen({
    landmass: () => SALTMERE as never,
    sea: () => ({ position: ship, view: { docked: false } }) as never,
    chosen: () => chosen,
    facts: () => null,
    named: (id) => id,
    zoneMap: NO_ZONE_MAP,
    choose: (id) => void (chosen = id),
    back: () => void done.push('to sea'),
    does: {
      land: (id) => void done.push(`land ${id}`),
      dungeon: () => undefined,
      depths: () => undefined,
      playlist: () => undefined,
    },
  });
  const { ui, step } = fakeInterface();
  const root = () => screen.node(ui) ?? { width: 0 };
  const tiles = () => wordsIn(root());
  assert.ok(tiles().includes('Outposts') && !tiles().includes('Tern Strand'), 'one tile over its sites');
  screen.act('overlook-outposts');
  assert.equal(chosen, 'tern-strand', 'its first site lit');
  assert.ok(tiles().includes('Tern Strand') && !tiles().includes('The Saltgrass Downs'), 'its sites in their place');
  assert.ok(tiles().includes('Outposts · Ashore on the Beacon Shore'), 'the view says what it holds');
  assert.ok(screen.back(), 'Back closes the sites');
  assert.equal(chosen, 'overlook-outposts', 'its tile lit again');
  assert.ok(tiles().includes('The Saltgrass Downs'));
  // The island's own tile's Back closes them as well, never going to sea.
  screen.act('overlook-outposts');
  step(root);
  step(root, [], 1);
  const box = ui.boxOf('island:back');
  assert.ok(box, 'the island’s Back');
  const spot = { x: box.x + 4, y: box.y + 4 };
  step(root, [
    { kind: 'pointer', ...spot },
    { kind: 'down', ...spot, button: 0 },
    { kind: 'up', ...spot, button: 0 },
  ]);
  assert.deepEqual([chosen, done], ['overlook-outposts', []], 'its tile lit, never to sea');
  step(root);
  assert.equal(root().label, 'Saltmere. Ashore on the Beacon Shore', 'back to the tiles');
  screen.act('overlook-outposts');
  screen.act(null);
  assert.deepEqual(done, ['land tern-strand'], 'Enter lands at the site lit');
  assert.ok(!screen.back(), 'a landing closes the sites');
  // Sites left open as the ship comes off another region are let go: Back is the sea's, and the first place is lit.
  screen.act('overlook-outposts');
  ship = [4_800, -700];
  assert.ok(!screen.back(), 'nothing of the tiles open');
  assert.equal(chosen, 'weir-fen', 'its first place lit, for Enter');
  ship = [100, -700];
  assert.equal(root().label, 'Saltmere. Ashore on the Beacon Shore', 'the tiles, not the sites, on coming back');
  const off = islandPanelOf({ ...SALTMERE, plan: { ...SALTMERE.plan, id: 'elsewhere' } } as never, false, FACTS);
  assert.ok(!entriesOf(off).some((entry) => entry.kind === 'outposts'), 'no Outposts tile but by Overlook');
});
