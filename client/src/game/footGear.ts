// What a player's gear lays on foot: the marks over what they can use are `combat/marksOver.ts`'s, the drops lying
// for them their own pictures (`combat/drops.ts`), and each pile node the forge's picture of its resource standing on
// the ground, the glass over it (`nodeCards.ts`, `overheadMarks.ts`). And what E does where they stand: a station's
// or Shape's offer opened (or its keeper spoken with, while a quest asks it), a chapter of the lore lying there found,
// or a node within reach worked (its life skill's act, `footAct.ts`). The room judges every use.

import { DropsShown } from '../combat/drops.ts';
import { itemDropPictures } from '../combat/itemDrops.ts';
import type { Cards } from '../player/cards.ts';
import type { Dress } from '../player/dressing.ts';
import { ASKS, type GearAsk, type GearNode, type GearState } from '../network/gearMessages.ts';
import { RoomConnection, type RoomLink } from '../network/roomConnection.ts';
import { type GearHere, openGearWindow } from './gearScreen.ts';
import { SERVED_M, offerAt, stationAt } from './plazaLife.ts';
import { KEEPERS } from './keepers.ts';
import { shapeSpot } from './townsfolk.ts';
import { chapterAt } from './compendium/loreBook.ts';
import type { NodeInfo } from './worldData.ts';
import { reachesGround } from './reach.ts';
import type { Walker } from '../player/walker.ts';
import { levelAt } from './skills.ts';
import { turnBetween } from './skills/contact.ts';

/** How near a node a player stands to work it, and how far the body may stir while E is held: as the room has them
 *  (`asks.rs`). */
export const NODE_REACH_M = 2.5;
/** How near a chapter of the lore lying in the world a player stands to find it, as the room has it (`lore.rs`). */
export const LORE_REACH_M = 2.5;
/** How far the body may stir while E is held to open a find or cut colours, as the room has it (`asks.rs`). */
export const HOLD_STIR_M = 0.3;
/** Each life skill's act and name, as the room numbers them: Forestry, Quarrying, Gathering then Fishing. */
const ACTS = [
  ['Fell', 'Forestry'],
  ['Mine', 'Quarrying'],
  ['Reap', 'Gathering'],
] as const;

/** How much of its opacity a beam keeps at its top. */
const BEAM_TOP = 0.2;

/** Shape's offer, opened as a counter's is, within the reach a counter serves. */
const SHAPE_OFFER = { words: KEEPERS.shape.title, opens: { view: 'shape' } } as const;

/** The stations of the place a player stands in, and where Shape may stand there. */
type Here = Pick<NodeInfo, 'stations' | 'visitorSpots'>;

/** What E held does: a chest opened or a container searched (`finds.ts`), or a ship's colours, by its number in the
 *  room, held so many seconds. */
export interface HeldUse {
  readonly kind: 'find' | 'colours';
  readonly index: number;
  readonly seconds: number;
  /** For a hold the gear does not list, whether what it does still stands for the player. */
  readonly stands?: () => boolean;
  /** What is said to the room once the hold is full, where the room waits to be told. */
  readonly done?: () => void;
}

/** What E does where a player stands: its deed in words, and the doing; what it does as E is held there, if anything,
 *  or the fallen ally it revives (`footRevive.ts`); for a deed done once E is held through, how far it has been held
 *  (0 to 1); `idle` where the words are a refusal and E does nothing, so no key is shown for it; and `under`, faint
 *  words beneath the deed. */
export interface Use {
  readonly words: string;
  readonly run: () => void;
  readonly hold?: HeldUse;
  readonly held?: number;
  readonly idle?: boolean;
  readonly under?: string | null;
  readonly revive?: number;
  /** Whether the deed is done by holding Use through, not by a press: on a phone its prompt's cap says Hold. */
  readonly holds?: boolean;
  /** Where the thing used stands on the ground (x, y), where it is known: a phone's tap near it uses it. */
  readonly at?: readonly [number, number];
  /** The node whose life skill's act E begins (`footAct.ts`), in place of `run`. */
  readonly gather?: GearNode;
}

/** What E does at a counter of a kind (its offer's view) besides opening it: speaking with its keeper, while a quest
 *  asks it (quests/quests.ts). */
export type Speak = (counter: string, ask: (asked: GearAsk) => void) => Use | null;

/** The use within reach of a player at (x, y): a station's offer (its keeper spoken with where `speak` says so), then
 *  Shape's, before a node, so a counter is never lost to one. A node is offered by its act and skill, with the
 *  player's level in it, but not one the room says their full stock refuses (`full`). A chapter of lore and a node are
 *  offered only on the player's level with nothing solid between, as the room judges it (`reach.ts`), where their
 *  feet's height `feet` is said. A chest or a container is offered before all of these (`finds.ts`); every one on
 *  horseback too, where E gets the rider down first (`Foot.use`). Of nodes within reach, the one nearest the `look` (a
 *  bearing, radians clockwise from north) is offered, as the act is worked where the look meets it. */
