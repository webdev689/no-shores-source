// What the page's fight is pressed with, keeps of each foe and of each input the room has not taken, and the numbers
// it reads the fighter by (`fighting.ts`).
import type { SeenFoe } from '../network/messages.ts';
import type { Fired, Glanced } from '../rules/combatRules.ts';
import type { FighterView } from '../rules/fighters.ts';
import type { TakesHold } from './animaHold.ts';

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

/** Where an arms code keeps the ranged weapon's number. A swing begun moves the swings so far on (`BLOWS_AT`); the
 *  action's kind is 0 at rest, 1 swinging, 12 for the dead, a swing's stroke the first of its numbers. */
export const RANGED_SHIFT = 8;
export const IDLE = 0;
export const ATTACK = 1;
/** A ranged weapon raised to aim (a bow's draw), as the combat crate numbers the action. */
export const DRAW = 10;
/** The most bytes of dress the room takes (room's DRESS_LIMIT); a longer one is refused as no input at all. */
export const DRESS_LIMIT = 4096;
/** The most shots and events kept for the next frame to show. */
export const QUEUED_MOST = 256;

/** One input kept until the room takes it: its intent and the fighters it was predicted among, so a replay takes the
 *  same steps the room does, and the shot its tick let go as last predicted. */
export interface Asked {
  readonly intent: Float64Array;
  readonly view: readonly Glanced[];
  readonly arms: number;
  /** The room's tick it is expected to be stepped at: a Breach's run stands that tick's blocks under it; and the tick
   *  the input before it was, which a dungeon's platforms carry a rider from (`set_platform_ticks`). */
  readonly tick: number;
  readonly before: number;
  fired: Fired | null;
  /** Whether its tick's blow was foreseen to hit, so a replay foresees it no more. */
  foresaw: boolean;
  /** The Anima a cast sent before has taken hold by its tick, until the room's word shows whether it did. */
  readonly holds: TakesHold | null;
  /** The player's fighter as last predicted after it. */
  after: Float64Array | null;
}
