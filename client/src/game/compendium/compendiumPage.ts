// The menu's Compendium, drawn by the game, after Destiny 2's Collections and Triumphs: a row of tabs across its top
// sorted by icon (Titles, Lore, Emblems, Atherics, Weapons, Armour, Ship, Cosmetics, Furniture, Fish, Materials):
// each its icon over its name and how many of its things are found of all, the chosen one lit, pressed with the
// pointer, the arrows or the pad as the menu's own tabs are; Destiny's diamond on Lore while a chapter found waits
// unread, and on Titles while a title earned waits unseen. Under it the tab's page: the Titles' seals, the Lore's
// books (`loreTab.ts`), and every other tab's sections of icon tiles (`collection.ts`), the Atherics before the Weapons
// as Destiny 2's Collections keep their exotics first (`athericsTab.ts`); beside the Titles, the Lore and the Armour on
// a wide menu, the things most recently found. Escape steps back a level (a seal, a lore category), then leaves.
import { PHONE } from '../../player/phone.ts';
import type { GearAsk, GearItem, GearState } from '../../network/gearMessages.ts';
import type { Cards } from '../../player/cards.ts';
import type { Dress } from '../../player/dressing.ts';
import type { Picture } from '../../player/picture.ts';
import type { Node } from '../../ui/node.ts';
import type { Interface } from '../../ui/ui.ts';
import { INK, focusRing, svgNode, words } from '../gearNodes.ts';
import { pixelNode } from '../journalIcons.ts';
import type { PlainContext } from '../menuPage.ts';
import {
  type CompendiumContext,
  type Entry,
  type Section,
  countOf,
  recentNode,
  recentOf,
  sectionsNode,
} from './collection.ts';
import { tabIconSvg } from './tabIcons.ts';
import { athericSections } from './athericsTab.ts';
import { cosmeticSections } from './cosmeticsTab.ts';
import { emblemSections } from './emblemsTab.ts';
import { fleetSections } from './fleetTab.ts';
import { fishSections } from './fishTab.ts';
import { furnitureSections } from './furnitureTab.ts';
import { armourSections, weaponSections } from './gearTabs.ts';
import type { Lore } from './lore.ts';
import { NEW_PIXELS, NEW_SVG } from './loreArt.ts';
import { type CompendiumSource, LoreTab } from './loreTab.ts';
import { materialSections } from './materialsTab.ts';
import { TitlesTab, titleUnseen } from './titlesTab.ts';

export type { CompendiumSource } from './loreTab.ts';

/** The tabs, in their order across the top, and each one's name. */
export const COMPENDIUM_TABS = [
  'titles',
  'lore',
  'emblems',
  'atherics',
  'weapons',
  'armour',
  'ship',
  'cosmetics',
  'furniture',
  'fish',
  'materials',
] as const;
export type CompendiumTab = (typeof COMPENDIUM_TABS)[number];
const NAMES: Readonly<Record<CompendiumTab, string>> = {
  titles: 'Titles',
  lore: 'Lore',
  emblems: 'Emblems',
  atherics: 'Atherics',
  weapons: 'Weapons',
  armour: 'Armour',
  ship: 'Ship',
  cosmetics: 'Cosmetics',
  furniture: 'Furniture',
  fish: 'Fish',
  materials: 'Materials',
};
/** Each collection tab's sections. */
const SECTIONS: Readonly<Partial<Record<CompendiumTab, (context: CompendiumContext) => Section[]>>> = {
  emblems: emblemSections,
  atherics: athericSections,
  weapons: weaponSections,
  armour: armourSections,
  ship: fleetSections,
  cosmetics: cosmeticSections,
  furniture: furnitureSections,
  fish: fishSections,
  materials: materialSections,
};

/** A tab's press. */
export const compendiumTabId = (tab: CompendiumTab): string => `compendium-tab-${tab}`;
/** A tab's height, with room inside its frame round the icon, the name and the count; and its icon's side (12 cells
 *  at twice their size). */
const TAB_HEIGHT = 72;
const TAB_ICON = 24;
/** About how wide a 1x letter stands spaced wide, as a tab reckons whether its name fits so. */
const WIDE_LETTER_PX = 9;
/** The tabs whose page stands mostly empty, and so keep the Recently found column beside it on a wide menu; and how
 *  wide the menu must be for it. */
const RECENT_TABS: ReadonlySet<CompendiumTab> = new Set(['titles', 'lore', 'armour']);
const RECENT_FROM = 1100;
/** The collection tabs whose things the Recently found column draws from. */
const RECORDED: readonly CompendiumTab[] = ['atherics', 'weapons', 'armour', 'ship', 'materials'];

