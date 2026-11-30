// The props' surfaces by name, each the picture it is painted from, how a picture is made a surface's detail, the
// WGSL that reads them, and the forged props' plain swatches given one: what the page's thread, the painting workers
// and every drawer share. The array itself is the city's (city/surfaces.ts).
import { PALETTE_RGB } from './palette.ts';
import { paintPicture, pictureSize, type Picture } from './picture.ts';

/** A surface's middle grey: what a detail's mean is painted at, and so the factor 1 a shader reads it as. */
export const DETAIL_MIDDLE = 128;
/** The least contrast a detail keeps: a share of its mean, the deviation each channel's texels take from it. */
export const DETAIL_CONTRAST = 0.2;
/** The contrast a quiet surface is laid at exactly, more or less than painted: lime plaster, even at arm's length. */
export const QUIET_CONTRAST = 0.05;

/** How a surface's detail is made: keeping its own hues ('colour'), its light alone ('grey'), or its light alone at
 *  QUIET_CONTRAST ('quiet'). */
export type DetailKind = 'colour' | 'grey' | 'quiet';

/** Turns an RGBA picture into a surface's detail in place: each channel over its own mean, so a prop tinted by it keeps
 *  its colour, laid about DETAIL_MIDDLE; a picture of less contrast than DETAIL_CONTRAST is lifted to it. A `grey` one
 *  keeps only its light, every channel the texel's light over the picture's: a stone whose lavender flecks would
 *  blotch a plastered wall pink; a `quiet` one too, laid at QUIET_CONTRAST. */
export const asDetail = (rgba: Uint8Array, kind: DetailKind = 'colour'): void => {
  if (kind !== 'colour')
    for (let texel = 0; texel < rgba.length; texel += 4)
      rgba.fill(
        Math.round((rgba[texel] * 299 + rgba[texel + 1] * 587 + rgba[texel + 2] * 114) / 1000),
        texel,
        texel + 3,
      );
  aboutMeans(rgba, true, kind === 'quiet' ? QUIET_CONTRAST : null);
};

/** Lifts a faint picture in place to DETAIL_CONTRAST about each channel's own mean, its colour kept: a prop's grass
 *  or timber painted too even to read. A picture of more contrast is left as it is. */
export const liftFaint = (rgba: Uint8Array): void => aboutMeans(rgba, false);

/** Each channel's texels about its mean, lifted to DETAIL_CONTRAST (or laid at `exactly`), laid about DETAIL_MIDDLE
 *  (`toMiddle`) or about the mean itself. */
function aboutMeans(rgba: Uint8Array, toMiddle: boolean, exactly: number | null = null): void {
  const texels = rgba.length / 4;
  const means = [0, 1, 2].map((channel) => {
    let sum = 0;
    for (let texel = 0; texel < texels; texel++) sum += rgba[texel * 4 + channel];
    return Math.max(1, sum / texels);
  });
  let spread = 0;
  for (let texel = 0; texel < texels; texel++)
    for (let channel = 0; channel < 3; channel++) spread += (rgba[texel * 4 + channel] / means[channel] - 1) ** 2;
  const deviation = Math.max(1e-3, Math.sqrt(spread / (texels * 3)));
  const gain = exactly === null ? Math.max(1, DETAIL_CONTRAST / deviation) : exactly / deviation;
  for (let texel = 0; texel < texels; texel++)
    for (let channel = 0; channel < 3; channel++) {
      const share = 1 + gain * (rgba[texel * 4 + channel] / means[channel] - 1);
      const middle = toMiddle ? DETAIL_MIDDLE : means[channel];
      rgba[texel * 4 + channel] = Math.max(0, Math.min(255, Math.round(middle * share)));
    }
}

/** Each surface's picture: boards, the props' own iron, bone, weave, wax, clay, bark, lime plaster and dressed stone
 *  (archive 1025), the dressing's gilt brass and rope, ashlar, the ground's stone, grass and earth, flagstones,
 *  shingles and leaves. */
export const SURFACES = {
  timber: [171, 3],
  iron: [1025, 0],
  gilt: [1321, 5],
  bone: [1025, 1],
  weave: [1025, 2],
  wax: [1025, 3],
  clay: [1025, 4],
  bark: [1025, 5],
  rope: [1321, 3],
  stone: [109, 1],
  rubble: [302, 3],
  grass: [302, 2],
  earth: [302, 1],
  plaster: [1025, 6],
  paving: [324, 2],
  shingles: [369, 3],
  leaves: [89, 0],
  dressed: [1025, 7],
} as const satisfies Readonly<Record<string, readonly [number, number]>>;
export type SurfaceName = keyof typeof SURFACES;
export const SURFACE_NAMES = Object.keys(SURFACES) as SurfaceName[];

/** The surfaces whose pictures' own hues would stain what wears them: each keeps its light alone (`asDetail`). */
export const GREY_SURFACES: ReadonlySet<SurfaceName> = new Set(['stone', 'dressed', 'rubble', 'paving', 'gilt']);
/** The surfaces laid quiet, their light alone at QUIET_CONTRAST. */
export const QUIET_SURFACES: ReadonlySet<SurfaceName> = new Set(['plaster']);

