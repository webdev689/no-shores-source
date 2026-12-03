// The island's tiles, over an island docked at or gone ashore on, in place of marks on the map: rectangles of one size
// in a grid with space between them, each its kind's emblem drawn large on a dark ground (`islandArt.ts`) in a carved
// frame, with its name and levels at its foot and its details as small glyphs at its head, the island seen between
// them. The tile lit by the pointer, the keys or the pad opens a card beside it saying every glyph's meaning at once.
// The island's own with its chart and the way back to the sea, its port, the Playlist, and its places by kind; they
// rise into place as the view opens, and a click, or Enter on the one lit, does what a tile does. The Outposts tile
// opens its sites in the tiles' place.
import type { Point2 } from '../overworld/ground.ts';
import { motionReduced } from '../plus/kit.ts';
import { TONES } from '../plus/tones.ts';
import type { Node } from '../ui/node.ts';
import { safeSizeOf } from '../ui/safeArea.ts';
import type { Interface } from '../ui/ui.ts';
import { noKey } from './controls.ts';
import { BINDS } from '../player/input.ts';
import { DIM } from './hudPieces.ts';
import { hudPress, said } from './hudParts.ts';
import {
  type DepthsEntry,
  type IslandEntry,
  type IslandFacts,
  type IslandPanel,
  type OutpostsEntry,
  entriesOf,
  islandPanelOf,
  kindOf,
  tagOf,
} from './islandWords.ts';
import { drawFrame, frameKey } from './islandFrame.ts';
import { landingsNode, landsByMap } from './landingZones.ts';
import { iconNode, skullsNode } from './journalIcons.ts';
import type { Emblem } from './islandEmblems.ts';
import { type Scene, sceneSheet, TEXEL } from './islandArt.ts';
import { rgbaOf } from '../art/sheet.ts';
import { scrolledNode } from './playlistParts.ts';
import type { ForgeStore } from '../forge/store.ts';
import type { LandSheet } from '../heldmap/landSheet.ts';
import { parchmentOf } from '../heldmap/zoneMap.ts';
import { groundUnder } from '../editor/closeUp.ts';
import type { LandWorker } from '../terrain/landClient.ts';
import { landSheetOf } from './landMap.ts';
import type { Landmass } from './landmass.ts';
import { missionLanding } from './missions.ts';
import type { Sea } from './sea.ts';
import type { NodeInfo } from './worldData.ts';

const BRASS = '#f3cf86';
/** The dark ground the glyphs at a tile's head stand on. */
const GLYPH_GROUND = 'rgba(6,8,12,0.72)';
/** A tile's scene drawn 90% opaque, so the island shows through it a little. */
const SEEN = 'rgba(255,255,255,0.9)';
/** Where the grid stands (in from each side, under the place's name, over the view's foot) and how it is laid: tiles
 *  `least` to `most` wide, up to `columns` a row with `gap` between, as tall as three rows fit (`short` to `tall`),
 *  their sides in steps of `step`, even so each texel of a scene is two pixels, and a resize paints a few sizes. */
const GRID = { side: 24, top: 104, foot: 24, gap: 16, least: 280, most: 340, columns: 5, rows: 3, step: 4 } as const;
const TILE_TALL = { short: 176, tall: 220 } as const;
/** The scroll bar's room beside the grid (`scrolledNode`). */
const BAR_ROOM = 8;
/** What a tile is laid at. */
interface TileSize {
  readonly width: number;
  readonly height: number;
}

/** What the panel shows the island on: its coast, its harbour and where the ship lies. */
export interface IslandChart {
  readonly id: string;
  readonly outline: readonly Point2[];
  readonly harbour: Point2 | null;
  readonly ship: Point2;
}

/** What the tiles do: light one for Enter, do what one does, and go back to the sea. */
export interface IslandActs {
  readonly choose: (id: string) => void;
  readonly act: (entry: IslandEntry) => void;
  readonly back: () => void;
}

/** The tiles rise into place as the island's view opens: each this many seconds after the one before, over this
 *  many, from this many pixels below. */
const RISE = { after: 0.04, seconds: 0.35, from: 14 } as const;
/** How far a lit tile steps up. */
const LIT_STEP = 2;
/** The emblem each kind of place bears; the boss has no tile yet. */
const EMBLEMS: Readonly<Record<IslandEntry['kind'], Emblem>> = {
  social: 'port',
  playlist: 'playlist',
  patrol: 'patrol',
  dungeon: 'elite',
  depths: 'dungeon',
  mission: 'story',
  boss: 'dungeon',
  outpost: 'outpost',
  outposts: 'outpost',
  explore: 'patrol',
};

