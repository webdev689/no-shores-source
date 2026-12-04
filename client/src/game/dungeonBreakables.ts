// What a hit breaks in a dungeon, drawn as the room's snapshot says it stands (crates/room/src/breakables.rs): the
// hidden vault's and the alcoves' cracked walls, each in the style's own wall picture with dark jagged cracks from its
// foot to near its lintel, plain once looked at, as Zelda's; one broken crumbles over CRUMBLE_S, its stones falling and
// settling at its foot (its dust is combat/breakDust.ts's), and lies there as rubble until it stands again. A smashed
// piece leaves its splinters where it stood; rubble is dungeonRubble.ts's and what comes down dungeonCollapses.ts's.
// Each break is heard where it happens.
import { type ForgedModel, type MeshBuilder, meshBuilder } from '../models/model.ts';
import { randomFromSeed } from '../models/random.ts';
import { type Box, type DungeonLayout, SIDE_STEPS } from './dungeonLayout.ts';
import type { Cc0 } from './dungeonCc0.ts';
import { box, COLOUR, face, lookAt } from './dungeonMesh.ts';
import { layModel } from './entrances.ts';
import { CLAY, standingBarrel, standingPot } from './dungeonVessels.ts';
import { comingMesh, CRUMBLE_S, FALLS, RUBBLE, stone } from './dungeonCollapses.ts';
import { rubbleMesh } from './dungeonRubble.ts';
import { CROSSING, CROSSING_RISE_S, crossingMesh, worksCrossing } from './dungeonCrossings.ts';

export { CRUMBLE_S };

/** What a breakable is, as the room numbers it. */
export const BREAKABLE = { wall: 0, wood: 1, clay: 2, barrel: 3, rubble: RUBBLE, ...FALLS, ...CROSSING } as const;
/** Each break's sound by what broke, an existing recording each (content/audio/sounds.json): what comes down and
 *  rubble as a wall does; a lever thrown clanks, a wheel turned creaks and a flood risen laps. */
export const BREAK_CUES: Readonly<Record<number, string>> = {
  [BREAKABLE.wall]: 'amb.rock.fall',
  [BREAKABLE.wood]: 'sea.ship.break',
  [BREAKABLE.clay]: 'amb.dungeon.rubble',
  [BREAKABLE.barrel]: 'sea.ship.break',
  [BREAKABLE.rubble]: 'amb.rock.fall',
  [BREAKABLE.pillar]: 'amb.rock.fall',
  [BREAKABLE.chandelier]: 'amb.rock.fall',
  [BREAKABLE.masonry]: 'amb.rock.fall',
  [BREAKABLE.scaffold]: 'amb.rock.fall',
  [BREAKABLE.lever]: 'amb.breach.chain',
  [BREAKABLE.wheel]: 'amb.breach.creak',
  [BREAKABLE.flood]: 'amb.breach.pool',
};

/** A wall's stones as it falls: so many across and so many up. */
const STONES_ACROSS = 4;
const STONES_UP = 6;
/** How far out to either side of the wall its stones come to rest, metres, and how low they lie at most. */
const SPREAD_M = 0.8;
const RUBBLE_M = 0.2;
/** The cracks on each face of a standing wall, how many bends each takes, how far each bend wanders across, their
 *  width at the foot and at the head, and how far proud of the face they lie (m). */
const CRACKS = 3;
const BENDS = 8;
const WANDER_M = 0.22;
const CRACK_FOOT_M = 0.04;
const CRACK_HEAD_M = 0.01;
const PROUD_M = 0.004;
/** How many planks a wooden prop the size of a crate smashes into, the most a large one does, and shards a clay one;
 *  and a crate's footprint across (m). */
const PLANKS = 9;
const MOST_PLANKS = 24;
const SHARDS = 14;
const CRATE_M = 0.6;
/** The splinters heaped low in a smashed wooden piece's footprint: how many, and how high they pile at most (m). */
const HEAPED = 7;
const HEAP_M = 0.08;
const GRAVITY = 9.8;

