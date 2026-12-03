// What a player's gear lays on foot: a quest's puzzle points ringed under beams, gold once lit, and a named ward it
// defends. The marks over what they can use are `combat/marksOver.ts`'s, the drops lying for them their own pictures
// (`combat/drops.ts`), and each pile node the forge's picture of its resource standing on the ground, the glass
// over it (`nodeCards.ts`, `overheadMarks.ts`). And what E does where they stand: a station's or Shape's offer opened
// (or its keeper spoken with, while a quest asks it), a puzzle's point used, a chapter of the lore lying there found,
// or a node within reach worked while E is held. The room judges every use; the rings and beams only show where.

import { DropsShown } from '../combat/drops.ts';
import { itemDropPictures } from '../combat/itemDrops.ts';
import type { Cards } from '../player/cards.ts';
import type { Dress } from '../player/dressing.ts';
import { markRing } from '../combat/marks.ts';
import { ASKS, type GearAsk, type GearState } from '../network/gearMessages.ts';
import { RoomConnection, type RoomLink } from '../network/roomConnection.ts';
import { type GearHere, openGearWindow } from './gearScreen.ts';
import { SERVED_M, offerAt, stationAt } from './plazaLife.ts';
import { KEEPERS } from './keepers.ts';
import { goalOf, puzzlePoints } from './quests/questBook.ts';
import { shapeSpot } from './townsfolk.ts';
import { chapterAt } from './compendium/loreBook.ts';
import { beaconUse } from './patrolTasks.ts';
import type { NodeInfo } from './worldData.ts';
import { reachesGround } from './reach.ts';
import type { Walker } from '../player/walker.ts';

/** How near a node a player stands to work it, and a puzzle's point to use it, and how far the body may stir while E
 *  is held: as the room has them (`asks.rs`). */
export const NODE_REACH_M = 2.5;
export const POINT_REACH_M = 3;
/** How near a chapter of the lore lying in the world a player stands to find it, as the room has it (`lore.rs`). */
export const LORE_REACH_M = 2.5;
export const GATHER_STIR_M = 0.3;
/** Each life skill's act and name, as the room numbers them: Forestry, Quarrying, Gathering then Fishing. */
const ACTS = [
  ['Fell', 'Forestry'],
  ['Mine', 'Quarrying'],
  ['Reap', 'Gathering'],
  ['Fish', 'Fishing'],
] as const;
/** How long a felling, a quarrying and a reaping are held at least, as the room has them (`gather/mod.rs`): the hold
 *  stands in for each act's own play, and says it done, rough, once full. A fishing the room refuses for now. */
export const GATHER_S = [1.35, 0.9, 2.1] as const;

/** A life skill's level at its XP in all: the highest whose ten times its square it holds, 100 at most
 *  (`skills.rs`). */
export function skillLevel(earned: number): number {
  return Math.min(100, Math.floor(Math.sqrt(Math.floor(earned / 10))));
}
/** A puzzle's point unlit and lit, and a ward a quest defends, in the players' green. */
const UNLIT = [0.62, 0.72, 0.9] as const;
const LIT = [0.98, 0.84, 0.45] as const;
const WARD = [0.42, 0.86, 0.42] as const;
/** How tall a puzzle point's or a ward's beam stands, and half of how wide it is, metres: it is seen hundreds of metres
 *  off. */
const BEAM = { height: 40, half: 0.5 } as const;
/** How much of its opacity a beam keeps at its top. */
const BEAM_TOP = 0.2;

/** Shape's offer, opened as a counter's is, within the reach a counter serves. */
const SHAPE_OFFER = { words: KEEPERS.shape.title, opens: { view: 'shape' } } as const;

/** The stations of the place a player stands in, and where Shape may stand there. */
type Here = Pick<NodeInfo, 'stations' | 'visitorSpots'>;

/** What E held does: a node worked, or a chest opened or a container searched (`finds.ts`), by its number in the
 *  room, held so many seconds. */
export interface HeldUse {
  readonly kind: 'node' | 'find' | 'colours';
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
}

/** What E does at a counter of a kind (its offer's view) besides opening it: speaking with its keeper, while a quest
 *  asks it (quests/quests.ts). */
export type Speak = (counter: string, ask: (asked: GearAsk) => void) => Use | null;

