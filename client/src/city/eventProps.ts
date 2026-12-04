// What the public events' props stand as on the page: each a module (tools/modules: the Fissure's, the Grey Tithe's;
// the chests built in code, chestModules.ts) drawn at its place, turned, scaled, risen out of the ground as far as it
// has come, its lid swung and its crystal glowing. The props are worked out each frame from the event the room sends
// (its marks) and the player's chests, and drawn by EventPropsDraw; their crystal also lights the night round them.
import { CHEST_OPEN_RAD } from '../models/chest.ts';
import { FIRELIGHT, type LampPlace } from '../sky/lamps.ts';
import { CRYSTAL_LAMP } from './crystal.ts';
import { type LightKind, type ModuleLight, moduleLights } from './moduleLights.ts';
import { moduleNumber, moduleParts, moduleSocket } from './modules.ts';

type Point = readonly [number, number, number];

/** The event props' modules by name (tools/modules/catalogue.py EVENTS, and the chests of chestModules.ts), and a
 *  Breach's. */
export const PROP_MODULES = [
  'lattice-fissure',
  'lattice-fissure-sealed',
  'lattice-growth',
  'lattice-shard',
  'tithe-stores-a',
  'tithe-stores-b',
  'tithe-stores-c',
  'tithe-stores-plundered',
  'tithe-banner',
  'chest',
  'chest-lid',
  'chest-heroic',
  'chest-heroic-lid',
  // A Breach's run's spaces and pieces (tools/modules/breach_kit.py), drawn only while the player is in it.
  'breach-descent',
  'breach-mending',
  'breach-choir',
  'breach-ways',
  'breach-stair',
  'breach-hall',
  'breach-shore-was',
  'breach-shore-is',
  'breach-court',
  'breach-seal',
  'breach-slab',
  'breach-bell',
  'breach-lodestone',
  // What brings foes (`arrivalsView.ts`): the Grey Tithe's airship and the Lattice's crown.
  'tithe-airship',
  'lattice-crown',
] as const;
export type PropModule = (typeof PROP_MODULES)[number];

/** A module that opens rather than rises: its rise widens it from a line and deepens it, and the land is opened
 *  along its mouth. */
export const OPENS: ReadonlySet<EventProp['module']> = new Set<PropModule>(['lattice-fissure']);

/** One prop drawn: its module, the middle of its foot (world metres east, south, up), its turn clockwise from north,
 *  its scale, how far it has risen out of the ground (0 under it, 1 standing: one that opens, opened), how far it is
 *  swung up about its own x at its origin (a lid about its hinge, radians) and its crystal's glow (1 as built). */
export type EventProp = {
  /** An event's own module, or any other the manifest holds (an outpost's structures stand as props too). */
  readonly module: PropModule | (string & {});
  readonly at: Point;
  readonly turn: number;
  readonly scale: number;
  readonly rise: number;
  readonly lid: number;
  readonly glow: number;
  /** A colour the prop is washed in (a ghost's: green where it may stand, red where not); none for a prop itself. */
  readonly tint?: readonly [number, number, number];
  /** Drawn as the dark of a way opened through it (a gate's doorway to the company it opened to), not as itself:
   *  the opening's half width and height, and how far its face stands in front of the prop's foot, metres. */
  readonly dark?: readonly [number, number, number];
  /** Leaning about its own y, radians (an airship banking; `airshipFlight.ts`), before its lid's swing; none for a
   *  module that opens. */
  readonly roll?: number;
  /** A fire or a lamp burning on it, `burns[0]` metres over its foot, its light reaching `burns[1]` metres: a warning
   *  fire on its woodpile, a lighthouse's lamp (`game/widowsWalk.ts`); none for a prop that burns nothing. */
  readonly burns?: readonly [number, number];
};

/** A mark of the running event as the room sends it (protocol PublicMark): what it is, its id, where it stands, its
 *  health (0 to 1: a store's, the growth's; the fissure's, how far open; a shard's, its life left) and its state. */
