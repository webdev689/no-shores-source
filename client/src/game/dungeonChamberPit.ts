// The great pit's pieces drawn (dungeonChambers.ts draws a chamber): its railing, its shored hollow, the headframe
// and great wheel over it, the ladder, the cage on its rope, the cart rails and cart, the winch and the lantern posts;
// the cage, the cart, the winch and a post's lantern the owner's CC0 pick for it where its pack has come.
import type { MeshBuilder } from '../models/model.ts';
import { type ChamberLayout, type ChamberPieceLaid } from './dungeonChamberLaid.ts';
import { COLOUR, face } from './dungeonMesh.ts';
import { beam, digLantern, standing } from './dungeonDigShapes.ts';
import { block, outFace } from './dungeonShapes.ts';
import { cc0ChamberPick } from './dungeonCc0Chambers.ts';
import { type Point, type Pictures, type Seen, ROPE, seenOf, pointAt, lying, unitOf } from './dungeonChamberShapes.ts';

/** How far apart the great pit's rails stand at most (m), so a railing of any height reads as the timber cage a body
 *  climbs and is stopped by, the pit seen between its rails. */
const RAILS_APART_M = 1.2;

/** The great pit's railing: timber posts round its edge from its solid's foot to its head, and rails between them from
 *  half a metre up to its head, no more than RAILS_APART_M apart. */
export function railing(mesh: MeshBuilder, piece: ChamberPieceLaid, pictures: Pictures): void {
  const [minX, minY, maxX, maxY, bottom, top] = piece.box;
  const [lowest, highest] = [bottom + 0.5, top - 0.05];
  const gaps = Math.max(1, Math.ceil((highest - lowest) / RAILS_APART_M));
  const rails = Array.from({ length: gaps + 1 }, (_unused, nth) => lowest + ((highest - lowest) * nth) / gaps);
  const corners: Point[] = [
    [minX + 0.08, minY + 0.08, 0],
    [maxX - 0.08, minY + 0.08, 0],
    [maxX - 0.08, maxY - 0.08, 0],
    [minX + 0.08, maxY - 0.08, 0],
  ];
  corners.forEach((corner, nth) => {
    const next = corners[(nth + 1) % 4]!;
    const middle: Point = [(corner[0] + next[0]) / 2, (corner[1] + next[1]) / 2, 0];
    for (const post of [corner, middle])
      block(mesh, pictures.timber, [post[0] - 0.07, post[1] - 0.07, post[0] + 0.07, post[1] + 0.07], bottom, top);
    for (const up of rails) beam(mesh, pictures.timber, [corner[0], corner[1], up], [next[0], next[1], up], 0.09, 0.09);
  });
}

/** The great pit's hollow: rock walls falling from the floor's edge far down, shored with planks and posts. */
export function hollow(mesh: MeshBuilder, piece: ChamberPieceLaid, pictures: Pictures): void {
  const [minX, minY, maxX, maxY, bottom, top] = piece.box;
  const corners: Point[] = [
    [minX, minY, 0],
    [maxX, minY, 0],
    [maxX, maxY, 0],
    [minX, maxY, 0],
  ];
  const middle: Point = [(minX + maxX) / 2, (minY + maxY) / 2, (bottom + top) / 2];
  corners.forEach((corner, nth) => {
    const next = corners[(nth + 1) % 4]!;
    outFace(
      mesh,
      pictures.stone,
      [
        [corner[0], corner[1], top],
        [next[0], next[1], top],
        [next[0], next[1], bottom],
        [corner[0], corner[1], bottom],
      ],
      [2 * corner[0] - middle[0], 2 * corner[1] - middle[1], middle[2]],
    );
    const inward = unitOf([middle[0] - corner[0], middle[1] - corner[1], 0]);
    const [nearX, nearY] = [corner[0] + inward[0] * 0.12, corner[1] + inward[1] * 0.12];
    const [farX, farY] = [next[0] + inward[0] * 0.12, next[1] + inward[1] * 0.12];
    for (let up = top - 0.4; up > bottom + 1; up -= 1.6)
      beam(mesh, pictures.timber, [nearX, nearY, up], [farX, farY, up], 0.08, 0.28);
    beam(mesh, pictures.timber, [nearX, nearY, top], [nearX, nearY, bottom + 1], 0.2, 0.2);
  });
  face(
    mesh,
    [COLOUR.soot, 0],
    [
      [minX, minY, bottom],
      [minX, maxY, bottom],
      [maxX, maxY, bottom],
      [maxX, minY, bottom],
    ],
    [0, 0, 1],
    bottom,
  );
}

