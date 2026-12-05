// The city's own solids (its landmark, wall, towers, quays and terraces) meshed from their specs: each shape built
// in its own frame (x across, y along, z up from the middle of its base), rolled about its own y, leaned toward its
// own +y, turned clockwise from north, and stood at its place. Every face is wound out of the solid.
import { addPolygon, cross, type MeshData, minus, normalised, type Vector } from './mesh.ts';
import { moduleHeight } from './modules.ts';
import type { Solid } from './plan.ts';
import { moduled } from './solidModule.ts';
import { grainUvs } from './walkGrain.ts';
import { rockMesh } from '../rules/rockMesh.ts';
import { arch } from './solidArch.ts';
import { curved, type Face, flat, planarUvs, SOLID_TEXELS_PER_METRE, type Surface, type Uv } from './solidFace.ts';

export { SOLID_TEXELS_PER_METRE, type Surface } from './solidFace.ts';

/** Faces round a column or a dome, and a dome's rings from its base to its crown. */
const ROUND_SIDES_MIN = 3;

function box(half: [number, number], height: number, surface: Surface): Face[] {
  const [west, east, north, south] = [-half[0], half[0], -half[1], half[1]];
  return [
    flat(
      [
        [west, north, 0],
        [east, north, 0],
        [east, south, 0],
        [west, south, 0],
      ],
      [0, 0, -1],
      surface,
    ),
    flat(
      [
        [west, north, height],
        [east, north, height],
        [east, south, height],
        [west, south, height],
      ],
      [0, 0, 1],
      surface,
    ),
    flat(
      [
        [west, north, 0],
        [east, north, 0],
        [east, north, height],
        [west, north, height],
      ],
      [0, -1, 0],
      surface,
    ),
    flat(
      [
        [west, south, 0],
        [east, south, 0],
        [east, south, height],
        [west, south, height],
      ],
      [0, 1, 0],
      surface,
    ),
    flat(
      [
        [west, north, 0],
        [west, south, 0],
        [west, south, height],
        [west, north, height],
      ],
      [-1, 0, 0],
      surface,
    ),
    flat(
      [
        [east, north, 0],
        [east, south, 0],
        [east, south, height],
        [east, north, height],
      ],
      [1, 0, 0],
      surface,
    ),
  ];
}

/** A four-sided frustum: its base `half` each way, its top `top` of that; a pyramid at top 0. */
function frustum(half: [number, number], height: number, top: number, surface: Surface): Face[] {
  const base: Vector[] = [
    [-half[0], -half[1], 0],
    [half[0], -half[1], 0],
    [half[0], half[1], 0],
    [-half[0], half[1], 0],
  ];
  const upper: Vector[] = base.map((corner) => [corner[0] * top, corner[1] * top, height]);
  const faces: Face[] = [flat(base, [0, 0, -1], surface)];
  if (top > 0) faces.push(flat(upper, [0, 0, 1], surface));
  for (let k = 0; k < 4; k++) {
    const next = (k + 1) % 4;
    const corners = top > 0 ? [base[k], base[next], upper[next], upper[k]] : [base[k], base[next], upper[k]];
    const normal = normalised(cross(minus(base[next], base[k]), minus(upper[k], base[k])));
    faces.push(flat(corners, normal, surface));
  }
  return faces;
}

/** A round column of `sides` faces, its top `top` of its base, smooth round its sides; or `faceted`, each face flat
 *  and lit as one (the Lattice's crystal). */
