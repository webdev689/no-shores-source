// The canvas over the Tithe's pit (`dungeonPitMesh.ts`): three sheets of heavy oiled canvas laid across it, drawn up
// over a low frame down its middle and sagging from there to the kerb, the ropes thrown over them pulling dents into
// the cloth, creased in folds where it drapes, draped over the shear legs where they cross the kerb, its hem hanging
// uneven over the kerb's outer face; lifted off the kerb here and there so the cold light seeps out under it. One
// corner has slipped, its rope slack: turned back on itself, it opens a gap onto the hollow. Ropes stake it out
// round the pit.
import type { MeshBuilder } from '../models/model.ts';
import { COLOUR, face } from './dungeonMesh.ts';
import { digOf, type Pit, SHEAR_HEAD_M, shearFeet } from './dungeonDig.ts';
import { type DungeonLayout, feltAt } from './dungeonLayout.ts';
import { beam } from './dungeonDigShapes.ts';

type Point = readonly [number, number, number];
type Picture = readonly [number, number];

/** How the canvas rides over the pit: how far past the kerb its edge reaches, how high its edge is lifted off the
 *  kerb at most, how high over the floor each sheet's middle is drawn up, how much it sags from there to the kerb (1
 *  a straight fall, more a deeper sag), how many quads make a sheet across and along, and how far down its hem hangs
 *  at the least and the most past that (m). */
export const CANVAS = {
  past: 0.12,
  lift: 0.2,
  sheets: [0.85, 1.05, 0.9],
  sag: 1.6,
  grid: [10, 16],
  hem: [0.2, 0.3],
} as const;
/** The ropes over each sheet, east to west at these shares of the way across the pit; how deep each pulls its dent
 *  into the cloth and how wide the dent is (m). */
const ROPES = { at: [0.17, 0.5, 0.83], dent: 0.07, wide: 0.08 } as const;
/** The slipped corner: how far along its diagonal the cloth is turned back (m), and how high its tip curls (m). */
export const SLIP = { fold: 1.15, curl: 0.3 } as const;
/** How far under the cloth beside it the middle sheet's edge hangs (m). */
const OVERHANG_M = 0.08;
/** How far each stretch of hem runs on past its ends (m). */
const HEM_PAST_M = 0.15;
/** How far out from the pit's edge a peg stands, against the kerb's outer face (m). */
const PEG_OUT_M = 0.05;

/** The cloth's height over the floor at (east, south), each a share of the canvas's whole span from its north-west
 *  corner, for the sheet drawn up to `rise`; with the shear legs' timbers it drapes over where they cross the kerb. */
function clothHeight(found: Pit, rise: number, east: number, south: number, sheet: number): number {
  const [x, y] = found.at;
  const [halfX, halfY] = [found.half[0] + CANVAS.past, found.half[1] + CANVAS.past];
  const [acrossX, acrossY] = [(east - 0.5) * 2, (south - 0.5) * 2];
  const [atX, atY] = [x - halfX + east * 2 * halfX, y - halfY + south * 2 * halfY];
  // Drawn up over the frame down the middle, sagging from it to the kerb.
  const sag = Math.max(0, 1 - Math.abs(acrossY)) ** CANVAS.sag * Math.max(0, 1 - acrossX * acrossX * 0.85);
  // Lifted off the kerb at the edges here and there, waves of it, so it lies in some places and stands off in others.
  // Each eased in over the outer fifth, so the edge rolls up off the kerb.
  const lifted = (along: number) => CANVAS.lift * Math.max(0, Math.sin(along * 4.3 + x) * 0.6 + 0.45);
  const ramp = (across: number) => smooth((Math.abs(across) - 0.8) / 0.2);
  const rim = ramp(acrossY) * lifted(atX);
  const ends = ramp(acrossX) * lifted(atY + 1.7);
  let height = found.kerb + 0.03 + rim + ends + (rise - found.kerb) * sag;
  // The ropes' dents across it.
  for (const rope of ROPES.at) {
    const off = (south - rope) * 2 * halfY;
    height -= ROPES.dent * Math.exp(-((off / ROPES.wide) ** 2)) * (0.4 + 0.6 * sag);
  }
  // Creases where it drapes: long folds running out to the kerb, deeper toward the edge, and a fine rumple all over.
  const edge = Math.max(0, Math.max(Math.abs(acrossX), Math.abs(acrossY)) - 0.55) / 0.45;
  height += 0.045 * edge * Math.sin(atX * 5.3 + atY * 0.7 + sheet * 1.9) * Math.sin(atY * 3.1 - atX * 1.3 + sheet);
  height += 0.018 * Math.sin(atX * 2.9 + atY * 4.7) * Math.sin(atX * 6.1 - atY * 2.3 + sheet * 2.3);
  // Draped over a shear leg where it crosses the kerb, falling away to either side of the timber.
  for (const foot of shearFeet(found)) {
    const [legX, legY] = [x - foot[0], y - foot[1]];
    const length = Math.hypot(legX, legY) || 1;
    const share = Math.max(0, Math.min(1, ((atX - foot[0]) * legX + (atY - foot[1]) * legY) / (length * length)));
    const legUp = foot[2] + share * (SHEAR_HEAD_M - foot[2]) + 0.1;
    const apart = Math.hypot(atX - foot[0] - legX * share, atY - foot[1] - legY * share);
    if (legUp < height + 0.45) height = Math.max(height, legUp + 0.04 - 1.8 * apart * apart);
  }
  // The middle sheet lies over the two beside it where they overlap.
  return height + (sheet === 1 ? 0.02 : 0);
}

