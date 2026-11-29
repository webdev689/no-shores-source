// The Tithe's pit drawn (`dungeonDig.ts` lays it on the cells the rules keep solid): a hollow falling away under the
// floor, its rock walls shored with planks and a ladder going down into the cold light at its bottom; a timber kerb
// round its edge as high as the rules' solid, spoil heaped against it; three sheets of canvas over it resting on the
// kerb, their edges lifted off it here and there, so the cold light under them seeps out all round; ropes over them
// staked out round it; shear legs over it with a block and its rope down under the canvas; the ledgers on their crates
// and lectern by it, and a lantern on a post. What lies in the pit is never shown.
import type { MeshBuilder } from '../models/model.ts';
import { layModel } from './entrances.ts';
import { COLOUR, IRON, face } from './dungeonMesh.ts';
import type { PropTable } from '../models/tables.ts';
import { propModel } from '../models/props.ts';
import { LEDGER_PROPS, PIT_DEEP_M, POST_ARM_M, POST_LAMP_M, type Pit, SHEAR_HEAD_M, shearFeet } from './dungeonDig.ts';
import { beam, digLantern, drawer, SOOT, standing, stone } from './dungeonDigShapes.ts';

type Point = readonly [number, number, number];
type Picture = readonly [number, number];

/** How the canvas rides over the pit: how far past the kerb its edge reaches, how high its edge is lifted off the kerb
 *  at most, and how high over the floor each sheet's middle is drawn up (m). */
const CANVAS = { past: 0.12, lift: 0.14, sheets: [0.85, 1.05, 0.9] } as const;
/** The kerb: how wide its timbers are (m). */
const KERB_WIDE_M = 0.24;

/** The pit, its middle `found.at`, from its own floor (0). */
export function pitMesh(mesh: MeshBuilder, found: Pit, timber: Picture, rock: Picture, props: PropTable): void {
  hollow(mesh, found, timber, rock);
  kerb(mesh, found, timber, rock);
  canvas(mesh, found, timber);
  shearLegs(mesh, found, timber);
  ledgers(mesh, found, timber, props);
}

/** The square ring round the pit at `out` past its edge (negative inside), as four sides each from corner to corner
 *  clockwise from the north-west, with each side's outward normal. */
function sides(found: Pit, out: number): readonly (readonly [Point, Point, Point])[] {
  const [x, y] = found.at;
  const [halfX, halfY] = [found.half[0] + out, found.half[1] + out];
  const corners: Point[] = [
    [x - halfX, y - halfY, 0],
    [x + halfX, y - halfY, 0],
    [x + halfX, y + halfY, 0],
    [x - halfX, y + halfY, 0],
  ];
  const normals: Point[] = [
    [0, -1, 0],
    [1, 0, 0],
    [0, 1, 0],
    [-1, 0, 0],
  ];
  return corners.map((corner, nth) => [corner, corners[(nth + 1) % 4]!, normals[nth]!] as const);
}

const lerp = (from: Point, to: Point, share: number): Point => [
  from[0] + (to[0] - from[0]) * share,
  from[1] + (to[1] - from[1]) * share,
  from[2] + (to[2] - from[2]) * share,
];
const atHeight = (point: Point, up: number): Point => [point[0], point[1], up];

/** The hollow: rock walls falling away from the floor's edge to a bottom lost in the cold light, shored with planks
 *  across them, and a ladder down its west wall. */
function hollow(mesh: MeshBuilder, found: Pit, timber: Picture, rock: Picture): void {
  const deep = -PIT_DEEP_M;
  // Its bottom is the cold light itself, too deep to make out: what lies there is never shown.
  const ground: Picture = [COLOUR.hum, 0];
  for (const [from, to, out] of sides(found, 0)) {
    const inward: Point = [-out[0], -out[1], 0];
    face(mesh, rock, [atHeight(from, 0), atHeight(to, 0), atHeight(to, deep), atHeight(from, deep)], inward, 0);
    for (const plank of [-0.35, -1.25, -2.2])
      beam(mesh, timber, atHeight(lerp(from, to, 0.04), plank), atHeight(lerp(from, to, 0.96), plank), 0.06, 0.26);
  }
  const [x, y] = found.at;
  const [halfX, halfY] = found.half;
  face(
    mesh,
    ground,
    [
      [x - halfX, y - halfY, deep],
      [x + halfX, y - halfY, deep],
      [x + halfX, y + halfY, deep],
      [x - halfX, y + halfY, deep],
    ],
    [0, 0, 1],
    deep,
  );
  // The ladder leans on the west wall, its feet out from it on the bottom, its head at the kerb.
  for (const rail of [-0.22, 0.22]) {
    const foot: Point = [x - halfX + 0.75, y + rail, deep];
    const head: Point = [x - halfX + 0.12, y + rail, 0.35];
    beam(mesh, timber, foot, head, 0.07, 0.07);
  }
  for (let rung = 1; rung < 11; rung++) {
    const share = rung / 11;
    const middle = lerp([x - halfX + 0.75, y, deep], [x - halfX + 0.12, y, 0.35], share);
    beam(mesh, timber, [middle[0], y - 0.22, middle[2]], [middle[0], y + 0.22, middle[2]], 0.05, 0.05);
  }
}