export type PublicMarkLike = {
  readonly kind: number;
  readonly id: number;
  readonly at: Point;
  readonly health: number;
  readonly state: number;
};

/** The event as the room sends it, as far as the props need it: its phase and its marks. */
export type PublicEventLike = {
  readonly phase: number;
  /** Its countdown while it runs, its result's time left once over (the room's ticks). */
  readonly ticksLeft: number;
  readonly marks: readonly PublicMarkLike[];
};

/** The room's ticks a second, an event's countdown and how long its result shows (crates/room/src/public/mod.rs). */
const TICKS = { perSecond: 60, countdown: 8 * 3_600, result: 12 * 60 } as const;

/** A chest of the player's at the event's ground: its tier (1 to 4) and, once opened, the seconds since. */
export type ChestLike = {
  readonly id: number;
  readonly at: Point;
  readonly tier: number;
  readonly opened: number | null;
};

/** The marks' kinds and states (protocol PublicMark), and the event's phases. */
export const MARK = { fissure: 1, growth: 2, store: 3, shard: 4, carried: 5, banner: 7 } as const;
export const GROWTH = { rising: 1, standing: 2, sinking: 3, broken: 4 } as const;
export const STORE = { whole: 1, plundered: 2 } as const;
export const PHASE = { waiting: 0, running: 1, won: 2, failed: 3 } as const;

/** How the props move, seconds and radians: the growth rising out of the ground, sinking back and shattering; a
 *  banner driven in; a chest's lid swinging open to the angle it rests at; a shard on the ground turning, bobbing
 *  and blinking as it fades, and how much of its life is left when it begins to blink; a carried shard held at the
 *  hand, this high over the carrier's feet, at this scale; the fissure's glow breathing; the fissure tearing open,
 *  never narrower than its least while the event runs (its Warden still comes out of it), and shutting as its scar
 *  rises. */
export const MOTION = {
  growthRiseS: 2.4,
  growthSinkS: 3,
  growthShatterS: 0.5,
  bannerPlantS: 0.7,
  lidOpenS: 0.6,
  lidOpenRad: CHEST_OPEN_RAD,
  shardTurnRadS: 1.1,
  shardBobM: 0.08,
  shardBlinkBelow: 0.3,
  handM: 0.95,
  carriedScale: 0.8,
  breathe: 0.15,
  fissureOpenS: 3,
  fissureLeastOpen: 0.3,
  fissureShutS: 2.5,
} as const;

/** The lamps the crystal lights at night: along the fissure (its own x, metres), over the growth and at a shard, each's
 *  reach in metres, short so the red stays on the ground by the crystal and never runs off along a pale way; a chest
 *  opened spills a warm light. */
const LAMPS = {
  fissureAlong: [-4.5, -1.5, 1.5, 4.5],
  fissureReachM: 8,
  growthReachM: 10,
  shardReachM: 5,
  chestReachM: 5,
  thrustReachM: 16,
  crownReachM: 14,
  flameReachM: 9,
} as const;
/** The airship's thrusters' sockets (tools/modules/airship.py), each a fire lighting what is under it. */
const THRUSTERS = ['thrust-1', 'thrust-2', 'thrust-3', 'thrust-4'] as const;
const CHEST_LIGHT = [0.6, 0.42, 0.2] as const;
/** A Breach's pieces' lamps, read from where each burns (moduleLights.ts): a crystal's red, by the square of how it
 *  glows (a shard's dark root lights little, a lit point much), full at CRYSTAL_FULL, at most CRYSTAL_MOST; a fire's
 *  warmth (a candle, a hearth, a lantern); the light through stained glass, coloured and reaching further. */
const BREACH_LAMPS: Readonly<Record<LightKind, { light: readonly [number, number, number]; reachM: number }>> = {
  // Hotter than the land's crystal light: near the crystal it lights, its red runs toward its white-hot core.
  crystal: { light: [1.0, 0.34, 0.3], reachM: 10 },
  fire: { light: FIRELIGHT, reachM: 10 },
  glass: { light: [0.8, 0.5, 0.55], reachM: 14 },
};
const CRYSTAL_FULL = 0.15;
const CRYSTAL_MOST = 2.5;