type Point = readonly [number, number, number];
type Picture = readonly [number, number];

/** A breakable as the layout gives it: what it is and its box. */
export type BreakableLaid = readonly [number, Box] | readonly [number, Box, number];

/** How a breakable is drawn now: standing, falling (0 to 1 of its crumble, a wheel of its water's rise), or broken; a
 *  prop with its number among the layout's props. */
export interface BreakableShown {
  readonly kind: number;
  readonly solid: Box;
  readonly index: number;
  readonly fallen: number | null;
  readonly prop?: number;
}

/** Whether a snapshot's bits say breakable `index` is broken: a bit each, eight to a byte, lowest bit first. */
export function brokenAt(bits: readonly number[], index: number): boolean {
  return (((bits[index >> 3] ?? 0) >> (index & 7)) & 1) === 1;
}

/** What the page has seen of the dungeon's breakables: each broken as it was last heard, and when one was seen to
 *  break, so it is drawn falling; one already broken when first heard lies as rubble at once, but a wheel turned whose
 *  flood has not yet risen turns from then, as the room raises the water from its turn. */
export class BreaksSeen {
  private heard: boolean[] | null = null;
  private readonly fell = new Map<number, number>();
  private laid: readonly BreakableLaid[] | null = null;

  /** Forgets the dungeon last heard, so the next is first heard whole. */
  forget(): void {
    this.heard = null;
    this.fell.clear();
  }

  /** The breakables as drawn at `clock` seconds, from the snapshot's bits; and each just seen to break, to be
   *  heard. */
  frame(
    laid: readonly BreakableLaid[],
    bits: readonly number[],
    clock: number,
  ): {
    shown: BreakableShown[];
    broke: { readonly cue: string; readonly at: Point }[];
  } {
    // Another dungeon's list is heard afresh, never as this one's breaking.
    if (laid !== this.laid) this.forget();
    this.laid = laid;
    const now = laid.map((unused, index) => brokenAt(bits, index));
    const broke: { cue: string; at: Point }[] = [];
    now.forEach((broken, index) => {
      const was = this.heard?.[index];
      if (broken && was === false) {
        this.fell.set(index, clock);
        const [kind, solid] = laid[index] ?? [0, [0, 0, 0, 0, 0, 0]];
        broke.push({
          cue: BREAK_CUES[kind] ?? 'amb.rock.fall',
          at: [(solid[0] + solid[2]) / 2, (solid[1] + solid[3]) / 2, solid[4]],
        });
      }
      // The room lists a wheel's flood right after it (`crossing_pieces`).
      const rising =
        laid[index]?.[0] === BREAKABLE.wheel && laid[index + 1]?.[0] === BREAKABLE.flood && !now[index + 1];
      if (broken && was === undefined && rising) this.fell.set(index, clock);
      if (!broken) this.fell.delete(index);
    });
    this.heard = now;
    const shown = laid.map(([kind, solid, prop], index): BreakableShown => {
      const which = prop === undefined ? { kind, solid, index } : { kind, solid, index, prop };
      if (!now[index]) return { ...which, fallen: null };
      const since = this.fell.get(index);
      const takes = kind === BREAKABLE.wheel ? CROSSING_RISE_S : CRUMBLE_S;
      return { ...which, fallen: since === undefined ? 1 : Math.min(1, (clock - since) / takes) };
    });
    return { shown, broke };
  }
}

/** The doorway a wall stands in: the frame on its storey whose opening's middle lies nearest its box's middle; its
 *  cell, and the way from the room into the corridor. */
