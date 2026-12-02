// An Elite Dungeon's frame as the page plays it from what its room says of its encounters: its marks, banner, places,
// call, foul water, mood, sting and cues (`PublicView` shows it beside the place's public events).
import { EVENT } from '../combat/cues.ts';
import type { PublicShown } from '../combat/publicBanner.ts';
import type { FightEvent } from '../network/messages.ts';
import { type EncounterSeen, SEAL_STATE } from '../network/encounterMessages.ts';
import { ceilingAt, type DungeonLayout } from './dungeonLayout.ts';
import type { EncounterCues, EncounterHeard } from './encounterCues.ts';
import {
  encounterBanner,
  encounterBeat,
  encounterCall,
  encounterMarks,
  encounterPlaces,
  foulOf,
} from './encounterLaw.ts';
import type { PublicBodies } from './publicView.ts';
import { throatBanner } from './saltfang.ts';

type Point = readonly [number, number, number];

/** An Elite Dungeon's layout and its encounters as its room last said, for a frame in it. */
export interface EncounterHere {
  readonly layout: DungeonLayout | null | undefined;
  readonly seen: EncounterSeen | null;
}

/** An Elite Dungeon's frame: its marks laid into `marks`, its banner with the beat it slides in for, the places
 *  the compass marks, its call over the middle of the view, whether the player stands in its foul water, the music's
 *  mood (its Court at its peak, its Boss's part by the wards broken, a seal running tense), the sting a moment plays (a
 *  seal broken or a ward won, a cadence as the Boss wakes), and what `cues` hears of it (a ward rising rings its own).
 *  None outside one. */
export function encounterFrame(
  { layout, seen }: EncounterHere,
  events: readonly FightEvent[],
  bodies: PublicBodies,
  clock: number,
  marks: number[],
  cues: EncounterCues,
): ({ shown: PublicShown | null; sting: 'cadence' | 'victory' | null } & EncounterHeard) | null {
  // The Worm's Throat shows its clock alone, as m:ss, sent as an Elite Dungeon's Fury's (`saltfang.ts`).
  if (layout?.throat && seen) {
    const banner = throatBanner(seen);
    const shown: PublicShown = { banner, beat: null, places: [], stores: [], mood: seen.woken ? 'peak' : 'tension' };
    return { sounds: [], ui: [], flash: null, shown, sting: null };
  }
  const plan = layout?.encounters;
  if (!layout || !plan || !seen) return null;
  const heard = cues.frame(plan, seen, events, { ...bodies, seconds: clock });
  const roof = ([x, y, z]: Point) => ceilingAt(layout, x, y, z);
  marks.push(...encounterMarks(plan, seen, clock, bodies.where, heard.flash, bodies.shot.eye, roof));
  const banner = encounterBanner(layout, seen, bodies.feet);
  const beat = encounterBeat(events);
  const running = seen.seals.some((seal) => seal.state === SEAL_STATE.running);
  const mood = seen.woken ? 'peak' : running ? 'tension' : null;
  const part = seen.woken ? Math.min(3, seen.wardsBroken + 1) : undefined;
  const places = encounterPlaces(layout, seen);
  const call = encounterCall(seen);
  const foul = foulOf(layout, seen, bodies.feet, events, bodies.player);
  const shown: PublicShown | null = banner && { banner, beat, places, stores: [], mood, part, call, foul };
  const won = events.some((each) => each.kind === EVENT.sealBroken || each.kind === EVENT.wardBroken);
  const rose = events.some((each) => each.kind === EVENT.bossWoke);
  return { ...heard, shown, sting: won ? 'victory' : rose ? 'cadence' : null };
}
