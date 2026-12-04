// How a home and a ship's cabin are drawn: each room a module made on the page (`codedModules.ts`), drawn by the
// events' props drawer as its pieces are, under the dark of a room with no sky, lit by its own lamps and by whatever
// lanterns its owner hangs. A home is its range's share behind its door: plastered walls over a stone dado, a
// boarded floor, beams across its ceiling, its plank door in a stone surround and two windows at its back, as the
// range shows them outside. The cabin is drawn by its published mesh (`tools/ships/export_cabin.py`, bible Hulls),
// which holds its leaning sides, beams, stairs, stern windows and built furniture.
// A forged piece of the catalogue is its forged model turned to face as a module does and dressed in the kit's own
// materials.
import type { ForgedModel } from '../../models/model.ts';
import { type ShipMesh, VERTEX_BYTES } from '../../ships/shipMesh.ts';
import { GLASS_SHELL } from '../../ships/lanternMesh.ts';
import { BODY_HEIGHT } from '../../player/crosshair.ts';
import { propModel } from '../../models/props.ts';
import type { PropMeasure, PropTable } from '../../models/tables.ts';
import { worldText } from '../../terrain/landTexts.ts';
import type { EventProp } from '../../city/eventProps.ts';
import { type Coded, type CodedBox, boxesModule, codeModule } from '../codedModules.ts';
import { DRAWN_MATERIALS, type Material, STRIDE } from '../eventPropsPack.ts';
import { CATALOGUE, cataloguePiece } from './catalogue.ts';
import type { Placed, Rect } from './decorLaw.ts';
import { CABIN, type Dwelling, HOME, HOME_KEYS, STAIR_M, type Stair, dwellingIn, nosingAt } from './dwellings.ts';
import { openOver } from './dwellingKeep.ts';
import { UNIQUE_LAMPS, UNIQUE_LOOKS, uniqueModel } from './uniqueLooks.ts';

/** The shells' modules, and the name a forged piece is drawn by. */
export const HOME_SHELL = 'dwelling-home';
export const CABIN_SHELL = 'dwelling-cabin';
export const forgedName = (id: string): string => `decor-${id}`;

type Point3 = readonly [number, number, number];
const box = (low: Point3, high: Point3, material: Material, skip?: CodedBox['skip']): CodedBox =>
  skip ? { low, high, material, skip } : { low, high, material };

