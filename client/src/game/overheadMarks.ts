// What wears a mark over it on foot (combat/marksOver.ts lays them): each keeper who deals with a player their sign or
// faction's emblem, lit while they have something for the player (npc/npcMarks.ts); the bounty board its gold "!";
// Shape his own; each dungeon entrance's door, and a dungeon's way out, a door; each chapter of the lore lying there a
// closed book (compendium/loreArt.ts); each chest a chest and each container to search a glass (finds.ts). Every use
// with no mark of its own wears that glass (`glassOver`, and each place's own through its uses' `marks`), a resource
// node over its picture on the ground (nodeCards.ts) among them.

import type { PixelPicture } from '../combat/dropPictures.ts';
import { type Marked, OVER_HEAD_M, OVER_NODE_M, WIDTH_M } from '../combat/marksOver.ts';
import type { PropTable } from '../models/tables.ts';
import type { GearState } from '../network/gearMessages.ts';
import { BODY_HEIGHT } from '../player/crosshair.ts';
import { ELEMENTS } from '../player/gear.ts';
import { emblemOf, emblemPixels } from '../plus/emblemArt.ts';
import { type Entrance, doorOf, entrancesOf } from './entrances.ts';
import { keeperOf } from './keepers.ts';
import { factionOf } from './npc/factionRows.ts';
import { keeperPicture } from './npc/npcMarks.ts';
import { offerAt } from './plazaLife.ts';
import { shapeSpot } from './townsfolk.ts';
import type { NodeInfo } from './worldData.ts';
import { LORE_PICTURE } from './compendium/loreArt.ts';
import type { DungeonLayout } from './dungeonLayout.ts';
import { puzzlePoints } from './quests/questBook.ts';

type Point = readonly [number, number, number];

/** How high the bounty board's gable stands, metres, as the city crate builds it (`board.rs`): its mark stands over it
 *  as a keeper's over their crown. */
const BOARD_TOP_M = 3.7;
/** How high over the ground a chapter of the lore lying there floats, metres, under its mark's foot. */
const LORE_TOP_M = 0.9;
/** How high a patrol beacon's brazier stands, metres, as the layout builds it (crates/layout `marks.rs`). */
const BEACON_TOP_M = 2.1;
/** Every mark's outline, and the brass of a faction diamond with no Art's colour. */
const OUTLINE = '#2a1b08';
const BRASS = '#f3cf86';
/** A faction's diamond, as its keeper's mark is: its side in cells, and the emblem's sign's side. */
const SIDE = 21;
const SIGN = 24;

/** A colour `#rrggbb` as its three channels, 0 to 255. */
const channelsOf = (hex: string): [number, number, number] => {
  const value = Number.parseInt(hex.slice(1), 16);
  return [value >> 16, (value >> 8) & 255, value & 255];
};

/** A faction keeper's mark: their faction's emblem cut to the diamond, edged in its Art's colour. Pure. */
export function factionPicture(faction: number): PixelPicture {
  const found = factionOf(faction);
  const emblem = emblemOf(found?.faction.emblem);
  const pixels = emblemPixels(emblem, 'sign');
  const { ground, ink, accent } = emblem.art;
  const inks = [ground[0] ?? ink, ground[1] ?? ground[0] ?? ink, ink, accent];
  const palette = inks.map(channelsOf);
  const middle = (SIDE - 1) / 2;
  const rows = Array.from({ length: SIDE }, (unused, row) =>
    Array.from({ length: SIDE }, (unseen, column) => {
      const reach = Math.abs(row - middle) + Math.abs(column - middle);
      if (reach > middle) return '.';
      if (reach === middle) return 'a';
      if (reach === middle - 1) return 'b';
      // The sign's pixel under this cell, one for one from its middle so no line is lost, as the nearest of the
      // emblem's own colours.
      const [x, y] = [column + ((SIGN - SIDE) >> 1), row + ((SIGN - SIDE) >> 1)];
      const place = (y * SIGN + x) * 4;
      const [red, green, blue] = [pixels[place] ?? 0, pixels[place + 1] ?? 0, pixels[place + 2] ?? 0];
      const far = palette.map(
        ([inkRed, inkGreen, inkBlue]) => (inkRed - red) ** 2 + (inkGreen - green) ** 2 + (inkBlue - blue) ** 2,
      );
      return 'cdef'.charAt(far.indexOf(Math.min(...far)));
    }).join(''),
  );
  return { rows, colours: [OUTLINE, ELEMENTS[found?.art.element ?? 0]?.colour ?? BRASS, ...inks] };
}