export function useAt(
  x: number,
  y: number,
  here: Here,
  gear: GearState | null,
  ask: (asked: GearAsk) => void,
  speak: Speak = () => null,
  feet: number | null = null,
  look: number | null = null,
): Use | null {
  const there = ([thingX, thingY]: readonly [number, number]) =>
    feet === null || reachesGround([x, y, feet], thingX, thingY);
  const shape = shapeSpot(gear?.shape, here.visitorSpots ?? []);
  const near = shape && Math.hypot(shape[0] - x, shape[1] - y) <= SERVED_M;
  const station = stationAt(here.stations ?? [], x, y);
  const offer = station ? offerAt([station], x, y) : near ? SHAPE_OFFER : null;
  // Where the keeper (or Shape) stands, so a phone's tap on them is a use of the counter.
  const stands = station ? station.keeper : shape;
  if (offer) {
    const used = speak(offer.opens.view, ask) ?? { words: offer.words, run: () => openGearWindow(offer.opens) };
    return stands ? { ...used, at: [stands[0], stands[1]] } : used;
  }
  const lying = gear?.loreHere?.find(
    (each) => Math.hypot(each.at[0] - x, each.at[1] - y) <= LORE_REACH_M && there([each.at[0], each.at[1]]),
  );
  if (lying) {
    // Its book named, where this page's lore holds the chapter the room numbers.
    const words = `Read ${chapterAt(lying.chapter)?.book.name ?? 'the lore'}`;
    return { words, run: () => ask({ kind: ASKS.findLore, item: lying.chapter }), at: [lying.at[0], lying.at[1]] };
  }
  // A node of water has no act here, the rod offers its cast there (`footFishing.ts`), so it hides no tree beside it.
  const reach = gear?.nodes.filter(
    (each) =>
      ACTS[each.skill] &&
      !gear.full?.includes(each.index) &&
      Math.hypot(each.x - x, each.y - y) <= NODE_REACH_M &&
      there([each.x, each.y]),
  );
  const off = (each: GearNode) => turnBetween(Math.atan2(each.x - x, -(each.y - y)), look ?? 0);
  // From none, so a player with no node within reach (the list empty) is offered nothing rather than thrown at.
  const node =
    look === null
      ? reach?.[0]
      : reach?.reduce<GearNode | undefined>((best, each) => (!best || off(each) < off(best) ? each : best), undefined);
  const [act, skill] = ACTS[node?.skill ?? -1] ?? [];
  if (!node || !act) return null;
  const words = `${act} · ${skill} ${levelAt(gear?.standing?.skillXp[node.skill] ?? 0)}`;
  return { words, run: () => ask({ kind: ASKS.gather, node: node.index }), gather: node, at: [node.x, node.y] };
}

/** A beam of light standing `height` over `base`, in two crossed planes so it is seen from every side, fading
 *  upward. */
export function markBeam(
  out: number[],
  base: readonly number[],
  { height, half }: { readonly height: number; readonly half: number },
  colour: readonly number[],
): void {
  const [x = 0, y = 0, z = 0] = base;
  const [red = 1, green = 1, blue = 1, opacity = 1] = colour;
  const vertex = (east: number, south: number, up: number, alpha: number) =>
    out.push(x + east, y + south, z + up, red, green, blue, alpha);
  const top = opacity * BEAM_TOP;
  for (const [east, south] of [
    [half, 0],
    [0, half],
  ] as const) {
    vertex(-east, -south, 0, opacity);
    vertex(east, south, 0, opacity);
    vertex(east, south, height, top);
    vertex(-east, -south, 0, opacity);
    vertex(east, south, height, top);
    vertex(-east, -south, height, top);
  }
}

/** The drops lying for the player as they are drawn, an item found as itself in its picture on their own body, as
 *  `seen` holds the forge and the player when asked. */
export const shownDrops = (
  seen: () => { readonly forge: Cards; readonly walker: { readonly you: { dress: Dress } } },
) =>
  new DropsShown(
    itemDropPictures(
      () => seen().forge,
      () => seen().walker.you.dress,
    ),
  );

/** On foot the story is always behind the page: every way there comes after it, played through or passed over (Begin
 *  at the title, a `?at=` link, a story that could not start or go on). So no character is kept off the land by a
 *  prologue that did not run. */
export const STORY_BEHIND_ON_FOOT = true;

/** Whether the page tells its room the prologue is done: once the story is behind it, and once for each word on the
 *  gear that says it is not kept, so a kept character claimed after the first word is told again. */
export function tellsPrologue(gear: GearState | null, played: boolean, told: GearState | null): boolean {
  return played && gear !== null && gear !== told && gear.prologueDone === false;
}

/** Tells the room the story is behind the player, once for each word on the gear that says it is not kept; answers the
 *  gear last told of. */
export function tellPrologue(gear: GearState | null, told: GearState | null, here: { ask(ask: GearAsk): void } | null) {
  if (!tellsPrologue(gear, STORY_BEHIND_ON_FOOT, told)) return told;
  here?.ask({ kind: ASKS.finishPrologue });
  return gear;
}

/** The player's gear in their room, asked of through `ask`, with what draws it for the screens (`shown`); null offline
 *  or once the room is lost. */
export function gearInRoom(
  link: RoomLink,
  gear: GearState | null,
  ask: (asked: GearAsk) => void,
  shown: Pick<GearHere, 'forge' | 'dress'>,
): GearHere | null {
  if (!(link instanceof RoomConnection) || !link.open) return null;
  return { gear, ask, ...shown };
}

/** What the hands hold on foot, as the fight's display reads it: the gear, the loadout drawn, whether it is out, and
 *  the dress the figure wears. */
export const armsOf = (gear: GearState | null, walker: Pick<Walker, 'player' | 'you'>) => ({
  gear,
  loadout: walker.player.loadout,
  drawn: walker.you.dress.outfit.drawn,
  dress: walker.you.dress,
});
