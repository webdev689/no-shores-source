// The builder every forge lays its faces through: each face's picture laid at TEXELS_PER_METRE by the face's own
// plane, each face wound to its normal, and the same builder seen turned, so a family can build along its piece's
// long side or toward its door whichever way the piece stands.
import { meshBuilder, type ForgedModel, type Picture } from './model.ts';
import { solidsOf, type Solids } from './solids.ts';
import { faceNormal, swap, type Vector } from './vector.ts';

/** Texels a metre a picture is laid at. */
export const TEXELS_PER_METRE = 40;
/** The wood a frame wears where its piece wore no wood of its own: Daggerfall's plain plank, 32 x 64. */
export const PLAIN_WOOD: Picture = [67, 0, 32, 64];

/** A picture laid once over a quad from its bottom left round to its top left (u across, v down from the top row),
 *  and the same seen in a mirror. */
const ONCE = [
  [0, 1],
  [1, 1],
  [1, 0],
  [0, 0],
] as const;
const ONCE_MIRRORED = [
  [1, 1],
  [0, 1],
  [0, 0],
  [1, 0],
] as const;

/**
 * Where a corner lies across and up the plane its face is laid in, metres: a face square to x or z by the other and
 * by y, a flat one by x and z, and a slope (a roof's, a pyramid's) along its own eaves and up its own fall, so a
 * roof's picture runs from its ridge down to its eaves on every slope, at its true length, not seen from above.
 */
export function facePlace(corner: readonly number[], normal: readonly number[]): [across: number, upward: number] {
  const [alongX, alongY, alongZ] = normal.map(Math.abs);
  if (alongX >= alongY && alongX >= alongZ) return [corner[2], corner[1]];
  if (alongY < alongZ) return [corner[0], corner[1]];
  const level = Math.hypot(normal[0], normal[2]);
  if (level < 1e-3 * alongY) return [corner[0], corner[2]];
  // Along the eaves (up x the normal, level), and up the fall (the normal x that, rising).
  const eaves = [normal[2] / level, 0, -normal[0] / level];
  const length = Math.hypot(normal[0], normal[1], normal[2]);
  const fall = [
    (normal[1] * eaves[2]) / length,
    (normal[2] * eaves[0] - normal[0] * eaves[2]) / length,
    (-normal[1] * eaves[0]) / length,
  ];
  const sign = fall[1] >= 0 ? 1 : -1;
  const along = corner[0] * eaves[0] + corner[2] * eaves[2];
  return [along, sign * (corner[0] * fall[0] + corner[1] * fall[1] + corner[2] * fall[2])];
}

/** A face: its picture, its corners round its edge, and its normal, else its corners' own. */
export type Face = (
  picture: readonly number[],
  corners: readonly (readonly number[])[],
  normal?: readonly number[],
) => void;

export type PartBuilder = Solids & {
  quad: Face;
  tri: Face;
  /** A quad with its own UVs, never turned: a picture laid once over a face. */
  quadUv(
    picture: readonly number[],
    corners: readonly (readonly number[])[],
    normal: readonly number[],
    mapping: readonly (readonly number[])[],
  ): void;
  /** A quad wearing its picture once, upright and reading the right way round from outside: its corners from the
   *  face's bottom left round to its top left as seen from outside, in the frame the builder is seen in, turned as
   *  it is (a sign's board). */
  once(picture: readonly number[], corners: readonly (readonly number[])[], normal: readonly number[]): void;
  model(): ForgedModel;
  /** The same builder with x and z swapped. */
  crosswise(): PartBuilder;
  /** The same builder mirrored across z = zSum / 2. */
  mirror(zSum: number): PartBuilder;
};

/** A builder of faces; a `closed` one's solids close their undersides (`solidsOf`), as a prop's do. */
export function partBuilder({ closed = false }: { readonly closed?: boolean } = {}): PartBuilder {
  const mesh = meshBuilder();
  const uvOf = (picture: readonly number[], corner: readonly number[], normal: readonly number[]): Vector => {
    const [, , wide, tall] = picture;
    const [across, upward] = facePlace(corner, normal);
    return [(across * TEXELS_PER_METRE) / wide, (-upward * TEXELS_PER_METRE) / tall];
  };
  const quad: Face = (picture, corners, normal = faceNormal(corners)) =>
    mesh.quad(
      [picture[0], picture[1]],
      corners,
      normal,
      corners.map((corner) => uvOf(picture, corner, normal)),
    );
  const tri: Face = (picture, corners, normal = faceNormal(corners)) =>
    mesh.tri(
      [picture[0], picture[1]],
      corners,
      normal,
      corners.map((corner) => uvOf(picture, corner, normal)),
    );
  const model = (): ForgedModel => mesh.model();
  const quadUv: PartBuilder['quadUv'] = (picture, corners, normal, mapping) =>
    mesh.quad([picture[0], picture[1]], corners, normal, mapping);
  // `mirrored`: whether the turn seen through reflects (a swap of x and z, or a mirror), which would show a picture
  // laid once the wrong way round.
  const seen = (
    turn: (point: readonly number[]) => readonly number[],
    turnNormal: (normal: readonly number[]) => readonly number[],
    mirrored: boolean,
  ): PartBuilder => {
    const turnedQuad: Face = (picture, corners, normal = faceNormal(corners)) =>
      quad(picture, corners.map(turn), turnNormal(normal));
    const turnedTri: Face = (picture, corners, normal = faceNormal(corners)) =>
      tri(picture, corners.map(turn), turnNormal(normal));
    const once: PartBuilder['once'] = (picture, corners, normal) =>
      quadUv(picture, corners.map(turn), turnNormal(normal), mirrored ? ONCE_MIRRORED : ONCE);
    return {
      ...solidsOf(turnedQuad, turnedTri, closed),
      quad: turnedQuad,
      tri: turnedTri,
      quadUv,
      once,
      model,
      crosswise: () =>
        seen(
          (point) => turn(swap(point)),
          (normal) => turnNormal(swap(normal)),
          !mirrored,
        ),
      mirror: (zSum) =>
        seen(
          (point) => turn([point[0], point[1], zSum - point[2]]),
          (normal) => turnNormal([normal[0], normal[1], -normal[2]]),
          !mirrored,
        ),
    };
  };
  return seen(
    (point) => point,
    (normal) => normal,
    false,
  );
}
