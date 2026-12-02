// The menu's Journal, drawn by the game: the houses' roads as cards in its middle, the bounties taken as tiles at its
// right, and the timers dropping from its top when DFO's hourglass (in the account mark's place) or T is pressed. It
// reads the rules' draws and the last word of the character any room sent, so it reads the same at sea; it judges no
// rule.
import type { GearState } from '../network/gearMessages.ts';
import { HOURGLASS_SVG, bannerSvg } from '../plus/journalArt.ts';
import { roomNow } from '../sky/worldClock.ts';
import type { Child, Node } from '../ui/node.ts';
import type { Interface } from '../ui/ui.ts';
import { PHONE } from '../player/phone.ts';
import { MARK_SIDE, markWell } from './accountMark.ts';
import type { ThisWeek } from './activityWords.ts';
import { payOf, serves } from './bountyBoard.ts';
import { athericCardNode, athericCards } from './passages/athericBounty.ts';
import { bountyCardNode, bountyTileNode, stateWords, tileSide } from './bountyTiles.ts';
import { FOCUS, INK, words } from './gearNodes.ts';
import { iconNode, pixelNode } from './journalIcons.ts';
import { timersNode } from './journalTimers.ts';
import { CARDS_A_PAGE, type QuestCard, bountyColumnOf, questCardsOf } from './journalWords.ts';
import type { QuestState } from '../network/questMessages.ts';
import { bookCard, questCardNode } from './quests/questCard.ts';
import { activeOf, makeActive } from './quests/activeQuest.ts';
import { QUESTS } from './quests/questBook.ts';
import type { PlainContext } from './menuPage.ts';

/** What the Journal reads: the day's and the week's activities, and the last word of the character any room sent. */
export interface JournalSource {
  week(): ThisWeek | null;
  kept(): GearState | null;
}

/** The hourglass's id, where the focus goes back as the timers go up. */
export const HOURGLASS = 'hourglass';
/** The hourglass's pixels, and the press it stands in, as the account mark's. */
const GLASS: readonly [number, number] = [9, 12];
const MARK_PX = 48;
/** A banner's pixels. */
const BANNER: readonly [number, number] = [16, 24];
/** How high the timers stand: over the menu's window (`gearShell.ts`), as an item's page does. */
const TIMERS_Z = 25;
/** The gap between the bounties' tiles, and what a bounty pays before any room's word. */
const TILE_GAP = 6;
const NO_PAY = { xp: 0, aurem: 0, reputation: 0 } as const;
/** What the page says with no card: before any room's word, or with none of the roads walked or done. */
const NO_QUESTS = 'No quests yet.';

/** A quest's card: its banner, its name, a line of its tale, and its task's number in a brass badge and its words,
 *  marked by a tick once the quest is done; edged in brass while it is the active quest, and white while the keys'
 *  focus is on it. One under way is pressed to make it the active quest; a name or tale it cuts short is read whole to
 *  a screen reader. */
function questCard(ui: Interface, card: QuestCard, wide: boolean, active: boolean): Node {
  const [bannerWidth, bannerHeight] = wide ? [80, 120] : [64, 96];
  const id = `quest-${card.id}`;
  const edge = ui.focused(id) && ui.keyFocused ? FOCUS : active ? INK.brassLit : null;
  return {
    id,
    ...(card.done ? { focusable: true } : { press: true }),
    ...(edge && { outline: { width: 2, colour: edge } }),
    label: `${card.name}. ${card.tale} Step ${card.step}: ${card.stepName}${card.done ? '. Done' : ''}${active ? '. Active' : ''}`,
    role: 'panel',
    width: 'grow',
    gap: 12,
    padding: [6, 14, 6, 8],
    alignY: 'center',
    children: [
      pixelNode(`banner ${card.banner}`, bannerSvg(card.banner), BANNER, bannerWidth, bannerHeight),
      {
        width: 'grow',
        direction: 'column',
        gap: 4,
        children: [
          { width: 'grow', text: { words: card.name, size: wide ? 2 : 1, colour: INK.word, ellipsis: true } },
          { width: 'grow', maxHeight: 40, clip: true, text: { words: card.tale, colour: INK.faint } },
          {
            width: 'grow',
            gap: 6,
            alignY: 'center',
            children: [
              {
                minWidth: 22,
                padding: [0, 4],
                alignX: 'center',
                fill: 'rgba(122,84,36,0.25)',
                children: [words(String(card.step), 1, INK.brassLit)],
              },
              { width: 'grow', text: { words: card.stepName, colour: INK.word, ellipsis: true } },
              card.done && iconNode('taken', 24),
            ],
          },
        ],
      },
    ],
  };
}

/** The Journal: its state between frames (whether the timers are down, the page of quests turned to), and each
 *  frame's nodes. */
export class Journal {
  /** Whether the timers are down over the page. */
  down = false;
  private pageAt = 0;
  /** Where the focus goes once laid: to the timers' Close as they drop, back to the hourglass as they go up. */
  private focusing: string | null = null;

  private readonly source: JournalSource | null;
  private readonly now: () => number;

