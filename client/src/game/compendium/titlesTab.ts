// The Compendium's Titles, after Destiny 2's Triumphs: the seals in a grid, each a tile of Lore's size holding its seal
// as a shield (gold on its ground once earned, gunmetal on grey before, glinting now and then once earned), its name,
// how many of its triumphs are done over a thin line, and once earned its title in its band, with a mark while it is
// worn. A seal opened is its page, as Destiny's: the shield large at the left with its name and words, the title's
// progress bar holding the title's name, and once earned a press to wear the title or take it off (only where the room
// can be asked); at the right its triumphs as cards of one height in two even columns, each its icon, name, words and
// progress bar, or a tick on a lit ground once done. A title earned and not yet seen wears Destiny's diamond, at the
// top of its seal, until its page is opened, kept in this browser as the lore's chapters read are (`lore.ts`).
import { ASKS } from '../../network/gearMessages.ts';
import { motionReduced } from '../../plus/kit.ts';
import { sealNode, titleBand } from '../../ui/titleBand.ts';
import { type Title, TITLES, progressOf, titleInk } from '../../plus/titles.ts';
import type { Child, Node } from '../../ui/node.ts';
import { FOCUS, INK, focusRing, label, pressNode, svgNode, words } from '../gearNodes.ts';
import { pixelNode } from '../journalIcons.ts';
import type { Lore } from './lore.ts';
import { NEW_PIXELS, NEW_SVG } from './loreArt.ts';
import { LORE_TILE } from './loreTab.ts';
import { type CompendiumContext, lift } from './collection.ts';

/** The presses' ids. */
export const sealId = (id: string): string => `seal-${id}`;
export const SEAL_BACK = 'seal-back';
export const TITLE_WEAR = 'title-wear';
/** A title's key among what the browser keeps seen, beside the lore's chapters read. */
export const seenKey = (title: Title): string => `title:${title.id}`;

/** A shield's scale on its tile, and on its page (narrow and wide); a triumph card's height and the gap between
 *  cards, CSS pixels. */
const TILE_SCALE = 2;
const PAGE_SCALE = { narrow: 3, wide: 4 } as const;
const CARD_HEIGHT = 76;
const CARD_GAP = 10;
/** The page's left column, CSS pixels. */
const LEFT = 300;
/** A tick, as a triumph done shows it. */
const TICK = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 12 12" shape-rendering="crispEdges"><path fill="${INK.brassLit}" d="M10 2h2v2h-1v1h-1v1H9v1H8v1H7v1H6v1H5v1H3V9H2V8H1V7H0V5h2v1h1v1h1v1h1V7h1V6h1V5h1V4h1V3h1z"/></svg>`;
/** A triumph's icon: a small diamond in its seal's accent, filled once done. */
const triumphIcon = (colour: string, done: boolean): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 6 6" shape-rendering="crispEdges"><path fill="${colour}" d="M2 0h2v1h1v1h1v2H5v1H4v1H2V5H1V4H0V2h1V1h1z"/>${done ? '' : '<path fill="#0b0c0f" d="M2 1h2v1h1v2H4v1H2V4H1V2h1z"/>'}</svg>`;

/** Whether the character has earned a title, by its number. */
const earned = (context: CompendiumContext, number: number): boolean => context.gear?.titles?.includes(number) ?? false;

/** A bar of a share in the seal's accent: its track and its share, with words standing over it. */
function barNode(share: number, colour: string, height: number, over: readonly Child[] = []): Node {
  return {
    width: 'grow',
    height,
    fill: 'rgba(6,7,9,0.85)',
    outline: { width: 1, colour: 'rgba(163,152,128,0.35)' },
    alignY: 'center',
    padding: [0, 10],
    children: [
      share > 0 && {
        width: `${Math.round(Math.min(1, share) * 1000) / 10}%`,
        height: 'grow',
        fill: colour,
        opacity: 0.55,
        float: { to: 'parent', clipped: true },
      },
      ...over,
    ],
  };
}

/** Destiny's new diamond at the top middle of the seal it marks, pulsing between two frames (still under reduced
 *  motion). */
const newMark = (): Node => {
  const bright = motionReduced() || Math.floor(performance.now() / 500) % 2 === 0;
  return {
    float: { to: 'parent', anchor: [0.5, 0], at: [0.5, 0], y: 4 },
    opacity: bright ? 1 : 0.6,
    children: [pixelNode('lore new', NEW_SVG, NEW_PIXELS, 10)],
  };
};

