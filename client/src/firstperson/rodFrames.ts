// The Fishing Rod in first person, ported from DFO's (combat/toolForge.js `rodHand`): which of the forge's held frames
// the hand shows for a line's act (tools/forge's fprod.py renders them, the rod alone and the hands in the gauntlets
// worn), and where on the 320 x 200 screen each frame's tip lies, where the line is tied.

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

/** The rod's records in the forge's order (specs/RODHELD.json), and each one's frames. */
export const ROD_STATES = ['Idle', 'Wind', 'Fly', 'Wait', 'Tug', 'Haul'] as const;
export const ROD_FRAMES = [1, 4, 4, 2, 3, 4] as const;
/** How fast the rod nods while it waits, and bucks against the fish, frames a second. */
const WAIT_FPS = 1.2;
const HAUL_FPS = 5;
/** A nibble past this dips the rod's tip as the bite's first frame does. */
const NIBBLE_DIPS = 0.3;

/** Each frame's tip on the screen, [u, v], by record and frame: fprod.py's `tips` of its keyed poses (its test holds
 *  them to it). */
export const ROD_TIPS: readonly (readonly (readonly [number, number])[])[] = [
  [[190.6, -22.5]],
  [
    [222.0, -46.0],
    [263.2, -74.5],
    [307.9, -91.0],
    [352.8, -87.7],
  ],
  [
    [231.5, -55.0],
    [196.5, -25.1],
    [159.4, 16.9],
    [143.1, 40.9],
  ],
  [
    [141.6, 40.4],
    [141.2, 44.8],
  ],
  [
    [127.0, 69.9],
    [118.0, 93.3],
    [123.6, 78.4],
  ],
  [
    [132.8, 40.9],
    [126.9, 43.3],
    [132.9, 42.5],
    [130.0, 43.0],
  ],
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

/** Where a frame's tip lies on the 320 x 200 screen. */
export const rodTip = ({ record, frame }: RodFrame): readonly [number, number] =>
  ROD_TIPS[record]?.[frame] ?? [160, 100];
