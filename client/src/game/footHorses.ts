// Everyone's horse on foot, as the room tells of it (crates/room/src/horses.rs): each standing or galloping drawn by
// itself, as its rider's dress draws it, closing on where the room last said it was; the glass over the player's own
// standing horse, and E within reach of it rides it; the player mounted as their own reaches their side, called; a
// ride the room did not take let go of; and the whistle asked of the room as it begins, and heard where anyone
// whistles (`whistleSounds.ts`).

import { type Marked, OVER_HEAD_M } from '../combat/marksOver.ts';
import { bardingLayer } from '../forge/cosmetics.ts';
import { HORSE_LAYER } from '../forge/looks.ts';
import { ASKS, type GearAsk } from '../network/gearMessages.ts';
import type { SeenHorse } from '../network/horseMessages.ts';
import { animaHolds } from '../player/animaShown.ts';
import type { CardAt, Cards } from '../player/cards.ts';
import type { Dress } from '../player/dressing.ts';
import { cardStand, viewOf } from '../player/figures.ts';
import type { Walker } from '../player/walker.ts';
import { WHISTLE_MOVE } from '../player/walker.ts';
import type { Use } from './footGear.ts';
import { SEARCH_PICTURE } from './overheadMarks.ts';
import { worldOutput } from './uiSounds.ts';
import { WhistleSounds } from './whistleSounds.ts';

type Point = readonly [number, number, number];

/** How near their own standing horse a player stands for E to ride it, metres, flat and up or down: inside the room's
 *  `RIDE_M`, so a ride the page begins is one the room takes. */
export const RIDE_OFFER_M = 2.5;
const RIDE_RISE_M = 2;
/** How long a ride the page began may go untaken by the room before the page lets it go, seconds: past a slow link's
 *  round trip. And how long a horse called to the player's side waits to be mounted (the room's `CALLED_TICKS`), in
 *  which the page mounts them once. */
export const UNTAKEN_S = 2;
const CALLED_S = 3;
/** How high over a horse's feet its glass stands, metres: over its head. And how far to its rider's right it stands
 *  as they get down, as the room stands it (`ASIDE_M`). */
const HORSE_TOP_M = 1.9;
const ASIDE_M = 0.9;
/** How fast a drawn horse closes on where the room last said it stood (a share a second), and how far off it is
 *  set there at once, metres. */
const EASE_HZ = 12;
const SET_M = 6;
/** How long a frame of a standing and a galloping horse shows, seconds: as the rider's (`playerMoves.ts`). */
const FRAME_S = { standing: 0.25, galloping: 0.0625 } as const;
/** The card numbers a horse alone is kept by, below every figure's, never twice in the page's life: every room numbers
 *  its riders afresh, and the forge keeps each card number's last card, so a number used again would first show the
 *  horse of the room left. */
let horseCards = -3_000_000;

/** The next horse's card number. */
function nextHorseCard(): number {
  horseCards -= 1;
  return horseCards + 1;
}

/** The fight as the horses read it: the player's number, what the room shows every other player doing, the player's
 *  own fighter as it last stood, whether they hold a revive (`footRevive.ts`), and the way to ask the room. */
export interface HorseFight {
  readonly player: number;
  readonly others: ReadonlyMap<number, { readonly anim: string; readonly body: { x: number; y: number; z: number } }>;
  readonly own: {
    readonly action: { readonly kind: string };
    readonly statuses?: { readonly tempest: number; readonly lashes: number };
  } | null;
  readonly reviving: boolean;
  askGear(asked: GearAsk): void;
}

/** How a frame is shown: the forge, the eye, the page's clock and the frame's length, whether play is paused, and
 *  whether the player holds E. */
export interface HorsesShown {
  readonly forge: Cards;
  readonly eye: Point;
  readonly clock: number;
  readonly seconds: number;
  readonly quiet: boolean;
  readonly holding: boolean;
}