/** The canvas: three sheets across the pit, drawn on both faces so the light under it lights its underside, the ropes
 *  over them, their hems hanging over the kerb, and the stakes and ropes round the pit, the slipped corner's slack. */
export function canvas(mesh: MeshBuilder, found: Pit, timber: Picture): void {
  const [x, y] = found.at;
  const [halfX, halfY] = [found.half[0] + CANVAS.past, found.half[1] + CANVAS.past];
  const cloth: Picture = [COLOUR.canvas, 0];
  const rope: Picture = [COLOUR.rope, 0];
  const [columns, rows] = CANVAS.grid;
  // The slipped corner, and the way in from it along its diagonal.
  const [slipX, slipY] = found.slipped;
  const corner = [x + slipX * halfX, y + slipY * halfY] as const;
  const [inX, inY] = [-slipX / Math.SQRT2, -slipY / Math.SQRT2];
  const inFold = (atX: number, atY: number) => (atX - corner[0]) * inX + (atY - corner[1]) * inY;
  CANVAS.sheets.forEach((rise, sheet) => {
    const [westShare, eastShare] = [sheet / 3 - 0.03, (sheet + 1) / 3 + 0.03];
    const eastOf = (column: number) =>
      Math.max(0, Math.min(1, westShare + ((eastShare - westShare) * column) / columns));
    const flat = (column: number, row: number) =>
      [x - halfX + eastOf(column) * 2 * halfX, y - halfY + (row / rows) * 2 * halfY] as const;
    // Where the cloth lies, the slipped corner turned back over itself, its tip curling up off the sheet under it.
    const point = (column: number, row: number): Point => {
      const [atX, atY] = flat(column, row);
      const along = inFold(atX, atY);
      if (along >= SLIP.fold) return [atX, atY, clothHeight(found, rise, eastOf(column), row / rows, sheet)];
      const turned = [atX + inX * 2 * (SLIP.fold - along), atY + inY * 2 * (SLIP.fold - along)] as const;
      const share = (along: number, from: number, half: number) => (along - from + half) / (2 * half);
      const under = clothHeight(found, rise, share(turned[0], x, halfX), share(turned[1], y, halfY), sheet);
      return [turned[0], turned[1], under + 0.05 + SLIP.curl * ((SLIP.fold - along) / SLIP.fold) ** 2];
    };
    for (let column = 0; column < columns; column++)
      for (let row = 0; row < rows; row++) {
        const corners = [
          point(column, row),
          point(column + 1, row),
          point(column + 1, row + 1),
          point(column, row + 1),
        ];
        const [first, second, third] = corners as [Point, Point, Point];
        const up = normalOf(first, second, third);
        face(mesh, cloth, corners, up, 0.3);
        face(mesh, cloth, corners, [-up[0], -up[1], -up[2]], 0.3);
      }
    // The ropes over it, east to west, each along its dent.
    for (const share of ROPES.at) {
      const row = Math.round(share * rows);
      for (let column = 0; column < columns; column++) {
        const [from, to] = [point(column, row), point(column + 1, row)];
        if (inFold(from[0], from[1]) < SLIP.fold || inFold(to[0], to[1]) < SLIP.fold) continue;
        beam(mesh, rope, lift(from, 0.02), lift(to, 0.02), 0.03, 0.03);
      }
    }
    // Its hem hanging over the kerb's outer face on each outer edge, uneven, in folds.
    const hems: [number, number, number, number][] = [];
    for (let column = 0; column < columns; column++)
      hems.push([column, 0, column + 1, 0], [column + 1, rows, column, rows]);
    for (let row = 0; row < rows; row++) {
      if (sheet === 0) hems.push([0, row + 1, 0, row]);
      if (sheet === 2) hems.push([columns, row, columns, row + 1]);
    }
    for (const [fromColumn, fromRow, toColumn, toRow] of hems)
      hem(mesh, cloth, found, point(fromColumn, fromRow), point(toColumn, toRow), inFold);
    // The middle sheet, drawn up higher than those beside it, hangs its edges down over them, so no line slips
    // between the sheets into the hollow.
    if (sheet !== 1) return;
    for (const [column, beside] of [
      [0, 0],
      [columns, 2],
    ] as const)
      for (let row = 0; row < rows; row++) {
        const [top, end] = [point(column, row), point(column, row + 1)];
        if (inFold(top[0], top[1]) < SLIP.fold + OVERHANG_M || inFold(end[0], end[1]) < SLIP.fold + OVERHANG_M)
          continue;
        const under = (edge: Point, south: number): Point => {
          const below = clothHeight(found, CANVAS.sheets[beside], eastOf(column), south, beside) - OVERHANG_M;
          return [edge[0], edge[1], Math.min(edge[2] - 0.02, below)];
        };
        const corners = [top, end, under(end, (row + 1) / rows), under(top, row / rows)];
        face(mesh, cloth, corners, [1, 0, 0], 0.3);
        face(mesh, cloth, corners, [-1, 0, 0], 0.3);
      }
  });
  stakes(mesh, found, timber, rope);
}

