// The ways into a home or a ship's cabin and back out, behind the veil as a dungeon's are: a home from its door in its
// town, Overlook or Underbough, back out before that door (the social space's room stands the player where they last
// stood in it, `?relog=1`); a cabin from its ship's deck, back aboard her.
import type { Happening } from '../flow.ts';
import type { AtEntrance } from '../footPlace.ts';
import type { Use } from '../footGear.ts';
import type { Difficulty } from '../../heldmap/heldMap.ts';
import type { HomeDoor, NodeInfo } from '../worldData.ts';
import { type DwellingInto, dwellingNow } from './dwellingHere.ts';
import { cabinRoom, homeRoom, mintHome } from './dwellings.ts';
import { homeUseAt, homesChanged } from './homeDoors.ts';
import { accountsHeld } from '../guild/guildHeld.ts';
import { openGearWindow } from '../gearScreen.ts';

/** What going in and out of a dwelling asks of the game. */
export interface DwellingGame {
  readonly travel: (happening: Happening, work: () => Promise<void>) => void;
  readonly intoDwelling?: (into: DwellingInto) => Promise<void>;
  readonly ontoPatrol: (
    patrol: NodeInfo,
    facing: number,
    seas: Difficulty,
    arriving?: AtEntrance | 'relog',
  ) => Promise<void>;
  readonly ontoSea: () => Promise<void>;
}

/** The account a page played alone keeps its cabin under. */
const ALONE_ACCOUNT = '00000000-0000-0000-0000-000000000000';
/** Into the player's own ship's cabin, once the trips are made. */
let ownCabin: () => void = () => undefined;
export const enterOwnCabin = (): void => ownCabin();
/** What puts the player back on their deck at the cabin's doors, once back at sea (`helmControls.ts`). */
let comeUp: () => void = () => undefined;
/** Says how the player comes back up onto their deck from the cabin. */
export function comingUpBy(up: () => void): void {
  comeUp = up;
}

/** Into a home bought at once, for the picture driver alone. */
let qaHome: (node: NodeInfo, key: string) => void = () => undefined;

/** The trips into and out of the dwellings, and what E does at a home's door and inside one. */
export function dwellingTrips(game: DwellingGame) {
  const into = (going: DwellingInto) => {
    const enter = game.intoDwelling;
    if (enter) game.travel({ kind: 'enter', node: going.room, name: going.name }, () => enter(going));
  };
  const enterHome = (node: NodeInfo, door: HomeDoor, home: string, buy: boolean, name: string) =>
    into({
      kind: 'home',
      key: door.key,
      room: homeRoom(door.key, home),
      name,
      back: { node, stand: door.stand, facing: door.facing + Math.PI },
      buy,
    });
  const enterCabin = (account: string) =>
    into({
      kind: 'cabin',
      key: cabinRoom(account).slice('cabin-'.length),
      room: cabinRoom(account),
      name: 'your cabin',
      back: { sea: true },
    });
  ownCabin = () => enterCabin(accountsHeld()?.account?.id ?? ALONE_ACCOUNT);
  qaHome = (node, key) => {
    const door = node.homes?.find((each) => each.key === key);
    if (door) enterHome(node, door, mintHome(), true, 'your new home');
  };
  return {
    /** What E does at a home's door in a social space. */
    homeUse: (node: NodeInfo, x: number, y: number): Use | null =>
      homeUseAt(node, x, y, (door, home, buy, name) => enterHome(node, door, home, buy, name)),
    /** Into the player's own ship's cabin, from her deck. */
    enterCabin,
    /** Out of the dwelling the player stands in, by its door. */
    leaveDwelling: () => {
      const here = dwellingNow();
      if (!here) return;
      const { back, name } = here.into;
      homesChanged();
      if ('sea' in back)
        return game.travel({ kind: 'surface', name, fell: false }, async () => {
          await game.ontoSea();
          comeUp();
        });
      const before = { name: 'the door', at: back.stand, radius: 1 };
      const node = { ...back.node, landings: [before], landedAt: 0 };
      game.travel({ kind: 'leave', node: node.id, name }, () => game.ontoPatrol(node, back.facing, 'normal', 'relog'));
    },
    /** What E does inside a dwelling, the player's feet at `z`. */
    dwellingUse: (x: number, y: number, z = 0): Use | null => dwellingNow()?.use(x, y, undefined, z) ?? null,
  };
}

// A development build lends the picture driver the dwelling stood in and the way into one's own cabin (Browser QA).
if (import.meta.env?.DEV)
  Object.assign(globalThis, {
    __qaDwelling: () => dwellingNow(),
    __qaCabin: () => ownCabin(),
    __qaHome: (node: NodeInfo, key: string) => qaHome(node, key),
    __qaDecorate: () => openGearWindow({ view: 'decorate' }),
  });