export function doorwayOf(layout: DungeonLayout, solid: Box): { cell: number; out: readonly [number, number] } {
  const middle = [(solid[0] + solid[2]) / 2, (solid[1] + solid[3]) / 2] as const;
  const plane = layout.columns * layout.rows;
  const floors = layout.floors ?? [0];
  const storey = floors.reduce(
    (best, floor, index) => (Math.abs(floor - solid[4]) < Math.abs((floors[best] ?? 0) - solid[4]) ? index : best),
    0,
  );
  let best = { cell: 0, out: [0, 1] as readonly [number, number], far: Infinity };
  for (const [cell, side] of layout.frames) {
    if (Math.floor(cell / plane) !== storey) continue;
    const step = SIDE_STEPS[side] ?? [0, 1];
    const [column, row] = [cell % layout.columns, Math.floor(cell / layout.columns) % layout.rows];
    const edge = [(column + 0.5 + step[0] / 2) * layout.cell, (row + 0.5 + step[1] / 2) * layout.cell] as const;
    const far = Math.hypot(edge[0] - middle[0], edge[1] - middle[1]);
    if (far < best.far) best = { cell, out: step, far };
  }
  return best;
}

/** A crack up one face of a wall: from `foot` of its height (0 its foot), at `start` across it, wandering up to `reach`
 *  of its height, a thin dark strip, wider at its foot and `thin` as wide on a branch, lying just proud of the face.
 *  `across` runs along the wall, `normal` out of the face at `plane` along it. */
function crack(
  mesh: MeshBuilder,
  wall: { readonly low: number; readonly high: number; readonly bottom: number; readonly top: number },
  frame: { readonly across: 0 | 1; readonly plane: number; readonly normal: Point },
  path: {
    readonly start: number;
    readonly foot?: number;
    readonly reach: number;
    readonly thin?: number;
    readonly draw: () => number;
  },
): void {
  const soot: Picture = [COLOUR.crack, 0];
  const tall = wall.top - wall.bottom;
  const [from, height, thin] = [
    wall.bottom + tall * (path.foot ?? 0),
    tall * (path.reach - (path.foot ?? 0)),
    path.thin ?? 1,
  ];
  const outward = frame.across === 0 ? frame.normal[1] : frame.normal[0];
  const point = (along: number, up: number): Point => {
    const out = frame.plane + outward * PROUD_M;
    return frame.across === 0 ? [along, out, up] : [out, along, up];
  };
  let [along, up] = [path.start, from];
  for (let bend = 1; bend <= BENDS; bend += 1) {
    const share = bend / BENDS;
    const next = Math.min(wall.high - 0.05, Math.max(wall.low + 0.05, along + (path.draw() - 0.5) * 2 * WANDER_M));
    const nextUp = from + height * share;
    const [halfLow, halfHigh] = [CRACK_FOOT_M, CRACK_HEAD_M].map((width) => (width * thin) / 2);
    const lowHalf = halfLow + (halfHigh - halfLow) * (share - 1 / BENDS);
    const highHalf = halfLow + (halfHigh - halfLow) * share;
    // The mesh winds each face toward its normal itself.
    const corners = [
      point(along - lowHalf, up),
      point(along + lowHalf, up),
      point(next + highHalf, nextUp),
      point(next - highHalf, nextUp),
    ];
    face(mesh, soot, corners, frame.normal, wall.top);
    [along, up] = [next, nextUp];
  }
}