function column(
  half: [number, number],
  height: number,
  sides: number,
  top: number,
  surface: Surface,
  faceted = false,
): Face[] {
  const count = Math.max(ROUND_SIDES_MIN, Math.round(sides));
  const ring = (share: number, step: number, up: number): Vector => {
    const angle = (2 * Math.PI * step) / count;
    return [half[0] * share * Math.cos(angle), half[1] * share * Math.sin(angle), up];
  };
  const perimeter = Math.PI * (half[0] + half[1]);
  const [scaleU, scaleV] = [SOLID_TEXELS_PER_METRE / surface.width, SOLID_TEXELS_PER_METRE / surface.height];
  const slope = ((1 - top) * (half[0] + half[1])) / 2 / Math.max(height, 1e-6);
  const normalAt = (turn: number): Vector => normalised([Math.cos(turn), Math.sin(turn), slope]);
  const faces: Face[] = [];
  const bottom: Vector[] = [];
  const cap: Vector[] = [];
  for (let k = 0; k < count; k++) {
    const [angle, next] = [(2 * Math.PI * k) / count, (2 * Math.PI * (k + 1)) / count];
    const [low, high, lowNext, highNext] = [
      ring(1, k, 0),
      ring(top, k, height),
      ring(1, k + 1, 0),
      ring(top, k + 1, height),
    ];
    bottom.push(low);
    cap.push(high);
    const [uFrom, uTo] = [(k / count) * perimeter * scaleU, ((k + 1) / count) * perimeter * scaleU];
    const vTop = -height * scaleV;
    if (faceted) {
      const corners = top > 0 ? [low, lowNext, highNext, high] : [low, lowNext, high];
      faces.push(flat(corners, normalised(cross(minus(lowNext, low), minus(high, low))), surface));
    } else if (top > 0)
      faces.push(
        curved(
          [low, lowNext, highNext, high],
          [normalAt(angle), normalAt(next), normalAt(next), normalAt(angle)],
          [
            [uFrom, 0],
            [uTo, 0],
            [uTo, vTop],
            [uFrom, vTop],
          ],
        ),
      );
    else
      faces.push(
        curved(
          [low, lowNext, high],
          [normalAt(angle), normalAt(next), normalAt((angle + next) / 2)],
          [
            [uFrom, 0],
            [uTo, 0],
            [(uFrom + uTo) / 2, vTop],
          ],
        ),
      );
  }
  // A crystal's shard, facetted to a point, grows out of what it stands in, so its base is never seen.
  if (!faceted || top > 0) faces.push(flat(bottom, [0, 0, -1], surface));
  // A facetted column is the crystal's: a spire's body is capped by its tip, so its own top is never seen.
  if (top > 0 && !faceted) faces.push(flat(cap, [0, 0, 1], surface));
  return faces;
}

/** Half an ellipsoid as wide as the solid and as high, smooth, closed underneath. */
function dome(half: [number, number], height: number, sides: number, surface: Surface): Face[] {
  const count = Math.max(ROUND_SIDES_MIN + 1, Math.round(sides));
  const rings = Math.max(2, Math.round(count / 4));
  const point = (ring: number, step: number): Vector => {
    const [rise, turn] = [(Math.PI / 2) * (ring / rings), (2 * Math.PI * step) / count];
    return [
      half[0] * Math.cos(rise) * Math.cos(turn),
      half[1] * Math.cos(rise) * Math.sin(turn),
      height * Math.sin(rise),
    ];
  };
  const normal = (ring: number, step: number): Vector => {
    const [rise, turn] = [(Math.PI / 2) * (ring / rings), (2 * Math.PI * step) / count];
    return normalised([
      (Math.cos(rise) * Math.cos(turn)) / half[0],
      (Math.cos(rise) * Math.sin(turn)) / half[1],
      Math.sin(rise) / height,
    ]);
  };
  const perimeter = Math.PI * (half[0] + half[1]);
  const arc = ((Math.PI / 4) * (half[0] + half[1] + 2 * height)) / 2;
  const [scaleU, scaleV] = [SOLID_TEXELS_PER_METRE / surface.width, SOLID_TEXELS_PER_METRE / surface.height];
  const uvAt = (ring: number, step: number): Uv => [
    (step / count) * perimeter * scaleU,
    -(ring / rings) * arc * scaleV,
  ];
  const faces: Face[] = [];
  for (let ring = 0; ring < rings; ring++)
    for (let step = 0; step < count; step++) {
      const corners = [point(ring, step), point(ring, step + 1), point(ring + 1, step + 1), point(ring + 1, step)];
      const normals = [normal(ring, step), normal(ring, step + 1), normal(ring + 1, step + 1), normal(ring + 1, step)];
      const uvs = [uvAt(ring, step), uvAt(ring, step + 1), uvAt(ring + 1, step + 1), uvAt(ring + 1, step)];
      if (ring + 1 === rings) faces.push(curved(corners.slice(0, 3), normals.slice(0, 3), uvs.slice(0, 3)));
      else faces.push(curved(corners, normals, uvs));
    }
  faces.push(
    flat(
      Array.from({ length: count }, (unused, step) => point(0, step)),
      [0, 0, -1],
      surface,
    ),
  );
  return faces;
}

