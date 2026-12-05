// What a join's request says to the rooms' host (`worker.ts`): the room it asks for, the entrance it stands at, and
// the hash a session's token is known by at sea.

import { dwellingOf } from '../client/src/game/decor/dwellings.ts';
import { healthAnswer } from './health.ts';
import {
  canonicalRoom,
  forestRoom,
  isleRoom,
  nodeRoom,
  regionDungeonRoom,
  seaDungeonRoom,
  seaRoom,
  TEST_GROUND,
} from './roomNames.ts';

/** A session token's SHA-256, in hex: what the sea knows a ship played unkept by, never the token itself. */
export async function sessionHash(token: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** A room's name from its address, `/room/<name>`: lowercase letters, digits and hyphens, spelled as the room's one
 *  name (`canonicalRoom`), and one the rooms open (`opens`); null for any other. */
export function roomName(request: Request): string | null {
  const name = /^\/room\/([a-z0-9-]{1,64})$/.exec(new URL(request.url).pathname)?.[1];
  return name === undefined || !opens(canonicalRoom(name)) ? null : canonicalRoom(name);
}

/** Whether a name is spelled as a room the host opens (`RoomHost.openRoom`): the sea, a node's, a sea island's or its
 *  dungeon's, a region's dungeon's run, a block of a forest's, a fleet's, a home's or a cabin's, or
 *  the Test Ground's. Each object holds a room's WebAssembly, so a name of none is refused before an object is made for
 *  it. */
function opens(name: string): boolean {
  if (name.startsWith('fleet-') || name.startsWith(TEST_GROUND) || dwellingOf(name) !== null) return true;
  if (seaRoom(name) !== null || seaDungeonRoom(name) !== null) return true;
  if (regionDungeonRoom(name) !== null || forestRoom(name) !== null) return true;
  if (name.startsWith('isle-')) return isleRoom(name.slice('isle-'.length)) !== null;
  return name.startsWith('node-') && nodeRoom(name.slice('node-'.length)) !== null;
}

/** What a socket asking for a place no longer in the world is told as it closes (`SHUT`): a page of an earlier build
 *  stops trying it and shows the words. */
export const GONE = 'That place is gone. Reload the page.';
/** The patrol zones an earlier build's page may stand in, each with its dungeons and runs under its name. */
const GONE_ZONES = [
  'saltgrass-downs',
  'highwater-fells',
  'elder-thicket',
  'ochre-wastes',
  'lion-grasslands',
  'emerald-tangle',
  'kurgan-plateau',
  'bogmire-sloughs',
  'whitewind-tundra',
];
const GONE_ZONE = new RegExp(`^node-(${GONE_ZONES.join('|')})($|--)`);

/** Whether a WebSocket asks for a room an earlier build's page may stand in that no longer is: a patrol zone's, its
 *  dungeon's or a run under it, a passage's, or a home numbered in its range (`home-west-3`). */
export function goneRoom(request: Request): boolean {
  if (request.headers.get('Upgrade') !== 'websocket') return false;
  const name = /^\/room\/([a-z0-9-]{1,64})$/.exec(new URL(request.url).pathname)?.[1] ?? '';
  return GONE_ZONE.test(name) || name.startsWith('passage-') || /^home-(west|east)-[1-9]$/.test(name);
}

/** The room a request to the rooms' Worker joins, or its answer when it joins none: `/health`'s, 404 for a name no
 *  room has, and 426 for a room asked for without a WebSocket. */
export function joinedRoom(request: Request): string | Response {
  const name = roomName(request);
  if (!name) return healthAnswer(request) ?? new Response('Not found', { status: 404 });
  if (request.headers.get('Upgrade') !== 'websocket')
    return new Response('A room is joined by WebSocket', { status: 426 });
  return name;
}

/** The entrance a join into a node's room asks to stand at, `?entrance=<number>`: as a player comes out of that
 *  entrance's dungeon. Null for none, or anything but a number of one or two digits. */
export function entranceOf(request: Request): number | null {
  const asked = new URL(request.url).searchParams.get('entrance');
  return asked !== null && /^[0-9]{1,2}$/.test(asked) ? Number(asked) : null;
}
