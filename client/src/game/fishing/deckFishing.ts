// The rod off the player's own deck at sea, as the page plays it: the line ashore (`footFishing.ts`) on the deck's own
// frame, E offering a cast where the look meets the sea off the deck (crates/room/src/sea_angling.rs
// `looks_off_deck`), each step of the walk carrying the rod's buttons. The sea judges the rest, the ship at rest
// among it, and tells a cast it refuses (`seaWord.ts`). Every deck line the sea tells of is laid into the world from
// its ship's deck as that ship lies.
import { screenMuzzle } from '../../combat/tracers.ts';
import type { LinesHeard } from '../../network/anglerMessages.ts';
import type { SeenShip } from '../../network/messages.ts';
import type { FishingRules } from '../../rules/fishingRules.ts';
import { deckToWorld, type Lying, worldToDeck } from '../../ships/deck.ts';
import type { ShipPlace } from '../../ships/shipView.ts';
import type { Shot } from '../camera.ts';
import type { Use } from '../footGear.ts';
import { FootFishing } from './footFishing.ts';

type Point = readonly [number, number, number];

/** What the deck's fishing hears of the sea room: every deck line with the player's last step taken, the player's
 *  number, their ship (its hull, where it is and its pace, 0 at rest) and the rod's skin they wear. */
export interface DeckFishingRoom {
  readonly lines: LinesHeard;
  readonly own: number;
  readonly ownShip: Pick<SeenShip, 'hull' | 'x' | 'y' | 'pace'> | null;
  readonly gearSent: { readonly rodSkin?: number } | null;
}

/** Whether a room tells of deck lines: the sea's, not a stand-in's. */
export const fishesAt = <Room extends object>(room: Room): room is Room & DeckFishingRoom =>
  'lines' in room && 'own' in room && 'ownShip' in room;

/** Where the player stands on their deck this frame: their feet in its frame, Use held, the menu open, and whether
 *  another use stands within reach (the wheel's, the cabin's), which comes first. */
export interface DeckHere {
  readonly feet: Point;
  readonly held: boolean;
  readonly menu: boolean;
  readonly other: boolean;
}

/** A ship as the sea last drew it, as its deck lies in the world. */
const lyingOf = ({ x, y, z, heading, pitch, roll, scale = 1 }: ShipPlace): Lying => ({
  ...{ x, y, heading, scale, pitch, roll },
  heave: z,
});

/** In the first person, where the hand draws the rod's tip (a point on the design screen) lies in the deck's frame as
 *  it `lying` lies: carried out from the eye of `shot` (world metres) as a muzzle is (`screenMuzzle`), then into the
 *  deck's frame, which the line's points are laid out of. */
export const deckTip =
  (shot: Pick<Shot, 'eye' | 'yaw' | 'pitch'>, lying: Lying, aspect: number) =>
  (design: readonly [number, number]): Point => {
    const [targetX, targetY, targetZ] = shot.eye;
    const orbit = { targetX, targetY, targetZ, yaw: shot.yaw, pitch: shot.pitch, distance: 0 };
    return worldToDeck(lying, ...screenMuzzle(orbit, aspect, design));
  };

export class DeckFishing {
  /** The line, as ashore, its sea the water off the deck of the hull last walked. */
  readonly fishing: FootFishing;
  private hull = 0;

  constructor(rules: Pick<FishingRules, 'fishStep' | 'offDeck'>) {
    this.fishing = new FootFishing({
      fishStep: (...asked) => rules.fishStep(...asked),
      seaAhead: (feet, yaw) => rules.offDeck(this.hull, [feet[0], feet[1]], yaw),
    });
  }

  /** Each step's rod buttons (`DeckWalk.angling`), its look along the deck. */
  readonly tick = (sequence: number, yaw: number): number => this.fishing.tick(sequence, yaw, 0, false).rod;

  /** One frame walking the deck, at `clock` seconds: the room's word on the lines heard, and the Use E offers (a
   *  cast, the strike or the reel), none where another use within reach comes first. */
  frame(room: DeckFishingRoom, here: DeckHere, clock: number): Use | null {
    this.hull = room.ownShip?.hull ?? 0;
    this.fishing.heard(room.lines, room.own, clock);
    const gear = { nodes: [], rodSkin: room.gearSent?.rodSkin ?? 0 };
    const { feet, held, menu } = here;
    const other: Use | null = here.other ? { words: '', run: () => undefined } : null;
    const afoot = { feet, held, menu, able: !menu, mounted: false, island: false, social: false, gear };
    const offered = this.fishing.frame(afoot, other);
    return offered === other ? null : offered;
  }

  /** Every deck line near as marks seen from `eye` (world metres) at `now`: the player's own on their deck as it
   *  `lying` lies, from the rod's tip `tipAt` gives in its frame in the first person (`deckTip`), else the figure's;
   *  another's on that player's ship as `drawnOf` last drew it, none where it is not drawn. */
  marks(
    room: DeckFishingRoom,
    eye: Point,
    now: number,
    lying: Lying,
    drawnOf: (player: number) => ShipPlace | null,
    tipAt: ((design: readonly [number, number]) => Point) | null = null,
  ): number[] {
    const lyingAt = (player: number): Lying | null => {
      const drawn = player === room.own ? lying : drawnOf(player);
      return drawn && ('heave' in drawn ? drawn : lyingOf(drawn));
    };
    const placed = {
      at: (player: number, [x, y, z]: Point) => {
        const ship = lyingAt(player);
        return ship && deckToWorld(ship, x, y, z);
      },
      // The float lies on the sea at 0 m, not at the ship's waterline the swell lifts or sinks.
      sea: (player: number) => {
        const ship = lyingAt(player);
        return ship ? -ship.heave / ship.scale : 0;
      },
    };
    return this.fishing.marks(eye, now, () => null, tipAt, placed);
  }
}
