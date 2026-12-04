// What a Chasm shows on its floor far under its stones (crates/dungeon/src/vista.rs), drawn only: a lake, dark still
// water held in by a rock shore along the walls, boulders on the shore and crystals or fungus glowing among them; or
// a buried city, kerbed streets between its ruined buildings in its dressed stone, each house gabled with its doorway
// and its dark windows and a few lit, a tower crenellated, a dome on its drum, and colonnades of broken columns.
import type { MeshBuilder } from '../models/model.ts';
import { type Bed, fixtureMesh } from './dungeonFixtures.ts';
import { type Look, type Measured } from './dungeonGrandeur.ts';
import { type Box, type DungeonLayout, FIXTURE } from './dungeonLayout.ts';
import type { SpaceSights, VistaLaid } from './dungeonPieces.ts';
import { COLOUR } from './dungeonMesh.ts';
import { block, facet, framed, lathe, outFace, type Point, type Rect, seeded, taper } from './dungeonShapes.ts';
import { raised } from './dungeonStoreyPlanes.ts';

/** A lake's shore: how far it slopes out under the water past its top, how high over the water it stands, and its
 *  boulders: how far apart along it and how big (m). */
const SHORE = { slope: 0.5, over: 0.15, apart: 2.2, size: [0.35, 0.9] } as const;
/** A buried city's plots (crates/dungeon/src/vista.rs `PLOTS`), by their first cell in the block, each two cells;
 *  its kerbs' width and height; a window's width and height, and a doorway's (m). */
const PLOTS = [2, 5, 8, 11];
const KERB = { wide: 0.25, tall: 0.18 };
const WINDOW = { wide: 0.7, tall: 1.0 };
const DOORWAY = { wide: 1.2, tall: 2.2 };
/** The glows' kinds a vista lays: a lit window's, and the shore's crystals' and fungus's (`GLOW_KINDS`). */
const WINDOW_GLOW = 14;

/** What a vista wears of the owner's CC0 picks (`dungeonCc0Sights.ts`): each lays a lake shore's rock or crystals,
 *  or a buried city's broken column, into a box, true where it did. */
export interface VistaWorn {
  readonly rock: (box: Box) => boolean;
  readonly crystals: (box: Box) => boolean;
  readonly column: (box: Box) => boolean;
}

/** A Chasm's vista on its floor, its shore's rocks and crystals and its city's broken columns as `worn` lays them
 *  where it does. */
export function vistaMesh(
  mesh: MeshBuilder,
  look: Look,
  vista: VistaLaid,
  measured: Measured,
  layout: DungeonLayout,
  piers: SpaceSights['piers'],
  worn: VistaWorn | null = null,
): void {
  const inside = (glow: readonly number[]) =>
    glow[0]! > measured.interior[0] &&
    glow[0]! < measured.interior[2] &&
    glow[1]! > measured.interior[1] &&
    glow[1]! < measured.interior[3] &&
    Math.abs(glow[2]! - measured.floor) < 2;
  const glows = layout.glows.filter(inside);
  if (vista.kind === 'lake') return lake(mesh, look, vista.level, vista.shore, measured, glows, piers, worn);
  const windows = layout.glows.filter(
    (glow) =>
      glow[3] === WINDOW_GLOW &&
      glow[0]! > measured.interior[0] &&
      glow[0]! < measured.interior[2] &&
      glow[1]! > measured.interior[1] &&
      glow[1]! < measured.interior[3],
  );
  city(mesh, look, vista.buildings, measured, windows, worn);
}

/** A lake: its water inside its shore, the shore sloping into it from the walls, boulders along it clear of the piers'
 *  feet, and the shore's glows' crystals or fungus. */
