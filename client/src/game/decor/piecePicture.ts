// Each piece of furniture pictured from its own model, as the Cabinetmaker's wares and the Compendium's Furniture tab
// show it, after Destiny 2's vendor screens and Collections: a unique piece from its own model (`uniqueModel`), an
// ordinary one from what draws it in a home (its kit module, or its forged model as `forgedModule` makes it). Every
// piece is seen the one way, from the front, a little to its right and from a little above, fitted to its tile, in its
// materials' colours as the props' drawer works them (`eventPropsShader.ts` `material_colour`), lit from the viewer's
// upper left. A piece whose model has not come yet has no picture, and its reading is begun.
import { loadModuleOf, moduleNumber } from '../../city/modules.ts';
import { CLOTH_COLOURS } from '../../city/pictures.ts';
import { CRYSTAL } from '../../city/crystal.ts';
import type { Node, Picture } from '../../ui/node.ts';
import { type Coded, codedModule } from '../codedModules.ts';
import { DRAWN_MATERIALS, type Material, STRIDE, packModule } from '../eventPropsPack.ts';
import { cataloguePiece } from './catalogue.ts';
import { codeForged, forgedName } from './dwellingLooks.ts';
import { uniqueModel } from './uniqueLooks.ts';

/** A colour (red, green, blue) or a direction (x, y, z). */
type Three = readonly [number, number, number];

/** Each material's colour, linear as the props' shader works it: the middle of the two its `material_colour` mixes
 *  between (a test reads them there), each cloth its dye a little darkened as its weave is, the crystal its glowing
 *  core, and glass a pale grey-green, the shader drawing its panes across their face. */
export const TONES: Readonly<Record<Material, Three>> = {
  stone: [0.56, 0.54, 0.505],
  trim: [0.71, 0.61, 0.37],
  rubble: [0.21, 0.17, 0.13],
  chalk: [0.84, 0.83, 0.785],
  turf: [0.22, 0.33, 0.105],
  timber: [0.38, 0.325, 0.265],
  canvas: [0.56, 0.46, 0.305],
  iron: [0.255, 0.19, 0.16],
  plaster: [0.75, 0.715, 0.64],
  roof: [0.22, 0.18, 0.16],
  gold: [0.85, 0.66, 0.27],
  crystal: CRYSTAL.core,
  bone: [0.8, 0.755, 0.635],
  glow: [2.05, 1.4, 0.65],
  ...(Object.fromEntries(
    Object.entries(CLOTH_COLOURS).map(([cloth, dye]) => [cloth, dye.map((part) => part * 0.91)]),
  ) as unknown as Record<keyof typeof CLOTH_COLOURS, Three>),
  paving: [0.5, 0.475, 0.43],
  lawn: [0.24, 0.36, 0.125],
  water: [0.07, 0.185, 0.205],
  glass: [0.55, 0.6, 0.58],
  basalt: [0.135, 0.1175, 0.1175],
  ghostlight: [0.625, 1.375, 1.075],
};

/** The materials that give their own light: drawn their colour alone, unshaded. */
const ALIGHT: ReadonlySet<Material> = new Set(['glow', 'ghostlight', 'crystal']);

/** The view, radians: turned this far to the piece's right, and looking down this far. */
const VIEW_TURN = 0.5;
const VIEW_DOWN = 0.38;
/** Light where none falls straight, and how much more a face turned to the light takes. */
const AMBIENT = 0.55;
const DIRECT = 0.6;
/** The share of a tile's side left clear round the piece. */
const MARGIN = 0.06;
/** Samples a pixel's side is drawn at, its edges smoothed by their average. */
const SAMPLES = 2;

/** A model as the pictures read it: its vertices as the props' drawer packs them, and its triangles. */
export type Model = Pick<Coded, 'vertices' | 'indices'>;

const models = new Map<string, Model>();

/** Where the pages' files stand: the page's base, none where no page is (Node's tests). */
const BASE: string = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';

/** How long a failed read of the forged models waits before it is asked again, milliseconds. */
const ASK_AGAIN_MS = 30_000;
let forgedAsked = -Infinity;

/** Reads the forged models' table, at most once a while however many tiles want it each frame. */
function askForged(): void {
  const now = performance.now();
  if (now - forgedAsked < ASK_AGAIN_MS) return;
  forgedAsked = now;
  codeForged(BASE).catch((error: unknown) => console.warn('the forged furniture cannot be had:', error));
}

