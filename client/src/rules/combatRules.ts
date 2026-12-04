import { PROTOCOL } from '../../../generated/messages/ts/version.ts';
import { FIGHTER_FLOATS, GLANCE_FLOATS, INTENT_FLOATS } from './fighters.ts';
import { type Block, blockFloats } from './movementRules.ts';
import { BrokenCourse, type LaidBox } from './brokenCourse.ts';
import { exportsOf } from '../../../server/roomExports.ts';
import { type FishingExports, type FishingRules, fishingOf } from './fishingRules.ts';

/** The address of the room's rules a page serves under `base`. It names the protocol, which hashes the fight's
 *  layouts, so a cache never hands a new page an old `room.wasm`. */
export const roomWasmAt = (base: string): string => `${base}room.wasm?v=${PROTOCOL}`;
/** The room's rules fetched from `roomWasmAt`, asked of the server again each time (a "not modified" costs little), as
 *  a change to the rules alone leaves the layouts and so the address as they were. */
export const fetchRoomWasm = (base: string): Promise<Response> => fetch(roomWasmAt(base), { cache: 'no-cache' });

/** A fired shot's numbers after a predicted fighter's: its weapon, where it left, its velocity. */
const FIRED_FLOATS = 7;
/** Each hit's numbers after a predicted fighter's and their count: who, the damage, the stroke, and 1 for a crit. */
const HIT_FLOATS = 4;

/** A fighter the player's swing hits on a predicted tick, as the room would judge it among those the player sees: its
 *  number, the blow's damage before the gear's power, the stroke (1 to 6) and whether its statuses make it a crit. */
export interface ForeseenHit {
  readonly defender: number;
  readonly damage: number;
  readonly stroke: number;
  readonly crit: boolean;
}

/** How many numbers a fighter, an intent and a glance are, as the combat crate lays them out. */
export interface CombatSizes {
  readonly fighter: number;
  readonly intent: number;
  readonly glance: number;
}

/** A fighter the player sees, as a number and a glance, for predicting their own fighter among them. */
export interface Glanced {
  readonly id: number;
  readonly glance: Float64Array;
}

/** A shot a tick let go: its weapon's number, where it left and its velocity; a ball's velocity is its whole line, to
 *  where it stops among those the player sees, in one tick. */
export interface Fired {
  readonly ranged: number;
  readonly at: readonly [number, number, number];
  readonly velocity: readonly [number, number, number];
}

/** One of the player's own Tempest orbs as the page steers it on: where it is and its velocity (m/s), its caster's
 *  feet, look (radians) and whether they are aloft, the crosshair's mark and the look's pitch as the next input sends
 *  them, the Art it was cast in, and each foe it may seek, by its number and its chest. */
export interface OrbAsk {
  readonly at: Point3;
  readonly velocity: Point3;
  readonly feet: Point3;
  readonly look: number;
  readonly aloft: boolean;
  readonly mark: Point3 | null;
  readonly pitch: number;
  readonly art: number;
  readonly foes: readonly { readonly id: number; readonly chest: Point3 }[];
}

/** An orb a tick on: where it is, its velocity, the foe it seeks and the first it now touches, which spends it (null
 *  none). */
export interface OrbFlown {
  readonly at: Point3;
  readonly velocity: Point3;
  readonly seeks: number | null;
  readonly struck: number | null;
}

/** The numbers of an orb's ask before its foes, and of each foe (`orb_door.rs`). */
const ORB_LEAD = 17;
const ORB_FOE = 4;

