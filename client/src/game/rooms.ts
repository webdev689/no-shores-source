import { AccountLink, type Kept, LIVE_ACCOUNTS } from '../network/accounts.ts';
import { LIVE_ROOMS } from '../network/roomAddress.ts';
import type { Difficulty } from '../heldmap/heldMap.ts';
import { BREACH_TIERS, testRoom } from '../../../server/roomNames.ts';
import { mouthOf } from './missions.ts';

/** The rooms the game's page asks for: none with `?offline` (the game plays alone), else its `?room=`, the deployed
 *  rooms where it names none. */
export function roomAsked(search: string): string | null {
  const asking = new URLSearchParams(search);
  return asking.has('offline') ? null : (asking.get('room') ?? 'live');
}

/**
 * Where the game's rooms are, from what its page asks for (`roomAsked`): none (the game plays offline, the rooms'
 * worker running each room); a whole `ws://` or `wss://` address names a server (`?room=ws://127.0.0.1:8787` under
 * `npm run server`), anything else the deployed rooms. The answer names each room's address: `node-<id>` for a node,
 * `sea` for the sea.
 */
export function roomsFrom(given: string | null): ((name: string) => string) | null {
  if (given === null) return null;
  const server = /^wss?:\/\//.test(given) ? given.replace(/\/room(\/.*)?$/, '').replace(/\/+$/, '') : LIVE_ROOMS;
  return (name) => `${server}/room/${name}`;
}

/** Whether an address is this machine's own, where only its player runs servers. */
const LOOPBACK = /^(?:https?|wss?):\/\/(?:127\.0\.0\.1|localhost|\[::1\])(?::\d+)?(?:\/|$)/;

/** Where the game's accounts are, from the rooms its page asks for and its `?accounts=`. The deployed rooms keep
 *  characters on the deployed accounts; a room server on this machine keeps them on accounts named on this machine
 *  (`?accounts=http://127.0.0.1:8788` under `npm run accounts`). A session goes nowhere else, so a crafted link
 *  cannot send it to another's room or accounts: offline, or with a room server or accounts elsewhere, none are
 *  kept. */
export function accountsFrom(rooms: string | null, given: string | null): string | null {
  if (rooms === null) return null;
  const named = /^wss?:\/\//.test(rooms);
  if (named && !LOOPBACK.test(rooms)) return null;
  if (given !== null && LOOPBACK.test(given)) return given;
  return named ? null : LIVE_ACCOUNTS;
}

/** The page's account, from its address: the link to the accounts its rooms and `?accounts=` name (null offline),
 *  and a way to the session's token the rooms keep the player's character by, as it stands once the player is signed
 *  in or made a guest. A Discord sign-in comes back with a code in the address's fragment, which is taken and cleared
 *  at once; the tab's own nonce (in `passing`) redeems it. */
export function accountOf(
  page: Location,
  kept: Kept,
  passing: Kept,
): { link: AccountLink | null; session: () => Promise<string | null> } {
  const asking = new URLSearchParams(page.search);
  const where = accountsFrom(roomAsked(page.search), asking.get('accounts'));
  if (where === null) return { link: null, session: () => Promise.resolve(null) };
  const link = new AccountLink(where, kept, undefined, passing);
  if (link.takeFrom(page.hash)) history.replaceState(null, '', `${page.pathname}${page.search}`);
  // The token is read as each room connects, so a sign-in made after startup (at the story's helm) is the one used.
  const first = link.session();
  return { link, session: () => first.then(() => link.token) };
}

/** The difficulty a node's room stands at on a voyage's: a social space is one for everyone, and an outpost site its
 *  guild's, at Normal whatever it is; a patrol, mission, dungeon or boss stands at the voyage's own. */
export function roomSeas(node: { readonly kind: string }, difficulty: Difficulty): Difficulty {
  return node.kind === 'social' || node.kind === 'outpost' ? 'normal' : difficulty;
}

