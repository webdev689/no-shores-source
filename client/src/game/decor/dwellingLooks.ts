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
import { propModel } from '../../models/props.ts';
import type { PropMeasure, PropTable } from '../../models/tables.ts';
import { worldText } from '../../terrain/landTexts.ts';
import type { EventProp } from '../../city/eventProps.ts';
import { type Coded, type CodedBox, boxesModule, codeModule } from '../codedModules.ts';
import { DRAWN_MATERIALS, type Material, STRIDE } from '../eventPropsPack.ts';
import { CATALOGUE, cataloguePiece } from './catalogue.ts';
import type { Placed } from './decorLaw.ts';
import { CABIN, HOME } from './dwellings.ts';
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
  // A lantern hung from the middle beam: its chain, its cap, its glass and its flame.
  const [lampX, lampY, lampZ] = HOME_LAMP;
  boxes.push(
    box([lampX - 0.015, lampY - 0.015, lampZ + 0.3], [lampX + 0.015, lampY + 0.015, high - 0.3], 'iron'),
    box([lampX - 0.16, lampY - 0.16, lampZ + 0.22], [lampX + 0.16, lampY + 0.16, lampZ + 0.3], 'iron'),
    ...lanternPosts([lampX, lampY, lampZ], 0.12, 0.2),
    box([lampX - 0.05, lampY - 0.05, lampZ - 0.08], [lampX + 0.05, lampY + 0.05, lampZ + 0.08], 'glow'),
    box([lampX - 0.14, lampY - 0.14, lampZ - 0.26], [lampX + 0.14, lampY + 0.14, lampZ - 0.2], 'iron'),
  );
  return boxes;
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

/** The lamps a dwelling's own room burns, in the world's frame of its room. */
export const dwellingLamps = (kind: 'home' | 'cabin'): readonly Point3[] =>
  kind === 'home' ? [HOME_LAMP] : CABIN_LAMPS;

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
  codeModule(HOME_SHELL, () => boxesModule(homeShell()), dwellingLamps('home'));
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

/** A dwelling's own room as the props drawer draws it. */
export const shellProp = (kind: 'home' | 'cabin'): EventProp => ({
  module: kind === 'home' ? HOME_SHELL : CABIN_SHELL,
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
  codeModule(CABIN_SHELL, () => cabinModule(mesh), dwellingLamps('cabin'));
}