/** How far tile `place` has risen into place `opened` seconds after the view opened, 0 to 1, eased to a stop. */
export function risenTile(place: number, opened: number, still: boolean): number {
  if (still) return 1;
  const share = Math.min(1, Math.max(0, (opened - place * RISE.after) / RISE.seconds));
  return 1 - (1 - share) ** 3;
}

/** A tile's motion and light: how far it has risen, whether it is lit, whether the keys or the pad have focused
 *  any tile, and which side of it its card opens on. */
interface TileState {
  readonly rise: number;
  readonly lit: boolean;
  readonly keyed?: boolean;
  readonly cardSide?: 'left' | 'right';
}

/** What a tile stands with as it rises and is lit: faded and lowered as it rises, the pointer passing through it
 *  until it stands, so nothing unseen is lit or pressed; a step up lit. Its edge is its frame (`islandFrame.ts`). */
const standing = ({ rise, lit }: TileState): Partial<Node> => ({
  ...(rise < 1 && { opacity: rise, through: true }),
  ...((rise < 1 || lit) && { offset: [0, Math.round((1 - rise) * RISE.from) - (lit ? LIT_STEP : 0)] as const }),
});

/** A tile's carved frame over its scene, in its tier's tone, lit or at rest; clipped by the list as its tile is. */
const frameOver = (size: TileSize, lit: boolean, tier: number | null): Node => ({
  ...size,
  through: true,
  float: { to: 'parent', at: [0, 0], anchor: [0, 0], z: 2, clipped: true },
  picture: { key: frameKey(size, lit, tier), source: { draw: drawFrame(lit, tier, size.width) } },
});

/** How a tile is pressed, as the card says it: the pad's A while the pad is in use, else a click or Enter. */
const pressWords = () => (BINDS.device === 'pad' ? 'A' : 'Click or Enter');

/** A tile's scene in pixels, `TEXEL` of the screen's to each, painted once at its size. */
function sceneOf(scene: Scene, size: TileSize, look: string): Node['picture'] {
  const [width, height] = [Math.max(1, Math.round(size.width / TEXEL)), Math.max(1, Math.round(size.height / TEXEL))];
  const which = scene.kind === 'emblem' ? `${scene.emblem} ${scene.tier ?? '-'} ${scene.id}` : scene.id;
  return {
    key: `island scene ${scene.kind} ${which} ${width}x${height} ${look}`,
    source: { pixels: () => rgbaOf(sceneSheet(scene, width, height)) },
    pixel: { width, height },
    tint: SEEN,
  };
}

/** A tile's box: its scene over the whole of it, its words kept in from its edges by `WITHIN`, so the scene is drawn
 *  at the size it was painted. */
const tileOf = (scene: Scene, size: TileSize, look: string): Partial<Node> => ({
  ...size,
  direction: 'column',
  clip: true,
  picture: sceneOf(scene, size, look),
});
const WITHIN: Node = { width: 'grow', height: 'grow', direction: 'column', padding: [10, 12] };

/** Its glyphs in a row at the tile's head, a padlock first while it is shut, on a dark ground of their own so they read
 *  over the emblem's head. Nine fit a tile at its narrowest; more wrap onto a second row under the first, within
 *  `wide`, never past the tile's edge. What each means the lit tile's card says. */
function glyphsNode(entry: IslandEntry, wide: number): Node {
  const icons = [
    entry.shut !== null && iconNode('locked', 24),
    ...entry.glyphs.map((each) => ({ ...iconNode(each.icon, 24, each.tones), ...(each.dim && { opacity: 0.4 }) })),
  ].filter((icon) => icon !== false);
  if (icons.length === 0) return { width: 'grow' };
  const row = { maxWidth: wide, gap: 4, alignX: 'end', wrap: true, padding: [3, 4], fill: GLYPH_GROUND } as const;
  return { width: 'grow', alignX: 'end', children: [{ ...row, children: icons }] };
}

/** An entry's name, and beside it a dungeon's tier as skulls where it has one: a long name wraps, the skulls kept
 *  beside it. */