/** A standing cracked wall: its stone, and its cracks on both faces, drawn the same each time from its number. */
function standingWall(mesh: MeshBuilder, picture: Picture, solid: Box, index: number): void {
  const [minX, minY, maxX, maxY, bottom, top] = solid;
  box(mesh, picture, [minX, minY, bottom], [maxX, maxY, top]);
  const across: 0 | 1 = maxX - minX >= maxY - minY ? 0 : 1;
  const [low, high] = across === 0 ? [minX, maxX] : [minY, maxY];
  const draw = randomFromSeed(9_173 + index * 31).next;
  for (const [plane, sign] of across === 0
    ? [
        [minY, -1],
        [maxY, 1],
      ]
    : [
        [minX, -1],
        [maxX, 1],
      ]) {
    const normal: Point = across === 0 ? [0, sign ?? 1, 0] : [sign ?? 1, 0, 0];
    for (let nth = 0; nth < CRACKS; nth += 1) {
      const start = low + (high - low) * ((nth + 0.5) / CRACKS + (draw() - 0.5) * 0.12);
      const reach = 0.78 + draw() * 0.14;
      const frame = { across, plane: plane ?? 0, normal };
      crack(mesh, { low, high, bottom, top }, frame, { start, reach, draw });
      // A branch off it, from part way up, running out to one side.
      const foot = 0.25 + draw() * 0.35;
      const branch = { start: start + (draw() - 0.5) * 0.3, foot, reach: foot + 0.2 + draw() * 0.2, thin: 0.6, draw };
      crack(mesh, { low, high, bottom, top }, frame, branch);
    }
  }
}

/** A wall's stones falling at `fallen` of its crumble (1 settled as rubble): each from its place in the wall,
 *  dropped from the top course down, coming to rest low at its foot, within a metre to either side. */
function fallingWall(
  mesh: MeshBuilder,
  picture: Picture,
  solid: Box,
  index: number,
  fallen: number,
  out: readonly [number, number],
): void {
  const [minX, minY, maxX, maxY, bottom, top] = solid;
  const across: 0 | 1 = maxX - minX >= maxY - minY ? 0 : 1;
  const [low, high] = across === 0 ? [minX, maxX] : [minY, maxY];
  const [deepLow, deepHigh] = across === 0 ? [minY, maxY] : [minX, maxX];
  const draw = randomFromSeed(4_801 + index * 17).next;
  const [wide, tall] = [(high - low) / STONES_ACROSS, (top - bottom) / STONES_UP];
  const seconds = fallen * CRUMBLE_S;
  const middleOut = (deepLow + deepHigh) / 2;
  const place = (along: number, outward: number, up: number): Point =>
    across === 0 ? [along, outward, up] : [outward, along, up];
  const outSign = across === 0 ? Math.sign(out[1]) || 1 : Math.sign(out[0]) || 1;
  for (let row = 0; row < STONES_UP; row += 1) {
    for (let column = 0; column < STONES_ACROSS; column += 1) {
      const size: Point = [wide * (0.45 + draw() * 0.35), wide * (0.4 + draw() * 0.4), RUBBLE_M * (0.4 + draw() * 0.6)];
      const startAlong = low + (column + 0.5) * wide;
      const startUp = bottom + (row + 0.5) * tall;
      // The top course falls first; each falls under gravity to rest, most of them out on the corridor's side.
      const delay = ((STONES_UP - 1 - row) / STONES_UP) * 0.35 + draw() * 0.1;
      const restAlong = startAlong + (draw() - 0.5) * wide;
      const side = draw() < 0.7 ? outSign : -outSign;
      const restOut = middleOut + side * (0.1 + draw() * SPREAD_M);
      const restUp = bottom + size[2] / 2;
      const falling = Math.max(0, seconds - delay);
      const landS = Math.sqrt((2 * Math.max(0, startUp - restUp)) / GRAVITY);
      const share = landS > 0 ? Math.min(1, falling / landS) : 1;
      const up = Math.max(restUp, startUp - 0.5 * GRAVITY * falling * falling);
      const along = startAlong + (restAlong - startAlong) * share;
      const outward = middleOut + (restOut - middleOut) * share;
      stone(mesh, picture, place(along, outward, up), size, draw() * Math.PI * share, draw);
    }
  }
}

/** A smashed prop at `fallen` of its smash (1 settled): its planks (wood) or shards (clay), in its own picture, thrown
 *  a little up and out of its box and falling to lie flat within about a metre of its foot, on the floor (`floorAt`,
 *  a patrol's ground; its box's bottom unless given). A wooden one, as many planks as its size holds, leaves a low
 *  heap of splinters in its footprint too, all turned by where it stood, so two alike never lie alike. */