/** A home's room, in its own frame: its floor from (0, 0), its door on its north wall. */
export function homeShell(): CodedBox[] {
  const [, , east, south] = HOME.space.floor;
  const high = HOME.space.height;
  const [doorX] = HOME.door;
  const boxes: CodedBox[] = [
    box([0, 0, -0.1], [east, south, 0], 'timber', ['bottom']),
    box([0, 0, high], [east, south, high + 0.2], 'plaster', ['top']),
  ];
  const walls: [Point3, Point3][] = [
    [
      [-0.3, -0.3, 0],
      [east + 0.3, 0, high],
    ],
    [
      [-0.3, south, 0],
      [east + 0.3, south + 0.3, high],
    ],
    [
      [-0.3, 0, 0],
      [0, south, high],
    ],
    [
      [east, 0, 0],
      [east + 0.3, south, high],
    ],
  ];
  for (const [low, top] of walls) boxes.push(box(low, top, 'plaster'));
  // A stone dado round the walls, and a skirting board at its foot.
  boxes.push(
    box([0, 0, 0], [east, 0.04, 1.1], 'stone'),
    box([0, south - 0.04, 0], [east, south, 1.1], 'stone'),
    box([0, 0, 0], [0.04, south, 1.1], 'stone'),
    box([east - 0.04, 0, 0], [east, south, 1.1], 'stone'),
    box([0.04, 0.04, 1.1], [east - 0.04, 0.09, 1.18], 'trim'),
    box([0.04, south - 0.09, 1.1], [east - 0.04, south - 0.04, 1.18], 'trim'),
  );
  for (let x = 0.8; x < east; x += 1.6) boxes.push(box([x - 0.12, 0, high - 0.3], [x + 0.12, south, high], 'timber'));
  // The plank door, as the range's (`ranges.py` `door`), shut, in its surround.
  boxes.push(
    box([doorX - 0.8, 0.04, 0], [doorX + 0.8, 0.1, 3], 'timber'),
    box([doorX - 1.04, 0.04, 0], [doorX - 0.8, 0.2, 3], 'trim'),
    box([doorX + 0.8, 0.04, 0], [doorX + 1.04, 0.2, 3], 'trim'),
    box([doorX - 1.15, 0.04, 3], [doorX + 1.15, 0.22, 3.3], 'trim'),
    box([doorX - 0.75, 0.1, 0.45], [doorX + 0.75, 0.12, 0.55], 'iron'),
    box([doorX - 0.75, 0.1, 2.35], [doorX + 0.75, 0.12, 2.45], 'iron'),
    box([doorX + 0.45, 0.1, 1.05], [doorX + 0.55, 0.16, 1.15], 'iron'),
  );
  for (const plank of [1, 2, 3]) {
    const x = doorX - 0.8 + plank * 0.4;
    boxes.push(box([x - 0.01, 0.1, 0.02], [x + 0.01, 0.11, 2.95], 'black'));
  }
  // Two windows at its back, as the range's back wall has under each bay: a dark light, its bars, sill and lintel.
  for (const x of [2, 6]) {
    boxes.push(
      box([x - 0.65, south - 0.06, 1.3], [x + 0.65, south - 0.02, 3.5], 'black'),
      box([x - 0.03, south - 0.08, 1.3], [x + 0.03, south - 0.06, 3.5], 'timber'),
      box([x - 0.65, south - 0.08, 2.65], [x + 0.65, south - 0.06, 2.71], 'timber'),
      box([x - 0.9, south - 0.25, 1.18], [x + 0.9, south - 0.02, 1.3], 'trim'),
      box([x - 0.85, south - 0.2, 3.5], [x + 0.85, south - 0.02, 3.74], 'trim'),
    );
  }
  // A lantern hung from the middle beam.
  boxes.push(...hungLantern(HOME_LAMP, high - 0.3));
  return boxes;
}

/** A lantern burning at `flame`, hung on a chain from `from` over it: its chain, its cap, its glass and its flame. */
function hungLantern([x, y, z]: Point3, from: number): CodedBox[] {
  return [
    box([x - 0.015, y - 0.015, z + 0.3], [x + 0.015, y + 0.015, from], 'iron'),
    box([x - 0.16, y - 0.16, z + 0.22], [x + 0.16, y + 0.16, z + 0.3], 'iron'),
    ...lanternPosts([x, y, z], 0.12, 0.2),
    box([x - 0.05, y - 0.05, z - 0.08], [x + 0.05, y + 0.05, z + 0.08], 'glow'),
    box([x - 0.14, y - 0.14, z - 0.26], [x + 0.14, y + 0.14, z - 0.2], 'iron'),
  ];
}

/** How far apart a house's joists stand, and a window's width, height and sill over its storey's foot on its ground
 *  storey and on its upper, as the town's windows are (`houses.rs`), metres. */
const JOIST_EVERY_M = 1.6;
const GROUND_WINDOW_M: Point3 = [1, 1.2, 0.85];
const UPPER_WINDOW_M: Point3 = [0.9, 1.05, 0.7];

/** An Underbough house's rooms, in their own frame: its ground storey's floor from (0, 0), its plank door on its
 *  north wall, plastered walls with oak at their corners and joists across its ceiling; a two-storey house's upper
 *  floor over them, open over the stair up its back wall and jettied out as the house is outside; windows in its
 *  front, and at the back where no stair climbs it; and a lantern hung in each storey. */