/** The player's own horse as the room told of it, standing within reach of their feet; null for none. */
export function horseInReach(horses: readonly SeenHorse[], player: number, feet: Point): SeenHorse | null {
  const own = horses.find((horse) => horse.player === player);
  if (!own || own.galloping) return null;
  const near = Math.hypot(own.at[0] - feet[0], own.at[1] - feet[1]) <= RIDE_OFFER_M;
  return near && Math.abs(own.at[2] - feet[2]) <= RIDE_RISE_M ? own : null;
}

/** The horses on foot, frame by frame. */
export class FootHorses {
  private readonly drawn = new Map<number, { x: number; y: number; z: number }>();
  /** Each rider's horse's card number, while it is drawn. */
  private readonly cardOf = new Map<number, number>();
  private readonly sounds = new WhistleSounds(worldOutput);
  /** The page's clock when it last began a ride, which the room is given `UNTAKEN_S` to take. */
  private rodeAt = Number.NEGATIVE_INFINITY;
  private clock = 0;
  /** Whether the player rode last frame; and the page's clock as they last got down, with their horse where the room
   *  stands it then, drawn until the room tells of it. */
  private rode = false;
  private gotDown: { readonly clock: number; readonly horse: SeenHorse } | null = null;
  /** What E does at the player's own standing horse: rides it. */
  use: Use | null = null;

  /** One frame of the horses the room told of (`horses`), each in its rider's dress (`dressOf` for another's): the
   *  room told of a whistle begun, the player mounted on their horse called to their side while they are free (on
   *  their feet, doing nothing of the fight's, not holding E), got down to revive, a ride the room did not take let go
   *  of, E's ride offered, and every horse's card and the glass over the player's own while they are on foot. */
  frame(
    walker: Walker,
    fight: HorseFight,
    horses: readonly SeenHorse[],
    people: { dressOf(player: number): Dress | null },
    shown: HorsesShown,
  ): { readonly cards: CardAt[]; readonly marks: Marked[] } {
    const { player } = fight;
    this.clock = shown.clock;
    const body = walker.player.body;
    const feet: Point = [body.x, body.y, body.z];
    const own = horses.find((horse) => horse.player === player) ?? null;
    // A whistle while the horse is already on its way is none, as the room has it: none begins from the next frame.
    walker.whistle.coming = !!own?.galloping;
    const began = walker.whistle.takeBegun() && !own?.galloping;
    if (own?.galloping) walker.whistle.stop();
    if (began) fight.askGear({ kind: ASKS.whistle });
    const whistlers = [...fight.others].flatMap(([id, seen]) =>
      seen.anim === WHISTLE_MOVE ? [{ id, at: [seen.body.x, seen.body.y, seen.body.z] as const }] : [],
    );
    this.sounds.frame(began ? feet : null, whistlers, { ear: shown.eye, quiet: shown.quiet });
    const reach = horseInReach(horses, player, feet);
    // E held from before a revive is taken up gets the rider down, as E pressed does for every use (`Foot.use`).
    if (fight.reviving) walker.getDown();
    // Tempest or the Lashes hold the hands: no ride is offered or taken, as the room refuses one.
    const held = animaHolds(fight.own);
    const free = body.mode === 'ground' && (!fight.own || fight.own.action.kind === 'idle') && !shown.holding && !held;
    // Mounted once as it comes called: a ride the room did not take is not tried again while it waits.
    const tried = shown.clock - this.rodeAt <= CALLED_S;
    if (reach?.called && !walker.player.mounted && free && !tried) this.ride(walker);
    if (own && shown.clock - this.rodeAt > UNTAKEN_S) walker.getDown();
    this.use =
      reach && !walker.player.mounted && !held
        ? { words: 'Ride your horse', run: () => this.ride(walker), at: [reach.at[0], reach.at[1]] }
        : null;
    const mine = this.mine(walker, own, player, shown.clock);
    const marks: Marked[] =
      mine && !mine.galloping
        ? [{ picture: SEARCH_PICTURE, at: [mine.at[0], mine.at[1], mine.at[2] + HORSE_TOP_M + OVER_HEAD_M] }]
        : [];
    const dressOf = (rider: number) => (rider === player ? walker.you.dress : people.dressOf(rider));
    const drawn = [...(mine ? [mine] : []), ...horses.filter((horse) => horse.player !== player)];
    return { cards: this.cards(drawn, dressOf, shown), marks };
  }