/** A roof's two slopes meeting along its length (y), its gable ends at y's ends. */
function gable(half: [number, number], height: number, surface: Surface): Face[] {
  const [west, east, north, south] = [-half[0], half[0], -half[1], half[1]];
  const ridge = (y: number): Vector => [0, y, height];
  const slope = (side: number): Vector => normalised([side * height, 0, half[0]]);
  return [
    flat(
      [
        [west, north, 0],
        [east, north, 0],
        [east, south, 0],
        [west, south, 0],
      ],
      [0, 0, -1],
      surface,
    ),
    flat([[west, north, 0], [west, south, 0], ridge(south), ridge(north)], slope(-1), surface),
    flat([[east, north, 0], [east, south, 0], ridge(south), ridge(north)], slope(1), surface),
    flat([[west, north, 0], [east, north, 0], ridge(north)], [0, -1, 0], surface),
    flat([[west, south, 0], [east, south, 0], ridge(south)], [0, 1, 0], surface),
  ];
}

/** How thin, metres, a glowing block stands one way at the most to be a window's pane: lit glass, no fire nor lamp. */
export const PANE_MOST_M = 0.1;

/** Whether a glowing solid is a window's pane: a block no thicker than PANE_MOST_M across one way. */
export function isPane(solid: Solid): boolean {
  return solid.material === 'glow' && solid.shape === 'block' && Math.min(solid.size[0], solid.size[1]) <= PANE_MOST_M;
}

/** How wide, metres, a glowing solid that is no lantern stands at the least: coals a fire burns on (a brazier's, a
 *  hoop's, a watchtower's). A pyramid is always a camp fire's. */
export const COALS_LEAST_M = 0.65;
/** How wide a glowing solid stands at the least to be a lantern room's glass (the lighthouse's), not coals. */
export const LANTERN_ROOM_LEAST_M = 2;

/** Whether a glowing solid is coals a fire burns on (a plaza's brazier's, a hoop's, a camp's, a watchtower's): it is
 *  not drawn, the game's fire burning down into its bowl in its place (`bowlFire`). */
export function isCoals(solid: Solid): boolean {
  if (solid.material !== 'glow' || solid.shape === 'module' || solid.shape === 'dome' || isPane(solid)) return false;
  const wide = Math.max(solid.size[0], solid.size[1]);
  return solid.shape === 'pyramid' || (wide >= COALS_LEAST_M && wide < LANTERN_ROOM_LEAST_M);
}

/** The solid's faces in its own frame; none for coals, whose fire is drawn in their place. */
export function solidFaces(solid: Solid, surface: Surface): Face[] {
  if (isCoals(solid)) return [];
  const half: [number, number] = [solid.size[0] / 2, solid.size[1] / 2];
  const height = solid.size[2];
  switch (solid.shape) {
    case 'block':
      return box(half, height, surface);
    case 'column':
      return column(half, height, solid.sides, solid.top, surface, solid.material === 'crystal');
    case 'dome':
      return dome(half, height, solid.sides, surface);
    case 'pyramid':
      return frustum(half, height, solid.top, surface);
    case 'gable':
      return gable(half, height, surface);
    case 'arch':
      return arch(half, height, solid.opening, surface);
    case 'caveroof':
    case 'overhang':
    case 'rockarch':
    case 'tunnelmouth':
      return rock(solid, surface);
    case 'module':
      return moduled(solid.module, solid.group, height / moduleHeight(solid.module), [
        SOLID_TEXELS_PER_METRE / surface.width,
        SOLID_TEXELS_PER_METRE / surface.height,
      ]);
  }
}

