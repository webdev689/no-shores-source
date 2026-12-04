// The way into a home's or a cabin's room: the page's walk stood on its walled floor at its way in, and its room
// joined, online the server's (`home-<house>-<id>`, `cabin-<owner>`, whose host speaks over its socket), alone a room
// in the rooms' worker with the same law judging in the page, its pieces and its purse kept for the page's session.
import type { CourseBlock } from '../../../../server/roomDoor.ts';
import { RoomConnection } from '../../network/roomConnection.ts';
import { RoomThread } from '../../network/roomThread.ts';
import { Foot, type FootContext } from '../foot.ts';
import { stand } from '../footPlace.ts';
import { rulesOf } from '../footRoom.ts';
import type { NodeInfo } from '../worldData.ts';
import { type DwellingInto, DwellingHere, standIn } from './dwellingHere.ts';
import {
  type DwellingBlock,
  type Kept,
  type Purse,
  type Settling,
  askOf,
  judge,
  unsettledWords,
  viewOf,
  wallsOf,
} from './dwellingKeep.ts';
import { AUREM_MOST, type Dwelling, FURNITURE_MOST, dwellingIn, dwellingOf } from './dwellings.ts';
import { codeCabin, codeForged, once } from './dwellingLooks.ts';
import ships from '../../../../content/ships/ships.json' with { type: 'json' };
import { contentBytes } from '../../contentCache.ts';
import { readShipMesh } from '../../ships/shipMesh.ts';

/** Whether a key is a held piece's placer's alone now (`decorPlacing.ts`), for the game's input to pass over; and
 *  the placer's piece let go, as the player leaves wherever they were. */
export { letGo, placerTakes } from '../guild/decorPlacing.ts';

/** The ground and the ceiling a dwelling's camera keeps between: its floor, flat at 0 under every piece, and a hand's
 *  breadth under its highest storey's ceiling. A storey's floor over another is a block, which the camera keeps clear
 *  of as of a wall. */
export function dwellingCamera({ space: { height, upper } }: Dwelling) {
  const top = (upper ? upper.level + upper.height : height) - 0.15;
  return { groundAt: () => 0, roof: () => top };
}

/** The node a dwelling's room is played as: no land, its floor its ring. */
export function dwellingNode(into: DwellingInto): NodeInfo {
  const { space, arrive } = dwellingIn(into.kind, into.key);
  // Its ring the whole of its floors, a storey jettied out over the walls under it with them.
  const [west, north, east, south] = [space.floor, space.upper?.floor ?? space.floor].reduce((one, two) => [
    Math.min(one[0], two[0]),
    Math.min(one[1], two[1]),
    Math.max(one[2], two[2]),
    Math.max(one[3], two[3]),
  ]);
  const [x, y] = arrive;
  return {
    id: into.room,
    kind: 'patrol',
    name: into.name,
    continent: '',
    ring: [
      [west, north],
      [east, north],
      [east, south],
      [west, south],
    ],
    spawns: [[x, y]],
    centre: [(west + east) / 2, (north + south) / 2],
    dwelling: into.kind,
  };
}

const meshed = once(async () => codeCabin(readShipMesh((await contentBytes(ships.base + ships.cabin.mesh)).bytes)));

/** Makes the modules a dwelling of `kind` is drawn by (`dwellingLooks.ts`), the pages' texts under `base`: the forged
 *  models' table, and for the cabin its published mesh (tools/ships/export_cabin.py). */
export const coded = (base: string, kind: 'home' | 'cabin') =>
  Promise.all([codeForged(base), kind === 'cabin' ? meshed(base) : undefined]);

/** Takes the player into a dwelling's room at its way in and joins it; `tell` says its host's words, `leave` goes
 *  back out by its door. */