/** A piece's own model as a home draws it, once it has come; null until then, its reading begun. */
export function pieceModel(id: string): Model | null {
  const kept = models.get(id);
  if (kept) return kept;
  const piece = cataloguePiece(id);
  if (!piece) return null;
  let model: Model | null = null;
  if (piece.source !== undefined) model = uniqueModel(id) ?? null;
  else if (piece.module !== undefined) {
    const number = moduleNumber(piece.module);
    model = number >= 0 ? packModule(number) : null;
    if (!model && number >= 0) void loadModuleOf(piece.module);
  } else {
    model = codedModule(forgedName(id))?.() ?? null;
    if (!model) askForged();
  }
  if (model) models.set(id, model);
  return model;
}

/** `model` drawn `width` by `height` pixels as every piece is seen, fitted with a clear margin, on a clear ground: four
 *  bytes a pixel (red, green, blue, alpha). */
export function piecePixels(model: Model, width: number, height: number): Uint8ClampedArray<ArrayBuffer> {
  const view = new DataView(model.vertices);
  const count = model.vertices.byteLength / STRIDE;
  const [turnSin, turnCos, downSin, downCos] = [
    Math.sin(VIEW_TURN),
    Math.cos(VIEW_TURN),
    Math.sin(VIEW_DOWN),
    Math.cos(VIEW_DOWN),
  ];
  // The piece's front faces +y: the eye stands out along `toward`, its right along `right`, its up along `up`.
  const toward: Three = [downCos * turnSin, downCos * turnCos, downSin];
  const right: Three = [-turnCos, turnSin, 0];
  const up: Three = [-downSin * turnSin, -downSin * turnCos, downCos];
  const light = normalised([
    toward[0] * 0.6 - right[0] * 0.5,
    toward[1] * 0.6 - right[1] * 0.5,
    toward[2] * 0.6 + 0.65,
  ]);
  const across = new Float32Array(count);
  const down = new Float32Array(count);
  const near = new Float32Array(count);
  for (let vertex = 0; vertex < count; vertex++) {
    const point = [0, 4, 8].map((offset) => view.getFloat32(vertex * STRIDE + offset, true)) as unknown as Three;
    across[vertex] = dot(point, right);
    down[vertex] = -dot(point, up);
    near[vertex] = dot(point, toward);
  }
  let [west, east, north, south] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const index of model.indices) {
    [west, east] = [Math.min(west, across[index] ?? 0), Math.max(east, across[index] ?? 0)];
    [north, south] = [Math.min(north, down[index] ?? 0), Math.max(south, down[index] ?? 0)];
  }
  const [wide, high] = [width * SAMPLES, height * SAMPLES];
  const colours = new Float32Array(wide * high * 3);
  const depth = new Float32Array(wide * high).fill(-Infinity);
  const room = 1 - 2 * MARGIN;
  const scale = Math.min((wide * room) / Math.max(east - west, 1e-6), (high * room) / Math.max(south - north, 1e-6));
  const [middleX, middleY] = [(west + east) / 2, (north + south) / 2];
  // Each corner where it falls on the samples' grid, and how near the eye.
  const corner = (vertex: number) => ({
    left: wide / 2 + ((across[vertex] ?? 0) - middleX) * scale,
    top: high / 2 + ((down[vertex] ?? 0) - middleY) * scale,
    near: near[vertex] ?? 0,
  });
  for (let start = 0; start + 2 < model.indices.length; start += 3) {
    const vertices = [...model.indices.subarray(start, start + 3)];
    const [one, two, three] = vertices.map(corner) as [Corner, Corner, Corner];
    const area = edge(one, two, three.left, three.top);
    if (Math.abs(area) < 1e-9) continue;
    const colour = shaded(view, vertices, toward, light);
    const lefts = [one.left, two.left, three.left];
    const tops = [one.top, two.top, three.top];
    const [first, last] = [
      Math.max(0, Math.floor(Math.min(...lefts))),
      Math.min(wide - 1, Math.ceil(Math.max(...lefts))),
    ];
    const [top, bottom] = [
      Math.max(0, Math.floor(Math.min(...tops))),
      Math.min(high - 1, Math.ceil(Math.max(...tops))),
    ];
    for (let row = top; row <= bottom; row++)
      for (let column = first; column <= last; column++) {
        // The sample's share of each corner, by the triangle each edge makes with it.
        const [left, down] = [column + 0.5, row + 0.5];
        const shareOne = edge(two, three, left, down) / area;
        const shareTwo = edge(three, one, left, down) / area;
        const shareThree = 1 - shareOne - shareTwo;
        if (shareOne < 0 || shareTwo < 0 || shareThree < 0) continue;
        const nearness = shareOne * one.near + shareTwo * two.near + shareThree * three.near;
        const sample = row * wide + column;
        if (nearness <= (depth[sample] ?? 0)) continue;
        depth[sample] = nearness;
        colours.set(colour, sample * 3);
      }
  }
  // Each pixel the average of its samples drawn, as covered as its share of them is.
  const pixels = new Uint8ClampedArray(width * height * 4);
  for (let row = 0; row < height; row++)
    for (let column = 0; column < width; column++) {
      const sum = [0, 0, 0];
      let covered = 0;
      for (let step = 0; step < SAMPLES * SAMPLES; step++) {
        const sample = (row * SAMPLES + Math.floor(step / SAMPLES)) * wide + column * SAMPLES + (step % SAMPLES);
        if (depth[sample] === -Infinity) continue;
        covered++;
        sum.forEach((part, place) => (sum[place] = part + (colours[sample * 3 + place] ?? 0)));
      }
      if (covered === 0) continue;
      const out = (row * width + column) * 4;
      pixels.set(
        [...sum.map((part) => Math.round((part / covered) * 255)), Math.round((covered / SAMPLES ** 2) * 255)],
        out,
      );
    }
  return pixels;
}

