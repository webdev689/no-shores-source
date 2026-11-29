// The Compendium's Titles, after Destiny 2's Triumphs: the seals as large tiles, each its seal drawn large, its name,
// how many of its triumphs are done, and once earned its title, with a mark while it is worn. A seal opened is its
// page, as Destiny's: the seal large at the left with its name and words, the title's progress bar holding the title's
// name, and once earned a press to wear the title or take it off; at the right its triumphs as cards in two columns,
// each its name, words and progress bar, or a tick once done. A title earned and not yet seen wears Destiny's diamond
// until its page is opened, kept in this browser as the lore's chapters read are (`lore.ts`).
import { ASKS } from '../../network/gearMessages.ts';
import { type Title, TITLES, progressOf, sealEmblem, titleInk } from '../../plus/titles.ts';
import type { Child, Node } from '../../ui/node.ts';
import { FOCUS, INK, emblemNode, focusRing, label, pressNode, svgNode, words } from '../gearNodes.ts';
import { pixelNode } from '../journalIcons.ts';
import type { Lore } from './lore.ts';
import { NEW_PIXELS, NEW_SVG } from './loreArt.ts';
import type { CompendiumContext } from './collection.ts';

/** The presses' ids. */
export const sealId = (id: string): string => `seal-${id}`;
export const SEAL_BACK = 'seal-back';
export const TITLE_WEAR = 'title-wear';
/** A title's key among what the browser keeps seen, beside the lore's chapters read. */
export const seenKey = (title: Title): string => `title:${title.id}`;

/** A seal's tile, its seal's picture on it, and the seal on its page, CSS pixels. */
const SEAL_TILE = { width: 208, height: 264 } as const;
const SEAL_ART = 112;
const SEAL_BIG = 192;
/** A tick, as a triumph done shows it. */
const TICK = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 12 12" shape-rendering="crispEdges"><path fill="${INK.brassLit}" d="M10 2h2v2h-1v1h-1v1H9v1H8v1H7v1H6v1H5v1H3V9H2V8H1V7H0V5h2v1h1v1h1v1h1V7h1V6h1V5h1V4h1V3h1z"/></svg>`;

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

