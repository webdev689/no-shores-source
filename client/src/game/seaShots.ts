// Pictures of the sea's own layer, headless (`tools/uiShot.mjs`): the ship's console in each view, the landing's
// confirmation over it, and the island's tiles docked at Overlook, over sample draws. The game never imports it.
import type { QuestState } from '../network/questMessages.ts';
import { PHONE } from '../player/phone.ts';
import type { Node } from '../ui/node.ts';
import type { Interface } from '../ui/ui.ts';
import type { Activities } from './activities.ts';
import { dungeonName, type StyleKey } from './dungeonLayout.ts';
import { islandPanelNode } from './islandPanel.ts';
import { islandPanelOf } from './islandWords.ts';
import { QUESTS } from './quests/questBook.ts';
import { landingAskNode } from './seaLandings.ts';
import { type ConsoleState, shipConsoleNode } from './shipConsole.ts';
import type { NodeInfo } from './worldData.ts';

/** Under way at ×200 for Overlook's harbour, a quarter of the way there, the wind from the east. */
export const UNDER_WAY: ConsoleState = {
  ...{ level: 'oversea', name: 'The Gull', hull: 'Sloop', heading: 4.8, sailing: true, resumable: false },
  ...{ wind: { toward: 4.2, speed: 6.4 }, pace: 200, paceNow: 200, held: false, speed: 2_400, share: 0.27 },
  ...{ bound: "Overlook's harbour, to dock", line: 'Sailing · 31 km to go · 13 s' },
  ...{ water: "The Lantern Sea, Overlook's home waters", kept: { hull: 0.82, sail: 0.95, crew: 1 } },
  ...{ canLeave: true, canManage: true },
};
const nothing = () => undefined;
const ACTS = {
  level: nothing,
  map: nothing,
  voyage: nothing,
  sailOn: nothing,
  heaveTo: nothing,
  manage: nothing,
  leave: nothing,
};

/** The sea's ground under the layer. */
const over = (ui: Interface, children: Node[]): Node => ({
  width: ui.size.width,
  height: ui.size.height,
  fill: '#1c3d57',
  children,
});

export const consoleOverseaShot = (ui: Interface): Node =>
  over(ui, [shipConsoleNode(ui, UNDER_WAY, ACTS, ui.size.width)]);

export const consoleSealevelShot = (ui: Interface): Node =>
  over(ui, [
    shipConsoleNode(
      ui,
      { ...UNDER_WAY, level: 'sealevel', paceNow: 1, speed: 12, bound: null, share: null, line: 'Sailing straight on' },
      ACTS,
      ui.size.width,
    ),
  ]);

export const landingAskShot = (ui: Interface): Node =>
  over(ui, [
    shipConsoleNode(
      ui,
      { ...UNDER_WAY, sailing: false, share: null, bound: null, line: 'At anchor' },
      ACTS,
      ui.size.width,
    ),
    landingAskNode(ui, { aim: { kind: 'dock', port: 'Overlook', harbour: [0, 0] }, near: false }, nothing),
  ]);

/** The landing's confirmation as a narrow phone shows it, across the view. */
export const phoneLandingAskShot = (ui: Interface): Node => {
  PHONE.on = true;
  return over(ui, [
    landingAskNode(ui, { aim: { kind: 'dock', port: 'Overlook', harbour: [0, 0] }, near: false }, nothing),
  ]);
};

const WHERE = { continent: 'continent-1', ring: [], spawns: [], centre: [0, 0] as const };
const node = (id: string, kind: NodeInfo['kind'], name: string, more: object = {}) =>
  ({ ...WHERE, id, kind, name, ...more }) as unknown as NodeInfo;
/** Saltmere as docked at Overlook: its city, its patrol zone and two Elite Dungeons in one region, and the
 *  missions, boss and outpost no tile lists yet. */