  constructor(source: JournalSource | null, now: () => number = roomNow) {
    [this.source, this.now] = [source, now];
  }

  /** Drops the timers, or takes them up. */
  toggle(): void {
    this.down = !this.down;
    this.focusing = this.down ? 'timers-close' : HOURGLASS;
  }

  /** Takes the timers up, as the Journal is left or Escape steps back from them: whether they were down. */
  up(): boolean {
    const was = this.down;
    this.down = false;
    return was;
  }

  /** DFO's hourglass, in the account mark's place on the Journal: pressed, it drops the timers; turned and lit while
   *  they are down. */
  hourglass(ui: Interface): Node {
    if (ui.clicked(HOURGLASS)) this.toggle();
    const lit = this.down || ui.hovered(HOURGLASS) || (ui.focused(HOURGLASS) && ui.keyFocused);
    return {
      id: HOURGLASS,
      press: true,
      label: this.down ? 'Timers: close' : 'Timers',
      // On a phone in the account mark's own round well, so the top line's mark keeps one form.
      ...(PHONE.on
        ? { picture: markWell(lit), width: MARK_SIDE, height: MARK_SIDE }
        : {
            role: 'well' as const,
            width: MARK_PX,
            height: MARK_PX,
            ...(lit && { outline: { width: 1, colour: INK.brass } }),
          }),
      alignX: 'center',
      alignY: 'center',
      children: [
        {
          width: 27,
          height: 36,
          opacity: lit ? 1 : 0.85,
          picture: {
            key: 'hourglass',
            source: { svg: HOURGLASS_SVG },
            pixel: { width: GLASS[0], height: GLASS[1] },
            turn: this.down ? 180 : 0,
          },
        },
      ],
    };
  }

  /** The page: the quests, the bounties at their right, and while dropped the timers over them, the page dimmed. */
  page(plain: PlainContext): Node {
    const { ui, sizes, room } = plain;
    const [week, gear] = [this.source?.week() ?? null, this.source?.kept() ?? null];
    if (this.down && ui.clicked('timers-close')) this.toggle();
    if (this.focusing && ui.boxOf(this.focusing)) [this.focusing] = [null, ui.focusOn(this.focusing)];
    const wide = sizes.name > 1;
    const cards = questCardsOf(gear?.quest, undefined, gear?.story);
    const page: Node = {
      id: 'journal',
      width: 'grow',
      gap: 16,
      wrap: room.width < 600,
      children: [this.quests(plain, cards, room.width >= 900, wide, gear?.quest), this.bounties(ui, gear, week, plain)],
    };
    if (!this.down) return page;
    // The page dimmed over the whole of its room, and no further than the body shows it.
    return {
      width: 'grow',
      minHeight: room.height,
      direction: 'column',
      children: [
        { ...page, opacity: 0.35 },
        {
          width: 'grow',
          height: 'grow',
          fill: 'rgba(8,10,15,0.72)',
          solid: true,
          float: { to: 'parent', clipped: true },
        },
        {
          width: 'grow',
          alignX: 'end',
          // Over the menu's window, as an item's page stands over its page; never past the body's foot.
          float: { to: 'parent', anchor: [1, 0], at: [1, 0], z: TIMERS_Z },
          children: [
            timersNode(ui, week, this.now(), sizes, Math.min(360 * (sizes.label + 1), room.width), room.height),
          ],
        },
      ],
    };
  }