export function villaShell(dwelling: Dwelling): CodedBox[] {
  const { space, stair, well } = dwelling;
  const { floor, height, upper } = space;
  const top = upper ? upper.level + upper.height : height;
  const roofed = upper?.floor ?? floor;
  const boxes = [
    box([floor[0], floor[1], -0.1], [floor[2], floor[3], 0], 'timber', ['bottom']),
    box([roofed[0], roofed[1], top], [roofed[2], roofed[3], top + 0.2], 'plaster', ['top']),
    ...storeyWalls(floor, 0, height),
    ...joists(floor, height, well),
    ...villaDoor(dwelling.door[0]),
    ...(stair && upper ? stairShell(stair, height, upper.floor[3]) : []),
  ];
  const [, , wide, deep] = floor;
  const front = [1.3, wide - 1.3].filter((x) => Math.abs(x - dwelling.door[0]) >= 1.4);
  boxes.push(...front.flatMap((x) => villaWindow(x, floor[1], 1, 0, GROUND_WINDOW_M)), ...villaLanterns(dwelling));
  if (!upper)
    return [...boxes, ...[wide / 3, (wide * 2) / 3].flatMap((x) => villaWindow(x, deep, -1, 0, GROUND_WINDOW_M))];
  boxes.push(
    ...openOver(upper.floor, well).map(([west, north, east, south]) =>
      box([west, north, height], [east, south, upper.level], 'timber'),
    ),
    ...storeyWalls(upper.floor, height, top),
    ...joists(upper.floor, top, undefined),
    ...[wide / 4, (wide * 3) / 4].flatMap((x) => villaWindow(x, upper.floor[1], 1, upper.level, UPPER_WINDOW_M)),
    ...villaWindow(wide / 2, upper.floor[3], -1, upper.level, UPPER_WINDOW_M),
  );
  return boxes;
}

/** How far apart the balusters round a well stand, metres. */
const BALUSTERS_EVERY_M = 0.14;

/** An open stair as built (`dwellings.ts` `stairSolids`), its storey's ceiling at `ceiling` and the floor over it
 *  running back to `back`: its treads housed in a string either side; its rail over its open side on balusters, two a
 *  tread, from a newel at its foot to one at its head; and the rail round its well on the floor over it, on
 *  balusters, each side but its head's. */
