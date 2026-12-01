// A boss's ring as it is drawn, after DFO's Ghostfence at a quarter of its size: a
// pylon every 12 m round the ring, each a sunk plinth and its cap, an eight-sided shaft banded at its middle, a flaring
// collar and four horns curling in over an orb of ghost-light; between them a pale green curtain on the ring's own
// line, strands of light climbing it, and a halo round each orb. The pylons are props of a module made here; the
// curtain and the halos are see-through marks. Both rise out of the ground with the ring and sink with it.
import type { EventProp } from '../city/eventProps.ts';
import { Built, packBuilt, type Point, unit } from './builtModule.ts';
import type { Coded } from './codedModules.ts';

/** A ring as the room sends it: its middle's x and y and its radius, metres. */
export type Ring = readonly [number, number, number];

/** The module a ring's pylons are drawn as, made here rather than baked. */
export const PYLON_MODULE = 'ring-pylon';

/** DFO's pylon a quarter of its size, metres over its foot: the plinth's half-widths at its foot and top, its top, its
 *  cap's half-width and rise; the shaft's foot, top and radii, its band and the collar; the horns' base, bend and tip
 *  (out from the middle, up) and thickness; the orb. The curtain stands from its foot to under the collars. */
export const PYLON = {
  sink: 0.75,
  plinth: [0.6, 0.525],
  plinthTop: 0.4,
  cap: [0.575, 0.125],
  shaft: { from: 0.525, to: 5, radii: [0.3125, 0.2], sides: 8 },
  band: { at: 2.75, half: 0.1, radius: 0.2875 },
  collar: { to: 5.35, radius: 0.4, rim: 0.15 },
  horns: { base: 0.3, bend: [0.4, 6.3], tip: [0.075, 7.15], thick: [0.0875, 0.05] },
  orb: { at: 6.2, radius: 0.3125 },
  curtain: 5,
} as const;

/** How far apart the pylons stand round the ring, how far outside its line (a plinth's half-width, so a body held at
 *  the wall stands clear of the stone), and how long the ring takes to rise or sink, seconds. */
export const SPACING_M = 12;
export const OUTSIDE_M = PYLON.plinth[0];
export const RISE_S = 1.5;

/** The ghost-light's colour, the curtain's strongest, a halo's and its radius; the curtain's columns along the ring and
 *  its rows. */
const GHOST = [0.5, 1, 0.82] as const;
const CURTAIN_ALPHA = 0.6;
const HALO_ALPHA = 0.9;
const HALO_M = 0.8;
const COLUMN_M = 2;
const ROWS = 5;

/** The pylon's corners and triangles, in the frame of its foot: x and y across, z up. */
export function pylonShape(): Built {
  const built = new Built();
  const { plinth, cap, shaft, band, collar, horns, orb } = PYLON;
  const square = Math.SQRT2;
  built.frustum('basalt', 4, [plinth[0] * square, plinth[1] * square], [-PYLON.sink, PYLON.plinthTop]);
  built.frustum('basalt', 4, [cap[0] * square, cap[0] * square], [PYLON.plinthTop, PYLON.plinthTop + cap[1]], true);
  built.frustum('basalt', shaft.sides, shaft.radii, [shaft.from, shaft.to]);
  built.frustum('basalt', shaft.sides, [band.radius, band.radius], [band.at - band.half, band.at + band.half], true);
  built.frustum('basalt', shaft.sides, [shaft.radii[1], collar.radius], [shaft.to, collar.to]);
  built.frustum(
    'basalt',
    shaft.sides,
    [collar.radius, collar.radius * 0.94],
    [collar.to, collar.to + collar.rim],
    true,
  );
  const foot = collar.to + collar.rim;
  for (const [east, south] of [
    [1, 1],
    [-1, 1],
    [-1, -1],
    [1, -1],
  ] as const) {
    const out = (reach: number, up: number): Point => [(east * reach) / square, (south * reach) / square, up];
    built.run('basalt', out(horns.base, foot), out(horns.bend[0], horns.bend[1]), horns.thick[0], horns.thick[1]);
    built.run('basalt', out(horns.bend[0], horns.bend[1]), out(horns.tip[0], horns.tip[1]), horns.thick[1], 0.01);
  }
  built.ball('ghostlight', [0, 0, orb.at], orb.radius);
  return built;
}

/** The pylon packed as the props' drawer takes a module (eventPropsPack.ts), and its size across, along and up. */
export function pylonModule(): Coded {
  const width = PYLON.plinth[0] * 2;
  return packBuilt(pylonShape(), [width, width, PYLON.horns.tip[1]]);
}

/** How many pylons stand round a ring of `radius`, and how many columns its curtain is drawn in. */
export const pylonsRound = (radius: number): number => Math.max(3, Math.round((2 * Math.PI * radius) / SPACING_M));
const columnsRound = (radius: number): number => Math.max(8, Math.round((2 * Math.PI * radius) / COLUMN_M));

/** The point `share` of the way round a circle of `radius` about (x, y), clockwise from north. */
const onRing = (x: number, y: number, radius: number, share: number): [number, number] => [
  x + radius * Math.sin(share * 2 * Math.PI),
  y - radius * Math.cos(share * 2 * Math.PI),
];

