// What a place on foot needs of its room before the player stands there: the fight's rules made once for the room's
// module, and every other player's figure in it, numbered for the forge, kept from each of its snapshots; and a social
// space's people drawn, each keeping a step of its own.
import type { FootContext } from './foot.ts';
import { Fighting } from '../combat/fighting.ts';
import type { IsleShown } from '../islands/islePlan.ts';
import type { GearState } from '../network/gearMessages.ts';
import { lostWords } from '../combat/hudPlace.ts';
import { type RoomLink, RoomConnection, type Snapshot } from '../network/roomConnection.ts';
import type { CardAt, Cards } from '../player/cards.ts';
import type { Dress } from '../player/dressing.ts';
import { cardStand, type Placed, viewOf } from '../player/figures.ts';
import { OtherPlayers, type Others } from '../player/others.ts';
import { PlacedLoop } from '../player/playerMoves.ts';
import { type CombatRules, startCombatRules } from '../rules/combatRules.ts';
import { type FoeType, rosterOf } from '../rules/roster.ts';
import type { Block, MovementRules } from '../rules/movementRules.ts';
import { standOnGrid } from './footGround.ts';
import type { Held, InLandRun, Opened, Uses } from './footPlace.ts';
import { hearRoom, unheard } from './footTrips.ts';
import { heardBreaks, joinedRoom } from './patrolBreaksHeard.ts';
import { type SkillShown, skillMove } from './skillMoves.ts';
import { SKILLS } from './skills/nodeShapes.ts';
import type { NodeInfo } from './worldData.ts';

/** Other players' figures loop a move at this many frames a second where their screen gave no frame. */
export const OTHERS_FPS = 6;
/** How far apart in time two figures' steps are, by their numbers, in seconds: a crowd never walks in step. */
const STRIDE_APART_S = 0.37;

/** Other players' figures are numbered from here, clear of the player's own, and never twice in the page's life: the
 *  forge keeps each figure's last card by its number, so a number used again would first show another node's figure. */
let otherIds = 100;

/** The next other player's figure's number. */
export function nextOtherId(): number {
  otherIds += 1;
  return otherIds - 1;
}

/** The life skills another player's snapshot may say they work, by its number; none for a fishing, whose move goes
 *  by the line's state, which the snapshot does not hold: the angler's own page plays it and sends it in their look,
 *  which their figure shows as any move (`showOther`). */
const SWUNG = SKILLS.map((skill) => (skill === 'fishing' ? null : skill));

/** The move another player's figure shows working the life skill the room numbers `work`, `seconds` into it, in
 *  `dress`, as `forge` draws it: none for a fishing, nor where the forge draws its move for the dress not yet. */
export function otherWorking(work: number, seconds: number, dress: Dress, forge: Cards): SkillShown | null {
  const skill = SWUNG[work] ?? null;
  const moves = {
    drawsWhole: (anim: string) => forge.drawsWhole(dress, anim),
    frames: (anim: string) => forge.frames(dress.body, anim),
  };
  return skill && skillMove({ skill, seconds }, moves);
}

/** The fight's rules and roster on the room's module, made once. */
const fightRules = new WeakMap<WebAssembly.Module, { combat: CombatRules; roster: readonly FoeType[] }>();

/** The fight's rules and roster on the context's room module, made once for it. */
export async function rulesOf(
  context: Pick<FootContext, 'roomModule'>,
): Promise<{ combat: CombatRules; roster: readonly FoeType[] }> {
  const module = await context.roomModule;
  const rules = fightRules.get(module) ?? { combat: startCombatRules(module), roster: rosterOf(module) };
  fightRules.set(module, rules);
  return rules;
}

/** The rules' roster of foe types, made once a module as the fight's rules are. */
export const rosterFor = async (module: Promise<WebAssembly.Module>): Promise<readonly FoeType[]> =>
  (await rulesOf({ roomModule: module })).roster;

/** Every other player's figure in a room, and what each of its snapshots shows of them and of the player's fight
 *  once `heard.fight` stands: before it there is no own number to tell the player from the others; and what a hit
 *  broke, to the page's `movement` too. */
export function hearing(
  forge: Cards,
  movement?: Pick<MovementRules, 'setBroken'>,
  place?: { readonly id: string; readonly kind: string },
) {
  joinedRoom();
  const players = new OtherPlayers({
    place: (dress, x, y, facing) => ({
      id: nextOtherId(),
      x,
      y,
      z: 0,
      facing,
      dress,
      anim: 'idle',
      frame: null,
      spin: false,
    }),
    remove: (placed) => forge.forget(placed.id),
    working: (work, seconds, dress) => otherWorking(work, seconds, dress, forge),
  });
  const heard: { fight: Fighting | null } = { fight: null };
  const received = (snapshot: Snapshot) => {
    players.take(snapshot);
    // What a hit broke in a dungeon or a patrol, so the inputs replayed on the room's word pass where its bodies pass.
    heard.fight?.rules.setBroken(snapshot.broken ?? []);
    movement?.setBroken?.(snapshot.broken ?? []);
    heardBreaks(place, snapshot.broken ?? []);
    heard.fight?.receive(snapshot);
    if (heard.fight) players.seen(snapshot.players, heard.fight.player, forge);
  };
  return { players, heard, received };
}

