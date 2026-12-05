// How the work answers in the world, each frame, from the act's `work` and the nodes the room says are spent. A tree
// leans as it shudders and turns about its root as it falls (the plants' own drawing, `WorkedPlant`); where it strikes
// it breaks into logs, leafy clumps, branches and dust, and its stump stands, cut where it was chopped. A rock cracks
// (the islands' own drawing, `CrackedRock`); a patch's plants go under. The cut, the pieces and each blow's chips are
// the fight's marks; the beats are heard at the blow. A node the room says is spent stands worked out until it stands
// again for the player, at the day's turn.
import { PUFF, WOOD_DUST } from '../../combat/breakDust.ts';
import { type Ramp, layRuns, quadOut } from '../../combat/markSprites.ts';
import { MARKS_LIFT_M, markStreak } from '../../combat/marks.ts';
import type { HeardSound } from '../../combat/worldSounds.ts';
import type { CrackedRock } from '../../islands/isleCrack.ts';
import type { WorkedPlant } from '../../nature/natureView.ts';
import { seeded } from '../../seeded.ts';
import type { Vec3 } from './contact.ts';
import { type Piece, pieceAt, shedChips } from './flight.ts';
import type { NodeLook } from './nodeShapes.ts';
import { PLANT_SUNK_M } from './reapAct.ts';
import { ACT_SOUNDS, type ActStep, type SkillAct } from './skillAct.ts';
import { CUT_GROWS, FALL, breakApart, fallAngle, logTaken } from './treeFall.ts';
import { rockCrackSeed } from '../../veinCrack.ts';

type Colour = readonly [number, number, number];
type Way = readonly [number, number];

/** How high a stump stands over the ground round it, at its uphill side, where its felling was not seen, metres. */
export const SPENT_STUMP_M = 0.5;
/** The cut: how far round the trunk it reaches either side (a share of the trunk's half-width) and how far up and down
 *  (metres), opened and at its deepest; its wood fresh and deep. */
const CUT = { across: [0.35, 0.8], half: [0.06, 0.14], fresh: [0.86, 0.72, 0.5], deep: [0.42, 0.3, 0.18] } as const;
/** The pieces' looks: a log's share of the trunk's width and of its stretch of the trunk (so its cut ends show), a
 *  branch's length and half-width, a clump's and a puff's width (metres), a chip's length and half-width. */
const LOOK = {
  log: 0.8,
  logFill: 0.86,
  branch: [0.9, 0.035],
  clump: 0.9,
  dust: [0.5, 1.2],
  chip: [0.08, 0.02],
} as const;
/** How many sides round a log is drawn. */
const LOG_SIDES = 10;
/** The stump's top: its rim's, its wood's and its heart's reach (shares of the trunk's half-width, the rim a little
 *  past the bark so no ground shows at its edge) and how many sides round. */
const STUMP = { rim: 1.08, wood: 0.86, heart: 0.28, sides: 12 } as const;
const BARK: Colour = [0.33, 0.24, 0.16];
const TWIG: Colour = [0.26, 0.19, 0.12];
const CHIP_OF: Readonly<Record<string, Colour>> = {
  forestry: [0.84, 0.7, 0.48],
  quarrying: [0.55, 0.53, 0.5],
  gathering: [0.42, 0.5, 0.26],
};
const LEAVES: Colour = [0.3, 0.42, 0.2];
/** A cut's rings, outside in: its bark, its wood and its heart, by their reach (shares of the half-width). */
const STUMP_RINGS: readonly (readonly [number, Colour])[] = [
  [STUMP.rim, BARK],
  [STUMP.wood, CUT.fresh],
  [STUMP.heart, CUT.deep],
];
/** The sun a log's sides are lit by, as from high in the south-east, and how dark its side away from it is. */
const SUN: Vec3 = [0.36, 0.42, 0.83];
const LOG_SHADE = 0.55;

/** A tree felled: its look, the way it falls, when it strikes the ground (the frames' clock), its cut, and whether
 *  it has broken apart. */
