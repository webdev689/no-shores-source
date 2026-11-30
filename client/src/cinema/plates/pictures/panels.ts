// The parts the two port panels share: a panel's place on the plate, and a sky over it heavy at its top with banks
// of cloud lit by the panel's one light.
import { between, type Colour, darker, type Ink2D, type Point, type Random, wash } from '../inkKit.ts';
import { lightPool, solid } from '../inkForm.ts';
import { box } from '../shapes.ts';
import { cloudBank } from './scenery.ts';

/** A panel: left, top, width, height. */
export type Panel = readonly [number, number, number, number];

/** A sky over a panel down to `horizon`: `colour` deepening up to near black, `glow` at `light`. */
export function panelSky(
  context: Ink2D,
  panel: Panel,
  horizon: number,
  colour: Colour,
  light: Point,
  glow: Colour,
  random: Random,
) {
  const [left, top, wide] = panel;
  const sky = box(left - 9, top - 9, wide + 18, horizon - top + 9);
  solid(context, sky, darker(colour, 0.2));
  wash(context, sky, [24, 22, 26], random, {
    alpha: 0.95,
    layers: 1,
    grains: 2,
    edge: 0,
    fade: [
      [0, top],
      [0, horizon],
    ],
  });
  lightPool(context, light, wide * 0.7, glow, 0.85, 0.5);
  for (let bank = 0; bank < 9; bank++) {
    const y = top + (horizon - top) * between(random, 0.12, 0.85);
    const x = left + wide * between(random, -0.25, 0.9);
    cloudBank(
      context,
      [x, y],
      wide * between(random, 0.25, 0.5),
      (horizon - top) * between(random, 0.04, 0.1),
      [44, 38, 40],
      light,
      glow,
      random,
    );
  }
}
