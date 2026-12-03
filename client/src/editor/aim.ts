import type { FightLook, SideName } from '../rules/fightRules.ts';

/** Past the dip where the look's point moves out faster than this (metres a degree), it goes on at this rate. */
export const AIM_SLOPE = 30;

/** How far out a look lays from the foot of an eye `height` over the water (DFO's lookReach): where it meets the water
 *  while that moves out less than `AIM_SLOPE` a degree, then on at that rate through the horizon and over it.
 *  `pitch` is radians, up positive. */
export function lookReach(pitch: number, height: number): number {
  const slope = AIM_SLOPE / (Math.PI / 180);
  const eye = Math.max(0.5, height);
  const knee = Math.asin(Math.min(1, Math.sqrt(eye / slope)));
  const dip = -pitch;
  return dip >= knee ? eye / Math.tan(dip) : eye / Math.tan(knee) + slope * (knee - dip);
}

/** A look's bearing off its bow, degrees in (-180, 180], starboard positive. */
export function lookBearing(lookYaw: number, heading: number): number {
  const turn = (((lookYaw - heading) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  const degrees = (turn * 180) / Math.PI;
  return degrees > 180 ? degrees - 360 : degrees;
}

/** A look bears on the bow guns within this of dead ahead, and on the stern's fire barrels from this off the bow,
 *  degrees; between, on the broadside on its side. */
export const BOW_ARC_DEG = 35;
export const STERN_FROM_DEG = 140;

/** The battery a look bears on by its bearing off the bow (degrees, starboard positive); no hysteresis, so the
 *  battery changes the moment the look crosses from one to the next. */
export function sideForBearing(bearing: number): SideName {
  const off = Math.abs(bearing);
  if (off <= BOW_ARC_DEG) return 'bow';
  if (off >= STERN_FROM_DEG) return 'stern';
  return bearing > 0 ? 'starboard' : 'port';
}

/** The flat way a battery fires (east, south) from a ship heading `heading` (radians clockwise from north): a
 *  broadside square off its side, the bow guns ahead, the fire barrels astern. */
export function fireWay(side: SideName, heading: number): readonly [number, number] {
  const [ahead, abeam] = [Math.sin(heading), Math.cos(heading)];
  if (side === 'bow') return [ahead, -abeam];
  if (side === 'stern') return [-ahead, abeam];
  return side === 'starboard' ? [abeam, ahead] : [-abeam, -ahead];
}

/** The look laid from an eye (world metres east, south, up) looking along `yaw` (radians clockwise from north) and
 *  `pitch` (down positive), from a ship whose middle and waterline are as given: its bearing off the bow, how far out
 *  along the battery's fire its point on the water lies from the ship's middle (`lookReach` from the eye, so a look
 *  over the horizon still lays), and its ray from the eye. */
export function aimLook(
  ship: { readonly x: number; readonly y: number; readonly heading: number; readonly heave: number },
  eye: readonly [number, number, number],
  yaw: number,
  pitch: number,
): FightLook {
  const bearing = lookBearing(yaw, ship.heading);
  const reach = lookReach(-pitch, eye[2] - ship.heave);
  const [east, south] = [Math.sin(yaw), -Math.cos(yaw)];
  const [fireEast, fireSouth] = fireWay(sideForBearing(bearing), ship.heading);
  const out = (eye[0] + east * reach - ship.x) * fireEast + (eye[1] + south * reach - ship.y) * fireSouth;
  const level = Math.cos(pitch);
  return { bearing, range: Math.max(0, out), ray: [...eye, east * level, south * level, -Math.sin(pitch)] };
}