/** Whether a title earned waits unseen. */
export function titleUnseen(context: Pick<CompendiumContext, 'gear'>, lore: Lore | null): boolean {
  return (context.gear?.titles ?? []).some((number) => {
    const title = TITLES[number];
    // With nowhere to keep what is seen, nothing waits unseen, as the lore marks nothing unread without it.
    return title !== undefined && !(lore?.isRead(seenKey(title)) ?? true);
  });
}

/** The Titles tab: the seals, or the seal open. */
export class TitlesTab {
  /** The seal open, by its title's id; none on the seals. */
  open: string | null = null;
  /** Where the focus goes once laid: into a seal as it opens, back to its tile as it closes. */
  private focusing: string | null = null;
  private readonly lore: Lore | null;

  constructor(lore: Lore | null) {
    this.lore = lore;
  }

  /** Escape's step back: from a seal to the seals. Answers whether it stepped. */
  back(): boolean {
    if (this.open === null) return false;
    [this.focusing, this.open] = [sealId(this.open), null];
    return true;
  }

  /** Leaves a seal for the seals, as the Compendium is left or another tab chosen. */
  reset(): void {
    [this.open, this.focusing] = [null, null];
  }

  /** How many titles are earned, of all. */
  count(context: CompendiumContext): { readonly found: number; readonly total: number } {
    return { found: TITLES.filter((unused, number) => earned(context, number)).length, total: TITLES.length };
  }

  page(context: CompendiumContext): Node {
    const { ui } = context;
    // A seal opens with the focus on its Wear press where there is one, so Enter wears it as its keycap says; else on
    // the way back.
    TITLES.forEach((title, number) => {
      if (ui.clicked(sealId(title.id)))
        [this.open, this.focusing] = [title.id, earned(context, number) && context.ask ? TITLE_WEAR : SEAL_BACK];
    });
    if (ui.clicked(SEAL_BACK)) this.back();
    const number = TITLES.findIndex((title) => title.id === this.open);
    const title = TITLES[number];
    const page = title ? this.seal(context, title, number) : this.seals(context);
    if (this.focusing && ui.boxOf(this.focusing)) [this.focusing] = [null, ui.focusOn(this.focusing)];
    return page;
  }

  /** The seals, in a grid of Lore's tiles. */
  private seals(context: CompendiumContext): Node {
    const { ui, sizes } = context;
    const worn = context.gear?.title;
    const [width, height] = sizes.name > 1 ? LORE_TILE.wide : LORE_TILE.narrow;
    const tiles = TITLES.map((title, number): Node => {
      const id = sealId(title.id);
      const progress = progressOf(number, context.gear?.triumphs);
      const done = progress.filter((each) => each.done).length;
      const has = earned(context, number);
      const fresh = has && !(this.lore?.isRead(seenKey(title)) ?? true);
      const lit = ui.hovered(id) || (ui.focused(id) && ui.keyFocused);
      return {
        id,
        press: true,
        role: 'tile',
        label: `${title.seal}: ${done} of ${progress.length} triumphs${has ? `, ${title.title} earned` : ''}${worn === number ? ', worn' : ''}${fresh ? ', new' : ''}`,
        width,
        height,
        direction: 'column',
        alignX: 'center',
        gap: 6,
        padding: [14, 12, 10, 12],
        fill: lit ? INK.wellLit : INK.well,
        outline: { width: has ? 2 : 1, colour: has ? titleInk(title) : lit ? INK.brass : INK.stoneLo },
        ...lift(lit),
        children: [
          sealNode(title, has, TILE_SCALE),
          { width: 'grow', alignX: 'center', children: [words(title.seal, 1, INK.word, { ellipsis: true })] },
          {
            width: 'grow',
            gap: 6,
            alignY: 'center',
            children: [
              barNode(done / Math.max(1, progress.length), titleInk(title), 3),
              words(`${done}/${progress.length}`, 1, done === progress.length ? INK.brassLit : INK.faint),
            ],
          },
          { height: 'grow' },
          has ? titleBand(number, 1) : words('Not yet earned', 1, INK.faint),
          worn === number && {
            float: { to: 'parent', anchor: [1, 0], at: [1, 0], x: -6, y: 6 },
            children: [label('Worn', 1, INK.brassLit)],
          },
          fresh && newMark(),
          ui.focused(id) && ui.keyFocused && focusRing(width, height),
        ],
      };
    });
    return { id: 'titles', width: 'grow', gap: 12, wrap: true, children: tiles };
  }

