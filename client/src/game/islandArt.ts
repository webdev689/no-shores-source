// The island's tiles painted as the website's pictures are: pixels on the shared sheet (`art/`), dithered, each texel
// two of the screen's pixels across. A place's tile is its kind's emblem (`islandEmblems.ts`) drawn large and sunk into
// a dark ground in its tier's tone: light gathered behind the emblem, the ground darkening to its corners, motes
// scattered over it; the island's own tile is the island charted with its shoals, its harbour's lantern and the ship.
import { DARK } from '../art/landmarks.ts';
import { lantern, LIGHTS, sea } from '../art/light.ts';
import { box, dot, fade, glow, halo, line, makeSheet, patternOn, shape, type Sheet } from '../art/sheet.ts';
import type { Point2 } from '../overworld/ground.ts';
import { seeded } from '../seeded.ts';
import { BRASS, type Emblem, emblemOn, METALS } from './islandEmblems.ts';

/** A tile's scene: the island's own charted, by its id (its seed); or a place's emblem on the ground of its tier, 0
 *  Normal to 2 Abyss, null for none, its motes seeded by the place's id. */
export type Scene =
  | {
      readonly kind: 'island';
      readonly id: string;
      /** Its coast, its harbour and where the ship lies. */
      readonly chart?: { readonly outline: readonly Point2[]; readonly harbour: Point2 | null; readonly ship: Point2 };
    }
  | { readonly kind: 'emblem'; readonly id: string; readonly emblem: Emblem; readonly tier: number | null };

/** Screen pixels across each texel of a scene. */
export const TEXEL = 2;
/** Each tier's ground, from its corners in to the light behind the emblem: its edge, its deep, its body, its light and
 *  its glow (steel for Normal, gold for Elite, violet for Abyss, as the frames' tones), and the ground of a place of
 *  no tier, in bronze. */
type Ground = readonly [string, string, string, string, string];
const GROUNDS: readonly Ground[] = [
  ['#040509', '#0a0e15', '#131a25', '#22304a', '#4a6488'],
  ['#080502', '#140c03', '#261806', '#4a300a', '#a8741a'],
  ['#060409', '#100b1a', '#1b122c', '#32204f', '#6a4ca0'],
];
const BRASS_GROUND: Ground = ['#060504', '#100d0a', '#1a1612', '#2e261e', '#5e5040'];

/** A place's id as a seed. */
function seedOf(id: string): number {
  let state = 2_166_136_261;
  for (const code of id) state = Math.imul(state ^ (code.codePointAt(0) ?? 0), 16_777_619);
  return state >>> 0;
}

/** The square of how far the point (`x`, `y`) lies from the leg from (`fromX`, `fromY`) to (`toX`, `toY`). */
function offLegSquared(x: number, y: number, fromX: number, fromY: number, toX: number, toY: number): number {
  const alongX = toX - fromX;
  const alongY = toY - fromY;
  const length = alongX * alongX + alongY * alongY;
  const share = length > 0 ? Math.max(0, Math.min(1, ((x - fromX) * alongX + (y - fromY) * alongY) / length)) : 0;
  const apartX = x - fromX - share * alongX;
  const apartY = y - fromY - share * alongY;
  return apartX * apartX + apartY * apartY;
}

/** The cells a bucket of the coast's legs spans, so a cell measures only the legs near it. */
const BUCKET = 8;

/** How far each cell of a `width` by `height` sheet lies from the nearest leg of the closed `coast`: each leg kept in
 *  the buckets it passes (four numbers a leg), and each cell searching the rings of buckets round its own, until no
 *  farther ring could hold a nearer leg. The same distance as measuring every leg, a few legs a cell. */
