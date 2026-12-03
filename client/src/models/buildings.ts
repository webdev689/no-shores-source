// The Building Forge: a town building made in code from its plan alone. Each wing's masses are walled where they
// stand in the open, roofed (gabled or hipped by the building's own seed) or flat with a parapet, windowed a storey
// apart, and dressed in the pictures its plan names for its walls and roofs. Its doors stand as its measures give them.
import type { ForgedModel, ModelPart } from './model.ts';
import type { BuildingMeasure, BuildingTable, MeasuredDoor } from './tables.ts';
import { boxFrame, type Frame } from './frame.ts';
import { partBuilder, type PartBuilder } from './parts.ts';
import { withDoors } from './doors.ts';
import { openBeside, planOf, roofOf, seedOf, type Block, type Plan } from './buildingPlan.ts';
import { randomFromSeed } from './random.ts';

/** A flat roof's parapet: its height and its thickness (m). */
const PARAPET_M = [0.35, 0.2];
/** A window: its width, a storey's height, its sill over the storey's floor and the clearance at a run's ends (m). */
const WINDOW_M = [2, 3.2, 0.9, 0.5];
/** How far inside a wall's outer face a walked-into room's lining shows its face (m): the layout crate's
 *  interiors.rs INSET_M + LINING_M, and a hand more so the picture lies over the lining. */
const LINING_FACE_M = 0.243;
/** A chimney: the shortest roof that carries one (m), the share of those that do, its stack's side (m), and the most
 *  a building stands. */
const CHIMNEY_M = [6, 0.6, 0.6, 2];

type Span = number[];
/** A wall's run along one side of a mass, for its windows. */
type Run = { normal: number[]; fixed: number; from: number; to: number; low: number; high: number };

/** Where [low, high] stands clear of a neighbour's mass: zero, one or two spans. */
function exposed(low: number, high: number, other: Block | null): Span[] {
  if (!other || other.top <= low || other.base >= high) return [[low, high]];
  const spans: Span[] = [];
  if (other.base > low + 1e-4) spans.push([low, other.base]);
  if (other.top < high - 1e-4) spans.push([other.top, high]);
  return spans;
}

const sameSpans = (a: readonly Span[], b: readonly Span[]): boolean =>
  a.length === b.length && a.every((span, k) => span[0] === b[k][0] && span[1] === b[k][1]);

/** Each side of a mass that stands in the open, as quads along the side's squares, joining those exposed alike.
 *  Under a covered mass beside it that starts above its top (a tower's crown) a side rises to meet that mass's
 *  underside, as the classic's wall does. Answers the runs laid, for the windows. */
function sides(
  add: PartBuilder,
  look: readonly number[],
  block: Block,
  plan: Plan,
  holesOf: (run: Run) => readonly Pane[] = () => [],
  size?: WindowSize,
): Run[] {
  const { blockAt, xAt, zAt } = plan;
  const laid: Run[] = [];
  const open = (other: Block | null): Span[] =>
    exposed(block.base, other?.wing.low !== undefined && other.base > block.top ? other.base : block.top, other);
  const runs = [
    {
      normal: [-1, 0, 0],
      fixed: block.x0,
      from: block.row0,
      to: block.row1,
      neighbour: (k: number) => blockAt(block.column0 - 1, k),
      along: zAt,
    },
    {
      normal: [1, 0, 0],
      fixed: block.x1,
      from: block.row0,
      to: block.row1,
      neighbour: (k: number) => blockAt(block.column1, k),
      along: zAt,
    },
    {
      normal: [0, 0, -1],
      fixed: block.z0,
      from: block.column0,
      to: block.column1,
      neighbour: (k: number) => blockAt(k, block.row0 - 1),
      along: xAt,
    },
    {
      normal: [0, 0, 1],
      fixed: block.z1,
      from: block.column0,
      to: block.column1,
      neighbour: (k: number) => blockAt(k, block.row1),
      along: xAt,
    },
  ];
  for (const run of runs) {
    let start = run.from,
      spans = open(run.neighbour(run.from));
    for (let k = run.from + 1; k <= run.to; k++) {
      const next = k < run.to ? open(run.neighbour(k)) : null;
      if (next && sameSpans(next, spans)) continue;
      for (const [low, high] of spans) {
        const [from, to] = [run.along(start), run.along(k)];
        const wall: Run = { normal: run.normal, fixed: run.fixed, from, to, low, high };
        wallAround(add, look, wall, holesOf(wall), size);
        laid.push(wall);
      }
      start = k;
      if (next) spans = next;
    }
  }
  return laid;
}

