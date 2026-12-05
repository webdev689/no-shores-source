// What E does at a house's door, in Overlook or Underbough. The door is shared, as the Elder Scrolls Online's houses'
// are: anyone may buy a home behind any house's door, each owner walking into their own. One's own is entered there;
// with none, a home is bought there, its price shown and a second press asked to confirm it, as DFO's two-press buy
// was, and one owned behind another door is named. Where others' homes behind it let the player in, the door's page
// lists them to choose whose to enter, the player's own and a buy with them. What a door offers is read from the
// accounts as the player comes to it, again a while after, and afresh after a home is bought or sold; until a read
// answers, it offers nothing, so no owner is offered a buy.
import type { Node } from '../../ui/node.ts';
import { accountsHeld } from '../guild/guildHeld.ts';
import type { Use } from '../footGear.ts';
import { DOOR_REACH_M } from '../entrances.ts';
import { INK, label, pressNode, words } from '../gearNodes.ts';
import { openGearWindow } from '../gearScreen.ts';
import type { MenuContext } from '../menuPage.ts';
import type { HomeDoor, NodeInfo } from '../worldData.ts';
import type { HouseDoor } from '../../network/accounts.ts';
import { dwellingIn, homePrice, mintHome } from './dwellings.ts';
import { homeAlone } from './dwellingTrip.ts';

/** How often a door is read again while a player is at it, and how long a first press waits for a second. */
const READ_EVERY_MS = 20_000;
export const CONFIRM_WITHIN_MS = 6_000;

/** Goes into a home behind `door`, by its own id, bought on going in or not, named so for the way in. */
type Enter = (door: HomeDoor, home: string, buy: boolean, name: string) => void;

/** What each house's door offers as last read, by its key, and when each was read. */
const seen = new Map<string, HouseDoor>();
const readAt = new Map<string, number>();
const reading = new Set<string>();
/** How many times the homes have changed, so a read begun before a change is not kept after it. */
let changes = 0;
/** The door a first press asked to buy behind, until when. */
let armed: { readonly key: string; readonly until: number } | null = null;
/** The door whose page is open, and the way in through it. */
let atDoor: { readonly door: HomeDoor; readonly enter: Enter } | null = null;

/** Reads what a house's door offers again, once a while has passed since it last did. */
function readDoor(key: string, now: number): void {
  const link = accountsHeld();
  if (!link || reading.has(key) || now - (readAt.get(key) ?? Number.NEGATIVE_INFINITY) < READ_EVERY_MS) return;
  reading.add(key);
  readAt.set(key, now);
  const begun = changes;
  void link
    .homesAt(key)
    .then((answer) => {
      if (typeof answer !== 'string' && begun === changes) seen.set(key, answer);
    })
    .catch(() => undefined)
    .finally(() => reading.delete(key));
}

/** Forgets what every door offered and reads it again at the next, after a home is bought or sold. */
export function homesChanged(): void {
  changes += 1;
  seen.clear();
  readAt.clear();
}

/** What a door offers as last read, for a test. */
export function doorSeen(key: string, door: HouseDoor): void {
  seen.set(key, door);
  readAt.set(key, Date.now());
}

/** What a door offers: as read; played alone, the player's own home alone; null while signed in and unread. */
const offered = (key: string): HouseDoor | null =>
  seen.get(key) ?? (accountsHeld() ? null : { own: homeAlone(), homes: [] });
/** What E does at a door not yet read. */
const LOADING: Use = { words: 'Loading…', run: () => undefined, idle: true };

/** Aurem as a player reads it. */
const aurem = (amount: number) => `${amount.toLocaleString('en-GB')} Aurem`;
/** What a home behind a house's door costs. */
const priceAt = (key: string) => homePrice(dwellingIn('home', key));
/** A home's name as the way in says it. */
const homeName = (owner: string | null) => `${owner ?? 'Someone'}'s home`;

