// The sunken ship's pieces drawn (dungeonChambers.ts draws a chamber): its hull keeled over and half buried, the keel
// past its upturned side, the breach, the mast's stump and its spar across the cave, the spilt barrels, the hold's
// lantern (the owner's CC0 lantern where its pack has come) and the fungus on the wreck.
import type { MeshBuilder } from '../models/model.ts';
import { cc0ChamberPick } from './dungeonCc0Chambers.ts';
import { type ChamberLayout, type ChamberPieceLaid } from './dungeonChamberLaid.ts';
import { beam, digLantern, stone } from './dungeonDigShapes.ts';
import { framed, lathe, outFace, seeded, sideWay } from './dungeonShapes.ts';
import {
  type Point,
  type Pictures,
  ROLL,
  PITCH,
  FUNGUS,
  seenOf,
  pointAt,
  lying,
  crossOf,
  unitOf,
} from './dungeonChamberShapes.ts';

/** The sunken ship's hull: planked from keel to gunwale along its length, its bow toward the chamber's far end,
 *  rolled over away from the breach in its upturned side and its stern sunk into the floor; ribs inside it and a
 *  keel and stem. */
export function hull(mesh: MeshBuilder, piece: ChamberPieceLaid, pictures: Pictures, chamber: ChamberLayout): void {
  const [minX, minY, maxX, maxY, bottom] = piece.box;
  const floor = bottom + 1.2;
  const [east, south] = sideWay(chamber.far);
  const forward: Point = [east, south, 0];
  const across: Point = [-south, east, 0];
  const [openEast, openSouth] = sideWay(piece.facing);
  const open = Math.sign(across[0] * openEast + across[1] * openSouth) || 1;
  const roll = open * ROLL;
  const sideRolled: Point = [across[0] * Math.cos(roll), across[1] * Math.cos(roll), Math.sin(roll)];
  const upRolled: Point = [-across[0] * Math.sin(roll), -across[1] * Math.sin(roll), Math.cos(roll)];
  const ahead: Point = unitOf([
    forward[0] * Math.cos(PITCH) + upRolled[0] * Math.sin(PITCH),
    forward[1] * Math.cos(PITCH) + upRolled[1] * Math.sin(PITCH),
    upRolled[2] * Math.sin(PITCH),
  ]);
  const up = crossOf(ahead, sideRolled);
  const length = Math.abs(east) * (maxX - minX) + Math.abs(south) * (maxY - minY);
  const breadth = Math.abs(east) * (maxY - minY) + Math.abs(south) * (maxX - minX);
  const ship = framed(mesh, [(minX + maxX) / 2, (minY + maxY) / 2, floor], ahead, sideRolled, up);
  const half = length / 2;
  const breach = chamber.pieces.find((each) => each.kind === 'breach');
  const gap = breach ? seenOf({ ...breach, facing: chamber.far }) : null;
  const gapAt = gap ? (gap.middle[0] - (minX + maxX) / 2) * east + (gap.middle[1] - (minY + maxY) / 2) * south : 0;
  // Each station's half-breadth: full amidships, closing to the stem at the bow, a little at the stern.
  const beamAt = (x: number) => {
    const share = x / half;
    const bow = share > 0.35 ? Math.sqrt(Math.max(0, 1 - ((share - 0.35) / 0.65) ** 2)) : 1;
    return (breadth / 2) * bow * (share < -0.8 ? 0.9 + (share + 1) * 0.5 : 1);
  };
  const profile = [
    [0.05, -1.1],
    [0.45, -0.85],
    [0.8, -0.3],
    [0.97, 0.5],
    [1, 1.4],
    [0.96, 2.3],
  ] as const;
  const stations = 14;
  for (let step = 0; step < stations; step++) {
    const [from, to] = [-half + (step / stations) * length, -half + ((step + 1) / stations) * length];
    for (const side of [-1, 1])
      for (let rung = 0; rung + 1 < profile.length; rung++) {
        const [low, high] = [profile[rung]!, profile[rung + 1]!];
        const broken =
          gap && side === open && rung >= 2 && rung <= 3 && to > gapAt - gap.wide / 2 && from < gapAt + gap.wide / 2;
        if (broken) continue;
        const corner = (x: number, [share, z]: readonly [number, number]): Point => [x, side * beamAt(x) * share, z];
        const corners = [corner(from, low), corner(to, low), corner(to, high), corner(from, high)];
        outFace(ship, pictures.timber, corners, [(from + to) / 2, 0, 0.6]);
        outFace(ship, pictures.timber, corners, [(from + to) / 2, side * breadth, 0.6]);
      }
    if (step % 2 === 1)
      for (const side of [-1, 1])
        for (let rung = 0; rung + 1 < profile.length; rung++) {
          const [low, high] = [profile[rung]!, profile[rung + 1]!];
          beam(
            ship,
            pictures.timber,
            [from, side * (beamAt(from) * low[0] - 0.08), low[1]],
            [from, side * (beamAt(from) * high[0] - 0.08), high[1]],
            0.12,
            0.12,
          );
        }
  }
  beam(ship, pictures.timber, [-half, 0, -1.15], [half, 0, -1.15], 0.3, 0.3);
  beam(ship, pictures.timber, [half - 0.1, 0, -1.15], [half + 0.5, 0, 3.0], 0.28, 0.28);
  for (const side of [-1, 1])
    beam(
      ship,
      pictures.timber,
      [-half, side * beamAt(-half) * 0.96, 2.3],
      [half * 0.9, side * beamAt(half * 0.9) * 0.96, 2.3],
      0.16,
      0.12,
    );
  // The stern sunk into the floor: earth heaped against it.
  for (let nth = 0; nth < 5; nth++) {
    const where = [floorX(minX, maxX, east, half, nth, across), floorY(minY, maxY, south, half, nth, across)] as const;
    stone(mesh, pictures.floor, [where[0], where[1], floor], [1.3, 1.0, 0.55], nth * 0.9, 60 + nth);
  }
}