export function stairShell(stair: Stair, ceiling: number, back: number): CodedBox[] {
  const { west, north, south, tread, rise, treads } = stair;
  const { string, stringDeep, rail, railWide, railDeep, baluster, newel, newelOver } = STAIR_M;
  const [east, level] = [west + treads * tread, (treads + 1) * rise];
  const climbing = (low: Point3, high: Point3): CodedBox => ({ ...box(low, high, 'timber'), slope: rise / tread });
  const [inRail, outRail] = [north + (railWide - baluster) / 2, north + (railWide + baluster) / 2];
  const boxes = Array.from({ length: treads }, (_unused, step) => {
    const top = (step + 1) * rise;
    return box(
      [west + step * tread, north + string, top - STAIR_M.tread],
      [west + (step + 1) * tread, south - string, top],
      'timber',
    );
  });
  boxes.push(
    climbing([west, north, rise - stringDeep], [east, north + string, rise]),
    climbing([west, south - string, rise - stringDeep], [east, south, rise]),
    climbing([west, north, rise + rail - railDeep], [east, north + railWide, rise + rail]),
    ...Array.from({ length: treads * 2 }, (_unused, nth) => {
      const [from, to] = [
        west + ((nth + 0.5) * tread) / 2 - baluster / 2,
        west + ((nth + 0.5) * tread) / 2 + baluster / 2,
      ];
      return box([from, inRail, nosingAt(stair, from)], [to, outRail, nosingAt(stair, to) + rail - railDeep], 'timber');
    }),
    box([west - newel / 2, north, 0], [west + newel / 2, north + newel, rise + rail + newelOver], 'timber'),
    box([east - newel, north - railWide, ceiling], [east, north + railWide, level + rail + newelOver], 'timber'),
  );
  // Round the well upstairs: along its open side to the head's newel, down its foot's end, and behind it if the floor
  // runs on there, each a rail on balusters with a post where it turns or ends.
  const behind = back > south;
  const runs: [Rect, 0 | 1][] = [
    [[west - railWide, north - railWide, east - newel, north], 0],
    [[west - railWide, north, west, behind ? south + railWide : south], 1],
    ...(behind ? [[[west, south, east, south + railWide], 0] as [Rect, 0 | 1]] : []),
  ];
  for (const [[runWest, runNorth, runEast, runSouth], axis] of runs) {
    const [from, to] = axis === 0 ? [runWest, runEast] : [runNorth, runSouth];
    boxes.push(box([runWest, runNorth, level + rail - railDeep], [runEast, runSouth, level + rail], 'timber'));
    for (let along = from + BALUSTERS_EVERY_M / 2; along < to - baluster; along += BALUSTERS_EVERY_M) {
      const [lowX, highX] =
        axis === 0
          ? [along, along + baluster]
          : [runWest + (railWide - baluster) / 2, runWest + (railWide + baluster) / 2];
      const [lowY, highY] =
        axis === 0
          ? [runNorth + (railWide - baluster) / 2, runNorth + (railWide + baluster) / 2]
          : [along, along + baluster];
      boxes.push(box([lowX, lowY, level], [highX, highY, level + rail - railDeep], 'timber'));
    }
  }
  const posts: [number, number][] = [
    [west - railWide, north - railWide],
    ...(behind
      ? ([
          [west - railWide, south],
          [east - railWide, south],
        ] as [number, number][])
      : []),
  ];
  for (const [x, y] of posts)
    boxes.push(box([x, y, level], [x + railWide, y + railWide, level + rail + newelOver], 'timber'));
  return boxes;
}

/** A storey's plastered walls round `floor` from `foot` to `head`, an oak post in each corner. */
function storeyWalls([west, north, east, south]: Rect, foot: number, head: number): CodedBox[] {
  const posts = [west, east - 0.16].flatMap((x) =>
    [north, south - 0.16].map((y) => box([x, y, foot], [x + 0.16, y + 0.16, head], 'timber')),
  );
  return [
    box([west - 0.3, north - 0.3, foot], [east + 0.3, north, head], 'plaster'),
    box([west - 0.3, south, foot], [east + 0.3, south + 0.3, head], 'plaster'),
    box([west - 0.3, north, foot], [west, south, head], 'plaster'),
    box([east, north, foot], [east + 0.3, south, head], 'plaster'),
    ...posts,
  ];
}

/** The joists across a storey's ceiling at `head`, run back from its front, each stopping short of a `well` over it. */
function joists([west, north, east, south]: Rect, head: number, well: Rect | undefined): CodedBox[] {
  const placed: CodedBox[] = [];
  for (let x = west + JOIST_EVERY_M / 2; x < east; x += JOIST_EVERY_M) {
    const end = well && x + 0.08 > well[0] && x - 0.08 < well[2] ? well[1] : south;
    placed.push(box([x - 0.08, north, head - 0.2], [x + 0.08, end, head], 'timber'));
  }
  return placed;
}

/** The plank door shut in its frame on the north wall at `x`, as the town's (`houses.rs` `DOOR_M`): two iron straps
 *  and its ring. */
