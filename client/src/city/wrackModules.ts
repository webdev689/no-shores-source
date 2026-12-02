// A storm's find at sea as the props draw it, built in code as a school is: a bundle of wrack, three timbers lashed
// together in tarred canvas with iron bands, a broken spar standing out of it, and a scrap of torn canvas trailing.
// `game/stormFinds.ts` sets it bobbing on the swell. It stands on z = 0, the sea's face, its spar to the north.
import type { BuiltModule } from './chestModules.ts';
import { type Box, boxModule } from './doorModule.ts';

/** The bundle: its timbers side by side (each its offset east and how long, metres), the canvas wrapped round their
 *  middle, the two iron bands over it, the spar out of its north end and the torn canvas off its south. */
const TIMBERS = [
  [-0.32, 1.7],
  [0, 2.0],
  [0.32, 1.5],
] as const;

function wrack(): BuiltModule {
  const boxes: Box[] = TIMBERS.map(([east, long], nth) => ({
    low: [east - 0.13, -long / 2, -0.12 + nth * 0.02],
    high: [east + 0.13, long / 2, 0.12 + nth * 0.02],
    material: 'timber',
  }));
  boxes.push({ low: [-0.52, -0.5, -0.16], high: [0.52, 0.5, 0.24], material: 'black' });
  for (const south of [-0.38, 0.32])
    boxes.push({ low: [-0.55, south, -0.18], high: [0.55, south + 0.07, 0.27], material: 'iron' });
  boxes.push({ low: [0.02, -1.9, 0.0], high: [0.14, -0.9, 0.12], material: 'timber' });
  boxes.push({ low: [-0.4, 0.5, 0.02], high: [0.1, 1.25, 0.05], material: 'linen' });
  return boxModule('storm-wrack', boxes);
}

/** Every piece a storm's find is drawn with. */
export function wrackModules(): BuiltModule[] {
  return [wrack()];
}