/** Where the earth over a sunk stern heaps: round the hull's near end, across it. */
function floorX(minX: number, maxX: number, east: number, half: number, nth: number, across: Point): number {
  return (minX + maxX) / 2 - east * (half - 0.4) + across[0] * (nth - 2) * 1.1;
}
function floorY(minY: number, maxY: number, south: number, half: number, nth: number, across: Point): number {
  return (minY + maxY) / 2 - south * (half - 0.4) + across[1] * (nth - 2) * 1.1;
}

/** The ship's keel showing past its upturned side: a heavy timber, iron bolts through it. */
export function keel(mesh: MeshBuilder, piece: ChamberPieceLaid, pictures: Pictures): void {
  const [minX, minY, maxX, maxY, bottom, top] = piece.box;
  const alongX = maxX - minX >= maxY - minY;
  const [middleX, middleY] = [(minX + maxX) / 2, (minY + maxY) / 2];
  const ends: [Point, Point] = alongX
    ? [
        [minX, middleY, (bottom + top) / 2],
        [maxX, middleY, (bottom + top) / 2],
      ]
    : [
        [middleX, minY, (bottom + top) / 2],
        [middleX, maxY, (bottom + top) / 2],
      ];
  beam(mesh, pictures.timber, ends[0], ends[1], alongX ? maxY - minY : maxX - minX, top - bottom);
  for (let share = 0.15; share < 1; share += 0.25) {
    const bolt: Point = [
      ends[0][0] + (ends[1][0] - ends[0][0]) * share,
      ends[0][1] + (ends[1][1] - ends[0][1]) * share,
      top,
    ];
    lathe(
      mesh,
      pictures.iron,
      [bolt[0], bolt[1]],
      [
        [0, top],
        [0.05, top],
        [0.05, top + 0.03],
        [0, top + 0.03],
      ],
      6,
    );
  }
}

/** The breach: splintered plank ends round the hole in the hull's upturned side. */
export function breach(mesh: MeshBuilder, piece: ChamberPieceLaid, pictures: Pictures): void {
  const seen = seenOf(piece);
  const [x, y] = seen.middle;
  for (let nth = 0; nth < 7; nth++) {
    const side = (nth % 2 === 0 ? -1 : 1) * (seen.wide / 2 + 0.05);
    const up = seen.bottom + 0.4 + nth * 0.32;
    const reach = 0.3 + seeded(x, y, nth) * 0.45;
    beam(
      mesh,
      pictures.timber,
      pointAt(seen, 0, side, up),
      pointAt(seen, -0.25, side - Math.sign(side) * reach, up + 0.1),
      0.06,
      0.2,
    );
  }
}

/** The mast's stump in the hold: a round spar broken off in splinters, banded with iron. */
export function mast(mesh: MeshBuilder, piece: ChamberPieceLaid, pictures: Pictures): void {
  const seen = seenOf(piece);
  const [x, y] = seen.middle;
  lathe(
    mesh,
    pictures.timber,
    [x, y],
    [
      [0.25, seen.bottom],
      [0.22, seen.bottom + 0.2],
      [0.2, seen.top - 0.3],
      [0.08, seen.top],
      [0, seen.top - 0.15],
    ],
    9,
  );
  lathe(
    mesh,
    pictures.iron,
    [x, y],
    [
      [0.215, seen.bottom + 0.9],
      [0.215, seen.bottom + 1.0],
    ],
    9,
  );
}

