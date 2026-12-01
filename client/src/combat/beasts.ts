// Wildlife as the game draws it from the forge's beasts (tools/beasts/): each type's own body, one picture of a layer,
// and the moves it plays in place of a man's.
import type { Doing, Shown } from '../player/playerMoves.ts';
import { TELL_SHARE } from './lattice.ts';
import { HEAD_M } from './plateSight.ts';

/** Each Wildlife type's body by its number (the rules' roster), as tools/beasts/ draws it. */
const BODY_OF = { 50: 'rat', 51: 'bat', 52: 'spider', 53: 'scorpion' } as const;
/** A beast's body: its name in the forge, and the voice it is heard in. */
export type Beast = (typeof BODY_OF)[keyof typeof BODY_OF];
export const BEASTS: Readonly<Record<number, Beast>> = BODY_OF;
const BODIES: ReadonlySet<string> = new Set(Object.values(BEASTS));

/** How tall each beast stands, metres, its top over the ground as tools/beasts/ draws it (the bat's body in flight, not
 *  its raised wings): its bar sits just over it. */
const TALL_M: Readonly<Record<string, number>> = { rat: 0.8, bat: 1.5, spider: 1.35, scorpion: 1.0 };

/** How tall a Wildlife type stands as a share of a man's height; none for a type not a beast. */
export const beastStature = (type: number): number | undefined => {
  const body = BEASTS[type];
  return body === undefined ? undefined : (TALL_M[body] ?? HEAD_M) / HEAD_M;
};

/** Whether a forge body is a beast's. */
export const isBeast = (body: string): boolean => BODIES.has(body);

/** A beast's moves, each drawn as `<body>_<move>` (tools/beasts/moves.py). */
const MOVES = ['idle', 'walk', 'attack', 'hurt', 'death'] as const;
type Move = (typeof MOVES)[number];

/** Every move a beast's body plays, to warm ahead of need. */
export const beastAnims = (body: string): string[] => MOVES.map((move) => `${body}_${move}`);

/** How long each frame of a looping move lasts: its idle's, its walk's, and its walk's at a run. */
const IDLE_FRAME_S = 1 / 10;
const WALK_FRAME_S = 1 / 14;
const RUN_FRAME_S = 1 / 20;

/**
 * The move a beast of `body` plays for what it is doing (`doing`), each of its moves `frames(anim)` long: it bites or
 * stings with its attack, held in its first frames while the rules hold a telegraphed blow; struck it flinches; dying
 * it falls and lies; knocked down it lies struck; a dodge or a run scurries. Null for a body not a beast's.
 */
export function beastMove(body: string, doing: Doing, frames: (anim: string) => number): Shown | null {
  if (!isBeast(body)) return null;
  const frameOf = (move: Move, progress: number): Shown => {
    const anim = `${body}_${move}`;
    return {
      anim,
      frame: Math.max(0, Math.min(frames(anim) - 1, Math.floor(progress * frames(anim)))),
      frameSeconds: 0,
    };
  };
  const loop = (move: Move, frameSeconds: number): Shown => ({ anim: `${body}_${move}`, frame: null, frameSeconds });
  const fight = doing.fight;
  if (fight) {
    switch (fight.kind) {
      case 'dead':
        return frameOf('death', fight.progress);
      case 'down':
      case 'struck':
        return frameOf('hurt', fight.progress);
      case 'windup':
      case 'draw':
        return frameOf('attack', fight.progress * TELL_SHARE);
      case 'overreach':
        return frameOf('attack', 1);
      case 'dodge':
        return loop('walk', RUN_FRAME_S);
      default:
        return loop('idle', IDLE_FRAME_S);
    }
  }
  if (doing.blow && !doing.blow.reload) return frameOf('attack', doing.blow.progress);
  if (doing.moving) return loop('walk', doing.running ? RUN_FRAME_S : WALK_FRAME_S);
  return loop('idle', IDLE_FRAME_S);
}