/** Where a chamber's great wheel's top stands, which its ropes run over; its headframe's middle where it has none. */
function wheelTop(chamber: ChamberLayout): Point | null {
  const frame = chamber.pieces.find((piece) => piece.kind === 'headframe');
  if (!frame) return null;
  const seen = seenOf(frame);
  return pointAt(seen, 0, 0, seen.top - 0.15);
}

/** The headframe over the pit: four legs leaning in from its corners, braced, and the great wheel on top. */
export function headframe(mesh: MeshBuilder, piece: ChamberPieceLaid, pictures: Pictures): void {
  const seen = seenOf(piece);
  const [long, wide] = [seen.long / 2 - 0.25, seen.wide / 2 - 0.25];
  const legs = [-1, 1].flatMap((ahead) => [-1, 1].map((side) => [ahead, side] as const));
  const foot = ([ahead, side]: readonly [number, number]) => pointAt(seen, ahead * long, side * wide, seen.bottom);
  const head = ([ahead, side]: readonly [number, number]) => pointAt(seen, ahead * 0.5, side * 0.9, seen.top - 1.2);
  const share = (from: Point, to: Point, part: number): Point => [
    from[0] + (to[0] - from[0]) * part,
    from[1] + (to[1] - from[1]) * part,
    from[2] + (to[2] - from[2]) * part,
  ];
  for (const leg of legs) beam(mesh, pictures.timber, foot(leg), head(leg), 0.3, 0.3);
  for (const part of [0.35, 0.7])
    for (let nth = 0; nth < 4; nth++) {
      const [one, two] = [legs[nth]!, legs[[1, 3, 0, 2][nth]!]!];
      beam(mesh, pictures.timber, share(foot(one), head(one), part), share(foot(two), head(two), part), 0.16, 0.16);
    }
  for (const side of [-0.9, 0.9])
    beam(
      mesh,
      pictures.timber,
      pointAt(seen, -0.7, side, seen.top - 1.1),
      pointAt(seen, 0.7, side, seen.top - 1.1),
      0.24,
      0.24,
    );
  // The great wheel turns toward the winch, its axle across.
  const hub = pointAt(seen, 0, 0, seen.top - 1.05);
  const rim = (nth: number, reach: number): Point => {
    const turn = (nth / 16) * Math.PI * 2;
    return [
      hub[0] + seen.ahead[0] * Math.cos(turn) * reach,
      hub[1] + seen.ahead[1] * Math.cos(turn) * reach,
      hub[2] + Math.sin(turn) * reach,
    ];
  };
  for (let nth = 0; nth < 16; nth++) {
    beam(mesh, pictures.iron, rim(nth, 0.95), rim(nth + 1, 0.95), 0.14, 0.1);
    if (nth % 2 === 0) beam(mesh, pictures.timber, hub, rim(nth, 0.92), 0.06, 0.06);
  }
  beam(mesh, pictures.iron, pointAt(seen, 0, -1.0, hub[2]), pointAt(seen, 0, 1.0, hub[2]), 0.1, 0.1);
}

/** A ladder down the pit's near wall: two rails and a rung every 30 cm. */
export function ladder(mesh: MeshBuilder, piece: ChamberPieceLaid, pictures: Pictures): void {
  const seen = seenOf(piece);
  for (const side of [-0.25, 0.25])
    beam(mesh, pictures.timber, pointAt(seen, 0, side, seen.bottom + 2), pointAt(seen, 0, side, seen.top), 0.06, 0.08);
  for (let up = seen.top - 0.3; up > seen.bottom + 2; up -= 0.3)
    beam(mesh, pictures.timber, pointAt(seen, 0, -0.25, up), pointAt(seen, 0, 0.25, up), 0.04, 0.04);
}

/** The cage on its rope under the great wheel: iron bars round an open frame, or the CC0 hoist hanging in its
 *  place, its rope up over the wheel. */
export function cage(mesh: MeshBuilder, piece: ChamberPieceLaid, pictures: Pictures, chamber: ChamberLayout): void {
  const seen = seenOf(piece);
  if (!cc0ChamberPick(mesh, pictures.cc0, piece, pictures.trim)) cageBars(mesh, seen, pictures);
  const top = wheelTop(chamber);
  if (top)
    beam(
      mesh,
      ROPE,
      pointAt(seen, 0, 0, seen.top),
      [top[0] - seen.ahead[0] * 0.95, top[1] - seen.ahead[1] * 0.95, top[2] - 0.9],
      0.04,
      0.04,
    );
}

