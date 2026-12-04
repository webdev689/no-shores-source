// Packs written as the exporter writes them, for the tests: any modules a test gives, and a style's whole kit and
// its landmarks as boxes of the sizes the kits' envelopes allow, each box wearing every part in turn; and a dungeon's
// props' plans from the forged props, as the page reads them; and the CC0 pack as eggs of its modules' sizes.
import kits from '../../../content/dungeon/kits.json' with { type: 'json' };
import table from '../../../content/dungeon/landmarks.json' with { type: 'json' };
import type { ForgedModel } from '../models/model.ts';
import { propModel } from '../models/props.ts';
import { propTable } from '../models/fixtures.test.ts';
import { propPlans, type Rect } from './dungeonCells.ts';
import type { DungeonLayout, StyleKey } from './dungeonLayout.ts';
import { CC0_PACK, type ModulePack, PARTS, readModulePack } from './dungeonModules.ts';

const forged = new Map<number, ForgedModel | null>();
/** A dungeon's props' plans, each from its forged model, built once an id. */
export function propPlansOf(layout: DungeonLayout): Rect[] {
  const modelOf = (id: number) => {
    if (!forged.has(id)) forged.set(id, propModel(propTable, id));
    return forged.get(id) ?? null;
  };
  return propPlans(
    layout,
    layout.props.map(([id]) => modelOf(id)),
  );
}

/** A vertex as a test writes it: position, normal and part. */
export type Vertex = readonly [x: number, y: number, z: number, nx: number, ny: number, nz: number, part: number];
export type Written = {
  readonly name: string;
  readonly vertices: readonly Vertex[];
  readonly indices: readonly number[];
};
type Bounds = readonly [number, number, number, number, number, number];

/** A pack in the format the exporter writes: the header's length, the header, 28-byte vertices, then the corners,
 *  each module's counted from its own first vertex. `header` overrides the header's fields; `extra` bytes trail. */
export function packOf(modules: readonly Written[], header: Record<string, unknown> = {}, extra = 0): ArrayBuffer {
  let vertexStart = 0;
  let indexStart = 0;
  const entries = modules.map(({ name, vertices, indices }) => {
    const axis = (index: number) => vertices.map((vertex) => vertex[index]);
    const bounds = [0, 1, 2].map((index) => Math.min(...axis(index)));
    bounds.push(...[0, 1, 2].map((index) => Math.max(...axis(index))));
    const entry = { name, vertexStart, vertexCount: vertices.length, indexStart, indexCount: indices.length, bounds };
    vertexStart += vertices.length;
    indexStart += indices.length;
    return entry;
  });
  const json = new TextEncoder().encode(
    JSON.stringify({ format: 1, style: 'crypt', parts: PARTS, modules: entries, ...header }),
  );
  const bytes = new ArrayBuffer(4 + json.length + vertexStart * 28 + indexStart * 4 + extra);
  const data = new DataView(bytes);
  data.setUint32(0, json.length, true);
  new Uint8Array(bytes, 4).set(json);
  let offset = 4 + json.length;
  for (const [x, y, z, east, south, up, part] of modules.flatMap((module) => module.vertices)) {
    [x, y, z].forEach((value, axis) => data.setFloat32(offset + axis * 4, value, true));
    [east, south, up].forEach((value, axis) => data.setInt8(offset + 12 + axis, Math.round(value * 127)));
    data.setFloat32(offset + 16, x, true);
    data.setFloat32(offset + 20, z, true);
    data.setUint8(offset + 24, part);
    offset += 28;
  }
  for (const index of modules.flatMap((module) => module.indices)) {
    data.setUint32(offset, index, true);
    offset += 4;
  }
  return bytes;
}