/** The combat crate's player tick and arms, running in WebAssembly: the same tick, to the bit, the room takes. */
export interface CombatRules extends FishingRules {
  readonly sizes: CombatSizes;
  /** Keeps these blocks as the course every later prediction moves on, less what lies broken (`setBroken`). */
  setCourse(blocks: readonly Block[]): void;
  /** Keeps a patrol's breakables, each the boxes of the course it is, every one standing (brokenCourse.ts). */
  setBreakables?(sets: readonly (readonly LaidBox[])[]): void;
  /** Keeps a node's window of the ground (its JSON, as the land's worker cuts it) for every later prediction to stand
   *  on, or open ground with none; false if the text is not ground. */
  setGround(windowJson: string | null): boolean;
  /** Raises a boss's ring (its middle's x and y and its radius) on the node's ground predicted on, as the room's
   *  snapshot says it stands, or lets it fall with none; false where that ground is not a node's land. */
  setRing(ring: readonly [number, number, number] | null): boolean;
  /** Keeps the dungeon an ask names (any ask `room_dungeon` reads: a patrol's by its number, an Elite Dungeon by its
   *  place, a seed and a style) as the ground every later prediction stands on, its jambs and pillars its own walls
   *  and the course empty, as the dungeon's room judges bodies; false if there is none. */
  setDungeon(ask: Readonly<Record<string, string | number>>): boolean;
  /** Keeps the passage zone an ask names (`passageAsk`'s JSON: its island, week and zone) as the ground every later
   *  prediction stands on, as its room stands bodies: under ground the Forge's floor and the pieces' solids, above
   *  ground the hollow's heights and its blocks; false if the ask names no zone. */
  setPassage(ask: string): boolean;
  /** Keeps the block of a hub town's forest an ask names (`forestAsk`'s JSON: its hub town, week and depth) as the
   *  ground every later prediction stands on, its tract's heights and blocks, as its room stands bodies; false if the
   *  ask names no block. */
  setForest(ask: string): boolean;
  /** Keeps a ship's deck, as its grid's numbers (`deckFloats`), for every later prediction to stand on in place of any
   *  ground; false if the numbers are not a grid. */
  setHeights(grid: readonly number[]): boolean;
  /** Keeps a Breach's run for every later prediction: open ground under its blocks as its room stands them at room tick
   *  `tick` with the seals `open` (a bit each), made anew only as a seal or a slab changes; true if it was. */
  setBreach(open: number, tick: number): boolean;
  /** Keeps the room ticks every later prediction rides a dungeon's platforms between: the input before's and its own,
   *  as the room reckons them (crates/room/src/dungeon_platforms.rs). */
  setPlatformTicks(before: number, tick: number): void;
  /** Breaks down in the dungeon predicted on what the snapshot's bits say a hit broke there, and stands the rest
   *  again (crates/room/src/breakables.rs), and in a patrol takes their boxes out of the course; false where the
   *  ground is no dungeon's. */
  setBroken(bits: readonly number[]): boolean;
  /** Stands every later prediction on the rim round a course laid over the sea, as the sea room holds its bodies
   *  (`Floor::Sea`), made from these blocks by the rules; false if they are not blocks. */
  setRim(blocks: readonly Block[]): boolean;
  /** The player's fighter one tick on under an intent, taking up `arms` as the room does, among the fighters they
   *  see, the shot it let go, and those its swing's blow hits. */
  predict(
    fighter: Float64Array,
    intent: Float64Array,
    id: number,
    arms: number,
    view: readonly Glanced[],
  ): { readonly fighter: Float64Array; readonly fired: Fired | null; readonly hits: readonly ForeseenHit[] };
  /** One of the player's own orbs a tick on by the room's own rule for it (`room::steer_orb`); null when it is spent
   *  on reaching the point aimed at, or by rules without the door. What it strikes is the room's to say. */
  steerOrb?(orb: OrbAsk): OrbFlown | null;
  /** What hands holding these forge layers fight with, as combat's arms code. */
  armsCode(right: string | null, left: string | null, drawn: boolean): number;
  /** The farthest a stroke (1 to 6) of the melee weapon in this arms code reaches, feet to a body's middle, in a
   *  player's hands or a foe's. */
  strokeReach(arms: number, stroke: number, player: boolean): number;
  /** The half-width in radians of the arc a stroke (1 to 6) sweeps either side of its aim; 0 for no stroke. */
  strokeArc(stroke: number): number;
  /** How many ticks the parry window a press of the guard opens stays open, a player's or a foe's. */
  parryWindow(player: boolean): number;
  /** An item's fight numbers and its traits' trim, as the room's stats lay them out; empty for no kind of item. */
  itemStats(kind: number, traits: readonly string[]): Float64Array;
  /** Whether a body with its feet at `feet` reaches a thing with its foot at `foot` on the course and the ground last
   *  kept, as the room judges a take or a use: on its level, nothing solid between (`combat::sight::reaches`). */
  reaches(feet: Point3, foot: Point3): boolean;
  /** The same of a thing whose own solids stand over its foot, as a wreck's hull does (`reaches_solid`). */
  reachesSolid(feet: Point3, foot: Point3): boolean;
  /** The same of a thing standing as a box: west, north, east, south, its foot and its top
   *  (`combat::sight::reaches_box`). */
  reachesBox(feet: Point3, held: readonly [number, number, number, number, number, number]): boolean;
  /** The height of the ground last kept at (x, y), never a block's top over it. */
  groundAt(x: number, y: number): number;
}

/** A point in the world: x east, y south, z up, metres. */
type Point3 = readonly [number, number, number];

