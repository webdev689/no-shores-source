// The Tithe's pit drawn (`dungeonDig.ts` lays it on the cells the rules keep solid): a hollow falling away under the
// floor, its rock walls shored with planks and a ladder going down into the cold light at its bottom; a timber kerb
// round its edge as high as the rules' solid, spoil heaped against it; three sheets of canvas over it resting on the
// kerb, their edges lifted off it here and there, so the cold light under them seeps out all round; ropes over them
// lashed to pegs on the kerb round it; shear legs standing on the kerb with a block and its rope down under the canvas;
// the ledgers on their crates and lectern in the chamber's corner, and a lantern on a post. What lies in the pit is
// never shown.
import type { MeshBuilder } from '../models/model.ts';
import { layModel } from './entrances.ts';
import { COLOUR, IRON, face } from './dungeonMesh.ts';
import type { PropTable } from '../models/tables.ts';
import { propModel } from '../models/props.ts';
import { LEDGER_PROPS, PIT_DEEP_M, POST_ARM_M, POST_LAMP_M, type Pit, SHEAR_HEAD_M, shearFeet } from './dungeonDig.ts';
import { beam, digLantern, drawer, SOOT, standing, stone } from './dungeonDigShapes.ts';
import { CANVAS, canvas, SLIP } from './dungeonCanvas.ts';

type Point = readonly [number, number, number];
type Picture = readonly [number, number];

/** How far along its wall from the slipped corner the ladder stands (m): inside the gap the corner leaves, so from
 *  the kerb beside it the ladder is seen going down. */
export const LADDER_IN_M = 0.85;
/** The kerb: how wide its timbers are (m). */
const KERB_WIDE_M = 0.24;

/** The pit, its middle `found.at`, from its own floor (0). */
export function pitMesh(mesh: MeshBuilder, found: Pit, timber: Picture, rock: Picture, props: PropTable): void {
  hollow(mesh, found, timber, rock);
  kerb(mesh, found, timber, rock);
  canvas(mesh, found, timber);
  thread(mesh, found);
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
 *  across them, and a ladder down the wall by the canvas's slipped corner, so the gap there shows it going down. */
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
  // The ladder leans on the east or west wall by the slipped corner, its feet out from it on the bottom.
  const [slipX, slipY] = found.slipped;
  const [wall, along] = [x + slipX * halfX, y + slipY * Math.max(0, halfY - LADDER_IN_M)];
  // Its head stands up past the kerb it leans on, as a ladder to climb out by does, up through the canvas's gap.
  const [footAt, headAt, top] = [wall - slipX * 1.05, wall - slipX * (KERB_WIDE_M + 0.06), found.kerb + 0.6];
  for (const rail of [-0.22, 0.22])
    beam(mesh, timber, [footAt, along + rail, deep], [headAt, along + rail, top], 0.07, 0.07);
  for (let rung = 1; rung < 14; rung++) {
    const middle = lerp([footAt, along, deep], [headAt, along, top], rung / 14);
    beam(mesh, timber, [middle[0], along - 0.22, middle[2]], [middle[0], along + 0.22, middle[2]], 0.05, 0.05);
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
  // Heaped hard against its foot, inside the width of a body pressed to the kerb, so no foot meets it.
  for (const [from, to, out] of sides(found, 0.02))
    for (let piece = 0; piece < 9; piece++) {
      const along = lerp(from, to, (piece + 0.2 + draw() * 0.6) / 9);
      const size = 0.16 + draw() * 0.16;
      const lie: Point = [along[0] + out[0] * draw() * 0.06, along[1] + out[1] * draw() * 0.06, 0];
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

/** A thread of the cold light along the kerb's inner edge under the canvas, where it pours up out of the hollow: seen
 *  where the canvas stands off the kerb, and at the slipped corner. */
function thread(mesh: MeshBuilder, found: Pit): void {
  // None along the slipped corner, where the canvas is off the kerb: there the hollow's own light shows.
  const [slipX, slipY] = found.slipped;
  const corner = [found.at[0] + slipX * found.half[0], found.at[1] + slipY * found.half[1]] as const;
  const open = (point: Point) =>
    ((corner[0] - point[0]) * slipX + (corner[1] - point[1]) * slipY) / Math.SQRT2 < SLIP.fold + 0.2;
  for (const [whole, end, out] of sides(found, -KERB_WIDE_M - 0.02))
    for (let piece = 0; piece < 8; piece++) {
      const [from, to] = [lerp(whole, end, piece / 8), lerp(whole, end, (piece + 1) / 8)];
      if (open(lerp(from, to, 0.5))) continue;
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
    }
}

/** Shear legs over the pit, a block hung from their head and its rope going down under the canvas. */
function shearLegs(mesh: MeshBuilder, found: Pit, timber: Picture): void {
  const [x, y] = found.at;
  const head: Point = [x, y, SHEAR_HEAD_M];
  for (const foot of shearFeet(found)) beam(mesh, timber, foot, head, 0.16, 0.16);
  beam(mesh, IRON, [x, y, 3.15], [x, y, 2.8], 0.14, 0.1);
  beam(mesh, [COLOUR.rope, 0], [x, y, 2.8], [x, y, 0.9], 0.03, 0.03);
}

/** The Tithe's ledgers: crates stacked, a book on the top one, the open ledger on its lectern, and a lantern on a
 *  post in the corner with an arm out over them. */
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
  const [postX, postY, arm] = found.post;
  const [lampX, lampY] = [postX + Math.cos(arm) * POST_ARM_M, postY + Math.sin(arm) * POST_ARM_M];
  const [pastX, pastY] = [lampX + Math.cos(arm) * 0.05, lampY + Math.sin(arm) * 0.05];
  beam(mesh, timber, [postX, postY, 0], [postX, postY, POST_LAMP_M + 0.85], 0.14, 0.14);
  beam(mesh, timber, [postX, postY, POST_LAMP_M + 0.6], [pastX, pastY, POST_LAMP_M + 0.6], 0.08, 0.1);
  digLantern(mesh, [lampX, lampY, POST_LAMP_M], POST_LAMP_M + 0.6);
}