/** Whether a window's corners come within a hand of a door's square. */
function near(door: MeasuredDoor, corners: readonly (readonly number[])[]): boolean {
  const doorX = [door.a[0], door.b[0], door.c[0]],
    doorY = [door.a[1], door.b[1], door.c[1]],
    doorZ = [door.a[2], door.b[2], door.c[2]];
  const span = (values: readonly number[], pick: (corner: readonly number[]) => number): number[] => [
    Math.min(...values) - 0.3,
    Math.max(...values) + 0.3,
    Math.min(...corners.map(pick)),
    Math.max(...corners.map(pick)),
  ];
  return [
    span(doorX, (corner) => corner[0]),
    span(doorY, (corner) => corner[1]),
    span(doorZ, (corner) => corner[2]),
  ].every(([low, high, from, to]) => from <= high && to >= low);
}

/** The glass a mass's walls are windowed with: none for steps, a platform, a raised floor or a wing too low. */
const glassOf = ({ wing, top, base }: Block, measure: BuildingMeasure): readonly number[] | undefined =>
  !wing.steps && !wing.platform && wing.low === undefined && top - base >= 2.6 ? measure.glass : undefined;

/** Where a window picture's window stands in it, texels (left, top, right, bottom): its frame, without the wall
 *  painted round it (the textures' windowFrameOf, turned to the city's climate). None: the whole picture. */
export type WindowFrameOf = (picture: readonly number[]) => readonly [number, number, number, number] | null;

/** A building's window: its width and height (m), and the share of its picture it shows (left, top, right, bottom). */
type WindowSize = { readonly width: number; readonly height: number; readonly crop: readonly number[] };

/** A window WINDOW_M[0] wide at its frame's proportions, or narrower where a storey holds no more over its sill. */
function windowSize(glass: readonly number[], frameOf?: WindowFrameOf): WindowSize {
  const [, , wide, tall] = glass;
  const [left, top, right, bottom] = frameOf?.(glass) ?? [0, 0, wide, tall];
  const [width, storey, sill] = WINDOW_M;
  const proportion = (bottom - top) / (right - left);
  const scale = Math.min(1, (storey - sill - 0.3) / (width * proportion));
  const crop = [left / wide, top / tall, right / wide, bottom / tall];
  return { width: width * scale, height: width * proportion * scale, crop };
}

/** A window through an open building's wall, in its own frame (x right, y up, z forward): its wall's outer face
 *  (`normal`, and `fixed` across it), its middle along that face, its sill's height, and its width and height. */
export type Opening = Pane & {
  readonly normal: readonly number[];
  readonly fixed: number;
  readonly width: number;
  readonly height: number;
};

/** Whether a building's pitched masses are gabled, else hipped: the first draw of its own seed (`randomFromSeed`). */
const gabledBy = (random: { next(): number }): boolean => random.next() < 0.5;

/** A gable's end: the triangle its roof stands at each end of its ridge, in the plane where x (`axis` 0) or z (2) is
 *  `fixed`, from `from` to `to` along it, rising from the eaves `low` to the ridge `high` over its middle. */
type GableEnd = { axis: 0 | 2; fixed: number; from: number; to: number; low: number; high: number };

/** The ends of the gables `buildingModel` roofs the plan's masses with, the building `gabled` (none where it hips):
 *  where a lower wing's end stands in a taller mass's wall, no window is laid. */
function gableEnds(measure: BuildingMeasure, plan: Plan, gabled: boolean): GableEnd[] {
  const fit = boxFrame(measure);
  return plan.masses.flatMap((block): GableEnd[] => {
    const roof = gabled ? roofOf(block, plan, fit, measure.doors ?? []) : null;
    if (!roof) return [];
    const { west, east, south, north, rise } = roof;
    const [low, high] = [block.top, block.top + rise];
    return east - west >= north - south
      ? [west, east].map((fixed) => ({ axis: 0, fixed, from: south, to: north, low, high }))
      : [south, north].map((fixed) => ({ axis: 2, fixed, from: west, to: east, low, high }));
  });
}

