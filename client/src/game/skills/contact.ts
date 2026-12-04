// Where a tool meets its work. A blow lands where the look meets the thing worked, so each act is handed, every frame,
// the point the look meets on it: the axe's on a trunk (a standing cylinder about its foot), the pick's on a rock (its
// face as the eye sees it), the sickle's on the ground of a patch. A look that misses still says where the blow would
// have gone, so the tool swings at the work and not at nothing. World metres: x east, y south, z up.

export type Vec3 = readonly [number, number, number];

/** A node as its act works it, world metres: a tree by its trunk's foot, half the trunk's width, the tree's height and
 *  how far the ground round its trunk stands over its foot at the highest (its uphill side on a slope; none given,
 *  none); a rock by its middle, half its size and the ground at its foot (none given, its half-size under its middle);
 *  a patch by its plants' feet on the ground, in the order the room numbers them. */
export type NodeShape =
  | {
      readonly kind: 'tree';
      readonly foot: Vec3;
      readonly radius: number;
      readonly height: number;
      readonly rise?: number;
    }
  | { readonly kind: 'rock'; readonly middle: Vec3; readonly radius: number; readonly floor?: number }
  | { readonly kind: 'patch'; readonly plants: readonly Vec3[] };

/** Where the look meets a trunk: on the wood or not, how high up the trunk and how far round it (radians from north),
 *  and the point. */
export interface TrunkContact {
  readonly on: boolean;
  readonly height: number;
  readonly bearing: number;
  readonly point: Vec3;
}

/** Where the look meets a rock: on its face or not, how far from its heart (degrees), and the point struck. */
export interface RockContact {
  readonly on: boolean;
  readonly off: number;
  readonly point: Vec3;
}

/** Where the look meets a patch: the point on its ground, its plants' places (none for one already cut) and the
 *  feet. */
export interface PatchContact {
  readonly look: Vec3;
  readonly places: readonly (Vec3 | null)[];
  readonly feet: Vec3;
}

const DEGREE = Math.PI / 180;
/** How much wider than its size a rock's face takes a blow, as the eye sees it. */
const FACE_GROWS = 1.1;
/** The nearest the struck point on a rock is to the eye, metres: it is taken on its face, its half-size short of its
 *  middle. */
const FACE_NEAREST = 0.3;

/** The look's direction from its bearing (radians from north, rising to the east) and its tilt below the horizon. */
export function lookAlong(yaw: number, pitch: number): Vec3 {
  const level = Math.cos(pitch);
  return [Math.sin(yaw) * level, -Math.cos(yaw) * level, -Math.sin(pitch)];
}

/** A bearing from north to the east of a step `east` and `south`, radians. */
const bearingOf = (east: number, south: number) => Math.atan2(east, -south);

/** The shortest turn between two bearings, radians. */
export function turnBetween(first: number, second: number): number {
  let turn = (first - second) % (2 * Math.PI);
  if (turn > Math.PI) turn -= 2 * Math.PI;
  if (turn < -Math.PI) turn += 2 * Math.PI;
  return Math.abs(turn);
}

/** An angle in degrees brought into (-180, 180]. */
export function wrapDegrees(degrees: number): number {
  let wrapped = degrees % 360;
  if (wrapped > 180) wrapped -= 360;
  if (wrapped <= -180) wrapped += 360;
  return wrapped;
}

/**
 * The look from `eye` along `along` against a standing trunk: a cylinder of `radius` about `foot`, from `low` to
 * `high` metres up, met within `reach` metres. A look that misses has the trunk's point nearest it, on the side facing
 * the eye, at the height its closest pass reaches.
 */