/** The mast's spar fallen across the cave: a long round timber, iron-banded, broken at the hull. */
export function spar(mesh: MeshBuilder, piece: ChamberPieceLaid, pictures: Pictures): void {
  const seen = seenOf(piece);
  const radius = (seen.top - seen.bottom) / 2;
  const from = pointAt(seen, -seen.long / 2, 0, seen.bottom + radius);
  const to = pointAt(seen, seen.long / 2, 0, seen.bottom + radius);
  lying(mesh, pictures.timber, from, to, [
    [radius * 0.5, 0],
    [radius * 0.95, 0.06],
    [radius, 0.5],
    [radius * 0.8, 1],
    [0, 1],
  ]);
  for (const share of [0.3, 0.6]) {
    const band = pointAt(seen, -seen.long / 2 + seen.long * share, 0, seen.bottom + radius);
    lying(
      mesh,
      pictures.iron,
      [band[0] - seen.ahead[0] * 0.05, band[1] - seen.ahead[1] * 0.05, band[2]],
      [band[0] + seen.ahead[0] * 0.05, band[1] + seen.ahead[1] * 0.05, band[2]],
      [
        [0, 0],
        [radius + 0.02, 0],
        [radius + 0.02, 1],
        [0, 1],
      ],
    );
  }
}

/** A barrel spilt in the hold: staved and hooped, standing, or lying along the way it faces where it is low. */
export function barrel(mesh: MeshBuilder, piece: ChamberPieceLaid, pictures: Pictures): void {
  const seen = seenOf(piece);
  const tall = seen.top - seen.bottom;
  const shape = (radius: number) =>
    [
      [0, 0],
      [radius * 0.85, 0],
      [radius, 0.5],
      [radius * 0.85, 1],
      [0, 1],
    ] as const;
  if (tall < seen.long) {
    const radius = tall / 2;
    const [from, to] = [
      pointAt(seen, -seen.long / 2, 0, seen.bottom + radius),
      pointAt(seen, seen.long / 2, 0, seen.bottom + radius),
    ];
    lying(mesh, pictures.timber, from, to, shape(radius));
    return;
  }
  const radius = Math.min(seen.long, seen.wide) / 2;
  const [x, y] = seen.middle;
  lathe(
    mesh,
    pictures.timber,
    [x, y],
    shape(radius).map(([reach, share]) => [reach, seen.bottom + share * tall] as const),
    10,
  );
  for (const share of [0.15, 0.85])
    lathe(
      mesh,
      pictures.iron,
      [x, y],
      [
        [radius * 0.93, seen.bottom + share * tall - 0.03],
        [radius * 0.93, seen.bottom + share * tall + 0.03],
      ],
      10,
    );
}

/** The lantern, or the CC0 lantern, hung in the hold from a deck beam left across it, rolled with the hull. */
export function lantern(mesh: MeshBuilder, piece: ChamberPieceLaid, pictures: Pictures, chamber: ChamberLayout): void {
  const seen = seenOf(piece);
  const [x, y] = seen.middle;
  const hullPiece = chamber.pieces.find((each) => each.kind === 'hull');
  const [openEast, openSouth] = hullPiece ? sideWay(hullPiece.facing) : [0, 0];
  const hook = seen.bottom + 0.55;
  const lean = Math.tan(ROLL) * 2.6;
  beam(
    mesh,
    pictures.timber,
    [x - openEast * 2.6, y - openSouth * 2.6, hook + 0.1 - lean],
    [x + openEast * 2.6, y + openSouth * 2.6, hook + 0.1 + lean],
    0.2,
    0.2,
  );
  if (!cc0ChamberPick(mesh, pictures.cc0, piece, pictures.trim)) digLantern(mesh, [x, y, seen.bottom + 0.2], hook);
}

/** Fungus glowing on the wreck: a cluster of pale caps on thin stems. */
export function fungus(mesh: MeshBuilder, piece: ChamberPieceLaid): void {
  const seen = seenOf(piece);
  const [x, y] = seen.middle;
  for (let nth = 0; nth < 6; nth++) {
    const [offX, offY] = [(seeded(x, y, nth) - 0.5) * 0.6, (seeded(x, y, nth + 9) - 0.5) * 0.6];
    const tall = 0.08 + seeded(x, y, nth + 17) * 0.22;
    const cap = 0.05 + seeded(x, y, nth + 23) * 0.08;
    lathe(
      mesh,
      FUNGUS,
      [x + offX, y + offY],
      [
        [0.015, seen.bottom],
        [0.015, seen.bottom + tall],
        [cap, seen.bottom + tall],
        [0, seen.bottom + tall + cap * 0.7],
      ],
      6,
    );
  }
}
