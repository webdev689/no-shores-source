// The Test Ground's view: its camera kept over the ground, the page's elements, and the blood's camera.
import { type Orbit, cameraOf, viewProjection } from '../editor/orbit.ts';

/** The Test Ground's ground is flat at 0, and its camera keeps this far over it (metres): an aiming view looking up
 *  from behind the shoulder stays above the ground. */
const GROUND_CLEARANCE_M = 0.25;
export function aboveGround(orbit: Orbit): Orbit {
  const eyeZ = orbit.targetZ + Math.sin(orbit.pitch) * orbit.distance;
  return eyeZ >= GROUND_CLEARANCE_M ? orbit : { ...orbit, targetZ: orbit.targetZ + GROUND_CLEARANCE_M - eyeZ };
}

export function element<T extends Element>(selector: string): T {
  const found = document.querySelector<T>(selector);
  if (!found) throw new Error(`the page has no ${selector}`);
  return found;
}

/** The blood's camera for an orbit: the Test Ground's world is near its origin, so the blood keeps it as it is. */
export function bloodCamera(orbit: Orbit, aspect: number) {
  const { eye, right } = cameraOf(orbit);
  const focus = [orbit.targetX, orbit.targetY, orbit.targetZ] as const;
  return { viewProjection: viewProjection(orbit, aspect), focus, eye, right };
}
