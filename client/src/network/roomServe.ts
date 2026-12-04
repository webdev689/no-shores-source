// The rooms' worker's side of playing alone (`roomWorker.ts`): each room opened, told and ticked as the game's thread
// says (`roomThread.ts`), what it sends said back.
import type { CourseBlock } from '../../../server/roomDoor.ts';
import type { TrekState } from './forestMessages.ts';
import { LocalRoom } from './localRoom.ts';
import type { GearMessage, Snapshot } from './roomConnection.ts';
import type { PortInfo } from '../rules/watersRules.ts';

/** How a room is opened, as `LocalRoom` opens it. */
export type Opening =
  | {
      readonly how: 'node';
      readonly nodeText: string;
      readonly foeAsks: boolean;
      readonly entrance: number | undefined;
      readonly at?: readonly [number, number] | undefined;
      readonly seas: number;
    }
  | { readonly how: 'dungeon'; readonly patrolText: string; readonly number: number; readonly seas: number }
  | { readonly how: 'run'; readonly ask: string; readonly patrolText: string }
  /** A passage zone's room from its ask (`open_passage`'s JSON: the island, the week, the zone, the route, the
   *  minute). */
  | { readonly how: 'passage'; readonly ask: string }
  /** A block of a hub town's forest's room from its ask (`open_forest`'s JSON: the hub town, the week, the depth,
   *  the route, the minute); with `trek`, the character comes into it on that trip, as one ridden there would. */
  | { readonly how: 'forest'; readonly ask: string; readonly trek?: TrekState | undefined }
  | { readonly how: 'breach'; readonly ask: string }
  | {
      readonly how: 'sea';
      readonly layoutText: string;
      readonly seed: number;
      readonly ports: readonly PortInfo[];
      readonly seas: number;
    }
  | { readonly how: 'island'; readonly word: string; readonly seas: number }
  /** A home's or a cabin's room: a flat floor walled in by its blocks (`dwellingKeep.ts`). */
  | {
      readonly how: 'flat';
      readonly spawn: { readonly x: number; readonly y: number };
      readonly blocks: readonly CourseBlock[];
    }
  | {
      readonly how: 'overSea';
      readonly spawn: { readonly x: number; readonly y: number };
      readonly blocks: readonly CourseBlock[];
    };

/** What the story asks of the wreck's room (`LocalRoom`'s story calls), each answered in turn with a number: a foe's,
 *  1 for one done or given, 0 for one refused, or for none to give. */
export type StoryAsk =
  | { readonly ask: 'wreck' | 'clear' | 'storm' }
  /** The story's sword and shield or its bow, by the gear's kind number, taken up. */
  | { readonly ask: 'take'; readonly kind: number }
  | {
      readonly ask: 'stand';
      readonly type: number;
      readonly rank: number;
      readonly x: number;
      readonly y: number;
      readonly facing: number;
      readonly level: number;
      /** Sent at the player as it stands, before any tick: the boarder met one on one. */
      readonly hunt?: boolean;
    }
  | { readonly ask: 'post'; readonly crew: number; readonly x: number; readonly y: number; readonly facing: number }
  /** The boarder met one on one, `foe`, sent at the player again: once they rise, it has no one to fight. */
  | { readonly ask: 'hunt'; readonly foe: number }
  | { readonly ask: 'spawn' | 'put'; readonly x: number; readonly y: number }
  | { readonly ask: 'block'; readonly block: CourseBlock; readonly stands: boolean }
  /** A development page's picture hooks: the player's own health set to `share` of their most (`__qaHealth`), and a
   *  captain stood `metres` off their ship at sea (`__qaFight`), -1 from a module without that door. */
  | { readonly ask: 'health'; readonly share: number }
  | { readonly ask: 'hostile'; readonly metres: number };

/** A story's ask of `room` made, and its answer, as the rooms' worker makes it. */
export function storyOn(room: LocalRoom, story: StoryAsk): number {
  const done = (made: boolean) => (made ? 1 : 0);
  switch (story.ask) {
    case 'stand': {
      const id = room.standFoe(story.type, story.rank, story.x, story.y, story.facing, story.level);
      if (id !== 0 && story.hunt) room.storyHunt(id);
      return id;
    }
    case 'hunt':
      return done(room.storyHunt(story.foe));
    case 'post':
      return done(room.storyPost(story.crew, story.x, story.y, story.facing));
    case 'take':
      return done(room.storyTake(story.kind));
    case 'storm':
      return done(room.storyStorm());
    case 'wreck':
      room.storyWreck();
      return 1;
    case 'clear':
      room.clearFoes();
      return 1;
    case 'spawn':
      room.setSpawn(story.x, story.y);
      return 1;
    case 'put':
      room.putPlayer(story.x, story.y);
      return 1;
    case 'block':
      if (story.stands) room.standBlock(story.block);
      else room.takeBlock(story.block);
      return 1;
    case 'health':
      return done(room.healthTo(story.share));
    case 'hostile': {
      const stood = room.qaHostile(story.metres);
      return stood === null ? -1 : done(stood);
    }
  }
}

/** What the game's thread tells the rooms' worker. */
export type ToRooms =
  | { readonly kind: 'open'; readonly id: number; readonly module: WebAssembly.Module; readonly opening: Opening }
  | { readonly kind: 'input'; readonly id: number; readonly bytes: Uint8Array<ArrayBuffer> }
  | { readonly kind: 'pump'; readonly id: number; readonly seconds: number }
  | { readonly kind: 'word'; readonly id: number; readonly isle: number }
  | { readonly kind: 'story'; readonly id: number; readonly story: StoryAsk }
  | { readonly kind: 'close'; readonly id: number };

