// When the rod sounds: the player's own line, from one frame's act to the next, and how it ended. The cast as the line
// leaves the rod, the float as it lands, each nibble, the bite, the reel's ratchet while Use reels, the strain once the
// line is hard pressed, the hook slipping, and the fish landed.
import { type ActView, actView } from './fishAct.ts';
import { type FishCue, playFish } from './fishSounds.ts';
import type { LineTold } from './footFishing.ts';

/** How often the reel's ratchet clicks, and the strain creaks, seconds; and the strain it creaks from. */
const RATCHET_S = 0.09;
const STRAIN_S = 0.3;
const STRAIN_FROM = 0.6;

/** The cues between two frames' acts (none for no line) and a line's end told, with the clock's last ratchet and creak,
 *  which a cue played moves on. */
export function cuesOf(
  before: ActView | null,
  now: ActView | null,
  told: LineTold | null,
  clock: number,
  last: { ratchet: number; strain: number },
): FishCue[] {
  const cues: FishCue[] = [];
  if (before?.phase === 'wind' && now?.phase === 'fly') cues.push('cast');
  if (before?.phase === 'fly' && now?.phase === 'wait') cues.push('plop');
  if (now?.phase === 'wait' && (before?.nibble ?? 0) <= 0.3 && now.nibble > 0.3) cues.push('nibble');
  if (before?.phase === 'wait' && now?.phase === 'tug') cues.push('bite');
  if (now?.phase === 'haul' && now.reeling && clock - last.ratchet >= RATCHET_S) {
    cues.push('ratchet');
    last.ratchet = clock;
  }
  if (now?.phase === 'haul' && now.tension >= STRAIN_FROM && clock - last.strain >= STRAIN_S) {
    cues.push('strain');
    last.strain = clock;
  }
  if (told?.words === 'The hook slipped') cues.push('slip');
  if (told && (told.fish !== null || told.weapon)) cues.push('landed');
  return cues;
}

export class FishCues {
  private before: ActView | null = null;
  private readonly last = { ratchet: 0, strain: 0 };

  /** One frame: the cues between the player's line last frame and now, and its end told, played. */
  hear(told: LineTold | null, fishing: { readonly line: { readonly act: Float64Array | null } }, clock: number): void {
    const act = fishing.line.act;
    const now = act ? actView(act) : null;
    for (const cue of cuesOf(this.before, now, told, clock, this.last)) playFish(cue, now?.tension ?? 0);
    this.before = now;
  }
}