/** What the menu gives the Compendium beyond its plain part, while a room holds the player. */
export type CompendiumMore = Partial<{
  readonly ask: (ask: GearAsk) => void;
  readonly picture: (item: GearItem) => Picture | null;
  readonly forge: Cards | null;
  readonly dress: Dress | null;
}>;

/** The Compendium: the tab chosen, the Lore's and the Titles' own steps, and each frame's nodes. */
export class Compendium {
  private tab: CompendiumTab = 'titles';
  private readonly source: CompendiumSource | null;
  private readonly lore: Lore | null;
  private readonly lorePage: LoreTab;
  private readonly titles: TitlesTab;
  /** Where the focus goes once laid: to the tab reached with the arrows. */
  private focusing: string | null = null;
  /** How many asks the room had answered when the page last asked, while it waits for that ask's answer: one click
   *  takes one copy out, however fast the next comes. */
  private waiting: number | null = null;
  /** Each tab's count for the gear it was counted from. */
  private counted: {
    readonly gear: GearState | null;
    readonly counts: Map<CompendiumTab, { readonly found: number; readonly total: number }>;
    recent?: readonly Entry[];
  } = { gear: null, counts: new Map() };

  constructor(source: CompendiumSource | null, lore: Lore | null) {
    [this.source, this.lore] = [source, lore];
    this.lorePage = new LoreTab(source, lore);
    this.titles = new TitlesTab(lore);
  }

  /** The tab shown. */
  get shown(): CompendiumTab {
    return this.tab;
  }

  /** Escape's step back: out of a seal, or a lore category. Answers whether it stepped; at a tab's front it does not,
   *  and the menu closes. */
  back(): boolean {
    if (this.tab === 'titles') return this.titles.back();
    if (this.tab === 'lore') return this.lorePage.back();
    return false;
  }

  /** Leaves every tab at its front and opens at the Titles, as the Compendium is left. */
  reset(): void {
    this.lorePage.reset();
    this.titles.reset();
    [this.tab, this.focusing, this.waiting] = ['titles', null, null];
  }

  /** Whether the menu's Compendium tab wears the diamond: a chapter unread, or a title unseen. */
  marked(): boolean {
    const gear = this.source?.kept() ?? null;
    return (this.lore?.unread(gear?.lore ?? []) ?? false) || titleUnseen({ gear }, this.lore);
  }

  /** Chooses a tab, at its front. */
  private choose(tab: CompendiumTab): void {
    if (tab === this.tab) return;
    this.lorePage.reset();
    this.titles.reset();
    this.tab = tab;
  }

  /** The page: the tabs and the tab chosen. */
  page(plain: PlainContext, more: CompendiumMore = {}): Node {
    const { ui } = plain;
    const gear = this.source?.kept() ?? null;
    if (this.waiting !== null && gear?.answered !== this.waiting) this.waiting = null;
    const asking = more.ask;
    const context: CompendiumContext = {
      ...plain,
      gear,
      ask: asking
        ? (asked: GearAsk) => {
            if (this.waiting !== null) return;
            this.waiting = gear?.answered ?? null;
            asking(asked);
          }
        : null,
      picture: more.picture ?? null,
      forge: more.forge ?? null,
      dress: more.dress ?? null,
    };
    for (const tab of COMPENDIUM_TABS) {
      const id = compendiumTabId(tab);
      if (ui.clicked(id)) this.choose(tab);
      let from: CompendiumTab = tab;
      for (const key of ui.keysOn(id)) {
        const step = key === 'arrowright' ? 1 : -1;
        const next =
          COMPENDIUM_TABS[(COMPENDIUM_TABS.indexOf(from) + step + COMPENDIUM_TABS.length) % COMPENDIUM_TABS.length];
        if (!next) continue;
        this.choose(next);
        [from, this.focusing] = [next, compendiumTabId(next)];
      }
    }
    const sections = SECTIONS[this.tab]?.(context) ?? null;
    const body =
      this.tab === 'titles'
        ? this.titles.page(context)
        : this.tab === 'lore'
          ? this.lorePage.page(plain)
          : sectionsNode(context, `compendium-${this.tab}`, sections ?? []);
    // A page standing mostly empty keeps Destiny's Recently found beside it, where the menu is wide.
    const front = this.tab === 'titles' ? this.titles.open === null : this.tab !== 'lore' || this.lorePage.atFront;
    const recent =
      RECENT_TABS.has(this.tab) && front && context.room.width >= RECENT_FROM
        ? recentNode(context, this.recent(context))
        : null;
    const built: Node = {
      id: 'compendium',
      width: 'grow',
      direction: 'column',
      gap: 14,
      children: [
        this.tabs(ui, context),
        recent ? { width: 'grow', gap: 24, children: [{ width: 'grow', children: [body] }, recent] } : body,
      ],
    };
    if (this.focusing && ui.boxOf(this.focusing)) [this.focusing] = [null, ui.focusOn(this.focusing)];
    return built;
  }

