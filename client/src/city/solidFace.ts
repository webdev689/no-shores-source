// What every solid's mesh is laid from (solidMesh.ts): the texels a metre its pictures are laid at, a solid's picture,
// and a face in the solid's own frame, flat or curved.
import { cross, dot, normalised, type Vector } from './mesh.ts';
import type { Grain } from './walkGrain.ts';

/** Texels a metre a solid's picture is laid at: coarser than the forged models' forty, so a landmark's or a wall's
 *  courses read as monumental ashlar from the plaza and across the city, not as a fine grain. */
export const SOLID_TEXELS_PER_METRE = 24;

/** A solid's picture: its layer and size. A ground's (`grounded`) top takes its pattern from the world, not from the
 *  solid, so its pieces join as one surface where they meet or overlap; a top with a `grain` (a walk's piece, the
 *  hub's paving) from that grain. */
export type Surface = {
  readonly layer: number;
  readonly width: number;
  readonly height: number;
  readonly grounded?: boolean;
  readonly grain?: Grain;
};

export type Uv = readonly [number, number];

/** A face in the solid's own frame: its corners, their normals (one for a flat face) and UVs, and which way is out. */
export type Face = { corners: Vector[]; normals: Vector[]; uvs: Uv[]; facing: Vector };

/** UVs for a flat face: u along its level edge, v down its slope; a face looking up or down is laid on x and y. */
export function planarUvs(corners: readonly Vector[], normal: Vector, surface: Surface): Uv[] {
  const [scaleU, scaleV] = [SOLID_TEXELS_PER_METRE / surface.width, SOLID_TEXELS_PER_METRE / surface.height];
  if (Math.abs(normal[2]) > 0.95) return corners.map((corner) => [corner[0] * scaleU, corner[1] * scaleV]);
  const along = normalised([-normal[1], normal[0], 0]);
  const upward = normalised(cross(normal, along));
  const rising = upward[2] >= 0 ? upward : ([-upward[0], -upward[1], -upward[2]] as Vector);
  return corners.map((corner) => [dot(corner, along) * scaleU, -dot(corner, rising) * scaleV]);
}

export function flat(corners: Vector[], normal: Vector, surface: Surface): Face {
  return { corners, normals: [normal], uvs: planarUvs(corners, normal, surface), facing: normal };
}

/** A curved face's quad or triangle, its way out the average of its corners' normals. */
export function curved(corners: Vector[], normals: Vector[], uvs: Uv[]): Face {
  const sum = normals.reduce<[number, number, number]>(
    (total, n) => [total[0] + n[0], total[1] + n[1], total[2] + n[2]],
    [0, 0, 0],
  );
  return { corners, normals, uvs, facing: sum };
}
