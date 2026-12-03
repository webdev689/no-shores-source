// The Fishing Rod in first person, after DFO's (combat/toolForge.js `rodHand`): which of the forge's rod records and
// frames the hand shows for a line's act (tools/forge's specs/ROD.json), and how far the hand moves for it. The forge
// has published the rod's rest alone, so the rest is drawn for every frame, raised as the rod is drawn back, snapped
// down as it is cast, nodding while it waits and bowed against the fish, by the frame's own motion.
import type { ToolHeld } from './toolPictures.ts';

/** What of a line's act the hand follows (the game's `ActView` holds it). */
export interface RodAct {
  readonly phase: string;
  readonly clock: number;
  readonly wind: number;
  readonly waitS: number;
  readonly waitLeft: number;
  readonly nibble: number;
  readonly tugLeft: number;
  readonly buck: number;
}

/** How long the cast flies and the bite lasts, seconds: the act's (`fishAct.ts` `FLY_S`, `TUG_S`; a test holds
 *  them). */
export const ROD_FLY_S = 0.6;
export const ROD_TUG_S = 0.6;

/** The rod's records in the forge's order (specs/ROD.json), and each one's frames. */
export const ROD_STATES = ['Idle', 'Wind', 'Fly', 'Wait', 'Tug', 'Haul'] as const;
export const ROD_FRAMES = [1, 4, 4, 2, 3, 4] as const;
/** How fast the rod nods while it waits, and bucks against the fish, frames a second. */
const WAIT_FPS = 1.2;
const HAUL_FPS = 5;
/** A nibble past this dips the rod's tip as the bite's first frame does. */
const NIBBLE_DIPS = 0.3;
/** How far each record's frames move the rest's picture down (up, negative), design pixels. */
export const ROD_DIPS: readonly (readonly number[])[] = [
  [0],
  [-3, -6, -9, -12],
  [-6, 0, 4, 6],
  [5, 6],
  [10, 14, 12],
  [8, 10, 8, 6],
];

/** One of the rod's frames: its record (a state's place in `ROD_STATES`) and frame. */
export interface RodFrame {
  readonly record: number;
  readonly frame: number;
}

/** The frame `share` of the way through a state of `frames` frames. */
const frameAt = (share: number, frames: number) =>
  Math.min(frames - 1, Math.max(0, Math.floor(Math.max(0, share) * frames)));

/** The rod in the hand for an act: drawn back as the wind is held, snapped forward as the line flies, nodding while it
 *  waits and twitching at a nibble, snatched down at the bite and bowed against the fish on the haul, bucking the
 *  quicker the harder the line strains; at rest once the line has ended. */
export function rodFrame(view: RodAct): RodFrame {
  switch (view.phase) {
    case 'wind':
      return { record: 1, frame: frameAt(view.wind, 4) };
    case 'fly':
      return { record: 2, frame: frameAt(view.clock / ROD_FLY_S, 4) };
    case 'wait':
      if (view.nibble > NIBBLE_DIPS) return { record: 4, frame: 0 };
      return { record: 3, frame: Math.floor(Math.max(0, view.waitS - view.waitLeft) * WAIT_FPS) % 2 };
    case 'tug':
      return { record: 4, frame: frameAt(1 - view.tugLeft / ROD_TUG_S, 3) };
    case 'haul':
      return { record: 5, frame: Math.floor(view.buck * HAUL_FPS) % 4 };
    default:
      return { record: 0, frame: 0 };
  }
}

/** The rod in the right hand for an act, as the first person draws a tool: its rest, moved by its frame's dip. */
export function rodHeld(view: RodAct): ToolHeld {
  const { record, frame } = rodFrame(view);
  return { tool: 'rod', strike: null, dip: ROD_DIPS[record]?.[frame] ?? 0, mark: null };
}
