// The pictures the first person wants on the screen, and those wanted alike whatever the hands hold: the hands run
// empty, the healing flask, the hands on a wall, and the horse and its reins from the saddle.
import { type ClimbShown, GRIP, REACH_HEIGHT } from './climbHands.ts';
import { climbFrame, climbPicture, climbPlace } from './climbing.ts';
import type { ScreenQuad } from './firstPersonView.ts';
import { type FrameSource, type Picture, type Worn, runPicture } from './fpFrames.ts';
import { atOwnPlace, holds } from './fpPlaces.ts';
import type { Hand, HandsPlan } from './handsLaw.ts';
import { type RideShot, type Side, horsePicture, reinPicture, ridePlace } from './riding.ts';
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

/** What the horse's picture from the saddle is kept by begins so: it never takes a dye. */
export const HORSE_KEY = 'ride|';
const SIDES: readonly [Side, Hand][] = [
  ['R', 'right'],
  ['L', 'left'],
];

/** The hands on a wall as the climb places them (`shown`): each fist, opening as it reaches or lets go, and the arm
 *  reaching out while the look is away from the wall. */
export function climbWanted(source: FrameSource, shown: ClimbShown, worn: Worn): Wanted[] {
  const wanted: Wanted[] = shown.grips.map((grip) => {
    const frame = climbFrame(grip.open);
    return {
      key: `grip|${frame}|${worn.hands}`,
      ask: () => climbPicture(source, frame, worn.hands),
      place: climbPlace('grip', grip.hand, grip.x, grip.y, GRIP.height),
      still: true,
    } as const;
  });
  const { reach } = shown;
  if (!reach) return wanted;
  const frame = climbFrame(reach.open, 'reach');
  wanted.push({
    key: `reach|${frame}|${worn.hands}`,
    ask: () => climbPicture(source, frame, worn.hands, 'reach'),
    place: climbPlace('reach', reach.hand, reach.x, reach.y, REACH_HEIGHT),
    still: true,
  });
  return wanted;
}

/** The horse from the saddle in its `horse` coat and barding, and each hand `plan` leaves free on its rein: a weapon
 *  takes the right hand, and a weapon, a shield or a light the left. */
export function rideWanted(
  source: FrameSource,
  shot: RideShot,
  worn: Worn,
  plan: HandsPlan | null,
  horse: { readonly coat: string | null; readonly barding: string | null },
): Wanted[] {
  const busy: Record<Hand, boolean> = { right: holds(plan?.right), left: holds(plan?.left) || !!plan?.held };
  const { coat, barding } = horse;
  const ridden = {
    key: `${HORSE_KEY}${shot.key}|${coat}|${barding}`,
    ask: () => horsePicture(source, shot, coat, barding),
    place: ridePlace(false),
    still: true as const,
  };
  const reins = SIDES.filter(([, hand]) => !busy[hand]).map(([side]) => ({
    key: `rein|${shot.key}|${side}|${worn.hands}`,
    ask: () => reinPicture(source, shot, side, worn.hands),
    place: ridePlace(side === 'L'),
    still: true as const,
  }));
  return [ridden, ...reins];
}