function nameRow(entry: IslandEntry): Node {
  const name = said(entry.name, { size: 2, colour: entry.shut === null ? BRASS : DIM, edge: 'halo' });
  if (entry.tier === undefined) return name;
  return { width: 'grow', gap: 8, alignY: 'center', children: [name, skullsNode(entry.tier, 24)] };
}

/** The tile's card, beside the lit tile: its name, its kind and levels, each glyph with what it means, why it is shut
 *  if it is, and what a click does. Kept on the screen and never clipped by the list. */
const CARD_WIDE = 264;
function detailsCard(entry: IslandEntry, side: 'left' | 'right'): Node {
  const tag = tagOf(entry.name, entry.levels, kindOf(entry));
  const row = (icon: Node, says: string, dim = false): Node => ({
    width: 'grow',
    gap: 8,
    alignY: 'center',
    children: [
      { ...icon, ...(dim && { opacity: 0.45 }) },
      { width: 'grow', ...said(says, { colour: TONES.word }) },
    ],
  });
  return {
    id: `island:card:${entry.id}`,
    width: CARD_WIDE,
    direction: 'column',
    gap: 6,
    padding: [10, 12],
    fill: '#080a0e',
    outline: { width: 1, colour: 'rgba(192,138,62,0.55)' },
    through: true,
    float: {
      to: 'parent',
      ...(side === 'right' ? { anchor: [0, 0], at: [1, 0], x: 10 } : { anchor: [1, 0], at: [0, 0], x: -10 }),
      z: 30,
      clipped: false,
      kept: true,
    },
    children: [
      nameRow(entry),
      tag !== '' && said(tag, { colour: DIM }),
      { width: 'grow', height: 1, fill: 'rgba(192,138,62,0.35)' },
      entry.shut !== null && row(iconNode('locked', 24), entry.shut),
      ...entry.glyphs.map((each) => row(iconNode(each.icon, 24, each.tones), each.says, each.dim === true)),
      { width: 'grow', height: 1, fill: 'rgba(192,138,62,0.35)' },
      said(entry.shut === null ? `${pressWords()}: ${entry.act.words}` : 'Shut', { colour: DIM }),
    ],
  };
}

/** One entry's tile: its scene, its glyphs, and at its foot its name over its levels; a click does what it does, and
 *  the pointer or the focus on it lights it for Enter. */
function entryTile(
  ui: Interface,
  [entry, size]: readonly [IslandEntry, TileSize],
  state: TileState,
  acts: IslandActs,
): Node {
  const id = `island:${entry.id}`;
  // A click lets go of the focus, so Enter is the game's and never presses this tile again; so does a press dragged
  // off it, so only the keys and the pad leave a tile focused.
  if (ui.clicked(id) || (ui.focused(id) && !ui.keyFocused)) ui.focusOn(null);
  if (ui.clicked(id) && entry.shut === null) acts.act(entry);
  // The tile the keys or the pad focused is lit, as it is what Enter and A press; else the one under the pointer.
  const lights = state.keyed ? ui.focused(id) : ui.hovered(id);
  if (lights && !state.lit) acts.choose(entry.id);
  // An Elite Dungeon wears the Elite's gold, the week's Abyss one the Abyss's violet, frame and emblem alike.
  const tier = entry.tier ?? (entry.abyss === true ? 2 : entry.kind === 'dungeon' ? 1 : null);
  const tag = tagOf(entry.name, entry.levels, kindOf(entry));
  const details = [
    ...entry.glyphs.map((glyph) => glyph.says),
    ...entry.rows.map(([label, value]) => `${label}: ${value}`),
  ];
  return {
    id,
    press: true,
    // A shut entry's line is why it is shut already, so the reason is read once.
    label: [...new Set([entry.name, entry.line, ...details, entry.shut ?? entry.act.words])].join('. '),
    ...tileOf({ kind: 'emblem', id: entry.id, emblem: EMBLEMS[entry.kind], tier }, size, ''),
    ...standing(state),
    children: [
      frameOver(size, state.lit, tier),
      // Its card only where the pointer, the keys or the pad are on it, not for the first tile lit by default.
      state.lit &&
        state.rise >= 1 &&
        (ui.hovered(id) || ui.focused(id)) &&
        detailsCard(entry, state.cardSide ?? 'right'),
      {
        ...WITHIN,
        children: [
          glyphsNode(entry, size.width - 2 * 12),
          { height: 'grow' },
          {
            width: 'grow',
            gap: 8,
            alignY: 'end',
            children: [
              {
                width: 'grow',
                direction: 'column',
                gap: 3,
                children: [nameRow(entry), tag !== '' && said(tag, { colour: DIM })],
              },
              entry.shut === null && { ...iconNode('next', 24), opacity: state.lit ? 1 : 0.45 },
            ],
          },
        ],
      },
    ],
  };
}