/** Natural rock's triangles, each lit flat so the rock reads as faceted crags, its picture laid from the axis each
 *  triangle faces most so the stone runs on unbroken across a lump's side. */
function rock(solid: Solid, surface: Surface): Face[] {
  const { positions, triangles } = rockMesh(solid, solid.size);
  const [scaleU, scaleV] = [SOLID_TEXELS_PER_METRE / surface.width, SOLID_TEXELS_PER_METRE / surface.height];
  return triangles.map((indices) => {
    const corners = indices.map((index) => positions[index]);
    const facing = cross(minus(corners[1], corners[0]), minus(corners[2], corners[0]));
    const most = [0, 1, 2].reduce((best, axis) => (Math.abs(facing[axis]) > Math.abs(facing[best]) ? axis : best), 2);
    const uvOf = ([x, y, z]: Vector): Uv =>
      most === 2 ? [x * scaleU, y * scaleV] : most === 0 ? [y * scaleU, -z * scaleV] : [x * scaleU, -z * scaleV];
    return { corners, normals: [normalised(facing)], uvs: corners.map(uvOf), facing };
  });
}

/** A point or direction of the solid's own frame turned into the world's axes (east, south, up): rolled, leaned,
 *  then turned. */
export function solidTurn(solid: Pick<Solid, 'turn' | 'lean' | 'roll'>, point: Vector): [number, number, number] {
  // Plain numbers, the answer the one list made: a city turns every corner of tens of thousands of solids.
  const rollCos = Math.cos(solid.roll);
  const rollSin = Math.sin(solid.roll);
  const rolledX = point[0] * rollCos + point[2] * rollSin;
  const rolledZ = -point[0] * rollSin + point[2] * rollCos;
  const leanCos = Math.cos(solid.lean);
  const leanSin = Math.sin(solid.lean);
  const leantY = point[1] * leanCos + rolledZ * leanSin;
  const leantZ = -point[1] * leanSin + rolledZ * leanCos;
  const turnCos = Math.cos(solid.turn);
  const turnSin = Math.sin(solid.turn);
  return [rolledX * turnCos - leantY * turnSin, rolledX * turnSin + leantY * turnCos, leantZ];
}

/** Meshes a solid into `into`, its positions measured from `origin` (world east and south, metres). */
export function meshSolid(solid: Solid, origin: readonly [number, number], surface: Surface, into: MeshData): void {
  const place: Vector = [solid.at[0] - origin[0], solid.at[1] - origin[1], solid.at[2]];
  for (const face of solidFaces(solid, surface)) {
    const corners = face.corners.map((corner): Vector => {
      const turned = solidTurn(solid, corner);
      turned[0] += place[0];
      turned[1] += place[1];
      turned[2] += place[2];
      return turned;
    });
    const facing = solidTurn(solid, face.facing);
    const laid =
      (surface.grounded || surface.grain !== undefined) &&
      facing[2] > 0.95 * Math.hypot(facing[0], facing[1], facing[2]);
    const uvs =
      laid && surface.grain
        ? grainUvs(corners, surface.grain, origin, surface.width / SOLID_TEXELS_PER_METRE)
        : laid
          ? planarUvs(corners, [0, 0, 1], surface)
          : face.uvs;
    addPolygon(
      into,
      corners,
      face.normals.map((normal) => solidTurn(solid, normal)),
      uvs,
      surface.layer,
      facing,
    );
  }
}