interface Felled {
  readonly look: NodeLook;
  readonly way: Way;
  readonly lands: number;
  readonly cut: Cut | null;
  broken: boolean;
}
interface Cut {
  readonly at: Vec3;
  readonly height: number;
  readonly bearing: number;
  readonly depth: number;
}
/** A piece flying or lying: thrown when (the frames' clock), its colour, how long (a log), and which way it lies. */
interface Flying {
  readonly piece: Piece;
  readonly from: number;
  readonly colour: Colour;
  readonly length: number;
  readonly thick: number;
  readonly way: Way;
}

/** A frame of the work: the frames' clock, the act and its node, its frame, the nodes spent and those standing for the
 *  player, the eye and the feet. */
export interface WorkFrame {
  readonly now: number;
  readonly act: SkillAct | null;
  readonly look: NodeLook | null;
  readonly step: ActStep | null;
  readonly spent: readonly NodeLook[];
  readonly standing: ReadonlySet<number>;
  readonly eye: Vec3;
  readonly feet: Vec3;
  /** The ground's height under a point, where it is known: a felled tree's pieces lie on it. */
  readonly floor?: (east: number, south: number) => number;
}

/** What is drawn of the work this frame: the plants worked, the rocks cracked, the marks and the sounds. */
export interface WorkDrawn {
  readonly worked: WorkedPlant[];
  readonly cracked: CrackedRock[];
  readonly marks: number[];
  readonly heard: HeardSound[];
}

const UPRIGHT: Way = [0, -1];
const plantAt = (foot: Vec3, rest: Partial<WorkedPlant>): WorkedPlant => ({
  at: [foot[0], foot[1]],
  way: UPRIGHT,
  lean: 0,
  stump: null,
  sunk: 0,
  ...rest,
});

export class WorkScene {
  private readonly felled = new Map<number, Felled>();
  /** The side each rock broken here was struck from, its crack drawn there while it lies spent. */
  private readonly faces = new Map<number, Vec3>();
  private flying: Flying[] = [];
  private lastCut: Cut | null = null;
  private readonly random = seeded(0x6c1f);

  frame(frame: WorkFrame): WorkDrawn {
    const drawn: WorkDrawn = { worked: [], cracked: [], marks: [], heard: [] };
    const { now, act, look, step } = frame;
    // A tree the room stands again (it refused the felling, or the day turned) stands whole, but the one just felled.
    for (const index of this.felled.keys())
      if (frame.standing.has(index) && index !== look?.index) this.felled.delete(index);
    for (const index of this.faces.keys()) if (frame.standing.has(index)) this.faces.delete(index);
    if (act && look && step) this.blow(act, look, step, frame, drawn);
    if (act && look) this.working(act, look, now, drawn);
    for (const felled of this.felled.values()) this.fallen(felled, now, drawn, frame.floor);
    const shown = new Set([...this.felled.keys(), ...(act && look ? [look.index] : [])]);
    for (const spent of frame.spent) if (!shown.has(spent.index)) workedOut(spent, drawn, this.faces.get(spent.index));
    this.flying = this.flying.filter((each) => layPiece(each, now, frame, drawn.marks));
    return drawn;
  }

  /** A frame's blow: its beats heard where it landed (the work's middle for a swing at the air), its chips thrown. */
  private blow(act: SkillAct, look: NodeLook, step: ActStep, frame: WorkFrame, drawn: WorkDrawn): void {
    const where = step.struck?.at ?? act.middle;
    const sounds = ACT_SOUNDS[act.skill];
    const clean = step.beats.includes('clean') && sounds.clean !== null;
    for (const beat of step.beats) {
      const cue = beat === 'land' && clean ? null : sounds[beat];
      if (cue) drawn.heard.push({ cue, at: where });
    }
    const struck = step.struck;
    if (!struck) return;
    const colour = CHIP_OF[look.skill] ?? LEAVES;
    for (const piece of shedChips(struck.at, frame.eye, struck.chips, struck.floor, this.random))
      this.flying.push({ piece, from: frame.now, colour, length: LOOK.chip[0], thick: LOOK.chip[1], way: UPRIGHT });
  }