/** The island's own tile, first in the grid: its chart painted, its name, where the ship lies, and the way back. */
function islandTile(
  ui: Interface,
  [panel, size]: readonly [IslandPanel, TileSize],
  chart: IslandChart | null,
  state: TileState,
  back: () => void,
): Node {
  const scene: Scene = { kind: 'island', id: chart?.id ?? panel.title, ...(chart && { chart }) };
  const look = chart
    ? `${chart.harbour !== null} ${Math.round(chart.ship[0] / 500)} ${Math.round(chart.ship[1] / 500)}`
    : '';
  return {
    id: 'island:island',
    ...tileOf(scene, size, look),
    ...standing({ ...state, lit: false }),
    children: [
      frameOver(size, false, null),
      {
        ...WITHIN,
        gap: 4,
        children: [
          { height: 'grow' },
          said(panel.title, { size: 2, colour: BRASS, edge: 'halo' }),
          said(tagOf(panel.title, panel.levels, 'Island'), { colour: DIM }),
          {
            width: 'grow',
            gap: 8,
            alignY: 'center',
            children: [
              { width: 'grow', children: [said(panel.where, { colour: DIM })] },
              hudPress(ui, 'island:back', `Back  ${noKey()}`, back, { padding: [5, 10] }),
            ],
          },
        ],
      },
    ],
  };
}

/** How the grid is laid on a view `width` by `height`: its columns, and each tile's size. */
export function gridOf(width: number, height: number): { readonly columns: number; readonly tile: TileSize } {
  const room = { width: width - 2 * GRID.side - BAR_ROOM, height: height - GRID.top - GRID.foot };
  const columns = Math.max(1, Math.min(GRID.columns, Math.floor((room.width + GRID.gap) / (GRID.least + GRID.gap))));
  const stepped = (pixels: number) => Math.max(GRID.step, Math.floor(pixels / GRID.step) * GRID.step);
  const across = (room.width - (columns - 1) * GRID.gap) / columns;
  const down = (room.height - (GRID.rows - 1) * GRID.gap) / GRID.rows;
  return {
    columns,
    tile: {
      width: stepped(Math.min(GRID.most, across)),
      height: stepped(Math.min(TILE_TALL.tall, Math.max(TILE_TALL.short, down))),
    },
  };
}

/** The island's tiles over the view, `chosen` the one Enter does (the first place's while none is). */
export function islandPanelNode(
  ui: Interface,
  panel: IslandPanel,
  chosen: string | null,
  chart: IslandChart | null,
  acts: IslandActs,
): Node {
  // Within a phone's safe area, where the panel is laid.
  const { width, height } = safeSizeOf(ui.size, ui.safe);
  const { columns, tile } = gridOf(width, height);
  const entries = entriesOf(panel);
  const shown = chosen ?? entries[0]?.id ?? null;
  const [opened, still] = [ui.age('island-panel'), motionReduced()];
  const keyed = ui.keyFocused && entries.some((entry) => ui.focused(`island:${entry.id}`));
  const tiles: Node[] = [
    islandTile(ui, [panel, tile], chart, { rise: risenTile(0, opened, still), lit: false }, acts.back),
    ...entries.map((entry, place) => {
      // Its card opens toward the middle of the grid, so it stays clear of the view's edge.
      const cardSide = (place + 1) % columns < columns / 2 ? 'right' : 'left';
      const state = { rise: risenTile(place + 1, opened, still), lit: shown === entry.id, keyed, cardSide } as const;
      return entryTile(ui, [entry, tile], state, acts);
    }),
  ];
  const rows: Node[] = [];
  for (let first = 0; first < tiles.length; first += columns)
    rows.push({ gap: GRID.gap, children: tiles.slice(first, first + columns) });
  return {
    id: 'island-panel',
    width: columns * tile.width + (columns - 1) * GRID.gap + BAR_ROOM,
    height: Math.max(TILE_TALL.short, height - GRID.top - GRID.foot),
    solid: true,
    label: `${panel.title}. ${panel.where}`,
    float: { to: 'safe', at: [0.5, 0], anchor: [0.5, 0], y: GRID.top },
    children: [
      // Room above the first row for a lit tile's step up, so the list never cuts its edge; no fade at its foot, which
      // would paint a card's ground over the island between the tiles.
      scrolledNode(
        ui,
        'island-list',
        { width: 'grow', height: 'grow' },
        { direction: 'column', gap: GRID.gap, padding: [LIT_STEP, 0, 0, 0] },
        rows,
        false,
      ),
    ],
  };
}

