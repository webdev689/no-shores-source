// Going into a dungeon and out again: a patrol's or an Elite Dungeon's from its node's entrance, and a story mission's
// run from its mouth, back out before the door the player went in by, facing away from it; a sea island's from its
// door on the sea, back out onto the island; and a run gone into from the sea (the Playlist's, the island's tiles'),
// back aboard where the ship lies; and a forest block's from its door, back out by the way the forest gives. Every
// dungeon at Elite or Abyss, every Elite Dungeon and every forest block's dungeon is a run: the company's where a
// member is in one.
import type { DwellingInto } from './decor/dwellingHere.ts';
import { enteringCopy, walkRun } from './characters/storyWalk.ts';
import { delveInstance, delveWeek, regionDungeonRoom, seaDungeonRoom } from '../../../server/roomNames.ts';
import { type RegionDungeon, regionDungeonBase, regionDungeons } from '../../../server/regionDungeons.ts';
import { activitiesAt, eliteRun } from './activities.ts';
import { roomNow } from '../sky/worldClock.ts';
import { askLayout, type DungeonAsk, type DungeonLayout, type StyleKey } from './dungeonLayout.ts';
import { BEFORE_DOOR_M, beforeDoor, type Entrance } from './entrances.ts';
import type { AtEntrance, InLandRun } from './footPlace.ts';
import { delveBase, delveLaid } from './guild/delveRoom.ts';
import { gateOut } from './guild/outpostHere.ts';
import { weekOf } from './guild/guildLaw.ts';
import { type InDungeon, type Trips, seaPlace } from './footTrips.ts';
import type { Opened } from './companyJoin.ts';
import type { Happening } from './flow.ts';
import type { DungeonDoor } from './isleLaw.ts';
import type { Difficulty } from '../heldmap/heldMap.ts';
import type { PropTable } from '../models/tables.ts';
import { dungeonRoom, nodeOfRoom, nodeRoom, runInstance, runOf, sharedRun, startedAtSea } from './rooms.ts';
import { MISSIONS, type Mission, missionAt, missionRoom, mouthOf } from './missions.ts';
import { underGate } from './explore/pathwayGate.ts';
import { THROAT_NAME } from './saltfang.ts';
import type { NodeInfo } from './worldData.ts';
import type { InBreach } from './breachView.ts';
import type { GearAsk, GearState } from '../network/gearMessages.ts';

/** What a trip reads of where the player stands on foot: the place, its node file's text, the seas of its room, the
 *  dungeon or the Breach's run they are in, the entrances its room last gave, and their gear and the way to ask of
 *  it. */
export interface TripFoot {
  readonly node: NodeInfo;
  readonly text: string;
  readonly seas: Difficulty;
  readonly dungeon: InDungeon | null;
  readonly run: InBreach | null;
  readonly landRun?: InLandRun | null;
  readonly held: { readonly entrances: { readonly entrances: readonly Entrance[] } };
  readonly gear: { readonly gear: GearState | null; ask(ask: GearAsk): void } | null;
}

/** Where a sea island's dungeon leads back to: its door's point in the sea's room (x, y, metres) and the bearing out,
 *  the way a player walks out of it (radians clockwise from north). */
export interface SeaBack {
  readonly x: number;
  readonly y: number;
  readonly facing: number;
}

/** What going in and out asks of the game: the player's place on foot, its way behind the veil, the room's module, a
 *  way into a dungeon's room (`dungeon.room`) and onto a patrol or the sea, the places the company's members play in,
 *  and the dungeons' drawers. */