  /** The act's work as it stands now. */
  private working(act: SkillAct, look: NodeLook, now: number, drawn: WorkDrawn): void {
    const work = act.work;
    const shape = look.shape;
    const face = work.kind === 'rock' ? (work.face ?? look.face) : null;
    if (work.kind === 'rock' && shape?.kind === 'rock' && face) {
      const { middle, radius } = shape;
      drawn.cracked.push({ middle, radius, face, share: work.crack, seed: work.seed });
      if (work.broken) this.faces.set(look.index, face);
    }
    if (work.kind === 'patch' && shape?.kind === 'patch')
      for (const plant of work.down) {
        const foot = shape.plants[plant];
        if (foot) drawn.worked.push(plantAt(foot, { sunk: (look.heights[plant] ?? 0) + PLANT_SUNK_M }));
      }
    if (work.kind !== 'tree' || shape?.kind !== 'tree' || look.pictured) return;
    if (work.felled && !this.felled.has(look.index)) {
      const lands = now - work.felled.since + FALL.seconds;
      this.felled.set(look.index, { look, way: work.felled.way, lands, cut: this.lastCut, broken: false });
    }
    if (work.felled) return;
    this.lastCut = work.cut;
    const lean = work.shudder ? Math.atan(work.shudder.lean) : 0;
    drawn.worked.push(plantAt(shape.foot, { way: work.shudder?.way ?? UPRIGHT, lean }));
    if (work.cut) layCut(drawn.marks, work.cut, shape.radius, 1);
  }

  /** A felled tree: turning about its root until it strikes, then broken apart and its stump standing. */
  private fallen(felled: Felled, now: number, drawn: WorkDrawn, floor: WorkFrame['floor']): void {
    const { look, way, lands, cut } = felled;
    const shape = look.shape;
    if (shape?.kind !== 'tree') return;
    const since = now - (lands - FALL.seconds);
    if (since < FALL.seconds) {
      drawn.worked.push(plantAt(shape.foot, { way, lean: fallAngle(since) }));
      return;
    }
    if (!felled.broken) {
      felled.broken = true;
      const pieces = breakApart(shape.foot, way, shape.height, seeded(look.index * 7919 + 1), floor);
      const logs = pieces.filter((piece) => piece.kind === 'log').length || 1;
      const length = ((shape.height * 0.62) / logs) * LOOK.logFill;
      for (const piece of pieces) this.flying.push(flyingOf(piece, lands, look, way, length, shape.radius));
    }
    const stump = cut?.height ?? (shape.rise ?? 0) + SPENT_STUMP_M;
    drawn.worked.push(plantAt(shape.foot, { stump }));
    layStump(drawn.marks, shape.foot, stump, shape.radius);
    if (cut) layCut(drawn.marks, cut, shape.radius, CUT_GROWS.tall, CUT_GROWS.wide);
  }
}

/** A log lying along `way` about `middle`: a round length of bark, lit smoothly round as the sun falls on it, its ends
 *  cut as a stump's top is, its bark's ring no wider than the log. */
