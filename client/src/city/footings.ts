// What a town's building stands on, drawn with the building: its plinth or podium (the town crate's footings, a stone
// block under its walls from the ground to its floor) becomes stone walls hung under the building's own model, from
// its floor down past the deepest footing, and a stone mass under its masses further out. So a footing costs its
// building's model a few faces once, not twelve triangles in the city's solids for each of its twenty thousand.
import { buildingMasses } from '../models/buildingPlan.ts';
import type { ForgedModel } from '../models/model.ts';
import type { BuildingTable } from '../models/tables.ts';
import { type Placement, toWorld } from './cityMasses.ts';
import { addPolygon, emptyMesh } from './mesh.ts';
import type { Solid } from './plan.ts';
import { SOLID_TEXELS_PER_METRE } from './solidMesh.ts';

/** The archive a footing's walls are laid in: none of the pictures', read as the city's stone (`cityBuild.ts`). */
export const FOOTING_ARCHIVE = 65_535;
/** How far a footing's walls hang under a floor, metres: past the deepest footing, a podium over 6 m of ground and
 *  sunk 3 m under its lowest (the town crate's PODIUM_SPAN_M and the city's FOOT_SUNK_M). */
export const FOOTING_M = 9.5;
/** How far under the floor a footing's top lies, metres: seen where the building's wings leave its box open (an L,
 *  a courtyard), and kept off the floor's own faces. */
const TOP_M = 0.02;
/** How near a footing must stand to its building's walls to be its own, metres and radians. */
const MATCH_M = 0.06;
const MATCH_TURN = 0.002;
/** How far a floor may stand under its footing's top, metres: a floor is set 0.15 m under the highest ground under
 *  it, so on ground spanning less than that its footing's top, at the lowest, stands over it (the town crate's
 *  SINK_M). */
const SINK_M = 0.15;

/** A building's walls in its model's frame: west, south, east and north (x and z), round all its wings. */
export type Walls = readonly [number, number, number, number];

/** The box round a building's wings, or null for an id the table does not stand. */
export function wallsOf(table: BuildingTable, id: number): Walls | null {
  const masses = buildingMasses(table, id);
  if (!masses.length) return null;
  return [
    Math.min(...masses.map((mass) => mass.west)),
    Math.min(...masses.map((mass) => mass.south)),
    Math.max(...masses.map((mass) => mass.east)),
    Math.max(...masses.map((mass) => mass.north)),
  ];
}

/** Whether a solid is the footing under a building standing at `place` with these walls: an upright stone block
 *  under its walls, turned with it (or a half turn on), its top at its floor or a little over it. */
export function isFootingOf(solid: Solid, place: Placement, walls: Walls): boolean {
  if (solid.shape !== 'block' || solid.material !== 'stone' || solid.lean !== 0 || solid.roll !== 0) return false;
  const middle = toWorld(place, [(walls[0] + walls[2]) / 2, 0, (walls[1] + walls[3]) / 2]);
  const turned = Math.abs(Math.sin(solid.turn - place.yaw));
  return (
    Math.abs(solid.at[0] - middle[0]) < MATCH_M &&
    Math.abs(solid.at[1] - middle[1]) < MATCH_M &&
    turned < MATCH_TURN &&
    Math.abs(solid.size[0] - (walls[2] - walls[0])) < MATCH_M &&
    Math.abs(solid.size[1] - (walls[3] - walls[1])) < MATCH_M &&
    solid.at[2] + solid.size[2] > place.up - MATCH_M &&
    solid.at[2] + solid.size[2] < place.up + SINK_M + MATCH_M
  );
}

/** How far a metre's key reaches each way, metres: 2^20, past any landmass; and how many solids or places are
 *  read a step. */
const METRE_KEY_SPAN = 1 << 20;
const FOOTING_STEP = 512;

/** The footings among `solids` under the buildings placed, each building's by its place in `places`: a solid is one
 *  building's at most. Solids are found by the metre they stand in, a few thousand solids or places a step
 *  (`steps.ts`). */
