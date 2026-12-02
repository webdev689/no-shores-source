// How the player comes onto foot: joining a node's room and standing the fight on it, or standing on a grid of heights
// (a struck ship's deck, a sea island). `Foot` builds itself through these, its constructor its own.
import { Fighting } from '../combat/fighting.ts';
import type { GearState } from '../network/gearMessages.ts';
import type { RoomLink, Snapshot } from '../network/roomConnection.ts';
import type { Placed } from '../player/figures.ts';
import type { OtherPlayers } from '../player/others.ts';
import type { CombatRules } from '../rules/combatRules.ts';
import type { Block } from '../rules/movementRules.ts';
import type { FoeType } from '../rules/roster.ts';
import type { Foot } from './foot.ts';
import { standOnGrid } from './footGround.ts';
import type { FootContext, Heard, Held, Opened, Uses } from './footPlace.ts';
import { closedIfThrown } from './footPlace.ts';
import { hearing, rulesOf } from './footRoom.ts';
import { hearRoom, unheard } from './footTrips.ts';
import type { NodeInfo } from './worldData.ts';

/** What a fight on foot stands on: the room's link, the fight, the rules and the foes' roster. */
export interface FootParts {
  readonly link: RoomLink;
  readonly fight: Fighting;
  readonly combat: CombatRules;
  readonly roster: readonly FoeType[];
}

/** Who is there: the other players, what is held of the room's word, the townsfolk and the room's module. */
export interface FootPeople {
  readonly otherPlayers: OtherPlayers;
  readonly held: Held;
  readonly folk: Placed[];
  readonly module: WebAssembly.Module;
}

/** Builds the `Foot` once joined. */
type BuildFoot = (context: FootContext, node: NodeInfo, opened: Opened, parts: FootParts, people: FootPeople) => Foot;

/** Joins the room `open` opens, handing it what the page hears of it, and stands the fight on it: each way onto foot
 *  ends here (`footEntries.ts` has the runs'). */
export async function startFoot(
  build: BuildFoot,
  context: FootContext,
  node: NodeInfo,
  rules: { combat: CombatRules; roster: readonly FoeType[] },
  open: (heard: Heard, session: string | null) => Promise<Opened>,
): Promise<Foot> {
  const { players, heard: hearer, received } = hearing(context.forge, context.movement, node);
  const held: Held = { gear: null, alone: null, ...unheard() };
  const online = context.rooms !== null;
  const asked = online ? [] : context.foesAsked;
  const heard = hearRoom(held, () => hearer.fight?.player ?? null, received, { online, asks: asked.length > 0 });
  const opened = await open(heard, await context.session());
  return closedIfThrown(opened.link, async () => {
    const fight = new Fighting(rules.combat, opened.link);
    hearer.fight = fight;
    if (!opened.dungeon) for (const foe of asked) fight.ask(foe);
    // Dresses and plates come with the snapshot after the welcome (`RoomConnection`): a late welcome undoes no newer.
    const people = { otherPlayers: players, held, folk: [], module: await context.roomModule };
    return build(context, node, opened, { link: opened.link, fight, ...rules }, people);
  });
}

/** The player on a grid of heights with no ground of the land: boarding a struck ship, on `node` its deck in its own
 *  frame (`deckFloats`) at the spot its deck room stands a boarder, facing its bow; or landed on a sea island, its
 *  ground and its modules' boxes in the world's metres, facing inland, E using what lies near (`place`). The room
 *  is reached through the link `open` makes, which hands on each of its snapshots. */
export async function footOnDeck(
  build: BuildFoot,
  context: FootContext,
  node: NodeInfo,
  grid: readonly number[],
  open: (received: (snapshot: Snapshot) => void) => RoomLink,
  place: {
    readonly boxes?: readonly Block[];
    readonly facing?: number;
    readonly uses?: Uses;
    readonly gear?: { gear: GearState | null };
  } = {},
): Promise<Foot> {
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
  const opened: Opened = { link, boxes, text: '', dungeon: null, seas: 'normal' };
  const people = { otherPlayers: players, held, folk: [], module: await context.roomModule };
  const foot = build(context, node, opened, { link, fight, ...rules }, people);
  foot.uses = place.uses ?? null;
  return foot;
}
