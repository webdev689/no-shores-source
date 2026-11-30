import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Laid } from '../ui/node.ts';
import { BINDS } from '../player/input.ts';
import { byId, fakeInterface, wordsIn } from '../ui/uiForTests.ts';
import { sidesOf } from '../ui/layout.ts';
import type { Activities, Gates } from './activities.ts';
import { TEXEL } from './islandArt.ts';
import { drawFrame } from './islandFrame.ts';
import { gridOf, islandPanelNode, islandScreen } from './islandPanel.ts';
import { regionsOf } from '../overworld/regions.ts';
import {
  type DepthsEntry,
  entriesOf,
  type IslandEntry,
  type IslandPanel,
  islandPanelOf,
  kindOf,
} from './islandWords.ts';
import type { NodeInfo } from './worldData.ts';

const WHERE = { continent: 'continent-1', ring: [], spawns: [], centre: [0, 0] as const };
const node = (id: string, kind: NodeInfo['kind'], name: string, more: object = {}) =>
  ({ ...WHERE, id, kind, name, ...more }) as unknown as NodeInfo;
const NODES = [
  node('overlook-social', 'social', 'Overlook', {
    stations: [{ kind: 'weaponsmith' }, { kind: 'mail' }, { kind: 'veiled' }],
  }),
  node('saltgrass-downs', 'patrol', 'The Saltgrass Downs', {
    resources: [{ at: [0, 0], holds: 'iron' }, { at: [0, 0], holds: 'herbs' }, { at: [0, 0] }],
    foes: [
      [0, 0],
      [1, 1],
    ],
  }),
  node('krakens-grotto', 'dungeon', "Kraken's Grotto"),
  node('burned-mill', 'mission', 'The Burned Mill', { locked: true }),
  node('maw', 'boss', 'The Maw of the Shallows'),
  node('tern-strand', 'outpost', 'Tern Strand'),
];
const ISLAND = {
  id: 'continent-1',
  plan: {
    id: 'overlook',
    name: 'Overlook',
    harbour: [0, 0],
    ruined: false,
    social: {
      moorings: [
        [0, 0, 0],
        [1, 1, 0],
      ],
    },
  },
  nodes: NODES,
  outline: [
    [-500, -500],
    [500, -500],
    [500, 500],
    [-500, 500],
  ],
} as unknown as Parameters<typeof islandPanelOf>[0] & { outline: readonly (readonly [number, number])[] };

/** The day's and week's draws as the panel reads them. */
const DRAWN = {
  ofTheDay: [{ continent: 'continent-1', patrol: 'saltgrass-downs', number: 1 }],
  dayModifier: 'burn-shadow',
  weekElite: { place: 'krakens-grotto', modifiers: ['brawler'], level: 26, opens: 24 },
  weekAbyss: { place: 'coral-halls', modifiers: [], level: 30, opens: 28 },
  bands: {
    'continent-1': [
      [1, 5],
      [10, 14],
      [20, 24],
    ],
  },
  modifiers: { 'burn-shadow': { name: 'Burn (Shadow)', words: '' }, brawler: { name: 'Brawler', words: '' } },
  minute: 29_919_420,
} as unknown as Activities;
/** A character's gates with every place open. */
const OPEN: Gates = {
  day: [null, null, null],
  eliteDungeon: null,
  weekElite: null,
  weekAbyss: null,
  seas: [null, null, null],
  playlists: [null, null],
};
const FACTS: Parameters<typeof islandPanelOf>[2] = {
  activities: DRAWN,
  gates: null,
  named: (id: string) => (id === 'coral-halls' ? 'The Coral Halls' : id),
  dungeonName: (seed: number, style: string) => `The ${style} ${seed % 97}`,
};
/** Saltmere as one region holding every place, the ship off it: its tiles and its region's three dungeons. */
const ONE = {
  ...ISLAND,
  regions: regionsOf(
    JSON.stringify([
      {
        island: 'continent-1',
        regions: [
          { name: 'The Beacon Shore', centre: [0, 0], anchorage: [0, -600], nodes: NODES.map((each) => each.id) },
        ],
      },
    ]),
    [],
  ),
};
const SHIP = [100, -700] as const;
const panelOf = (facts: Parameters<typeof islandPanelOf>[2] = FACTS) => islandPanelOf(ONE, true, facts, SHIP);
const DEPTHS = [0, 1, 2].map((slot) => `depths-continent-1-r0-n${slot}`);

test('docked, the tiles hold the port and the Playlist first, then the island’s places by kind, none of them on the map', () => {
  const panel = islandPanelOf(ISLAND, true, FACTS);
  assert.deepEqual([panel.title, panel.where, panel.levels], ['Saltmere', 'Docked at Overlook', 'Lv 1–5']);
  assert.deepEqual(
    entriesOf(panel).map((entry) => entry.id),
    ['overlook-social', 'overlook-playlist', 'saltgrass-downs', 'krakens-grotto', 'overlook-outposts'],
    'no mission or world boss yet, and the outposts behind one tile',
  );
  assert.deepEqual(
    panel.groups.map((group) => group.title),
    ['Patrol zones', 'Elite Dungeons', 'Outposts'],
  );
  const regioned = panelOf();
  assert.deepEqual(
    entriesOf(regioned)
      .slice(4)
      .map((entry) => entry.id),
    [...DEPTHS, 'overlook-outposts'],
    "the region's three dungeons, then its outposts",
  );
  assert.deepEqual(
    regioned.groups.map((group) => group.title),
    ['Patrol zones', 'Elite Dungeons', 'Dungeons', 'Outposts'],
  );
  const ashore = islandPanelOf(ISLAND, false, FACTS);
  assert.deepEqual([ashore.port, ashore.playlist, ashore.where], [null, null, 'Ashore on the coast of Saltmere']);
});

