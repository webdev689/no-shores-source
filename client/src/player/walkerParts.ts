import type { Climb } from '../firstperson/climbHands.ts';
import type { FirstPersonState } from '../firstperson/firstPerson.ts';
import type { Outfit } from '../forge/outfit.ts';
import type { Body } from '../rules/movementRules.ts';
import type { Dress } from './dressing.ts';

/** The strokes struck so far after this frame's swing: a swing begins where there was none, or where the last one
 *  ended and the next began within the frame (its progress went back). */
export function strokesAfter(strokes: number, swingWas: number | null, progress: number | null): number {
  return progress !== null && (swingWas === null || progress < swingWas) ? strokes + 1 : strokes;
}

/** The dress the figure shows: on a wall or a ledge the hands hold on, so the weapon is worn, not held. */
export function shownDress(dress: Dress, holding: boolean): Dress {
  return holding ? dress : { ...dress, outfit: { ...dress.outfit, drawn: false } };
}

/** The same dress with its weapon the other way, drawn or put away, so the figure is warmed both ways; null with
 *  nothing in either hand, which draws the same either way. */
export function otherHand(dress: Dress): Dress | null {
  const { outfit } = dress;
  return outfit.right === null && outfit.left === null
    ? null
    : { ...dress, outfit: { ...outfit, drawn: !outfit.drawn } };
}

/** Whether the figure and the hands hold the weapon out in a fight this frame. While the rules are busy they keep the
 *  weapon the frame before held (`kept`): they take up another only at rest. The drink's flask takes the hands, so it
 *  is put away while a drink lasts; and the frame after one (`drank`) it comes from the player's own dress (`worn`), as
 *  the frame before had it put away only for the drink. */
export function drawnInFight(hands: {
  readonly holding: boolean;
  readonly kept: boolean;
  readonly worn: boolean;
  readonly drinking: boolean;
  readonly drank: boolean;
}): boolean {
  return hands.holding && !hands.drinking && (hands.drank ? hands.worn : hands.kept);
}

/** The faction, by its key, whose own colour each part of the first person wears: the gauntlets, the boots and each
 *  hand's weapon, as the outfit names it for the layer it is drawn with (gearLooks.ts). */
export function ownColours(outfit: Outfit): NonNullable<FirstPersonState['own']> {
  const named = (layer: string | null | undefined) => (layer ? outfit.dyes[layer] : undefined);
  const { gauntlets, boots } = outfit.armour;
  const own = {
    hands: named(gauntlets && `gauntlets_${gauntlets}`),
    feet: named(boots && `boots_${boots}`),
    right: named(outfit.right),
    left: named(outfit.left),
  };
  return Object.fromEntries(Object.entries(own).filter(([, key]) => key !== undefined));
}

/** The climb a body is on, as the first person's hands follow it; null off a wall. */
export function climbOf(body: Body): Climb | null {
  if (body.mode !== 'hang' && body.mode !== 'climb' && body.mode !== 'mantle' && body.mode !== 'vault') return null;
  const { over } = body;
  return {
    mode: body.mode,
    feet: [body.x, body.y, body.z],
    wall: body.facing,
    over: over?.progress ?? 0,
    rise: over ? over.to[2] - over.from[2] : 0,
  };
}

/** The dress shown while an Anima holds the hands: the weapon put away, whatever the fight's rules hold. */
export const underAnima = (worn: Dress): Dress => ({ ...worn, outfit: { ...worn.outfit, drawn: false } });