/** The lamp a Breach's piece gives at `light` (its own frame placed by `place`), the piece shown at `strength`. */
export function breachLamp(light: ModuleLight, strength: number, scale: number, place: (local: Point) => Point) {
  const kind = BREACH_LAMPS[light.kind];
  const bright = strength * (light.kind === 'crystal' ? Math.min(CRYSTAL_MOST, (light.glow / CRYSTAL_FULL) ** 2) : 1);
  const shown = kind.light.map((part) => part * bright) as unknown as Point;
  return { at: place(light.at), reachM: kind.reachM * scale, light: shown };
}
/** A raid's banner's lamp: warm, this far under its pole's top (the module's part), lighting this far. */
const BANNER_LAMP = { light: [0.5, 0.34, 0.16] as const, underTopM: 0.3, reachM: 6 } as const;
const BANNER_TOP_M = moduleParts(moduleNumber('tithe-banner'))[0]?.[5] ?? 5.4;

/** What the page's own moments do to the props: a flare of the fissure's glow (0 none), the fissure's width as the
 *  page eases it (null: as the room sends it), and how far a raid won has toppled its banners (0 to 1). */
export type PropMoments = { readonly flare: number; readonly open: number | null; readonly topple: number };

/** Seconds a mark has been in its state, by its kind, id and state: StateClock keeps them for the page. */
export type Ager = (kind: number, id: number, state: number) => number;

/** When each mark came into the state it is in, so a prop's motion runs from there. The marks already there on the
 *  first frame the room's event is seen came before the page did: they stand as long done, so no beat is played
 *  again. A mark not seen for a frame is forgotten. */
export class StateClock {
  /** Keyed by kind and id as one number (kind × 2³²+ id), so a frame makes no key strings. */
  private readonly since = new Map<number, { state: number; at: number }>();
  private readonly seen = new Set<number>();
  private begun = false;

  /** The clock for one frame at `seconds`: call `age` for each mark drawn, then `done`. */
  ager(seconds: number): Ager {
    return (kind, id, state) => {
      const key = kind * 2 ** 32 + id;
      this.seen.add(key);
      const known = this.since.get(key);
      if (known?.state === state) return seconds - known.at;
      this.since.set(key, { state, at: this.begun ? seconds : -Infinity });
      return this.begun ? 0 : Infinity;
    };
  }

  /** Forgets the marks this frame did not ask after; `seen` says the room's event was there (by default, any mark). */
  done(seen = this.seen.size > 0): void {
    for (const key of this.since.keys()) if (!this.seen.has(key)) this.since.delete(key);
    this.begun ||= seen;
    this.seen.clear();
  }
}

/** A turn of its own for a prop the room places without one, steady from its id. */
export function turnOf(id: number): number {
  const mixed = Math.imul(id ^ 0x9e3779b9, 0x85ebca6b) >>> 0;
  return (mixed / 2 ** 32) * Math.PI * 2;
}

