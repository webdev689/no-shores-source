// The door leaf at Grey Point Light's foot (game/widowsWalk.ts), as the props draw a module: a slab of timber built in
// code, as the chests are (chestModules.ts), its hinge's line at its origin so the props swing it about its own z.
import type { BuiltModule } from './chestModules.ts';

/** The leaf's width (along its x from the hinge), thickness and height, metres: it fills the light's door's opening
 *  (crates/layout/src/pieces_coast.rs `DOOR`, its opening 0.8 of its width, its crown 0.85 of its height). */
export const DOOR_LEAF = { wideM: 1.7, thickM: 0.1, highM: 2.1 } as const;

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

/** The light's door leaf: timber from its hinge at the origin along x, standing on z = 0. */
export function lightDoorModule(): BuiltModule {
  const { wideM, thickM, highM } = DOOR_LEAF;
  const faces = boxFaces([0, -thickM / 2, 0], [wideM, thickM / 2, highM]);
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
  const mesh = { positions, normals, glows: new Uint8Array(faces.length * 3), triangles };
  return {
    name: 'light-door',
    size: [wideM, thickM, highM],
    sockets: [],
    groups: [{ mesh: '', material: 'timber' }],
    meshes: [mesh],
  };
}
