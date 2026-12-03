// What the player gains, shown at the right of the screen as Destiny shows what is picked up: a row for each gain, its
// picture in a well of its rarity, its name and how many, sliding in and fading after a few seconds; and over the
// rows, currency, XP, reputation and an Art's progress as short lines, a count beside its icon with no panel. A gain
// of the same as one still shown adds to it. It shows in play and over the menu alike, so a piece dismantled or a
// Vestige opened shows what it gave as soon as the room answers, and each batch chimes for its rarest gain; at sea,
// what is gathered there is told it (`tell`).

import { feedOf } from '../player/phoneLayout.ts';
import { cardWords, noticeCard } from './noticeCard.ts';
import { PHONE } from '../player/phone.ts';
import { sealEmblem, titleOf } from '../plus/titles.ts';
import { edged } from '../combat/barDraw.ts';
import type { GearState } from '../network/gearMessages.ts';
import { RARITIES } from '../player/gear.ts';
import type { ItemPictures } from '../player/itemPictures.ts';
import type { Cards } from '../player/cards.ts';
import { motionReduced } from '../plus/kit.ts';
import { announce } from '../ui/announce.ts';
import type { Child, Node } from '../ui/node.ts';
import { emblemOf } from '../plus/emblemArt.ts';
import { bannerSvg } from '../plus/journalArt.ts';
import { bountyFaceNode } from './bountyFaces.ts';
import { pixelNode } from './journalIcons.ts';
import { type Gain, gainsOf, lootNotices } from './gains.ts';
import { notify } from './obtained.ts';
import { fineGlyph } from './gearGlyphs.ts';
import {
  INK,
  emblemNode,
  glyphNode,
  itemIconNode,
  rarityEdges,
  rarityRgb,
  rgba,
  svgNode,
  words,
  type Sizes,
} from './gearNodes.ts';
import type { GearHere } from './gearScreen.ts';
import { chime } from './uiSounds.ts';

/** How far up the view the feed's foot stands in play, a share of its height; the key strip keeps under it. */
export const FEED_RISE = 0.3;
/** How long a row stays, how long it takes to come in and to leave, and how many rows and short lines stand at once,
 *  each the oldest leaving first: a kill's currency, XP and reputation never push its drops out. */
const STAY_MS = 4500;
const ENTER_MS = 220;
const LEAVE_MS = 400;
const ROWS_MOST = 6;
const LINES_MOST = 5;
/** How long after a room first gives the player's gear its changes are not gains: a room holds a starting character
 *  until the player's own is claimed, a claim waiting on another room for up to some seconds. */
const SETTLE_MS = 10_000;
/** A short line's words over the world: on a phone ringed by a halo, as the other words over the world are. */
const lineEdge = (): 'halo' | 'shadow' => (PHONE.on ? 'halo' : 'shadow');
/** A slide in from the side the feed stands on: the right, or on a phone laid for the left hand, the left. */
const fromSide = (slide: number): number => (PHONE.on && PHONE.left ? -slide : slide);
/** A row's picture box and its well, in pixels; a bounty's poster at its 24 cells, a quest's banner at its 16 by 24. */
const ICON_PX = 36;
const WELL_PX = 44;
const POSTER_PX = 24;
const BANNER_PX: readonly [number, number] = [16, 24];
/** A short line's icon, in pixels: an emblem's small sign whole. */
const LINE_ICON_PX = 24;
/** A phone's feed card's height at most, a line's and an item's alike, and the gap between two, CSS px. */
const CARD_TALL = 40;
const CARD_GAP = 8;

/** A row shown: its gain, its count so far, when it came, when its count last grew, and when it leaves. */
interface Row {
  readonly gain: Gain;
  readonly key: string;
  total: number;
  readonly since: number;
  bumped: number;
  leaves: number;
}

export class AcquiredFeed {
  private rows: Row[] = [];
  private last: GearState | null = null;
  private since = 0;
  private readonly here: () => GearHere | null;
  private readonly picturesOf: (forge: Cards) => ItemPictures;
  private readonly now: () => number;