export function offCoast(coast: readonly Point2[], width: number, height: number): Float64Array {
  const [columns, rows] = [Math.ceil(width / BUCKET), Math.ceil(height / BUCKET)];
  const buckets: number[][] = Array.from({ length: columns * rows }, () => []);
  const bucketOf = (value: number, most: number) => Math.max(0, Math.min(most - 1, Math.floor(value / BUCKET)));
  coast.forEach((from, place) => {
    const to = coast[(place + 1) % coast.length] ?? from;
    const [left, right] = [bucketOf(Math.min(from[0], to[0]), columns), bucketOf(Math.max(from[0], to[0]), columns)];
    const [top, bottom] = [bucketOf(Math.min(from[1], to[1]), rows), bucketOf(Math.max(from[1], to[1]), rows)];
    for (let row = top; row <= bottom; row++)
      for (let column = left; column <= right; column++)
        buckets[row * columns + column]?.push(from[0], from[1], to[0], to[1]);
  });
  const field = new Float64Array(width * height);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const [home, homeRow] = [bucketOf(x, columns), bucketOf(y, rows)];
      let nearest = Number.POSITIVE_INFINITY;
      // Kept squared while searching, its root taken once.
      const measure = (column: number, row: number) => {
        if (row < 0 || column < 0 || row >= rows || column >= columns) return;
        const legs = buckets[row * columns + column] ?? [];
        for (let leg = 0; leg < legs.length; leg += 4)
          nearest = Math.min(
            nearest,
            offLegSquared(x, y, legs[leg] ?? 0, legs[leg + 1] ?? 0, legs[leg + 2] ?? 0, legs[leg + 3] ?? 0),
          );
      };
      // A bucket `ring` rings out lies at least `ring - 1` buckets away: only each ring's edge is measured.
      const beyond = (ring: number) => ring === 0 || nearest > ((ring - 1) * BUCKET) ** 2;
      for (let ring = 0; ring <= Math.max(columns, rows) && beyond(ring); ring++) {
        for (let column = home - ring; column <= home + ring; column++) {
          measure(column, homeRow - ring);
          if (ring > 0) measure(column, homeRow + ring);
        }
        for (let row = homeRow - ring + 1; row <= homeRow + ring - 1; row++) {
          measure(home - ring, row);
          measure(home + ring, row);
        }
      }
      field[y * width + x] = Math.sqrt(nearest);
    }
  return field;
}

/** The island charted at night: its coast filled as land, shoals dithered round it, its crest lit from the north-west,
 *  its harbour's lantern and the ship. */
function island(sheet: Sheet, random: () => number, chart: Extract<Scene, { kind: 'island' }>['chart']): void {
  const { width, height } = sheet;
  const light = LIGHTS.night;
  sea(sheet, random, light, 0);
  if (!chart || chart.outline.length < 3) return;
  const eastings = chart.outline.map((point) => point[0]);
  const southings = chart.outline.map((point) => point[1]);
  const [left, top, right, bottom] = [
    Math.min(...eastings),
    Math.min(...southings),
    Math.max(...eastings),
    Math.max(...southings),
  ];
  // The island laid in the tile's upper part, clear of the words at its foot.
  const room = { across: width * 0.84, down: height * 0.56 };
  const scale = Math.min(room.across / Math.max(1, right - left), room.down / Math.max(1, bottom - top));
  const [offsetX, offsetY] = [
    (width - (right - left) * scale) / 2,
    height * 0.08 + (room.down - (bottom - top) * scale) / 2,
  ];
  const onChart = ([x, y]: Point2): Point2 => [offsetX + (x - left) * scale, offsetY + (y - top) * scale];
  const coast = chart.outline.map(onChart);
  const field = offCoast(coast, width, height);
  const off = (x: number, y: number): number => field[y * width + x] ?? Number.POSITIVE_INFINITY;
  for (let row = 0; row < height; row++)
    for (let column = 0; column < width; column++) {
      const away = off(column, row);
      if (away < 7)
        dot(
          sheet,
          column,
          row,
          patternOn(column, row, 1 - away / 7)
            ? away < 3
              ? '#3a5a7a'
              : '#2a4262'
            : (sheet.cells[row * width + column] ?? ''),
        );
    }
  // The land rising inland in bands, dithered one into the next, a contour every few cells and its rock at the coast.
  const LAND = ['#1a2a24', '#22362a', '#2e4430', '#3e5236', '#56603e'];
  shape(sheet, coast, '#000001');
  for (let row = 0; row < height; row++)
    for (let column = 0; column < width; column++) {
      if (sheet.cells[row * width + column] !== '#000001') continue;
      const inland = off(column, row) / 3.5;
      const band = Math.min(LAND.length - 2, Math.floor(inland));
      dot(sheet, column, row, (patternOn(column, row, inland - band) ? LAND[band + 1] : LAND[band]) ?? '');
      if (Math.abs(inland - Math.round(inland)) < 0.12 && inland > 0.6 && (column + row) % 2 === 0)
        dot(sheet, column, row, '#5a6a4a');
      if (inland < 0.4 && (column + row) % 2 === 0) dot(sheet, column, row, '#6a7a8a');
    }
  coast.forEach((point, place) => {
    const next = coast[(place + 1) % coast.length] ?? point;
    line(sheet, point[0], point[1], next[0], next[1], '#5a6a8a');
  });
  if (chart.harbour) lantern(sheet, Math.round(onChart(chart.harbour)[0]), Math.round(onChart(chart.harbour)[1]), 8);
  const [shipX, shipY] = onChart(chart.ship).map(Math.round) as unknown as Point2;
  glow(sheet, shipX, shipY, 5, '#c8d0dc', 0.5);
  box(sheet, shipX - 1, shipY, 3, 1, '#efe8d6');
  dot(sheet, shipX, shipY - 1, '#efe8d6');
}

