// The forged models a city's town stands, each built once and laid into one buffer the near cells instance from:
// a vertex is its position, normal and UV in the model's frame and its picture's layer in the city's array.
import { buildingModel, type WindowFrameOf } from '../models/buildings.ts';
import type { ForgedModel } from '../models/model.ts';
import { propModel } from '../models/props.ts';
import type { BuildingTable, PropTable } from '../models/tables.ts';
import type { MeshData } from './mesh.ts';
import { CLEAR_GLASS } from './pictures.ts';
import { snowedArchive } from '../textures/climate.ts';
import { swatchUvScale } from '../textures/surfaceList.ts';
import { finished } from './steps.ts';

/** Numbers a model vertex takes: position, normal, UV, and its layer as a whole number. */
export const MODEL_FLOATS = 9;
const EMPTY = new Float32Array();
/** A forged model vertex's layer word holds its layer (and `CLEAR_GLASS`) in its low 16 bits, and above them the
 *  number of the piece of the model it is in (its triangles joined by their corners: a window, a wall), so each window
 *  is lit or dark at night as one (`windowLights.ts`). */
export const PIECE_SHIFT = 16;
export const LAYER_BITS = (1 << PIECE_SHIFT) - 1;
const MOST_PIECES = 0xffff;

/** Each vertex's piece of a model, numbered 1 on in the order its triangles first reach it: triangles sharing a
 *  corner (a vertex, or a vertex at the same place to the millimetre) are one piece. */
export function pieceNumbers(indices: ArrayLike<number>, positions: ArrayLike<number>): Uint16Array {
  const vertexCount = Math.floor(positions.length / 3);
  const parent = Int32Array.from({ length: vertexCount }, (_slot, vertex) => vertex);
  const root = (vertex: number): number => {
    let found = vertex;
    while (parent[found] !== found) found = parent[found] = parent[parent[found] ?? found] ?? found;
    return found;
  };
  const byPlace = new Map<string, number>();
  for (let vertex = 0; vertex < vertexCount; vertex++) {
    const place = [0, 1, 2].map((axis) => Math.round((positions[vertex * 3 + axis] ?? 0) * 1000)).join(',');
    const same = byPlace.get(place);
    if (same === undefined) byPlace.set(place, vertex);
    else parent[root(vertex)] = root(same);
  }
  for (let k = 0; k + 2 < indices.length; k += 3) {
    const first = root(indices[k] ?? 0);
    for (const other of [indices[k + 1] ?? 0, indices[k + 2] ?? 0]) parent[root(other)] = first;
  }
  const numbers = new Uint16Array(vertexCount);
  const byRoot = new Map<number, number>();
  for (let k = 0; k < indices.length; k++) {
    const vertex = indices[k] ?? 0;
    const found = root(vertex);
    const number = byRoot.get(found) ?? Math.min(byRoot.size + 1, MOST_PIECES);
    byRoot.set(found, number);
    numbers[vertex] = number;
  }
  return numbers;
}

/** Which forge stands a placed id: a building's (`open:` with its doorways open, walked into; `:footed` standing on
 *  its footing, `footings.ts`; `footing:` its footing alone, the building fallen), or the Prop Forge for a prop or a
 *  building row that names one. */
export type ModelKey =
  `${'building' | 'open' | 'row'}:${number}${'' | ':footed'}${'' | ':snowed'}` | `prop:${number}` | `footing:${number}`;

/** A placed id's model: a building's, its roof snowed (`snowedArchive`) where `snowed`, or a prop's. */
export function modelKeyOf(
  tables: { readonly buildings: BuildingTable },
  id: number,
  placedAs: 'building' | 'prop',
  open = false,
  { snowed = false, row = false } = {},
): ModelKey {
  if (placedAs !== 'building' || !tables.buildings[id]) return `prop:${id}`;
  return `${open ? 'open' : row ? 'row' : 'building'}:${id}${snowed ? ':snowed' : ''}`;
}

/** A building's model standing on its footing (`footings.ts`). */
export const footedKey = (key: ModelKey): ModelKey =>
  key.startsWith('prop:') ? key : (key.replace(/^(\w+:\d+)/, '$1:footed') as ModelKey);

export function forgedModel(
  tables: { readonly buildings: BuildingTable; readonly props: PropTable },
  key: ModelKey,
  frameOf?: WindowFrameOf,
): ForgedModel | null {
  const [kind, id] = key.split(':');
  if (kind === 'prop') return propModel(tables.props, Number(id));
  // a fallen building's footing: walls hung under nothing (`footings.ts`)
  if (kind === 'footing')
    return { positions: EMPTY, normals: EMPTY, uvs: EMPTY, indices: new Uint32Array(), parts: [], doors: [] };
  const model = buildingModel(tables.buildings, Number(id), { open: kind === 'open', blind: kind === 'row', frameOf });
  // snowed: each set that snows takes its twin, as on ground past any snow line
  if (!model || !key.endsWith(':snowed')) return model;
  return {
    ...model,
    parts: model.parts.map((part) => ({ ...part, archive: snowedArchive(part.archive, 0, -Infinity) })),
  };
}

