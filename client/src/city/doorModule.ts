// A module of boxes, as the props draw a module: built in code, as the chests are (chestModules.ts).
import type { BuiltModule } from './chestModules.ts';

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