  constructor(
    here: () => GearHere | null,
    picturesOf: (forge: Cards) => ItemPictures,
    now: () => number = () => performance.now(),
  ) {
    this.here = here;
    this.picturesOf = picturesOf;
    this.now = now;
  }

  /** Looks at the gear for what was gained since it last did. */
  look(): void {
    const gear = this.here()?.gear ?? null;
    // A room left or joined starts afresh: what it first says the player holds is not a gain, nor the character it
    // gives them once theirs is claimed.
    if (!gear || !this.last) {
      this.last = gear;
      this.since = this.now();
      return;
    }
    if (gear === this.last) return;
    const gains = this.now() - this.since < SETTLE_MS ? [] : gainsOf(this.last, gear);
    this.last = gear;
    this.tell(gains);
  }

  /** Shows `gains`, chimes for the rarest of them, and notices the finest at the foot of the screen. */
  tell(gains: readonly Gain[]): void {
    if (gains.length === 0) return;
    gains.forEach((gain) => this.show(gain));
    chime(Math.max(0, ...gains.map((each) => each.rarity ?? 0)));
    notify(...lootNotices(gains));
  }

  private show(gain: Gain): void {
    const now = this.now();
    const known = this.rows.find((row) => row.key === gain.key && row.leaves > now);
    announce(`${gain.name} +${gain.count.toLocaleString()}`);
    if (known) {
      known.total += gain.count;
      known.bumped = now;
      known.leaves = now + STAY_MS;
      // Brought back to the front, so the latest gain is the one read last, and the last to leave.
      this.rows = [...this.rows.filter((row) => row !== known), known];
      return;
    }
    this.rows.push({ gain, key: gain.key, total: gain.count, since: now, bumped: -Infinity, leaves: now + STAY_MS });
    // The oldest of its kind leaves once too many stand.
    const staying = this.rows.filter((row) => row.leaves > now && row.gain.compact === gain.compact);
    const most = gain.compact ? LINES_MOST : ROWS_MOST;
    for (const old of staying.slice(0, Math.max(0, staying.length - most))) old.leaves = Math.min(old.leaves, now);
  }

  /** A gain's picture, `size` pixels: the item's own once drawn, a bounty's poster or a quest's banner as the Journal
   *  shows them, an emblem's sign, a mark of its own, or its glyph. */
  private iconOf(gain: Gain, sizes: Sizes, size = 24): Node {
    const now = this.here();
    if (gain.item) {
      const pictures = now?.forge ? this.picturesOf(now.forge) : null;
      const picture = pictures && now?.dress ? pictures.pictureOf(gain.item, now.dress, () => undefined) : null;
      return itemIconNode(picture, gain.name, ICON_PX, sizes, gain.rarity ?? 0);
    }
    if (gain.bounty !== undefined) return bountyFaceNode(gain.bounty, POSTER_PX);
    if (gain.banner !== undefined)
      return pixelNode(`banner ${gain.banner}`, bannerSvg(gain.banner), BANNER_PX, ...BANNER_PX);
    if (gain.icon !== null) return svgNode(`gain ${gain.key}`, gain.icon, size);
    if (gain.emblem !== null) return emblemNode(emblemOf(gain.emblem), 'sign', 24, size, size);
    const seal = titleOf(gain.seal);
    if (seal) return emblemNode(sealEmblem(seal), 'sign', 24, size, size);
    const glyph = gain.glyph === 'item' ? 'empty' : gain.glyph;
    // A ship glyph's 24 cells stand at their own size, where the gear's 12 stand at three times; a line's are small.
    const drawn = gain.compact ? size : fineGlyph(glyph) ? 24 : ICON_PX;
    return glyphNode(glyph, drawn, gain.rarity ?? 0, gain.tint);
  }