interface FightExports extends FishingExports {
  readonly memory: WebAssembly.Memory;
  reserve(length: number): number;
  release(address: number, length: number): void;
  fighter_course(address: number, length: number): number;
  fighter_ground(address: number, length: number): number;
  fighter_ring(x: number, y: number, radius: number): number;
  fighter_dungeon(address: number, length: number): number;
  fighter_passage(address: number, length: number): number;
  fighter_forest(address: number, length: number): number;
  fighter_heights(address: number, length: number): number;
  fighter_breach(open: number, tick: number): number;
  fighter_platforms(before: number, tick: number): void;
  fighter_broken(address: number, length: number): number;
  fighter_rim(address: number, length: number): number;
  fighter_predict(address: number, length: number): bigint;
  fighter_orb(address: number, length: number): bigint;
  fighter_arms(address: number, length: number): number;
  fighter_sizes(): number;
  fighter_reach(arms: number, stroke: number, player: number): number;
  fighter_stroke_arc(stroke: number): number;
  fighter_parry_window(player: number): number;
  fighter_item_stats(address: number, length: number): bigint;
  fighter_reaches(x: number, y: number, z: number, toX: number, toY: number, toZ: number): number;
  fighter_reaches_solid(x: number, y: number, z: number, toX: number, toY: number, toZ: number): number;
  fighter_reaches_box(...numbers: readonly number[]): number;
  fighter_ground_at(x: number, y: number): number;
}

/** The page's own count of the numbers in a fighter, an intent and a glance (`fighters.ts`). */
export const PAGE_SIZES: CombatSizes = { fighter: FIGHTER_FLOATS, intent: INTENT_FLOATS, glance: GLANCE_FLOATS };

/** Refuses rules that count a fighter, an intent or a glance otherwise than the page: every number would be read in
 *  the wrong place. */
export function checkSizes(sizes: CombatSizes): void {
  const { fighter, intent, glance } = PAGE_SIZES;
  if (sizes.fighter !== fighter || sizes.intent !== intent || sizes.glance !== glance)
    throw new Error("the game's rules are from another version than this page. Reload the page");
}

/** Starts the fight's rules from the compiled `room-wasm` module; refused, with a word why, if they are not the
 *  page's own. */
