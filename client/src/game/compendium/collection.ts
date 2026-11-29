// What every tab of the Compendium but the Lore and Titles lays, after Destiny's Collections: sections, each a heading
// with how many of its things are found and a grid of icon tiles. A thing found stands bright in its rarity's frame;
// one not found stands dark and dimmed, its shape still shown. Hovered or reached with the keys, a tile shows its card:
// its name, its rarity and kind, whether it is found, and where it comes from; a thing that can be worn from here
// (an emblem kept) is worn with a click, or with Enter.
import type { GearAsk, GearItem, GearState } from '../../network/gearMessages.ts';
import type { Cards } from '../../player/cards.ts';
import type { Dress } from '../../player/dressing.ts';
import type { Picture } from '../../player/picture.ts';
import { RARITIES } from '../../player/gear.ts';
import type { Child, Node } from '../../ui/node.ts';
import { cardFrame, cardName, rarityTone } from '../gearCard.ts';
import { INK, focusRing, label, svgNode, tileLabel, tileNode, words } from '../gearNodes.ts';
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
 *  (none for none), its icon at a size, and a card of its own in place of the plain one. */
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
  readonly wear?: GearAsk | null;
  readonly icon: (size: number) => Node;
  readonly card?: () => Node;
  /** Whether its tile leaves out its rarity's pips: a picture filling its tile, its frame alone naming its rarity. */
  readonly bare?: boolean;
}

/** A section of a tab: its heading and its things. */
export interface Section {
  readonly heading: string;
  readonly entries: readonly Entry[];
}

/** How many of some things are found, and of how many. */
export function countOf(sections: readonly Section[]): { readonly found: number; readonly total: number } {
  const entries = sections.flatMap((section) => section.entries);
  return { found: entries.filter((entry) => entry.found).length, total: entries.length };
}

/** A tile, and its icon inside its frame, CSS pixels; smaller on a short screen. */
const TILE = 64;
const TILE_SHORT = 56;
/** How a thing not found stands: its tile dimmed, its icon darkened under a shade. */
export const UNFOUND_FADE = 0.55;
const UNFOUND_SHADE = 'rgba(4,5,8,0.55)';
/** The worn corner, as the Appearance screen marks a piece worn. */
const WORN_CORNER = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 12 12"><path d="M0 0H12L0 12Z" fill="${INK.brassLit}"/></svg>`;

/** A thing's plain card: its name on its rarity's band with its kind, then its words, whether it is found (and how
 *  many are held), and where it comes from. */
export function entryCard(context: Pick<CompendiumContext, 'sizes' | 'ask'>, entry: Entry): Node {
  const { sizes } = context;
  const rarity = entry.found ? entry.rarity : null;
  const held = entry.held !== undefined ? ` ${entry.held.toLocaleString()} held.` : '';
  const state = entry.worn ? 'Worn.' : entry.found ? `Found.${held}` : 'Not found yet.';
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
      line(entry.source, INK.word),
    ],
    entry.wear && !entry.worn && context.ask ? [['Click', 'Wear']] : [],
  );
}

/** A thing's tile: lit while hovered or focused, set in brass while worn, dark and dimmed while not found; a click
 *  makes its ask. */
export function entryTile(context: CompendiumContext, entry: Entry, size: number): Node {
  const { ui } = context;
  const { id } = entry;
  if (ui.clicked(id) && entry.wear && !entry.worn) context.ask?.(entry.wear);
  context.card(id, () => entry.card?.() ?? entryCard(context, entry));
  const lit = ui.hovered(id) || (ui.focused(id) && ui.keyFocused);
  const state = entry.worn ? 'open' : lit ? 'lit' : 'rest';
  const said = entry.worn ? 'worn' : entry.found ? 'found' : 'not found';
  const count = entry.held !== undefined && entry.held > 0 ? entry.held : null;
  return tileNode(size, entry.found ? entry.rarity : null, state, [entry.icon(size - 16)], {
    id,
    press: true,
    label: `${tileLabel(entry.name, entry.found ? entry.rarity : null, entry.kind)}, ${said}`,
    faded: entry.found ? 1 : UNFOUND_FADE,
    marks: [
      !entry.found && { width: 'grow', height: 'grow', float: { to: 'parent', clipped: true }, fill: UNFOUND_SHADE },
      // Its rarity's pips at its foot, as the inventory's cells wear them, found or not, so a kind at each rarity reads
      // apart.
      !entry.bare &&
        (entry.rarity ?? 0) > 0 && {
          float: { to: 'parent', anchor: [0, 1], at: [0, 1], x: 4, y: -3, clipped: true },
          children: [words(RARITIES[entry.rarity ?? 0]?.pips ?? '', 1, RARITIES[entry.rarity ?? 0]?.colour)],
        },
      count !== null && {
        float: { to: 'parent', anchor: [1, 1], at: [1, 1], x: -4, y: -3, clipped: true },
        children: [words(count.toLocaleString(), 1, INK.word, { edge: 'shadow' })],
      },
      entry.worn && { ...svgNode('worn corner', WORN_CORNER, 12), float: { to: 'parent', clipped: true } },
      ui.focused(id) && ui.keyFocused && focusRing(size, size),
    ],
  });
}

/** A section's heading over its rule, with how many of its things are found at its end. */
export function headingNode(said: string, found: number, total: number): Node {
  return {
    width: 'grow',
    direction: 'column',
    gap: 4,
    padding: [4, 0, 8, 0],
    children: [
      {
        width: 'grow',
        gap: 12,
        children: [
          { width: 'grow', children: [label(said, 1)] },
          label(`${found} of ${total}`, 1, found === total && total > 0 ? INK.brassLit : INK.faint),
        ],
      },
      { width: 'grow', height: 1, fill: 'rgba(163,152,128,0.26)' },
    ],
  };
}

/** A tab's sections, each its heading and its tiles wrapped across the page's width. */
export function sectionsNode(context: CompendiumContext, id: string, sections: readonly Section[]): Node {
  const size = context.sizes.short ? TILE_SHORT : TILE;
  const children: Child[] = sections.map((section) => {
    const found = section.entries.filter((entry) => entry.found).length;
    return {
      width: 'grow',
      direction: 'column',
      children: [
        headingNode(section.heading, found, section.entries.length),
        {
          width: 'grow',
          gap: 6,
          wrap: true,
          children: section.entries.map((entry) => entryTile(context, entry, size)),
        },
      ],
    };
  });
  return { id, width: 'grow', direction: 'column', gap: 14, children };
}