/** What E does within reach of a house's door at (x, y) in `node`: none away from every door. */
export function homeUseAt(
  node: Pick<NodeInfo, 'homes'>,
  x: number,
  y: number,
  enter: Enter,
  now = Date.now(),
): Use | null {
  const door = node.homes?.find((each) => Math.hypot(each.door[0] - x, each.door[1] - y) <= DOOR_REACH_M);
  return door ? { ...homeUse(door, now, enter), at: [door.door[0], door.door[1]] } : null;
}

/** What E does at `door`: its page where others' homes behind it let the player in, else their own entered, a home
 *  bought, or theirs elsewhere named. */
function homeUse(door: HomeDoor, now: number, enter: Enter): Use {
  readDoor(door.key, now);
  const offer = offered(door.key);
  if (!offer) return LOADING;
  const { own, homes } = offer;
  if (homes.length > 0)
    return {
      words: 'Choose a home to enter',
      run: () => ((atDoor = { door, enter }), openGearWindow({ view: 'door' })),
    };
  if (own?.key === door.key) return { words: 'Enter your home', run: () => enter(door, own.id, false, 'your home') };
  if (own) return { words: 'You own a home already', run: () => undefined, idle: true };
  const price = aurem(priceAt(door.key));
  if (armed?.key === door.key && armed.until > now)
    return { words: `Press again to buy a home here for ${price}`, run: () => buy(door, enter) };
  return {
    words: `Buy a home here · ${price}`,
    run: () => void (armed = { key: door.key, until: Date.now() + CONFIRM_WITHIN_MS }),
  };
}

/** Goes in to buy a home of the player's own behind `door`, its id minted for it. */
function buy(door: HomeDoor, enter: Enter): void {
  armed = null;
  homesChanged();
  enter(door, mintHome(), true, 'your new home');
}

/** The door's page's presses' ids. */
export const DOOR_IDS = {
  buy: 'door-buy',
  home: (id: string) => `door-home-${id}`,
} as const;
/** The page's title, where the menu's tabs stand. */
export const DOOR_TITLE = 'Homes';

/** The door's page: a press into the player's own home behind it, one into each other's that lets them in, and a buy
 *  pressed twice where they own none; a home chosen is gone into, the page shut behind them. */
export function homeDoorPage(context: Pick<MenuContext, 'ui' | 'sizes'>): Node {
  const { ui } = context;
  const size = context.sizes.label;
  if (!atDoor) return { direction: 'column', children: [words('Choose a home at its door.', size)] };
  const { door, enter } = atDoor;
  const offer = offered(door.key);
  if (!offer) return { direction: 'column', children: [words('Loading…', size, INK.faint)] };
  const { own, homes } = offer;
  const ways = [
    ...(own?.key === door.key ? [{ id: own.id, name: 'your home', words: 'Enter your home' }] : []),
    ...homes.map((home) => ({ id: home.id, name: homeName(home.owner), words: `Enter ${homeName(home.owner)}` })),
  ];
  const goIn = (home: string, buying: boolean, name: string) => {
    openGearWindow({ view: 'door', toggle: true });
    enter(door, home, buying, name);
  };
  for (const way of ways) if (ui.clicked(DOOR_IDS.home(way.id))) goIn(way.id, false, way.name);
  const now = Date.now();
  const pressed = armed?.key === door.key && armed.until > now;
  if (!own && ui.clicked(DOOR_IDS.buy)) {
    if (pressed) {
      openGearWindow({ view: 'door', toggle: true });
      buy(door, enter);
    } else armed = { key: door.key, until: now + CONFIRM_WITHIN_MS };
  }
  const price = aurem(priceAt(door.key));
  const buying = armed?.key === door.key && armed.until > now;
  const sale = own
    ? own.key === door.key
      ? []
      : [words('You own a home already.', size, INK.faint)]
    : [
        pressNode(
          DOOR_IDS.buy,
          buying ? `Press again to buy a home here for ${price}` : `Buy a home here · ${price}`,
          buying ? 'warn' : 'button',
          '',
          size,
        ),
      ];
  return {
    width: 'grow',
    direction: 'column',
    gap: 10,
    children: [
      label('Homes here', size),
      ...ways.map((way) => pressNode(DOOR_IDS.home(way.id), way.words, 'primary', '', size)),
      ...sale,
    ],
  };
}