/** A dungeon entrance's mark: an arched door of planks banded in iron, its ring brass, 12 × 12 as a resource's. */
export const DOOR_PICTURE: PixelPicture = {
  rows: [
    '...aaaaaa...',
    '..abbbbbba..',
    '.abcdcdcdba.',
    '.abcdcdcdba.',
    '.aeeeeeeeea.',
    '.abcdcdcdba.',
    '.abcdcdffba.',
    '.abcdcdffba.',
    '.aeeeeeeeea.',
    '.abcdcdcdba.',
    '.abcdcdcdba.',
    'aaaaaaaaaaaa',
  ],
  colours: [OUTLINE, '#3a2a18', '#6e4a22', '#b07a40', '#4a4a52', BRASS],
};

/** A chest's mark: a chest of wood under an arched lid, banded in iron, its lock brass, 12 × 12 as the door's. */
export const CHEST_PICTURE: PixelPicture = {
  rows: [
    '............',
    '..aaaaaaaa..',
    '.abdbbbbdba.',
    'abcdccccdcba',
    'aaaaaeeaaaaa',
    'abcdceecdcba',
    'abcdcaacdcba',
    'abcdccccdcba',
    'abbdbbbbdbba',
    'abbdbbbbdbba',
    'aaaaaaaaaaaa',
    '.a........a.',
  ],
  colours: [OUTLINE, '#6e4a22', '#b07a40', '#4a4a52', BRASS],
};

/** A searchable container's mark: a glass in a brass rim, its glass catching the light, on a wooden handle. */
export const SEARCH_PICTURE: PixelPicture = {
  rows: [
    '..aaaaa.....',
    '.abbbbba....',
    'abcccccba...',
    'abcdcccba...',
    'abcccccba...',
    'abcccccba...',
    '.abbbbbaa...',
    '..aaaaaeea..',
    '.......aeea.',
    '........aeea',
    '.........aaa',
    '............',
  ],
  colours: [OUTLINE, '#c08a3e', '#9fc4d8', '#ffffff', '#6e4a22'],
};

const faction = new Map<number, PixelPicture>();
/** The mark of the keeper at a station of `kind`: their sign, else their faction's emblem; none for a kind with
 *  none. */
export function markOfKind(kind: string): PixelPicture | null {
  const sign = keeperPicture(kind);
  if (sign) return sign;
  const id = keeperOf(kind)?.faction;
  if (id === undefined) return null;
  const kept = faction.get(id) ?? factionPicture(id);
  faction.set(id, kept);
  return kept;
}

/** Whether the keeper at a counter of `kind` has something for the player, so their mark is lit: a quest step asks
 *  to speak with them (`waits`), or, the Postmaster's, letters wait in `gear`. The held map lights their coin alike. */
export const keeperLit = (gear: GearState | null, kind: string, waits: (counter: string) => boolean): boolean =>
  (kind === 'mail' && (gear?.mail?.length ?? 0) > 0) || waits(kind);

/** What wears a mark where a player stands, on `floor`'s height, read once each: each station that deals with them
 *  over its keeper's crown while the keeper stands there (the bounty board over its gable), lit while `speak` says a
 *  quest step asks to speak with its keeper or, the Postmaster's, while letters wait; Shape over his while he is here;
 *  each chapter of the lore lying here for them (its gear's `loreHere`) as a book floating over where it lies; and
 *  each of a patrol's dungeon entrances over its door's lintel, once `props` gives its model's
 *  door: `entrances`, the room's word on them, which comes alone too, where the page holds no gear; else its gear's
 *  `dungeons`. */
