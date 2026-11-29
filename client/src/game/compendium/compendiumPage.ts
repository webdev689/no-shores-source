// The menu's Compendium, drawn by the game, after Destiny 2's Collections and Triumphs: a row of tabs across its top
// (Titles, Lore, Emblems, Weapons, Armour, Ship, Cosmetics, Materials), each with how many of its things are found of
// all, the chosen one lit, pressed with the pointer, the arrows or the pad as the menu's own tabs are; Destiny's
// diamond on Lore while a chapter found waits unread, and on Titles while a title earned waits unseen. Under it the
// tab's page: the Titles' seals (`titlesTab.ts`), the Lore's books as they were (`loreTab.ts`), and every other tab's
// sections of icon tiles (`collection.ts`). Escape steps back a level (a seal, a lore category), then leaves.
import type { GearAsk, GearItem } from '../../network/gearMessages.ts';
import type { Cards } from '../../player/cards.ts';
import type { Dress } from '../../player/dressing.ts';
import type { Picture } from '../../player/picture.ts';
import type { Node } from '../../ui/node.ts';
import type { Interface } from '../../ui/ui.ts';
import { INK, focusRing, words } from '../gearNodes.ts';
import { pixelNode } from '../journalIcons.ts';
import type { PlainContext } from '../menuPage.ts';
import { type CompendiumContext, type Section, countOf, sectionsNode } from './collection.ts';
import { cosmeticSections } from './cosmeticsTab.ts';
import { emblemSections } from './emblemsTab.ts';
import { fleetSections } from './fleetTab.ts';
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
  'weapons',
  'armour',
  'ship',
  'cosmetics',
  'materials',
] as const;
export type CompendiumTab = (typeof COMPENDIUM_TABS)[number];
const NAMES: Readonly<Record<CompendiumTab, string>> = {
  titles: 'Titles',
  lore: 'Lore',
  emblems: 'Emblems',
  weapons: 'Weapons',
  armour: 'Armour',
  ship: 'Ship',
  cosmetics: 'Cosmetics',
  materials: 'Materials',
};
/** Each collection tab's sections. */
const SECTIONS: Readonly<Partial<Record<CompendiumTab, (context: CompendiumContext) => Section[]>>> = {
  emblems: emblemSections,
  weapons: weaponSections,
  armour: armourSections,
  ship: fleetSections,
  cosmetics: cosmeticSections,
  materials: materialSections,
};

/** A tab's press. */
export const compendiumTabId = (tab: CompendiumTab): string => `compendium-tab-${tab}`;
/** A tab's height. */
const TAB_HEIGHT = 44;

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
    this.titles.open = null;
    [this.tab, this.focusing] = ['titles', null];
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
    this.titles.open = null;
    this.tab = tab;
  }

  /** The page: the tabs and the tab chosen. */
  page(plain: PlainContext, more: CompendiumMore = {}): Node {
    const { ui } = plain;
    const context: CompendiumContext = {
      ...plain,
      gear: this.source?.kept() ?? null,
      ask: more.ask ?? null,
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
    const built: Node = {
      id: 'compendium',
      width: 'grow',
      direction: 'column',
      gap: 14,
      children: [this.tabs(ui, context), body],
    };
    if (this.focusing && ui.boxOf(this.focusing)) [this.focusing] = [null, ui.focusOn(this.focusing)];
    return built;
  }

  /** How many of a tab's things are found, of all. */
  private count(tab: CompendiumTab, context: CompendiumContext): { readonly found: number; readonly total: number } {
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

  /** The row of tabs: each its name and its count found, the chosen one lit and underlined in brass. */
  private tabs(ui: Interface, context: CompendiumContext): Node {
    const across = context.room.width;
    const each = Math.max(72, Math.floor((across - 6 * (COMPENDIUM_TABS.length - 1)) / COMPENDIUM_TABS.length));
    const size = each >= 128 ? 2 : 1;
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
          gap: 2,
          children: [
            words(NAMES[tab].toUpperCase(), size, lit ? INK.brassLit : INK.word, { tracking: 2 }),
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