/** Where an open building's windows go through its walls, as `buildingModel` cuts them. */
export function openingsOf(table: BuildingTable, id: number, frameOf?: WindowFrameOf): Opening[] {
  const measure: BuildingMeasure | undefined = table[id];
  const size = measure?.glass && windowSize(measure.glass, frameOf);
  if (!measure || !size) return [];
  const plan = planOf(measure);
  const ends = gableEnds(measure, plan, gabledBy(randomFromSeed(seedOf(id))));
  return plan.masses.flatMap((block) =>
    glassOf(block, measure)
      ? sides(partBuilder(), measure.walls[0] ?? measure.looks[0], block, plan).flatMap((run) =>
          panesOf(run, block.base, measure.doors ?? [], size, ends).map((pane) => ({
            normal: run.normal,
            fixed: run.fixed,
            width: size.width,
            height: size.height,
            ...pane,
          })),
        )
      : [],
  );
}

/** A window on a wall's run: its middle along the run and its sill's height. */
type Pane = { readonly middle: number; readonly level: number };

/** A wall's run laid whole, or round its windows' holes (an open building's, whose windows are seen through). */
function wallAround(
  add: PartBuilder,
  look: readonly number[],
  run: Run,
  holes: readonly Pane[],
  size?: WindowSize,
): void {
  const piece = (from: number, to: number, low: number, high: number): void => {
    if (to - from < 1e-6 || high - low < 1e-6) return;
    const corners = run.normal[0]
      ? [
          [run.fixed, low, from],
          [run.fixed, low, to],
          [run.fixed, high, to],
          [run.fixed, high, from],
        ]
      : [
          [from, low, run.fixed],
          [to, low, run.fixed],
          [to, high, run.fixed],
          [from, high, run.fixed],
        ];
    add.quad(look, corners, run.normal);
  };
  let low = run.low;
  if (size)
    for (const level of [...new Set(holes.map((hole) => hole.level))].sort((a, b) => a - b)) {
      piece(run.from, run.to, low, level);
      let along = run.from;
      for (const middle of holes
        .filter((hole) => hole.level === level)
        .map((hole) => hole.middle)
        .sort((a, b) => a - b)) {
        piece(along, middle - size.width / 2, level, level + size.height);
        along = middle + size.width / 2;
      }
      piece(along, run.to, level, level + size.height);
      low = level + size.height;
    }
  piece(run.from, run.to, low, run.high);
}

/** Where a wall's run takes its windows: a storey apart, clear of the run's ends and of every door. */
function panesOf(
  run: Run,
  base: number,
  doors: readonly MeasuredDoor[],
  { width, height }: WindowSize,
  ends: readonly GableEnd[],
): Pane[] {
  const [, storey, sill, clear] = WINDOW_M;
  // A lower wing's gable whose end stands in this wall's plane, under a window: that window would look into its roof.
  const axis = run.normal[0] ? 0 : 2;
  const gables = ends.filter((end) => end.axis === axis && Math.abs(end.fixed - run.fixed) < 1e-3);
  const underGable = (left: number, right: number, level: number) =>
    gables.some((end) => {
      const [from, to] = [Math.max(left, end.from), Math.min(right, end.to)];
      if (from >= to) return false;
      const [middle, half] = [(end.from + end.to) / 2, (end.to - end.from) / 2];
      const highest = Math.min(Math.max(middle, from), to);
      return (
        level + height > end.low && level < end.low + (end.high - end.low) * (1 - Math.abs(highest - middle) / half)
      );
    });
  const length = run.to - run.from;
  const count = Math.floor((length - clear * 2 + storey - width) / storey);
  const panes: Pane[] = [];
  if (count < 1) return panes;
  const first = run.from + (length - (count - 1) * storey) / 2;
  const off = run.fixed + (run.normal[0] + run.normal[2]) * 0.003;
  const point = (along: number, y: number): number[] => (run.normal[0] ? [off, y, along] : [along, y, off]);
  for (let level = base + sill; level + height <= run.high - 0.3; level += storey) {
    if (level < run.low) continue;
    for (let k = 0; k < count; k++) {
      const middle = first + k * storey;
      const [left, right] = [middle - width / 2, middle + width / 2];
      const corners = [
        point(left, level),
        point(right, level),
        point(right, level + height),
        point(left, level + height),
      ];
      if (!doors.some((door) => near(door, corners)) && !underGable(left, right, level)) panes.push({ middle, level });
    }
  }
  return panes;
}