export function markedHere(
  gear: GearState | null,
  here: Pick<NodeInfo, 'stations' | 'visitorSpots'>,
  floor: (x: number, y: number) => number,
  props: PropTable | null = null,
  speak: (counter: string, ask: () => void) => unknown = () => null,
  entrances: readonly Entrance[] = entrancesOf(gear?.dungeons ?? []),
): Marked[] {
  const waits = (counter: string) => Boolean(speak(counter, () => undefined));
  const marked: Marked[] = [];
  const crown = (x: number, y: number, top = BODY_HEIGHT): Point => [x, y, floor(x, y) + top + OVER_HEAD_M];
  for (const station of here.stations ?? []) {
    const there = offerAt([station], ...station.counter);
    const picture = there ? markOfKind(station.kind) : null;
    const top = station.kind === 'board' ? BOARD_TOP_M : BODY_HEIGHT;
    if (picture) marked.push({ picture, at: crown(...station.keeper, top), lit: keeperLit(gear, station.kind, waits) });
  }
  const shape = shapeSpot(gear?.shape, here.visitorSpots ?? []);
  const own = keeperPicture('shape');
  if (shape && own) marked.push({ picture: own, at: crown(...shape) });
  // A chapter lying in the world is the book itself, floating at a crown's height over where it lies.
  for (const { at } of gear?.loreHere ?? []) marked.push({ picture: LORE_PICTURE, at: crown(...at, LORE_TOP_M) });
  for (const entrance of entrances) {
    const door = props && doorOf(entrance, props);
    if (!door) continue;
    // A mark's width out from the door's face, so it turns clear of the mound round the door.
    const [[x, y], [outX, outY]] = [door.middle, door.out];
    marked.push({ picture: DOOR_PICTURE, at: [x + outX * WIDTH_M, y + outY * WIDTH_M, door.top + OVER_HEAD_M] });
  }
  return marked;
}

/** The glass over `at` (x, y and the ground's height there), standing `up` metres over that ground. */
export const glassAt = (x: number, y: number, ground: number, up: number): Marked => ({
  picture: SEARCH_PICTURE,
  at: [x, y, ground + up + OVER_HEAD_M],
});

/** The marks over the uses the gear and a dungeon tell of that wear none of their own (the owner's "Unmarked ones"):
 *  the glass over each resource node standing for the player of a resource they are not full of, each patrol beacon,
 *  each quest puzzle point not yet lit, and a dungeon's portal once it opens, and the Warrens' hollow wall once it
 *  has given way (never before: nothing marks it); and over a dungeon's way out its door, over its lintel, but in a
 *  passage zone under ground, whose way in is no way out. */
export function glassOver(
  gear: GearState | null,
  floor: (x: number, y: number) => number,
  dungeon: { readonly layout: DungeonLayout; readonly passage?: boolean } | null = null,
  portalOpen = false,
  hollow: { readonly at: readonly [number, number, number]; readonly open: boolean } | null = null,
): Marked[] {
  const nodes = (gear?.nodes ?? []).filter((node) => !gear?.full?.includes(node.resource));
  const marked = [
    ...nodes.map(({ x, y }) => glassAt(x, y, floor(x, y), OVER_NODE_M)),
    ...(gear?.beacons ?? []).map(({ x, y }) => glassAt(x, y, floor(x, y), BEACON_TOP_M)),
    ...puzzlePoints(gear?.quest)
      .filter((point) => !point.lit)
      .map(({ x, y }) => glassAt(x, y, floor(x, y), BODY_HEIGHT)),
  ];
  if (!dungeon || dungeon.passage) return marked;
  const { exitDoor, portal } = dungeon.layout;
  const lintel = (exitDoor.z ?? 0) + exitDoor.height + OVER_HEAD_M;
  marked.push({ picture: DOOR_PICTURE, at: [exitDoor.x, exitDoor.y, lintel] });
  if (portalOpen) marked.push(glassAt(portal.x, portal.y, portal.z ?? 0, portal.height));
  if (hollow?.open) marked.push(glassAt(hollow.at[0], hollow.at[1], hollow.at[2], portal.height));
  return marked;
}
