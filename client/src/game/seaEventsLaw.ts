// The public events at sea and the sea strike as the page shows them, worked out from what the sea room sends alone:
// the banner under the compass and its beats, the tracker's steps, the held map's marks and the display's word that
// one is near. The numbers are the room's (crates/room/src/sea_events.rs, sea_strike.rs); the words are the page's.
import type { Banner, BannerBeat } from '../combat/publicBanner.ts';
import { HEROIC, PUBLIC_PHASE, type PublicEvent } from '../network/publicMessages.ts';
import type { SeenStrike } from '../network/seaHarbour.ts';
import { clockOf } from './publicLaw.ts';
import type { Quest, Step } from './tasks.ts';

/** The events at sea by their numbers, after the land's two. */
export const SEA_KIND = { convoy: 3, merchantman: 4 } as const;
/** What an event at sea's marks are of (crates/room/src/sea_events.rs), and a ship mark's state. */
export const SEA_MARK = { titheShip: 9, laden: 10, merchant: 11, port: 12 } as const;
export const SHIP_STATE = { atSea: 1, fighting: 2, gone: 3 } as const;

/** The waters that hold events, by turns, each running one every `PERIOD_MINUTES`, the second `WATER_APART_MINUTES`
 *  after the first, the convoy and the merchantman in turn (crates/room/src/sea_events.rs `schedule`). */
export const SEA_WATERS = ['continent-4', 'continent-9'] as const;
const PERIOD_MINUTES = 30;
const WATER_APART_MINUTES = 15;

/** The event `water` runs at `minute` (Unix minutes) and the minute it starts; null for a water that holds none. */
export function seaSchedule(water: string, minute: number): { kind: number; start: number } | null {
  const place = SEA_WATERS.indexOf(water as (typeof SEA_WATERS)[number]);
  const offset = place * WATER_APART_MINUTES;
  if (place < 0 || minute < offset) return null;
  const slot = Math.floor((minute - offset) / PERIOD_MINUTES);
  const kind = (slot + place) % 2 === 0 ? SEA_KIND.convoy : SEA_KIND.merchantman;
  return { kind, start: offset + slot * PERIOD_MINUTES };
}

/** Each event's name, its objective, and its heroic task. */
const NAMES: Readonly<Record<number, string>> = {
  [SEA_KIND.convoy]: 'The Tithe Convoy',
  [SEA_KIND.merchantman]: 'A Merchantman Beset',
};
const OBJECTIVES: Readonly<Record<number, string>> = {
  [SEA_KIND.convoy]: 'Sink the laden ship before it makes port',
  [SEA_KIND.merchantman]: 'Sink or strike its attackers before the merchantman sinks',
};
const HEROIC_TASK: Readonly<Record<number, string>> = {
  [SEA_KIND.convoy]: 'Sink it within five minutes',
  [SEA_KIND.merchantman]: 'Save it within five minutes',
};
/** The last minute of a countdown, in ticks, in which the clock is urgent. */
const LAST_MINUTE_TICKS = 3_600;

/** Whether a snapshot's event is one at sea. */
export const atSea = (event: PublicEvent | null): event is PublicEvent =>
  event !== null && (event.kind === SEA_KIND.convoy || event.kind === SEA_KIND.merchantman);
const running = (event: PublicEvent) => atSea(event) && event.phase === PUBLIC_PHASE.running;
const over = (event: PublicEvent) =>
  atSea(event) && (event.phase === PUBLIC_PHASE.won || event.phase === PUBLIC_PHASE.failed);

/** The share of the ship it turns on its hull kept: the laden ship's, or the merchantman's. */
function hullShare(event: PublicEvent): number {
  return Math.min(1, Math.max(0, event.progress / Math.max(1, event.needed)));
}

/** The banner of the event at sea, running or showing its result, fought in `place` (its water's name); its chest's
 *  words only where the player `hasChest`. Null between events. */
export function seaBannerOf(event: PublicEvent | null, place: string, hasChest = false): Banner | null {
  if (!atSea(event) || !(running(event) || over(event))) return null;
  const title = NAMES[event.kind] ?? '';
  const heroicMet = event.heroic === HEROIC.met;
  if (over(event)) {
    const won = event.phase === PUBLIC_PHASE.won;
    // A convoy whose laden ship still fought as its time ran out did not make port: it ran out of time.
    const held = event.marks.some((mark) => mark.kind === SEA_MARK.laden && mark.state === SHIP_STATE.fighting);
    const lost =
      event.kind === SEA_KIND.convoy ? (held ? 'Time ran out' : 'The convoy made port') : 'The merchantman went down';
    return {
      tone: won ? 'won' : 'failed',
      kicker: won ? 'Event complete' : 'Event failed',
      title,
      place,
      clock: '',
      objective: won
        ? hasChest
          ? 'Your chest floats where it ended'
          : 'Won'
        : event.kind === SEA_KIND.merchantman && event.progress > 0
          ? 'Time ran out'
          : lost,
      bar: null,
      heroic: won && heroicMet ? { text: 'Heroic', clock: '', met: true } : null,
      bonus: null,
    };
  }
  const share = hullShare(event);
  const whose = event.kind === SEA_KIND.convoy ? 'Laden ship' : 'Merchantman';
  const heroic =
    event.heroic === HEROIC.offered
      ? { text: HEROIC_TASK[event.kind] ?? '', clock: clockOf(event.heroicTicks), met: false }
      : null;
  return {
    tone: 'running',
    kicker: 'Public event at sea',
    title,
    place,
    clock: clockOf(event.ticksLeft),
    urgent: event.ticksLeft <= LAST_MINUTE_TICKS,
    objective: OBJECTIVES[event.kind] ?? '',
    // The convoy's bar empties as the laden ship sinks: it loses as it fills for the merchantman.
    bar: { share, label: `${whose} ${Math.round(share * 100)}%`, danger: event.kind === SEA_KIND.merchantman },
    heroic,
    bonus: null,
  };
}

