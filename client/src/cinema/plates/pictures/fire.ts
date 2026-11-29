// Fire and smoke as the plates draw them: tongues of flame laid as light in layered brush strokes running up their
// flow, dull red outside and pale at their hearts, licking up and tearing off, their smoke rising from them; and smoke
// rolling up in billows, hatched round its curves, lit from below.
import { between, type Colour, css, INK, type Ink2D, type Point, type Random, wash } from '../inkKit.ts';
import { drawnSize, ellipseArc, fillWithin, follow, lightPool, strokes } from '../inkForm.ts';

export const FIRE: Colour = [196, 84, 34];
export const FLAME: Colour = [236, 172, 88];

/** Fire: tongues licking up from `base`, `wide` across and `tall`, dull red outside and pale gold at their hearts,
 *  laid as light over the ink, with the glow they throw round them. */
/** Fire: tongues licking up from `base`, `wide` across and `tall`, each laid in layers of brush strokes that run up
 *  its flow, from the long dull reds of its edge to the short pale strokes of its heart, never a filled shape; the
 *  ink licking its shadowed edge, wisps torn off above it, the glow it throws round it, and its smoke rising from its
 *  tips, lit from below. */
export function flames(context: Ink2D, base: Point, wide: number, tall: number, random: Random, smoky = true): void {
  lightPool(context, [base[0], base[1] - tall * 0.35], Math.max(wide, tall) * 1.6, FIRE, 0.36);
  lightPool(context, [base[0], base[1] - tall * 0.2], Math.max(wide, tall) * 0.55, FLAME, 0.28);
  const tongues = 5 + Math.floor(random() * 4);
  const pen = Math.max(0.5, wide * 0.018);
  // Each layer: how far up it reaches, how wide it lies, its colour, its strength.
  const layers: [number, number, Colour, number][] = [
    [1, 1, [150, 46, 22], 0.5],
    [0.82, 0.78, [206, 96, 40], 0.62],
    [0.62, 0.52, FLAME, 0.75],
    [0.38, 0.28, [255, 234, 186], 0.85],
  ];
  const tips: Point[] = [];
  const inked: Point[][] = [];
  // Nothing licks far past the sheet's top: a tongue reaches at most a little over it.
  const [sheetWide, sheetHigh] = drawnSize(context);
  const ceiling = base[1] + sheetHigh * 0.1;
  for (let tongue = 0; tongue < tongues; tongue++) {
    const share = (tongue + 0.5) / tongues;
    const root: Point = [base[0] + (share - 0.5) * wide * 0.9, base[1] + between(random, 0, 0.05) * tall];
    const high = Math.min(ceiling / 1.45, tall * between(random, 0.45, 1) * (1 - Math.abs(share - 0.5) * 0.9));
    const sway = between(random, -0.35, 0.35);
    const phase = random() * 6;
    const half = (wide / tongues) * 0.9;
    // The tongue's flow: its spine, and a line offset across it by `across` (-1 one edge, 1 the other), narrowing up.
    const flow = (reach: number, across: number, from: number): Point[] =>
      Array.from({ length: 12 }, (_none, step): Point => {
        const along = from + (1 - from) * (step / 11);
        const up = along * reach;
        const narrow = Math.pow(1 - along, 0.8) * (1 + Math.sin(along * Math.PI) * 0.35);
        const bend = Math.sin(phase + up / (high * 0.32)) * high * 0.09 + sway * up;
        return [root[0] + bend + across * half * narrow, root[1] - up];
      });
    // Laid from the broad dull foot to the pale heart, each layer's strokes shorter, nearer the spine and brighter.
    for (const [nth, [reach, thick, colour, alpha]] of layers.entries()) {
      const count = Math.max(3, Math.round((half * thick * 2) / (pen * 1.7)));
      const lines = Array.from({ length: count }, (_none, line) => {
        const across = ((line + between(random, 0.2, 0.8)) / count) * 2 - 1;
        const long = high * reach * between(random, 0.7, 1.05) * (1 - Math.abs(across) * 0.4);
        return flow(long, across * thick, between(random, 0, 0.18));
      });
      strokes(context, lines, pen * (1.5 - nth * 0.22), { colour, alpha, mode: 'screen' });
    }
    // The ink licking up its shadowed edge, broken, as a brush catches the fire's form.
    const edge = flow(high * 0.9, sway > 0 ? -1 : 1, 0.25);
    for (let start = 0; start < edge.length - 2; start += 3 + Math.floor(random() * 3))
      if (random() < 0.7) inked.push(edge.slice(start, start + 3));
    // A wisp torn off above it, apart from the tongue.
    if (random() < 0.6) {
      const wisp = flow(high * 1.45, between(random, -0.3, 0.3), 0.78);
      strokes(context, [wisp], pen * 1.4, { colour: [206, 96, 40], alpha: 0.55, mode: 'screen' });
      strokes(context, [wisp.slice(2, 8)], pen * 0.7, { colour: FLAME, alpha: 0.6, mode: 'screen' });
    }
    tips.push(flow(high, 0, 0).at(-1) ?? root);
  }
  strokes(context, inked, pen * 0.8, { colour: [52, 18, 10], alpha: 0.45 });
  if (!smoky) return;
  // Its smoke, rising from over the tallest tips in soft billows, widening and thinning as it climbs and drifting one
  // way, dark over the glow, each billow's curve hatched and its underside lit dull red where the fire is under it.
  const drift = between(random, -0.6, 0.6);
  const crown = tips.reduce((top, tip) => (tip[1] < top[1] ? tip : top), base);
  const curves: Point[][] = [];
  const litUnder: Point[][] = [];
  for (let puff = 0; puff < 6; puff++) {
    const radius = Math.max(wide * 0.3, tall * 0.25) * (0.7 + puff * 0.45) * between(random, 0.85, 1.15);
    const spot: Point = [
      crown[0] + drift * tall * 0.5 * puff + between(random, -0.2, 0.2) * radius,
      crown[1] - tall * 0.25 - puff * radius * 0.9,
    ];
    // Smoke rising past the sheet's top is out of the picture.
    if (spot[1] < radius * 0.5) break;
    context.save();
    context.globalCompositeOperation = 'multiply';
    const billow = context.createRadialGradient(spot[0], spot[1], radius * 0.1, spot[0], spot[1], radius);
    billow.addColorStop(0, css([44, 36, 34], 0.42 * (1 - puff / 7)));
    billow.addColorStop(1, css([44, 36, 34], 0));
    context.fillStyle = billow;
    fillWithin(
      context,
      [spot[0] - radius, spot[1] - radius, spot[0] + radius, spot[1] + radius],
      [0, 0, sheetWide, sheetHigh],
    );
    context.restore();
    // A broken arc or two round its shadowed side, each of its own reach and length.
    for (let ring = 0; ring < 2; ring++) {
      const start = Math.PI * between(random, 0.95, 1.5);
      const reach = radius * between(random, 0.45, 0.85);
      curves.push(ellipseArc(spot, reach, reach * 0.75, start, start + Math.PI * between(random, 0.12, 0.3), 5));
    }
    if (puff < 2) litUnder.push(ellipseArc(spot, radius * 0.75, radius * 0.5, Math.PI * 0.15, Math.PI * 0.85, 10));
  }
  strokes(context, curves, pen * 0.6, { colour: INK, alpha: 0.2 });
  strokes(context, litUnder, pen * 2.2, { colour: [170, 70, 32], alpha: 0.35, mode: 'screen' });
}