  /** The feed this frame at the right of `view`: low over the menu's footer while it is open (`low`). */
  node(sizes: Sizes, view: { readonly width: number; readonly height: number }, low: boolean): Child {
    this.look();
    const now = this.now();
    this.rows = this.rows.filter((row) => now - row.leaves < LEAVE_MS);
    if (this.rows.length === 0) return null;
    const still = motionReduced();
    // A phone's stands over its weapons upright, beside its arc sideways (`feedOf`), each on the notices' one card.
    const phone = PHONE.on && !low ? feedOf(view.width, view.height) : null;
    if (phone) return this.phoneNode(phone, sizes, now, still);
    return {
      direction: 'column',
      alignX: 'end',
      gap: 6,
      float: {
        to: 'screen',
        anchor: [1, 1],
        at: [1, 1],
        x: -40,
        y: low ? -96 : -Math.round(view.height * FEED_RISE),
        z: 30,
      },
      children: [
        ...this.rows.filter((row) => row.gain.compact).map((row) => this.lineNode(row, sizes, now, still)),
        ...this.rows.filter((row) => !row.gain.compact).map((row) => this.rowNode(row, sizes, now, still)),
      ],
    };
  }

  /** A phone's feed where `place` (`feedOf`) has it: the newest that fit its room, each on the notices' one card (its
   *  icon at its left, its count and its word, or its name in its rarity's colour), fading in and out; it lets the
   *  fingers through, a tap there swinging as on the world. */
  private phoneNode(place: ReturnType<typeof feedOf>, sizes: Sizes, now: number, still: boolean): Node {
    const fits = Math.max(1, Math.floor((place.room + CARD_GAP) / (CARD_TALL + CARD_GAP)));
    const rows = [...this.rows.filter((row) => row.gain.compact), ...this.rows.filter((row) => !row.gain.compact)];
    return {
      id: 'hud:feed',
      direction: 'column',
      alignX: place.left ? 'start' : 'end',
      gap: CARD_GAP,
      through: true,
      float: {
        to: 'screen',
        anchor: [place.left ? 0 : 1, 1],
        at: [place.left ? 0 : 1, 1],
        x: place.left ? place.right : -place.right,
        y: -place.foot,
        z: 30,
      },
      children: rows.slice(-fits).map((row, index) => {
        const { fade } = this.motion(row, now, still);
        const rarity = row.gain.rarity;
        const count = row.total > 1 || !row.gain.item ? `+${row.total.toLocaleString()}` : '';
        const said = row.gain.compact
          ? [cardWords(`+${row.total.toLocaleString()}${row.gain.word === null ? '' : ` ${row.gain.word}`}`)]
          : [
              cardWords(row.gain.name, rarity !== null ? (RARITIES[rarity]?.colour ?? INK.word) : INK.word),
              count !== '' && row.gain.pips === undefined && cardWords(count, INK.brassLit),
            ];
        const mark: Node = {
          width: LINE_ICON_PX,
          height: LINE_ICON_PX,
          alignX: 'center',
          alignY: 'center',
          children: [this.iconOf(row.gain, sizes, LINE_ICON_PX)],
        };
        return noticeCard(
          `hud:feed:${index}`,
          mark,
          said.filter((each) => !!each),
          fade,
          place.most,
        );
      }),
    };
  }

  /** How far a row has come in and gone, as its slide across and its fade. */
  private motion(row: Row, now: number, still: boolean): { slide: number; fade: number } {
    const coming = Math.min(1, (now - row.since) / ENTER_MS);
    const going = Math.max(0, (now - row.leaves) / LEAVE_MS);
    const slide = still ? 0 : Math.round(32 * (1 - (1 - (1 - coming) ** 2)) + 16 * going);
    return { slide, fade: Math.min(coming, 1 - going) };
  }