/** The tracker's quest while an event at sea runs and the player is in it. */
export function seaQuestOf(event: PublicEvent | null, place: string): Quest | null {
  if (!atSea(event) || !running(event)) return null;
  const steps: Step[] = [{ text: OBJECTIVES[event.kind] ?? '' }];
  const escorts = event.marks.filter(
    (mark) => mark.kind === SEA_MARK.titheShip && mark.state !== SHIP_STATE.gone,
  ).length;
  steps.push({ text: event.kind === SEA_KIND.convoy ? 'Escorts afloat' : 'Tithe ships afloat', count: escorts });
  if (event.heroic === HEROIC.offered) steps.push({ text: `Heroic: ${(HEROIC_TASK[event.kind] ?? '').toLowerCase()}` });
  return { name: NAMES[event.kind] ?? '', task: place, steps };
}

/** The event at sea as the held map marks it while it runs: where it is fought, its name and the time it has left. */
export function seaEventMapOf(event: PublicEvent | null): { at: readonly [number, number]; words: string } | null {
  if (!atSea(event) || !running(event)) return null;
  return { at: [event.ground[0], event.ground[1]], words: `${NAMES[event.kind] ?? ''} ${clockOf(event.ticksLeft)}` };
}

/** The beat the banner slides in afresh for, as the event the room sends turns from `was` to `now`. */
export function seaBeatOf(was: PublicEvent | null, now: PublicEvent | null): BannerBeat | null {
  if (!atSea(now)) return null;
  const same =
    atSea(was) && was.kind === now.kind && was.ground[0] === now.ground[0] && was.ground[1] === now.ground[1];
  if (running(now) && !(same && running(was))) return 'begun';
  if (!same || !running(was)) return null;
  if (now.phase === PUBLIC_PHASE.won) return 'won';
  if (now.phase === PUBLIC_PHASE.failed) return 'failed';
  if (was.heroic === HEROIC.offered && now.heroic === HEROIC.missed) return 'missed';
  return null;
}

/** How near an event's ground the display says one is near, metres. */
export const NEAR_EVENT_M = 8_000;

/** The display's word that an event at sea runs near the ship at `from`; null for none near. */
export function nearEventWords(event: PublicEvent | null, from: readonly number[]): string | null {
  if (!atSea(event) || !running(event)) return null;
  const off = Math.hypot(event.ground[0] - (from[0] ?? 0), event.ground[1] - (from[1] ?? 0));
  if (off > NEAR_EVENT_M) return null;
  return `${NAMES[event.kind] ?? ''} is near · ${(off / 1_000).toFixed(1)} km`;
}

/** The sea strike's mark on the held map. */
export const STRIKE_WORDS = 'Sea strike: the Tithe’s flagship';

/** `minutes` as hours and minutes: 5 h 12 min, or 12 min under an hour. */
export function turnWords(minutes: number): string {
  const whole = Math.max(0, Math.floor(minutes));
  const hours = Math.floor(whole / 60);
  return hours > 0 ? `${hours} h ${whole % 60} min` : `${whole} min`;
}

/** The strike as the held map marks it: where the flagship stands and, while it stands, how long until it moves. */
export function strikeMapOf(strike: SeenStrike | null): { at: readonly [number, number]; words: string } | null {
  if (!strike) return null;
  const words =
    strike.state === 'won'
      ? `${STRIKE_WORDS} · taken today`
      : `${STRIKE_WORDS} · moves in ${turnWords(strike.turnMinutes)}`;
  return { at: strike.at, words };
}

/** The strike's banner while the player fights it (`fighting`, its flagship come in or not), or as it is won, fought
 *  in `place`: its name, how many ships fight it and the flagship's hull; its chest promised only where one floats for
 *  the player (`chest`). Null otherwise. */
export function strikeBannerOf(
  strike: SeenStrike | null,
  place: string,
  fighting: { readonly flagshipIn: boolean } | null,
  won: boolean,
  chest = false,
): Banner | null {
  if (!strike || (!fighting && !won)) return null;
  const title = 'Captain Brannoc Thule’s Frigate';
  if (won)
    return {
      tone: 'won',
      kicker: 'Sea strike won',
      title,
      place,
      clock: '',
      objective: chest ? 'The strike’s chest floats where the flagship went down' : 'The flagship is taken',
      bar: null,
      heroic: null,
      bonus: null,
    };
  const objective = fighting?.flagshipIn ? 'Sink or take the flagship' : 'Sink the escorts. The flagship holds off';
  return {
    tone: 'running',
    kicker: 'Sea strike',
    title,
    place,
    clock: `${strike.fleet} of 4 ships`,
    objective,
    bar: { share: strike.flagship, label: `Flagship ${Math.round(strike.flagship * 100)}%` },
    heroic: null,
    bonus: null,
  };
}

/** The display's word that the strike stands near the ship at `from`, while it waits. */
export function nearStrikeWords(strike: SeenStrike | null, from: readonly number[]): string | null {
  if (!strike || strike.state !== 'waiting') return null;
  const off = Math.hypot(strike.at[0] - (from[0] ?? 0), strike.at[1] - (from[1] ?? 0));
  return off <= NEAR_EVENT_M ? `The Tithe’s flagship is near · ${(off / 1_000).toFixed(1)} km` : null;
}
