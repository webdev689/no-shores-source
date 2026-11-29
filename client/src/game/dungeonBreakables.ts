// What a hit breaks in a dungeon, drawn as the room's snapshot says it stands (crates/room/src/breakables.rs): the
// hidden vault's cracked walls, each in the style's own wall picture with dark jagged cracks from its foot to near its
// lintel, plain once looked at, as Zelda's; one broken crumbles over CRUMBLE_S, its stones falling and settling at its
// foot in a little dust, and lies there as rubble until it stands again. Each break is heard where it happens.
import { type ForgedModel, type MeshBuilder, meshBuilder } from '../models/model.ts';
import { randomFromSeed } from '../models/random.ts';
import { type Box, type DungeonLayout, SIDE_STEPS } from './dungeonLayout.ts';
import { box, COLOUR, face, lookAt } from './dungeonMesh.ts';
import { layModel } from './entrances.ts';

/** What a breakable is, as the room numbers it. */
export const BREAKABLE = { wall: 0, wood: 1, clay: 2, cloth: 3 } as const;
/** How long a broken wall takes to fall and settle, seconds. */
export const CRUMBLE_S = 1.5;
/** Each break's sound by what broke, an existing recording each (content/audio/sounds.json). */
export const BREAK_CUES: Readonly<Record<number, string>> = {
  [BREAKABLE.wall]: 'amb.rock.fall',
  [BREAKABLE.wood]: 'sea.ship.break',
  [BREAKABLE.clay]: 'amb.dungeon.rubble',
  [BREAKABLE.cloth]: 'story.thud',
};

/** A wall's stones as it falls: so many across and so many up. */
const STONES_ACROSS = 4;
const STONES_UP = 6;
/** How far out to either side of the wall its stones come to rest, metres, and how low they lie at most. */
const SPREAD_M = 0.9;
const RUBBLE_M = 0.32;
/** The cracks on each face of a standing wall, how many bends each takes, how far each bend wanders across, their
 *  width at the foot and at the head, and how far proud of the face they lie (m). */
const CRACKS = 3;
const BENDS = 8;
const WANDER_M = 0.22;
const CRACK_FOOT_M = 0.055;
const CRACK_HEAD_M = 0.014;
const PROUD_M = 0.004;
/** The dust a falling wall raises: how many puffs, and how far they drift out (m). */
const PUFFS = 12;
/** How many planks a wooden prop smashes into, and shards a clay one. */
const PLANKS = 9;
const SHARDS = 14;
const DRIFT_M = 1.1;
const GRAVITY = 9.8;

type Point = readonly [number, number, number];
type Picture = readonly [number, number];

/** A breakable as the layout gives it: what it is and its box. */
export type BreakableLaid = readonly [number, Box] | readonly [number, Box, number];

