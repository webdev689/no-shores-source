// A module's solid's faces (solidMesh.ts): its surface group as Blender made it, stretched up as the solid is.
import { normalised, type Vector } from './mesh.ts';
import { moduleFlames } from './moduleFlames.ts';
import { moduleMesh, moduleShape } from './modules.ts';
import type { Face, Uv } from './solidFace.ts';

/** A surface's normal once the surface is stretched up by `stretch`: scaled by the stretch's inverse, as a slope is,
 *  so a pressed-down stair's bevels are lit, and their pictures laid, as they stand rather than as they were baked. */
export function stretchedNormal(normal: Vector, stretch: number): Vector {
  return stretchedOf(normal[0], normal[1], normal[2], stretch);
}

/** `stretchedNormal` of a normal's three parts, no list made of them. */
function stretchedOf(x: number, y: number, z: number, stretch: number): Vector {
  const up = z / stretch;
  const length = Math.hypot(x, y, up) || 1;
  return [x / length, y / length, up / length];
}

/** A module's surface group as Blender made it, smooth where it was smooth, stretched up by `stretch` (a stair fitted
 *  to its rise), its picture laid from the axis each triangle faces most, as rock's is, `scale` times a metre
 *  across and up (as solidMesh.ts reckons it from the surface's picture); none until its mesh has come, and none of a
 *  flame's glow (moduleFlames.ts), where the drawn fire burns instead. */
export function moduled(module: number, group: number, stretch: number, scale: readonly [number, number]): Face[] {
  const mesh = moduleMesh(module, group);
  if (!mesh) return [];
  const burnt = moduleShape(module).materials[group] === 'glow' ? moduleFlames(module)?.burnt.get(group) : undefined;
  const [scaleU, scaleV] = scale;
  const point = (index: number): Vector => [
    mesh.positions[index * 3],
    mesh.positions[index * 3 + 1],
    mesh.positions[index * 3 + 2] * stretch,
  ];
  const normal = (index: number): Vector =>
    stretchedOf(
      mesh.normals[index * 3] / 127,
      mesh.normals[index * 3 + 1] / 127,
      mesh.normals[index * 3 + 2] / 127,
      stretch,
    );
  const faces: Face[] = [];
  for (let triangle = 0; triangle < mesh.triangles.length; triangle += 3) {
    if (burnt?.has(triangle / 3)) continue;
    const corners = [
      point(mesh.triangles[triangle]),
      point(mesh.triangles[triangle + 1]),
      point(mesh.triangles[triangle + 2]),
    ];
    const first = normal(mesh.triangles[triangle]);
    const second = normal(mesh.triangles[triangle + 1]);
    const third = normal(mesh.triangles[triangle + 2]);
    const normals = [first, second, third];
    // Out is the way its corners' normals point: the file's winding is not relied on.
    const facing = normalised([
      first[0] + second[0] + third[0],
      first[1] + second[1] + third[1],
      first[2] + second[2] + third[2],
    ]);
    let most = 2;
    for (let axis = 0; axis < 3; axis++) if (Math.abs(facing[axis]) > Math.abs(facing[most])) most = axis;
    const uvOf = ([x, y, z]: Vector): Uv =>
      most === 2 ? [x * scaleU, y * scaleV] : most === 0 ? [y * scaleU, -z * scaleV] : [x * scaleU, -z * scaleV];
    faces.push({ corners, normals, uvs: corners.map(uvOf), facing });
  }
  return faces;
}