/** A box filling `bounds`, its six faces wearing the parts from `part` on, each face's own normal at its corners. */
export function boxModule(name: string, [west, north, low, east, south, high]: Bounds, part = 0): Written {
  const faces: readonly (readonly [readonly number[], readonly (readonly number[])[]])[] = [
    [
      [0, 0, 1],
      [
        [west, north, high],
        [east, north, high],
        [east, south, high],
        [west, south, high],
      ],
    ],
    [
      [0, 0, -1],
      [
        [west, north, low],
        [east, north, low],
        [east, south, low],
        [west, south, low],
      ],
    ],
    [
      [0, -1, 0],
      [
        [west, north, low],
        [east, north, low],
        [east, north, high],
        [west, north, high],
      ],
    ],
    [
      [0, 1, 0],
      [
        [west, south, low],
        [east, south, low],
        [east, south, high],
        [west, south, high],
      ],
    ],
    [
      [-1, 0, 0],
      [
        [west, north, low],
        [west, south, low],
        [west, south, high],
        [west, north, high],
      ],
    ],
    [
      [1, 0, 0],
      [
        [east, north, low],
        [east, south, low],
        [east, south, high],
        [east, north, high],
      ],
    ],
  ];
  const vertices = faces.flatMap(([normal, corners], face) =>
    corners.map((corner): Vertex => {
      const [x = 0, y = 0, z = 0] = corner;
      const [east = 0, south = 0, up = 0] = normal;
      return [x, y, z, east, south, up, (part + face) % PARTS.length];
    }),
  );
  const indices = faces.flatMap((_face, face) => [0, 1, 2, 0, 2, 3].map((corner) => face * 4 + corner));
  return { name, vertices, indices };
}

/** Each kit piece's box at the most its envelope allows (kits.json's `pieces`), a hanging one as deep as the style's
 *  least ceiling lets it; `hang` overrides how deep its ceiling pieces hang. */
function kitBounds(style: StyleKey, hang?: number): Readonly<Record<string, Bounds>> {
  const deepest = hang ?? kits.styles[style].leastCeiling - 2.4;
  const ceiling: Bounds = ['cells', 'mines'].includes(style)
    ? [-1.6, -0.15, -Math.min(deepest, 0.4), 1.6, 0.15, 0]
    : [-0.4, -0.4, -deepest, 0.4, 0.4, 0];
  const floor: Bounds = ['halls', 'mines'].includes(style)
    ? [-1.6, -0.7, 0, 1.6, 0.7, 0.03]
    : [-1.6, -1.6, 0, 1.6, 1.6, 0.05];
  return {
    'door.a': [-1.6, -0.12, 0, 1.6, 0.42, 3.4],
    'door.b': [-1.6, -0.12, 0, 1.6, 0.42, 3.2],
    'pillar.base': [-0.55, -0.55, 0, 0.55, 0.55, 0.5],
    'pillar.shaft': [-0.35, -0.35, 0, 0.35, 0.35, 1],
    'pillar.capital': [-0.7, -0.7, 0, 0.7, 0.7, 0.6],
    'wall.base': [-0.8, 0, 0, 0.8, 0.3, 0.5],
    'wall.shaft': [-0.6, 0, 0, 0.6, 0.25, 1],
    'wall.cap': [-0.8, 0, 0, 0.8, 0.6, 0.7],
    'feature.a': [-0.8, 0, 0, 0.8, 0.3, 3],
    'feature.b': [-0.6, 0, 0, 0.6, 0.2, 2],
    'ceiling.a': ceiling,
    'ceiling.b': [ceiling[0], ceiling[1], ceiling[2] / 2, ceiling[3], ceiling[4], 0],
    'ceiling.c': [ceiling[0], ceiling[1], ceiling[2] / 4, ceiling[3], ceiling[4], 0],
    'floor.a': floor,
    'floor.b': floor,
    sconce: [-0.2, 0, -0.3, 0.2, 0.42, 0.1],
    portal: [-1.3, 0, 0, 1.3, 0.3, 3.1],
    exit: [-1.3, 0, 0, 1.3, 0.3, 3.1],
    'stair.head': [-1.6, 0, 0, 1.6, 0.3, 3.2],
    'stair.side': [-1.6, 0, -0.3, 1.6, 0.15, 0.45],
    balustrade: [-1.6, 0, 0, 1.6, 0.25, 1],
  };
}

/** A style's whole pack: every kit piece and every one of its landmarks, each a box, the landmark's over its whole
 *  footprint and as high as its tallest solid. */