export function trunkContact(
  eye: Vec3,
  along: Vec3,
  foot: Vec3,
  { radius, low, high, reach }: { radius: number; low: number; high: number; reach: number },
): TrunkContact {
  const [offEast, offSouth] = [eye[0] - foot[0], eye[1] - foot[1]];
  const length = Math.hypot(...along) || 1;
  const [east, south, up] = [along[0] / length, along[1] / length, along[2] / length];
  const point = (distance: number): Vec3 => [
    eye[0] + east * distance,
    eye[1] + south * distance,
    eye[2] + up * distance,
  ];
  // The look's flat path against the trunk's circle: a quadratic in the distance along it.
  const square = east * east + south * south;
  const linear = 2 * (offEast * east + offSouth * south);
  const gap = offEast * offEast + offSouth * offSouth - radius * radius;
  const roots = linear * linear - 4 * square * gap;
  if (square > 1e-9 && roots >= 0) {
    let distance = (-linear - Math.sqrt(roots)) / (2 * square);
    if (distance < 0) distance = (-linear + Math.sqrt(roots)) / (2 * square);
    const hit = point(distance);
    const height = hit[2] - foot[2];
    if (distance >= 0 && distance <= reach && height >= low && height <= high)
      return { on: true, height, bearing: bearingOf(hit[0] - foot[0], hit[1] - foot[1]), point: hit };
  }
  const closest = square > 1e-9 ? Math.max(0, -(offEast * east + offSouth * south) / square) : 0;
  const height = Math.max(low, Math.min(high, point(Math.min(closest, reach))[2] - foot[2]));
  const facing = bearingOf(offEast, offSouth);
  const bark: Vec3 = [foot[0] + Math.sin(facing) * radius, foot[1] - Math.cos(facing) * radius, foot[2] + height];
  return { on: false, height, bearing: facing, point: bark };
}

/** The look from `eye` along `along` against a rock about `middle`, `radius` its half-size: on its face as the eye
 *  sees it from where it stands, and how far off its heart, degrees. */
export function rockContact(eye: Vec3, along: Vec3, middle: Vec3, radius: number): RockContact {
  const [east, south, up] = [middle[0] - eye[0], middle[1] - eye[1], middle[2] - eye[2]];
  const distance = Math.hypot(east, south, up);
  const turn = wrapDegrees((bearingOf(along[0], along[1]) - bearingOf(east, south)) / DEGREE);
  const lift =
    (Math.atan2(along[2], Math.hypot(along[0], along[1])) - Math.atan2(up, Math.hypot(east, south))) / DEGREE;
  const half = Math.atan2(radius * FACE_GROWS, Math.max(FACE_NEAREST, distance)) / DEGREE;
  const length = Math.hypot(...along) || 1;
  const depth = Math.max(FACE_NEAREST, distance - radius) / length;
  return {
    on: Math.abs(turn) <= half && Math.abs(lift) <= half,
    off: Math.hypot(turn, lift),
    point: [eye[0] + along[0] * depth, eye[1] + along[1] * depth, eye[2] + along[2] * depth],
  };
}

/** Where the look meets level ground at height `ground`, at most `reach` metres along the ground from the eye: below
 *  the eye or above it up a slope. A look that never meets it ahead meets it at the reach, straight ahead. */
export function groundPoint(eye: Vec3, along: Vec3, ground: number, reach: number): Vec3 {
  const flat = Math.hypot(along[0], along[1]) || 1e-6;
  const ahead = Math.abs(along[2]) > 1e-4 ? (ground - eye[2]) / along[2] : -1;
  const distance = ahead > 0 ? Math.min(reach, ahead * flat) : reach;
  return [eye[0] + (along[0] / flat) * distance, eye[1] + (along[1] / flat) * distance, ground];
}

/** The place among `places` (null for one gone) nearest `spot` along the ground, within `most` metres; -1 for none. */
export function nearestOnGround(spot: Vec3, places: readonly (Vec3 | null)[], most = Infinity): number {
  let [best, nearest] = [-1, most];
  places.forEach((place, index) => {
    if (!place) return;
    const distance = Math.hypot(place[0] - spot[0], place[1] - spot[1]);
    if (distance <= nearest) [best, nearest] = [index, distance];
  });
  return best;
}
