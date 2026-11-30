// The props' surfaces: one small texture array of the pictures a material wears where its mesh names no picture of its
// own (the events' and outposts' props, the islands' modules, the city's and the dungeons' plain colours). Each is
// painted as a detail about 1 (`asDetail`), its own colour taken out, so a prop keeps the colour it is drawn in and
// gains its material's surface. One array serves every place, painted once, off the page's thread.
import { type Gpu, TEXTURE_USAGE } from '../gpu.ts';
import { pictureSize } from '../textures/picture.ts';
import { CityPainter, painting } from './painter.ts';
import type { BookPicture } from './pictures.ts';
import {
  DETAIL_MIDDLE,
  detailOf,
  SURFACE_NAMES,
  SURFACES,
  surfaceLayer,
  surfaceWgsl,
} from '../textures/surfaceList.ts';

export { type SurfaceName, SURFACE_NAMES, SURFACES, surfaceLayer, surfaceWgsl } from '../textures/surfaceList.ts';

/** The array's pictures, a layer a surface, each grey until painted: a detail of 1, the prop's own colour. */
export const SURFACE_PICTURES: readonly BookPicture[] = SURFACE_NAMES.map((name) => {
  const [archive, record] = SURFACES[name];
  const size = pictureSize(archive, record);
  const middle = DETAIL_MIDDLE / 255;
  return {
    archive,
    record,
    width: size?.width ?? 64,
    height: size?.height ?? 64,
    uses: ['prop'],
    tint: null,
    guess: [middle, middle, middle],
    detail: detailOf(name),
  };
});

/** The surfaces in the city's WGSL (cityShaders.ts), bound as `surfaceBindings` binds them: the layers its plain
 *  colours wear, and `plain_surface`, a plain colour's surface at the uv `colour_of` sets. */
export const PLAIN_SURFACE_WGSL = /* wgsl */ `
${surfaceWgsl(0, 8)}
const GILT = ${surfaceLayer('gilt')}u;
const WEAVE = ${surfaceLayer('weave')}u;
// The uv a plain colour is drawn at, and its derivatives, for its surface (plain_surface): set by colour_of.
var<private> plain_uv: vec2f;
var<private> plain_dx: vec2f;
var<private> plain_dy: vec2f;
// A plain colour's surface at its uv, a picture over its texels as one of the forged models' would lie; cloth's
// threads four times finer and gilt's hammer marks twice, as the props lay them (surfaceList.ts FINER).
fn plain_surface(layer: u32) -> vec3f {
  let finer = select(select(1.0, 2.0, layer == GILT), 4.0, layer == WEAVE);
  return surface_at(layer, plain_uv * finer, plain_dx * finer, plain_dy * finer);
}
`;

/** The surfaces as the city's group binds them (cityGpu.ts): the array at 8, its sampler at 9. */
export function surfaceBindings(gpu: Gpu): GPUBindGroupEntry[] {
  const { view, sampler } = surfacesOf(gpu);
  return [
    { binding: 8, resource: view },
    { binding: 9, resource: sampler },
  ];
}

/** One layer of one texel, a detail of 1. */
function greyLayer(gpu: Gpu): GPUTextureView {
  const texture = gpu.device.createTexture({
    size: [1, 1, 1],
    format: 'rgba8unorm',
    usage: TEXTURE_USAGE.textureBinding | TEXTURE_USAGE.copyDestination,
  });
  const grey = Uint8Array.of(DETAIL_MIDDLE, DETAIL_MIDDLE, DETAIL_MIDDLE, 255);
  gpu.device.queue.writeTexture({ texture }, grey, { bytesPerRow: 4, rowsPerImage: 1 }, [1, 1, 1]);
  return texture.createView({ dimension: '2d-array' });
}

const SURFACE_BOOK = { pictures: SURFACE_PICTURES };

/** A device's surfaces: the array, painted once, its sampler, and whether it is still painting. */
type Surfaces = { readonly view: GPUTextureView; readonly sampler: GPUSampler; painting(): boolean };

/** Each device's surfaces. */
const made = new WeakMap<GPUDevice, Surfaces>();

/** Each device's callers told as each surface is painted: a page that draws only when asked (the island editor). */
const told = new WeakMap<GPUDevice, Set<() => void>>();

/** The surfaces on `gpu`'s device, made and set painting the first time they are asked for; `painted` is called as
 *  each is painted. */
export function surfacesOf(gpu: Gpu, painted?: () => void): Surfaces {
  const tell = told.get(gpu.device) ?? new Set<() => void>();
  told.set(gpu.device, tell);
  if (painted) tell.add(painted);
  const known = made.get(gpu.device);
  if (known) return known;
  // Where no worker can paint them (Node, under test), one grey layer stands for them all: each prop its colour alone.
  const painter =
    typeof Worker === 'undefined' ? null : new CityPainter(gpu, SURFACE_BOOK, () => tell.forEach((each) => each()));
  const view = painter?.view ?? greyLayer(gpu);
  const sampler = gpu.device.createSampler({
    addressModeU: 'repeat',
    addressModeV: 'repeat',
    magFilter: 'nearest',
    minFilter: 'linear',
    mipmapFilter: 'linear',
  });
  const surfaces = { view, sampler, painting: () => painter !== null && painting(painter) };
  made.set(gpu.device, surfaces);
  return surfaces;
}