  /** How many of a tab's things are found, of all: counted again only as the gear changes, every tab's sections being
   *  too much to build each frame for the row's numbers. */
  private count(tab: CompendiumTab, context: CompendiumContext): { readonly found: number; readonly total: number } {
    if (this.counted.gear !== context.gear) this.counted = { gear: context.gear, counts: new Map() };
    const known = this.counted.counts.get(tab);
    if (known) return known;
    const counted = this.countAfresh(tab, context);
    this.counted.counts.set(tab, counted);
    return counted;
  }

  /** The things last added to the character's record, newest first: found again only as the gear changes. */
  private recent(context: CompendiumContext): readonly Entry[] {
    if (this.counted.gear !== context.gear) this.counted = { gear: context.gear, counts: new Map() };
    this.counted.recent ??= recentOf(
      context.gear?.collected ?? [],
      RECORDED.flatMap((tab) => SECTIONS[tab]?.(context) ?? []),
    );
    return this.counted.recent;
  }

  private countAfresh(
    tab: CompendiumTab,
    context: CompendiumContext,
  ): { readonly found: number; readonly total: number } {
    if (tab === 'titles') return this.titles.count(context);
    if (tab === 'lore') {
      const shelf = this.lore?.shelf(context.gear?.lore ?? []) ?? [];
      return shelf.reduce(
        (sum, category) => ({ found: sum.found + category.found, total: sum.total + category.total }),
        { found: 0, total: 0 },
      );
    }
    return countOf(SECTIONS[tab]?.(context) ?? []);
  }

  /** The row of tabs, sorted by icon as Destiny's are: each its icon over its name in small spaced capitals and its
   *  count found, the chosen one lit and underlined in brass. */
  private tabs(ui: Interface, context: CompendiumContext): Node {
    const across = context.room.width;
    // On a phone as many across as fit at the least tile that keeps every name 8 px from its sides, the room left
    // shared out among them; elsewhere all in one row where it holds them.
    const names = COMPENDIUM_TABS.map((tab) => ui.renderer.measure(NAMES[tab].toUpperCase(), 1));
    const least = PHONE.on ? Math.max(72, Math.ceil(Math.max(...names)) + 16) : 72;
    const fit = Math.max(1, Math.floor((across + 6) / (least + 6)));
    const many = PHONE.on ? Math.min(COMPENDIUM_TABS.length, fit) : COMPENDIUM_TABS.length;
    const each = Math.max(least, Math.floor((across - 6 * (many - 1)) / many));
    return {
      id: 'compendium-tabs',
      width: 'grow',
      gap: 6,
      wrap: true,
      children: COMPENDIUM_TABS.map((tab): Node => {
        const id = compendiumTabId(tab);
        const chosen = tab === this.tab;
        const { found, total } = this.count(tab, context);
        const marked =
          tab === 'lore'
            ? (this.lore?.unread(context.gear?.lore ?? []) ?? false)
            : tab === 'titles' && titleUnseen(context, this.lore);
        const lit = chosen || ui.hovered(id);
        return {
          id,
          press: true,
          role: chosen ? 'primary' : 'button',
          label: `${NAMES[tab]}: ${found} of ${total} found${marked ? ', new' : ''}`,
          keys: ['ArrowLeft', 'ArrowRight'],
          width: each,
          height: TAB_HEIGHT,
          direction: 'column',
          alignX: 'center',
          alignY: 'center',
          padding: [8, 4, 10, 4],
          gap: 3,
          children: [
            {
              id: `${id}-icon`,
              opacity: lit ? 1 : 0.7,
              children: [svgNode(`compendium tab ${tab}`, tabIconSvg(tab), TAB_ICON)],
            },
            // Spaced wide where the tab holds it so, else closer, so a long name never runs past its tab.
            words(NAMES[tab].toUpperCase(), 1, lit ? INK.brassLit : INK.word, {
              tracking: NAMES[tab].length * WIDE_LETTER_PX + 12 <= each ? 3 : 1,
            }),
            words(`${found}/${total}`, 1, found === total && total > 0 ? INK.brassLit : INK.faint),
            chosen && {
              width: 'grow',
              height: 2,
              fill: INK.brassLit,
              float: { to: 'parent', anchor: [0, 1], at: [0, 1], x: 0, y: -2 },
            },
            marked && {
              float: { to: 'parent', anchor: [1, 0], at: [1, 0], x: -6, y: 6 },
              children: [pixelNode('lore new', NEW_SVG, NEW_PIXELS, 10)],
            },
            ui.focused(id) && ui.keyFocused && focusRing(each, TAB_HEIGHT),
          ],
        };
      }),
    };
  }
}