/** How a breakable is drawn now: standing, falling (0 to 1 of its crumble), or broken; a prop with its number among
 *  the layout's props. */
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
 *  break, so it is drawn falling; one already broken when first heard lies as rubble at once. */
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
      if (!broken) this.fell.delete(index);
    });
    this.heard = now;
    const shown = laid.map(([kind, solid, prop], index): BreakableShown => {
      const which = prop === undefined ? { kind, solid, index } : { kind, solid, index, prop };
      if (!now[index]) return { ...which, fallen: null };
      const since = this.fell.get(index);
      return { ...which, fallen: since === undefined ? 1 : Math.min(1, (clock - since) / CRUMBLE_S) };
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
  const soot: Picture = [COLOUR.soot, 0];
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
  // Wound as `box` winds the face it lies on: along the wall one way facing north or east, the other facing south or
  // west.
  const forward = frame.across === 0 ? outward < 0 : outward > 0;
  let [along, up] = [path.start, from];
  for (let bend = 1; bend <= BENDS; bend += 1) {
    const share = bend / BENDS;
    const next = Math.min(wall.high - 0.05, Math.max(wall.low + 0.05, along + (path.draw() - 0.5) * 2 * WANDER_M));
    const nextUp = from + height * share;
    const [halfLow, halfHigh] = [CRACK_FOOT_M, CRACK_HEAD_M].map((width) => (width * thin) / 2);
    const lowHalf = halfLow + (halfHigh - halfLow) * (share - 1 / BENDS);
    const highHalf = halfLow + (halfHigh - halfLow) * share;
    const corners = [
      point(along - lowHalf, up),
      point(along + lowHalf, up),
      point(next + highHalf, nextUp),
      point(next - highHalf, nextUp),
    ];
    const [first, second, third, fourth] = corners as [Point, Point, Point, Point];
    face(mesh, soot, forward ? corners : [second, first, fourth, third], frame.normal, wall.top);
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

/** A wall's stones falling at `fallen` of its crumble (1 settled as rubble), and its dust while it falls: each stone
 *  from its place in the wall, dropped from the top course down, coming to rest out to either side at its foot. */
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
  const deep = deepHigh - deepLow;
  const seconds = fallen * CRUMBLE_S;
  const place = (along: number, outward: number, up: number): Point =>
    across === 0 ? [along, outward, up] : [outward, along, up];
  const outSign = across === 0 ? Math.sign(out[1]) || 1 : Math.sign(out[0]) || 1;
  for (let row = 0; row < STONES_UP; row += 1) {
    for (let column = 0; column < STONES_ACROSS; column += 1) {
      const size = [
        wide * (0.62 + draw() * 0.3),
        deep * (0.8 + draw() * 0.4),
        Math.min(RUBBLE_M, tall * (0.5 + draw() * 0.3)),
      ];
      const startAlong = low + (column + 0.5) * wide;
      const startUp = bottom + (row + 0.5) * tall;
      // The top course falls first; each falls under gravity to rest, its way out drawn to either side, most outward.
      const delay = ((STONES_UP - 1 - row) / STONES_UP) * 0.35 + draw() * 0.1;
      const restAlong = startAlong + (draw() - 0.5) * wide * 1.6;
      const side = draw() < 0.7 ? outSign : -outSign;
      const restOut = (deepLow + deepHigh) / 2 + side * (0.15 + draw() * SPREAD_M) * (0.4 + row / STONES_UP);
      const restUp = bottom + (size[2] ?? 0) / 2 + (draw() < 0.3 ? (size[2] ?? 0) * 0.6 : 0);
      const drop = Math.max(0, startUp - restUp);
      const falling = Math.max(0, seconds - delay);
      const landS = Math.sqrt((2 * drop) / GRAVITY);
      const share = landS > 0 ? Math.min(1, falling / landS) : 1;
      const up = Math.max(restUp, startUp - 0.5 * GRAVITY * falling * falling);
      const along = startAlong + (restAlong - startAlong) * share;
      const outward = (deepLow + deepHigh) / 2 + (restOut - (deepLow + deepHigh) / 2) * share;
      const half = size.map((part) => part / 2);
      const [sizeAlong = 0, sizeOut = 0, sizeUp = 0] = half;
      const [near, far] = [
        place(along - sizeAlong, outward - sizeOut, up - sizeUp),
        place(along + sizeAlong, outward + sizeOut, up + sizeUp),
      ];
      box(
        mesh,
        picture,
        [Math.min(near[0], far[0]), Math.min(near[1], far[1]), near[2]],
        [Math.max(near[0], far[0]), Math.max(near[1], far[1]), far[2]],
      );
    }
  }
  if (fallen >= 1) return;
  // Dust: pale puffs blown out of the wall, rising a little and thinning to nothing as it settles.
  const dust: Picture = [COLOUR.dust, 0];
  for (let puff = 0; puff < PUFFS; puff += 1) {
    const along = low + (high - low) * draw();
    const side = draw() < 0.5 ? -1 : 1;
    const outward = (deepLow + deepHigh) / 2 + side * DRIFT_M * fallen * (0.4 + draw() * 0.6);
    const up = bottom + 0.2 + draw() * (top - bottom) * 0.6 + fallen * 0.4;
    const half = 0.12 * (1 - fallen) * (0.6 + draw() * 0.8);
    if (half <= 0.005) continue;
    const middle = place(along, outward, up);
    box(
      mesh,
      dust,
      [middle[0] - half, middle[1] - half, middle[2] - half],
      [middle[0] + half, middle[1] + half, middle[2] + half],
    );
  }
}

/** A smashed prop at `fallen` of its smash (1 settled): its planks or shards, in its own picture, thrown up and out
 *  from its box and falling to lie flat round its foot, in a little dust while they fly. */
function smashedProp(
  mesh: MeshBuilder,
  picture: Picture,
  solid: Box,
  index: number,
  kind: number,
  fallen: number,
): void {
  const [minX, minY, maxX, maxY, bottom, top] = solid;
  const draw = randomFromSeed(7_919 + index * 13).next;
  const middle = [(minX + maxX) / 2, (minY + maxY) / 2] as const;
  const seconds = fallen * CRUMBLE_S;
  const pieces = kind === BREAKABLE.wood ? PLANKS : SHARDS;
  for (let piece = 0; piece < pieces; piece += 1) {
    const turn = draw() * Math.PI * 2;
    const speed = 0.8 + draw() * 1.6;
    const lift = 1 + draw() * 2.2;
    const [startX, startY, startUp] = [
      minX + (maxX - minX) * draw(),
      minY + (maxY - minY) * draw(),
      bottom + (top - bottom) * draw(),
    ];
    const size =
      kind === BREAKABLE.wood ? [0.3 + draw() * 0.35, 0.07, 0.025] : [0.09 + draw() * 0.08, 0.07 + draw() * 0.06, 0.03];
    const lies = bottom + (size[2] ?? 0) / 2;
    // Up and down under gravity, to land where it first comes back to the floor.
    const landS = (lift + Math.sqrt(lift * lift + 2 * GRAVITY * Math.max(0, startUp - lies))) / GRAVITY;
    const flying = Math.min(seconds, landS);
    const x = startX + Math.sin(turn) * speed * flying + (startX - middle[0]) * 0.2;
    const y = startY - Math.cos(turn) * speed * flying + (startY - middle[1]) * 0.2;
    const up = Math.max(lies, startUp + lift * flying - 0.5 * GRAVITY * flying * flying);
    const along = draw() < 0.5;
    const [halfX, halfY] = along ? [(size[0] ?? 0) / 2, (size[1] ?? 0) / 2] : [(size[1] ?? 0) / 2, (size[0] ?? 0) / 2];
    const halfUp = (size[2] ?? 0) / 2;
    box(mesh, picture, [x - halfX, y - halfY, up - halfUp], [x + halfX, y + halfY, up + halfUp]);
  }
  if (fallen >= 1) return;
  const dust: Picture = [COLOUR.dust, 0];
  for (let puff = 0; puff < PUFFS / 2; puff += 1) {
    const half = 0.08 * (1 - fallen) * (0.6 + draw() * 0.8);
    const [x, y] = [middle[0] + (draw() - 0.5) * 1.6 * fallen, middle[1] + (draw() - 0.5) * 1.6 * fallen];
    const up = bottom + 0.15 + draw() * 0.5;
    if (half > 0.005) box(mesh, dust, [x - half, y - half, up - half], [x + half, y + half, up + half]);
  }
}

/** Every breakable as drawn now, as one mesh: a standing wall cracked, a broken one falling or lying as rubble; a prop
 *  standing as `models` (by its number among the layout's props) lays it, or smashed. */
export function breakablesMesh(
  layout: DungeonLayout,
  shown: readonly BreakableShown[],
  models: readonly (ForgedModel | null)[] = [],
): ForgedModel {
  const mesh = meshBuilder();
  for (const { kind, solid, index, fallen, prop } of shown) {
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

/** What a set of breakables drawn now is keyed by, so the mesh is built again only as one stands, breaks or falls. */
export function breakablesKey(shown: readonly BreakableShown[]): string {
  return shown.map(({ fallen }) => (fallen === null ? 's' : fallen.toFixed(3))).join(',');
}