function villaDoor(x: number): CodedBox[] {
  const planks = [1, 2].map((plank) => {
    const seam = x - 0.525 + plank * 0.35;
    return box([seam - 0.01, 0.1, 0.02], [seam + 0.01, 0.11, 2.05], 'black');
  });
  return [
    box([x - 0.525, 0.04, 0], [x + 0.525, 0.1, 2.1], 'timber'),
    box([x - 0.65, 0, 0], [x - 0.525, 0.16, 2.1], 'trim'),
    box([x + 0.525, 0, 0], [x + 0.65, 0.16, 2.1], 'trim'),
    box([x - 0.7, 0, 2.1], [x + 0.7, 0.18, 2.3], 'trim'),
    box([x - 0.48, 0.1, 0.35], [x + 0.48, 0.12, 0.45], 'iron'),
    box([x - 0.48, 0.1, 1.6], [x + 0.48, 0.12, 1.7], 'iron'),
    box([x + 0.3, 0.1, 0.95], [x + 0.38, 0.16, 1.05], 'iron'),
    ...planks,
  ];
}

/** A window in the wall whose face is at `face` (y), the room `inward` of it (1 south of it, -1 north), of `size` over
 *  a storey whose foot is at `foot`: its dark light, its mullion, its sill and its lintel. */
function villaWindow(x: number, face: number, inward: 1 | -1, foot: number, size: Point3): CodedBox[] {
  const [wide, high, sill] = size;
  const out = (near: number, far: number): [number, number] =>
    inward > 0 ? [face + near, face + far] : [face - far, face - near];
  const [lightFrom, lightTo] = out(0, 0.04);
  const [frameFrom, frameTo] = out(0.04, 0.07);
  const [sillFrom, sillTo] = out(0, 0.16);
  const [low, head] = [foot + sill, foot + sill + high];
  return [
    box([x - wide / 2, lightFrom, low], [x + wide / 2, lightTo, head], 'black'),
    box([x - 0.03, frameFrom, low], [x + 0.03, frameTo, head], 'timber'),
    box([x - wide / 2 - 0.1, sillFrom, low - 0.08], [x + wide / 2 + 0.1, sillTo, low], 'trim'),
    box([x - wide / 2 - 0.08, frameFrom, head], [x + wide / 2 + 0.08, frameTo + 0.05, head + 0.12], 'timber'),
  ];
}

/** A lantern's iron frame round its `flame`: a post at each corner of its half width `half`, rising `high`
 *  either way, under a cap and over a foot. */
function lanternPosts(flame: Point3, half: number, high: number): CodedBox[] {
  const [x, y, z] = flame;
  const posts = [-1, 1].flatMap((east) =>
    [-1, 1].map((south) =>
      box(
        [x + east * half - 0.012, y + south * half - 0.012, z - high],
        [x + east * half + 0.012, y + south * half + 0.012, z + high],
        'iron',
      ),
    ),
  );
  return [
    ...posts,
    box([x - half - 0.02, y - half - 0.02, z + high], [x + half + 0.02, y + half + 0.02, z + high + 0.05], 'iron'),
    box([x - half - 0.02, y - half - 0.02, z - high - 0.05], [x + half + 0.02, y + half + 0.02, z - high], 'iron'),
  ];
}

/** Where the home's own lantern burns. */
const HOME_LAMP: Point3 = [HOME.space.floor[2] / 2, HOME.space.floor[3] / 2, 3.6];

/** Where the cabin's lanterns burn: over its table, and either side before its stairs. */
const CABIN_LAMPS: readonly Point3[] = [
  [-2.6, 0, 2.24],
  [1, -2.85, 1.9],
  [1, 2.85, 1.9],
];

/** How far a hung lantern's foot, its lowest band, hangs under its flame (`hungLantern`). */
const LANTERN_FOOT_M = 0.26;

/** Where an Underbough house's lanterns burn: one in each storey, over its middle, before any stair along its back,
 *  hung under its joists, its foot over a head on its floor. */
