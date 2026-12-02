// The phone's camera and look. The camera stands high and angled down and swings round behind the way the player walks
// by itself; the look, which the fight's blows, shots, casts and soft lock follow, is the phone's own, apart from the
// camera: toward a tapped spot or foe, the foe a bow or gun aims itself at, the foe fought, the way walked, or the way
// the figure faces.
import type { Seen } from './phone.ts';
import type { Spot } from './touch.ts';
import { eased, type ViewMode } from './playerCamera.ts';

/** The phone's camera: how far it looks down (radians), how far it stands behind the head upright and sideways
 *  (metres), and how fast it swings behind the walk and toward a foe fought (a share of the way a second). */
export const PHONE_CAMERA = { pitch: 0.7, upright: 8.5, sideways: 7, follow: 1.6, foe: 3 } as const;

/** A tap's aim holds the look this long, seconds, so a swing's wind-up turns after the spot tapped. */
export const TAP_AIM_S = 0.45;
/** A bow or gun aims itself at a foe within this far, metres, and this near the look (radians); a tapped spot this
 *  near a foe (metres) is that foe. A tap nearer the feet than `nearest` keeps the look. */
export const AIM_REACH = { far: 40, cone: Math.PI / 4, foe: 2.5, nearest: 0.8 } as const;
/** How high over its feet a foe is aimed at, and the eye over the player's, metres. */
const CHEST = 1.2;

type Point = { readonly x: number; readonly y: number; readonly z: number };

/** An angle within -π to π. */
export const wrapped = (angle: number): number => Math.atan2(Math.sin(angle), Math.cos(angle));

/** The bearing from one place to another, as the movement rules' yaw: 0 to the north (-y), growing to the east. */
export const bearingTo = (from: { x: number; y: number }, to: { x: number; y: number }): number =>
  Math.atan2(to.x - from.x, -(to.y - from.y));

/** Where a stick leant `x` right and `y` up walks, and how far it leans, the camera facing `camera`; null at rest. */
export function walkOf(x: number, y: number, camera: number): { bearing: number; lean: number } | null {
  const lean = Math.min(1, Math.hypot(x, y));
  return lean > 0 ? { bearing: camera + Math.atan2(x, y), lean } : null;
}

/** The walk as the movement rules take it, ahead and to the right of `look`. */
export function walkAlong(walk: { bearing: number; lean: number } | null, look: number): [number, number] {
  if (!walk) return [0, 0];
  const turn = walk.bearing - look;
  return [walk.lean * Math.cos(turn), walk.lean * Math.sin(turn)];
}

/** The camera's yaw eased over `seconds`: toward a foe fought (its bearing `foe`), else behind the walk as far as the
 *  walk goes ahead of the camera, so a walk across the view or back toward it turns it none and it never circles a
 *  sideways walk or spins round. */
export function cameraYawEased(
  camera: number,
  seconds: number,
  walk: { bearing: number; lean: number } | null,
  foe: number | null,
): number {
  if (foe !== null) return camera + wrapped(foe - camera) * Math.min(1, seconds * PHONE_CAMERA.foe);
  if (!walk) return camera;
  const turn = wrapped(walk.bearing - camera);
  const rate = PHONE_CAMERA.follow * walk.lean * Math.max(0, Math.cos(turn));
  return camera + turn * Math.min(1, seconds * rate);
}

/** How near and how far back a pinch or Settings sets the phone's camera, metres. */
export const CAMERA_REACH = { near: 5, far: 12 } as const;

/** How far back the camera stands, metres, chosen to stand `reach` back held upright: as far held upright, and nearer
 *  by as much as the sideways camera's own nearer stand held sideways, within `CAMERA_REACH`. */
export function cameraDistance(reach: number, upright: boolean): number {
  const back = upright ? reach : (reach * PHONE_CAMERA.sideways) / PHONE_CAMERA.upright;
  return Math.min(CAMERA_REACH.far, Math.max(CAMERA_REACH.near, back));
}

/** The phone's view, eased over `seconds`: third person, as far back as it stands held `upright` or sideways, chosen
 *  to stand `reach` back held upright (`cameraDistance`). */
export const phoneView = (
  view: ViewMode,
  upright: boolean,
  seconds: number,
  reach: number = PHONE_CAMERA.upright,
): ViewMode => eased({ ...view, firstPerson: false, distance: cameraDistance(reach, upright) }, seconds);