/** Saltmere cut into two regions for the tests: the port's, west, and the Weirlands, east. */
const REGIONED = {
  ...ISLAND,
  regions: regionsOf(
    JSON.stringify([
      {
        island: 'continent-1',
        regions: [
          {
            name: 'The Beacon Shore',
            centre: [0, 0],
            anchorage: [0, -600],
            nodes: ['saltgrass-downs', 'burned-mill', 'tern-strand'],
          },
          { name: 'The Weirlands', centre: [5_000, 0], anchorage: [5_000, -600], nodes: ['krakens-grotto', 'maw'] },
        ],
      },
    ]),
    [],
  ),
};

test('each region shows its own places: the port and the Playlist only in the port’s, a place no region lists in each', () => {
  const ids = (panel: IslandPanel) => entriesOf(panel).map((entry) => entry.id);
  const shore = islandPanelOf(REGIONED, true, FACTS, [100, -700]);
  assert.deepEqual([shore.title, shore.where], ['Saltmere', 'Docked at Overlook, on the Beacon Shore']);
  assert.deepEqual(ids(shore), [
    'overlook-social',
    'overlook-playlist',
    'saltgrass-downs',
    ...DEPTHS,
    'overlook-outposts',
  ]);
  const weirlands = islandPanelOf(REGIONED, false, FACTS, [4_800, -700]);
  assert.deepEqual([weirlands.title, weirlands.where], ['Saltmere', 'Ashore on the Weirlands']);
  assert.deepEqual(ids(weirlands), ['krakens-grotto', ...DEPTHS.map((id) => id.replace('-r0-', '-r1-'))]);
  const unlisted = { ...REGIONED, nodes: [...NODES, node('vale', 'patrol', 'The Vale')] };
  assert.ok(ids(islandPanelOf(unlisted, false, FACTS, [4_800, -700])).includes('vale'), 'listed by no region');
  assert.deepEqual(ids(islandPanelOf(REGIONED, true, FACTS)), ids(islandPanelOf(ISLAND, true, FACTS)), 'no ship, all');
});

test('the port’s snapshot names its counters and moorings; the Playlist’s banner what is on today and this week', () => {
  const panel = islandPanelOf(ISLAND, true, FACTS);
  const rows = Object.fromEntries(panel.port?.rows ?? []);
  assert.equal(rows['Counters'], 'Weaponsmith, Postmaster, the houses');
  assert.equal(rows['Moorings'], '2 ships by its pier');
  assert.equal(panel.port?.act.words, 'Land in its plaza');
  const banner = Object.fromEntries(panel.playlist?.rows ?? []);
  assert.equal(banner['Today'], 'Burn (Shadow)');
  assert.equal(banner["Week's Elite"], 'krakens-grotto, level 26');
  assert.equal(banner["Week's Abyss"], 'The Coral Halls, level 30');
  assert.equal(panel.playlist?.act.does, 'playlist');
});

test('a patrol zone’s snapshot: its levels, its dungeon of the day, resources, foes and the harder seas', () => {
  const patrol = entriesOf(islandPanelOf(ISLAND, true, FACTS)).find((entry) => entry.id === 'saltgrass-downs');
  assert.equal(patrol?.line, 'Patrol zone · Levels 1 to 5');
  const rows = Object.fromEntries(patrol?.rows ?? []);
  assert.equal(rows['Dungeons'], "Three; today's is second");
  assert.equal(rows['Resources'], '3 places: iron, herbs');
  assert.equal(rows['Foes'], '2 Grey Tithe sites');
  assert.deepEqual([rows['Elite seas'], rows['Abyss seas']], ['Levels 10 to 14', 'Levels 20 to 24']);
  assert.equal(rows['Today'], 'Burn (Shadow)');
  assert.deepEqual(
    patrol?.glyphs.map((glyph) => [glyph.icon, glyph.says]),
    [
      ['dungeon', "Dungeons: Three; today's is second"],
      ['resources', 'Resources: 3 places: iron, herbs'],
      ['foes', 'Foes: 2 Grey Tithe sites'],
      ['seas-elite', 'Elite seas: Levels 10 to 14'],
      ['seas-abyss', 'Abyss seas: Levels 20 to 24'],
      ['burn', 'Today: Burn (Shadow)'],
    ],
  );
  assert.equal(patrol?.levels, 'Lv 1–5');
});

