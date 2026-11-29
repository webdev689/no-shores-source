// The two ports still standing that the Tithe does not hold against, side by side as two panels, each as grand as
// the other. Sunspire, out past the sands: a ziggurat of five tiers over a walled town in the dunes, a golden dome on
// its crown and a needle spire from it some three hundred and forty metres into the dusk, the air over the sand
// trembling with the heat, a caravan on the near dune. Rimeholt, in the cold: a dark harbour, its sea wall across the
// mouth, and from the wall's two ends two great curved tusks of whalebone rising to meet some two hundred and fifty
// metres up, ships passing under them small as toys, the town white with snow behind, snow falling, the moon broken
// through behind the arch.
import { dryBrush, INK, type Ink2D, type Point, randomOf, spatter, wash } from '../inkKit.ts';
import { within } from '../inkForm.ts';
import { paper } from '../inkPaper.ts';
import { box } from '../shapes.ts';
import type { PlateLayers } from './layers.ts';
import type { Panel } from './panels.ts';
import { rimeholt, rimeholtNear } from './rimeholt.ts';
import { sunspire, sunspireNear } from './sunspire.ts';

export function drawPorts(layers: PlateLayers, width: number, height: number, seed: number): void {
  let context: Ink2D = layers.far;
  const random = randomOf(seed);
  const unit = Math.min(width, height);
  paper(context, width, height, random, { age: 0.7 });
  // The sheet round the panels in a dark wash, so the two pictures stand out of it as windows.
  wash(context, box(-9, -9, width + 18, height + 18), [40, 32, 26], random, {
    alpha: 0.85,
    layers: 1,
    grains: 4,
    edge: 0,
  });
  const margin = unit * 0.06;
  const gutter = unit * 0.035;
  const panelWide = (width - margin * 2 - gutter) / 2;
  const panels: [Panel, Panel] = [
    [margin, margin, panelWide, height - margin * 2],
    [margin + panelWide + gutter, margin, panelWide, height - margin * 2],
  ];
  context = layers.middle;
  within(context, box(...panels[0]), () => sunspire(context, panels[0], random, unit));
  within(context, box(...panels[1]), () => rimeholt(context, panels[1], random, unit));
  context = layers.near;
  within(context, box(...panels[0]), () => sunspireNear(context, panels[0], random, unit));
  within(context, box(...panels[1]), () => rimeholtNear(context, panels[1], random, unit));
  for (const panel of panels) {
    const frame = box(...panel);
    dryBrush(context, [...frame, frame[0] as Point, frame[1] as Point], unit * 0.012, random, {
      dryness: 0.25,
      pressure: () => 0.9,
      colour: INK,
    });
  }
  spatter(context, width, height, random, 9);
}