/** Rings engraved round the emblem: a dotted inner one, an outer one ticked every ten degrees (longer every thirty),
 *  and a diamond at each quarter. */
function rings(sheet: Sheet, [x, y]: Point2, reach: number, ground: Ground): void {
  for (let step = 0; step < 720; step++) {
    const bearing = (step / 720) * 2 * Math.PI;
    const [across, down] = [Math.cos(bearing), Math.sin(bearing)];
    if (step % 4 === 0) dot(sheet, x + across * reach * 0.9, y + down * reach * 0.9, ground[4]);
    // The outer ring cut as a groove, its lip catching the light a texel outside it.
    dot(sheet, x + across * reach, y + down * reach, ground[0]);
    const [lipX, lipY] = [x + across * (reach + 1), y + down * (reach + 1)];
    if (patternOn(Math.round(lipX), Math.round(lipY), 0.5)) dot(sheet, lipX, lipY, ground[3]);
    if (step % 20 === 0) {
      const long = step % 60 === 0 ? 4 : 2;
      for (let out = 1; out <= long; out++) dot(sheet, x + across * (reach + out), y + down * (reach + out), ground[3]);
    }
  }
  for (const [across, down] of [
    [0, -1],
    [1, 0],
    [0, 1],
    [-1, 0],
  ] as const) {
    const [middleX, middleY] = [x + across * (reach + 3), y + down * (reach + 3)];
    shape(
      sheet,
      [
        [middleX, middleY - 3],
        [middleX + 3, middleY],
        [middleX, middleY + 3],
        [middleX - 3, middleY],
      ],
      ground[4],
    );
  }
}

/** Motes scattered over the ground, a few glinting. */
function motes(sheet: Sheet, random: () => number, ground: Ground): void {
  const { width, height } = sheet;
  for (let mote = 0; mote < Math.round((width * height) / 520); mote++) {
    const [x, y] = [Math.floor(random() * width), Math.floor(random() * height * 0.8)];
    dot(sheet, x, y, ground[4]);
    if (random() < 0.2)
      for (const [across, down] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ] as const)
        dot(sheet, x + across, y + down, ground[3]);
  }
}

/** A place's emblem sunk into its tier's ground: the ground fading darker to its foot and its corners, light gathered
 *  behind the emblem, rings engraved round it and its motes, and the emblem drawn large a little above the middle. */
function emblemTile(sheet: Sheet, scene: Extract<Scene, { kind: 'emblem' }>): void {
  const { width, height } = sheet;
  const ground = (scene.tier === null ? undefined : GROUNDS[scene.tier]) ?? BRASS_GROUND;
  const random = seeded(seedOf(`emblem:${scene.id}`));
  fade(sheet, 0, height, [ground[2], ground[1], ground[1], ground[0]]);
  const side = Math.round(height * 0.82);
  const middle: Point2 = [width / 2, height * 0.49];
  halo(sheet, Math.round(middle[0]), Math.round(middle[1]), Math.round(height * 0.62), [
    ground[1],
    ground[2],
    ground[3],
  ]);
  rings(sheet, middle, side * 0.48, ground);
  motes(sheet, random, ground);
  // The corners darken, dithered, an oval clear of the middle.
  for (let row = 0; row < height; row++)
    for (let column = 0; column < width; column++) {
      const away = Math.hypot((column - width / 2) / (width / 2), (row - height / 2) / (height / 2));
      if (patternOn(column, row, (away - 0.85) * 1.6)) dot(sheet, column, row, ground[0]);
    }
  emblemOn(sheet, scene.emblem, (scene.tier === null ? undefined : METALS[scene.tier]) ?? BRASS, middle, side);
}

/** Darkens the scene's foot where its words are laid, dithered from 60% of its height to solid at 95%, so they read
 *  over any scene. */
function foot(sheet: Sheet): void {
  const { width, height } = sheet;
  const [from, dark] = [Math.round(height * 0.6), Math.round(height * 0.95)];
  for (let row = from; row < height; row++)
    for (let column = 0; column < width; column++)
      if (patternOn(column, row, Math.min(1, (row - from) / (dark - from)) ** 0.8)) dot(sheet, column, row, DARK);
}

/** Paints `scene` on a sheet `width` by `height` texels. */
export function sceneSheet(scene: Scene, width: number, height: number): Sheet {
  const sheet = makeSheet(width, height);
  if (scene.kind === 'emblem') emblemTile(sheet, scene);
  else island(sheet, seeded(seedOf(`island:${scene.id}`)), scene.chart);
  foot(sheet);
  return sheet;
}