test('an Elite Dungeon leads into its dungeon from the sea, saying whether it is one of the week’s; locked places say why', () => {
  const entries = entriesOf(islandPanelOf(ISLAND, true, FACTS));
  const dungeon = entries.find((entry) => entry.id === 'krakens-grotto');
  assert.deepEqual(dungeon?.act, { words: 'Go in from the sea', does: 'dungeon' });
  assert.equal(Object.fromEntries(dungeon?.rows ?? [])['This week'], 'Elite, level 26, Brawler');
  const gated = entriesOf(
    islandPanelOf(ISLAND, true, {
      ...FACTS,
      gates: { ...OPEN, eliteDungeon: 'Opens after the prologue.' },
    }),
  );
  assert.equal(gated.find((entry) => entry.id === 'krakens-grotto')?.shut, 'Opens after the prologue.');
  const unread = entriesOf(panelOf({ ...FACTS, activities: null }));
  assert.equal(
    unread.find((entry) => entry.id === 'saltgrass-downs')?.line,
    'Patrol zone',
    'before the draws are read, its kind alone',
  );
  assert.ok(!unread.some((entry) => entry.kind === 'depths'), 'and no dungeon of the day before the day is known');
});

test('the grid lays even tiles with room between them, up to five a row, three rows to the view', () => {
  assert.deepEqual(gridOf(1280, 720), { columns: 4, tile: { width: 292, height: 184 } });
  assert.deepEqual(gridOf(1920, 1080), { columns: 5, tile: { width: 340, height: 220 } });
  assert.deepEqual(gridOf(700, 720).columns, 2);
  assert.equal(gridOf(1280, 500).tile.height, 176, 'never shorter than its details need; the grid scrolls');
});

/** The tiles laid on a 1280 by 720 view: what a click on `id` did, and what it chose on its way. */
function clicked(id: string, chosen: string | null = null, facts: Parameters<typeof islandPanelOf>[2] = FACTS) {
  const panel = panelOf(facts);
  const { ui, step } = fakeInterface(1280, 720);
  const heard: string[] = [];
  const acts = {
    choose: (entry: string) => void heard.push(`choose ${entry}`),
    act: (entry: IslandEntry) => void heard.push(`act ${entry.id}`),
    back: () => void heard.push('back'),
  };
  let node = islandPanelNode(ui, panel, chosen, null, acts);
  const root = () => (node = islandPanelNode(ui, panel, chosen, null, acts));
  step(root);
  // A second on, so every tile has risen into place.
  step(root, [], 1);
  const box = ui.boxOf(id);
  assert.ok(box, id);
  const spot = { x: box.x + 4, y: box.y + 4 };
  step(root, [
    { kind: 'pointer', ...spot },
    { kind: 'down', ...spot, button: 0 },
    { kind: 'up', ...spot, button: 0 },
  ]);
  return { heard, node, ui };
}

