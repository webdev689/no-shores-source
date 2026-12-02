// What the page's fight is pressed with and keeps of each foe (`fighting.ts`).
import type { SeenFoe } from '../network/messages.ts';
import type { FighterView } from '../rules/fighters.ts';

/** A foe as the page keeps it: as the room sent it (its role, type, rank, faction, phase and alert), the room's glance
 *  at it now and at the snapshot before, and the room ticks between the two. */
export interface KeptFoe extends Omit<SeenFoe, 'glance'> {
  readonly view: FighterView;
  readonly before: FighterView | null;
  readonly ticks: number;
}

/** The fight's buttons for the ticks of a frame: a swing held (and the stroke the next one takes, 1 to 6), a shot's
 *  trigger held, the guard held, a dodge pressed, a drink pressed, the look's pitch, a ranged weapon held up to aim and
 *  the point an aimed shot is laid on (the crosshair's; along the look if none), and whether the swing, the trigger or
 *  the guard was pressed since the last frame (even let go again). */
export interface FightButtons {
  readonly swing: boolean;
  readonly shoot: boolean;
  readonly guard: boolean;
  readonly dodge: boolean;
  readonly heal?: boolean;
  readonly pitch: number;
  readonly aim?: boolean;
  readonly mark?: readonly [number, number, number] | null;
  readonly swingPressed?: boolean;
  readonly shootPressed?: boolean;
  readonly guardPressed?: boolean;
}

export const NO_BUTTONS: FightButtons = { swing: false, shoot: false, guard: false, dodge: false, pitch: 0 };
