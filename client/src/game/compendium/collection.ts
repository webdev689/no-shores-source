// What every tab of the Compendium but the Lore and Titles lays, after Destiny's Collections: sections, each a heading
// with how many of its things are found and a grid of icon tiles. A thing found stands bright in its rarity's frame;
// one not found stands dark and dimmed, its shape still shown. Hovered or reached with the keys, a tile shows its card:
// its name, its rarity and kind, whether it is found, and where it comes from; a thing that can be had from here (an
// emblem kept, worn; an Atheric once held, taken back out) is had with a click, or with Enter.
import type { GearAsk, GearItem, GearState } from '../../network/gearMessages.ts';
import type { Cards } from '../../player/cards.ts';
import type { Dress } from '../../player/dressing.ts';
import type { Picture } from '../../player/picture.ts';
import { RARITIES } from '../../player/gear.ts';
import type { Child, Node } from '../../ui/node.ts';
import { cardFrame, cardName, rarityTone } from '../gearCard.ts';
import { INK, focusRing, svgNode, tileLabel, tileNode, words } from '../gearNodes.ts';
import { dither, mix, rgb } from '../../plus/emblemGround.ts';
import { motionReduced } from '../../plus/kit.ts';
import type { PlainContext } from '../menuPage.ts';

/** What a tab draws from: the menu's plain part, the character's gear as last kept (none before any room spoke), and,
 *  while a room holds the player, its asks, the forge's item pictures and the player's dress. */
export interface CompendiumContext extends PlainContext {
  readonly gear: GearState | null;
  readonly ask: ((ask: GearAsk) => void) | null;
  readonly picture: ((item: GearItem) => Picture | null) | null;
  readonly forge: Cards | null;
  readonly dress: Dress | null;
}

/** A thing the Compendium shows: its tile's id, name, rarity (null for none), the kind its card names, whether it is
 *  found, where it comes from, its words, how many are held (a material), whether it is worn, the ask a click makes
 *  (none for none) and what its card calls it (Wear unless said), its icon at a size, and a card of its own in place
 *  of the plain one. */
export interface Entry {
  readonly id: string;
  readonly name: string;
  readonly rarity: number | null;
  readonly kind: string;
  readonly found: boolean;
  readonly source: string;
  readonly words?: string;
  readonly held?: number;
  readonly worn?: boolean;
  readonly ask?: GearAsk | null;
  readonly asking?: string;
  /** What its ask costs, said under where it comes from. */
  readonly price?: string;
  readonly icon: (size: number) => Node;
  readonly card?: () => Node;
  /** Whether its tile leaves out its rarity's pips: a picture filling its tile, its frame alone naming its rarity. */
  readonly bare?: boolean;
  /** Whether its tile stands on a dark ground, its frame alone naming its rarity: a pale picture would be lost on a
   *  bright one (a white fish on a Rare's yellow). */
  readonly dark?: boolean;
  /** Its key in the rules' record of what the character has found (`collected`), where it has one. */
  readonly record?: string;
}

/** A section of a tab: its heading and its things, and whether it holds so few that it stands beside its
 *  neighbours that do too, rather than across the page. */
export interface Section {
  readonly heading: string;
  readonly entries: readonly Entry[];
  readonly beside?: boolean;
}

/** How wide a section standing beside others is, CSS pixels: room for its heading's longest words and three tiles. */
const BESIDE_WIDTH = 360;
/** How tall a section standing beside others keeps its tiles at the least, CSS pixels, by its labels' step: a plain
 *  card's height, so the card beside a tile, its top at the tile's, ends above the headings of the row below. */
const BESIDE_ROOM: readonly number[] = [0, 114, 179];

/** How many of some things are found, and of how many. */
export function countOf(sections: readonly Section[]): { readonly found: number; readonly total: number } {
  const entries = sections.flatMap((section) => section.entries);
  return { found: entries.filter((entry) => entry.found).length, total: entries.length };
}

/** What a card says of a thing not found, on every tab. */
export const NOT_FOUND = 'Not found yet.';
/** A tile, and its icon inside its frame, CSS pixels; smaller on a short screen. */
const TILE = 64;
const TILE_SHORT = 56;
/** A thing not found: a flat dark silhouette, its icon toned to its ground, in a dim rim, with no rarity's colour. */
export const UNFOUND_GROUND = '#1a1d22';
const UNFOUND_RIM = '#2b2f36';
const SILHOUETTE = '#3a3f48';
/** The strip under a held count, so it reads over any icon. */
const COUNT_STRIP = 'rgba(6,7,9,0.82)';
const COUNT_STRIP_PX = 9;
/** The worn corner, as the Appearance screen marks a piece worn. */
const WORN_CORNER = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 12 12"><path d="M0 0H12L0 12Z" fill="${INK.brassLit}"/></svg>`;