test('every tile is the same size, and a click on one does what it does, the Playlist’s opening the Playlist', () => {
  const { node, ui, heard } = clicked('island:overlook-playlist');
  assert.ok(heard.includes('act overlook-playlist'), heard.join());
  const sizes = new Set(
    ['island:island', 'island:overlook-social', 'island:saltgrass-downs', 'island:krakens-grotto', ...DEPTHS]
      .map((id) => ui.boxOf(id.startsWith('island:') ? id : `island:${id}`))
      .map((box) => `${box?.width}x${box?.height}`),
  );
  assert.deepEqual([...sizes], ['292x184']);
  const [port, playlist] = [ui.boxOf('island:overlook-social'), ui.boxOf('island:overlook-playlist')];
  assert.ok(port && playlist && playlist.x - (port.x + port.width) === 16, 'room between each');
  const patrolTile = byId(node, 'island:saltgrass-downs');
  assert.deepEqual(
    wordsIn(patrolTile ?? node),
    ['The Saltgrass Downs', 'Lv 1–5 · Patrol zone'],
    'its title, levels and kind',
  );
  assert.deepEqual(wordsIn(byId(node, 'island:overlook-social') ?? node), ['Overlook', 'Port']);
  assert.deepEqual(wordsIn(byId(node, 'island:overlook-playlist') ?? node), ['Playlist'], 'its kind its title');
  assert.match(patrolTile?.label ?? '', /Dungeons: Three; today's is second/, 'its details read out');
  assert.ok(byId(node, 'island:back'));
});

test('each scene is painted at the box it is drawn in, a texel two pixels across', () => {
  const { ui } = clicked('island:island');
  const scenes = ui.laid.filter((each) => each.node.picture?.key.startsWith('island scene') === true);
  assert.equal(scenes.length, 9, 'the island’s own and its eight places, three of them its dungeons of the day');
  for (const { node, box } of scenes) {
    const [top, right, bottom, left] = sidesOf(node.padding);
    const drawn = [box.width - left - right, box.height - top - bottom];
    const { width, height } = node.picture?.pixel ?? { width: 0, height: 0 };
    assert.deepEqual(drawn, [width * TEXEL, height * TEXEL], node.picture?.key);
  }
});

test('a press dragged off one tile onto another lights the one under the pointer, and holds it lit', () => {
  const panel = panelOf();
  const { ui, step } = fakeInterface(1280, 720);
  let chosen: string | null = null;
  const chose: string[] = [];
  const acts = {
    choose: (entry: string) => void chose.push((chosen = entry)),
    act: () => undefined,
    back: () => undefined,
  };
  const root = () => islandPanelNode(ui, panel, chosen, null, acts);
  step(root);
  step(root, [], 1);
  const [from, to] = [ui.boxOf('island:saltgrass-downs'), ui.boxOf('island:krakens-grotto')];
  assert.ok(from && to);
  const [a, b] = [
    { x: from.x + 8, y: from.y + 8 },
    { x: to.x + 8, y: to.y + 8 },
  ];
  step(root, [
    { kind: 'pointer', ...a },
    { kind: 'down', ...a, button: 0 },
    { kind: 'pointer', ...b },
  ]);
  step(root, [{ kind: 'up', ...b, button: 0 }]);
  chose.length = 0;
  for (let frame = 0; frame < 4; frame += 1) step(root);
  assert.deepEqual(chose, chosen === 'krakens-grotto' ? [] : ['krakens-grotto'], 'the tile under the pointer');
  assert.equal(chosen, 'krakens-grotto');
});

test('a tile takes no click or light until it has risen into place; a lit one’s edge is never cut by the list', () => {
  const panel = panelOf();
  const { ui, step } = fakeInterface(1280, 720);
  const heard: string[] = [];
  const acts = {
    choose: (entry: string) => void heard.push(`choose ${entry}`),
    act: (entry: IslandEntry) => void heard.push(`act ${entry.id}`),
    back: () => void heard.push('back'),
  };
  const root = () => islandPanelNode(ui, panel, 'overlook-social', null, acts);
  step(root);
  const last = DEPTHS[2] ?? '';
  const box = ui.boxOf(`island:${last}`);
  assert.ok(box);
  const spot = { x: box.x + 8, y: box.y + 8 };
  const click = [
    { kind: 'pointer', ...spot },
    { kind: 'down', ...spot, button: 0 },
    { kind: 'up', ...spot, button: 0 },
  ] as const;
  step(root, [...click]);
  assert.equal(heard.length, 0, 'unseen as it begins to rise');
  step(root, [], 1);
  step(root, [...click]);
  assert.ok(heard.includes(`act ${last}`), heard.join());
  const lit = ui.laid.find((each) => each.node.id === 'island:overlook-social');
  assert.ok(lit && lit.clip.y <= lit.box.y, `its top edge shown: clipped at ${lit?.clip.y}, its box at ${lit?.box.y}`);
});

test('the island’s own tile names its levels at Normal; a shut tile’s label says why once', () => {
  const { node } = clicked('island:island');
  assert.deepEqual(
    wordsIn(byId(node, 'island:island') ?? node).slice(0, 2),
    ['Saltmere', 'Lv 1–5 · Island'],
    'its levels',
  );
  const gated = clicked('island:island', null, { ...FACTS, gates: { ...OPEN, eliteDungeon: 'Opens later.' } });
  const label = byId(gated.node, 'island:krakens-grotto')?.label ?? '';
  assert.equal(label.split('Opens later.').length - 1, 1, label);
});

test('the lit tile opens a card beside it saying what each of its glyphs means, by the pointer and by the keys', () => {
  const panel = panelOf();
  const { ui, step } = fakeInterface(1280, 720);
  let chosen: string | null = null;
  const acts = { choose: (entry: string) => void (chosen = entry), act: () => undefined, back: () => undefined };
  let node = islandPanelNode(ui, panel, chosen, null, acts);
  const root = () => (node = islandPanelNode(ui, panel, chosen, null, acts));
  step(root);
  step(root, [], 1);
  const entry = entriesOf(panel).find((each) => each.id === 'saltgrass-downs');
  const tile = ui.boxOf('island:saltgrass-downs');
  assert.ok(entry && tile);
  assert.equal(ui.boxOf('island:card:saltgrass-downs'), null, 'no card on a tile not lit');
  step(root, [{ kind: 'pointer', x: tile.x + 20, y: tile.y + tile.height - 20 }]);
  step(root);
  assert.equal(chosen, 'saltgrass-downs', 'the pointer lights its tile');
  step(root);
  const card = byId(node, 'island:card:saltgrass-downs');
  assert.ok(card, 'its card stands');
  for (const glyph of entry.glyphs) assert.ok(wordsIn(card).includes(glyph.says), glyph.says);
  const shown = ui.boxOf('island:card:saltgrass-downs');
  assert.ok(
    shown && (shown.x >= tile.x + tile.width || shown.x + shown.width <= tile.x),
    'beside the tile, not over it',
  );
  assert.ok(shown.x >= 0 && shown.x + shown.width <= 1280, 'on the screen');
  for (let press = 0; press < 12 && ui.focusedId !== 'island:krakens-grotto'; press += 1)
    step(root, [{ kind: 'key', key: 'Tab' }]);
  step(root);
  step(root);
  assert.ok(byId(node, 'island:card:krakens-grotto'), 'the keys light a tile and open its card');
  assert.equal(byId(node, 'island:card:saltgrass-downs'), undefined, 'one card at a time');
  const gated = panelOf({ ...FACTS, gates: { ...OPEN, eliteDungeon: 'Opens after the prologue.' } });
  const shut = islandPanelNode(ui, gated, 'krakens-grotto', null, acts);
  step(() => shut);
  assert.ok(wordsIn(byId(shut, 'island:card:krakens-grotto') ?? shut).includes('Opens after the prologue.'));
});

/** Whether a laid node stands anywhere inside the node of `id`. */
function within(laid: Laid, id: string): boolean {
  for (let up = laid.parent; up; up = up.parent) if (up.node.id === id) return true;
  return false;
}

test("each place's tile is its kind's emblem on its tier's ground, the island's own its chart", () => {
  const { ui } = clicked('island:island', DEPTHS[0] ?? null, { ...FACTS, gates: OPEN });
  const sceneOf = (id: string) => ui.laid.find((each) => each.node.id === `island:${id}`)?.node.picture?.key ?? '';
  const emblems = {
    ...{ social: 'port', playlist: 'playlist', patrol: 'patrol', dungeon: 'elite', depths: 'dungeon' },
    outposts: 'outpost',
  };
  const entries = entriesOf(panelOf({ ...FACTS, gates: OPEN }));
  assert.deepEqual([...new Set(entries.map((entry) => entry.kind))].sort(), Object.keys(emblems).sort());
  for (const entry of entries) {
    const tier = entry.tier ?? (entry.abyss === true ? 2 : entry.kind === 'dungeon' ? 1 : '-');
    const emblem = emblems[entry.kind as keyof typeof emblems];
    assert.ok(sceneOf(entry.id).startsWith(`island scene emblem ${emblem} ${tier} ${entry.id} `), entry.id);
  }
  assert.match(sceneOf('island'), /^island scene island /, 'the island charted');
  assert.ok(!ui.laid.some((each) => each.node.picture?.key.startsWith('island crest')), 'no crest over any tile');
});

test('each tile stands in a carved frame, in its tier’s tone where it is met at one, lit brighter', () => {
  const { ui } = clicked('island:island', DEPTHS[0] ?? null, { ...FACTS, gates: OPEN });
  const frames = ui.laid.filter((each) => each.node.picture?.key.startsWith('island frame') === true);
  assert.equal(frames.length, 9, 'one a tile');
  for (const { node, parent } of frames) {
    assert.deepEqual([node.width, node.height], [parent?.box.width, parent?.box.height], 'over the whole tile');
    assert.equal(node.through, true, 'the pointer passes through it to the tile');
    assert.equal(node.float?.clipped, true, 'clipped by the list as its tile is');
  }
  const depths = entriesOf(panelOf({ ...FACTS, gates: OPEN })).filter((entry) => entry.kind === 'depths');
  const keyOf = (id: string) =>
    ui.laid.find((each) => each.parent?.node.id === `island:${id}` && each.node.picture?.key.startsWith('island frame'))
      ?.node.picture?.key;
  depths.forEach((entry) =>
    assert.match(keyOf(entry.id) ?? '', new RegExp(` ${entry.id === DEPTHS[0] ? 'true' : 'false'} ${entry.tier}$`)),
  );
  assert.match(keyOf('saltgrass-downs') ?? '', / false -$/, 'a place of no tier wears the brass');
  // Beside each such tile's name, its tier as skulls: one Normal, two Elite, three Abyss; none on a place of no tier.
  const skullsOf = (id: string) =>
    ui.laid.find((each) => each.node.label?.endsWith('of 3 skulls') && within(each, `island:${id}`))?.node.label;
  depths.forEach((entry) => assert.equal(skullsOf(entry.id), `${(entry.tier ?? 0) + 1} of 3 skulls`));
  assert.equal(skullsOf('saltgrass-downs'), undefined);
  // Beside the name however long it runs, on the narrowest tiles too: level with it, after it, never under it.
  const narrow = fakeInterface(960, 540);
  const acts = { choose: () => undefined, act: () => undefined, back: () => undefined };
  narrow.step(() => islandPanelNode(narrow.ui, panelOf({ ...FACTS, gates: OPEN }), null, null, acts));
  for (const [entry, laid] of [
    ...depths.map((each) => [each, ui.laid] as const),
    ...depths.map((each) => [each, narrow.ui.laid] as const),
  ]) {
    const inTile = laid.filter((each) => within(each, `island:${entry.id}`));
    const skulls = inTile.find((each) => each.node.label?.endsWith('of 3 skulls'));
    const name = inTile.find((each) => each.node.text?.words === entry.name);
    assert.ok(skulls && name, entry.name);
    const middle = skulls.box.y + skulls.box.height / 2;
    assert.ok(middle > name.box.y && middle < name.box.y + name.box.height, `${entry.name}: level with its name`);
    assert.ok(skulls.box.x >= name.box.x + name.box.width, `${entry.name}: after its name`);
  }
});

test("a tile's frame is drawn as thick on a screen of two pixels a point as on one of one", () => {
  const drawn = (scale: number) => {
    const calls: string[] = [];
    let transform = 1;
    const context = {
      clearRect: () => undefined,
      setTransform: (a: number) => void (transform = a),
      fillRect: (x: number, y: number, wide: number, tall: number) =>
        calls.push([x, y, wide, tall].map((part) => part * transform).join(' ')),
      strokeRect: (x: number, y: number, wide: number, tall: number) =>
        calls.push(`line ${[x, y, wide, tall].map((part) => part * transform).join(' ')}`),
      set fillStyle(_colour: string) {},
      set strokeStyle(_colour: string) {},
      set lineWidth(_width: number) {},
      set globalAlpha(_alpha: number) {},
    } as unknown as OffscreenCanvasRenderingContext2D;
    drawFrame(true, 1, 240)(context, 240 * scale, 160 * scale);
    return calls;
  };
  const [one, two] = [drawn(1), drawn(2)];
  assert.equal(two.length, one.length);
  two.forEach((call, nth) => {
    const halved = call.replace(/-?[\d.]+/g, (part) => String(Number(part) / 2));
    assert.equal(halved, one[nth], 'each part twice the pixels, the same in points');
  });
});

test("a region's dungeons of the day are named as the rooms name them, met at a tier the character's level opens", () => {
  const tiers = (gates: typeof OPEN | null) =>
    entriesOf(panelOf({ ...FACTS, gates }))
      .filter((entry): entry is DepthsEntry => entry.kind === 'depths')
      .map((entry) => entry.tier);
  assert.deepEqual(tiers(null), [0, 0, 0], 'before the character is read, Normal');
  assert.deepEqual(
    tiers({ ...OPEN, seas: [null, 'Elite seas open at level 10.', 'Abyss seas open at level 20.'] }),
    [0, 0, 0],
  );
  const seen = new Set<number>();
  for (let day = 0; day < 20; day++) {
    const drawn = { ...DRAWN, minute: DRAWN.minute + day * 1440 } as Activities;
    for (const entry of entriesOf(panelOf({ ...FACTS, activities: drawn, gates: OPEN })))
      if (entry.kind === 'depths') seen.add(entry.tier ?? -1);
  }
  assert.deepEqual([...seen].sort(), [0, 1, 2], 'every tier, drawn, once all are open');
  const [first] = entriesOf(panelOf({ ...FACTS, gates: OPEN })).filter(
    (entry): entry is DepthsEntry => entry.kind === 'depths',
  );
  assert.ok(first);
  assert.equal(first.name, `The ${first.dungeon.style} ${first.dungeon.seed % 97}`, 'named by its seed and style');
  const band = DRAWN.bands['continent-1']?.[first.tier];
  assert.equal(first.levels, band && `Lv ${band[0]}–${band[1]}`, "its levels at its tier, in the island's band");
  assert.deepEqual(first.act, { words: 'Go in from the sea', does: 'depths' });
  assert.equal(kindOf(first), `${['Normal', 'Elite', 'Abyss'][first.tier]} dungeon`, 'its tile says its tier');
  assert.ok(!first.glyphs.some((glyph) => glyph.icon.startsWith('seas-')), 'its skulls say its tier, no glyph again');
});

test('a shut tile does nothing; the pointer on a tile lights it for Enter', () => {
  const shut = { ...FACTS, gates: { ...OPEN, eliteDungeon: 'Opens later.' } };
  assert.deepEqual(
    clicked('island:krakens-grotto', null, shut).heard.filter((said) => said.startsWith('act')),
    [],
  );
  assert.deepEqual(clicked('island:krakens-grotto').heard, ['act krakens-grotto', 'choose krakens-grotto'], 'once');
  assert.deepEqual(
    clicked('island:krakens-grotto', 'krakens-grotto').heard.filter((said) => said.startsWith('choose')),
    [],
    'lit already',
  );
});

/** No patrol zone's map is opened by these. */
const NO_ZONE_MAP = { sheet: () => assert.fail('no zone map is opened'), parchment: () => null };

test('Enter does the lit tile’s press, the first’s with none lit: a landing chosen first, the dungeon’s card, the Playlist', () => {
  const done: string[] = [];
  let chosen: string | null = null;
  const screen = islandScreen({
    landmass: () => ISLAND as never,
    sea: () => ({ position: [0, 0], view: { docked: true } }) as never,
    chosen: () => chosen,
    facts: () => ({ activities: DRAWN, gates: null }),
    named: (id) => id,
    zoneMap: NO_ZONE_MAP,
    choose: (id) => {
      chosen = id;
      done.push(`choose ${id}`);
    },
    back: () => undefined,
    does: {
      land: (id) => void done.push(`land ${id}`),
      dungeon: (found) => void done.push(`dungeon ${found.id}`),
      depths: (entry) => void done.push(`depths ${entry.id} ${entry.tier}`),
      playlist: (city) => void done.push(`playlist ${city}`),
    },
  });
  screen.act(null);
  screen.act('krakens-grotto');
  screen.act('overlook-playlist');
  screen.act('burned-mill');
  screen.act('nowhere');
  // The flow lands only at the node chosen, so a landing chooses its node first.
  assert.deepEqual(done, [
    'choose overlook-social',
    'land overlook-social',
    'dungeon krakens-grotto',
    'playlist overlook',
  ]);
  const regioned = islandScreen({
    landmass: () => ONE as never,
    sea: () => ({ position: SHIP, view: { docked: true } }) as never,
    chosen: () => null,
    facts: () => ({ activities: DRAWN, gates: null }),
    named: (id) => id,
    zoneMap: NO_ZONE_MAP,
    choose: () => undefined,
    back: () => undefined,
    does: {
      land: () => undefined,
      dungeon: () => undefined,
      depths: (entry) => void done.push(`depths ${entry.id} ${entry.tier}`),
      playlist: () => undefined,
    },
  });
  regioned.act(DEPTHS[1] ?? '');
  assert.equal(done.at(-1), `depths ${DEPTHS[1]} 0`, "a region's dungeon opens its card, at its tier");
});

test('the screen shows the region the ship lies off: off the Weirlands, Enter goes into its Elite Dungeon first', () => {
  const done: string[] = [];
  const screen = islandScreen({
    landmass: () => REGIONED as never,
    sea: () => ({ position: [4_800, -700], view: { docked: false } }) as never,
    chosen: () => null,
    facts: () => ({ activities: DRAWN, gates: null }),
    named: (id) => id,
    zoneMap: NO_ZONE_MAP,
    choose: () => undefined,
    back: () => undefined,
    does: {
      land: (id) => void done.push(`land ${id}`),
      dungeon: (found) => void done.push(`dungeon ${found.id}`),
      depths: (entry) => void done.push(`depths ${entry.id}`),
      playlist: (city) => void done.push(`playlist ${city}`),
    },
  });
  screen.act(null);
  screen.act('saltgrass-downs');
  assert.deepEqual(done, ['dungeon krakens-grotto'], 'another region’s place is not among its tiles');
});

test('in Overlook’s region alone, the Outposts tile opens its sites in the tiles’ place, Back closing them', () => {
  const done: string[] = [];
  let chosen: string | null = null;
  const screen = islandScreen({
    landmass: () => REGIONED as never,
    sea: () => ({ position: [100, -700], view: { docked: false } }) as never,
    chosen: () => chosen,
    facts: () => ({ activities: DRAWN, gates: null }),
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
  const { ui } = fakeInterface();
  const tiles = () => wordsIn(screen.node(ui) ?? { width: 0 });
  assert.ok(tiles().includes('Outposts') && !tiles().includes('Tern Strand'), 'one tile over its sites');
  screen.act('overlook-outposts');
  assert.equal(chosen, 'tern-strand', 'its first site lit');
  assert.ok(tiles().includes('Tern Strand') && !tiles().includes('The Saltgrass Downs'), 'its sites in their place');
  assert.ok(screen.back(), 'Back closes the sites');
  assert.equal(chosen, 'overlook-outposts', 'its tile lit again');
  assert.ok(tiles().includes('The Saltgrass Downs'));
  screen.act('overlook-outposts');
  screen.act(null);
  assert.deepEqual(done, ['land tern-strand'], 'Enter lands at the site lit');
  assert.ok(!screen.back(), 'a landing closes the sites');
  const off = islandPanelOf({ ...REGIONED, plan: { ...ISLAND.plan, id: 'saltmere-ruin' } } as never, false, FACTS);
  assert.ok(!entriesOf(off).some((entry) => entry.kind === 'outposts'), 'no Outposts tile but by Overlook');
});

test('the keys and the pad walk the tiles and press the one they reach, which they light over the pointer’s', () => {
  const panel = panelOf();
  const { ui, step } = fakeInterface(1280, 720);
  let chosen: string | null = null;
  const heard: string[] = [];
  const acts = {
    choose: (entry: string) => void (chosen = entry),
    act: (entry: IslandEntry) => void heard.push(`act ${entry.id}`),
    back: () => void heard.push('back'),
  };
  const root = () => islandPanelNode(ui, panel, chosen, null, acts);
  step(root);
  step(root, [], 1);
  // The pointer rests on the Playlist's tile, lighting it.
  const playlist = ui.boxOf('island:overlook-playlist');
  assert.ok(playlist);
  step(root, [{ kind: 'pointer', x: playlist.x + 8, y: playlist.y + 8 }]);
  step(root);
  assert.equal(chosen, 'overlook-playlist');
  for (let press = 0; press < 12 && ui.focusedId !== 'island:krakens-grotto'; press += 1)
    step(root, [{ kind: 'key', key: 'Tab' }]);
  step(root);
  assert.equal(chosen, 'krakens-grotto', 'the tile the keys reached is lit, so Enter presses what is lit');
  step(root, [{ kind: 'key', key: 'Enter' }]);
  assert.deepEqual(heard, ['act krakens-grotto']);
  // The cross walks the grid: down to the second row, then along it.
  const second = ['island:krakens-grotto', ...DEPTHS.map((id) => `island:${id}`)];
  for (let press = 0; press < 4 && !second.includes(ui.focusedId ?? ''); press += 1)
    step(root, [{ kind: 'pad', button: 'down' }]);
  for (let press = 0; press < 4 && ui.focusedId !== `island:${DEPTHS[1]}`; press += 1)
    step(root, [{ kind: 'pad', button: 'right' }]);
  step(root, [{ kind: 'pad', button: 'accept' }]);
  assert.deepEqual(heard, ['act krakens-grotto', `act ${DEPTHS[1]}`], 'the pad’s cross and A alike');
});

test('tiles step their size four pixels at a time: each texel of a scene two pixels, and a resize paints few', () => {
  for (let width = 1280; width <= 1920; width += 1)
    for (let height = 700; height <= 1080; height += 1) {
      const { tile } = gridOf(width, height);
      assert.ok(tile.width % 2 === 0 && tile.height % 2 === 0, `${tile.width}x${tile.height} at ${width}x${height}`);
    }
  const keys = new Set<string>();
  const panel = panelOf();
  const acts = { choose: () => undefined, act: () => undefined, back: () => undefined };
  for (let width = 1280; width < 1344; width += 1) {
    const { ui, step } = fakeInterface(width, 720 + (width - 1280));
    step(() => islandPanelNode(ui, panel, null, null, acts));
    for (const { node } of ui.laid)
      if (node.picture?.key.startsWith('island scene emblem patrol') === true) keys.add(node.picture.key);
  }
  assert.ok(keys.size > 0 && keys.size <= 10, `${keys.size} paintings over 64 pixels of a resize`);
});

test('each tile’s scene, the island’s own among them, is drawn 90% opaque, so the island shows through a little', () => {
  const { ui } = clicked('island:island');
  const scenes = ui.laid.filter((each) => each.node.picture?.key.startsWith('island scene') === true);
  assert.ok(scenes.length > 0);
  for (const { node } of scenes) assert.equal(node.picture?.tint, 'rgba(255,255,255,0.9)', node.picture?.key);
});

test('the tiles scroll with no fade painted over the island, and Back names the pad’s B while it is in use', () => {
  const panel = panelOf();
  const { ui, step } = fakeInterface(1280, 400);
  const acts = { choose: () => undefined, act: () => undefined, back: () => undefined };
  const root = () => islandPanelNode(ui, panel, null, null, acts);
  for (let frame = 0; frame < 3; frame += 1) step(root, [], 1);
  assert.ok(ui.boxOf('island-list-track'), 'more tiles than fit: the list scrolls');
  assert.equal(ui.boxOf('island-list-fade'), null);
  assert.equal(byId(root(), 'island:back')?.label, 'Back  Esc');
  BINDS.device = 'pad';
  const label = byId(root(), 'island:back')?.label;
  BINDS.device = 'keys';
  assert.equal(label, 'Back  B');
});

test('every detail a tile reads out is also a glyph on it, each glyph saying its words', () => {
  const entries = entriesOf(panelOf({ ...FACTS, gates: OPEN }));
  for (const entry of entries) {
    const said = entry.glyphs.map((glyph) => glyph.says);
    for (const [label, value] of entry.rows) {
      // The week's dungeon says its week in its own glyph and its modifiers' (`week` below).
      if (label === 'This week') continue;
      assert.ok(said.includes(`${label}: ${value}`), `${entry.id}'s ${label} as a glyph: ${said.join(' | ')}`);
    }
  }
  const icons = (id: string) => entries.find((entry) => entry.id === id)?.glyphs.map((glyph) => glyph.icon);
  assert.deepEqual(icons('overlook-social'), ['counters', 'moorings']);
  assert.deepEqual(icons('krakens-grotto'), ['blocks', 'seals', 'company', 'cache', 'elite-dungeon', 'brawler']);
  assert.deepEqual(icons('overlook-playlist'), ['burn', 'elite-dungeon', 'abyss-dungeon', 'cache']);
  assert.deepEqual(icons(DEPTHS[0] ?? ''), ['dungeon', 'company', 'cache', 'dawn']);
});

test('a tile’s glyphs stand inside it at the narrowest a tile is laid', () => {
  // Four columns of the narrowest tiles, 280 pixels.
  assert.equal(gridOf(1224, 720).tile.width, 280);
  const panel = panelOf({ ...FACTS, gates: { ...OPEN, eliteDungeon: 'Opens after the prologue.' } });
  const { ui, step } = fakeInterface(1224, 720);
  const acts = { choose: () => undefined, act: () => undefined, back: () => undefined };
  step(() => islandPanelNode(ui, panel, null, null, acts));
  step(() => islandPanelNode(ui, panel, null, null, acts), [], 1);
  const glyphs = ui.laid.filter((each) => each.node.picture?.key.startsWith('journal icon') === true);
  assert.ok(glyphs.length > 20, `${glyphs.length} glyphs`);
  for (const glyph of glyphs) {
    let tile = glyph.parent;
    while (tile && !tile.node.id?.startsWith('island:')) tile = tile.parent;
    assert.ok(tile, glyph.node.picture?.key);
    const [inner, outer] = [glyph.box, tile.box];
    const inside =
      inner.x >= outer.x &&
      inner.y >= outer.y &&
      inner.x + inner.width <= outer.x + outer.width &&
      inner.y + inner.height <= outer.y + outer.height;
    assert.ok(inside, `${glyph.node.picture?.key} on ${tile.node.id}`);
  }
});
