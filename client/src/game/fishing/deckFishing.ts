// The rod off the player's own deck at sea, as the page plays it: the same line as ashore (`footFishing.ts`), each
// step of the walk carrying its buttons, the spot judged as the sea judges it (crates/room/src/sea_angling.rs: the rod
// held, the ship at rest and in no fight, the look's cast point off the deck over the sea), and every deck line near
// laid into the world from its ship's deck as that ship lies.
import type { SeenAngler } from '../../network/anglerMessages.ts';
import type { GearState } from '../../network/gearMessages.ts';
import type { SeenShip } from '../../network/messages.ts';
import { startCombatRules } from '../../rules/combatRules.ts';
import { type Deck, deckToWorld, type Lying } from '../../ships/deck.ts';
import type { EventProp } from '../../city/eventProps.ts';
import type { ShipPlace } from '../../ships/shipView.ts';
import type { Use } from '../footGear.ts';
import { FootFishing } from './footFishing.ts';

type Point = readonly [number, number, number];

/** The cast's point stands this far ahead along the look, and off the deck's edge by this much before it is over the
 *  sea, metres (crates/fishing/src/tuning.rs `CAST_AHEAD_M`, sea_angling.rs `OFF_DECK_M`). */
const CAST_AHEAD_M = 3;
const OFF_DECK_M = 0.2;
/** The refusals' answer numbers the page gives its own judgement of the spot (`gear::Refusal` plus one). */
const NO_WATER = 189;
const IN_FIGHT = 191;
const NOT_AT_REST = 195;

/** What the deck's fishing hears of the sea room: every deck line, the player's number and their last step taken, the
 *  ships (theirs and the others'), whether they fight, and their gear. */
export interface DeckFishingRoom {
  readonly anglers: readonly SeenAngler[];
  readonly own: number;
  readonly onDeck: { readonly acknowledged: number } | null;
  readonly ownShip: SeenShip | null;
  readonly others: readonly SeenShip[];
  readonly fighting: boolean;
  readonly gearSent: GearState | null;
  readonly schools?: readonly (readonly [number, number])[];
  takeCastRefused?(): number | null;
}

/** Whether a room tells of deck lines: the sea's, not a stand-in's. */
export const fishesAt = <Room extends object>(room: Room | null): room is Room & DeckFishingRoom =>
  room !== null && 'anglers' in room;

/** Why the sea would refuse a cast from (x, y) on `deck` looking along `yaw` with the ship at rest or not and in a
 *  fight or not, as its answer's number; 0 where it takes one. The rod held is asked apart. */
export function deckSpot(
  deck: Deck,
  [x, y]: readonly [number, number],
  yaw: number,
  atRest: boolean,
  fighting: boolean,
) {
  const [east, south] = [deck.west + deck.cell * deck.columns, deck.north + deck.cell * deck.rows];
  const [aheadX, aheadY] = [x + Math.sin(yaw) * CAST_AHEAD_M, y - Math.cos(yaw) * CAST_AHEAD_M];
  const onDeck =
    aheadX > deck.west - OFF_DECK_M &&
    aheadX < east + OFF_DECK_M &&
    aheadY > deck.north - OFF_DECK_M &&
    aheadY < south + OFF_DECK_M;
  if (fighting) return IN_FIGHT;
  if (!atRest) return NOT_AT_REST;
  return onDeck ? NO_WATER : 0;
}

/** A point of another's deck (`[x, y, z]` in its frame) in the world, on their ship as it was `drawn`, riding the
 *  swell, at the size the sea draws ships (`lying`'s scale). */
export function onDrawnShip(lying: Lying, drawn: ShipPlace, [x, y, z]: Point): Point {
  const { x: shipX, y: shipY, z: heave, heading, pitch, roll } = drawn;
  return deckToWorld({ ...lying, x: shipX, y: shipY, heading, heave, pitch, roll }, x, y, z);
}

export class DeckFishing {
  /** The line, once the room's module has come. */
  fishing: FootFishing | null = null;

  constructor(module: Promise<WebAssembly.Module>) {
    void module.then((compiled) => (this.fishing = new FootFishing(startCombatRules(compiled))));
  }

  /** Each step's rod buttons (`DeckWalk.angling`). */
  readonly tick = (sequence: number, yaw: number): number => this.fishing?.tick(sequence, yaw, false).rod ?? 0;

  /** One frame walking the deck: the room's word on the lines heard, and the Use to offer (a cast, the strike or the
   *  reel), with Use held for it when it is the one offered. */
  frame(
    room: DeckFishingRoom,
    deck: Deck,
    player: { readonly body: { readonly x: number; readonly y: number; readonly z: number }; readonly yaw: number },
    use: { readonly held: boolean; readonly able: boolean; readonly menu: boolean },
  ): Use | null {
    const fishing = this.fishing;
    if (!fishing) return null;
    fishing.heard(room.anglers, room.own, room.onDeck?.acknowledged ?? 0);
    const { body, yaw } = player;
    const atRest = (room.ownShip?.pace ?? 1) === 0;
    const spot = deckSpot(deck, [body.x, body.y], yaw, atRest, room.fighting);
    const here = { feet: [body.x, body.y, body.z] as const, yaw, pitch: 0, mounted: false, social: false, pond: false };
    const rod = { rod: room.gearSent?.rod === true, skin: room.gearSent?.rodSkin ?? 0 };
    const offered = fishing.offer({ ...here, ...rod, able: use.able, menu: use.menu, spot });
    fishing.hold(use.held && offered !== null);
    return offered;
  }

  /** Every deck line near laid into the world, at `now` seconds, seen from `eye`: the player's own on their ship as it
   *  `lying` lies, every other's on that player's ship as it was drawn, riding the swell. */
  world(
    room: DeckFishingRoom,
    lying: Lying,
    eye: Point,
    now: number,
    ownTip: Point | null = null,
    drawnShipOf: (player: number) => ShipPlace | null = () => null,
  ): { props: EventProp[]; marks: number[] } {
    if (!this.fishing) return { props: [], marks: [] };
    const toWorld = (player: number, [x, y, z]: Point): Point | null => {
      if (player === room.own) return deckToWorld(lying, x, y, z);
      // Another's ship where it was drawn, riding the swell; none where it is not drawn.
      const drawn = drawnShipOf(player);
      return drawn ? onDrawnShip(lying, drawn, [x, y, z]) : null;
    };
    return this.fishing.world(eye, now, ownTip, false, { surface: 0, toWorld, scale: lying.scale });
  }
}