/** The cage's own iron bars round its open frame, on a timber floor. */
function cageBars(mesh: MeshBuilder, seen: Seen, pictures: Pictures): void {
  const [long, wide] = [seen.long / 2, seen.wide / 2];
  const corner = (ahead: number, side: number, up: number) => pointAt(seen, ahead * long, side * wide, up);
  const ring = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ] as const;
  ring.forEach(([ahead, side], nth) => {
    const [nextAhead, nextSide] = ring[(nth + 1) % 4]!;
    beam(mesh, pictures.iron, corner(ahead, side, seen.bottom), corner(ahead, side, seen.top), 0.06, 0.06);
    for (const up of [seen.bottom, (seen.bottom + seen.top) / 2, seen.top])
      beam(mesh, pictures.iron, corner(ahead, side, up), corner(nextAhead, nextSide, up), 0.05, 0.05);
    for (const part of [0.25, 0.5, 0.75]) {
      const [x, y] = pointAt(
        seen,
        (ahead + (nextAhead - ahead) * part) * long,
        (side + (nextSide - side) * part) * wide,
        0,
      );
      beam(mesh, pictures.iron, [x, y, seen.bottom], [x, y, seen.top], 0.025, 0.025);
    }
  });
  block(
    mesh,
    pictures.timber,
    [
      seen.middle[0] - long + 0.05,
      seen.middle[1] - wide + 0.05,
      seen.middle[0] + long - 0.05,
      seen.middle[1] + wide - 0.05,
    ],
    seen.bottom,
    seen.bottom + 0.06,
  );
}

/** The cart rails round the pit: two iron rails on timber sleepers along each side of their loop. */
export function rails(mesh: MeshBuilder, piece: ChamberPieceLaid, pictures: Pictures): void {
  const [minX, minY, maxX, maxY, bottom] = piece.box;
  const corners: Point[] = [
    [minX, minY, 0],
    [maxX, minY, 0],
    [maxX, maxY, 0],
    [minX, maxY, 0],
  ];
  corners.forEach((corner, nth) => {
    const next = corners[(nth + 1) % 4]!;
    const length = Math.hypot(next[0] - corner[0], next[1] - corner[1]);
    const [ahead, side] = [
      [(next[0] - corner[0]) / length, (next[1] - corner[1]) / length],
      [0, 0],
    ];
    side[0] = -ahead[1]!;
    side[1] = ahead[0]!;
    const point = (along: number, off: number, up: number): Point => [
      corner[0] + ahead[0]! * along + side[0]! * off,
      corner[1] + ahead[1]! * along + side[1]! * off,
      up,
    ];
    for (let along = 0.4; along < length; along += 0.8)
      beam(mesh, pictures.timber, point(along, -0.55, bottom + 0.03), point(along, 0.55, bottom + 0.03), 0.18, 0.06);
    for (const off of [-0.35, 0.35])
      beam(mesh, pictures.iron, point(-0.35, off, bottom + 0.09), point(length + 0.35, off, bottom + 0.09), 0.05, 0.06);
  });
}