function villaLamps({ space: { floor, height, upper }, well }: Dwelling): Point3[] {
  const before = (north: number, south: number) => Math.min((north + south) / 2, (well?.[1] ?? south) - 1);
  const hung = (level: number, high: number) => Math.max(level + high - 0.6, level + BODY_HEIGHT + LANTERN_FOOT_M);
  const ground: Point3 = [floor[2] / 2, before(floor[1], floor[3]), hung(0, height)];
  if (!upper) return [ground];
  return [ground, [floor[2] / 2, before(upper.floor[1], upper.floor[3]), hung(upper.level, upper.height)]];
}

/** The lanterns an Underbough house burns, each hung from its storey's ceiling. */
const villaLanterns = (dwelling: Dwelling): CodedBox[] =>
  villaLamps(dwelling).flatMap((flame) => hungLantern(flame, flame[2] + 0.6));

/** The module a house of the town's (`villa-N`) is drawn by. */
const villaShellName = (key: string): string => `dwelling-${key}`;

/** A forged piece's model as a module: its foot's middle at its origin, its front toward +y, in the kit's timber, its
 *  bedding in linen. */
export function forgedModule(model: ForgedModel, measure: PropMeasure): Coded {
  const [middleX, middleZ] = [(measure.min[0] + measure.max[0]) / 2, (measure.min[2] + measure.max[2]) / 2];
  const floor = measure.min[1];
  const bedding = (measure as { readonly bedding?: readonly number[] }).bedding;
  const count = model.positions.length / 3;
  const vertices = new ArrayBuffer(count * STRIDE);
  const view = new DataView(vertices);
  const materialOf = new Uint8Array(count);
  const timber = DRAWN_MATERIALS.indexOf('timber');
  const linen = DRAWN_MATERIALS.indexOf('linen');
  materialOf.fill(timber);
  for (const part of model.parts) {
    const soft = bedding !== undefined && part.archive === bedding[0] && part.record === bedding[1];
    for (let index = part.start; index < part.start + part.count; index++)
      materialOf[model.indices[index] ?? 0] = soft ? linen : timber;
  }
  for (let vertex = 0; vertex < count; vertex++) {
    const [x = 0, y = 0, z = 0] = model.positions.subarray(vertex * 3, vertex * 3 + 3);
    const [normalX = 0, normalY = 0, normalZ = 0] = model.normals.subarray(vertex * 3, vertex * 3 + 3);
    const start = vertex * STRIDE;
    // Turned half about its upright, so its front, forward in its own frame, faces +y as a module's does.
    const placed = [-(x - middleX), z - middleZ, y - floor];
    const normal = [-normalX, normalZ, normalY];
    for (let axis = 0; axis < 3; axis++) {
      view.setFloat32(start + axis * 4, placed[axis] ?? 0, true);
      view.setInt8(start + 12 + axis, Math.round((normal[axis] ?? 0) * 127));
    }
    view.setUint8(start + 16, materialOf[vertex] ?? timber);
  }
  const size: Point3 = [measure.max[0] - measure.min[0], measure.max[2] - measure.min[2], measure.max[1] - floor];
  return { vertices, indices: Uint32Array.from(model.indices), crystalFrom: model.indices.length, size };
}

/** Makes the home's shell and every forged piece of the catalogue modules the props drawer draws, the forged ones
 *  from the forged models' table. */
export function codeDwellings(table: PropTable): void {
  codeModule(HOME_SHELL, () => boxesModule(homeShell()), [HOME_LAMP]);
  for (const key of [...HOME_KEYS].filter((each) => each.startsWith('villa-'))) {
    const dwelling = dwellingIn('home', key);
    codeModule(villaShellName(key), () => boxesModule(villaShell(dwelling)), villaLamps(dwelling));
  }
  for (const piece of CATALOGUE) {
    const { forged } = piece;
    const measure = forged === undefined ? undefined : table[forged];
    if (forged === undefined || !measure) continue;
    codeModule(forgedName(piece.id), () => {
      const model = propModel(table, forged);
      return model ? forgedModule(model, measure) : boxesModule([]);
    });
  }
  for (const { id } of UNIQUE_LOOKS)
    codeModule(forgedName(id), () => uniqueModel(id) ?? boxesModule([]), UNIQUE_LAMPS[id]);
}