export function layLog(out: number[], middle: Vec3, way: Way, length: number, radius: number): void {
  const across: Vec3 = [-way[1], way[0], 0];
  const along: Vec3 = [way[0], way[1], 0];
  const toward = (side: number, reach: number): Vec3 => {
    const angle = (side / LOG_SIDES) * Math.PI * 2;
    return [across[0] * Math.cos(angle) * reach, across[1] * Math.cos(angle) * reach, Math.sin(angle) * reach];
  };
  const point = (side: number, end: number, reach: number): Vec3 => {
    const rim = toward(side, reach);
    return [middle[0] + rim[0] + along[0] * end, middle[1] + rim[1] + along[1] * end, middle[2] + rim[2]];
  };
  const half = length / 2;
  for (let side = 0; side < LOG_SIDES; side++)
    for (const [turn, end] of [
      [side, -half],
      [side + 1, -half],
      [side + 1, half],
      [side, -half],
      [side + 1, half],
      [side, half],
    ] as const) {
      const light = 1 - LOG_SHADE + LOG_SHADE * Math.max(0, dot(toward(turn, 1), SUN));
      out.push(...point(turn, end, radius), BARK[0] * light, BARK[1] * light, BARK[2] * light, 1);
    }
  for (const sign of [-1, 1])
    STUMP_RINGS.forEach(([share, colour], ring) => {
      const face = sign * (half + ring * 0.002);
      for (let side = 0; side < LOG_SIDES; side++)
        for (const turn of [null, side, side + 1])
          out.push(
            ...point(turn ?? 0, face, turn === null ? 0 : radius * Math.min(1, share)),
            colour[0],
            colour[1],
            colour[2],
            1,
          );
    });
}

const dot = (one: Vec3, two: Vec3) => one[0] * two[0] + one[1] * two[1] + one[2] * two[2];

/** The stump's top, where its trunk was cut through (the trunk's mesh is open there): a rim of bark round the pale
 *  wood and its darker heart, a little over the cut so the trunk's walls do not hide it. */
export function layStump(out: number[], foot: Vec3, height: number, radius: number): void {
  const z = foot[2] + height + 0.004 - MARKS_LIFT_M;
  STUMP_RINGS.forEach(([share, colour], ring) => {
    const reach = radius * share;
    for (let side = 0; side < STUMP.sides; side++) {
      const [from, to] = [side, side + 1].map((corner) => (corner / STUMP.sides) * Math.PI * 2);
      for (const [x, y] of [
        [0, 0],
        [Math.cos(from), Math.sin(from)],
        [Math.cos(to), Math.sin(to)],
      ])
        out.push(foot[0] + x * reach, foot[1] + y * reach, z + ring * 0.002, colour[0], colour[1], colour[2], 1);
    }
  });
}

/** A point `point` from a worked plant's foot, leaned `lean` radians about the foot away along `way` and sunk `sunk`
 *  metres: as the plants' shader draws it (natureShader.ts `worked_point`). */
export function leanedPoint(point: Vec3, way: Way, lean: number, sunk = 0): Vec3 {
  const along = point[0] * way[0] + point[1] * way[1];
  const leaned = along * Math.cos(lean) + point[2] * Math.sin(lean) - along;
  const up = point[2] * Math.cos(lean) - along * Math.sin(lean);
  return [point[0] + way[0] * leaned, point[1] + way[1] * leaned, up - sunk];
}

/** A spent node as it stands until the day turns: a stump, a rock cracked through (from the side it was struck from,
 *  `struck`, if broken here), a patch reaped. */
function workedOut(look: NodeLook, drawn: WorkDrawn, struck?: Vec3): void {
  const shape = look.shape;
  if (shape?.kind === 'tree' && !look.pictured) {
    const stump = (shape.rise ?? 0) + SPENT_STUMP_M;
    drawn.worked.push(plantAt(shape.foot, { stump }));
    layStump(drawn.marks, shape.foot, stump, shape.radius);
  }
  const face = struck ?? look.face;
  if (shape?.kind === 'rock' && face)
    drawn.cracked.push({ ...shape, face, share: 1, seed: rockCrackSeed(shape.middle) });
  if (shape?.kind === 'patch')
    shape.plants.forEach((foot, plant) =>
      drawn.worked.push(plantAt(foot, { sunk: (look.heights[plant] ?? 0) + PLANT_SUNK_M })),
    );
}

