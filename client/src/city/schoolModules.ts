// A school of fish at sea as the props draw it, built in code as the chests and the float are: the broken water over
// it, a fish leaping from it, and a bird diving at it (`game/fishing/schoolLook.ts` sets them moving). Each stands
// on z = 0, the sea's face.
import type { BuiltModule } from './chestModules.ts';
import { type Box, boxModule } from './doorModule.ts';

/** The broken water's flecks: where each lies off the school's middle (metres east, south), how long and wide. */
const FLECKS = [
  [0, 0, 3.2, 1.4],
  [4.5, 1.5, 2.4, 1.0],
  [-3.8, 2.6, 2.8, 1.2],
  [1.8, -4.2, 2.2, 0.9],
  [-2.4, -3.0, 1.8, 0.8],
  [6.2, -2.0, 1.6, 0.7],
  [-6.0, -0.6, 2.0, 0.9],
  [2.6, 5.4, 1.9, 0.8],
  [-1.0, 7.0, 1.4, 0.6],
  [7.4, 3.6, 1.2, 0.5],
] as const;

/** The broken water: white flecks of foam on the sea's face, the school churning under it. */
function foam(): BuiltModule {
  const boxes: Box[] = FLECKS.map(([east, south, long, wide], nth) => ({
    low: [east - long / 2, south - wide / 2, -0.05],
    high: [east + long / 2, south + wide / 2, 0.08 + (nth % 3) * 0.04],
    material: 'bone',
  }));
  return boxModule('school-foam', boxes);
}

/** A leaping fish, silver, nose to the north: its body, its tail and its fin. */
function leaper(): BuiltModule {
  return boxModule('school-fish', [
    { low: [-0.11, -0.45, -0.12], high: [0.11, 0.35, 0.12], material: 'iron' },
    { low: [-0.03, 0.35, -0.2], high: [0.03, 0.6, 0.2], material: 'iron' },
    { low: [-0.02, -0.1, 0.12], high: [0.02, 0.15, 0.24], material: 'black' },
  ]);
}

/** A sea bird, white with dark wingtips, its wings spread, nose to the north. */
function bird(): BuiltModule {
  return boxModule('school-bird', [
    { low: [-0.08, -0.3, -0.07], high: [0.08, 0.25, 0.07], material: 'bone' },
    { low: [-0.75, -0.08, -0.02], high: [0.75, 0.1, 0.02], material: 'bone' },
    { low: [-1.0, -0.06, -0.02], high: [-0.75, 0.08, 0.02], material: 'black' },
    { low: [0.75, -0.06, -0.02], high: [1.0, 0.08, 0.02], material: 'black' },
  ]);
}

/** Every piece a school is drawn with. */
export function schoolModules(): BuiltModule[] {
  return [foam(), leaper(), bird()];
}