export interface TripGame {
  readonly foot: () => TripFoot | null;
  readonly travel: (happening: Happening, work: () => Promise<void>) => void;
  readonly module: Promise<WebAssembly.Module>;
  readonly intoDungeon: (
    outside: { readonly node: NodeInfo; readonly text: string },
    dungeon: { readonly number: number; readonly ask: DungeonAsk; readonly room: string },
    layout: DungeonLayout,
    seas: Difficulty,
  ) => Promise<void>;
  /** Onto a node; at an outpost site, into the room of the outpost of the guild of key `guild` where one is given. */
  readonly ontoPatrol: (
    patrol: NodeInfo,
    facing: number,
    seas: Difficulty,
    arriving?: AtEntrance | 'relog',
    guild?: string | null,
  ) => Promise<void>;
  /** Into a home's or a cabin's room (`decor/dwellingTrip.ts`). */
  readonly intoDwelling?: (into: DwellingInto) => Promise<void>;
  /** Into a Breach's run, from its gate or a company member's place. */
  readonly intoBreach?: (into: InBreach) => Promise<void>;
  /** Into a story mission's run laid on land, on its node as its landmass lays it. */
  readonly intoLandRun: (into: InLandRun) => Promise<void>;
  /** Into a house's mission's run out in the forest, its room `room`, gone into from `zone`'s gate, on its block
   *  (`explore/forestMission.ts`). */
  readonly intoForestRun: (mission: Mission, room: string, zone: NodeInfo) => Promise<void>;
  /** The nodes of the landmass shown as it lays them, with their places: a mission's run on land stands on one. */
  readonly landNodes: () => readonly NodeInfo[];
  /** Runs `work` on the landmass `continent`, opened first where another is shown, the one left put back should the
   *  work fail (`tripBack.ts` `onOtherLand`). */
  readonly onLand: (continent: string, work: () => Promise<void>) => Promise<void>;
  /** Back aboard where the ship lies: over the island's tiles where it waits off the open landmass, else at sea. */
  readonly ontoSea: (back?: SeaBack) => Promise<void>;
  readonly companyPlaces: () => Promise<readonly (string | null)[]>;
  readonly drawers: {
    readonly props: PropTable | null;
    show(layout: DungeonLayout, patrol: NodeInfo, entrance: Entrance | undefined): Promise<void> | void;
  };
}

/** A forest block's dungeon as its door leads into it: its run's name before the instance, how it is laid, its tier,
 *  the continent of the hub town whose forest it is, and the way out of it, the company fallen or not. */
export interface ForestDungeonInto {
  readonly base: string;
  readonly ask: DungeonAsk;
  readonly seas: Difficulty;
  readonly continent: string;
  readonly out: (fell: boolean) => void;
}

/** A new run's instance and the Unix minute it opens, by the rooms' clock, unless a test pins them. */
const CHANCE = { instance: () => runInstance(), minute: () => Math.floor(roomNow() / 60_000) };

/** The guild dungeon's tiers by its gate's, 0 to 2. */
const DELVE_SEAS: readonly Difficulty[] = ['normal', 'elite', 'abyss'];

/** A sea island's dungeon's name, its tier after it at Elite or Abyss. */
const SEA_TIER = /^(.*?)(?:--(elite|abyss))?$/;

/** The ways into a dungeon and out again, with the props' table their entrances stand by, and into a company member's
 *  dungeon from wherever the player is. */
