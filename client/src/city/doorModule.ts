// The door leaf at Grey Point Light's foot and the lamp in its gallery (game/widowsWalk.ts), as the props draw a
// module: built in code, as the chests are (chestModules.ts); the leaf's hinge's line at its origin, so the props swing
// it about its own z.
import type { BuiltModule } from './chestModules.ts';

/** Widow's Walk's door at Grey Point Light, as the room keeps its leaf (crates/room/src/widows_walk.rs `DOOR_*`,
 *  written for this page's test to target/protocol/light_door.json): its middle from the tower's, how far up the way
 *  its leaf stands, across the opening, and how tall from the arch's foot (0.3 m under the ground). Metres. */
export const LIGHT_DOOR = { at: [-4.3, -5.0], leafOut: 0.2, across: 1.76, high: 2.465 } as const;

/** The leaf's width (along its x from the hinge), thickness and height over the ground, metres: as the room's box. */
export const DOOR_LEAF = { wideM: LIGHT_DOOR.across, thickM: 0.1, highM: LIGHT_DOOR.high - 0.3 } as const;

/** The six faces of a box from `low` to `high`, each two triangles, with its outward normal. */
function boxFaces(low: readonly number[], high: readonly number[]): { corners: number[][]; normal: number[] }[] {
  const corner = (x: number, y: number, z: number) => [
    (x ? high[0] : low[0]) ?? 0,
    (y ? high[1] : low[1]) ?? 0,
    (z ? high[2] : low[2]) ?? 0,
  ];
  const quad = (one: number[], two: number[], three: number[], four: number[], normal: number[]) => [
    { corners: [one, two, three], normal },
    { corners: [one, three, four], normal },
  ];
  return [
    ...quad(corner(0, 0, 0), corner(0, 1, 0), corner(0, 1, 1), corner(0, 0, 1), [-1, 0, 0]),
    ...quad(corner(1, 0, 0), corner(1, 0, 1), corner(1, 1, 1), corner(1, 1, 0), [1, 0, 0]),
    ...quad(corner(0, 0, 0), corner(0, 0, 1), corner(1, 0, 1), corner(1, 0, 0), [0, -1, 0]),
    ...quad(corner(0, 1, 0), corner(1, 1, 0), corner(1, 1, 1), corner(0, 1, 1), [0, 1, 0]),
    ...quad(corner(0, 0, 0), corner(1, 0, 0), corner(1, 1, 0), corner(0, 1, 0), [0, 0, -1]),
    ...quad(corner(0, 0, 1), corner(0, 1, 1), corner(1, 1, 1), corner(1, 0, 1), [0, 0, 1]),
  ];
}

/** A box from `low` to `high` in a module's own frame, of one material. */
export interface Box {
  readonly low: readonly number[];
  readonly high: readonly number[];
  readonly material: string;
}

/** A module of boxes, each material a surface group of its own, as a chest's parts are (chestModules.ts). */
export function boxModule(name: string, boxes: readonly Box[]): BuiltModule {
  const materials = [...new Set(boxes.map((box) => box.material))];
  const meshes = materials.map((wears) => {
    const faces = boxes.filter((box) => box.material === wears).flatMap((box) => boxFaces(box.low, box.high));
    const positions = new Float32Array(faces.length * 9);
    const normals = new Int8Array(faces.length * 9);
    faces.forEach((face, nth) =>
      face.corners.forEach((corner, k) => {
        for (let axis = 0; axis < 3; axis++) {
          positions[nth * 9 + k * 3 + axis] = corner[axis] ?? 0;
          normals[nth * 9 + k * 3 + axis] = Math.round((face.normal[axis] ?? 0) * 127);
        }
      }),
    );
    const triangles = Uint32Array.from({ length: faces.length * 3 }, (unused, index) => index);
    return { positions, normals, glows: new Uint8Array(faces.length * 3), triangles };
  });
  const size = [0, 1, 2].map(
    (axis) =>
      Math.max(...boxes.map((box) => box.high[axis] ?? 0)) - Math.min(...boxes.map((box) => box.low[axis] ?? 0)),
  );
  const groups = materials.map((wears) => ({ mesh: '', material: wears }));
  return { name, size, sockets: [], groups, meshes };
}

/** The light's door leaf: timber from its hinge at the origin along x, standing on z = 0. */
export function lightDoorModule(): BuiltModule {
  const { wideM, thickM, highM } = DOOR_LEAF;
  return boxModule('light-door', [{ low: [0, -thickM / 2, 0], high: [wideM, thickM / 2, highM], material: 'timber' }]);
}

/** The lamp nobody lit, standing on the gallery's floor among the lantern room's posts up to its dome, so its fire
 *  shows over the rail from the ground below (2.04 m over the floor from 55 m off at 16 m under it): across and high,
 *  and how high its fire burns, metres. */
export const LIGHT_LAMP = { acrossM: 1.0, highM: 2.5, fireTopM: 2.3 } as const;

/** The lamp: a lighthouse lamp's iron frame, a plinth, four corner uprights and a cap with its finial, round a core
 *  of the props' own fire (`glow`), lit by nothing but itself as the old lighthouse's lantern room glows, so it reads
 *  as a light burning from the shore and as a lamp close by; standing on z = 0 round its middle. */
export function lightLampModule(): BuiltModule {
  const half = LIGHT_LAMP.acrossM / 2;
  const { highM, fireTopM } = LIGHT_LAMP;
  const iron = (low: number[], high: number[]): Box => ({ low, high, material: 'iron' });
  const upright = (east: number, south: number) =>
    iron([east * half - 0.06, south * half - 0.06, 0.3], [east * half + 0.06, south * half + 0.06, fireTopM]);
  return boxModule('light-lamp', [
    iron([-half - 0.1, -half - 0.1, 0], [half + 0.1, half + 0.1, 0.3]),
    { low: [-half + 0.08, -half + 0.08, 0.3], high: [half - 0.08, half - 0.08, fireTopM], material: 'glow' },
    upright(-1, -1),
    upright(1, -1),
    upright(-1, 1),
    upright(1, 1),
    iron([-half - 0.1, -half - 0.1, fireTopM], [half + 0.1, half + 0.1, fireTopM + 0.12]),
    iron([-0.12, -0.12, fireTopM + 0.12], [0.12, 0.12, highM]),
  ]);
}