/** The use within reach of a player at (x, y): a station's offer (its keeper spoken with where `speak` says so), then
 *  Shape's, before a node, so a counter is never lost to one. A node is offered by its act and skill, with the
 *  player's level in it, but not one the room says their full stock refuses (`full`). A puzzle's point, a chapter of
 *  lore and a node are offered only on the player's level with nothing solid between, as the room judges it
 *  (`reach.ts`), where their feet's height `feet` is said. A chest or a container is offered before all of these
 *  (`finds.ts`); every one on horseback too, where E gets the rider down first (`Foot.use`). */
export function useAt(
  x: number,
  y: number,
  here: Here,
  gear: GearState | null,
  ask: (asked: GearAsk) => void,
  speak: Speak = () => null,
  feet: number | null = null,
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
  // A point already lit is used no more: the room would take it as a wrong one.
  const reached = (each: { x: number; y: number }) =>
    Math.hypot(each.x - x, each.y - y) <= POINT_REACH_M && there([each.x, each.y]);
  const point = puzzlePoints(gear?.quest).find((each) => !each.lit && reached(each));
  if (point) {
    const named = point.name.replace(/^The /, 'the ');
    return {
      words: `Use ${named}`,
      run: () => ask({ kind: ASKS.usePoint, column: point.index }),
      at: [point.x, point.y],
    };
  }
  const lying = gear?.loreHere?.find(
    (each) => Math.hypot(each.at[0] - x, each.at[1] - y) <= LORE_REACH_M && there([each.at[0], each.at[1]]),
  );
  if (lying) {
    // Its book named, where this page's lore holds the chapter the room numbers.
    const words = `Read ${chapterAt(lying.chapter)?.book.name ?? 'the lore'}`;
    return { words, run: () => ask({ kind: ASKS.findLore, item: lying.chapter }), at: [lying.at[0], lying.at[1]] };
  }
  const beacon = beaconUse(x, y, gear, ask);
  if (beacon) return beacon;
  const node = gear?.nodes.find(
    (each) => Math.hypot(each.x - x, each.y - y) <= NODE_REACH_M && there([each.x, each.y]),
  );
  const [act, skill] = ACTS[node?.skill ?? -1] ?? [];
  if (!node || !act || gear?.full?.includes(node.index)) return null;
  const words = `${act} · ${skill} ${skillLevel(gear?.standing?.skillXp[node.skill] ?? 0)}`;
  const run = () => ask({ kind: ASKS.gather, node: node.index });
  const seconds = GATHER_S[node.skill];
  // A fishing is only asked, and the room says it comes later.
  if (seconds === undefined) return { words, run, at: [node.x, node.y] };
  const done = () => ask({ kind: ASKS.gatherDone, node: node.index, slot: 0 });
  return { words, run, hold: { kind: 'node', index: node.index, seconds, done }, holds: true, at: [node.x, node.y] };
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

/** A quest's puzzle points and the ward it defends by name at `seconds` of the page's clock, each a ring on `floor`'s
 *  height where it stands under a beam. */
export function questRings(gear: GearState | null, floor: (x: number, y: number) => number, seconds: number): number[] {
  const out: number[] = [];
  const beat = 0.55 + 0.25 * Math.sin(seconds * 3);
  for (const { x, y, lit } of puzzlePoints(gear?.quest)) {
    const base = [x, y, floor(x, y)] as const;
    const colour = lit ? LIT : UNLIT;
    markRing(out, base, POINT_REACH_M - 0.1, POINT_REACH_M, [...colour, 0.5]);
    markRing(out, base, 0.3, 0.6, [...colour, lit ? 1 : beat]);
    markBeam(out, base, BEAM, [...colour, lit ? 1 : Math.min(1, beat + 0.25)]);
  }
  // A ward a figure stands for is drawn as that figure (quests/quests.ts); a named one is marked here.
  const ward = gear?.quest?.claimed === false ? null : gear?.quest?.ward;
  if (ward && !goalOf(gear?.quest, 'defend')?.who) {
    const base = [ward.x, ward.y, floor(ward.x, ward.y)] as const;
    markRing(out, base, 1.4, 1.6, [...WARD, 0.7]);
    markBeam(out, base, BEAM, [...WARD, Math.min(1, beat + 0.25)]);
  }
  return out;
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
 *  at the title, a `?at=` link, a story that could not start or go on). So no character is kept out of the patrols by
 *  a prologue that did not run. */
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