/** A tile lifted a pixel while hovered, as Destiny's lift under the pointer; still under reduced motion. */
export const lift = (lit: boolean): Partial<Node> => (lit && !motionReduced() ? { offset: [0, -1] } : {});

/** A found thing's ground, `cells` square: its rarity's hue falling from a lit top row to dark at its foot,
 *  dithered. */
function groundPixels(rarity: number, cells: number): Uint8Array {
  const tone = RARITIES[rarity] ?? RARITIES[0];
  const [top, foot, lit] = [rgb(tone.shade), rgb(INK.well), rgb(tone.colour)];
  const pixels = new Uint8Array(cells * cells * 4);
  for (let y = 0; y < cells; y++)
    for (let x = 0; x < cells; x++) {
      const fall = y / (cells - 1) + (dither(x, y) - 0.5) * 0.14;
      const colour = y === 0 ? mix(lit, top, 0.35) : mix(top, foot, Math.min(1, Math.max(0, fall * 0.85)));
      pixels.set([colour[0], colour[1], colour[2], 255], (y * cells + x) * 4);
    }
  return pixels;
}

/** Each icon node's pictures toned dark and its words dimmed, as a silhouette. */
function silhouette(node: Node): Node {
  return {
    ...node,
    ...(node.picture && { picture: { ...node.picture, tint: SILHOUETTE } }),
    ...(node.text && { text: { ...node.text, colour: SILHOUETTE } }),
    ...(node.children && { children: node.children.map((child) => (child ? silhouette(child) : child)) }),
  };
}

/** A thing's plain card: its name on its rarity's band with its kind, then its words, whether it is found (and how
 *  many are held), where it comes from, and what its ask costs. */
export function entryCard(context: Pick<CompendiumContext, 'sizes' | 'ask'>, entry: Entry): Node {
  const { sizes } = context;
  const rarity = entry.found ? entry.rarity : null;
  const held = entry.held !== undefined ? ` ${entry.held.toLocaleString()} held.` : '';
  const state = entry.worn ? 'Worn.' : entry.found ? `Found.${held}` : NOT_FOUND;
  const line = (said: string, colour: string): Node => ({
    width: 'grow',
    text: { words: said, size: sizes.label, colour },
  });
  return cardFrame(
    sizes,
    rarityTone(rarity),
    [cardName(entry.name, rarity), words(entry.kind, sizes.label, INK.word)],
    [
      entry.words ? line(entry.words, INK.faint) : null,
      line(state, entry.found ? INK.brassLit : INK.faint),
      entry.source ? line(entry.source, INK.word) : null,
      entry.price ? line(entry.price, INK.faint) : null,
    ],
    entry.ask && !entry.worn && context.ask ? [['Click', entry.asking ?? 'Wear']] : [],
  );
}

/** A thing's tile: found, on its rarity's ground under a lit top edge, its frame in its rarity; not found, a dark
 *  silhouette in a dim rim; lit and lifted while hovered or focused, set in brass while worn; a held count on a dark
 *  strip at its foot. A click makes its ask, where the room can be asked. */
export function entryTile(context: CompendiumContext, entry: Entry, size: number, id = entry.id): Node {
  const { ui } = context;
  if (ui.clicked(id) && entry.ask && !entry.worn) context.ask?.(entry.ask);
  context.card(id, () => entry.card?.() ?? entryCard(context, entry));
  const lit = ui.hovered(id) || (ui.focused(id) && ui.keyFocused);
  const state = entry.worn ? 'open' : lit ? 'lit' : 'rest';
  const said = entry.worn ? 'worn' : entry.found ? 'found' : 'not found';
  const count = entry.held !== undefined && entry.held > 0 ? entry.held : null;
  const rarity = entry.found ? entry.rarity : null;
  const cells = size / 4;
  const icon = entry.icon(size - 16);
  const ground: Partial<Node> =
    entry.found && entry.dark
      ? { fill: INK.well, picture: undefined, draw: undefined }
      : entry.found
        ? {
            picture: {
              key: `compendium ground ${rarity ?? 0} ${cells}`,
              source: { pixels: () => groundPixels(rarity ?? 0, cells) },
              pixel: { width: cells, height: cells },
            },
          }
        : {
            fill: UNFOUND_GROUND,
            picture: undefined,
            draw: undefined,
            outline: { width: 1, colour: lit ? INK.stoneHi : UNFOUND_RIM },
          };
  return tileNode(size, rarity, state, [entry.found ? icon : silhouette(icon)], {
    id,
    press: true,
    label: `${tileLabel(entry.name, rarity, entry.kind)}, ${said}`,
    ...ground,
    ...lift(lit),
    marks: [
      // Its rarity's pips at its foot, as the inventory's cells wear them, once found.
      entry.found &&
        !entry.bare &&
        count === null &&
        (entry.rarity ?? 0) > 0 && {
          float: { to: 'parent', anchor: [0, 1], at: [0, 1], x: 4, y: -3, clipped: true },
          children: [words(RARITIES[entry.rarity ?? 0]?.pips ?? '', 1, RARITIES[entry.rarity ?? 0]?.colour)],
        },
      count !== null && {
        width: 'grow',
        height: COUNT_STRIP_PX,
        fill: COUNT_STRIP,
        alignX: 'end',
        alignY: 'center',
        padding: [0, 3],
        float: { to: 'parent', anchor: [0, 1], at: [0, 1], x: 0, y: -2, clipped: true },
        children: [words(count.toLocaleString(), 1, INK.word, { edge: 'shadow' })],
      },
      entry.worn && { ...svgNode('worn corner', WORN_CORNER, 12), float: { to: 'parent', clipped: true } },
      ui.focused(id) && ui.keyFocused && focusRing(size, size),
    ],
  });
}