export function smashedProp(
  mesh: MeshBuilder,
  picture: Picture,
  solid: Box,
  index: number,
  kind: number,
  fallen: number,
  floorAt?: (x: number, y: number) => number,
): void {
  const [minX, minY, maxX, maxY, bottom, top] = solid;
  const clay = kind === BREAKABLE.clay;
  const draw = randomFromSeed(clay ? 7_919 + index * 13 : standingHash(solid)).next;
  const seconds = fallen * CRUMBLE_S;
  const floor = floorAt ?? (() => bottom);
  const across = Math.sqrt(Math.max(0, (maxX - minX) * (maxY - minY)));
  const planks = Math.min(MOST_PLANKS, Math.round(PLANKS * Math.max(1, across / CRATE_M)));
  if (!clay) splinters(mesh, picture, solid, draw, Math.min(1, seconds / 0.3), floor);
  for (let piece = 0; piece < (clay ? SHARDS : planks); piece += 1) {
    const turn = draw() * Math.PI * 2;
    const speed = 0.3 + draw() * 0.6;
    const lift = 0.6 + draw() * 1.0;
    const start: Point = [
      minX + (maxX - minX) * draw(),
      minY + (maxY - minY) * draw(),
      bottom + (top - bottom) * draw(),
    ];
    const size: Point = clay ? [0.07 + draw() * 0.09, 0.05 + draw() * 0.07, 0.025] : [0.3 + draw() * 0.3, 0.07, 0.025];
    // Up and down under gravity, to land where it first comes back to the floor, and lie there: on the highest floor
    // its length reaches over, so no end sinks into a slope.
    const landing = (lies: number) =>
      (lift + Math.sqrt(lift * lift + 2 * GRAVITY * Math.max(0, start[2] - lies))) / GRAVITY;
    const reach = size[0] / 2;
    const liesAt = (flown: number) => {
      const [x, y] = [start[0] + Math.sin(turn) * speed * flown, start[1] - Math.cos(turn) * speed * flown];
      const under = [0, reach, -reach].flatMap((east) => [0, reach, -reach].map((south) => floor(x + east, y + south)));
      return Math.max(...under) + size[2] / 2;
    };
    const lies = liesAt(landing(liesAt(landing(floor(start[0], start[1]) + size[2] / 2))));
    const landS = landing(lies);
    const flying = Math.min(seconds, landS);
    const middle: Point = [
      start[0] + Math.sin(turn) * speed * flying,
      start[1] - Math.cos(turn) * speed * flying,
      Math.max(lies, start[2] + lift * flying - 0.5 * GRAVITY * flying * flying),
    ];
    stone(mesh, picture, middle, size, turn + draw() * Math.PI * (flying / landS), draw);
  }
}

/** A whole number from where a piece stood, the same each time for one place and seldom the same for two. */
function standingHash([minX, minY]: Box): number {
  return Math.abs(Math.round(minX * 7_919) * 31 + Math.round(minY * 6_271) * 17) % 1_000_003;
}

/** The low heap of splinters a smashed wooden piece leaves in its footprint, `settled` of the way down (1 lying),
 *  short broken lengths crossed over each other, each a little higher than the one under it. */
function splinters(
  mesh: MeshBuilder,
  picture: Picture,
  [minX, minY, maxX, maxY]: Box,
  draw: () => number,
  settled: number,
  floor: (x: number, y: number) => number,
): void {
  for (let piece = 0; piece < HEAPED; piece += 1) {
    const [x, y] = [minX + (maxX - minX) * (0.2 + draw() * 0.6), minY + (maxY - minY) * (0.2 + draw() * 0.6)];
    const length = Math.min(maxX - minX, maxY - minY, 0.5) * (0.5 + draw() * 0.5);
    const rise = (HEAP_M - 0.02) * (piece / HEAPED) * (0.6 + draw() * 0.4);
    const size: Point = [length, 0.05 + draw() * 0.03, 0.02 * Math.max(0.3, settled)];
    // On the highest floor its length reaches over, as a plank lies, so no end sinks into a slope.
    const reach = length / 2;
    const under = [0, reach, -reach].flatMap((east) => [0, reach, -reach].map((south) => floor(x + east, y + south)));
    stone(mesh, picture, [x, y, Math.max(...under) + 0.01 + rise * settled], size, draw() * Math.PI, draw);
  }
}