function lake(
  mesh: MeshBuilder,
  look: Look,
  level: number,
  shore: number,
  { interior, floor }: Measured,
  glows: readonly (readonly number[])[],
  piers: SpaceSights['piers'],
  worn: VistaWorn | null,
): void {
  const [west, north, east, south] = interior;
  const top = level + SHORE.over;
  const water: Rect = [west + shore, north + shore, east - shore, south - shore];
  facet(
    mesh,
    look.water,
    [
      [water[0], water[1], level],
      [water[2], water[1], level],
      [water[2], water[3], level],
      [water[0], water[3], level],
    ],
    [0, 0, 1],
  );
  const banks: [Rect, Rect][] = [
    [
      [west, north, west + shore + SHORE.slope, south],
      [west, north, west + shore, south],
    ],
    [
      [east - shore - SHORE.slope, north, east, south],
      [east - shore, north, east, south],
    ],
    [
      [west, north, east, north + shore + SHORE.slope],
      [west, north, east, north + shore],
    ],
    [
      [west, south - shore - SHORE.slope, east, south],
      [west, south - shore, east, south],
    ],
  ];
  for (const [low, high] of banks) taper(mesh, look.wall, low, floor, high, top, true);
  const clear = (x: number, y: number, size: number) =>
    piers.every(({ foot }) => x + size < foot[0] || x - size > foot[2] || y + size < foot[1] || y - size > foot[3]);
  const run = east - west;
  for (let along = 0; along < run * 4; along += SHORE.apart) {
    const wall = Math.min(3, Math.floor(along / run));
    const past = along - wall * run;
    const size = SHORE.size[0] + seeded(along, past, 1) * (SHORE.size[1] - SHORE.size[0]);
    const out = size + seeded(past, along, 2) * (shore - 2 * size);
    const [x, y] = [
      [west + past, north + out],
      [east - out, north + past],
      [east - past, south - out],
      [west + out, south - past],
    ][wall]!;
    if (!clear(x!, y!, size)) continue;
    const rockBox: Box = [x! - size, y! - size, x! + size, y! + size, top - 0.1, top + size * 1.1];
    if (!worn?.rock(rockBox)) boulder(mesh, look, [x!, y!, top], size, along);
  }
  for (const glow of glows) {
    const kind = glow[3] === FIXTURE.fungus ? FIXTURE.fungus : glow[3] === FIXTURE.crystals ? FIXTURE.crystals : -1;
    if (kind < 0) continue;
    const [x, y] = [glow[0]!, glow[1]!];
    const out =
      Math.abs(x - west) < 1.5
        ? [1, 0]
        : Math.abs(x - east) < 1.5
          ? [-1, 0]
          : Math.abs(y - north) < 1.5
            ? [0, 1]
            : [0, -1];
    const bed: Bed = {
      box: [x - 0.7, y - 0.7, x + 0.7, y + 0.7, 0, kind === FIXTURE.fungus ? 0.6 : 1.1],
      out: [out[0]!, out[1]!],
    };
    const [minX, minY, maxX, maxY, bottom, high] = bed.box;
    if (kind === FIXTURE.crystals && worn?.crystals([minX, minY, maxX, maxY, top + bottom, top + high])) continue;
    fixtureMesh(raised(mesh, top), [x, y, 0.6, kind], bed);
  }
}

/** A boulder on the shore: a rough lump of rock, squat and turned by where it lies. */
function boulder(mesh: MeshBuilder, look: Look, [x, y, z]: Point, size: number, seed: number): void {
  const stretch = [0.75 + seeded(x, y, seed) * 0.5, 0.75 + seeded(y, x, seed) * 0.5] as const;
  const tall = size * (0.6 + seeded(x + y, seed, 3) * 0.5);
  lathe(
    mesh,
    look.wall,
    [x, y],
    [
      [size * 0.85, z - 0.1],
      [size, z + tall * 0.3],
      [size * 0.7, z + tall * 0.75],
      [size * 0.2, z + tall],
      [0, z + tall],
    ],
    5 + Math.floor(seeded(x, y, 7) * 3),
    stretch,
  );
}

/** A buried city: each plot built on kerbed round, and its buildings by their kinds, a colonnade's broken columns as
 *  `worn` lays them where it does. */
