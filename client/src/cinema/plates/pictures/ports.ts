// The two ports still standing that the Tithe does not hold against, on one sheet torn down its middle by hand, each
// as grand as the other. Sunspire, out past the sands: a ziggurat of five tiers over a walled town in the dunes, a
// golden dome on its crown and a needle spire from it some three hundred and forty metres into the dusk, the air over
// the sand trembling with the heat, a caravan on the near dune. Rimeholt, in the cold: a dark harbour, its sea wall
// across the mouth, and from the wall's two ends two great curved tusks of whalebone rising to meet some two hundred
// and fifty metres up, ships passing under them small as toys, the town white with snow behind, snow falling, the moon
// broken through behind the arch.
import { between, dryBrush, INK, type Ink2D, PARCHMENT, type Point, randomOf, spatter, wash } from '../inkKit.ts';
import { solid, strokes, within } from '../inkForm.ts';
import { paper } from '../inkPaper.ts';
import { box } from '../shapes.ts';
import type { PlateLayers } from './layers.ts';
import type { Panel } from './panels.ts';
import { rimeholt, rimeholtNear } from './rimeholt.ts';
import { sunspire, sunspireNear } from './sunspire.ts';

export function drawPorts(layers: PlateLayers, width: number, height: number, seed: number): void {
  const random = randomOf(seed);
  const unit = Math.min(width, height);
  paper(layers.far, width, height, random, { age: 0.7 });
  // The sheet under both pictures in a dark wash, the dusk and the night alike laid over it.
  wash(layers.far, box(-9, -9, width + 18, height + 18), [40, 32, 26], random, {
    alpha: 0.85,
    layers: 1,
    grains: 4,
    edge: 0,
  });
  // One sheet, torn down its middle by hand: Sunspire to the left of the tear, Rimeholt to the right, each picture
  // running to the sheet's edges and to the tear, the tear wandering and leaning as torn paper does.
  const tear: Point[] = [];
  let wander = 0;
  for (let step = 0; step <= 40; step++) {
    wander = wander * 0.7 + between(random, -1, 1) * unit * 0.012;
    tear.push([width * (0.515 - (step / 40) * 0.03) + wander, -9 + ((height + 18) * step) / 40]);
  }
  const leftSide: Point[] = [[-9, -9], ...tear, [-9, height + 9]];
  const rightSide: Point[] = [[width + 9, -9], ...tear, [width + 9, height + 9]];
  // Each picture set a little high on the sheet, so the caravan and the harbour stand above the reel's lower bar.
  const reach = width * 0.56;
  const panels: [Panel, Panel] = [
    [0, -height * 0.04, reach, height * 0.9],
    [width - reach, -height * 0.04, reach, height * 0.9],
  ];
  // Both pictures and their near ground on the one layer, so the tear stays the tear as the eye pans across it.
  const context: Ink2D = layers.middle;
  within(context, leftSide, () => {
    sunspire(context, panels[0], random, unit);
    sunspireNear(context, panels[0], random, unit);
  });
  within(context, rightSide, () => {
    rimeholt(context, panels[1], random, unit);
    rimeholtNear(context, panels[1], random, unit);
  });
  // The tear: Rimeholt's sheet laid over Sunspire's, its torn edge white with paper fibres, a shadow under it on
  // Sunspire's side and the ink bled into the fibres along it.
  const lip = tear.map(([x, y]): Point => [x - unit * between(random, 0.004, 0.012), y]);
  // The shadow laid in bands that follow the tear itself, each fainter than the one nearer it, so it falls the same
  // from the sheet's top to its foot however the tear leans.
  const band = unit * 0.0035;
  for (let step = 0; step < 10; step++)
    strokes(context, [tear.map(([x, y]): Point => [x - band * (step + 0.5), y])], band * 1.05, {
      colour: INK,
      alpha: 0.55 * (1 - step / 10),
      cap: 'butt',
    });
  solid(context, [...lip, ...[...tear].reverse()], PARCHMENT);
  const fibres: Point[][] = [];
  for (let fibre = 0; fibre < 140; fibre++) {
    const along = random() * (tear.length - 1);
    const [x, y] = tear[Math.floor(along)] ?? [width / 2, 0];
    const long = unit * between(random, 0.003, 0.012);
    const turn = Math.PI + between(random, -0.8, 0.8);
    fibres.push([
      [x - unit * 0.004, y],
      [x - unit * 0.004 + Math.cos(turn) * long, y + Math.sin(turn) * long],
    ]);
  }
  strokes(context, fibres, unit * 0.0012, { colour: PARCHMENT, alpha: 0.9, mode: 'source-over' });
  dryBrush(context, tear, unit * 0.006, random, { dryness: 0.4, pressure: () => 0.7, colour: INK });
  dryBrush(context, lip, unit * 0.003, random, { dryness: 0.6, pressure: () => 0.5, colour: [120, 100, 80] });
  spatter(layers.near, width, height, random, 9);
}