/** Smoke in billows from `base`, rising `tall` and drifting `drift` across: each puff a round mass of dark wash,
 *  hatched round its curve, lit dull red underneath where the fire is under it. */
export function smoke(context: Ink2D, base: Point, wide: number, tall: number, drift: number, random: Random): void {
  const puffs = Math.max(6, Math.round(tall / (wide * 0.35)));
  for (let puff = puffs - 1; puff >= 0; puff--) {
    const share = puff / puffs;
    const radius = wide * (0.35 + share * 0.9) * between(random, 0.8, 1.2);
    const spot: Point = [
      base[0] + drift * share ** 1.4 + between(random, -0.3, 0.3) * radius,
      Math.max(radius * 0.6, base[1] - tall * share),
    ];
    const rim = ellipseArc(spot, radius, radius * 0.78, 0, Math.PI * 2, 28).map(([x, y], index): Point => {
      const bump = 1 + 0.12 * Math.sin(index * 1.7 + puff);
      return [spot[0] + (x - spot[0]) * bump, spot[1] + (y - spot[1]) * bump];
    });
    wash(context, rim, [92, 76, 68], random, { alpha: 0.85 - share * 0.3, layers: 2, grains: 2, edge: 0.7 });
    // Its round hatched in arcs, the lower half lit by what burns under it.
    const arcs: Point[][] = [];
    // A few broken arcs round the billow's shadowed side, each starting and ending somewhere of its own.
    for (let ring = 0; ring < 2; ring++) {
      const start = Math.PI * between(random, 1.0, 1.4);
      const reach = radius * between(random, 0.6, 0.95);
      arcs.push(
        ellipseArc(
          [spot[0] + between(random, -0.1, 0.1) * radius, spot[1]],
          reach,
          reach * 0.78,
          start,
          start + Math.PI * between(random, 0.3, 0.6),
          8,
        ),
      );
    }
    follow(context, arcs, random, {
      width: Math.max(0.6, radius * 0.015),
      colour: INK,
      alpha: 0.35,
      density: () => 0.6,
    });
    if (share < 0.55) {
      const under = ellipseArc(spot, radius * 0.95, radius * 0.6, Math.PI * 0.1, Math.PI * 0.9, 12);
      strokes(context, [under], Math.max(1, radius * 0.25), {
        colour: [170, 74, 34],
        alpha: 0.55 * (1 - share),
        mode: 'screen',
      });
      strokes(context, [under.slice(3, 10)], Math.max(1, radius * 0.08), {
        colour: [230, 140, 70],
        alpha: 0.5 * (1 - share),
        mode: 'screen',
      });
    }
  }
}