function city(
  mesh: MeshBuilder,
  look: Look,
  buildings: Extract<VistaLaid, { kind: 'city' }>['buildings'],
  { interior, floor }: Measured,
  windows: readonly (readonly number[])[],
  worn: VistaWorn | null,
): void {
  const cell = 3.2;
  const [blockX, blockY] = [interior[0] - cell, interior[1] - cell];
  for (const [kind, footprint, top] of buildings) {
    const [x, y] = [(footprint[0] + footprint[2]) / 2, (footprint[1] + footprint[3]) / 2];
    const plotX = PLOTS.find((first) => x > blockX + first * cell && x < blockX + (first + 2) * cell) ?? 0;
    const plotY = PLOTS.find((first) => y > blockY + first * cell && y < blockY + (first + 2) * cell) ?? 0;
    kerbs(
      mesh,
      look,
      [blockX + plotX * cell, blockY + plotY * cell, blockX + (plotX + 2) * cell, blockY + (plotY + 2) * cell],
      floor,
    );
    const lit = windows.filter(
      (glow) =>
        glow[0]! > footprint[0] - 0.6 &&
        glow[0]! < footprint[2] + 0.6 &&
        glow[1]! > footprint[1] - 0.6 &&
        glow[1]! < footprint[3] + 0.6,
    );
    if (kind === 'house') house(mesh, look, footprint, floor, top, lit);
    else if (kind === 'tower') tower(mesh, look, footprint, floor, top);
    else if (kind === 'dome') dome(mesh, look, footprint, floor, top);
    else colonnade(mesh, look, footprint, floor, top, worn);
  }
}

/** A plot's kerbs round its edge. */
function kerbs(mesh: MeshBuilder, look: Look, [west, north, east, south]: Rect, floor: number): void {
  const top = floor + KERB.tall;
  block(mesh, look.trim, [west, north, east, north + KERB.wide], floor, top);
  block(mesh, look.trim, [west, south - KERB.wide, east, south], floor, top);
  block(mesh, look.trim, [west, north + KERB.wide, west + KERB.wide, south - KERB.wide], floor, top);
  block(mesh, look.trim, [east - KERB.wide, north + KERB.wide, east, south - KERB.wide], floor, top);
}

/** A face of a building by its side (0 east, 1 south, 2 west, 3 north): its middle on the plane, its run and its way
 *  out. */
function faceOf([west, north, east, south]: Rect, side: number) {
  const faces = [
    { at: [east, (north + south) / 2], run: south - north, out: [1, 0] },
    { at: [(west + east) / 2, south], run: east - west, out: [0, 1] },
    { at: [west, (north + south) / 2], run: south - north, out: [-1, 0] },
    { at: [(west + east) / 2, north], run: east - west, out: [0, -1] },
  ] as const;
  return faces[side]!;
}

/** A dark or lit opening on a face: `wide` across, from `bottom` to `top`, `along` off its middle. */
function opening(
  mesh: MeshBuilder,
  picture: readonly [number, number],
  rect: Rect,
  side: number,
  along: number,
  wide: number,
  bottom: number,
  top: number,
): void {
  const { at, out } = faceOf(rect, side);
  const [acrossX, acrossY] = [-out[1], out[0]];
  const [x, y] = [at[0] + out[0] * 0.02 + acrossX * along, at[1] + out[1] * 0.02 + acrossY * along];
  const corner = (a: number, z: number): Point => [x + acrossX * a, y + acrossY * a, z];
  facet(
    mesh,
    picture,
    [corner(-wide / 2, bottom), corner(wide / 2, bottom), corner(wide / 2, top), corner(-wide / 2, top)],
    [out[0], out[1], 0],
  );
}

/** A house: its walls to its eaves, a roof gabled along its length (or, ruined, broken off), a doorway, dark windows,
 *  and its lit windows where their glows burn. */