export async function enterDwelling(
  context: FootContext,
  into: DwellingInto,
  ways: { readonly tell: (words: string) => void; readonly leave: () => void },
): Promise<Foot> {
  const [rules] = await Promise.all([rulesOf(context), coded(import.meta.env.BASE_URL, into.kind)]);
  const { movement } = context;
  const dwelling = dwellingIn(into.kind, into.key);
  let blocks: readonly DwellingBlock[] = wallsOf(dwelling);
  let said: (words: string) => void = () => undefined;
  let alone: RoomThread | null = null;
  const here = new DwellingHere(into, {
    say: (words) => said(words),
    course: (next) => {
      const before = blocks;
      blocks = next;
      movement.setCourse(next);
      rules.combat.setCourse(next);
      // Alone, the room's own course stands as the host's would.
      for (const block of before) if (!next.includes(block)) void alone?.story({ ask: 'block', block, stands: false });
      for (const block of next) if (!before.includes(block)) void alone?.story({ ask: 'block', block, stands: true });
    },
    ...ways,
  });
  movement.setCourse(blocks);
  movement.setGround(null);
  rules.combat.setGround(null);
  const [x, y, facing] = dwelling.arrive;
  const { groundAt, roof } = dwellingCamera(dwelling);
  stand(context, x, y, facing, false);
  const foot = await Foot.start(context, dwellingNode(into), rules, async (heard, session) => {
    const spawn = { x, y };
    const address = context.rooms?.(into.room);
    if (address) {
      const connection = await RoomConnection.open(address, heard.snapshot, heard.gear, session);
      connection.words = (words) => here.heard(words);
      said = (words) => connection.say(words);
      return {
        link: connection,
        boxes: blocks,
        text: '',
        dungeon: null,
        seas: 'normal',
        groundAt,
        roof,
      };
    }
    alone = await RoomThread.openFlat(
      await context.roomModule,
      spawn,
      blocks as CourseBlock[],
      heard.snapshot,
      heard.gear,
    );
    const host = aloneHost(into, (words) => here.heard(words));
    said = (words) => host(words);
    queueMicrotask(() => host(''));
    return {
      link: alone,
      boxes: blocks,
      text: '',
      dungeon: null,
      seas: 'normal',
      groundAt,
      roof,
    };
  });
  standIn(foot, here);
  return foot;
}

/** The account a player alone plays as, and what they hold to pay with, enough for the dearest house's home (65,000)
 *  and some pieces: kept for the page's session. */
const ALONE = 'alone';
export const alonePurse: { aurem: number; furniture: Record<string, number>; uniques: string[] } = {
  aurem: 70_000,
  furniture: { bed: 1, chair: 2 },
  uniques: [],
};
const aloneKept = new Map<string, Kept>();

/** Settles on the purse played alone as the room would (`gear::furniture`): 0 when done, else why not. */
function settleAlone(settling: Settling): number {
  const { pay, back, takes, gives, uses = [] } = settling;
  if (!uses.every((piece) => alonePurse.uniques.includes(piece))) return 6;
  if (alonePurse.aurem < pay) return 1;
  if (alonePurse.aurem - pay + back > AUREM_MOST) return 2;
  const after = (piece: string) => (alonePurse.furniture[piece] ?? 0) - (takes[piece] ?? 0) + (gives[piece] ?? 0);
  if (Object.keys(takes).some((piece) => after(piece) < 0)) return 3;
  if (Object.keys(gives).some((piece) => after(piece) > FURNITURE_MOST)) return 4;
  for (const piece of new Set([...Object.keys(takes), ...Object.keys(gives)]))
    alonePurse.furniture[piece] = after(piece);
  alonePurse.aurem += back - pay;
  return 0;
}

/** A dwelling's host played alone: the same judging as the server's, its words handed to `told`; '' asks only for
 *  the dwelling as it stands. */
export function aloneHost(into: DwellingInto, told: (words: string) => void): (words: string) => void {
  const fresh: Kept = {
    owner: into.kind === 'cabin' ? ALONE : null,
    ownerName: null,
    entry: 'private',
    paid: 0,
    pieces: [],
  };
  const tell = () => {
    const kept = aloneKept.get(into.room) ?? fresh;
    const purse: Purse = {
      aurem: alonePurse.aurem,
      furniture: { ...alonePurse.furniture },
      uniques: [...alonePurse.uniques],
    };
    told(JSON.stringify({ dwelling: viewOf(into.kind, into.key, kept, ALONE, purse) }));
  };
  return (words) => {
    const ask = askOf(words);
    if (ask) {
      const kept = aloneKept.get(into.room) ?? fresh;
      const purse = { aurem: alonePurse.aurem, furniture: alonePurse.furniture };
      const judged = judge(
        dwellingIn(into.kind, into.key),
        into.kind,
        kept,
        { account: ALONE, name: null, purse },
        ask,
      );
      const settled = 'refusal' in judged ? -1 : judged.settling ? settleAlone(judged.settling) : 0;
      if ('refusal' in judged) told(JSON.stringify({ said: judged.refusal }));
      else if (settled !== 0) told(JSON.stringify({ said: unsettledWords(settled) }));
      else {
        aloneKept.set(into.room, judged.after);
        told(JSON.stringify({ done: judged.done }));
      }
    }
    tell();
  };
}

/** The player's own home played alone, once they have bought one this session: the house it is behind and its id. */
export function homeAlone(): { readonly key: string; readonly id: string } | null {
  for (const [room, kept] of aloneKept) {
    const found = dwellingOf(room);
    if (found?.kind === 'home' && found.home && kept.owner !== null) return { key: found.key, id: found.home };
  }
  return null;
}