/** What the rooms' worker says back: a word answers a word asked or a story's ask, in turn, as text. */
export type FromRooms =
  | { readonly kind: 'opened'; readonly id: number; readonly player: number; readonly epoch: number }
  | { readonly kind: 'failed'; readonly id: number; readonly error: string }
  | { readonly kind: 'snapshot'; readonly id: number; readonly snapshot: Snapshot }
  | { readonly kind: 'gear'; readonly id: number; readonly gear: GearMessage }
  | { readonly kind: 'word'; readonly id: number; readonly word: string }
  | { readonly kind: 'lost'; readonly id: number; readonly error: string };

/** The passage zone or the forest's block an opening's ask names, whichever its route and minute; none for any other
 *  room. */
function zoneOf(opening: Opening): string | null {
  if (opening.how !== 'passage' && opening.how !== 'forest') return null;
  const asked = JSON.parse(opening.ask) as {
    island?: string;
    hub?: string;
    week?: number;
    zone?: number;
    depth?: number;
  };
  return opening.how === 'passage'
    ? `${asked.island}-w${asked.week}-z${asked.zone}`
    : `forest-${asked.hub}-w${asked.week}-d${asked.depth}`;
}

/** The character (JSON) a passage zone's or a forest block's room `room` is given: the one `kept`; where the opening
 *  carries a trip, that one, else the room's own, on that trip. */
function carriedInto(opening: Opening, kept: string | null, room: LocalRoom): string | null {
  if (opening.how !== 'forest' || !opening.trek) return kept;
  const character = kept ?? room.keptCharacter();
  return character === null ? null : JSON.stringify({ ...(JSON.parse(character) as object), trek: opening.trek });
}

/** The rooms' side: each room opened, told and ticked as the game's thread says, what it sends said back by `say`. */
export function serveRooms(say: (told: FromRooms) => void): (told: ToRooms) => void {
  const rooms = new Map<number, LocalRoom>();
  // A dive or a trip goes on from room to room with the character, so a passage zone or a forest's block played alone
  // is given the one its last room let go of, as the server's keeper hands it on.
  let kept: string | null = null;
  // The passage zone the last room opened was, so the zone left and joined again, as a way out that failed takes the
  // player back, is carried into with the ammunition kept, as the server's host judges (`fillsAmmo`).
  let zone: string | null = null;
  const open = (id: number, module: WebAssembly.Module, opening: Opening): LocalRoom => {
    const snapshot = (whole: Snapshot) => say({ kind: 'snapshot', id, snapshot: whole });
    // Each word on the player's gear, before its tick's snapshot, as the room gives them.
    const gear = (said: GearMessage) => say({ kind: 'gear', id, gear: said });
    if (opening.how === 'node') {
      const { nodeText, foeAsks, entrance, at, seas } = opening;
      return LocalRoom.openNode(module, nodeText, snapshot, foeAsks, { gear, entrance, at, seas });
    }
    if (opening.how === 'dungeon')
      return LocalRoom.openDungeon(module, opening.patrolText, opening.number, snapshot, gear, opening.seas);
    if (opening.how === 'run') return LocalRoom.openRun(module, opening.ask, opening.patrolText, snapshot, gear);
    if (opening.how === 'passage') return LocalRoom.openPassage(module, opening.ask, snapshot, gear);
    if (opening.how === 'forest') return LocalRoom.openForest(module, opening.ask, snapshot, gear);
    if (opening.how === 'breach') return LocalRoom.openBreach(module, opening.ask, snapshot, gear);
    if (opening.how === 'island') return LocalRoom.openIsland(module, opening.word, snapshot, opening.seas, gear);
    if (opening.how === 'flat') return LocalRoom.openDwelling(module, opening.spawn, opening.blocks, snapshot, gear);
    if (opening.how === 'overSea') return LocalRoom.openOverSea(module, opening.spawn, opening.blocks, snapshot, gear);
    const { layoutText, seed, ports, seas } = opening;
    return LocalRoom.openSea(module, layoutText, snapshot, seed, ports, seas, gear);
  };
  return (told) => {
    if (told.kind === 'open') {
      try {
        const room = open(told.id, told.module, told.opening);
        const into = zoneOf(told.opening);
        const carried = carriedInto(told.opening, kept, room);
        if (into !== null && carried) room.restore(carried, into !== zone);
        zone = into;
        rooms.set(told.id, room);
        say({ kind: 'opened', id: told.id, player: room.player, epoch: room.epoch });
      } catch (error) {
        say({ kind: 'failed', id: told.id, error: error instanceof Error ? error.message : String(error) });
      }
      return;
    }
    const room = rooms.get(told.id);
    // A word or a story's ask of a room let go or lost is answered all the same: none, refused.
    if (!room) {
      if (told.kind === 'word' || told.kind === 'story') say({ kind: 'word', id: told.id, word: '' });
      return;
    }
    try {
      if (told.kind === 'input') room.send(told.bytes);
      else if (told.kind === 'word') say({ kind: 'word', id: told.id, word: room.isleWord(told.isle) });
      else if (told.kind === 'story') say({ kind: 'word', id: told.id, word: String(storyOn(room, told.story)) });
      else if (told.kind === 'close') {
        kept = room.keptCharacter() ?? kept;
        rooms.delete(told.id);
      } else room.pump(told.seconds);
    } catch (error) {
      // A room that fails is lost, as a server's room can be: let go, and the game told why.
      rooms.delete(told.id);
      say({ kind: 'lost', id: told.id, error: error instanceof Error ? error.message : String(error) });
    }
  };
}