/** The ground's height under each column of a ring's curtain, on its line, and under each pylon. */
export type RingGround = { readonly curtain: Float64Array; readonly pylons: Float64Array };

/** The ground under a ring, read from `floor` once rather than each frame. */
export function ringGround([x, y, radius]: Ring, floor: (x: number, y: number) => number): RingGround {
  const read = (count: number, out: number) =>
    Float64Array.from({ length: count }, (unused, nth) => floor(...onRing(x, y, out, nth / count)));
  return { curtain: read(columnsRound(radius), radius), pylons: read(pylonsRound(radius), radius + OUTSIDE_M) };
}

/** A ring's pylons as props, `rise` of the way out of the ground, each on the ground under it, turned to face out. */
export function ringPylons([x, y, radius]: Ring, rise: number, ground: RingGround): EventProp[] {
  const count = ground.pylons.length;
  return Array.from({ length: count }, (unused, nth) => {
    const [east, south] = onRing(x, y, radius + OUTSIDE_M, nth / count);
    const foot: Point = [east, south, ground.pylons[nth] ?? 0];
    return { module: PYLON_MODULE, at: foot, turn: (nth / count) * 2 * Math.PI, scale: 1, rise, lid: 0, glow: 1 };
  });
}

const smooth = (low: number, high: number, value: number): number => {
  const share = Math.min(1, Math.max(0, (value - low) / (high - low)));
  return share * share * (3 - 2 * share);
};

/** The curtain's light at a point `along` metres round it and `up` of its height, at `seconds`: full from near its
 *  foot to near its top and gone at both, never under about a third of its strongest so it is seen as a wall face on,
 *  in strands climbing it (DFO's `curtainOf`, its flow drawn on the page). */
export function curtainLight(along: number, up: number, seconds: number): number {
  const body = smooth(0, 0.15, up) * (1 - smooth(0.8, 1, up));
  const climb = up * 2.4 - seconds * 0.64;
  const flow = 0.5 + 0.25 * Math.sin(along * 0.24 + climb * 6) + 0.25 * Math.sin(along * 0.13 - climb * 3.1 + 1.3);
  const strands = 0.5 + 0.5 * Math.sin(along * 0.8 + flow * 6);
  return body * (0.45 + 0.55 * smooth(0.3, 0.8, flow)) * (0.7 + 0.3 * strands);
}

/** Lays a ring's curtain and its orbs' halos into `out` as see-through marks (seven numbers a corner: x, y, z, red,
 *  green, blue and alpha), `rise` of the way up, on the ground under it, the halos turned to face `eye`. */
export function ringMarks(
  out: number[],
  [x, y, radius]: Ring,
  rise: number,
  seconds: number,
  eye: Point,
  ground: RingGround,
): void {
  if (rise <= 0) return;
  const columns = ground.curtain.length;
  const height = PYLON.curtain * rise;
  // Each corner's light once, column by column from its foot, before the triangles take each corner twice or more.
  const light = new Float64Array(columns * (ROWS + 1));
  for (let column = 0; column < columns; column++)
    for (let row = 0; row <= ROWS; row++)
      light[column * (ROWS + 1) + row] =
        curtainLight((column / columns) * 2 * Math.PI * radius, row / ROWS, seconds) * CURTAIN_ALPHA * rise;
  const corner = (column: number, row: number) => {
    const [east, south] = onRing(x, y, radius, column / columns);
    const wrapped = column % columns;
    const foot = (ground.curtain[wrapped] ?? 0) + (row / ROWS) * height;
    out.push(east, south, foot, GHOST[0], GHOST[1], GHOST[2], light[wrapped * (ROWS + 1) + row] ?? 0);
  };
  for (let column = 0; column < columns; column++)
    for (let row = 0; row < ROWS; row++) {
      corner(column, row);
      corner(column + 1, row);
      corner(column + 1, row + 1);
      corner(column, row);
      corner(column + 1, row + 1);
      corner(column, row + 1);
    }
  const count = ground.pylons.length;
  for (let nth = 0; nth < count; nth++) {
    const [east, south] = onRing(x, y, radius + OUTSIDE_M, nth / count);
    const centre: Point = [east, south, (ground.pylons[nth] ?? 0) + PYLON.orb.at - (1 - rise) * PYLON.horns.tip[1]];
    halo(out, centre, eye, HALO_ALPHA * rise);
  }
}

/** A halo round an orb at `centre`: a disc facing `eye`, brightest at its middle and gone at its rim. */
function halo(out: number[], centre: Point, eye: Point, alpha: number): void {
  const toward = unit([eye[0] - centre[0], eye[1] - centre[1], 0]);
  const across = [-(toward[1] ?? 0), toward[0] ?? 0, 0];
  const rim = (nth: number) => {
    const turn = (nth / 10) * 2 * Math.PI;
    const [side, up] = [Math.cos(turn) * HALO_M, Math.sin(turn) * HALO_M];
    return [centre[0] + (across[0] ?? 0) * side, centre[1] + (across[1] ?? 0) * side, centre[2] + up, ...GHOST, 0];
  };
  for (let nth = 0; nth < 10; nth++) out.push(...centre, ...GHOST, alpha, ...rim(nth), ...rim(nth + 1));
}