/** Where a tap at `spot` on a view `width` by `height` CSS pixels, drawn from `shot`, meets the level `floor`: the
 *  ray the game's `onScreen` (`game/camera.ts`) projects along, turned back. Null where it never comes down to it. */
export function tapGround(
  shot: Seen,
  spot: Spot,
  width: number,
  height: number,
  floor: number,
): { x: number; y: number } | null {
  if (width <= 0 || height <= 0) return null;
  // The shot's axes, as `frameOf` (`game/camera.ts`) lays them: right a quarter turn clockwise of the bearing.
  const [cosYaw, sinYaw, cosPitch, sinPitch] = [
    Math.cos(shot.yaw),
    Math.sin(shot.yaw),
    Math.cos(shot.pitch),
    Math.sin(shot.pitch),
  ];
  const forward = [cosPitch * sinYaw, -cosPitch * cosYaw, -sinPitch];
  const right = [cosYaw, sinYaw, 0];
  const up = [sinPitch * sinYaw, -sinPitch * cosYaw, cosPitch];
  const half = Math.tan(shot.fov / 2);
  const across = ((spot.x / width) * 2 - 1) * half * (width / height);
  const upward = (1 - (spot.y / height) * 2) * half;
  const way = [0, 1, 2].map((axis) => forward[axis]! + right[axis]! * across + up[axis]! * upward);
  const [east, south, rise] = way as [number, number, number];
  const along = (floor - shot.eye[2]) / rise;
  if (!(rise < -1e-6) || !(along > 0)) return null;
  return { x: shot.eye[0] + east * along, y: shot.eye[1] + south * along };
}

/** The look's pitch at `target` from `feet`: positive looking down, as the player's. */
const pitchAt = (feet: Point, target: Point): number =>
  -Math.atan2(target.z + CHEST - (feet.z + CHEST), Math.hypot(target.x - feet.x, target.y - feet.y));

/** The foe a bow or gun aims itself at from `feet`: the one nearest `seed`'s bearing within the aim's cone and
 *  reach. */
function aimedFoe(feet: Point, seed: number, foes: Iterable<Point>): Point | null {
  let best: Point | null = null;
  let bestTurn: number = AIM_REACH.cone;
  for (const foe of foes) {
    const apart = Math.hypot(foe.x - feet.x, foe.y - feet.y);
    const turn = Math.abs(wrapped(bearingTo(feet, foe) - seed));
    if (apart > AIM_REACH.far || apart < 1e-3 || turn > bestTurn) continue;
    [best, bestTurn] = [foe, turn];
  }
  return best;
}

/** Where the phone's look turns for a blow or a shot from feet `feet`: a tap's ground point `tapped` (a foe within
 *  reach of it, that foe), and with a bow or gun drawn (`ranged`) the foe nearest that way within the cone, else the
 *  foe fought (`locked`) or the nearest one ahead of `look`; level, but at a foe aimed at. Null where nothing turns it:
 *  no tap, and no ranged weapon to aim. */
export function aimOf(
  feet: Point,
  tapped: { x: number; y: number } | null,
  foes: Iterable<Point>,
  look: number,
  locked: Point | null,
  ranged: boolean,
): { bearing: number; pitch: number } | null {
  const alive = [...foes];
  const near = tapped && Math.hypot(tapped.x - feet.x, tapped.y - feet.y) > AIM_REACH.nearest ? tapped : null;
  // The foe nearest the tap within reach of it, whatever order the foes are listed in.
  const fromTap = (foe: Point) => (near ? Math.hypot(foe.x - near.x, foe.y - near.y) : Infinity);
  const tappedFoe = alive
    .filter((foe) => fromTap(foe) <= AIM_REACH.foe)
    .reduce<Point | null>((best, foe) => (best && fromTap(best) <= fromTap(foe) ? best : foe), null);
  if (tappedFoe) return { bearing: bearingTo(feet, tappedFoe), pitch: ranged ? pitchAt(feet, tappedFoe) : 0 };
  if (!ranged) return near ? { bearing: bearingTo(feet, near), pitch: 0 } : null;
  const seed = near ? bearingTo(feet, near) : look;
  const foe = aimedFoe(feet, seed, alive) ?? (near ? null : locked);
  return foe ? { bearing: bearingTo(feet, foe), pitch: pitchAt(feet, foe) } : { bearing: seed, pitch: 0 };
}