/** Where each model sits in the shared buffers, and whether any of it is an open building's clear window, whose
 *  shadow lets the sun through its panes as the eye sees through them. */
export type ModelEntry = {
  readonly firstIndex: number;
  readonly indexCount: number;
  readonly baseVertex: number;
  readonly clear?: boolean;
};

export type ModelBuffers = {
  readonly vertices: ArrayBuffer;
  readonly indices: Uint32Array;
  readonly entries: readonly ModelEntry[];
  readonly triangles: readonly number[];
};

/** Lays every model into one vertex and one index buffer, each vertex wearing its part's layer, then `meshes` (each in
 *  a model's frame, every vertex with its own layer) after them, as models too. A model `windowed` says (a lit city's
 *  building) has its pieces numbered in its layer words too (PIECE_SHIFT); every other's words hold its layer alone. */
export function modelBuffers(
  models: readonly (ForgedModel | null)[],
  layerOf: (archive: number, record: number) => number,
  meshes: readonly MeshData[] = [],
  windowed: (model: number) => boolean = () => false,
): ModelBuffers {
  return finished(modelBufferSteps(models, layerOf, meshes, windowed));
}

/** The buffers as `modelBuffers` lays them, a model or a mesh a step (`steps.ts`). */
export function* modelBufferSteps(
  models: readonly (ForgedModel | null)[],
  layerOf: (archive: number, record: number) => number,
  meshes: readonly MeshData[] = [],
  windowed: (model: number) => boolean = () => false,
): Generator<void, ModelBuffers> {
  const vertexCount =
    models.reduce((sum, model) => sum + (model ? model.positions.length / 3 : 0), 0) +
    meshes.reduce((sum, mesh) => sum + mesh.positions.length / 3, 0);
  const indexCount =
    models.reduce((sum, model) => sum + (model ? model.indices.length : 0), 0) +
    meshes.reduce((sum, mesh) => sum + mesh.indices.length, 0);
  const vertices = new ArrayBuffer(vertexCount * MODEL_FLOATS * 4);
  const [floats, whole] = [new Float32Array(vertices), new Uint32Array(vertices)];
  const indices = new Uint32Array(indexCount);
  const entries: ModelEntry[] = [];
  const triangles: number[] = [];
  let [vertexAt, indexAt] = [0, 0];
  for (const [number, model] of models.entries()) {
    if (!model) {
      entries.push({ firstIndex: indexAt, indexCount: 0, baseVertex: vertexAt });
      triangles.push(0);
      continue;
    }
    const count = model.positions.length / 3;
    for (let k = 0; k < count; k++) {
      const slot = (vertexAt + k) * MODEL_FLOATS;
      floats.set(model.positions.subarray(k * 3, k * 3 + 3), slot);
      floats.set(model.normals.subarray(k * 3, k * 3 + 3), slot + 3);
      floats.set(model.uvs.subarray(k * 2, k * 2 + 2), slot + 6);
    }
    const pieces = windowed(number) ? pieceNumbers(model.indices, model.positions) : null;
    const scaled = new Set<number>();
    for (const part of model.parts) {
      const layer = layerOf(part.archive, part.record) | (part.clear ? CLEAR_GLASS : 0);
      // a plain swatch is painted as its surface, so laid at that surface's scale
      const swatch = part.archive <= 1 ? swatchUvScale(part.archive, part.record) : null;
      for (let k = part.start; k < part.start + part.count; k++) {
        const vertex = model.indices[k];
        const slot = (vertexAt + vertex) * MODEL_FLOATS;
        whole[slot + 8] = layer | ((pieces?.[vertex] ?? 0) << PIECE_SHIFT);
        if (!swatch || scaled.has(vertex)) continue;
        scaled.add(vertex);
        [floats[slot + 6], floats[slot + 7]] = [floats[slot + 6] * swatch[0], floats[slot + 7] * swatch[1]];
      }
    }
    indices.set(model.indices, indexAt);
    const clear = model.parts.some((part) => part.clear);
    entries.push({ firstIndex: indexAt, indexCount: model.indices.length, baseVertex: vertexAt, clear });
    triangles.push(model.indices.length / 3);
    vertexAt += count;
    indexAt += model.indices.length;
    yield;
  }
  for (const mesh of meshes) {
    const count = mesh.positions.length / 3;
    for (let k = 0; k < count; k++) {
      const slot = (vertexAt + k) * MODEL_FLOATS;
      floats.set(mesh.positions.slice(k * 3, k * 3 + 3), slot);
      floats.set(mesh.normals.slice(k * 3, k * 3 + 3), slot + 3);
      floats.set(mesh.uvs.slice(k * 2, k * 2 + 2), slot + 6);
      whole[slot + 8] = mesh.layers[k] ?? 0;
    }
    indices.set(mesh.indices, indexAt);
    entries.push({ firstIndex: indexAt, indexCount: mesh.indices.length, baseVertex: vertexAt });
    triangles.push(mesh.indices.length / 3);
    vertexAt += count;
    indexAt += mesh.indices.length;
    yield;
  }
  return { vertices, indices, entries, triangles };
}