  /** The quests: their head with how many are held and the page between its arrows, and the cards six a page, two
   *  columns of three where `twoColumns`, each showing the card its keeper offered it as (quests/questCard.ts), its
   *  objectives ticked, beside it while it is pointed at or holds the keys, the active quest's edged in brass and one
   *  under way made the active quest by a press; with none, the banners a quest wears resting over the line saying
   *  why. */
  private quests(
    plain: PlainContext,
    cards: readonly QuestCard[],
    twoColumns: boolean,
    wide: boolean,
    state: QuestState | null | undefined,
  ): Node {
    const { ui, sizes } = plain;
    const count = Math.max(1, Math.ceil(cards.length / CARDS_A_PAGE));
    if (ui.clicked('quests-back')) this.pageAt -= 1;
    if (ui.clicked('quests-next')) this.pageAt += 1;
    this.pageAt = Math.max(0, Math.min(count - 1, this.pageAt));
    const arrow = (id: string, icon: 'back' | 'next', none: boolean, said: string): Node => ({
      id,
      press: true,
      disabled: none,
      label: `Quests: ${said}`,
      role: 'button',
      width: 33,
      height: 33,
      alignX: 'center',
      alignY: 'center',
      children: [{ ...iconNode(icon, 24), opacity: none ? 0.4 : 1 }],
    });
    const head: Node = {
      width: 'grow',
      gap: 10,
      alignY: 'center',
      padding: [0, 0, 8, 0],
      children: [
        words('QUESTS', 2, INK.word, { tracking: 3 }),
        cards.length > 0 && {
          role: 'chip',
          padding: [1, 8],
          label: `${cards.length} held`,
          children: [words(String(cards.length))],
        },
        { width: 'grow' },
        cards.length > 0 && {
          gap: 8,
          alignY: 'center',
          children: [
            arrow('quests-back', 'back', this.pageAt === 0, 'the page before'),
            words(`${this.pageAt + 1}/${count}`, 1, INK.faint),
            arrow('quests-next', 'next', this.pageAt >= count - 1, 'the next page'),
          ],
        },
      ],
    };
    if (cards.length === 0)
      return {
        width: 'grow',
        direction: 'column',
        children: [
          head,
          {
            width: 'grow',
            direction: 'column',
            alignX: 'center',
            gap: 18,
            padding: [56, 16, 24, 16],
            children: [
              {
                gap: 20,
                opacity: 0.32,
                children: [
                  pixelNode('banner story', bannerSvg('story'), BANNER, 64, 96),
                  pixelNode('banner side', bannerSvg('side'), BANNER, 64, 96),
                ],
              },
              { maxWidth: 440, text: { words: NO_QUESTS, colour: INK.faint, align: 'center' } },
            ],
          },
        ],
      };
    const shown = cards.slice(this.pageAt * CARDS_A_PAGE, (this.pageAt + 1) * CARDS_A_PAGE);
    for (const card of shown) if (!card.done && ui.clicked(`quest-${card.id}`)) makeActive(card.id);
    // The road's card comes first, wherever the file puts the story, so the tracker and the Journal agree.
    const story = (id: string) => Number(QUESTS.find((quest) => quest.id === id)?.story === true);
    const ids = cards.filter((card) => !card.done).map((card) => card.id);
    const active = activeOf(ids.sort((one, two) => story(one) - story(two)));
    const perRow = twoColumns ? 2 : 1;
    const rows: Child[] = [];
    for (let first = 0; first < shown.length; first += perRow) {
      // Each card its column's share of the row, a card alone in its row too, the gutter split between them.
      const cells = Array.from({ length: perRow }, (_unused, nth): Node => {
        const card = shown[first + nth];
        const offered = card && state ? bookCard(card.id, state) : null;
        if (card && offered)
          plain.card(`quest-${card.id}`, () => questCardNode(offered, sizes.card, sizes.label, 'quest-acquire'));
        return {
          width: `${100 / perRow}%`,
          padding: [0, nth < perRow - 1 ? 8 : 0, 0, nth > 0 ? 8 : 0],
          children: [card && questCard(ui, card, wide, card.id === active)],
        };
      });
      rows.push({ width: 'grow', children: cells });
    }
    return { width: 'grow', direction: 'column', gap: 10, children: [head, ...rows] };
  }

  /** The bounties taken: a slot for each of the board's bounties shown, three to a row under "Bounties" with how many
   *  are taken, each taken a tile with no press whose card the menu floats beside it while it is pointed at or holds
   *  the keys; with none to show, why. */
  private bounties(ui: Interface, gear: GearState | null, week: ThisWeek | null, plain: PlainContext): Node {
    const { sizes } = plain;
    const column = bountyColumnOf(gear, week?.today.day ?? null);
    const wide = sizes.name > 1 && sizes.label > 1;
    const side = tileSide(wide);
    const slots: Node[] = column.taken.map((row) => {
      const id = `bounty-${row.place}`;
      plain.card(id, () =>
        bountyCardNode(row, gear ? payOf(gear, row) : NO_PAY, sizes, {
          serving: gear ? serves(gear, row.faction) : false,
          ...(row.state !== 'held' && { said: { words: stateWords(row), icon: 'taken' } }),
        }),
      );
      const lit = ui.hovered(id) || (ui.focused(id) && ui.keyFocused);
      return bountyTileNode(row, id, wide, { lit, shut: false, press: false });
    });
    for (let slot = column.taken.length; slot < column.slots; slot += 1)
      slots.push({ role: 'well', width: side, height: side });
    const lines: Child[] = [];
    for (let first = 0; first < slots.length; first += 3)
      lines.push({ gap: TILE_GAP, children: slots.slice(first, first + 3) });
    const said: Child = column.said !== null && { width: 'grow', text: { words: column.said, colour: INK.faint } };
    return {
      id: 'journal-bounties',
      role: 'panel',
      width: 3 * side + 2 * TILE_GAP + 24,
      direction: 'column',
      gap: 10,
      padding: 12,
      children: [
        {
          // The count drops under the head where the column, three tiles wide, has no room for both.
          width: 'grow',
          gap: 10,
          wrap: true,
          alignY: 'center',
          children: [
            { width: 'grow', ...words('BOUNTIES', 2, INK.word, { tracking: 3 }) },
            column.slots > 0 && {
              role: 'chip',
              padding: [1, 8],
              children: [words(`${column.taken.length}/${column.slots}`)],
            },
          ],
        },
        ...lines,
        said,
        // The Atheric bounties after the board's, as Destiny 1's exotic bounties stood apart from its dailies.
        ...athericCards(gear?.athericBounties).map((card) => athericCardNode(card, sizes.label)),
      ],
    };
  }
}
