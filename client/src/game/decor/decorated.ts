// Which dwelling a player on foot stands in, as `dwellingHere.ts` keeps them, for the placer's module to draw it by
// (`guild/decorPlacing.ts` `propsHere`); a module of its own, so the two never wait on each other to load.
import type { EventProp } from '../../city/eventProps.ts';

/** A space decorated where the player stands, as the game draws it: its props, given the place's own and the player's
 *  feet, the way they face and how high their feet stand. */
export interface Decorated {
  props(
    besides?: readonly EventProp[],
    feet?: readonly [number, number],
    facing?: number,
    z?: number,
  ): readonly EventProp[];
}

let lookup: (foot: object) => Decorated | null = () => null;

/** The dwelling the player on `foot` stands in, if any. */
export const decoratedIn = (foot: object): Decorated | null => lookup(foot);

/** Says how to find the dwelling a player on foot stands in. */
export function decoratedBy(finding: (foot: object) => Decorated | null): void {
  lookup = finding;
}