export function fullPack(style: StyleKey, hang?: number): ModulePack {
  const bounds = kitBounds(style, hang);
  const pieces = kits.pieces.map((piece, index) =>
    boxModule(`${style}.${piece}`, bounds[piece] ?? [0, 0, 0, 1, 1, 1], index),
  );
  const landmarks = table.landmarks
    .filter((landmark) => landmark.style === style)
    .map((landmark, index) => {
      const top = Math.max(...landmark.solids.map((solid) => solid[4] ?? 0));
      const [width = 1, depth = 1] = landmark.cells.map((cells) => cells * 3.2);
      return boxModule(landmark.module, [0, 0, -0.2, width, depth, top], index);
    });
  return readModulePack(packOf([...pieces, ...landmarks], { style }));
}

/** Every style's whole pack. */
export const FULL_PACKS: ReadonlyMap<StyleKey, ModulePack> = new Map(
  (Object.keys(kits.styles) as StyleKey[]).map((style) => [style, fullPack(style)]),
);

/** The part an egg's front wears, so a test sees which way a pick laid from it faces. */
export const EGG_FRONT_PART = PARTS.indexOf('brass');

/** How many ways round an egg turns, its rings from pole to pole half as many: 224 triangles, few, so a dungeon wearing
 *  the eggs is laid quickly, yet enough that some room's picks add to what it draws, as a build's do. */
const EGG_TURNS = 16;

/** A solid as round as an egg filling `bounds`: its faces wear `part`, but those whose middles lie in its front third
 *  (north, toward -y), which wear EGG_FRONT_PART. Its rings and turns fall on its bounds' middles, so it touches every
 *  side of them. */
function eggModule(name: string, [west, north, low, east, south, high]: Bounds, part: number): Written {
  const [turns, rings] = [EGG_TURNS, EGG_TURNS / 2];
  const middle = [(west + east) / 2, (north + south) / 2, (low + high) / 2];
  const half = [(east - west) / 2, (south - north) / 2, (high - low) / 2];
  const vertices = Array.from({ length: (rings + 1) * turns }, (_unused, nth): Vertex => {
    const [ring, turn] = [Math.floor(nth / turns), nth % turns];
    const [polar, round] = [(ring / rings) * Math.PI, (turn / turns) * Math.PI * 2];
    const way = [Math.sin(polar) * Math.cos(round), Math.sin(polar) * Math.sin(round), Math.cos(polar)];
    const [x = 0, y = 0, z = 0] = way.map((share, axis) => middle[axis]! + share * half[axis]!);
    const across = way.map((share, axis) => share / (half[axis] || 1));
    const [toEast = 0, toSouth = 0, toUp = 0] = across.map((share) => share / Math.hypot(...across));
    // A face wears its first corner's part, and the faces a corner starts lie a half ring and a half turn on from it.
    const faced = Math.sin(((ring + 0.5) / rings) * Math.PI) * Math.sin(((turn + 0.5) / turns) * Math.PI * 2);
    return [x, y, z, toEast, toSouth, toUp, faced < -1 / 3 ? EGG_FRONT_PART : part];
  });
  // Each band between two rings two triangles a turn, but at a pole, where two of the four corners are one.
  const indices = Array.from({ length: rings * turns }, (_unused, nth) => {
    const [ring, turn] = [Math.floor(nth / turns), nth % turns];
    const [one, two] = [ring * turns + turn, ring * turns + ((turn + 1) % turns)];
    const [three, four] = [one + turns, two + turns];
    return [...(ring < rings - 1 ? [one, three, four] : []), ...(ring > 0 ? [one, four, two] : [])];
  }).flat();
  return { name, vertices, indices };
}

/** The CC0 pack where no build has made it: each module kits.json's `cc0` names an egg of its size, its foot on z 0
 *  and its middle on x 0, y 0, wearing its first part with its front marked. */
export const CC0_EGG_PACK: ModulePack = readModulePack(
  packOf(
    Object.entries(kits.cc0.modules).map(([name, { size, parts }]) => {
      const [wide = 1, deep = 1, tall = 1] = size;
      return eggModule(name, [-wide / 2, -deep / 2, 0, wide / 2, deep / 2, tall], PARTS.indexOf(parts[0]!));
    }),
    { style: CC0_PACK },
  ),
);