/** Windows along a wall's run, each its picture's window and frame laid once just off the wall; in an open building
 *  laid again on its room's lining, facing in. */
function windows(
  add: PartBuilder,
  glass: readonly number[],
  run: Run,
  panes: readonly Pane[],
  { width, height, crop }: WindowSize,
  inside = false,
): void {
  const off = run.fixed + (run.normal[0] + run.normal[2]) * 0.003;
  const point = (along: number, y: number): number[] => (run.normal[0] ? [off, y, along] : [along, y, off]);
  // A corner's place on the picture, 0 or 1 across and down, within the share the window shows.
  const shown = (mapping: readonly (readonly number[])[]): number[][] =>
    mapping.map(([across, down]) => [crop[0] + across * (crop[2] - crop[0]), crop[1] + down * (crop[3] - crop[1])]);
  for (const { middle, level } of panes) {
    const [left, right] = [middle - width / 2, middle + width / 2];
    const corners = [
      point(left, level),
      point(right, level),
      point(right, level + height),
      point(left, level + height),
    ];
    // Upright and unmirrored as one faces the wall: its left is the run's start on a wall facing -x or +z.
    const flip = run.normal[2] < 0 || run.normal[0] > 0;
    if (inside) {
      // The same window seen from the room: on the lining's face, facing in, mirrored so it reads as from outside.
      const back = run.fixed - (run.normal[0] + run.normal[2]) * LINING_FACE_M;
      const within = (along: number, y: number): number[] => (run.normal[0] ? [back, y, along] : [along, y, back]);
      add.quadUv(
        glass,
        [within(right, level), within(left, level), within(left, level + height), within(right, level + height)],
        run.normal.map((value) => -value),
        shown(
          flip
            ? [
                [0, 1],
                [1, 1],
                [1, 0],
                [0, 0],
              ]
            : [
                [1, 1],
                [0, 1],
                [0, 0],
                [1, 0],
              ],
        ),
      );
    }
    add.quadUv(
      glass,
      corners,
      run.normal,
      shown(
        flip
          ? [
              [1, 1],
              [0, 1],
              [0, 0],
              [1, 0],
            ]
          : [
              [0, 1],
              [1, 1],
              [1, 0],
              [0, 0],
            ],
      ),
    );
  }
}

/** A hipped roof over the x and z ranges from `eaves` up `rise`: its ridge along the longer side, its four slopes;
 *  over a square, a pyramid. */
function hip(
  add: PartBuilder,
  look: readonly number[],
  spanX: readonly number[],
  spanZ: readonly number[],
  eaves: number,
  rise: number,
): void {
  const [west, east] = [spanX[0], spanX[1]],
    [south, north] = [spanZ[0], spanZ[1]];
  const long = east - west >= north - south;
  const half = (long ? north - south : east - west) / 2,
    centre = long ? (south + north) / 2 : (west + east) / 2;
  const top = eaves + rise;
  const ridge = long
    ? [
        [west + half, top, centre],
        [east - half, top, centre],
      ]
    : [
        [centre, top, south + half],
        [centre, top, north - half],
      ];
  const inside = [(west + east) / 2, eaves, (south + north) / 2];
  if (Math.abs(east - west - (north - south)) < 1e-3)
    return add.pyramid(look, [west, east], [eaves, top], [south, north]);
  const corner00 = [west, eaves, south],
    corner10 = [east, eaves, south],
    corner11 = [east, eaves, north],
    corner01 = [west, eaves, north];
  if (long) {
    add.facing(look, [corner00, corner10, ridge[1], ridge[0]], inside);
    add.facing(look, [corner11, corner01, ridge[0], ridge[1]], inside);
    add.facing(look, [corner01, corner00, ridge[0]], inside);
    add.facing(look, [corner10, corner11, ridge[1]], inside);
  } else {
    add.facing(look, [corner01, corner00, ridge[0], ridge[1]], inside);
    add.facing(look, [corner10, corner11, ridge[1], ridge[0]], inside);
    add.facing(look, [corner00, corner10, ridge[0]], inside);
    add.facing(look, [corner11, corner01, ridge[1]], inside);
  }
}