/** An ore cart on the rails: a timber tub flaring up from its iron wheels, banded with iron; or the CC0 cart. */
export function cart(mesh: MeshBuilder, piece: ChamberPieceLaid, pictures: Pictures): void {
  if (cc0ChamberPick(mesh, pictures.cc0, piece, pictures.trim)) return;
  const seen = seenOf(piece);
  const [x, y] = seen.middle;
  const [halfX, halfY] = [
    Math.abs(seen.ahead[0]) * seen.long + Math.abs(seen.aside[0]) * seen.wide,
    Math.abs(seen.ahead[1]) * seen.long + Math.abs(seen.aside[1]) * seen.wide,
  ].map((size) => size / 2) as [number, number];
  const lift = seen.bottom + 0.3;
  const low = [x - halfX * 0.8, y - halfY * 0.8, x + halfX * 0.8, y + halfY * 0.8] as const;
  const high = [x - halfX, y - halfY, x + halfX, y + halfY] as const;
  block(mesh, pictures.timber, low, lift - 0.02, lift + 0.02);
  for (const [one, two] of [[low, high]] as const) {
    face(
      mesh,
      pictures.timber,
      [
        [one[0], one[1], lift],
        [one[2], one[1], lift],
        [two[2], two[1], seen.top],
        [two[0], two[1], seen.top],
      ],
      [0, -1, 0.3],
      seen.top,
    );
    face(
      mesh,
      pictures.timber,
      [
        [one[2], one[3], lift],
        [one[0], one[3], lift],
        [two[0], two[3], seen.top],
        [two[2], two[3], seen.top],
      ],
      [0, 1, 0.3],
      seen.top,
    );
    face(
      mesh,
      pictures.timber,
      [
        [one[0], one[3], lift],
        [one[0], one[1], lift],
        [two[0], two[1], seen.top],
        [two[0], two[3], seen.top],
      ],
      [-1, 0, 0.3],
      seen.top,
    );
    face(
      mesh,
      pictures.timber,
      [
        [one[2], one[1], lift],
        [one[2], one[3], lift],
        [two[2], two[3], seen.top],
        [two[2], two[1], seen.top],
      ],
      [1, 0, 0.3],
      seen.top,
    );
  }
  for (const up of [lift + 0.15, seen.top - 0.06]) {
    const grow = 0.8 + ((up - lift) / (seen.top - lift)) * 0.2 + 0.01;
    const ring: Point[] = [
      [x - halfX * grow, y - halfY * grow, up],
      [x + halfX * grow, y - halfY * grow, up],
      [x + halfX * grow, y + halfY * grow, up],
      [x - halfX * grow, y + halfY * grow, up],
    ];
    ring.forEach((corner, nth) => beam(mesh, pictures.iron, corner, ring[(nth + 1) % 4]!, 0.02, 0.06));
  }
  for (const ahead of [-0.32, 0.32])
    for (const side of [-0.35, 0.35]) {
      const hub = pointAt(seen, ahead * seen.long, side * seen.wide, seen.bottom + 0.17);
      lying(
        mesh,
        pictures.iron,
        [hub[0] - seen.aside[0] * 0.04, hub[1] - seen.aside[1] * 0.04, hub[2]],
        [hub[0] + seen.aside[0] * 0.04, hub[1] + seen.aside[1] * 0.04, hub[2]],
        [
          [0, 0],
          [0.17, 0],
          [0.17, 1],
          [0, 1],
        ],
      );
    }
}

/** The winch past the rails: a drum on two timber cheeks and a crank, or the CC0 covered well; its rope up to the
 *  great wheel. */
export function winch(mesh: MeshBuilder, piece: ChamberPieceLaid, pictures: Pictures, chamber: ChamberLayout): void {
  const seen = seenOf(piece);
  const from = cc0ChamberPick(mesh, pictures.cc0, piece, pictures.trim) ?? winchDrum(mesh, seen, pictures);
  const top = wheelTop(chamber);
  if (top)
    beam(mesh, ROPE, from, [top[0] + seen.ahead[0] * 0.95, top[1] + seen.ahead[1] * 0.95, top[2] - 0.9], 0.04, 0.04);
}

/** The winch's own drum on two timber cheeks, and its crank; where its rope leaves the drum. */
function winchDrum(mesh: MeshBuilder, seen: Seen, pictures: Pictures): Point {
  const half = seen.wide / 2 - 0.08;
  for (const side of [-half, half])
    standing(mesh, pictures.timber, pointAt(seen, 0, side, seen.bottom), seen.turn, [
      seen.long,
      0.12,
      seen.top - seen.bottom,
    ]);
  const axle = seen.top - 0.45;
  lying(mesh, pictures.timber, pointAt(seen, 0, -half + 0.06, axle), pointAt(seen, 0, half - 0.06, axle), [
    [0.08, 0],
    [0.3, 0.02],
    [0.28, 0.5],
    [0.3, 0.98],
    [0.08, 1],
  ]);
  beam(mesh, pictures.iron, pointAt(seen, 0, half, axle), pointAt(seen, 0, half + 0.2, axle), 0.05, 0.05);
  beam(mesh, pictures.iron, pointAt(seen, 0, half + 0.2, axle), pointAt(seen, 0.1, half + 0.2, axle - 0.4), 0.04, 0.04);
  return pointAt(seen, 0, 0, axle + 0.28);
}

/** A lantern, or the CC0 lantern, on a timber post at the pit's corner, burning where its glow is. */
export function post(mesh: MeshBuilder, piece: ChamberPieceLaid, pictures: Pictures): void {
  const [minX, minY, maxX, maxY, bottom, top] = piece.box;
  block(mesh, pictures.timber, [minX, minY, maxX, maxY], bottom, top - 0.4);
  if (!cc0ChamberPick(mesh, pictures.cc0, piece, pictures.trim))
    digLantern(mesh, [(minX + maxX) / 2, (minY + maxY) / 2, top - 0.15], top + 0.1);
}