/** Every breakable as drawn now, as one mesh: a standing wall cracked, a broken one falling or lying as rubble; a prop
 *  standing as `models` (by its number among the layout's props) lays it, or smashed; rubble and what comes down as
 *  they stand, fall or lie (`comingMesh`), a scaffold in `wood`, wearing the CC0 picks where `cc0` has come; a
 *  Crossing's pieces as they stand or are worked (`crossingMesh`), a drawbridge's sections in `wood`. */
export function breakablesMesh(
  layout: DungeonLayout,
  shown: readonly BreakableShown[],
  models: readonly (ForgedModel | null)[] = [],
  wood: Picture = [67, 0],
  cc0: Cc0 | null = null,
): ForgedModel {
  const mesh = meshBuilder();
  for (const each of shown) {
    const { kind, solid, index, fallen, prop } = each;
    if (kind === RUBBLE) {
      rubbleMesh(mesh, layout, each, cc0);
      continue;
    }
    if (worksCrossing(kind)) {
      crossingMesh(mesh, layout, each, shown, wood);
      continue;
    }
    if (kind > RUBBLE) {
      comingMesh(mesh, layout, each, wood, cc0);
      continue;
    }
    if (kind === BREAKABLE.clay || kind === BREAKABLE.barrel) {
      const picture = kind === BREAKABLE.clay ? CLAY : wood;
      if (fallen !== null) smashedProp(mesh, picture, solid, index, kind, fallen);
      else if (kind === BREAKABLE.clay) standingPot(mesh, solid, index);
      else standingBarrel(mesh, solid, index, wood);
      continue;
    }
    if (kind !== BREAKABLE.wall) {
      const model = prop === undefined ? null : models[prop];
      const placed = prop === undefined ? undefined : layout.props[prop];
      if (!model || !placed) continue;
      const [, x, y, z, yaw] = placed;
      const part = model.parts[0];
      if (fallen === null) layModel(mesh, model, [x, y, z], yaw);
      else if (part) smashedProp(mesh, [part.archive, part.record], solid, index, kind, fallen);
      continue;
    }
    const { cell, out } = doorwayOf(layout, solid);
    const look = lookAt(layout, cell);
    const picture: Picture = [look.set, look.wall];
    if (fallen === null) standingWall(mesh, picture, solid, index);
    else fallingWall(mesh, picture, solid, index, fallen, out);
  }
  return mesh.model();
}

/** Whether a breakable moves now, among every breakable `shown`: falling, neither standing nor lying where it fell; a
 *  flood also while its wheel turns before the room stands its floats, its water rising with the wheel, and still once
 *  its last step has surged (`crossingMesh`). */
export function breakableMoving(each: BreakableShown, shown: readonly BreakableShown[]): boolean {
  const moves = ({ fallen }: BreakableShown) => fallen !== null && fallen < 1;
  if (each.kind !== CROSSING.flood || each.fallen !== null) return moves(each);
  const wheel = shown.find((other) => other.kind === CROSSING.wheel && other.prop === each.prop);
  return wheel !== undefined && moves(wheel);
}

/** What the breakables at rest are keyed by: each standing, moving or lying, so their mesh is built again only as one
 *  stands again or starts or ends moving; what moves is built apart, each frame. */
export function breakablesKey(shown: readonly BreakableShown[]): string {
  return shown.map((each) => (each.fallen === null ? 's' : breakableMoving(each, shown) ? 'm' : 'l')).join('');
}