/** A chimney on a long pitched roof, by the building's own seed: a stack beside the ridge, a third of the way along,
 *  from the eaves to a little over the ridge, kept in the box. Answers whether it stood one. */
function chimney(
  add: PartBuilder,
  look: readonly number[],
  block: Block,
  rise: number,
  fit: Frame,
  random: { next(): number },
): boolean {
  const along = block.x1 - block.x0 >= block.z1 - block.z0;
  const long = along ? block.x1 - block.x0 : block.z1 - block.z0;
  if (long < CHIMNEY_M[0] || random.next() > CHIMNEY_M[1]) return false;
  const side = CHIMNEY_M[2],
    top = Math.min(fit.y1, block.top + rise + 0.6);
  const place = (along ? block.x0 : block.z0) + long * (random.next() < 0.5 ? 0.3 : 0.7);
  const across = (along ? (block.z0 + block.z1) / 2 : (block.x0 + block.x1) / 2) + side;
  const lengthwise = [place - side / 2, place + side / 2],
    crosswise = [across - side / 2, across + side / 2];
  const [spanX, spanZ] = along ? [lengthwise, crosswise] : [crosswise, lengthwise];
  add.box(look, spanX, [block.top, top], spanZ);
  return true;
}

/** A flat roof's parapet: a low wall inside each edge that stands over open ground or a lower roof. */
function parapet(add: PartBuilder, look: readonly number[], block: Block, blockAt: Plan['blockAt'], fit: Frame): void {
  const [high, thick] = PARAPET_M;
  const top = Math.min(block.top + high, fit.y1);
  if (top - block.top < 0.05) return;
  const edge = (cells: readonly (Block | null)[]): boolean => openBeside(block, cells);
  const columns = Array.from({ length: block.column1 - block.column0 }, (unused, k) => block.column0 + k),
    rows = Array.from({ length: block.row1 - block.row0 }, (unused, k) => block.row0 + k);
  if (edge(columns.map((column) => blockAt(column, block.row0 - 1))))
    add.box(look, [block.x0, block.x1], [block.top, top], [block.z0, block.z0 + thick]);
  if (edge(columns.map((column) => blockAt(column, block.row1))))
    add.box(look, [block.x0, block.x1], [block.top, top], [block.z1 - thick, block.z1]);
  if (edge(rows.map((row) => blockAt(block.column0 - 1, row))))
    add.box(look, [block.x0, block.x0 + thick], [block.top, top], [block.z0, block.z1]);
  if (edge(rows.map((row) => blockAt(block.column1, row))))
    add.box(look, [block.x1 - thick, block.x1], [block.top, top], [block.z0, block.z1]);
}

/** Each model buildingModel built with its doors, to its table and id: withoutDoors builds it again with none. */
const built = new WeakMap<ForgedModel, { table: BuildingTable; id: number; frameOf?: WindowFrameOf }>();

/**
 * The building's model: its plan's masses, each side that stands in the open walled, its pitched wings roofed (the
 * eaves out over the open where the box allows, a soffit under them), its flat ones walled with a parapet, its doors
 * kept. With `doors` false it has none: its faces whole, no door's picture or frame laid. `blind` leaves the windows
 * off its sides (its x faces), a terraced house's, which its neighbours hide. Null for an id the table does not hold.
 */