  /** The player's own horse as drawn: none while they ride (it is their figure, whatever the room last said); as they
   *  get down, beside them until the room tells of it; else as the room tells (`own`). */
  private mine(walker: Walker, own: SeenHorse | null, player: number, clock: number): SeenHorse | null {
    const { mounted, body, facing } = walker.player;
    if (this.rode && !mounted) {
      const hooves = [body.x + Math.cos(facing) * ASIDE_M, body.y + Math.sin(facing) * ASIDE_M, body.z] as const;
      this.gotDown = { clock, horse: { player, at: hooves, facing, galloping: false, called: false } };
    }
    this.rode = mounted;
    const told = own ?? (this.gotDown && clock - this.gotDown.clock <= UNTAKEN_S ? this.gotDown.horse : null);
    return mounted ? null : told;
  }

  /** Lets go of every horse's card as the player leaves the room: its numbers are never used again. */
  leave(forge: Pick<Cards, 'forget'>): void {
    for (const numbered of this.cardOf.values()) forge.forget(numbered);
    this.cardOf.clear();
    this.drawn.clear();
  }

  /** Rides the player's own horse, the weapon put away, and gives the room `UNTAKEN_S` to take it. */
  private ride(walker: Walker): void {
    walker.player = { ...walker.player, mounted: true, drawn: false };
    this.rodeAt = this.clock;
  }

  /** Each horse's card: its rider's horse and barding alone, standing or galloping, eased toward the room's word. */
  private cards(
    horses: readonly SeenHorse[],
    dressOf: (rider: number) => Dress | null,
    { forge, eye, seconds, clock }: HorsesShown,
  ): CardAt[] {
    const cards: CardAt[] = [];
    const seen = new Set<number>();
    for (const horse of horses) {
      seen.add(horse.player);
      const [x, y, z] = horse.at;
      let drawn = this.drawn.get(horse.player);
      const far = drawn ? Math.hypot(drawn.x - x, drawn.y - y, drawn.z - z) : Number.POSITIVE_INFINITY;
      if (!drawn || far > SET_M) this.drawn.set(horse.player, (drawn = { x, y, z }));
      const share = Math.min(1, seconds * EASE_HZ);
      Object.assign(drawn, { x: drawn.x + (x - drawn.x) * share, y: drawn.y + (y - drawn.y) * share });
      drawn.z += (z - drawn.z) * share;
      const dress = dressOf(horse.player);
      if (!dress) continue;
      const anim = horse.galloping ? 'horsegallop' : 'horseidle';
      const frames = forge.frames(dress.body, anim);
      const frame = Math.floor(clock / FRAME_S[horse.galloping ? 'galloping' : 'standing']) % frames;
      const { view, flip } = viewOf(horse.facing, drawn.x, drawn.y, eye[0], eye[1]);
      const barding = bardingLayer(dress.outfit.barding);
      const alone = barding ? [HORSE_LAYER, barding] : [HORSE_LAYER];
      const hooves: Point = [drawn.x, drawn.y, drawn.z];
      const numbered = this.cardOf.get(horse.player) ?? nextHorseCard();
      this.cardOf.set(horse.player, numbered);
      const card = forge.card(numbered, dress, anim, view, frame, flip, 0, hooves, alone);
      if (card) cards.push({ card, ...cardStand(drawn.x, drawn.y, eye[0], eye[1]), z: drawn.z, flip });
    }
    for (const id of this.drawn.keys())
      if (!seen.has(id)) {
        this.drawn.delete(id);
        const numbered = this.cardOf.get(id);
        if (numbered !== undefined) forge.forget(numbered);
        this.cardOf.delete(id);
      }
    return cards;
  }
}
