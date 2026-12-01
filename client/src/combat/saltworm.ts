// The fight's side of Saltfang's hidden mission (crates/room/src/saltfang.rs): the Saltworm Warrens' hollow wall, a
// still foe the room stands that the page draws as no figure and marks with no plate, sounding hollow as it is
// struck; and the Old Saltworm, drawn from its own forge pictures once published (tools/lattice/saltworm.py), else as
// its stand-in.
import type { LatticeKind } from './lattice.ts';
import { type Dress, plainDress } from '../player/dressing.ts';

/** The name the room gives the hollow wall's foe (`HOLLOW_WALL`). */
export const HOLLOW_WALL = 'Worm-Bored Wall';
/** The Old Saltworm's number in the rules' roster, and the body its forge pictures are published under. */
export const OLD_SALTWORM = 54;
export const SALTWORM_BODY = 'saltworm';
/** The worm as its own pictures play it, by the Lattice's move table (`latticeMove`): no crystal of its own. */
export const SALTWORM_KIND: LatticeKind = { body: SALTWORM_BODY, strain: 'red', scale: 1 };
/** The hollow wall's knock as it is struck: a wooden knock already published, played low, so it booms hollow. */
export const HOLLOW_KNOCK = { cue: 'amb.sea.block.knock', rate: 0.5 } as const;

/** Whether a foe is the hollow wall, which stands as no figure and no plate. */
export const isHollowWall = (foe: { readonly name?: string | null }): boolean => foe.name === HOLLOW_WALL;

/** The Old Saltworm's stand-in until its forge pictures are published: a plain bare figure in the salt's dun and
 *  grey, nothing in its hands, drawn a Miniboss's size, so the fight reads while its art waits. */
export const SALTWORM_STAND_IN: Dress = {
  ...plainDress('human', 0.2),
  outfit: {
    ...plainDress('human', 0.2).outfit,
    dyes: { shirt_long_v: 'Grey', breeches: 'LightBrown', boots: 'DarkBrown' },
    right: null,
    left: null,
    drawn: false,
  },
};