/** A node's room's name: at a voyage's harder difficulty its own room (`node-<id>--elite`), as `roomSeas` stands it; an
 *  outpost site is the room of the player's guild's outpost there (`node-<id>--guild-<key>`), or the wild site for one
 *  in no guild. */
export function nodeRoom(
  node: { readonly id: string; readonly kind: string },
  difficulty: Difficulty,
  guild: string | null = null,
): string {
  if (node.kind === 'outpost') return guild ? `node-${node.id}--guild-${guild}` : `node-${node.id}`;
  const seas = roomSeas(node, difficulty);
  return seas === 'normal' ? `node-${node.id}` : `node-${node.id}--${seas}`;
}

/** A patrol's dungeon's room's name before any run: `node-<id>--dungeon-<number>`, the one shared room at Normal, or
 *  `node-<id>--elite--dungeon-<number>`, whose runs (`runOf`) are its rooms at Elite and Abyss. */
export function dungeonRoom(patrol: { readonly id: string }, difficulty: Difficulty, number: number): string {
  const seas = difficulty === 'normal' ? '' : `--${difficulty}`;
  return `node-${patrol.id}${seas}--dungeon-${number}`;
}

/** Other names for Elite and Abyss, which a place the accounts kept may still carry. */
const OLD_NAMES: Readonly<Record<string, Difficulty>> = { rough: 'elite', storm: 'abyss' };
/** The one Elite Dungeon with a Worm's Throat behind its wall. */
const THROATED = 'saltworm-warrens';

/** The node and difficulty a node's room is for (`node-<id>`, `node-<id>--elite`, a guild's outpost's
 *  `node-<id>--guild-<key>` at Normal), the patrol's dungeon it is
 *  (`--dungeon-<number>` after those, never a node's own name), a playlist's run's foes' level (`--playlist-<level>`),
 *  a Breach's run's tier (`--breach-<tier>` after its gate's zone alone, 0 Normal, 1 Hard), a story mission's
 *  id (`--mission-<n>` after its patrol zone alone), and its run's instance (`--run-<instance>` last, or a test room's
 *  `--test-<instance>`); null for any other room. */
