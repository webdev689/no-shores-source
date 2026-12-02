// The sea's islands as the scene draws them: their modules on their ground tiles (`gameIsles`, in a file of its own,
// since the islands' manifest is read by the page's bundler alone), their land's own plants (`isleNature.ts`), the
// Grey Tithe's flags (`isleFlags.ts`) and the storehouses' beacons far off at night (`isleBeacons.ts`).
import { IslesNature } from './isleNature.ts';
import { gameIsles } from './isleTiles.ts';
import type { Drawer } from './scene.ts';
import { flagsOf, type IsleFlag, IsleFlags } from './isleFlags.ts';
import { beaconsOf, IsleBeacons } from '../islands/isleBeacons.ts';
import type { GlowPoint } from '../sky/glowPoints.ts';

/** The sea's islands as drawn: their modules (`IslesView`) and their land's own plants, as one drawer of the scene. */
export function islesDrawing(gpu: ConstructorParameters<typeof IslesNature>[0]) {
  const view = gameIsles(gpu);
  const nature = new IslesNature(gpu);
  // The Grey Tithe's flags over the islands shown, laid again as those change, the drawer made once one flies.
  let flags: IsleFlags | null = null;
  let flown = { revision: -1, flags: [] as IsleFlag[], beacons: [] as GlowPoint[] };
  // The storehouses' beacons far off at night, as far ships' lanterns are drawn.
  const beacons = new IsleBeacons(gpu);
  const fly = (
    pass: GPURenderPassEncoder,
    fromEye: Float32Array,
    eye: readonly [number, number, number],
    time: number,
  ) => {
    if (flown.revision !== view.revision) {
      const shown = view.shown();
      flown = { revision: view.revision, flags: flagsOf(shown), beacons: beaconsOf(shown) };
    }
    beacons.light(flown.beacons, eye);
    if (flown.flags.length === 0) return;
    flags ??= new IsleFlags(gpu);
    flags.show(flown.flags);
    flags.drawInto(pass, fromEye, eye, time);
  };
  const drawer: Drawer = {
    castInto: (pass, fromEye, shot, time, shadow) => {
      view.castInto(pass, fromEye, shot, time, shadow);
      nature.castInto(pass, fromEye, shot, time, shadow);
    },
    drawInto: (pass, fromEye, shot, time, shadow) => {
      view.drawInto(pass, fromEye, shot, time, shadow);
      nature.drawInto(pass, fromEye, shot, time, shadow);
      fly(pass, fromEye, shot.eye, time);
    },
    overWater: (encoder, target, fromEye, depth) => beacons.overWater(encoder, target, fromEye, depth),
  };
  return { view, nature, drawer };
}
