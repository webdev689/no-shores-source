// The sea's public events and its strike on the display, a frame at a time: the banner under the compass while the
// player fights the strike or sails within reach of an event, sliding in afresh at each beat (the strike begun, its
// flagship in or its help called, won; an event begun, won or failed); the tracker's steps while they are in an
// event; and the display's word that one is near. What each says is the law's (`seaEventsLaw.ts`).
import type { Banner, BannerBeat } from '../combat/publicBanner.ts';
import type { PublicEvent } from '../network/publicMessages.ts';
import { STRIKE_TOLD } from '../network/seaHarbour.ts';
import type { FightCaptain } from '../rules/fightRules.ts';
import { nearEventWords, nearStrikeWords, seaBannerOf, seaBeatOf, seaQuestOf, strikeBannerOf } from './seaEventsLaw.ts';
import type { SeaRoom } from './seaRoom.ts';
import type { Quest } from './tasks.ts';

/** How long the strike's won banner stands, seconds; how near its place a fight is the strike's, metres; and how
 *  near an event's ground its banner shows, metres. */
const WON_S = 12;
/** How long the strike's toast stands once it is won, seconds. */
const TOAST_S = 6;
/** The strike's toast, raised as its flagship is taken. */
export const STRIKE_TOAST = 'Thule’s flagship is taken';
const STRIKE_FIGHT_M = 4_000;
const EVENT_BANNER_M = 4_000;
/** How near a won event's middle the player's chest floats, metres: where its laden ship or merchantman last lay. */
const CHEST_NEAR_M = 300;
/** The Boss's rank, the flagship's (crates/naval/src/ranks.rs). */
const BOSS = 5;

/** What the display shows of the sea's events this frame. */
export interface SeaEventsShown {
  readonly banner: Banner | null;
  readonly beat: BannerBeat | null;
  readonly quest: Quest | null;
  readonly near: string | null;
}

/** What a frame reads: the room's word, the player's fight's captains (null out of one), where their ship is, the
 *  clock, the strike's last told line taken this frame, and the name of the water at a point. */
export interface SeaEventsFrame {
  readonly room: Pick<SeaRoom, 'strike' | 'event' | 'flotsam'> | null;
  readonly captains: readonly Pick<FightCaptain, 'rank'>[] | null;
  readonly from: readonly number[];
  readonly clock: number;
  readonly strikeTold: number | null;
  /** Whether the strike's won line said a chest floats for the player (`SeaWord.strikeChest`). */
  readonly strikeChest?: boolean;
  readonly waterName: (at: readonly number[]) => string;
}

/** The beat each strike line slides its banner in for. */
const STRIKE_BEATS: Readonly<Record<number, BannerBeat>> = {
  [STRIKE_TOLD.begun]: 'begun',
  [STRIKE_TOLD.flagshipIn]: 'stage',
  [STRIKE_TOLD.called]: 'stage',
  [STRIKE_TOLD.won]: 'won',
};

/** The sea's events on the display, kept across frames for their beats. */
export class SeaBanners {
  private was: PublicEvent | null = null;
  private wonAt = Number.NEGATIVE_INFINITY;

  /** The strike's toast while it stands at `clock`, as the flagship is taken; none otherwise. */
  toast(clock: number): string | null {
    return clock - this.wonAt <= TOAST_S ? STRIKE_TOAST : null;
  }

  /** What the display shows this frame. */
  frame(seen: SeaEventsFrame): SeaEventsShown {
    const { room, captains, from, clock } = seen;
    const strike = room?.strike ?? null;
    const event = room?.event ?? null;
    if (seen.strikeTold === STRIKE_TOLD.won) this.wonAt = clock;
    const off = (point: readonly number[]) =>
      Math.hypot((point[0] ?? 0) - (from[0] ?? 0), (point[1] ?? 0) - (from[1] ?? 0));
    const strikeFight = captains !== null && strike?.state === 'fought' && off(strike.at) <= STRIKE_FIGHT_M;
    const won = clock - this.wonAt <= WON_S;
    const fighting = strikeFight ? { flagshipIn: captains.some((captain) => captain.rank === BOSS) } : null;
    const place = (point: readonly number[]) => seen.waterName(point);
    const strikeBanner = strike && strikeBannerOf(strike, place(strike.at), fighting, won, seen.strikeChest ?? false);
    const eventBeat = seaBeatOf(this.was, event);
    this.was = event;
    if (strikeBanner) {
      const beat = seen.strikeTold === null ? null : (STRIKE_BEATS[seen.strikeTold] ?? null);
      return { banner: strikeBanner, beat, quest: null, near: null };
    }
    const inReach = event !== null && off(event.ground) <= EVENT_BANNER_M;
    const where = event ? place(event.ground) : '';
    // A chest of the player's floats where a won event ended: theirs, as they took part.
    const chest = (room?.flotsam ?? []).some(
      (piece) =>
        piece.kind === 'chest' &&
        event &&
        Math.hypot(piece.at[0] - event.ground[0], piece.at[1] - event.ground[1]) <= CHEST_NEAR_M,
    );
    const banner = inReach ? seaBannerOf(event, where, chest) : null;
    const near = (inReach ? null : nearEventWords(event, from)) ?? (captains ? null : nearStrikeWords(strike, from));
    return { banner, beat: banner ? eventBeat : null, quest: inReach ? seaQuestOf(event, where) : null, near };
  }
}