/** A piece of a felled tree as it flies: a log the trunk's bark, a clump its leaves, a branch, dust or a splinter. */
function flyingOf(piece: Piece, from: number, look: NodeLook, way: Way, length: number, radius: number): Flying {
  const across: Way = [-way[1], way[0]];
  if (piece.kind === 'log') return { piece, from, colour: BARK, length, thick: radius * LOOK.log, way };
  if (piece.kind === 'branch')
    return { piece, from, colour: TWIG, length: LOOK.branch[0], thick: LOOK.branch[1], way: across };
  if (piece.kind === 'leaves') return { piece, from, colour: look.leaves ?? LEAVES, length: 0, thick: 0, way };
  const chip = CHIP_OF.forestry ?? BARK;
  return { piece, from, colour: chip, length: LOOK.chip[0], thick: LOOK.chip[1], way: across };
}

/** The cut on the bark at `cut`, as deep as it is cut, grown `tall` and `wide` once the tree is down. */
function layCut(out: number[], cut: Cut, radius: number, tall: number, wide = 1): void {
  const depth = Math.min(1, Math.max(0, cut.depth));
  const half = (CUT.half[0] + (CUT.half[1] - CUT.half[0]) * depth) * tall;
  const reach = radius * (CUT.across[0] + (CUT.across[1] - CUT.across[0]) * depth) * wide;
  const mix = (channel: 0 | 1 | 2) => CUT.fresh[channel] + (CUT.deep[channel] - CUT.fresh[channel]) * depth;
  const across: Vec3 = [Math.cos(cut.bearing), Math.sin(cut.bearing), 0];
  const notch: Vec3 = [cut.at[0], cut.at[1], cut.at[2] - MARKS_LIFT_M];
  quadOut(out, notch, across, [0, 0, 1], [-reach, reach, half, -half], [mix(0), mix(1), mix(2)]);
}

/** Lays a piece where it is now into `out`; false once it is gone, or a log the feet took. */
function layPiece(each: Flying, now: number, frame: WorkFrame, out: number[]): boolean {
  const place = pieceAt(each.piece, now - each.from);
  if (!place) return false;
  const { sunk } = place;
  // The marks are drawn lifted over the land; a piece lies on it.
  const where: Vec3 = [place.at[0], place.at[1], place.at[2] - MARKS_LIFT_M];
  const kind = each.piece.kind;
  if (kind === 'log' && sunk === 0 && now - each.from > each.piece.lands && logTaken(where, frame.feet)) return false;
  if (kind === 'leaves' || kind === 'dust') {
    const width = kind === 'dust' ? LOOK.dust[0] + (LOOK.dust[1] - LOOK.dust[0]) * sunk : LOOK.clump;
    const fade = kind === 'dust' ? 0.7 * (1 - sunk) : 1;
    const cell = width / PUFF.width;
    const [toX, toY] = [where[0] - frame.eye[0], where[1] - frame.eye[1]];
    const apart = Math.hypot(toX, toY) || 1;
    const lowered: Vec3 = [where[0], where[1], where[2] + width / 2 - (kind === 'dust' ? 0 : sunk * width)];
    const ramp = kind === 'dust' ? WOOD_DUST : rampFrom(each.colour);
    layRuns(
      out,
      PUFF,
      ramp,
      1 - sunk * 0.5,
      lowered,
      [(-toY / apart) * cell, (toX / apart) * cell, 0],
      [0, 0, cell],
      fade,
    );
    return true;
  }
  if (kind === 'log') {
    layLog(out, [where[0], where[1], where[2] + each.thick - sunk * each.thick * 2], each.way, each.length, each.thick);
    return true;
  }
  const head: Vec3 = [
    where[0] + (each.way[0] * each.length) / 2,
    where[1] + (each.way[1] * each.length) / 2,
    where[2] + each.thick - sunk * each.thick * 2,
  ];
  markStreak(out, head, [each.way[0], each.way[1], kind === 'chip' ? 0.6 : 0], each.length, each.thick, [
    ...each.colour,
    1,
  ]);
  return true;
}

/** A four-stop ramp about one colour, its shade to its light. */
function rampFrom([red, green, blue]: Colour): Ramp {
  const stop = (share: number): Colour => [
    Math.min(1, red * share),
    Math.min(1, green * share),
    Math.min(1, blue * share),
  ];
  return [stop(0.55), stop(0.8), stop(1), stop(1.2)];
}
