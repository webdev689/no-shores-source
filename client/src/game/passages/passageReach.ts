// Where the passages are used on foot, as the room judges them (crates/room `passage_asks.rs`): a patrol zone's
// mouths, the sealed doors of its runs, within 4 m; in a zone, an onward mouth within 4 m, the lamp, a dead lamp or a
// reliquary within 3 m (`passage_holds.rs`). And what a zone's room is named and stood as.
import type { Marked } from '../../combat/marksOver.ts';
import type { LaidRun } from '../../layout/layouts.ts';
import { HOLDING_LAMP, HOLDING_RELIQUARY, type PassageSeenState } from '../../network/passageMessages.ts';
import { glassAt } from '../overheadMarks.ts';
import type { PassagePlan, PassageWeb } from '../../rules/passageRules.ts';
import type { NodeInfo } from '../worldData.ts';
import { reachesStanding } from '../reach.ts';
import resources from '../../../../content/gear/resources.json' with { type: 'json' };

/** How near a mouth's middle, and a dead lamp or the lamp, a player stands to use it, metres. */
export const MOUTH_REACH_M = 4;
export const HOLD_REACH_M = 3;

type Point = readonly [number, number];
const near = (spot: Point, x: number, y: number, reach: number) => Math.hypot(spot[0] - x, spot[1] - y) <= reach;

/** The patrol zone's mouth a player at (x, y) stands at: its place among the web's mouths, which the begin asks by,
 *  and its run's name; null away from every one. */
export function mouthAt(
  web: PassageWeb,
  runs: readonly LaidRun[],
  x: number,
  y: number,
): { readonly mouth: number; readonly run: string } | null {
  for (const [mouth, { run }] of web.mouths.entries()) {
    const door = runs.find((each) => each.name === run)?.door;
    if (door && near(door, x, y, MOUTH_REACH_M)) return { mouth, run };
  }
  return null;
}

/** How high each piece E uses stands, metres (`passagePieces.ts`): the lamp's light, a dead lamp's, a reliquary's
 *  lid, and a mouth's doorway. */
const PIECE_TOP_M: Readonly<Record<string, number>> = { lamp: 2, kindle: 2.4, reliquary: 0.9, mouth: 3 };

/** The glass over what E does in a zone, as the room says it stands for the player (`seen`), as `passageGame.ts`'s
 *  uses offer it: the lamp once lit, or once its deal is done and the mouths open (before, E there is refused); each
 *  dead lamp not yet lit; the reliquary while the deal is not done; and each onward mouth once open. Once the week's
 *  web has turned (`shifted`) only a lit lamp, which takes the player home. */
export function zoneMarks(plan: PassagePlan, seen: PassageSeenState | null, shifted = false): Marked[] {
  const [lit, done, open, lampLit] = [seen?.lit ?? 0, seen?.done ?? false, seen?.open ?? false, seen?.lampLit ?? false];
  const used = plan.pieces.filter((piece) => {
    if (piece.kind === 'lamp') return lampLit || (!shifted && done && open);
    if (shifted) return false;
    if (piece.kind === 'kindle') return !((lit >> piece.number) & 1);
    return piece.kind === 'reliquary' ? !done : piece.kind === 'mouth' && open;
  });
  return used.map(({ at, kind }) => glassAt(at[0], at[1], at[2], PIECE_TOP_M[kind] ?? 2));
}

/** The glass over each of a patrol zone's mouths into the passages, the sealed doors of its runs, on `floor`'s
 *  ground. */
export function mouthsMarks(web: PassageWeb, runs: readonly LaidRun[], floor: (x: number, y: number) => number) {
  return web.mouths.flatMap(({ run }): Marked[] => {
    const door = runs.find((each) => each.name === run)?.door;
    return door ? [glassAt(door[0], door[1], floor(door[0], door[1]), PIECE_TOP_M['mouth'] ?? 3)] : [];
  });
}

/** A hold's target as the room's word carries it (`passage_asks.rs`): a dead lamp's number, the lamp's or a
 *  reliquary's. */
export function heldTarget(held: NonNullable<ReturnType<typeof holdAt>>): number {
  if ('kindle' in held) return held.kindle;
  return 'lamp' in held ? HOLDING_LAMP : HOLDING_RELIQUARY;
}

/** The onward mouth a player at (x, y) of a zone stands at, by its place among the zone's ways on; null with none. */
export function onwardAt(plan: PassagePlan, x: number, y: number): number | null {
  const found = plan.sites.onward.findIndex((door) => near(door.at, x, y, MOUTH_REACH_M));
  return found < 0 ? null : found;
}

/** Where a thing held at stands on the ground (x, y). */
type Placed = { readonly at: readonly [number, number] };

/** What a player at (x, y) of a zone holds E at, and where it stands: the lamp, a dead lamp by its number, or the
 *  reliquary; null with none near. Where their feet's height `feet` is said, only one reached as the room judges it
 *  (`reach.ts`). */
export function holdAt(
  plan: PassagePlan,
  x: number,
  y: number,
  feet?: number,
): (({ readonly lamp: true } | { readonly kindle: number } | { readonly reliquary: true }) & Placed) | null {
  const held = ['lamp', 'kindle', 'reliquary'];
  const piece = plan.pieces.find(
    (each) =>
      held.includes(each.kind) &&
      near([each.at[0], each.at[1]], x, y, HOLD_REACH_M) &&
      (feet === undefined || reachesStanding([x, y, feet], [each.at[0], each.at[1], each.at[2]])),
  );
  if (!piece) return null;
  const stands = [piece.at[0], piece.at[1]] as const;
  if (piece.kind === 'reliquary') return { reliquary: true, at: stands };
  return piece.kind === 'lamp' ? { lamp: true, at: stands } : { kindle: piece.number, at: stands };
}

/** A zone as a place on foot, named for itself: its room's name, its one spawn its arrival, its section about its
 *  sites, and nothing of the patrol zone's own (its stations, foes, places or paths). */
export function zonePlace(plan: PassagePlan, patrol: NodeInfo, room: string): NodeInfo {
  const [x, y] = plan.sites.arrive;
  const reach = plan.ground.kind === 'open' ? 80 : 160;
  // A vein's nodes, in the room's order, each holding its island's resource as the room's do.
  const holds = resources.resources.find((each) => each.continent === patrol.continent)?.id;
  const nodes = plan.pieces.filter((piece) => piece.kind === 'node');
  const veined = nodes.map((piece) => ({ at: [piece.at[0], piece.at[1]] as const, ...(holds && { holds }) }));
  return {
    id: room,
    kind: patrol.kind,
    name: plan.zone.name,
    continent: patrol.continent,
    centre: [x, y],
    spawns: [[x, y]],
    ring: [
      [x - reach, y - reach],
      [x + reach, y - reach],
      [x + reach, y + reach],
      [x - reach, y + reach],
    ],
    ...(veined.length > 0 && { resources: veined }),
  };
}

/** How far from a mouth's door the player stands on coming home, toward its run's end arena, metres, as the room
 *  stands them (`BEFORE_MOUTH_M`). */
const HOME_STEP_M = 2;

/** Where a player coming home stands: `HOME_STEP_M` out from the mouth's door toward `toward`, its run's end arena;
 *  at the door itself when the two are one. */
export function homeSpot(door: readonly [number, number], toward: readonly [number, number]): [number, number] {
  const [east, south] = [toward[0] - door[0], toward[1] - door[1]];
  const length = Math.hypot(east, south);
  if (length < 1e-6) return [door[0], door[1]];
  return [door[0] + (east / length) * HOME_STEP_M, door[1] + (south / length) * HOME_STEP_M];
}