export function buildingModel(
  table: BuildingTable,
  id: number,
  {
    doors = true,
    open = false,
    frameOf,
    blind = false,
  }: { doors?: boolean; open?: boolean; frameOf?: WindowFrameOf; blind?: boolean } = {},
): ForgedModel | null {
  const measure: BuildingMeasure | undefined = table[id];
  if (!measure) return null;
  const fit = boxFrame(measure);
  const parts = partBuilder();
  const wall = measure.walls[0] ?? measure.looks[0],
    trim = measure.walls[1] ?? wall,
    roof = measure.roofs[0] ?? trim;
  const plan = planOf(measure);
  const size = measure.glass && windowSize(measure.glass, frameOf);
  const random = randomFromSeed(seedOf(id));
  const gabled = gabledBy(random);
  const ends = gableEnds(measure, plan, gabled);
  let stacks = 0;
  for (const block of plan.masses) {
    const { wing } = block;
    const span = Math.min(block.x1 - block.x0, block.z1 - block.z0);
    const pitched = roofOf(block, plan, fit, measure.doors ?? []);
    const glass = glassOf(block, measure);
    const panes = (run: Run): Pane[] =>
      glass && size ? panesOf(run, block.base, measure.doors ?? [], size, ends) : [];
    // An open building's windows are holes through its wall, seen through from either side.
    const look = block.top - block.base < 1.2 ? trim : wall;
    const runs = sides(parts, look, block, plan, open ? panes : undefined, size);
    // a terraced house's sides stand against its neighbours': blind
    if (glass && size)
      for (const run of runs) if (!blind || run.normal[0] === 0) windows(parts, glass, run, panes(run), size, open);
    if (wing.low !== undefined)
      parts.box(
        trim,
        [block.x0, block.x1],
        [block.base, block.base + 0.001],
        [block.z0, block.z1],
        ['top', '-x', '+x', '-z', '+z'],
      );
    if (!pitched) {
      parts.box(
        wing.steps || wing.platform ? trim : roof,
        [block.x0, block.x1],
        [block.top - 0.001, block.top],
        [block.z0, block.z1],
        ['bottom', '-x', '+x', '-z', '+z'],
      );
      if (!wing.steps && !wing.platform && block.top - fit.y0 > 2.5 && span >= 1.2)
        parapet(parts, trim, block, plan.blockAt, fit);
      continue;
    }
    const { west, east, south, north, rise } = pitched;
    if (gabled)
      parts.gable(
        roof,
        [west, east],
        [block.top, block.top + rise],
        [south, north],
        east - west >= north - south ? 'x' : 'z',
        wall,
      );
    else hip(parts, roof, [west, east], [south, north], block.top, rise);
    if (stacks < CHIMNEY_M[3] && chimney(parts, trim, block, rise, fit, random)) stacks++;
    // The soffits under the eaves, round the walls.
    for (const [from, to] of [
      [
        [west, south],
        [block.x0, north],
      ],
      [
        [block.x1, south],
        [east, north],
      ],
      [
        [block.x0, south],
        [block.x1, block.z0],
      ],
      [
        [block.x0, block.z1],
        [block.x1, north],
      ],
    ])
      if (to[0] - from[0] > 1e-3 && to[1] - from[1] > 1e-3)
        parts.quad(
          trim,
          [
            [from[0], block.top, from[1]],
            [from[0], block.top, to[1]],
            [to[0], block.top, to[1]],
            [to[0], block.top, from[1]],
          ],
          [0, -1, 0],
        );
  }
  if (!doors) return { ...parts.model(), doors: [] };
  // An open building's doorways are cut and framed with no door in them: a body walks straight in.
  const doored = withDoors(parts.model(), measure, fit, trim, { picture: !open });
  const glass = measure.glass;
  const clear = (part: ModelPart): ModelPart =>
    open && glass && part.archive === glass[0] && part.record === glass[1] ? { ...part, clear: true } : part;
  const model = { ...doored, parts: doored.parts.map(clear) };
  built.set(model, { table, id, frameOf });
  return model;
}

/** A model buildingModel built, built again with no door (a town wall's length or gate that opens into no
 *  interior), or null for a model it did not build. */
export function withoutDoors(model: ForgedModel): ForgedModel | null {
  const source = built.get(model);
  return source ? buildingModel(source.table, source.id, { doors: false, frameOf: source.frameOf }) : null;
}