function house(
  mesh: MeshBuilder,
  look: Look,
  rect: Rect,
  floor: number,
  top: number,
  lit: readonly (readonly number[])[],
): void {
  const [west, north, east, south] = rect;
  const alongX = east - west >= south - north;
  const short = alongX ? south - north : east - west;
  const roof = Math.min(short * 0.45, (top - floor) * 0.35);
  const ruined = seeded(west, north, 5) < 0.35;
  const eaves = ruined ? top : top - roof;
  block(mesh, look.wall, rect, floor, eaves, false);
  block(mesh, look.trim, [west - 0.05, north - 0.05, east + 0.05, south + 0.05], floor, floor + 0.35, false);
  if (ruined) {
    // Its roof fallen in, its walls' heads broken off ragged.
    for (let stub = 0; stub < 4; stub++) {
      const share = seeded(east, south, stub);
      const side = stub % 4;
      const { at, run, out } = faceOf(rect, side);
      const along = (share - 0.5) * run * 0.8;
      const [x, y] = [at[0] - out[0] * 0.2 + -out[1] * along, at[1] - out[1] * 0.2 + out[0] * along];
      block(mesh, look.wall, [x - 0.3, y - 0.3, x + 0.3, y + 0.3], eaves, eaves + 0.4 + seeded(x, y, 2) * 0.8);
    }
  } else {
    const ridge = alongX ? (north + south) / 2 : (west + east) / 2;
    const middle: Point = [(west + east) / 2, (north + south) / 2, eaves + roof / 3];
    const [eaveA, eaveB, eaveC, eaveD]: Point[] = alongX
      ? [
          [west, north, eaves],
          [east, north, eaves],
          [east, south, eaves],
          [west, south, eaves],
        ]
      : [
          [west, north, eaves],
          [west, south, eaves],
          [east, south, eaves],
          [east, north, eaves],
        ];
    const [ridgeA, ridgeB]: Point[] = alongX
      ? [
          [west, ridge, top],
          [east, ridge, top],
        ]
      : [
          [ridge, north, top],
          [ridge, south, top],
        ];
    outFace(mesh, look.ceiling, [eaveA!, eaveB!, ridgeB!, ridgeA!], middle);
    outFace(mesh, look.ceiling, [eaveD!, eaveC!, ridgeB!, ridgeA!], middle);
    outFace(mesh, look.wall, [eaveA!, eaveD!, ridgeA!], middle);
    outFace(mesh, look.wall, [eaveB!, eaveC!, ridgeB!], middle);
  }
  for (const each of houseOpenings(rect, floor, eaves, alongX ? 1 : 0, lit)) {
    const colour = each.lit ? COLOUR.lanternGlass : COLOUR.crack;
    opening(mesh, [colour, 0], rect, each.side, each.along, each.wide, each.bottom, each.top);
  }
}

/** An opening on a house's face: its side, how far off the face's middle, how wide, its bottom and top (m), whether
 *  it is the doorway, and whether it is lit. */
export interface HouseOpening {
  readonly side: number;
  readonly along: number;
  readonly wide: number;
  readonly bottom: number;
  readonly top: number;
  readonly door: boolean;
  readonly lit: boolean;
}

/** A house's openings: the doorway in the middle of the `door` side, a lit window on the face nearest each glow
 *  (`lit`, where the rules burn it), and a dark window either side of each face's middle; none stands over another
 *  on its face, so none fights another for the same wall. A glow whose window would stand over the doorway lights
 *  the doorway instead, as a lamp within shows through it. */