/** A turn brought into one turn, so a float on the GPU keeps its precision however long the page has run. */
const wrapped = (turn: number): number => ((turn % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);

const ease = (share: number): number => {
  const clamped = Math.min(1, Math.max(0, share));
  return clamped * clamped * (3 - 2 * clamped);
};

/** A point of a prop's own frame (x east, y south, z up) where it stands: turned clockwise from north, as a solid is
 *  (solidMesh.ts solidTurn). */
export function propPoint(prop: Pick<EventProp, 'at' | 'turn' | 'scale'>, local: Point): Point {
  const [cosine, sine] = [Math.cos(prop.turn), Math.sin(prop.turn)];
  const [x, y, z] = [local[0] * prop.scale, local[1] * prop.scale, local[2] * prop.scale];
  return [prop.at[0] + x * cosine - y * sine, prop.at[1] + x * sine + y * cosine, prop.at[2] + z];
}

const prop = (module: PropModule, foot: Point, turn: number, more: Partial<EventProp> = {}): EventProp => ({
  module,
  at: foot,
  turn,
  scale: 1,
  rise: 1,
  lid: 0,
  glow: 1,
  ...more,
});

/** A chest and its lid, the lid at the chest's hinge swung open as far as the seconds since it was opened say. */
export function chestProps(chest: ChestLike): EventProp[] {
  const heroic = chest.tier >= 3;
  const [body, lid] = heroic ? (['chest-heroic', 'chest-heroic-lid'] as const) : PLAIN_CHEST;
  return chestPair(body, lid, chest.at, turnOf(chest.id), chest.opened);
}

const PLAIN_CHEST = ['chest', 'chest-lid'] as const;

/** A chest's body at its foot turned `turn`, `scale` its size, and its lid at its hinge swung open as far as `opened`
 *  seconds say. */
function chestPair(
  body: PropModule,
  lid: PropModule,
  foot: Point,
  turn: number,
  opened: number | null,
  scale = 1,
): EventProp[] {
  const standing = prop(body, foot, turn, { scale });
  const swung = opened === null ? 0 : ease(opened / MOTION.lidOpenS) * MOTION.lidOpenRad;
  const hinge = propPoint(standing, moduleSocket(moduleNumber(body), 'hinge'));
  const glow = opened === null ? 0.8 : 1.4;
  return [{ ...standing, glow }, prop(lid, hinge, turn, { lid: swung, glow, scale })];
}

/** A plain chest carried shut, its foot at `foot`, turned `turn` and `scale` its size: a sealed crate in a figure's
 *  hands. */
export function carriedChestProps(foot: Point, turn: number, scale: number): EventProp[] {
  return chestPair(PLAIN_CHEST[0], PLAIN_CHEST[1], foot, turn, null, scale);
}

/** Where a thing held at a figure's off hand stands, metres from its feet: out to that side, and before its card,
 *  toward the eye. */
const HAND = { left: 0.42, before: 0.3 } as const;

/** A thing held at the off hand of a figure at `feet` facing `facing`, seen from `eye`, at its feet's height (the
 *  drawer or the holder lifts it to the hand). A figure is a card turned to the eye, so the thing stands just before
 *  the card, on the side of it the off hand shows on: placed at the hand itself, it would stand behind the card as
 *  often as before it, and the figure would hide it. */
export function beforeCard(feet: Point, facing: number, eye: Point): Point {
  const [toX, toY] = [eye[0] - feet[0], eye[1] - feet[1]];
  const far = Math.hypot(toX, toY) || 1;
  const [nearX, nearY] = [toX / far, toY / far];
  // The eye's right, looking at the figure; the off hand shows on the side its left lies toward.
  const [rightX, rightY] = [nearY, -nearX];
  const [handX, handY] = [-Math.cos(facing), -Math.sin(facing)];
  const side = handX * rightX + handY * rightY > 0 ? 1 : -1;
  return [
    feet[0] + side * rightX * HAND.left + nearX * HAND.before,
    feet[1] + side * rightY * HAND.left + nearY * HAND.before,
    feet[2],
  ];
}

/** A chest a patrol stands (game/finds.ts) as a public event's plain chest and its lid, its lid swinging back as the
 *  player opens it: its front, the module's +y, turned half round from north to look the way its place faces. */
export function foundChestProps(chest: { at: Point; facing: number; opened: number | null }): EventProp[] {
  return chestPair(PLAIN_CHEST[0], PLAIN_CHEST[1], chest.at, chest.facing + Math.PI, chest.opened);
}

/**
 * The props of the event the room sends and the player's chests, this frame: the fissure as far open as it is and,
 * once the event is over, the scar rising as it closes; the growth rising, standing, sinking or shattering; each
 * store whole (one of three stacks, by its id) or plundered; a shard on the ground turning and blinking as it
 * fades, a carried one at its carrier's hand; each banner driven in; each chest with its lid. `age` says how long a
 * mark has been in its state; `seconds` drives what turns and breathes.
 */
export function eventProps(
  event: PublicEventLike | null,
  chests: readonly ChestLike[],
  age: Ager,
  seconds: number,
  moments: PropMoments = { flare: 0, open: null, topple: 0 },
): EventProp[] {
  const props: EventProp[] = [];
  const over = event !== null && (event.phase === PHASE.won || event.phase === PHASE.failed);
  for (const mark of event?.marks ?? []) {
    // The room stands the fissure and the stores square to the grid; the rest take a turn of their own.
    const turn = mark.kind === MARK.fissure || mark.kind === MARK.store ? 0 : turnOf(mark.id);
    const since = age(mark.kind, mark.id, mark.state);
    switch (mark.kind) {
      case MARK.fissure: {
        const breathing = (1 + MOTION.breathe * Math.sin(seconds * 2.1 + mark.id)) * (1 + moments.flare);
        // Timed by the room's own ticks, so it tears open as the event begins, not as a page arrives, at any speed.
        const ticks = (over ? TICKS.result : TICKS.countdown) - (event?.ticksLeft ?? 0);
        const beenS = ticks / TICKS.perSecond;
        if (over) {
          const shut = ease(beenS / MOTION.fissureShutS);
          const open = MOTION.fissureLeastOpen * (1 - shut);
          if (open > 0.01) props.push(prop('lattice-fissure', mark.at, turn, { rise: open, glow: open * breathing }));
          // Sealed, its scar rises; failed, it closes into the plain turf.
          if (event?.phase === PHASE.won)
            props.push(prop('lattice-fissure-sealed', mark.at, turn, { rise: shut, glow: 1 - shut }));
          break;
        }
        const health = moments.open ?? mark.health;
        const open = Math.min(ease(beenS / MOTION.fissureOpenS), Math.max(MOTION.fissureLeastOpen, health));
        if (open > 0.01)
          props.push(prop('lattice-fissure', mark.at, turn, { rise: open, glow: (0.5 + 0.5 * open) * breathing }));
        break;
      }
      case MARK.growth: {
        const rise =
          mark.state === GROWTH.rising
            ? ease(since / MOTION.growthRiseS)
            : mark.state === GROWTH.sinking
              ? 1 - ease(since / MOTION.growthSinkS)
              : mark.state === GROWTH.broken
                ? 1 - ease(since / MOTION.growthShatterS)
                : 1;
        const flare = mark.state === GROWTH.broken ? 2.5 : 0.8 + 0.4 * (1 - mark.health);
        if (rise > 0) props.push(prop('lattice-growth', mark.at, turn, { rise, glow: flare }));
        break;
      }
      case MARK.store: {
        const stacks = ['tithe-stores-a', 'tithe-stores-b', 'tithe-stores-c'] as const;
        const module = mark.state === STORE.plundered ? 'tithe-stores-plundered' : stacks[mark.id % 3];
        props.push(prop(module ?? 'tithe-stores-a', mark.at, turn));
        break;
      }
      case MARK.shard: {
        const fading = mark.health < MOTION.shardBlinkBelow;
        const blink = fading ? 0.5 + 0.5 * Math.sign(Math.sin(seconds * (6 + 10 * (1 - mark.health)))) : 1;
        const bob = MOTION.shardBobM * (1 + Math.sin(seconds * 2.3 + mark.id));
        props.push(
          prop(
            'lattice-shard',
            [mark.at[0], mark.at[1], mark.at[2] + bob],
            wrapped(turn + seconds * MOTION.shardTurnRadS),
            {
              glow: 1.2 * blink,
            },
          ),
        );
        break;
      }
      case MARK.carried:
        props.push(
          prop('lattice-shard', [mark.at[0], mark.at[1], mark.at[2] + MOTION.handM], turn, {
            scale: MOTION.carriedScale,
            glow: 1.3,
          }),
        );
        break;
      case MARK.banner:
        props.push(
          prop('tithe-banner', mark.at, turn, {
            rise: ease(since / MOTION.bannerPlantS),
            lid: ease(moments.topple) * (Math.PI / 2),
          }),
        );
        break;
      default:
    }
  }
  for (const chest of chests) props.push(...chestProps(chest));
  return props;
}

/** The lamps the props light at night: red along the fissure, over the growth and at every shard, each as strong as
 *  it glows and as far as it has risen; warm where a chest stands open. */
export function propLamps(props: readonly EventProp[]): LampPlace[] {
  const lamps: LampPlace[] = [];
  const red = (strength: number) => CRYSTAL_LAMP.map((part) => part * strength) as unknown as Point;
  const fire = (strength: number) => FIRELIGHT.map((part) => part * strength) as unknown as Point;
  props.forEach((each, index) => {
    const strength = Math.min(1.5, each.glow * each.rise);
    if (strength <= 0) return;
    const place = (local: Point) => propPoint(each, local);
    const seed = index * 0.618;
    if (each.burns)
      lamps.push({
        at: place([0, 0, each.burns[0]]),
        reachM: each.burns[1],
        light: fire(strength),
        seed,
        motion: 'fire',
      });
    else if (each.module === 'lattice-fissure')
      for (const along of LAMPS.fissureAlong)
        lamps.push({
          at: place([along, 0, 0.6]),
          reachM: LAMPS.fissureReachM * each.rise,
          light: red(strength),
          seed,
          motion: 'stone',
        });
    else if (each.module === 'lattice-growth')
      lamps.push({ at: place([0, 0, 2.5]), reachM: LAMPS.growthReachM, light: red(strength), seed, motion: 'stone' });
    else if (each.module === 'tithe-airship')
      // Its thrusters burn as hard as it drives (its glow); its lean and pitch are left out, a lamp's few metres.
      THRUSTERS.forEach((name, nth) => {
        const burning = place(moduleSocket(moduleNumber(each.module), name));
        lamps.push({ at: burning, reachM: LAMPS.thrustReachM, light: fire(strength), seed: seed + nth });
      });
    else if (each.module === 'lattice-crown')
      lamps.push({
        at: place([0, 0, 0]),
        reachM: LAMPS.crownReachM * each.scale,
        light: red(strength),
        seed,
        motion: 'stone',
      });
    else if (each.module === 'lattice-shard')
      lamps.push({
        at: place([0, 0, 0.3]),
        reachM: LAMPS.shardReachM * each.scale,
        light: red(strength * 0.7),
        seed,
        motion: 'stone',
      });
    else if (each.module === 'tithe-banner')
      lamps.push({
        at: place([0, 0, BANNER_TOP_M - BANNER_LAMP.underTopM]),
        reachM: BANNER_LAMP.reachM * each.rise,
        light: BANNER_LAMP.light,
        seed,
      });
    else if (each.module.startsWith('breach-'))
      for (const lit of moduleLights(moduleNumber(each.module)) ?? []) {
        lamps.push({ ...breachLamp(lit, strength, each.scale, place), seed: seed + lit.at[0] });
      }
    else if ((each.module === 'chest-lid' || each.module === 'chest-heroic-lid') && each.lid > 0)
      lamps.push({
        at: place([0, 0.3, 0.3]),
        reachM: LAMPS.chestReachM * Math.min(1, each.lid),
        light: CHEST_LIGHT,
        seed,
      });
    // Any other module's flames (an outpost's fire pit's, its braziers') light round them as a fire does, the game's
    // fire burning at each (eventPropsPack.ts `propFires`); its lanterns' glass as a lantern does.
    else if (moduleNumber(each.module) >= 0)
      for (const lit of moduleLights(moduleNumber(each.module)) ?? [])
        if (lit.kind === 'fire')
          lamps.push({
            at: place(lit.at),
            reachM: LAMPS.flameReachM * each.scale,
            light: fire(strength),
            seed: seed + lit.at[0],
            motion: lit.enclosed ? 'lantern' : 'fire',
          });
  });
  return lamps;
}