/** How each surface's detail is made. */
export const detailOf = (name: SurfaceName): DetailKind =>
  QUIET_SURFACES.has(name) ? 'quiet' : GREY_SURFACES.has(name) ? 'grey' : 'colour';

/** A surface's layer in the array. */
export const surfaceLayer = (name: SurfaceName): number => SURFACE_NAMES.indexOf(name);

/** Texels a metre a surface is laid at: as a forged prop wears its pictures (models' TEXELS_PER_METRE). */
export const SURFACE_TEXELS_PER_METRE = 40;

/** How many times finer than SURFACE_TEXELS_PER_METRE a surface of small things is laid: cloth's threads and rope's
 *  strands a few millimetres, wax's drips, clay's rings and gilt's hammer marks the size of a candle or a pot. */
const FINER: Readonly<Partial<Record<SurfaceName, number>>> = { weave: 4, rope: 4, wax: 2, clay: 2, gilt: 2 };

/** A surface's picture across and down, metres, as a forged prop wears its pictures. */
const metresOf = (name: SurfaceName): string => {
  const [archive, record] = SURFACES[name];
  const size = pictureSize(archive, record) ?? { width: 64, height: 64 };
  const perMetre = SURFACE_TEXELS_PER_METRE * (FINER[name] ?? 1);
  return `vec2f(${(size.width / perMetre).toFixed(3)}, ${(size.height / perMetre).toFixed(3)})`;
};

/** The surfaces in WGSL, bound at `group`, `binding` (the array) and the next (its sampler): `surface_at` reads a
 *  layer at a uv in its own repeats, `surface_metric` at a uv in metres, `surface_cast` at a point in metres, laid on
 *  the axis its face looks along most.
 *  Each takes its place's derivatives, taken where every pixel still runs, so it may be read in any branch. */
export const surfaceWgsl = (group: number, binding: number): string => /* wgsl */ `
@group(${group}) @binding(${binding}) var surfaces: texture_2d_array<f32>;
@group(${group}) @binding(${binding + 1}) var surface_sampler: sampler;
const SURFACE_METRES = array<vec2f, ${SURFACE_NAMES.length}>(${SURFACE_NAMES.map(metresOf).join(', ')});

fn surface_at(layer: u32, uv: vec2f, uv_dx: vec2f, uv_dy: vec2f) -> vec3f {
  return textureSampleGrad(surfaces, surface_sampler, uv, layer, uv_dx, uv_dy).rgb * ${(255 / DETAIL_MIDDLE).toFixed(5)};
}

// A point's two numbers across the face it lies on: a floor's or a roof's by x and y, a wall's along it and down.
fn surface_plane(at: vec3f, normal: vec3f) -> vec2f {
  let facing = abs(normal);
  if facing.z >= facing.x && facing.z >= facing.y { return at.xy; }
  if facing.x >= facing.y { return vec2f(at.y, -at.z); }
  return vec2f(at.x, -at.z);
}

fn surface_metric(layer: u32, uv: vec2f, uv_dx: vec2f, uv_dy: vec2f) -> vec3f {
  let metres = SURFACE_METRES[layer];
  return surface_at(layer, uv / metres, uv_dx / metres, uv_dy / metres);
}

fn surface_cast(layer: u32, at: vec3f, at_dx: vec3f, at_dy: vec3f, normal: vec3f) -> vec3f {
  return surface_metric(layer, surface_plane(at, normal), surface_plane(at_dx, normal), surface_plane(at_dy, normal));
}
`;

/** The surface a forged prop's plain swatch (archive 0, or 1 past palette index 128) stands for, by its colour: a
 *  grey light stone or dark iron, a brown wood, and any other hue (a cushion's green, a hanging's rose) cloth. */
export function swatchSurface(archive: number, record: number): SurfaceName {
  const index = (archive === 1 ? 128 : 0) + record;
  const [red, green, blue] = [0, 1, 2].map((channel) => PALETTE_RGB[index * 3 + channel]);
  const most = Math.max(red, green, blue);
  if (most - Math.min(red, green, blue) < most * 0.12) return most > 100 ? 'stone' : 'iron';
  return red >= green && green >= blue ? 'timber' : 'weave';
}

/** A forged prop's plain swatch painted as its surface (`swatchSurface`) in the swatch's own colour: its mean that
 *  colour, so the prop keeps its hue and gains its material. DFO's swatch itself is one colour throughout. */
export function swatchPicture(archive: number, record: number): Picture | null {
  const [surfaceArchive, surfaceRecord] = SURFACES[swatchSurface(archive, record)];
  const picture = paintPicture(surfaceArchive, surfaceRecord, 0, new Map());
  if (!picture) return null;
  asDetail(picture.rgba);
  const index = (archive === 1 ? 128 : 0) + record;
  for (let texel = 0; texel < picture.rgba.length; texel += 4)
    for (let channel = 0; channel < 3; channel++) {
      const shade = (picture.rgba[texel + channel] * PALETTE_RGB[index * 3 + channel]) / DETAIL_MIDDLE;
      picture.rgba[texel + channel] = Math.min(255, Math.round(shade));
    }
  return picture;
}