export function dungeonTrips(
  game: TripGame,
  chance: { readonly instance: () => string; readonly minute: () => number } = CHANCE,
): Omit<Trips, 'enter'> & {
  /** In by entrance `number`, its dungeon named `name`, a patrol's at `tier` where given (its card's draw) and else at
   *  the room's seas; into `found`, a run Find a Company found, only where it is one of this entrance's, else
   *  nowhere. */
  enter(number: number, name: string, found?: string, tier?: Difficulty): void;
  /** Out by the way in, the veil saying the company fell: before the entrance, or back to the sea. */
  fell(): void;
  /** Into a company member's dungeon or run by its room's name `place`, its node `node`; `opened` makes the work of
   *  the node as its landmass lays it, once open (`companyJoin.ts`), the node as given where none is. */
  join(node: NodeInfo, place: string, opened?: Opened): void;
  /** Into a company member's run of a region's dungeon by its room's name, from wherever the player is; out onto
   *  the sea. A name of no dungeon of that day goes nowhere. */
  joinRegion(place: string): void;
  /** Into a sea island's dungeon by its door's room name (`sea-dungeon-...`, server/roomNames.ts), back out before
   *  the door; a name that is none goes nowhere. */
  enterSeaDungeon(door: DungeonDoor): void;
  /** The work of going into a forest block's dungeon (`explore/forestGame.ts`), which the forest's veil runs: the
   *  company's run of `base` or a new one, laid by `ask` at `seas`, its place outside on `continent`; out of it by its
   *  exit or a fall by `out`. */
  forestDungeon(into: ForestDungeonInto): Promise<void>;
  /** Into a run of the Elite Dungeon `node` by its room's name, from the sea, as the Playlist launches or finds one;
   *  out of it back aboard (`ontoSea`). A patrol's dungeon's run (`--dungeon-<n>`, the address's `&run=` under `npm run
   *  dev`) is gone into as its entrance goes, and out to its patrol. */
  intoRun(node: NodeInfo, run: string): void;
  /** Into the Elite Dungeon `node` at Normal from the sea, from the island's panel: the company's run of it started at
   *  sea where one plays it, else a new one (`node-<id>--sea--run-<instance>`); out of it back aboard (`ontoSea`). */
  fromSea(node: NodeInfo): void;
  /** Into a region's dungeon of the day at `tier` (0 Normal to 2 Abyss) from the sea, from the island's tiles: the
   *  company's run of it where one plays it, else a new one; out of it back aboard (`ontoSea`). */
  fromRegion(dungeon: RegionDungeon, tier: number): void;
  /** Into the guild dungeon behind an outpost's Delve Gate, for the guild of `key`, at `tier` (0 Normal to 2 Abyss):
   *  the company's run of it or a new one, laid by its week's seed and style; out before the gate at `gate`. */
  enterDelve(key: string, tier: number, gate: Omit<AtEntrance, 'number'>): void;
} {
  /** The way out of the dungeon last gone into, kept with its room's name; `fell` when their company fell. Kept by the
   *  room, not the place on foot, so a dungeon stood in again when the way out of it failed is left the same way. */
  let out: { readonly room: string; readonly way: (fell: boolean) => void } | null = null;
  /** The way out of the dungeon stood in: none from a place it is not the way out of. */
  const wayOut = (foot: TripFoot | null) => {
    const room = foot?.dungeon?.room ?? foot?.landRun?.room;
    return room !== undefined && out?.room === room ? out.way : null;
  };
  /** Out of the dungeon stood in by the way it was gone into. */
  const leave = (fell: boolean) => wayOut(game.foot())?.(fell);
  /** A dungeon's room at `seas` from its name before any run: shared at Normal unless it is `always` a run, else the
   *  company's run of it or a new one. */
  const roomOf = (base: string, seas: Difficulty, always: boolean) => async () =>
    !always && seas === 'normal'
      ? base
      : (sharedRun(base, await game.companyPlaces()) ?? runOf(base, chance.instance()));
  /** Out to a node at `seas`, before the entrance gone in by where there was one, or under a hub town's Pathway Gate
   *  out of a mission's run begun there. */
  const toNode =
    (node: NodeInfo, seas: Difficulty, number: number, entrance?: Entrance) =>
    (layout: Pick<DungeonLayout, 'name'>, fell: boolean) => {
      const props = game.drawers.props;
      const before = entrance && props ? beforeDoor(entrance, props) : underGate(node, number);
      const arriving = before ? { number, ...before } : undefined;
      game.travel({ kind: fell ? 'wiped' : 'leave', node: node.id, name: layout.name }, () =>
        game.ontoPatrol(node, before?.facing ?? 0, seas, arriving),
      );
    };
  /** A guild's dungeon's ask for its run `room`, laid for the week the run's name carries, named for its outpost's
   *  place; and the way out of it to that guild's outpost at Normal, before its gate (`gate`, read as the player
   *  leaves), where the outpost's room stands a player by entrance 0. */
  const delveAsk = (key: string, name: string, room: string): DungeonAsk => {
    const run = nodeOfRoom(room)?.run;
    const { seed, style } = delveLaid(key, run ? delveWeek(run) : weekOf(roomNow()));
    return { seed, style: style as StyleKey, name };
  };
  const toGate =
    (node: NodeInfo, key: string, gate: () => Promise<Omit<AtEntrance, 'number'>>) =>
    (layout: DungeonLayout, fell: boolean) =>
      game.travel({ kind: fell ? 'wiped' : 'leave', node: node.id, name: layout.name }, async () => {
        const out = await gate();
        await game.ontoPatrol(node, out.facing, 'normal', { number: 0, ...out }, key);
      });
  /** Out of a run gone into from the sea, back aboard where the ship lies (`ontoSea`): over the island's tiles where it
   *  waits off one. */
  const toSea = (layout: DungeonLayout, fell: boolean) =>
    game.travel({ kind: 'surface', name: layout.name, fell }, () => game.ontoSea());
  const into =
    (
      outside: { readonly node: NodeInfo; readonly text: string },
      dungeon: { readonly number: number; readonly ask: DungeonAsk },
      seas: Difficulty,
      room: () => Promise<string>,
      away: (layout: DungeonLayout, fell: boolean) => void,
      entrance?: Entrance,
    ) =>
    async () => {
      const layout = askLayout(await game.module, dungeon.ask);
      const named = await room();
      await game.intoDungeon(outside, { ...dungeon, room: named }, layout, seas);
      await game.drawers.show(layout, outside.node, entrance);
      out = { room: named, way: (fell) => away(layout, fell) };
    };
  /** Into a story mission's run laid on land (`Mission.land`), gone into from `zone`'s mouth: on its node as the
   *  zone's landmass lays it, that landmass opened first where another is shown (a member joined from another
   *  island). Out of it only by the player's ship, back aboard where it lies (`ontoSea`), as the owner chose. A node
   *  its landmass does not lay is refused, and the trip that fails says so. */
  const intoLand = (
    kind: 'enter' | 'join',
    into: { readonly zone: NodeInfo; readonly mission: Mission },
    room: () => Promise<string>,
  ) => {
    const { zone, mission } = into;
    const work = async () => {
      const land = game.landNodes().find((each) => each.id === mission.land);
      if (!land) throw new Error(`${mission.name} is not on its landmass`);
      const named = await room();
      await game.intoLandRun({ mission: mission.id, land, room: named, zone });
      out = {
        room: named,
        way: (fell) => game.travel({ kind: 'surface', name: mission.name, fell }, () => game.ontoSea()),
      };
    };
    game.travel({ kind, node: `${zone.id}--${mission.id}`, name: mission.name }, () =>
      game.onLand(zone.continent, work),
    );
  };
  /** Into a house's mission's run out in the forest (`Mission.forest`), gone into from `zone`'s gate by its mouth
   *  `number`: on its block; out of it under the gate's arch at Normal, as out of a mission's run under ground. */
  const intoForest = (
    kind: 'enter' | 'join',
    into: { readonly zone: NodeInfo; readonly mission: Mission; readonly number: number },
    room: () => Promise<string>,
  ) => {
    const { zone, mission, number } = into;
    const work = async () => {
      const named = await room();
      await game.intoForestRun(mission, named, zone);
      out = { room: named, way: (fell) => toNode(zone, 'normal', number)(mission, fell) };
    };
    game.travel({ kind, node: `${zone.id}--${mission.id}`, name: mission.name }, work);
  };
  /** Into a region's dungeon at `tier` by its run, from the sea or by a company member's place; out back onto the
   *  sea. */
  const intoRegion = (dungeon: RegionDungeon, tier: number, room: () => Promise<string>, kind: 'enter' | 'join') => {
    const ask = { seed: dungeon.seed, style: dungeon.style, name: '' };
    void game.module.then((module) => {
      const layout = askLayout(module, ask);
      const outside = { node: seaPlace(dungeon.island, layout), text: '' };
      const work = into(outside, { number: 0, ask }, DELVE_SEAS[tier] ?? 'normal', room, toSea);
      game.travel({ kind, node: `${regionDungeonBase(dungeon, tier)}--dungeon`, name: layout.name }, work);
    });
  };
  return {
    props: () => game.drawers.props,
    enter: (number, name, found, tier) => {
      const from = game.foot();
      if (!from || from.dungeon) return;
      const { node, seas } = from;
      const entrance = from.held.entrances.entrances[number];
      const outside = { node, text: from.text };
      // A run found is gone into by its name alone; one of another dungeon or tier, or no run, goes nowhere.
      const fits = (base: string) => found === undefined || sharedRun(base, [found]) !== null;
      const roomFor = (base: string, tier: Difficulty, always: boolean) =>
        found === undefined ? roomOf(base, tier, always) : async () => found;
      // A mission's mouth: always a run, the company's or a new one, at Normal, and out again to its node at Normal.
      const mission = missionAt(node.id, number);
      if (mission) {
        const base = missionRoom(mission);
        if (!fits(base)) return;
        const ask = { mission: mission.id, name: mission.name };
        const away = toNode(node, 'normal', number, entrance);
        // On a walk of the story, its test run at the task the walker stands at.
        const walked = walkRun(base);
        const room = walked ? async () => (enteringCopy(), walked) : roomFor(base, 'normal', true);
        if (mission.land) return intoLand('enter', { zone: node, mission }, room);
        if (mission.forest) return intoForest('enter', { zone: node, mission, number }, room);
        const work = into(outside, { number, ask }, 'normal', room, away, entrance);
        game.travel({ kind: 'enter', node: `${node.id}--${mission.id}`, name }, work);
        return;
      }
      if (node.kind !== 'dungeon') {
        // Gone into at its drawn tier, and out again to the patrol at the seas the player stands in.
        const metAt = tier ?? seas;
        const ask = { patrol: node.id, name: node.name, number };
        const base = dungeonRoom(node, metAt, number);
        if (!fits(base)) return;
        const room = roomFor(base, metAt, false);
        const work = into(outside, { number, ask }, metAt, room, toNode(node, seas, number, entrance), entrance);
        game.travel({ kind: 'enter', node: `${node.id}--dungeon-${number}`, name }, work);
        return;
      }
      // An Elite Dungeon's entrance opens the week's run where this is the week's, else the Elite Dungeon at Normal;
      // its way out is at the run's own seas, as a member's who came in by the Roster is, so the company stays as one.
      void game.module.then((module) => {
        const run = eliteRun(node.id, seas, activitiesAt(module, chance.minute()));
        const words = run.seas === 'normal' ? node.name : `${node.name}, the ${run.words}`;
        const ask = { place: node.id, name: node.name };
        const base = nodeRoom(node, run.seas);
        if (!fits(base)) return;
        const room = roomFor(base, run.seas, true);
        const away = toNode(node, run.seas, number, entrance);
        const work = into(outside, { number, ask }, run.seas, room, away, entrance);
        game.travel({ kind: 'enter', node: `${node.id}--dungeon`, name: words }, work);
      });
    },
    leave: () => leave(false),
    fell: () => leave(true),
    // Through the Warrens' hollow wall into the Worm's Throat: the company's run of it or a new one, at Elite; out of
    // it the way the Warrens' run is left, before its entrance, so a run lost sends the company back there.
    throat: () => {
      const foot = game.foot();
      const from = foot?.dungeon;
      const away = wayOut(foot);
      if (!foot || !from || !away) return;
      const place = from.patrol.id;
      const ask = { throat: place, name: THROAT_NAME };
      const outside = { node: from.patrol, text: foot.text };
      // Named for the Warrens run it lies behind, by its instance: the Throat's host asks that run who may come in.
      const instance = nodeOfRoom(from.room)?.run;
      if (!instance) return;
      const room = async () => `node-${place}--worms-throat--run-${instance}`;
      const work = into(outside, { number: from.number, ask }, 'elite', room, (layout, fell) => away(fell));
      game.travel({ kind: 'enter', node: `${place}--worms-throat`, name: THROAT_NAME }, work);
    },
    // A company joins online only, where a dungeon's room never asks for its node's file.
    joinRegion: (place) => {
      const region = regionDungeonRoom(place);
      const drawn = region && regionDungeons(region.island, region.region, region.day)[region.slot];
      if (region && drawn) intoRegion(drawn, region.seas, async () => place, 'join');
    },
    join: (node, place, opened = (onIt) => () => onIt(node)) => {
      const where = nodeOfRoom(place);
      if (!where) return;
      // A member's guild dungeon is joined by its name; its way out is before its gate as the accounts keep the plot,
      // else the outpost's spawn.
      if (where.guild !== null && where.run !== null) {
        const key = where.guild;
        const ask = delveAsk(key, node.name, place);
        const work = opened((laid) => {
          const [x = 0, y = 0] = laid.spawns[0] ?? laid.centre;
          const away = toGate(laid, key, async () => (await gateOut(laid, key)) ?? { x, y, facing: 0 });
          return into({ node: laid, text: '' }, { number: 0, ask }, where.seas, async () => place, away)();
        });
        game.travel({ kind: 'join', node: `${node.id}--delve`, name: node.name }, work);
        return;
      }
      // A member's Worm's Throat is joined by its name, and left back to its Elite Dungeon at Elite, before its door.
      if (where.throat) {
        const ask = { throat: node.id, name: THROAT_NAME };
        const work = opened((laid) =>
          into({ node: laid, text: '' }, { number: 0, ask }, 'elite', async () => place, toNode(laid, 'elite', 0))(),
        );
        game.travel({ kind: 'join', node: `${node.id}--worms-throat`, name: THROAT_NAME }, work);
        return;
      }
      // A member's mission run is joined by its name, and left back to its zone at Normal.
      const mission = MISSIONS.find((each) => each.id === where.mission && each.node === node.id);
      const mouth = mission ? mouthOf(node.id, mission.id) : null;
      if (mission && mouth !== null) {
        // On land its zone's landmass is opened as the join's own (`opened`) would be.
        if (mission.land) return intoLand('join', { zone: node, mission }, async () => place);
        if (mission.forest) return intoForest('join', { zone: node, mission, number: mouth }, async () => place);
        const ask = { mission: mission.id, name: mission.name };
        const work = opened((laid) =>
          into(
            { node: laid, text: '' },
            { number: mouth, ask },
            'normal',
            async () => place,
            toNode(laid, 'normal', mouth),
          )(),
        );
        game.travel({ kind: 'join', node: `${node.id}--${mission.id}`, name: mission.name }, work);
        return;
      }
      const number = where.dungeon ?? 0;
      const ask: DungeonAsk =
        where.dungeon === null ? { place: node.id, name: node.name } : { patrol: node.id, name: node.name, number };
      void game.module.then((module) => {
        const { name } = askLayout(module, ask);
        const inside = where.dungeon === null ? `${node.id}--dungeon` : `${node.id}--dungeon-${number}`;
        const work = opened((laid) => {
          const away = startedAtSea(place) ? toSea : toNode(laid, where.seas, number);
          return into({ node: laid, text: '' }, { number, ask }, where.seas, async () => place, away)();
        });
        game.travel({ kind: 'join', node: inside, name }, work);
      });
    },
    intoRun: (node, run) => {
      const where = nodeOfRoom(run);
      if (!where || where.id !== node.id || where.run === null) return;
      // The Worm's Throat, out again to its Elite Dungeon at Elite before its door.
      if (where.throat) {
        const ask = { throat: node.id, name: THROAT_NAME };
        const work = into({ node, text: '' }, { number: 0, ask }, 'elite', async () => run, toNode(node, 'elite', 0));
        game.travel({ kind: 'enter', node: `${node.id}--worms-throat`, name: THROAT_NAME }, work);
        return;
      }
      // A story mission's run, out again before its mouth.
      const mission = MISSIONS.find((each) => each.id === where.mission && each.node === node.id);
      const mouth = mission ? mouthOf(node.id, mission.id) : null;
      if (mission && mouth !== null) {
        if (mission.land) return intoLand('enter', { zone: node, mission }, async () => run);
        if (mission.forest) return intoForest('enter', { zone: node, mission, number: mouth }, async () => run);
        const ask = { mission: mission.id, name: mission.name };
        const text = JSON.stringify({ id: node.id, kind: node.kind, name: node.name });
        const work = into(
          { node, text },
          { number: mouth, ask },
          'normal',
          async () => run,
          toNode(node, 'normal', mouth),
        );
        game.travel({ kind: 'enter', node: `${node.id}--${mission.id}`, name: mission.name }, work);
        return;
      }
      const number = where.dungeon ?? 0;
      const patrol = where.dungeon !== null;
      const ask: DungeonAsk = patrol
        ? { patrol: node.id, name: node.name, number }
        : { place: node.id, name: node.name };
      // A patrol's dungeon's run, played alone, reads of its patrol's file whose it is alone.
      const text = patrol ? JSON.stringify({ id: node.id, kind: node.kind, name: node.name }) : '';
      void game.module.then((module) => {
        const { name } = askLayout(module, ask);
        const away = patrol ? toNode(node, where.seas, number) : toSea;
        const work = into({ node, text }, { number, ask }, where.seas, async () => run, away);
        game.travel({ kind: 'enter', node: `${node.id}--dungeon${patrol ? `-${number}` : ''}`, name }, work);
      });
    },
    fromSea: (node) => {
      if (node.kind !== 'dungeon') return;
      const base = `${nodeRoom(node, 'normal')}--sea`;
      const ask = { place: node.id, name: node.name };
      void game.module.then((module) => {
        const { name } = askLayout(module, ask);
        const room = async () => sharedRun(base, await game.companyPlaces()) ?? runOf(base, chance.instance());
        const work = into({ node, text: '' }, { number: 0, ask }, 'normal', room, toSea);
        game.travel({ kind: 'enter', node: `${node.id}--dungeon`, name }, work);
      });
    },
    fromRegion: (dungeon, tier) => {
      const base = regionDungeonBase(dungeon, tier);
      const room = async () => sharedRun(base, await game.companyPlaces()) ?? runOf(base, chance.instance());
      intoRegion(dungeon, tier, room, 'enter');
    },
    enterDelve: (key, tier, gate) => {
      const from = game.foot();
      if (!from || from.dungeon || from.node.kind !== 'outpost') return;
      const { node } = from;
      const seas = DELVE_SEAS[tier] ?? 'normal';
      const base = delveBase(key, node.id, tier);
      // A new run's name carries the week it is laid for; the company's is laid for its own.
      const fresh = () => runOf(base, delveInstance(weekOf(chance.minute() * 60_000), chance.instance()));
      const work = async () => {
        const room = sharedRun(base, await game.companyPlaces()) ?? fresh();
        const ask = delveAsk(key, node.name, room);
        await into(
          { node, text: from.text },
          { number: 0, ask },
          seas,
          async () => room,
          toGate(node, key, async () => gate),
        )();
      };
      game.travel({ kind: 'enter', node: `${node.id}--delve`, name: node.name }, work);
    },
    enterSeaDungeon: ({ room, at: [x, y], facing }) => {
      const [, base = '', tier = 'normal'] = SEA_TIER.exec(room) ?? [];
      const sea = seaDungeonRoom(base);
      if (!sea || sea.run !== null) return;
      const seas = tier as Difficulty;
      const ask = { seed: sea.seed, style: sea.style as StyleKey, name: 'the Sea' };
      void game.module.then((module) => {
        const layout = askLayout(module, ask);
        const outside = { node: seaPlace(sea.continent, layout), text: '' };
        // Out before the door, as a patrol's entrance stands a player out of it: x east, y south.
        const before = { x: x + Math.sin(facing) * BEFORE_DOOR_M, y: y - Math.cos(facing) * BEFORE_DOOR_M, facing };
        const away = (laid: DungeonLayout, fell: boolean) =>
          game.travel({ kind: 'surface', name: laid.name, fell }, () => game.ontoSea(before));
        const work = into(outside, { number: 0, ask }, seas, roomOf(room, seas, false), away);
        game.travel({ kind: 'enter', node: `${room}--dungeon`, name: layout.name }, work);
      });
    },
    forestDungeon: async ({ base, ask, seas, continent, out: away }) => {
      const layout = askLayout(await game.module, ask);
      const outside = { node: seaPlace(continent, layout), text: '' };
      await into(outside, { number: 0, ask }, seas, roomOf(base, seas, true), (laid, fell) => away(fell))();
    },
  };
}