  /** A short line, as Destiny shows currency, XP and reputation: its count, its word where it has one, its icon. */
  private lineNode(row: Row, sizes: Sizes, now: number, still: boolean): Node {
    const { slide, fade } = this.motion(row, now, still);
    return {
      gap: 8,
      alignY: 'center',
      padding: [0, 6, 0, 0],
      opacity: fade,
      offset: [fromSide(slide), !still && now - row.bumped < ENTER_MS ? -1 : 0],
      children: [
        words(`+${row.total.toLocaleString()}`, sizes.name, INK.word, { edge: lineEdge() }),
        row.gain.word !== null && words(row.gain.word, sizes.name, INK.brassLit, { edge: lineEdge() }),
        {
          width: LINE_ICON_PX,
          height: LINE_ICON_PX,
          alignX: 'center',
          alignY: 'center',
          children: [this.iconOf(row.gain, sizes, LINE_ICON_PX)],
        },
      ],
    };
  }

  /** An item's row: its band, its name in its rarity's colour, how many, and its picture in a well of its rarity. */
  private rowNode(row: Row, sizes: Sizes, now: number, still: boolean): Node {
    const { slide, fade } = this.motion(row, now, still);
    const rarity = row.gain.rarity;
    const pips = row.gain.pips ?? 0;
    const bare = pips > 0 || row.gain.bare === true;
    const count = bare ? '' : row.total > 1 || !row.gain.item ? `+${row.total.toLocaleString()}` : '';
    return {
      minWidth: 240,
      gap: 12,
      alignY: 'center',
      padding: [4, 14, 4, 4],
      opacity: fade,
      offset: [fromSide(slide), 0],
      picture: {
        key: 'acquired band',
        source: {
          draw: (context, width, height) => {
            const band = context.createLinearGradient(width, 0, 0, 0);
            band.addColorStop(0.6, 'rgba(14,11,8,0.82)');
            band.addColorStop(1, 'rgba(14,11,8,0)');
            context.fillStyle = band;
            context.fillRect(0, 0, width, height);
          },
        },
      },
      children: [
        { width: 'grow' },
        {
          maxWidth: 260,
          text: {
            words: row.gain.name,
            size: sizes.name,
            colour: rarity !== null ? (RARITIES[rarity]?.colour ?? INK.word) : INK.word,
            ellipsis: true,
            wrap: false,
            edge: 'shadow',
          },
        },
        count !== '' && {
          minWidth: 24,
          alignX: 'end',
          // A row's count grows a moment as more of it comes.
          offset: !still && now - row.bumped < ENTER_MS ? [0, -1] : undefined,
          children: [words(count, sizes.name, INK.brassLit, { edge: 'shadow' })],
        },
        pips > 0 && pipsNode(pips),
        {
          width: WELL_PX,
          height: WELL_PX,
          alignX: 'center',
          alignY: 'center',
          fill: INK.well,
          draw: edged(rarityEdges(rarity), 2),
          picture: {
            key: `acquired glow ${rarityRgb(rarity)}`,
            source: {
              draw: (context, width, height) => {
                const light = context.createRadialGradient(
                  width / 2,
                  height * 1.15,
                  0,
                  width / 2,
                  height * 1.15,
                  height * 0.9,
                );
                light.addColorStop(0, rgba(rarityRgb(rarity), 0.35));
                light.addColorStop(1, rgba(rarityRgb(rarity), 0));
                context.fillStyle = light;
                context.fillRect(0, 0, width, height);
              },
            },
          },
          children: [this.iconOf(row.gain, sizes)],
        },
      ],
    };
  }
}

/** A chest's tier as four diamonds, so many filled in brass. */
function pipsNode(lit: number): Node {
  return {
    direction: 'row',
    gap: 3,
    alignY: 'center',
    children: [0, 1, 2, 3].map((place) => {
      const fill = place < lit ? INK.brassLit : 'none';
      return svgNode(
        `chest pip ${fill}`,
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><path d="M5 1 9 5 5 9 1 5Z" fill="${fill}" stroke="${INK.brassLit}" stroke-width="1.2"/></svg>`,
        10,
      );
    }),
  };
}