export function* footingSteps(
  solids: readonly Solid[],
  places: readonly { readonly place: Placement; readonly walls: Walls | null }[],
): Generator<void, Map<number, number>> {
  // A metre's key: its easting and southing in one number, within a thousand kilometres each way of the world's
  // corner, so a city's tens of thousands of solids make no key of text.
  const keyOf = (east: number, south: number) => (east + METRE_KEY_SPAN) * METRE_KEY_SPAN * 2 + south + METRE_KEY_SPAN;
  const byMetre = new Map<number, number[]>();
  for (const [k, solid] of solids.entries()) {
    const key = keyOf(Math.round(solid.at[0]), Math.round(solid.at[1]));
    const list = byMetre.get(key) ?? [];
    list.push(k);
    byMetre.set(key, list);
    if (k % FOOTING_STEP === FOOTING_STEP - 1) yield;
  }
  const found = new Map<number, number>();
  const taken = new Set<number>();
  for (const [k, { place, walls }] of places.entries()) {
    if (k % FOOTING_STEP === FOOTING_STEP - 1) yield;
    if (!walls) continue;
    const middle = toWorld(place, [(walls[0] + walls[2]) / 2, 0, (walls[1] + walls[3]) / 2]);
    const [east, south] = [Math.round(middle[0]), Math.round(middle[1])];
    for (let row = south - 1; row <= south + 1; row++)
      for (let column = east - 1; column <= east + 1; column++)
        for (const solid of byMetre.get(keyOf(column, row)) ?? [])
          if (!taken.has(solid) && !found.has(k) && isFootingOf(solids[solid], place, walls)) {
            found.set(k, solid);
            taken.add(solid);
          }
  }
  return found;
}

/** A building's model with its footing's four walls hung under its walls, `FOOTING_M` deep, and its top just under its
 *  floor, in the footing's archive, their UVs laid as the city lays a solid's on a picture `picture` big
 *  (`solidMesh.ts`). */
export function footedModel(model: ForgedModel, walls: Walls, picture: { width: number; height: number }): ForgedModel {
  const [west, south, east, north] = walls;
  const sides = emptyMesh();
  const [scaleU, scaleV] = [SOLID_TEXELS_PER_METRE / picture.width, SOLID_TEXELS_PER_METRE / picture.height];
  const corners: [number, number][] = [
    [west, south],
    [east, south],
    [east, north],
    [west, north],
  ];
  for (let k = 0; k < 4; k++) {
    const [from, to] = [corners[k], corners[(k + 1) % 4]];
    const out: [number, number, number] = [to[1] - from[1], 0, from[0] - to[0]];
    const length = Math.hypot(out[0], out[2]);
    const normal: [number, number, number] = [out[0] / length, 0, out[2] / length];
    const along = (k % 2 === 0 ? [from[0], to[0]] : [from[1], to[1]]).map((each) => each * scaleU);
    addPolygon(
      sides,
      [
        [from[0], -FOOTING_M, from[1]],
        [to[0], -FOOTING_M, to[1]],
        [to[0], 0, to[1]],
        [from[0], 0, from[1]],
      ],
      [normal],
      [
        [along[0], FOOTING_M * scaleV],
        [along[1], FOOTING_M * scaleV],
        [along[1], 0],
        [along[0], 0],
      ],
      0,
      normal,
    );
  }
  const top: [number, number, number][] = corners.map(([x, z]) => [x, -TOP_M, z]);
  const up: [number, number, number] = [0, 1, 0];
  addPolygon(
    sides,
    top,
    [up],
    corners.map(([x, z]) => [x * scaleU, z * scaleV]),
    0,
    up,
  );
  const count = model.positions.length / 3;
  return {
    positions: Float32Array.from([...model.positions, ...sides.positions]),
    normals: Float32Array.from([...model.normals, ...sides.normals]),
    uvs: Float32Array.from([...model.uvs, ...sides.uvs]),
    indices: Uint32Array.from([...model.indices, ...sides.indices.map((index) => index + count)]),
    parts: [
      ...model.parts,
      { archive: FOOTING_ARCHIVE, record: 0, start: model.indices.length, count: sides.indices.length },
    ],
    doors: model.doors,
  };
}