/** A stretch of the hem from `from` to `to` along a sheet's outer edge, hanging down over the kerb's outer face in
 *  three bands, each pushed out in folds, its foot ragged; none where the slipped corner turned the edge back. */
function hem(
  mesh: MeshBuilder,
  cloth: Picture,
  found: Pit,
  from: Point,
  to: Point,
  inFold: (atX: number, atY: number) => number,
): void {
  if (inFold(from[0], from[1]) < SLIP.fold || inFold(to[0], to[1]) < SLIP.fold) return;
  const [x, y] = found.at;
  // Out from the pit, square to the edge.
  const [alongX, alongY] = [to[0] - from[0], to[1] - from[1]];
  const length = Math.hypot(alongX, alongY) || 1;
  let [outX, outY] = [alongY / length, -alongX / length];
  if ((from[0] - x) * outX + (from[1] - y) * outY < 0) [outX, outY] = [-outX, -outY];
  const hung = (top: Point, band: number): Point => {
    // Along the edge in metres: the hem's length and its folds change over a hand or two, never vertex to vertex.
    const wave = top[0] + top[1];
    const drop = CANVAS.hem[0] + CANVAS.hem[1] * (0.5 + 0.5 * Math.sin(wave * 2.1) * Math.cos(wave * 0.9));
    const fold = (0.015 + 0.05 * Math.abs(Math.sin(wave * 3.4))) * Math.sin((band / 3) * Math.PI * 0.9);
    const down = Math.max(0.03, top[2] - drop * (band / 3));
    return [top[0] + outX * (0.02 * band + fold), top[1] + outY * (0.02 * band + fold), down];
  };
  // Run on a little past each end, so where two edges meet at a corner their hems overlap and leave no notch.
  const [start, end]: Point[] = [
    [from[0] - (alongX / length) * HEM_PAST_M, from[1] - (alongY / length) * HEM_PAST_M, from[2]],
    [to[0] + (alongX / length) * HEM_PAST_M, to[1] + (alongY / length) * HEM_PAST_M, to[2]],
  ];
  for (let band = 0; band < 3; band++) {
    const corners = [hung(start!, band), hung(end!, band), hung(end!, band + 1), hung(start!, band + 1)];
    const [first, second, third] = corners as [Point, Point, Point];
    const facing = normalOf(first, second, third);
    const out = Math.sign(facing[0] * outX + facing[1] * outY) || 1;
    const normal: Point = [facing[0] * out, facing[1] * out, facing[2] * out];
    face(mesh, cloth, corners, normal, 0.3);
    face(mesh, cloth, corners, [-normal[0], -normal[1], -normal[2]], 0.3);
  }
}

/** Twelve stakes round the pit, each with its rope up to the canvas's edge; the one nearest the slipped corner's rope
 *  slack, lying on the floor from its stake toward the kerb. */
/** Twelve pegs round the pit, lashed upright against the kerb's outer face where no body walks, each with its rope up
 *  to the canvas's edge; the one nearest the slipped corner's rope slack, hanging in a loop down the kerb's face. */
