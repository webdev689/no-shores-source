// The pictures the first person wants on the screen, and those wanted alike whatever the hands hold: the hands run
// empty, and the healing flask.
import type { ScreenQuad } from './firstPersonView.ts';
import { type FrameSource, type Picture, type Worn, runPicture } from './fpFrames.ts';
import { atOwnPlace } from './fpPlaces.ts';
import type { Hand } from './handsLaw.ts';
import { flaskPicture } from './heldPictures.ts';
import type { Knuckle } from './animaHands.ts';

/** A picture wanted on the screen: what names it, how it is composed, where it lies once it is, where on it a
 *  ranged weapon's muzzle (or its arrow's head) is, and for a weapon the hand that holds it, which may glow. */
export interface Wanted {
  readonly key: string;
  readonly ask: () => Promise<Picture | null>;
  readonly place: (picture: Picture) => Omit<ScreenQuad, 'texture'>;
  readonly tip?: readonly [number, number];
  readonly hand?: Hand;
  /** Where on a fist's picture a lash leaves it, under the Shadow Lashes (`animaHands.ts`). */
  readonly knuckle?: Knuckle;
  /** Held still on the screen, never swayed: a hand on a wall's stone, the horse and its reins. */
  readonly still?: true;
}

/** Each empty hand at the run's frame `frame`, the left given `left`. */
export function runWanted(source: FrameSource, worn: Worn, frame: number, left: boolean, drop: number): Wanted {
  return {
    key: `run|${worn.hands}|${frame}`,
    ask: () => runPicture(source, worn.hands, frame),
    place: atOwnPlace(left, drop),
  };
}

/** The healing flask in the right hand at the drink's frame `frame`. */
export function flaskWanted(source: FrameSource, worn: Worn, frame: number, drop: number): Wanted {
  return {
    key: `flask|${worn.hands}|${frame}`,
    ask: () => flaskPicture(source, worn.hands, frame),
    place: atOwnPlace(false, drop),
  };
}
