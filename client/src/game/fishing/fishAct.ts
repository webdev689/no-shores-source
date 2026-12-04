// The rod's act as the page reads it, from the numbers the room sends and the page's own rules step
// (crates/fishing/src/act_numbers.rs lays them out). The page draws the rod, the float, the line and the meter from it
// and decides nothing: the act is the rules'.

/** Where the act stands, by the rules' number. */
export const PHASES = ['wind', 'fly', 'wait', 'tug', 'haul', 'done'] as const;
export type Phase = (typeof PHASES)[number];
/** How an act ended, by the rules' number. */
export const ENDINGS = ['landed', 'missed', 'slipped', 'slow', 'putAway'] as const;
export type Ending = (typeof ENDINGS)[number];

/** What the page reads of an act: where it stands and how it ended; the wind held (0 to 1), the throw (m) and the
 *  bearing it was cast along (degrees clockwise from north); the catch zone's half-width about the look (degrees, by
 *  the angler's Fishing); the float's nibble (0 to 1) and the bite's moment left (s); whether a fighter runs, its
 *  bearing off the cast and the look's (degrees), whether the look is on it and the reel held; the fish's strength
 *  left and the line's strain (0 to 1); how far out it is (m); how far the reel has drawn it in (0 to 1); and how far
 *  the rod's buck has run. */
export interface ActView {
  readonly phase: Phase;
  readonly ending: Ending;
  readonly clock: number;
  readonly wind: number;
  readonly throwM: number;
  readonly castYaw: number;
  readonly zone: number;
  readonly waitS: number;
  readonly waitLeft: number;
  readonly nibble: number;
  readonly tugLeft: number;
  readonly fighting: boolean;
  readonly fishDeg: number;
  readonly darting: boolean;
  readonly look: number;
  readonly onFish: boolean;
  readonly reeling: boolean;
  readonly stamina: number;
  readonly tension: number;
  readonly lineM: number;
  readonly fill: number;
  readonly buck: number;
}

/** The bite's moment and how long the cast is in the air, seconds (crates/fishing/src/tuning.rs `TUG_S`, `FLY_S`). */
export const TUG_S = 0.6;
export const FLY_S = 0.6;
/** How far either side of the cast a fighter runs, degrees (`SPREAD_DEG`). */
export const SPREAD_DEG = 28;
/** Where the fish ends up as it is reeled in, metres from the angler. */
export const LINE_NEAR_M = 1.5;

/** An act's numbers as the page reads them. */
export function actView(numbers: ArrayLike<number>): ActView {
  const number = (index: number) => numbers[index] ?? 0;
  const flag = (index: number) => number(index) !== 0;
  return {
    phase: PHASES[number(0)] ?? 'done',
    ending: ENDINGS[number(1)] ?? 'landed',
    clock: number(2),
    wind: number(3),
    throwM: number(5),
    castYaw: number(6),
    zone: number(12),
    waitS: number(14),
    waitLeft: number(15),
    nibble: number(16),
    tugLeft: number(22),
    fighting: flag(23),
    fishDeg: number(24),
    darting: flag(27),
    look: number(28),
    onFish: flag(29),
    reeling: flag(30),
    stamina: number(31),
    tension: number(32),
    lineM: number(33),
    fill: number(40),
    buck: number(38),
  };
}

/** Whether an act's line is out: begun and not ended. */
export const lineOut = (numbers: ArrayLike<number> | null): boolean => numbers !== null && (numbers[0] ?? 5) < 5;

/** What a line did between two frames, for its sounds: thrown, the float landing, a nibble begun, the bite, the reel
 *  drawing a step in, a fighter darting off, a fish landed, a fish lost on the line (the hook slipped or the fight run
 *  too long). */
export type LineBeat = 'cast' | 'plop' | 'nibble' | 'bite' | 'reel' | 'splash' | 'landed' | 'snap';
/** How many steps of the reel's fill each sound its turn. */
export const REEL_STEPS = 8;

/** The beats from `before` to `now`; none for a line first seen. */
export function lineBeats(before: ActView | null, now: ActView): LineBeat[] {
  if (!before) return [];
  const was = before.phase;
  const beats: LineBeat[] = [];
  if (now.phase !== was) {
    if (now.phase === 'fly') beats.push('cast');
    if (now.phase === 'wait' && was === 'fly') beats.push('plop');
    if (now.phase === 'tug') beats.push('bite');
    if (now.phase === 'done' && now.ending === 'landed') beats.push('landed');
    if (now.phase === 'done' && (now.ending === 'slipped' || now.ending === 'slow')) beats.push('snap');
  }
  if (now.phase === 'wait' && was === 'wait' && before.nibble === 0 && now.nibble > 0) beats.push('nibble');
  if (now.phase === 'haul' && now.darting && !(was === 'haul' && before.darting)) beats.push('splash');
  const step = (fill: number) => Math.floor(fill * REEL_STEPS);
  if (now.phase === 'haul' && was === 'haul' && step(now.fill) > step(before.fill)) beats.push('reel');
  return beats;
}