/** A social space's people seen from the eye at `clock`, `seconds` after the last frame, each keeping a step of its
 *  own, its walk's frames at the pace it walks, by the loop `loops` keeps for it. */
export function folkCards(
  folk: readonly Placed[],
  loops: WeakMap<Placed, PlacedLoop>,
  forge: Cards,
  [eyeX, eyeY]: readonly [number, number],
  clock: number,
  seconds: number,
): CardAt[] {
  const cards: CardAt[] = [];
  for (const one of folk) {
    const { view, flip } = viewOf(one.facing, one.x, one.y, eyeX, eyeY);
    const frames = forge.frames(one.dress.body, one.anim);
    const loop = loops.get(one) ?? new PlacedLoop();
    loops.set(one, loop);
    const frame = loop.frame(one, frames, seconds, clock + one.id * STRIDE_APART_S, OTHERS_FPS);
    const card = forge.card(one.id, one.dress, one.anim, view, frame, flip, 0, [one.x, one.y, one.z]);
    if (card) cards.push({ card, ...cardStand(one.x, one.y, eyeX, eyeY), z: one.z, flip });
  }
  return cards;
}

/** A line on the room the player plays in: their number in it or word that it was lost; nothing alone. */
export function roomNote(link: RoomLink): string {
  if (!(link instanceof RoomConnection)) return '';
  if (link.rejoining) return 'Reconnecting…';
  if (link.open) return `In the room as player ${link.player}`;
  return lostWords(link.lost ?? 'playing on alone');
}

/** How a social space's people are placed among `folk`, the figures the page draws, and taken away again, the forge
 *  told to `forget` each one gone. */
export function placingFolk(folk: Placed[], forget: (id: number) => void): Others {
  return {
    place: (dress, x, y, facing) => {
      const one = { id: nextOtherId(), x, y, z: 0, facing, dress, anim: 'idle', frame: null, spin: false };
      folk.push(one);
      return one;
    },
    remove: (one) => {
      folk.splice(folk.indexOf(one) >>> 0, 1);
      forget(one.id);
    },
  };
}

/** The room's link and its fight a Foot stands on, and the fight's rules. */
export interface FootParts {
  readonly link: RoomLink;
  readonly fight: Fighting;
  readonly combat: CombatRules;
  readonly roster: readonly FoeType[];
}

/** The players a Foot's room holds: the others' figures, the player's own holdings, a social space's folk, and the
 *  room's module. */
export interface FootPeople {
  readonly otherPlayers: OtherPlayers;
  readonly held: Held;
  readonly folk: Placed[];
  readonly module: WebAssembly.Module;
}

/** What a deck or a sea island holds for the player stood on it (`Foot.onDeck`): its modules' boxes, the way the player
 *  faces, what E uses near, the holder of the gear its room's word fills, and the island landed on. */
export interface DeckPlace {
  readonly boxes?: readonly Block[];
  readonly facing?: number;
  readonly uses?: Uses;
  readonly gear?: { gear: GearState | null };
  readonly isle?: IsleShown;
  /** A mission's run stood in, its places the node's (a forest mission's block, `forestMission.ts`). */
  readonly landRun?: InLandRun;
}

/** The player stood on `grid`, heights with no ground of the land (`standOnGrid`), on `place`, and the room `open`
 *  links joined: what a Foot stands on there, its room heard as a node's is. */
export async function onGrid(
  context: FootContext,
  node: NodeInfo,
  grid: readonly number[],
  open: (received: (snapshot: Snapshot) => void) => RoomLink,
  place: DeckPlace,
): Promise<{ opened: Opened; parts: FootParts; people: FootPeople }> {
  const rules = await rulesOf(context);
  const boxes = place.boxes ?? [];
  standOnGrid(context, rules.combat, node, grid, { boxes, facing: place.facing ?? 0 });
  const { players, heard, received } = hearing(context.forge, context.movement);
  // The place's own holder of the gear, which its room's word fills, is the one the figure is dressed from.
  const held: Held = Object.assign(place.gear ?? { gear: null }, { alone: null }, unheard());
  // Each snapshot is heard as a node's is, so a deck's fallen and their revives show as on land.
  const own = () => heard.fight?.player ?? null;
  const link = open(hearRoom(held, own, received, { online: context.rooms !== null, asks: false }).snapshot);
  const fight = new Fighting(rules.combat, link);
  heard.fight = fight;
  players.take(link);
  const landRun = place.landRun ? { landRun: place.landRun } : {};
  const opened: Opened = { link, boxes, text: '', dungeon: null, seas: 'normal', ...landRun };
  const people = { otherPlayers: players, held, folk: [], module: await context.roomModule };
  return { opened, parts: { link, fight, ...rules }, people };
}