/** The kerb round the pit's edge, two courses of timber with a post at each corner, as high as the rules' solid,
 *  and spoil heaped against its foot outside. */
function kerb(mesh: MeshBuilder, found: Pit, timber: Picture, rock: Picture): void {
  const middle = -KERB_WIDE_M / 2;
  const courses = [found.kerb * 0.25, found.kerb * 0.72];
  for (const [from, to] of sides(found, middle)) {
    for (const course of courses)
      beam(mesh, timber, atHeight(from, course), atHeight(to, course), KERB_WIDE_M, found.kerb * 0.46);
    beam(mesh, timber, atHeight(from, 0), atHeight(from, found.kerb + 0.14), 0.2, 0.2);
    beam(
      mesh,
      SOOT,
      atHeight(lerp(from, to, 0.5), found.kerb * 0.5),
      atHeight(lerp(from, to, 0.52), found.kerb * 0.5),
      0.27,
      0.3,
    );
  }
  const draw = drawer(Math.round(found.at[0] * 17 + found.at[1] * 71));
  for (const [from, to, out] of sides(found, 0.12))
    for (let piece = 0; piece < 9; piece++) {
      const along = lerp(from, to, (piece + 0.2 + draw() * 0.6) / 9);
      const size = 0.16 + draw() * 0.16;
      const lie: Point = [along[0] + out[0] * draw() * 0.1, along[1] + out[1] * draw() * 0.1, 0];
      stone(
        mesh,
        rock,
        lie,
        [size * 1.6, size, size * 0.7],
        Math.atan2(out[1], out[0]) + Math.PI / 2,
        Math.floor(draw() * 1e6),
      );
    }
}

/** The canvas: three sheets across the pit, each drawn up over a frame in its middle and resting on the kerb at its
 *  edges, lifted off it here and there so the cold light seeps out under them; drawn on both faces, so the light
 *  under it lights its underside. Ropes are thrown over it and staked out round the pit. */
