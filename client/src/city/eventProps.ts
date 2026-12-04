// What the event props stand as on the page: each a module (tools/modules; the chests built in code, chestModules.ts)
// drawn at its place, turned, scaled, risen out of the ground as far as it has come, its lid swung and its crystal
// glowing: a Breach's spaces and chests, what brings foes, a boss's ring, the finds' chests, a carried crate. Each
// place works out its own each frame, and EventPropsDraw draws them; their crystal and fire also light the night.
import { CHEST_OPEN_RAD } from '../models/chest.ts';
import { FIRELIGHT, type LampPlace } from '../sky/lamps.ts';
import { CRYSTAL_LAMP } from './crystal.ts';
import { type LightKind, type ModuleLight, moduleLights } from './moduleLights.ts';
import { moduleNumber, moduleSocket } from './modules.ts';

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

/** A chest: its tier (1 to 4; 3 and over heroic) and, once opened, the seconds since. */
export type ChestLike = {
  readonly id: number;
  readonly at: Point;
  readonly tier: number;
  readonly opened: number | null;
};

/** How a chest's lid moves: the seconds it takes to swing open, and the angle it rests at. */
export const MOTION = { lidOpenS: 0.6, lidOpenRad: CHEST_OPEN_RAD } as const;

/** The lamps the crystal lights at night at a shard, its reach in metres, short so the red stays on the ground by the
 *  crystal and never runs off along a pale way; a chest opened spills a warm light. */
const LAMPS = {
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
/** A turn of its own for a prop the room places without one, steady from its id. */
export function turnOf(id: number): number {
  const mixed = Math.imul(id ^ 0x9e3779b9, 0x85ebca6b) >>> 0;
  return (mixed / 2 ** 32) * Math.PI * 2;
}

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

/** A chest a patrol stands (game/finds.ts) as a plain chest and its lid, its lid swinging back as the
 *  player opens it: its front, the module's +y, turned half round from north to look the way its place faces. */
export function foundChestProps(chest: { at: Point; facing: number; opened: number | null }): EventProp[] {
  return chestPair(PLAIN_CHEST[0], PLAIN_CHEST[1], chest.at, chest.facing + Math.PI, chest.opened);
}

/** The lamps the props light at night: red at every shard and crown, each as strong as it glows and as far as it has
 *  risen; fire at a fire or a lamp burning on one and at an airship's thrusters; a Breach's own; warm where a chest
 *  stands open. */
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