export function nodeOfRoom(room: string): {
  readonly id: string;
  readonly seas: Difficulty;
  readonly dungeon: number | null;
  readonly run: string | null;
  readonly playlist: number | null;
  /** A guild's outpost's key: its room, or the guild dungeon's run behind its Delve Gate. */
  readonly guild: string | null;
  /** A Breach's run's tier: 0 Normal, 1 Hard. */
  readonly breach: number | null;
  /** A mission's id, a story's or a house's: its run, after its zone (`missions.ts`). */
  readonly mission: string | null;
  /** The Worm's Throat behind the Saltworm Warrens' wall: only ever a run, at Elite (server/roomNames.ts). */
  readonly throat?: true;
  /** A developer's test room: its instance after `--test-` where a run's is after `--run-`. */
  readonly test?: true;
  /** A test copy on the story's way: the story's task its test character begins at (`--story-<task>`). */
  readonly story?: number;
} | null {
  const found =
    /^node-([a-z0-9]+(?:-[a-z0-9]+)*)(?:--guild-([0-9a-f]{32}))?(?:--(elite|abyss|rough|storm))?(?:--dungeon-([0-5]))?(?:--playlist-([1-9][0-9]?)|--(sea)|--breach-(normal|hard)|--((?!story-)[a-z]+-[1-9][0-9]?)|--(worms-throat))?(?:--story-([0-9]{1,2}))?(?:--(run|test)-([a-z0-9]{8}))?$/.exec(
      room,
    );
  if (!found?.[1]) return null;
  const [, id, guild, named, number, listed, atSea, tier, mission, throat, told, kind, run] = found;
  // A mission's run is only ever a run (or its test run), at Normal, of its zone alone (server/roomNames.ts): `mouthOf`
  // tells a mission's id from any other mark of that shape.
  const plain = guild === undefined && named === undefined && number === undefined;
  if (mission !== undefined && (!plain || kind === undefined || mouthOf(id, mission) === null)) return null;
  if (told !== undefined && kind !== 'test') return null;
  if (throat !== undefined && (!plain || kind !== 'run' || id !== THROATED)) return null;
  const dungeon = number === undefined ? null : Number(number);
  const seas =
    throat !== undefined ? 'elite' : named === undefined ? 'normal' : (OLD_NAMES[named] ?? (named as Difficulty));
  const playlist = listed === undefined ? null : Number(listed);
  // A run started from the Playlist is an Elite Dungeon's alone, at Elite or Abyss, as the rooms read it; one started
  // at sea may be at Normal too, from the island's tiles (server/roomNames.ts).
  const marked = playlist !== null || atSea !== undefined;
  if (marked && (dungeon !== null || run === undefined || (seas === 'normal' && playlist !== null))) return null;
  // A guild's outpost is a bare node's; its dungeon a run at a tier, never a patrol's dungeon, a playlist's or a
  // Breach's.
  const guilded = dungeon !== null || marked || tier !== undefined || (named !== undefined && run === undefined);
  if (guild !== undefined && guilded) return null;
  // A Breach's run names its gate's zone and its tier alone, and is only ever a run (server/roomNames.ts).
  const breach = tier === undefined ? null : BREACH_TIERS.indexOf(tier as (typeof BREACH_TIERS)[number]);
  if (breach !== null && (named !== undefined || dungeon !== null || run === undefined)) return null;
  // A test room is one the rooms open (server/roomNames.ts); a Breach's gate's zone copy is no run.
  if (kind === 'test' && !testRoom(room)) return null;
  const zoneCopy = kind === 'test' && breach === null && named === undefined && mission === undefined;
  return {
    id,
    seas,
    dungeon,
    run: zoneCopy ? null : (run ?? null),
    playlist,
    guild: guild ?? null,
    breach,
    mission: mission ?? null,
    ...(throat !== undefined && { throat: true }),
    ...(kind === 'test' && { test: true }),
    ...(told !== undefined && { story: Number(told) }),
  };
}

// A run's instance is drawn as the server's Find a Company draws one, and a run started at sea read, by one rule; a
// passage zone's and a forest block's rooms are named, and a full one's refusal said, as the servers name and say them.
export {
  FOREST_COPIES,
  FOREST_FULL,
  forestDungeonBase,
  forestRoom,
  forestRoomName,
  PASSAGE_COPIES,
  PASSAGE_FULL,
  passageRoom,
  passageRoomName,
  runInstance,
  startedAtSea,
} from '../../../server/roomNames.ts';
export { NO_WAY_HERE } from '../../../server/arrival.ts';

/** The copy of a Breach's gate's zone a test run of it is opened from, named by the run's instance; null for a room
 *  that is no Breach's test run. */
export function testZoneOf(room: string): string | null {
  const named = nodeOfRoom(room);
  return named?.test && named.breach !== null ? `node-${named.id}--test-${named.run ?? ''}` : null;
}

/** A run's room: the dungeon's room's name, then its instance. */
export function runOf(base: string, instance: string): string {
  return `${base}--run-${instance}`;
}

/** The run of `base` a company member is in, of the places the company's members play in; null for none. */
export function sharedRun(base: string, places: readonly (string | null)[]): string | null {
  const ofBase = (place: string | null): place is string =>
    place !== null && place.startsWith(`${base}--run-`) && /^[a-z0-9]{8}$/.test(place.slice(`${base}--run-`.length));
  return places.find(ofBase) ?? null;
}

/** Where the page's company's members play, from a fresh Roster: none alone, offline, or when the accounts do not
 *  answer. */
export async function companyPlaces(link: AccountLink | null): Promise<string[]> {
  const roster = await link?.roster().catch(() => null);
  if (!roster || typeof roster === 'string') return [];
  return (roster.company?.members ?? []).flatMap((member) => (member.place === null ? [] : [member.place]));
}