  /** A seal's page: the seal and its title at the left, its triumphs at the right. */
  private seal(context: CompendiumContext, title: Title, number: number): Node {
    const { ui, sizes, room } = context;
    // Seen as its page shows: its diamond goes.
    if (earned(context, number)) this.lore?.markRead(seenKey(title));
    const has = earned(context, number);
    const worn = context.gear?.title === number;
    // Worn or taken off only where the room can be asked: with none, no press is offered.
    const wearable = has && context.ask !== null;
    if (wearable && ui.clicked(TITLE_WEAR)) context.ask?.({ kind: ASKS.wearTitle, item: worn ? 0 : number + 1 });
    const progress = progressOf(number, context.gear?.triumphs);
    const done = progress.filter((each) => each.done).length;
    const narrow = room.width < 860;
    const fill = titleInk(title);
    const left: Node = {
      width: narrow ? 'grow' : LEFT,
      direction: 'column',
      alignX: 'center',
      gap: 10,
      children: [
        {
          id: SEAL_BACK,
          press: true,
          role: 'button',
          label: 'Back to the titles',
          padding: [2, 10],
          ...(ui.focused(SEAL_BACK) && ui.keyFocused ? { outline: { width: 2, colour: FOCUS } } : {}),
          children: [words('‹ TITLES', 1, INK.faint, { tracking: 2 })],
        },
        sealNode(title, has, narrow ? PAGE_SCALE.narrow : PAGE_SCALE.wide),
        words(title.seal.toUpperCase(), 2, INK.word, { tracking: 3 }),
        { width: 'grow', text: { words: title.words, size: sizes.label, colour: INK.faint, align: 'center' } },
        // Destiny's words over the bar: what it is, and how far.
        {
          width: 'grow',
          children: [
            { width: 'grow', children: [label('Title progress', 1)] },
            label(`${done}/${progress.length}`, 1, done === progress.length ? INK.brassLit : INK.faint),
          ],
        },
        {
          id: 'title-progress',
          width: 'grow',
          label: `${title.title}: ${done} of ${progress.length} triumphs`,
          children: [
            {
              width: 'grow',
              direction: 'column',
              children: [
                // A lit line along its top, as Destiny's bar wears one.
                { width: 'grow', height: 1, fill },
                barNode(done / Math.max(1, progress.length), title.art.accent, 32, [
                  words(title.title.toUpperCase(), 1, has ? '#f2efe6' : INK.faint, {
                    tracking: 3,
                    edge: 'shadow',
                    edgeColour: '#000',
                  }),
                ]),
              ],
            },
          ],
        },
        wearable
          ? pressNode(
              TITLE_WEAR,
              worn ? 'Take off the title' : 'Wear the title',
              worn ? 'button' : 'primary',
              'Enter',
              1,
            )
          : !has && words('Complete every triumph to earn the title.', 1, INK.faint),
      ],
    };
    // Two even columns of fixed width, so a card done and one along stand the same.
    const across = Math.max(240, (narrow ? room.width : room.width - LEFT - 24) - 4);
    const column = Math.floor((across - CARD_GAP) / 2);
    const cards = progress.map(({ triumph, count, done: complete }): Node => ({
      role: 'panel',
      label: `${triumph.name}: ${triumph.words} ${complete ? 'Done' : `${count} of ${triumph.target}`}`,
      width: column,
      height: CARD_HEIGHT,
      direction: 'column',
      gap: 6,
      padding: [8, 10],
      ...(complete && { fill: INK.wellLit }),
      outline: { width: 1, colour: complete ? title.art.accent : INK.stoneLo },
      children: [
        {
          width: 'grow',
          gap: 6,
          alignY: 'center',
          children: [
            svgNode(`triumph icon ${title.id} ${complete}`, triumphIcon(titleInk(title), complete), 12),
            {
              width: 'grow',
              children: [words(triumph.name, 1, complete ? INK.brassLit : INK.word, { ellipsis: true })],
            },
            complete && svgNode('triumph tick', TICK, 12),
          ],
        },
        {
          width: 'grow',
          height: 'grow',
          clip: true,
          text: { words: triumph.words, size: sizes.label, colour: INK.faint },
        },
        !complete &&
          barNode(count / triumph.target, title.art.accent, 12, [
            { width: 'grow' },
            words(`${count.toLocaleString()}/${triumph.target.toLocaleString()}`, 1, INK.word, { edge: 'shadow' }),
          ]),
      ],
    }));
    const rows: Child[] = [];
    for (let first = 0; first < cards.length; first += 2)
      rows.push({ gap: CARD_GAP, children: cards.slice(first, first + 2) });
    return {
      id: 'seal-page',
      width: 'grow',
      direction: narrow ? 'column' : 'row',
      alignY: 'center',
      gap: 24,
      children: [left, { id: 'seal-triumphs', direction: 'column', gap: CARD_GAP, children: rows }],
    };
  }
}