/** What the island's panel reads off the game, and what its entries do. */
export interface IslandGame {
  readonly landmass: () => Pick<Landmass, 'id' | 'plan' | 'nodes' | 'outline' | 'regions'>;
  readonly sea: () => Pick<Sea, 'position' | 'view'> | null;
  readonly chosen: () => string | null;
  readonly facts: () => Omit<IslandFacts, 'named'> | null;
  readonly named: (id: string) => string;
  /** A dungeon's name by its seed and its style's key, as the rooms name it. */
  readonly dungeonName?: (seed: number, style: string) => string;
  /** A patrol zone's map to land on, as the held map shows the land: its sheet, read once as the map opens off the
   *  ground the game keeps and handed to `exact` once the land's exact ground under it has come, and the held map's
   *  parchment. */
  readonly zoneMap: {
    readonly sheet: (node: NodeInfo, exact: (sheet: LandSheet) => void) => LandSheet;
    readonly parchment: () => OffscreenCanvas | null;
  };
  readonly choose: (id: string) => void;
  readonly back: () => void;
  readonly does: {
    /** Lands at a node, at its landing zone `zone` where its map chose one. */
    readonly land: (id: string, zone?: number) => void;
    readonly dungeon: (node: NodeInfo) => void;
    readonly depths: (entry: DepthsEntry) => void;
    readonly playlist: (city: string) => void;
  };
}

/** The most of the land's exact heights a zone's map reads across its sheet: some 8 m apart on the Downs. */
const ZONE_GROUND_SAMPLES = 200;

/** A patrol zone's map to land on from `store`'s parchment and the land as `landmass` gives it, read as the held map
 *  reads the land the player stands on (helmControls.ts): at once off the ground the game keeps (`heightAt`, from the
 *  sea the land's grid, too coarse for the zone's relief or its shore), then off the exact ground the land's worker
 *  reads under the whole sheet. */
export function zoneMapOf(
  store: Pick<ForgeStore, 'strip'>,
  landmass: () => Pick<Landmass, 'plan' | 'drawnPlan' | 'layouts' | 'view'>,
  heightAt: (x: number, y: number) => number | null,
  land: Pick<LandWorker, 'ground'>,
): IslandGame['zoneMap'] {
  const sheet = (node: NodeInfo, exact: (sheet: LandSheet) => void) => {
    const near = landSheetOf(node, landmass(), heightAt);
    const step = Math.ceil(Math.max(near.width, near.height) / ZONE_GROUND_SAMPLES);
    // A sample past each far edge, as the exact ground is read between samples.
    const [columns, rows] = [Math.ceil(near.width / step) + 2, Math.ceil(near.height / step) + 2];
    land
      .ground(near.origin[0], near.origin[1], step, columns, rows)
      .then(({ patch }) => exact(landSheetOf(node, landmass(), (x, y) => groundUnder(patch, x, y) ?? heightAt(x, y))))
      .catch((why: unknown) => console.warn('the zone’s ground could not be read:', why));
    return near;
  };
  return { sheet, parchment: parchmentOf(store) };
}

/** The island's tiles as the game shows them while a landing is chosen, and what Enter does: the lit tile's press,
 *  the first place's while none is lit. A patrol zone with landing zones opens its map in the tiles' place
 *  (`landingZones.ts`), where Enter lands at the zone lit and Escape closes it back to the tiles; the Outposts tile
 *  opens its sites' tiles in their place, which Escape or the island's Back closes as well. */