function stakes(mesh: MeshBuilder, found: Pit, timber: Picture, rope: Picture): void {
  const [x, y] = found.at;
  const [halfX, halfY] = [found.half[0] + CANVAS.past, found.half[1] + CANVAS.past];
  const slipTurn = Math.atan2(found.slipped[1] * halfY, found.slipped[0] * halfX);
  const turns = Array.from({ length: 12 }, (_unused, stake) => (stake / 12) * Math.PI * 2 + 0.2);
  const apart = (turn: number) => Math.abs(Math.atan2(Math.sin(turn - slipTurn), Math.cos(turn - slipTurn)));
  const slack = turns.reduce((best, turn) => (apart(turn) < apart(best) ? turn : best));
  const top = found.kerb + 0.12;
  for (const turn of turns) {
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    const reach = Math.min(halfX / Math.abs(cos || 1e-6), halfY / Math.abs(sin || 1e-6));
    const kerbReach = Math.min(
      (found.half[0] + PEG_OUT_M) / Math.abs(cos || 1e-6),
      (found.half[1] + PEG_OUT_M) / Math.abs(sin || 1e-6),
    );
    const edge: Point = [x + cos * reach, y + sin * reach, found.kerb + 0.08];
    const peg: Point = [x + cos * kerbReach, y + sin * kerbReach, 0];
    beam(mesh, timber, peg, [peg[0], peg[1], top], 0.05, 0.05);
    if (turn !== slack) {
      beam(mesh, rope, edge, [peg[0], peg[1], top - 0.04], 0.022, 0.022);
      continue;
    }
    // Slack: off the peg's head and hanging in a loose loop down the kerb's face, its frayed end short of the floor.
    const hanging: Point[] = [[peg[0], peg[1], top - 0.04]];
    for (let step = 1; step <= 5; step++) {
      const share = step / 5;
      const sway = Math.sin(share * Math.PI) * 0.18;
      const out = 0.03 + Math.sin(share * Math.PI) * 0.04;
      hanging.push([peg[0] - sin * sway + cos * out, peg[1] + cos * sway + sin * out, top - 0.04 - share * 0.4]);
    }
    for (let nth = 1; nth < hanging.length; nth++) beam(mesh, rope, hanging[nth - 1]!, hanging[nth]!, 0.022, 0.022);
  }
}

export const normalOf = (first: Point, second: Point, third: Point): Point => {
  const [oneX, oneY, oneZ] = [second[0] - first[0], second[1] - first[1], second[2] - first[2]];
  const [twoX, twoY, twoZ] = [third[0] - first[0], third[1] - first[1], third[2] - first[2]];
  const cross: Point = [oneY * twoZ - oneZ * twoY, oneZ * twoX - oneX * twoZ, oneX * twoY - oneY * twoX];
  const length = Math.hypot(...cross) || 1;
  const sign = cross[2] < 0 ? -1 : 1;
  return [(cross[0] / length) * sign, (cross[1] / length) * sign, (cross[2] / length) * sign];
};
const lift = (point: Point, up: number): Point => [point[0], point[1], point[2] + up];
const smooth = (share: number) => {
  const clamped = Math.max(0, Math.min(1, share));
  return clamped * clamped * (3 - 2 * clamped);
};

/** The ground and the ceiling a dungeon's camera keeps between (`feltAt`): in a dig, over the pit's canvas its ground
 *  is the cloth's top, so a boom swung low over it stops above the cloth and never looks up under it into the hollow
 *  (the rules' solid there stands only as high as the kerb). */
export function cameraFelt(layout: DungeonLayout, feet: () => number) {
  const felt = feltAt(layout, feet);
  const storey = digOf(layout)?.storeys.find((each) => each.pit);
  const found = storey?.pit;
  if (!storey || !found) return felt;
  const [x, y] = found.at;
  const [halfX, halfY] = [found.half[0] + CANVAS.past, found.half[1] + CANVAS.past];
  const ground = (atX: number, atY: number, z?: number) => {
    const below = felt.ground(atX, atY, z);
    const [east, south] = [(atX - x + halfX) / (2 * halfX), (atY - y + halfY) / (2 * halfY)];
    if (below === null || Math.abs(below - storey.floor) > 0.5 || east < 0 || east > 1 || south < 0 || south > 1)
      return below;
    // The highest of the sheets lying over the point.
    let top = found.kerb;
    CANVAS.sheets.forEach((rise, sheet) => {
      if (east >= sheet / 3 - 0.03 && east <= (sheet + 1) / 3 + 0.03)
        top = Math.max(top, clothHeight(found, rise, east, south, sheet));
    });
    return Math.max(below, storey.floor + top);
  };
  return { ...felt, ground };
}
