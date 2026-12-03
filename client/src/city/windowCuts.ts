// An open building's rooms are lined just inside its walls (the layout crate's interiors.rs). Where its model's
// windows go through a wall (buildings.ts openingsOf), the lining is cut away round each, so the window is seen
// through from the room and into it.
import { openingsOf, type Opening, type WindowFrameOf } from '../models/buildings.ts';
import type { BuildingTable } from '../models/tables.ts';
import type { Piece, Solid } from './plan.ts';

/** How deep behind a wall's outer face its room's lining is cut, metres: past interiors.rs INSET_M + LINING_M. */
const LINING_DEPTH_M = 0.3;

/** West, north, east, south, bottom, top. */
type Box = [number, number, number, number, number, number];
/** A window's opening in the world: the corners of its box through the wall (east, south), its bottom and its top. */
type Hole = { readonly corners: readonly (readonly [number, number])[]; readonly bottom: number; readonly top: number };

/** The solids with every open building's lining cut round its windows; the rest as they are. */
export function cutAtWindows(
  solids: readonly Solid[],
  pieces: readonly Piece[],
  buildings: BuildingTable,
  frameOf?: WindowFrameOf,
): Solid[] {
  const openings = new Map<number, Opening[]>();
  // Each open building's holes, and the box round them all: a lining is cut only by the building it stands in.
  const windowed = pieces
    .filter((piece) => piece.open && piece.building && buildings[piece.model]?.glass)
    .map((piece) => {
      const known = openings.get(piece.model) ?? openingsOf(buildings, piece.model, frameOf);
      openings.set(piece.model, known);
      const holes = known.map((opening) => holeOf(piece, opening));
      const round = holes.reduce<Box>(
        (box, { corners, bottom, top }) => [
          Math.min(box[0], ...corners.map((corner) => corner[0])),
          Math.min(box[1], ...corners.map((corner) => corner[1])),
          Math.max(box[2], ...corners.map((corner) => corner[0])),
          Math.max(box[3], ...corners.map((corner) => corner[1])),
          Math.min(box[4], bottom),
          Math.max(box[5], top),
        ],
        [Infinity, Infinity, -Infinity, -Infinity, Infinity, -Infinity],
      );
      return { holes, round };
    });
  return solids.flatMap((solid) => {
    if (!lining(solid)) return [solid];
    const box = boxOf(solid);
    const near = windowed.filter(({ round }) => overlap(box, round));
    return near.flatMap(({ holes }) => holes).reduce((kept, hole) => kept.flatMap((each) => cut(each, hole)), [solid]);
  });
}

/** The box square to the world a solid stands in, turned as it is. */
const boxOf = (solid: Solid): Box => {
  const [cosine, sine] = [Math.abs(Math.cos(solid.turn)), Math.abs(Math.sin(solid.turn))];
  const [halfX, halfY] = [
    (solid.size[0] * cosine + solid.size[1] * sine) / 2,
    (solid.size[0] * sine + solid.size[1] * cosine) / 2,
  ];
  return [
    solid.at[0] - halfX,
    solid.at[1] - halfY,
    solid.at[0] + halfX,
    solid.at[1] + halfY,
    solid.at[2],
    solid.at[2] + solid.size[2],
  ];
};

/** Whether two boxes share some volume. */
const overlap = (a: Box, b: Box): boolean =>
  a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3] && a[4] < b[5] && b[4] < a[5];

/** Whether a solid is a room's lining: an upright block of plaster, square to the world or turned with its building. */
const lining = (solid: Solid): boolean =>
  solid.shape === 'block' && solid.material === 'plaster' && !solid.lean && !solid.roll;

/** A window's opening in the world, through its wall from the outer face to past the lining, its building turned at
 *  its yaw as interiors.rs turns its rooms and the page its model. */
export function holeOf(piece: Piece, { normal, fixed, middle, level, width, height }: Opening): Hole {
  const turn = (piece.yaw * Math.PI) / 180;
  const [cosine, sine] = [Math.cos(turn), Math.sin(turn)];
  const world = (x: number, z: number): [number, number] => [
    piece.at[0] + x * cosine + z * sine,
    piece.at[1] + x * sine - z * cosine,
  ];
  const [deep, side] = [fixed - (normal[0] + normal[2]) * LINING_DEPTH_M, [middle - width / 2, middle + width / 2]];
  const corners = [fixed, deep].flatMap((across) =>
    side.map((along) => (normal[0] ? world(across, along) : world(along, across))),
  );
  const bottom = piece.at[2] + level;
  return { corners, bottom, top: bottom + height };
}

/** A solid with a hole cut out of it, the whole of its depth, in the solid's own frame (as turned as the building
 *  whose lining it is): up to four pieces round the hole, along the solid's longer side. */
export function cut(solid: Solid, hole: Hole): Solid[] {
  const [cosine, sine] = [Math.cos(solid.turn), Math.sin(solid.turn)];
  // the hole's corners about the solid's middle, turned back into its own frame
  const local = hole.corners.map(([east, south]) => {
    const [x, y] = [east - solid.at[0], south - solid.at[1]];
    return [x * cosine + y * sine, -x * sine + y * cosine];
  });
  const [halfX, halfY] = [solid.size[0] / 2, solid.size[1] / 2];
  const box: Box = [-halfX, -halfY, halfX, halfY, solid.at[2], solid.at[2] + solid.size[2]];
  const [eastings, southings] = [local.map((corner) => corner[0]), local.map((corner) => corner[1])];
  const holeBox: Box = [
    Math.min(...eastings),
    Math.min(...southings),
    Math.max(...eastings),
    Math.max(...southings),
    hole.bottom,
    hole.top,
  ];
  if (!overlap(box, holeBox)) return [solid];
  const [start, end] = solid.size[0] >= solid.size[1] ? [0, 2] : [1, 3];
  const [low, high] = [Math.max(box[4], holeBox[4]), Math.min(box[5], holeBox[5])];
  const changed = (changes: Readonly<Record<number, number>>): Box =>
    box.map((value, axis) => changes[axis] ?? value) as Box;
  const pieces = [
    changed({ 5: holeBox[4] }),
    changed({ 4: holeBox[5] }),
    changed({ 4: low, 5: high, [end]: holeBox[start] }),
    changed({ 4: low, 5: high, [start]: holeBox[end] }),
  ];
  return pieces
    .filter((each) => each[2] - each[0] > 1e-3 && each[3] - each[1] > 1e-3 && each[5] - each[4] > 1e-3)
    .map((each) => {
      const [x, y] = [(each[0] + each[2]) / 2, (each[1] + each[3]) / 2];
      return {
        ...solid,
        at: [solid.at[0] + x * cosine - y * sine, solid.at[1] + x * sine + y * cosine, each[4]],
        size: [each[2] - each[0], each[3] - each[1], each[5] - each[4]],
      };
    });
}