export function houseOpenings(
  rect: Rect,
  floor: number,
  eaves: number,
  door: number,
  lit: readonly (readonly number[])[],
): HouseOpening[] {
  const over = (one: HouseOpening, two: HouseOpening) =>
    one.side === two.side &&
    Math.abs(one.along - two.along) < (one.wide + two.wide) / 2 &&
    one.bottom < two.top &&
    two.bottom < one.top;
  let doorway: HouseOpening = {
    side: door,
    along: 0,
    wide: DOORWAY.wide,
    bottom: floor,
    top: floor + DOORWAY.tall,
    door: true,
    lit: false,
  };
  const windows: HouseOpening[] = [];
  for (const glow of lit) {
    const side = [0, 1, 2, 3].reduce((best, each) => {
      const distance = (face: number) =>
        Math.hypot(glow[0]! - faceOf(rect, face).at[0], glow[1]! - faceOf(rect, face).at[1]);
      return distance(each) < distance(best) ? each : best;
    }, 0);
    const { at: start, out } = faceOf(rect, side);
    const along = (glow[0]! - start[0]) * -out[1] + (glow[1]! - start[1]) * out[0];
    const [bottom, top] = [glow[2]! - WINDOW.tall / 2, glow[2]! + WINDOW.tall / 2];
    const window = { side, along, wide: WINDOW.wide * 1.1, bottom, top, door: false, lit: true };
    if (over(window, doorway)) doorway = { ...doorway, lit: true };
    else if (!windows.some((each) => over(each, window))) windows.push(window);
  }
  const sill = floor + (eaves - floor) * 0.6;
  for (const side of [0, 1, 2, 3]) {
    const { run } = faceOf(rect, side);
    for (const along of [-run / 4, run / 4]) {
      if (side === door && Math.abs(along) < DOORWAY.wide) continue;
      const [bottom, top] = [sill - WINDOW.tall / 2, sill + WINDOW.tall / 2];
      const window = { side, along, wide: WINDOW.wide, bottom, top, door: false, lit: false };
      if (![doorway, ...windows].some((each) => over(each, window))) windows.push(window);
    }
  }
  return [doorway, ...windows];
}

/** A tower: its walls up to a cornice, merlons round its head, and its slits. */
function tower(mesh: MeshBuilder, look: Look, rect: Rect, floor: number, top: number): void {
  const [west, north, east, south] = rect;
  block(mesh, look.wall, rect, floor, top - 1.1);
  block(mesh, look.trim, [west - 0.15, north - 0.15, east + 0.15, south + 0.15], top - 1.1, top - 0.85);
  const merlon = 0.6;
  for (const side of [0, 1, 2, 3]) {
    const { at, run, out } = faceOf(rect, side);
    const count = Math.max(2, Math.floor(run / (merlon * 2)));
    for (let nth = 0; nth < count; nth++) {
      const along = (nth + 0.5) * (run / count) - run / 2;
      const [x, y] = [at[0] - out[0] * 0.2 - out[1] * along, at[1] - out[1] * 0.2 + out[0] * along];
      block(
        mesh,
        look.wall,
        [x - merlon / 2 + 0.05, y - merlon / 2 + 0.05, x + merlon / 2 - 0.05, y + merlon / 2 - 0.05],
        top - 0.85,
        top,
      );
    }
    for (let level = floor + 3; level < top - 2.5; level += 3.2)
      opening(mesh, [COLOUR.crack, 0], rect, side, 0, 0.25, level, level + 1.1);
  }
  opening(mesh, [COLOUR.crack, 0], rect, 1, 0, DOORWAY.wide, floor, floor + DOORWAY.tall);
}