const SALTMERE = {
  id: 'continent-1',
  plan: {
    id: 'overlook',
    name: 'Overlook',
    harbour: [420, 60],
    ruined: false,
    social: {
      moorings: [
        [0, 0, 0],
        [1, 1, 0],
        [2, 2, 0],
      ],
    },
  },
  nodes: [
    node('overlook-social', 'social', 'Overlook', {
      stations: ['mage', 'vault', 'armorsmith', 'weaponsmith', 'tailor', 'tack', 'veiled', 'mail'].map((kind) => ({
        kind,
      })),
    }),
    node('saltgrass-downs', 'patrol', 'The Saltgrass Downs', {
      resources: [{ holds: 'iron' }, { holds: 'herbs' }, { holds: 'iron' }, {}],
      foes: [
        [0, 0],
        [1, 1],
        [2, 2],
        [3, 3],
      ],
    }),
    node('krakens-grotto', 'dungeon', "Kraken's Grotto"),
    node('pearl-tomb', 'dungeon', 'The Pearl Tomb'),
    node('burned-mill', 'mission', 'The Burned Mill', { locked: true }),
    node('shrine-of-tides', 'mission', 'Shrine of Tides'),
    node('maw', 'boss', 'The Maw of the Shallows'),
    node('tern-strand', 'outpost', 'Tern Strand'),
    // The Beacon Shore's hub town, whose gate the story's missions are begun from.
    node('underbough', 'social', 'Underbough'),
  ],
  regions: [
    { island: 'continent-1', name: 'The Beacon Shore', centre: [0, 0], anchorage: [0, 0], nodes: [], outline: [] },
  ],
} as unknown as Parameters<typeof islandPanelOf>[0];
const DRAWN = {
  // Underbough's forest's three, as the room module draws a day's (`dungeons_of_the_day`).
  ofTheDay: [
    { continent: 'continent-1', hub: 'underbough', tier: 'normal', depth: 2, block: 'Hartswood', levels: [1, 4] },
    {
      continent: 'continent-1',
      hub: 'underbough',
      tier: 'elite',
      depth: 18,
      block: 'The Greatpine Stand',
      levels: [22, 25],
    },
    {
      continent: 'continent-1',
      hub: 'underbough',
      tier: 'abyss',
      depth: 22,
      block: 'The Fallen Hamlet',
      levels: [27, 30],
    },
  ],
  dayModifier: 'burn-shadow',
  weekElite: { place: 'krakens-grotto', modifiers: ['brawler'], level: 26, opens: 24 },
  weekAbyss: { place: 'coral-halls', modifiers: ['trickle'], level: 30, opens: 28 },
  bands: {
    'continent-1': [
      [1, 5],
      [10, 14],
      [20, 24],
    ],
  },
  modifiers: {
    'burn-shadow': { name: 'Burn (Shadow)', words: '' },
    brawler: { name: 'Brawler', words: '' },
    trickle: { name: 'Trickle', words: '' },
  },
  minute: 29_919_420,
} as unknown as Activities;
/** Every tier open, so the region's dungeons are met at each. */
const OPEN = {
  day: [null, null, null],
  eliteDungeon: null,
  weekElite: null,
  weekAbyss: null,
  seas: [null, null, null],
  playlists: [null, null],
};
/** The room module, read once before the shots, so the region's dungeons are named as the rooms name them. */
let rooms: WebAssembly.Instance | null = null;
export async function readRooms(): Promise<void> {
  rooms = (await WebAssembly.instantiate(await (await fetch('/room.wasm')).arrayBuffer(), {})).instance;
}
const OUTLINE = [
  [-900, -300],
  [-400, -700],
  [300, -650],
  [800, -200],
  [700, 300],
  [420, 60],
  [100, 500],
  [-500, 450],
  [-950, 100],
] as const;

/** The island's tiles docked at Overlook, `chosen` the one lit, the story lane at `story`. */
const panelShot =
  (chosen: string | null, story: QuestState | null = null) =>
  (ui: Interface): Node => {
    const panel = islandPanelOf(
      SALTMERE,
      true,
      {
        activities: DRAWN,
        gates: OPEN,
        named: (id) => (id === 'coral-halls' ? 'The Coral Halls' : id),
        dungeonName: (seed, style) => (rooms ? dungeonName(rooms, seed, style as StyleKey) : style),
        story,
      },
      [600, 260],
    );
    const chart = { id: 'continent-1', outline: OUTLINE, harbour: [420, 60] as const, ship: [600, 260] as const };
    const acts = { choose: nothing, act: nothing, back: nothing };
    return over(ui, [islandPanelNode(ui, panel, chosen, chart, acts)]);
  };

export const islandPortShot = panelShot(null);
export const islandPatrolShot = panelShot('saltgrass-downs');
export const islandDungeonShot = panelShot('krakens-grotto');
export const islandDepthsShot = panelShot('depths-continent-1-r0-n2');
export const islandOutpostsShot = panelShot('overlook-outposts');
/** The story's way down under way: the mission's tile first, lit. */
const STORY = QUESTS.findIndex((quest) => quest.id === 'under-the-downs') + 1;
export const islandMissionShot = panelShot('mission-1', {
  ...{ quest: STORY, task: 1, counts: [0], done: [1, 1, 1, 1, 0], choices: [], at: null },
});
/** Underbough's Explore tile: its forest's dungeons of the day and the day's modifier. */
export const islandExploreShot = panelShot('underbough');
/** The story's second mission under way, its harbour laid on land. */
const TOLLHAVEN = QUESTS.findIndex((quest) => quest.id === 'tollhaven') + 1;
export const islandTollhavenShot = panelShot('mission-2', {
  ...{ quest: TOLLHAVEN, task: 1, counts: [0], done: [1, 1, 1, 1, 0], choices: [], at: null },
});