/** Destiny's new diamond at the top right of what it marks. */
const newMark = (): Node => ({
  float: { to: 'parent', anchor: [1, 0], at: [1, 0], x: -6, y: 6 },
  children: [pixelNode('lore new', NEW_SVG, NEW_PIXELS, 10)],
});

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
    // A seal opens with the focus on its Wear press once earned, so Enter wears it as its keycap says; else on the way
    // back.
    TITLES.forEach((title, number) => {
      if (ui.clicked(sealId(title.id)))
        [this.open, this.focusing] = [title.id, earned(context, number) ? TITLE_WEAR : SEAL_BACK];
    });
    if (ui.clicked(SEAL_BACK)) this.back();
    const number = TITLES.findIndex((title) => title.id === this.open);
    const title = TITLES[number];
    const page = title ? this.seal(context, title, number) : this.seals(context);
    if (this.focusing && ui.boxOf(this.focusing)) [this.focusing] = [null, ui.focusOn(this.focusing)];
    return page;
  }

  /** The seals, each a large tile. */
  private seals(context: CompendiumContext): Node {
    const { ui } = context;
    const worn = context.gear?.title;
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
        width: SEAL_TILE.width,
        height: SEAL_TILE.height,
        direction: 'column',
        alignX: 'center',
        gap: 8,
        padding: [16, 12, 12, 12],
        fill: lit ? INK.wellLit : INK.well,
        outline: { width: has ? 2 : 1, colour: has ? title.art.accent : lit ? INK.brass : INK.stoneLo },
        children: [
          {
            opacity: has || done > 0 ? 1 : 0.6,
            children: [emblemNode(sealEmblem(title), 'sign', 24, SEAL_ART, SEAL_ART)],
          },
          // Its name whole, on two lines where it takes them.
          { width: 'grow', text: { words: title.seal, size: 2, colour: INK.word, align: 'center' } },
          words(`${done}/${progress.length}`, 1, done === progress.length ? INK.brassLit : INK.faint),
          barNode(done / Math.max(1, progress.length), title.art.accent, 4),
          { height: 'grow' },
          has
            ? words(title.title.toUpperCase(), 1, titleInk(title), { tracking: 2 })
            : words('Title not yet earned', 1, INK.faint),
          worn === number && label('Worn', 1, INK.brassLit),
          fresh && newMark(),
          ui.focused(id) && ui.keyFocused && focusRing(SEAL_TILE.width, SEAL_TILE.height),
        ],
      };
    });
    return { id: 'titles', width: 'grow', gap: 14, wrap: true, children: tiles };
  }

  /** A seal's page: the seal and its title at the left, its triumphs at the right. */
  private seal(context: CompendiumContext, title: Title, number: number): Node {
    const { ui, sizes, room } = context;
    // Seen as its page shows: its diamond goes.
    if (earned(context, number)) this.lore?.markRead(seenKey(title));
    const has = earned(context, number);
    const worn = context.gear?.title === number;
    if (has && context.ask && ui.clicked(TITLE_WEAR))
      context.ask({ kind: ASKS.wearTitle, item: worn ? 0 : number + 1 });
    const progress = progressOf(number, context.gear?.triumphs);
    const done = progress.filter((each) => each.done).length;
    const narrow = room.width < 860;
    const left: Node = {
      width: narrow ? 'grow' : 300,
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
        emblemNode(sealEmblem(title), 'sign', 24, narrow ? SEAL_ART : SEAL_BIG, narrow ? SEAL_ART : SEAL_BIG),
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
            barNode(done / Math.max(1, progress.length), title.art.accent, 30, [
              words(title.title.toUpperCase(), 1, has ? INK.word : INK.faint, { tracking: 3, edge: 'shadow' }),
            ]),
          ],
        },
        has
          ? pressNode(
              TITLE_WEAR,
              worn ? 'Take off the title' : 'Wear the title',
              worn ? 'button' : 'primary',
              'Enter',
              1,
            )
          : words('Complete every triumph to earn the title.', 1, INK.faint),
      ],
    };
    const cards = progress.map(({ triumph, count, done: complete }): Node => ({
      role: 'panel',
      label: `${triumph.name}: ${triumph.words} ${complete ? 'Done' : `${count} of ${triumph.target}`}`,
      // The two columns share the room, and a row's cards its height, as Destiny's stand in an even grid.
      width: 'grow',
      height: 'grow',
      direction: 'column',
      gap: 6,
      padding: [10, 12],
      outline: complete ? { width: 1, colour: title.art.accent } : undefined,
      children: [
        {
          width: 'grow',
          gap: 8,
          alignY: 'center',
          children: [
            {
              width: 'grow',
              children: [words(triumph.name, 1, complete ? INK.brassLit : INK.word, { ellipsis: true })],
            },
            complete && svgNode('triumph tick', TICK, 14),
          ],
        },
        { width: 'grow', text: { words: triumph.words, size: sizes.label, colour: INK.faint } },
        !complete &&
          barNode(count / triumph.target, title.art.accent, 14, [
            { width: 'grow' },
            words(`${count.toLocaleString()}/${triumph.target.toLocaleString()}`, 1, INK.word, { edge: 'shadow' }),
          ]),
      ],
    }));
    const rows: Child[] = [];
    for (let first = 0; first < cards.length; first += 2)
      rows.push({ width: 'grow', gap: 10, children: cards.slice(first, first + 2) });
    return {
      id: 'seal-page',
      width: 'grow',
      direction: narrow ? 'column' : 'row',
      gap: 24,
      children: [left, { id: 'seal-triumphs', width: 'grow', direction: 'column', gap: 10, children: rows }],
    };
  }
}
