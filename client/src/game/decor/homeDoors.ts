// What E does at a home's door in Overlook: a home no one owns is bought there, its price shown and a second press
// asked to confirm it, as DFO's two-press buy was; one's own is entered; another's is entered as its owner lets in,
// or named and shut. Who owns each home is read from the accounts while the player is in Overlook, again a while
// after, and at once after a home is bought or sold.
import { accountsHeld } from '../guild/guildHeld.ts';
import type { Use } from '../footGear.ts';
import { DOOR_REACH_M } from '../entrances.ts';
import type { HomeDoor, NodeInfo } from '../worldData.ts';
import type { HomeSeen } from '../../network/accounts.ts';
import { HOME_PRICE, homeRoom } from './dwellings.ts';
import { ownedAlone } from './dwellingTrip.ts';

/** How often the homes are read again while a player is at a door, and how long a first press waits for a second. */
const READ_EVERY_MS = 20_000;
export const CONFIRM_WITHIN_MS = 6_000;

let seen = new Map<string, HomeSeen>();
let readAt = Number.NEGATIVE_INFINITY;
let reading = false;
/** The home a first press at its door asked to buy, until when. */
let armed: { readonly key: string; readonly until: number } | null = null;

/** Reads who owns each home again, once a while has passed since it last did. */
function readHomes(now: number): void {
  const link = accountsHeld();
  if (!link || reading || now - readAt < READ_EVERY_MS) return;
  [reading, readAt] = [true, now];
  void link
    .homes()
    .then((answer) => {
      if (typeof answer !== 'string') seen = new Map(answer.homes.map((home) => [home.key, home]));
    })
    .catch(() => undefined)
    .finally(() => (reading = false));
}

/** Reads the homes again at the next door, after one is bought or sold. */
export function homesChanged(): void {
  readAt = Number.NEGATIVE_INFINITY;
}

/** The homes as last read, for a test. */
export function homesSeen(homes: readonly HomeSeen[]): void {
  seen = new Map(homes.map((home) => [home.key, home]));
  readAt = Date.now();
}

/** Aurem as a player reads it. */
const aurem = (amount: number) => `${amount.toLocaleString('en-GB')} Aurem`;

/** What E does within reach of a home's door at (x, y) in `node`: none away from every door. */
export function homeUseAt(
  node: Pick<NodeInfo, 'homes'>,
  x: number,
  y: number,
  enter: (door: HomeDoor, buy: boolean, name: string) => void,
  now = Date.now(),
): Use | null {
  const door = node.homes?.find((each) => Math.hypot(each.door[0] - x, each.door[1] - y) <= DOOR_REACH_M);
  return door ? { ...homeUse(door, now, enter), at: [door.door[0], door.door[1]] } : null;
}

/** What E does at `door`, by whose home it is and whether the player may buy or enter it. */
function homeUse(door: HomeDoor, now: number, enter: (door: HomeDoor, buy: boolean, name: string) => void): Use {
  readHomes(now);
  const alone = ownedAlone(homeRoom(door.key));
  const home =
    seen.get(door.key) ?? (alone ? { key: door.key, owner: null, entry: 'private' as const, mine: true } : null);
  const ownsOne = [...seen.values()].some((each) => each.mine);
  if (!home && ownsOne) return { words: 'You own a home already', run: () => undefined, idle: true };
  if (!home) {
    const pressed = armed?.key === door.key && armed.until > now;
    if (pressed)
      return {
        words: `Press again to buy this home for ${aurem(HOME_PRICE)}`,
        run: () => {
          armed = null;
          homesChanged();
          enter(door, true, 'your new home');
        },
      };
    return {
      words: `Buy this home · ${aurem(HOME_PRICE)}`,
      run: () => void (armed = { key: door.key, until: Date.now() + CONFIRM_WITHIN_MS }),
    };
  }
  if (home.mine) return { words: 'Enter your home', run: () => enter(door, false, 'your home') };
  const name = `${home.owner ?? 'Someone'}'s home`;
  if (home.entry === 'private') return { words: name, run: () => undefined, idle: true };
  return { words: `Enter ${name}`, run: () => enter(door, false, name) };
}
