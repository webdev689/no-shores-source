// A module's surfaces packed as the props' drawer (eventPropsDraw.ts) takes them: one vertex list, each vertex its
// material, one triangle list with the crystal's last, and the lips of a module that opens the land.
import { type EventProp, propPoint } from '../city/eventProps.ts';
import { flamesIn, type ModuleFlame } from '../city/moduleFlames.ts';
import { moduleMesh, moduleMouth, moduleShape } from '../city/modules.ts';
import { type FirePlace, seedAt } from '../sky/lamps.ts';

/** The materials a module's surface may wear, numbered as the shader knows them: tools/modules/kit.py MATERIALS, in
 *  its order (a test reads it). */
export const MATERIALS = [
  'stone',
  'trim',
  'rubble',
  'chalk',
  'turf',
  'timber',
  'canvas',
  'iron',
  'plaster',
  'roof',
  'gold',
  'crystal',
  'bone',
  'glow',
  'linen',
  'crimson',
  'verdant',
  'black',
  'straw',
  'stormcaller_blue',
  'lamplighter_gold',
  'veiled_dusk',
  'paving',
  'lawn',
  'water',
  'glass',
] as const;
/** The materials only the page's own modules wear (a boss ring's pylon, bossRingLook.ts), numbered after the kit's. */
export const PAGE_MATERIALS = ['basalt', 'ghostlight'] as const;
/** Every material the props' drawer draws, numbered as the shader knows them: the kit's, then the page's. */
export const DRAWN_MATERIALS = [...MATERIALS, ...PAGE_MATERIALS] as const;
export type Material = (typeof DRAWN_MATERIALS)[number];

/** A vertex: its position (3 floats), its normal and glow (4 signed bytes) and its material (4 bytes, the first). */
export const STRIDE = 20;

/** A module's groups packed into one vertex list (each vertex its material) and one triangle list, the crystal's
 *  triangles last, from `crystalFrom`, so the light pass draws them alone. */
export function packModule(
  module: number,
): { vertices: ArrayBuffer; indices: Uint32Array; crystalFrom: number } | null {
  const { materials } = moduleShape(module);
  const meshes = materials.map((_material, group) => moduleMesh(module, group));
  if (meshes.length === 0 || meshes.some((mesh) => !mesh)) return null;
  const total = meshes.reduce((sum, mesh) => sum + (mesh?.positions.length ?? 0) / 3, 0);
  const vertices = new ArrayBuffer(total * STRIDE);
  const view = new DataView(vertices);
  const [plain, crystal]: number[][] = [[], []];
  let base = 0;
  meshes.forEach((mesh, group) => {
    if (!mesh) return;
    const material = Math.max(0, DRAWN_MATERIALS.indexOf(materials[group] as Material));
    const count = mesh.positions.length / 3;
    for (let vertex = 0; vertex < count; vertex++) {
      const start = (base + vertex) * STRIDE;
      for (let axis = 0; axis < 3; axis++) {
        view.setFloat32(start + axis * 4, mesh.positions[vertex * 3 + axis] ?? 0, true);
        view.setInt8(start + 12 + axis, mesh.normals[vertex * 3 + axis] ?? 0);
      }
      view.setInt8(start + 15, mesh.glows[vertex] ?? 0);
      view.setUint8(start + 16, material);
    }
    const into = materials[group] === 'crystal' ? crystal : plain;
    for (const index of mesh.triangles) into.push(index + base);
    base += count;
  });
  return { vertices, indices: Uint32Array.from([...plain, ...crystal]), crystalFrom: plain.length };
}

/** A module's lips as the shader reads them, station by station along its x: (x, the lower lip's y, the higher's,
 *  0). */
export function packLips(module: number): Float32Array | null {
  const [north, south] = moduleMouth(module) ?? [];
  if (!north || !south || north.length !== south.length || north.length < 2) return null;
  const stations = north
    .map((point, k) => {
      const [x, a] = point;
      const b = south[k]?.[1] ?? a;
      return [x, Math.min(a, b), Math.max(a, b), 0];
    })
    .sort((one, other) => (one[0] ?? 0) - (other[0] ?? 0));
  return Float32Array.from(stations.flat());
}

/** Each module's flames (moduleFlames.ts) by its name, found as it is made ready to draw (`withoutFlames`). */
const FLAMES = new Map<string, readonly ModuleFlame[]>();

/** A module packed to draw (a baked one's or one made on the page) without its flames' glowing shapes, its flames
 *  kept for `propFires`, which burn the game's fire there instead. */
export function withoutFlames<Packed extends { indices: Uint32Array; vertices: ArrayBuffer; crystalFrom: number }>(
  name: string,
  packed: Packed,
): Packed {
  const view = new DataView(packed.vertices);
  const positions = new Float32Array((packed.vertices.byteLength / STRIDE) * 3);
  for (let corner = 0; corner < positions.length / 3; corner++)
    for (let axis = 0; axis < 3; axis++)
      positions[corner * 3 + axis] = view.getFloat32(corner * STRIDE + axis * 4, true);
  const glow = DRAWN_MATERIALS.indexOf('glow');
  const plain = packed.crystalFrom / 3;
  const lit = (triangle: number) =>
    triangle < plain && view.getUint8((packed.indices[triangle * 3] ?? 0) * STRIDE + 16) === glow;
  const { flames, burnt } = flamesIn(positions, packed.indices, lit);
  FLAMES.set(name, flames);
  if (burnt.size === 0) return packed;
  const indices = packed.indices.filter((_corner, index) => !burnt.has(Math.floor(index / 3)));
  return { ...packed, indices, crystalFrom: packed.crystalFrom - burnt.size * 3 };
}

/** The game's fire at each flame of `props` made ready to draw and standing whole; their light is the props' lamps'.
 *  A piece held to be placed (a ghost, washed in its tint) burns none: it is not yet lit. */
export function propFires(props: readonly EventProp[]): FirePlace[] {
  return props.flatMap((prop) =>
    !burns(prop)
      ? []
      : (FLAMES.get(prop.module) ?? []).map((flame): FirePlace => {
          const foot = propPoint(prop, flame.at);
          return { at: foot, sizeM: flame.sizeM * prop.scale, seed: seedAt(foot), casts: false };
        }),
  );
}

const burns = (prop: EventProp) => prop.rise >= 1 && prop.glow > 0 && !prop.tint;

/** Whether `one` and `other` burn the same fires (`propFires`), told without allocating: each prop the same, or
 *  standing alike where either burns. */
export function sameFires(one: readonly EventProp[], other: readonly EventProp[]): boolean {
  if (one === other) return true;
  if (one.length !== other.length) return false;
  for (let index = 0; index < one.length; index++) {
    const a = one[index]!;
    const b = other[index]!;
    if (a === b || (!burns(a) && !burns(b))) continue;
    if (burns(a) !== burns(b) || a.module !== b.module || a.turn !== b.turn || a.scale !== b.scale) return false;
    if (a.at[0] !== b.at[0] || a.at[1] !== b.at[1] || a.at[2] !== b.at[2]) return false;
  }
  return true;
}