function canvas(mesh: MeshBuilder, found: Pit, timber: Picture): void {
  const [x, y] = found.at;
  const [halfX, halfY] = [found.half[0] + CANVAS.past, found.half[1] + CANVAS.past];
  const cloth: Picture = [COLOUR.canvas, 0];
  const rope: Picture = [COLOUR.rope, 0];
  const grid = 6;
  // How far the edge stands off the kerb along it: waves, so it lifts in a few places and lies in others.
  const lifted = (along: number) => CANVAS.lift * Math.max(0, Math.sin(along * 9.1 + x) * 0.6 + 0.5);
  CANVAS.sheets.forEach((rise, sheet) => {
    const [westShare, eastShare] = [sheet / 3 - 0.03, (sheet + 1) / 3 + 0.03];
    const point = (column: number, row: number): Point => {
      const east = westShare + ((eastShare - westShare) * column) / grid;
      const south = row / grid;
      const [acrossX, acrossY] = [(east - 0.5) * 2, (south - 0.5) * 2];
      const dome = Math.max(0, 1 - acrossY * acrossY) * Math.max(0, 1 - acrossX * acrossX * 0.85);
      const rim = row === 0 || row === grid ? lifted(east * 3 + sheet) : 0;
      const ends = (sheet === 0 && column === 0) || (sheet === 2 && column === grid) ? lifted(south * 3) : 0;
      const base = found.kerb + 0.03 + rim + ends;
      return [x - halfX + east * 2 * halfX, y - halfY + south * 2 * halfY, base + (rise - found.kerb) * dome];
    };
    for (let column = 0; column < grid; column++)
      for (let row = 0; row < grid; row++) {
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
    for (const row of [1, 3, 5])
      for (let column = 0; column < grid; column++)
        beam(mesh, rope, lift(point(column, row), 0.03), lift(point(column + 1, row), 0.03), 0.03, 0.03);
    // The sheet's skirt hanging over the kerb's outer face at its two long edges, short of the floor.
    for (const row of [0, grid]) {
      const out = row === 0 ? -1 : 1;
      for (let column = 0; column < grid; column++) {
        const [from, to] = [point(column, row), point(column + 1, row)];
        const skirt = (corner: Point, drop: number): Point => [corner[0], corner[1] + out * 0.02, corner[2] - drop];
        const corners = [from, to, skirt(to, 0.3), skirt(from, 0.3)];
        face(mesh, cloth, corners, [0, out, 0], 0.3);
        face(mesh, cloth, corners, [0, -out, 0], 0.3);
      }
    }
  });
  // A thread of the cold light along the kerb's inner edge, where it pours up out of the hollow.
  for (const [from, to, out] of sides(found, -KERB_WIDE_M - 0.02))
    face(
      mesh,
      [COLOUR.hum, 0],
      [
        atHeight(from, found.kerb - 0.02),
        atHeight(to, found.kerb - 0.02),
        atHeight(to, found.kerb + 0.025),
        atHeight(from, found.kerb + 0.025),
      ],
      out,
      found.kerb + CANVAS.lift,
    );
  for (let stake = 0; stake < 12; stake++) {
    const turn = (stake / 12) * Math.PI * 2 + 0.2;
    const reach = Math.min(halfX / Math.abs(Math.cos(turn) || 1e-6), halfY / Math.abs(Math.sin(turn) || 1e-6));
    const edge: Point = [x + Math.cos(turn) * reach, y + Math.sin(turn) * reach, found.kerb + 0.08];
    const peg: Point = [x + Math.cos(turn) * (reach + 0.7), y + Math.sin(turn) * (reach + 0.7), 0];
    beam(mesh, timber, peg, [peg[0], peg[1], 0.3], 0.05, 0.05);
    beam(mesh, rope, edge, [peg[0], peg[1], 0.26], 0.022, 0.022);
  }
}

const normalOf = (first: Point, second: Point, third: Point): Point => {
  const [oneX, oneY, oneZ] = [second[0] - first[0], second[1] - first[1], second[2] - first[2]];
  const [twoX, twoY, twoZ] = [third[0] - first[0], third[1] - first[1], third[2] - first[2]];
  const cross: Point = [oneY * twoZ - oneZ * twoY, oneZ * twoX - oneX * twoZ, oneX * twoY - oneY * twoX];
  const length = Math.hypot(...cross) || 1;
  const sign = cross[2] < 0 ? -1 : 1;
  return [(cross[0] / length) * sign, (cross[1] / length) * sign, (cross[2] / length) * sign];
};
const lift = (point: Point, up: number): Point => [point[0], point[1], point[2] + up];

/** Shear legs over the pit, a block hung from their head and its rope going down under the canvas. */
function shearLegs(mesh: MeshBuilder, found: Pit, timber: Picture): void {
  const [x, y] = found.at;
  const head: Point = [x, y, SHEAR_HEAD_M];
  for (const foot of shearFeet(found)) beam(mesh, timber, foot, head, 0.16, 0.16);
  beam(mesh, IRON, [x, y, 3.15], [x, y, 2.8], 0.14, 0.1);
  beam(mesh, [COLOUR.rope, 0], [x, y, 2.8], [x, y, 0.9], 0.03, 0.03);
}

/** The Tithe's ledgers: crates stacked, a book on the top one, the open ledger on its lectern, and a lantern on a
 *  post with an arm out over it. */
function ledgers(mesh: MeshBuilder, found: Pit, timber: Picture, props: PropTable): void {
  for (const [model, crateX, crateY, yaw, stacked] of found.crates) {
    const measure = props[model];
    const forged = propModel(props, model);
    if (!measure || !forged) continue;
    const high = measure.max[1] - measure.min[1];
    layModel(mesh, forged, [crateX, crateY, -measure.min[1] + stacked * high], yaw);
    if (stacked === 1) {
      standing(mesh, [COLOUR.bone, 0], [crateX, crateY, high * 2], yaw, [0.34, 0.26, 0.06]);
      standing(mesh, timber, [crateX + 0.03, crateY, high * 2 + 0.06], yaw + 0.1, [0.36, 0.28, 0.05]);
    }
  }
  const [lecternX, lecternY, lecternYaw] = found.lectern;
  const lectern = props[LEDGER_PROPS.lectern];
  const forged = propModel(props, LEDGER_PROPS.lectern);
  if (lectern && forged) {
    layModel(mesh, forged, [lecternX, lecternY, -lectern.min[1]], lecternYaw);
    const top = lectern.max[1] - lectern.min[1] + 0.02;
    for (const leaf of [-1, 1])
      standing(
        mesh,
        [COLOUR.bone, 0],
        [lecternX + Math.cos(lecternYaw) * leaf * 0.15, lecternY + Math.sin(lecternYaw) * leaf * 0.15, top],
        lecternYaw,
        [0.3, 0.38, 0.03],
        leaf * 0.12,
      );
  }
  const [lampX, lampY] = found.post;
  const [postX, postY] = [lampX - POST_ARM_M, lampY];
  beam(mesh, timber, [postX, postY, 0], [postX, postY, POST_LAMP_M + 0.85], 0.14, 0.14);
  beam(mesh, timber, [postX, postY, POST_LAMP_M + 0.6], [lampX + 0.05, lampY, POST_LAMP_M + 0.6], 0.08, 0.1);
  digLantern(mesh, [lampX, lampY, POST_LAMP_M], POST_LAMP_M + 0.6);
}