export function islandScreen(game: IslandGame): {
  readonly node: (ui: Interface) => Node | null;
  readonly act: (id: string | null) => void;
  readonly back: () => boolean;
} {
  /** The patrol zone whose map stands open to choose a landing zone on, by its id, the zone lit for Enter, and its
   *  sheet as read when its map opened. */
  let zoning: string | null = null;
  let zone = 0;
  let zoneSheet: { readonly id: string; readonly sheet: LandSheet; readonly exact: boolean } | null = null;
  /** The Outposts tile whose sites stand open in the tiles' place, by its id. */
  let siting: string | null = null;
  const panelNow = (): IslandPanel | null => {
    const sea = game.sea();
    if (!sea) return null;
    const facts = game.facts();
    const read = {
      ...{ activities: facts?.activities ?? null, gates: facts?.gates ?? null, named: game.named },
      story: facts?.story ?? null,
      ...(game.dungeonName && { dungeonName: game.dungeonName }),
    };
    const panel = islandPanelOf(game.landmass(), sea.view.docked, read, sea.position);
    const outposts = panel.groups.flatMap((group) => group.entries).find((entry) => entry.id === siting);
    // Sites whose tile this view no longer holds (another region, another island) are let go, the first place lit.
    if (!outposts) {
      const first = siting === null ? undefined : entriesOf(panel)[0];
      siting = null;
      if (first) game.choose(first.id);
      return panel;
    }
    const { sites } = outposts as OutpostsEntry;
    const where = `${outposts.name} · ${panel.where}`;
    return { ...panel, where, port: null, playlist: null, groups: [{ title: outposts.name, entries: sites }] };
  };
  // The flow lands only at the node chosen, so a landing chooses its node first.
  const landAt = (id: string, chose?: number) => ((zoning = siting = null), game.choose(id), game.does.land(id, chose));
  // Closing the zone's map or the sites lights their tile again, so Enter on the tiles never holds an id no tile has.
  const close = () => {
    const open = zoning ?? siting;
    if (open !== null) game.choose(open);
    zoning = siting = null;
  };
  const zoned = () => (zoning === null ? undefined : game.landmass().nodes.find((node) => node.id === zoning));
  const act = (entry: IslandEntry) => {
    if (entry.shut !== null) return;
    const landmass = game.landmass();
    if (entry.act.does === 'land') {
      const node = landmass.nodes.find((each) => each.id === entry.id);
      if (!landsByMap(node)) return landAt(entry.id);
      [zoning, zone, zoneSheet] = [entry.id, 0, null];
      return;
    }
    if (entry.act.does === 'mission') {
      const landing = missionLanding(entry.id, landmass.nodes);
      return landing && landAt(landing.node, landing.zone);
    }
    if (entry.act.does === 'depths') return game.does.depths(entry as DepthsEntry);
    if (entry.act.does === 'playlist') return landmass.plan && game.does.playlist(landmass.plan.id);
    if (entry.act.does === 'outposts') {
      siting = entry.id;
      const first = (entry as OutpostsEntry).sites[0];
      return first && game.choose(first.id);
    }
    const node = landmass.nodes.find((each) => each.id === entry.id);
    if (node) game.does.dungeon(node);
  };
  return {
    node: (ui) => {
      const [panel, sea] = [panelNow(), game.sea()];
      if (!panel || !sea) return null;
      const node = zoned();
      if (node) {
        const acts = {
          choose: (lit: number) => void (zone = lit),
          land: (chose: number) => landAt(node.id, chose),
          close,
        };
        // Read once each time the map opens, then again once the exact ground under it has come.
        if (zoneSheet?.id !== node.id) {
          const id = node.id;
          const exact = (sheet: LandSheet) => void (zoneSheet?.id === id && (zoneSheet = { id, sheet, exact: true }));
          zoneSheet = { id, sheet: game.zoneMap.sheet(node, exact), exact: false };
        }
        const { sheet, exact } = zoneSheet;
        return landingsNode(ui, node, { sheet, exact, parchment: game.zoneMap.parchment() }, zone, acts);
      }
      const landmass = game.landmass();
      const harbour = landmass.plan && !landmass.plan.ruined ? landmass.plan.harbour : null;
      const chart = { id: landmass.id, outline: landmass.outline, harbour, ship: sea.position };
      const back = siting === null ? game.back : close;
      return islandPanelNode(ui, panel, game.chosen(), chart, { choose: game.choose, act, back });
    },
    act: (id) => {
      const node = zoned();
      if (node) return landAt(node.id, zone);
      const panel = panelNow();
      const entries = panel ? entriesOf(panel) : [];
      const entry = entries.find((each) => each.id === id) ?? (id === null ? entries[0] : undefined);
      if (entry) act(entry);
    },
    // Escape and the pad's B close the zone's map or the sites first, back to the tiles; else they go back to the sea,
    // as the island's own tile's Back does.
    back: () => {
      panelNow();
      const open = zoned() !== undefined || siting !== null;
      close();
      return open;
    },
  };
}