/** Reads something once for the page's life; a read that fails is let go, so the next way in reads it again. */
export function once(read: (base: string) => Promise<void>): (base: string) => Promise<void> {
  let reading: Promise<void> | null = null;
  return (base) =>
    (reading ??= read(base).catch((error: unknown) => {
      reading = null;
      throw error;
    }));
}

/** Makes the forged pieces' modules from the forged models' table under `base`, once: for a dwelling's room, and for
 *  the pieces' pictures (`piecePicture.ts`). */
export const codeForged = once(async (base) =>
  codeDwellings(JSON.parse(await worldText(base, 'forged/props.json')) as PropTable),
);

/** A placed piece as the props drawer draws it, washed in `tint` while it is a ghost. */
export function pieceProp(placed: Pick<Placed, 'piece' | 'x' | 'y' | 'z' | 'turn' | 'size'>, tint?: Point3): EventProp {
  const piece = cataloguePiece(placed.piece);
  return {
    module: piece?.module ?? forgedName(placed.piece),
    at: [placed.x, placed.y, placed.z],
    turn: (placed.turn * Math.PI) / 180,
    scale: placed.size,
    rise: 1,
    lid: 0,
    glow: 1,
    ...(tint ? { tint } : {}),
  };
}

/** A dwelling's own rooms as the props drawer draws them: the cabin, a house of Underbough's, or Overlook's home. */
export const shellProp = ({ kind, key }: { readonly kind: 'home' | 'cabin'; readonly key: string }): EventProp => ({
  module: kind === 'cabin' ? CABIN_SHELL : key.startsWith('villa-') ? villaShellName(key) : HOME_SHELL,
  at: [0, 0, 0],
  turn: 0,
  scale: 1,
  rise: 1,
  lid: 0,
  glow: 1,
});

/** The kit's material for each part a ship's mesh numbers (tools/ships/export_ship.py `PARTS`), and for its glass. */
const SHIP_PART_LOOKS: readonly Material[] = ['timber', 'timber', 'timber', 'linen', 'iron'];

/** The cabin's published mesh (tools/ships/export_cabin.py) as a module, its frame the room's own. */
export function cabinModule(mesh: ShipMesh): Coded {
  const count = mesh.vertexCount;
  const from = new DataView(mesh.vertices);
  const vertices = new ArrayBuffer(count * STRIDE);
  const view = new DataView(vertices);
  const glass = DRAWN_MATERIALS.indexOf('glass');
  for (let vertex = 0; vertex < count; vertex++) {
    const [read, write] = [vertex * VERTEX_BYTES, vertex * STRIDE];
    for (let axis = 0; axis < 3; axis++) {
      view.setFloat32(write + axis * 4, from.getFloat32(read + axis * 4, true), true);
      view.setInt8(write + 12 + axis, from.getInt8(read + 12 + axis));
    }
    const [part, shell] = [from.getUint8(read + 24), from.getUint8(read + 25)];
    const look = shell === GLASS_SHELL ? glass : DRAWN_MATERIALS.indexOf(SHIP_PART_LOOKS[part] ?? 'timber');
    view.setUint8(write + 16, look);
  }
  const size: Point3 = [
    CABIN.space.floor[2] - CABIN.space.floor[0],
    CABIN.space.floor[3] - CABIN.space.floor[1],
    CABIN.space.height,
  ];
  return { vertices, indices: mesh.indices, crystalFrom: mesh.indices.length, size };
}

/** Makes the cabin's room the module the props drawer draws, from its published mesh. */
export function codeCabin(mesh: ShipMesh): void {
  codeModule(CABIN_SHELL, () => cabinModule(mesh), CABIN_LAMPS);
}
