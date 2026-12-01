// A module's solid's faces (solidMesh.ts): its surface group as Blender made it, stretched up as the solid is.
import { normalised, type Vector } from './mesh.ts';
import { moduleFlames } from './moduleFlames.ts';
import { moduleMesh, moduleShape } from './modules.ts';
import { type Face, SOLID_TEXELS_PER_METRE, type Surface, type Uv } from './solidMesh.ts';

/** A surface's normal once the surface is stretched up by `stretch`: scaled by the stretch's inverse, as a slope is,
 *  so a pressed-down stair's bevels are lit, and their pictures laid, as they stand rather than as they were baked. */
export function stretchedNormal([x, y, z]: Vector, stretch: number): Vector {
  return normalised([x, y, z / stretch]);
}

/** A module's surface group as Blender made it, smooth where it was smooth, stretched up by `stretch` (a stair fitted
 *  to its rise), its picture laid from the axis each triangle faces most, as rock's is; none until its mesh has
 *  come, and none of a flame's glow (moduleFlames.ts), where the drawn fire burns instead. */
export function moduled(module: number, group: number, stretch: number, surface: Surface): Face[] {
  const mesh = moduleMesh(module, group);
  if (!mesh) return [];
  const burnt = moduleShape(module).materials[group] === 'glow' ? moduleFlames(module)?.burnt.get(group) : undefined;
  const [scaleU, scaleV] = [SOLID_TEXELS_PER_METRE / surface.width, SOLID_TEXELS_PER_METRE / surface.height];
  const point = (index: number): Vector => [
    mesh.positions[index * 3],
    mesh.positions[index * 3 + 1],
    mesh.positions[index * 3 + 2] * stretch,
  ];
  const normal = (index: number): Vector =>
    stretchedNormal(
      [mesh.normals[index * 3] / 127, mesh.normals[index * 3 + 1] / 127, mesh.normals[index * 3 + 2] / 127],
      stretch,
    );
  const faces: Face[] = [];
  for (let triangle = 0; triangle < mesh.triangles.length; triangle += 3) {
    if (burnt?.has(triangle / 3)) continue;
    const indices = [mesh.triangles[triangle], mesh.triangles[triangle + 1], mesh.triangles[triangle + 2]];
    const corners = indices.map(point);
    const normals = indices.map(normal);
    // Out is the way its corners' normals point: the file's winding is not relied on.
    const facing = normalised(normals.reduce((sum, each) => [sum[0] + each[0], sum[1] + each[1], sum[2] + each[2]]));
    const most = [0, 1, 2].reduce((best, axis) => (Math.abs(facing[axis]) > Math.abs(facing[best]) ? axis : best), 2);
    const uvOf = ([x, y, z]: Vector): Uv =>
      most === 2 ? [x * scaleU, y * scaleV] : most === 0 ? [y * scaleU, -z * scaleV] : [x * scaleU, -z * scaleV];
    faces.push({ corners, normals, uvs: corners.map(uvOf), facing });
  }
  return faces;
}