/** A triangle's colour: its material's tone, lit by how its corners' normals, turned to the eye, face the light. */
function shaded(view: DataView, corners: readonly number[], toward: Three, light: Three): Three {
  const material = DRAWN_MATERIALS[view.getUint8((corners[0] ?? 0) * STRIDE + 16)] ?? 'timber';
  const tone = TONES[material];
  if (ALIGHT.has(material)) return tone;
  const summed = (axis: number) =>
    corners.reduce((sum, corner) => sum + view.getInt8(corner * STRIDE + 12 + axis) / 127, 0);
  const normal: Three = [summed(0), summed(1), summed(2)];
  // A sheet's back is lit as its front, as the shader lights cloth.
  const unit = normalised(dot(normal, toward) < 0 ? [-normal[0], -normal[1], -normal[2]] : normal);
  const lit = AMBIENT + DIRECT * Math.max(0, dot(unit, light));
  return [tone[0] * lit, tone[1] * lit, tone[2] * lit];
}

/** A corner of a triangle on the samples' grid, and how near the eye. */
interface Corner {
  readonly left: number;
  readonly top: number;
  readonly near: number;
}

/** Twice the area, signed, of the triangle `from`, `to` and the point at `left`, `top`. */
const edge = (from: Corner, to: Corner, left: number, top: number): number =>
  (to.left - from.left) * (top - from.top) - (to.top - from.top) * (left - from.left);

const dot = (one: Three, two: Three): number => one[0] * two[0] + one[1] * two[1] + one[2] * two[2];

function normalised(vector: Three): Three {
  const length = Math.hypot(...vector) || 1;
  return [vector[0] / length, vector[1] / length, vector[2] / length];
}

const pictures = new Map<string, Picture>();

/** A piece's picture, the one wherever it shows; null while its model has not come. */
export function piecePicture(id: string): Picture | null {
  const kept = pictures.get(id);
  if (kept) return kept;
  const model = pieceModel(id);
  if (!model) return null;
  const picture: Picture = {
    key: `furniture piece ${id}`,
    source: {
      draw: (context, width, height) =>
        context.putImageData(new ImageData(piecePixels(model, width, height), width, height), 0, 0),
    },
  };
  pictures.set(id, picture);
  return picture;
}

/** A piece's picture `size` CSS pixels a side, its tile empty until its model has come. */
export function pieceNode(id: string, size: number): Node {
  const picture = piecePicture(id);
  return { width: size, height: size, ...(picture && { picture }) };
}