export function startCombatRules(module: WebAssembly.Module | WebAssembly.Instance): CombatRules {
  const exports = exportsOf(module) as unknown as FightExports;
  const lend = <T>(bytes: Uint8Array, use: (address: number) => T): T => {
    const address = exports.reserve(bytes.length);
    new Uint8Array(exports.memory.buffer, address, bytes.length).set(bytes);
    try {
      return use(address);
    } finally {
      exports.release(address, bytes.length);
    }
  };
  const take = (packed: bigint): Uint8Array => {
    const [address, length] = [Number(packed >> 32n), Number(packed & 0xffff_ffffn)];
    const bytes = new Uint8Array(exports.memory.buffer, address, length).slice();
    exports.release(address, length);
    return bytes;
  };
  const packed = exports.fighter_sizes();
  const sizes: CombatSizes = { fighter: packed & 0xff, intent: (packed >> 8) & 0xff, glance: (packed >> 16) & 0xff };
  checkSizes(sizes);
  const floatBytes = (floats: Float64Array) => new Uint8Array(floats.buffer, floats.byteOffset, floats.byteLength);
  const course = new BrokenCourse((blocks) => {
    const floats = new Float64Array(blockFloats(blocks));
    lend(floatBytes(floats), (address) => exports.fighter_course(address, floats.byteLength));
  });
  return {
    ...fishingOf(exports, lend, take),
    sizes,
    setCourse: (blocks) => course.setCourse(blocks),
    setBreakables: (sets) => course.setBreakables(sets),
    setRim: (blocks) => {
      course.forget();
      const floats = new Float64Array(blockFloats(blocks));
      return lend(floatBytes(floats), (address) => exports.fighter_rim(address, floats.byteLength)) === 1;
    },
    setGround: (windowJson) => {
      const text = new TextEncoder().encode(windowJson ?? '');
      return lend(text, (address) => exports.fighter_ground(address, text.length)) === 1;
    },
    setRing: (ring) => exports.fighter_ring(ring?.[0] ?? 0, ring?.[1] ?? 0, ring?.[2] ?? 0) === 1,
    setDungeon: (ask) => {
      course.forget();
      const text = new TextEncoder().encode(JSON.stringify(ask));
      return lend(text, (address) => exports.fighter_dungeon(address, text.length)) === 1;
    },
    setPassage: (ask) => {
      course.forget();
      const text = new TextEncoder().encode(ask);
      return lend(text, (address) => exports.fighter_passage(address, text.length)) === 1;
    },
    setForest: (ask) => {
      course.forget();
      const text = new TextEncoder().encode(ask);
      return lend(text, (address) => exports.fighter_forest(address, text.length)) === 1;
    },
    setHeights: (grid) => {
      course.forget();
      const floats = new Float64Array(grid);
      return lend(floatBytes(floats), (address) => exports.fighter_heights(address, floats.byteLength)) === 1;
    },
    setBreach: (open, tick) => {
      course.forget();
      return exports.fighter_breach(open >>> 0, Math.max(0, Math.floor(tick)) >>> 0) === 1;
    },
    setPlatformTicks: (before, tick) =>
      exports.fighter_platforms(Math.max(0, Math.floor(before)) >>> 0, Math.max(0, Math.floor(tick)) >>> 0),
    setBroken: (bits) => {
      course.setBroken(bits);
      const bytes = Uint8Array.from(bits);
      return lend(bytes, (address) => exports.fighter_broken(address, bytes.length)) === 1;
    },
    predict: (fighter, intent, id, arms, view) => {
      const floats = new Float64Array(sizes.fighter + sizes.intent + 2 + view.length * (sizes.glance + 1));
      floats.set(fighter, 0);
      floats.set(intent, sizes.fighter);
      floats[sizes.fighter + sizes.intent] = id;
      floats[sizes.fighter + sizes.intent + 1] = arms;
      view.forEach((each, index) => {
        const start = sizes.fighter + sizes.intent + 2 + index * (sizes.glance + 1);
        floats[start] = each.id;
        floats.set(each.glance, start + 1);
      });
      const bytes = take(lend(floatBytes(floats), (address) => exports.fighter_predict(address, floats.byteLength)));
      const length = bytes.length / 8;
      const numbers = new Float64Array(bytes.buffer, bytes.byteOffset, length).slice();
      const after = (index: number) => numbers[sizes.fighter + index] ?? 0;
      const extra = length - sizes.fighter;
      const counted = 1 + after(0) * HIT_FLOATS;
      if (extra !== 0 && extra !== FIRED_FLOATS && extra !== counted) return { fighter, fired: null, hits: [] };
      const fired =
        extra === FIRED_FLOATS
          ? {
              ranged: after(0),
              at: [after(1), after(2), after(3)] as const,
              velocity: [after(4), after(5), after(6)] as const,
            }
          : null;
      const hits = Array.from({ length: extra === counted ? after(0) : 0 }, (_unused, index): ForeseenHit => {
        const first = 1 + index * HIT_FLOATS;
        const [defender, damage, stroke, crit] = [after(first), after(first + 1), after(first + 2), after(first + 3)];
        return { defender, damage, stroke, crit: crit === 1 };
      });
      return { fighter: numbers.subarray(0, sizes.fighter), fired, hits };
    },
    steerOrb: (orb) => {
      const floats = new Float64Array(ORB_LEAD + orb.foes.length * ORB_FOE);
      const mark = orb.mark ? [1, ...orb.mark] : [0, 0, 0, 0];
      floats.set([...orb.at, ...orb.velocity, ...orb.feet, orb.look, orb.aloft ? 1 : 0, ...mark, orb.pitch, orb.art]);
      orb.foes.forEach((foe, index) => floats.set([foe.id, ...foe.chest], ORB_LEAD + index * ORB_FOE));
      const bytes = take(lend(floatBytes(floats), (address) => exports.fighter_orb(address, floats.byteLength)));
      const answer = new Float64Array(bytes.buffer, bytes.byteOffset, bytes.length / 8);
      const [x, y, z, east, south, up, seeks, struck] = answer;
      if (struck === undefined) return null;
      const velocity: Point3 = [east ?? 0, south ?? 0, up ?? 0];
      return { at: [x ?? 0, y ?? 0, z ?? 0], velocity, seeks: seeks || null, struck: struck || null };
    },
    armsCode: (right, left, drawn) => {
      const text = new TextEncoder().encode(`${right ?? ''}\n${left ?? ''}\n${drawn ? 'drawn' : 'worn'}`);
      return lend(text, (address) => exports.fighter_arms(address, text.length));
    },
    strokeReach: (arms, stroke, player) => exports.fighter_reach(arms, stroke, player ? 1 : 0),
    strokeArc: (stroke) => exports.fighter_stroke_arc(stroke),
    parryWindow: (player) => exports.fighter_parry_window(player ? 1 : 0),
    itemStats: (kind, traits) => {
      const text = new TextEncoder().encode([kind, ...traits].join('\n'));
      const bytes = take(lend(text, (address) => exports.fighter_item_stats(address, text.length)));
      return new Float64Array(bytes.buffer, bytes.byteOffset, bytes.length / 8).slice();
    },
    reaches: (feet, foot) => exports.fighter_reaches(...feet, ...foot) === 1,
    reachesSolid: (feet, foot) => exports.fighter_reaches_solid(...feet, ...foot) === 1,
    reachesBox: (feet, held) => exports.fighter_reaches_box(...feet, ...held) === 1,
    groundAt: (x, y) => exports.fighter_ground_at(x, y),
  };
}