/** A dome on its drum, a lantern at its crown. */
function dome(mesh: MeshBuilder, look: Look, [west, north, east, south]: Rect, floor: number, top: number): void {
  const centre = [(west + east) / 2, (north + south) / 2] as const;
  const radius = Math.min(east - west, south - north) / 2;
  const drum = floor + (top - floor) * 0.5;
  block(
    mesh,
    look.trim,
    [centre[0] - radius, centre[1] - radius, centre[0] + radius, centre[1] + radius],
    floor,
    floor + 0.4,
  );
  lathe(
    mesh,
    look.wall,
    centre,
    [
      [radius * 0.9, floor + 0.4],
      [radius * 0.9, drum],
      [radius * 0.96, drum],
      [radius * 0.96, drum + 0.3],
      [radius * 0.88, drum + 0.3],
    ],
    16,
  );
  const rise = top - drum - 0.3 - 0.8;
  const curve = Array.from({ length: 7 }, (_unused, step) => {
    const turn = (step / 6) * (Math.PI / 2);
    return [radius * 0.88 * Math.cos(turn), drum + 0.3 + rise * Math.sin(turn)] as const;
  });
  lathe(
    mesh,
    look.ceiling,
    centre,
    curve.map(([ring, z], step) => [step === 6 ? radius * 0.12 : ring, z] as const),
    16,
  );
  lathe(
    mesh,
    look.trim,
    centre,
    [
      [radius * 0.12, top - 0.8],
      [radius * 0.12, top - 0.2],
      [radius * 0.06, top - 0.1],
      [0, top],
    ],
    8,
  );
  for (const side of [0, 1, 2, 3]) {
    const [x, y] = faceOf(
      [centre[0] - radius * 0.9, centre[1] - radius * 0.9, centre[0] + radius * 0.9, centre[1] + radius * 0.9],
      side,
    ).at;
    opening(mesh, [COLOUR.crack, 0], [x - 0.01, y - 0.01, x + 0.01, y + 0.01], side, 0, 1.0, floor + 0.4, floor + 2.6);
  }
}

/** A colonnade on its platform: two rows of columns along its length, most broken off (each in a box as wide as its
 *  foot that `worn` may lay a pick in), the whole ones carrying a length of their beam, and a drum fallen across the
 *  platform. */
function colonnade(mesh: MeshBuilder, look: Look, rect: Rect, floor: number, top: number, worn: VistaWorn | null) {
  const [west, north, east, south] = rect;
  const stand = floor + 0.4;
  block(mesh, look.trim, rect, floor, stand);
  const alongX = east - west >= south - north;
  const [run, span] = alongX ? [east - west, south - north] : [south - north, east - west];
  const count = Math.max(2, Math.floor(run / 2.2));
  const radius = Math.min(0.42, span / 6);
  const whole: Point[] = [];
  for (const row of [0.22, 0.78])
    for (let nth = 0; nth < count; nth++) {
      const along = (nth + 0.5) / count;
      const [x, y] = alongX ? [west + along * run, north + row * span] : [west + row * span, north + along * run];
      const full = seeded(x, y, 4) < 0.3;
      const head = full ? top - 0.6 : stand + (top - stand) * (0.25 + seeded(y, x, 4) * 0.5);
      const foot = radius * 1.2;
      if (!full && worn?.column([x - foot, y - foot, x + foot, y + foot, stand, head])) continue;
      lathe(
        mesh,
        look.trim,
        [x, y],
        [
          [foot, stand],
          [foot, stand + 0.25],
          [radius, stand + 0.35],
          [radius * 0.9, head],
          ...(full
            ? ([
                [radius * 1.3, head + 0.25],
                [radius * 1.3, head + 0.4],
                [0, head + 0.4],
              ] as const)
            : ([[0, head]] as const)),
        ],
        10,
      );
      if (full) whole.push([x, y, head + 0.4]);
    }
  for (const [x, y, z] of whole)
    block(
      mesh,
      look.trim,
      alongX ? [x - 1.1, y - radius, x + 1.1, y + radius] : [x - radius, y - 1.1, x + radius, y + 1.1],
      z,
      Math.min(top, z + 0.5),
    );
  // A drum fallen from a broken column, lying across the platform.
  const [x, y] = [(west + east) / 2, (north + south) / 2];
  const lying = framed(
    mesh,
    [x, y, stand + radius * 0.9],
    alongX ? [0, 1, 0] : [1, 0, 0],
    [0, 0, 1],
    alongX ? [1, 0, 0] : [0, 1, 0],
  );
  lathe(
    lying,
    look.trim,
    [0, 0],
    [
      [0, -0.9],
      [radius * 0.9, -0.9],
      [radius * 0.9, 0.9],
      [0, 0.9],
    ],
    10,
  );
}
