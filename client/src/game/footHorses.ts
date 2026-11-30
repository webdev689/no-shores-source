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
const RIDE_RISE_M = 1.5;
/** How long a ride the page began may go untaken by the room before the page lets it go, seconds: past a slow link's
 *  round trip. And how long a horse called to the player's side waits to be mounted (the room's `CALLED_TICKS`), in
 *  which the page mounts them once. */
export const UNTAKEN_S = 2;
const CALLED_S = 3;
/** How high over a horse's feet its glass stands, metres: over its head. */
const HORSE_TOP_M = 1.9;
/** How fast a drawn horse closes on where the room last said it stood (a share a second), and how far off it is
 *  set there at once, metres. */
const EASE_HZ = 12;
const SET_M = 6;
/** How long a frame of a standing and a galloping horse shows, seconds: as the rider's (`playerMoves.ts`). */
const FRAME_S = { standing: 0.25, galloping: 0.0625 } as const;
/** The card numbers a horse alone is kept by, below every figure's. */
const HORSE_CARDS = -3_000_000;

/** The fight as the horses read it: the player's number, what the room shows every other player doing, the player's
 *  own fighter as it last stood, and the way to ask the room. */
export interface HorseFight {
  readonly player: number;
  readonly others: ReadonlyMap<number, { readonly anim: string; readonly body: { x: number; y: number; z: number } }>;
  readonly own: { readonly action: { readonly kind: string } } | null;
  askGear(asked: GearAsk): void;
}

/** How a frame is shown: the forge, the eye, the page's clock and the frame's length, and whether play is paused. */
export interface HorsesShown {
  readonly forge: Cards;
  readonly eye: Point;
  readonly clock: number;
  readonly seconds: number;
  readonly quiet: boolean;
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
  private readonly sounds = new WhistleSounds(worldOutput);
  /** The page's clock when it last began a ride, which the room is given `UNTAKEN_S` to take. */
  private rodeAt = Number.NEGATIVE_INFINITY;
  private clock = 0;
  /** What E does at the player's own standing horse: rides it. */
  use: Use | null = null;

  /** One frame of the horses the room told of (`horses`), each in its rider's dress (`dressOf` for another's): the
   *  room told of a whistle begun, the player mounted on their horse called to their side while they are free (on
   *  their feet, doing nothing of the fight's), a ride the room did not take let go of, E's ride offered, and every
   *  horse's card and the glass over the player's own. */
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
    // A whistle while the horse is already on its way is none, as the room has it.
    const began = walker.whistle.takeBegun() && !own?.galloping;
    if (own?.galloping) walker.whistle.stop();
    if (began) fight.askGear({ kind: ASKS.whistle });
    const whistlers = [...fight.others].flatMap(([id, seen]) =>
      seen.anim === WHISTLE_MOVE ? [{ id, at: [seen.body.x, seen.body.y, seen.body.z] as const }] : [],
    );
    this.sounds.frame(began ? feet : null, whistlers, shown.quiet);
    const reach = horseInReach(horses, player, feet);
    const free = body.mode === 'ground' && (!fight.own || fight.own.action.kind === 'idle');
    // Mounted once as it comes called: a ride the room did not take is not tried again while it waits.
    const tried = shown.clock - this.rodeAt <= CALLED_S;
    if (reach?.called && !walker.player.mounted && free && !tried) this.ride(walker);
    if (own && shown.clock - this.rodeAt > UNTAKEN_S) walker.getDown();
    this.use = reach && !walker.player.mounted ? { words: 'Ride your horse', run: () => this.ride(walker) } : null;
    const marks: Marked[] =
      own && !own.galloping
        ? [{ picture: SEARCH_PICTURE, at: [own.at[0], own.at[1], own.at[2] + HORSE_TOP_M + OVER_HEAD_M] }]
        : [];
    const dressOf = (rider: number) => (rider === player ? walker.you.dress : people.dressOf(rider));
    return { cards: this.cards(horses, dressOf, shown), marks };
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
      const card = forge.card(HORSE_CARDS - horse.player, dress, anim, view, frame, flip, 0, hooves, alone);
      if (card) cards.push({ card, ...cardStand(drawn.x, drawn.y, eye[0], eye[1]), z: drawn.z, flip });
    }
    for (const id of this.drawn.keys()) if (!seen.has(id)) this.drawn.delete(id);
    return cards;
  }
}