/** A section's heading as Destiny's: its name in spaced capitals centred on its rule, how many of its things are
 *  found beside it where it counts. */
export function headingNode(said: string, found?: number, total?: number): Node {
  const rule: Node = { width: 'grow', height: 1, fill: 'rgba(163,152,128,0.3)' };
  return {
    width: 'grow',
    gap: 10,
    alignY: 'center',
    padding: [4, 0, 8, 0],
    children: [
      rule,
      // Its words wrap where a phone's narrow page has no room for them on one line.
      words(said.toUpperCase(), 1, INK.word, { tracking: 3, wrap: true, align: 'center' }),
      found !== undefined &&
        total !== undefined &&
        words(`${found}/${total}`, 1, found === total && total > 0 ? INK.brassLit : INK.faint, { tracking: 1 }),
      rule,
    ],
  };
}

/** A tab's sections, each its heading and its tiles wrapped across the page's width. */
export function sectionsNode(context: CompendiumContext, id: string, sections: readonly Section[]): Node {
  const size = context.sizes.short ? TILE_SHORT : TILE;
  const laid = sections.map((section, place): [Section, Node] => {
    const found = section.entries.filter((entry) => entry.found).length;
    return [
      section,
      {
        // Beside each other, at most the room across (a phone's narrow page).
        width: section.beside ? Math.min(BESIDE_WIDTH, context.room.width) : 'grow',
        direction: 'column',
        children: [
          { ...headingNode(section.heading, found, section.entries.length), id: `${id}-heading-${place}` },
          {
            width: 'grow',
            gap: 6,
            wrap: true,
            ...(section.beside && { minHeight: BESIDE_ROOM[context.sizes.label] ?? 0 }),
            children: section.entries.map((entry) => entryTile(context, entry, size)),
          },
        ],
      },
    ];
  });
  // Each run of sections that stand beside each other is one row, wrapped across the page.
  const runs: { readonly beside: boolean; readonly nodes: Node[] }[] = [];
  for (const [section, node] of laid) {
    const last = runs.at(-1);
    if (section.beside && last?.beside) last.nodes.push(node);
    else runs.push({ beside: section.beside === true, nodes: [node] });
  }
  const children: Child[] = runs.map(({ beside, nodes }, place) =>
    beside ? { id: `${id}-beside-${place}`, width: 'grow', gap: 24, wrap: true, children: nodes } : nodes[0],
  );
  return { id, width: 'grow', direction: 'column', gap: 14, children };
}

/** The Recently found column, as Destiny's Collections keep one beside the categories: the things last added to the
 *  character's record, newest first, as small tiles. */
const RECENT_ID = 'compendium-recent';
const RECENT_MOST = 12;
const RECENT_TILE = 48;
const RECENT_ACROSS = 4;
const RECENT_WIDTH = RECENT_ACROSS * RECENT_TILE + (RECENT_ACROSS - 1) * 6;
export function recentNode(context: CompendiumContext, entries: readonly Entry[]): Node {
  return {
    id: RECENT_ID,
    width: RECENT_WIDTH,
    direction: 'column',
    children: [
      headingNode('Recently found'),
      entries.length === 0
        ? { width: 'grow', text: { words: 'Nothing found yet.', size: context.sizes.label, colour: INK.faint } }
        : {
            width: 'grow',
            gap: 6,
            wrap: true,
            children: entries.map((entry) => entryTile(context, entry, RECENT_TILE, `recent-${entry.id}`)),
          },
    ],
  };
}

/** The entries among `sections` the character's record names last, newest first: each found entry's `record` key
 *  found in the record (`collected`, kept in the order found), the latest first. */
export function recentOf(record: readonly string[], sections: readonly Section[]): Entry[] {
  const byRecord = new Map(
    sections.flatMap((section) =>
      section.entries.flatMap((entry) => (entry.record ? [[entry.record, entry] as const] : [])),
    ),
  );
  const recent: Entry[] = [];
  for (let place = record.length - 1; place >= 0 && recent.length < RECENT_MOST; place--) {
    const entry = byRecord.get(record[place] ?? '');
    if (entry?.found && !recent.includes(entry)) recent.push(entry);
  }
  return recent;
}
