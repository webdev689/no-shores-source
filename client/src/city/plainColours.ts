// The city's plain colours in WGSL (cityShaders.ts holds the rest): gold, iron, bone, every cloth and still water,
// each painted in the shader on the texels a picture would have, and the sampled picture's colour for every other
// layer. It reads the city's view, its noise and its plain surfaces, which the shaders it is put in declare.
import { CLOTH_STEP_WGSL } from '../dyeMotionWgsl.ts';
import { CLOTH_COLOURS, COLOUR_LAYERS } from './pictures.ts';
import type { ClothMaterial } from './plan.ts';
import { type SurfaceName, surfaceLayer } from '../textures/surfaceList.ts';

/** The surface each plain colour wears under what the shader paints on it: gilt, wrought iron, bone, and every
 *  cloth the one weave. */
export const PLAIN_SURFACES: Readonly<Record<'gold' | 'iron' | 'bone' | ClothMaterial, SurfaceName>> = {
  gold: 'gilt',
  iron: 'iron',
  bone: 'bone',
  ...(Object.fromEntries(Object.keys(CLOTH_COLOURS).map((cloth) => [cloth, 'weave'])) as Record<
    ClothMaterial,
    'weave'
  >),
};

/** A plain colour's surface at its uv (surfaces.ts `plain_surface`). */
const wears = (plain: keyof typeof PLAIN_SURFACES): string => `plain_surface(${surfaceLayer(PLAIN_SURFACES[plain])}u)`;

/** Each cloth's case of `colour_of`: its dye under the weave. The Lamplighters' follows Lamplighter Gold as the
 *  armour wears it: the weave's light laid across the dye's ramp (cityShaders.ts' `LAMPLIGHT_CLOTH`), its brightest
 *  threads gold and the rest black. */
export const CLOTH_CASES = Object.entries(CLOTH_COLOURS)
  .filter(([cloth]) => cloth !== 'lamplighter_gold')
  .map(([cloth, colour]) => {
    const layer = COLOUR_LAYERS[cloth as ClothMaterial];
    const dye = `vec3f(${colour.map((channel) => channel.toFixed(3)).join(', ')})`;
    return `    case ${layer}u: { return ${dye} * weave_of(texel, threads, fade) * ${wears(cloth as ClothMaterial)}; }`;
  })
  .join('\n').concat(`
    case ${COLOUR_LAYERS.lamplighter_gold}u: {
      // Far off, where the threads are finer than a pixel, the weave's mean light: the cloth stays dark, never gold.
      let light = mix(0.95, weave_of(texel, threads, fade), fade);
      return LAMPLIGHT_CLOTH[u32(${CLOTH_STEP_WGSL})];
    }`);

export const PLAIN_COLOUR_WGSL = /* wgsl */ `
// Cloth's weave over its dye: its threads crossing, a thread here and there thicker, the dye taken unevenly.
fn weave_of(texel: vec2f, threads: vec2f, fade: f32) -> f32 {
  let crossing = abs(fract(threads) - 0.5) * 2.0;
  let slub = texel_hash(vec2i(i32(floor(threads.y)), 7)) - 0.5;
  return (1.0 - 0.1 * fade * max(crossing.x, crossing.y)) * (1.0 + 0.08 * fade * slub)
    * (0.95 + 0.1 * sky_noise(texel / 10.0));
}

// A plain colour's albedo, or the sampled picture's. A plain colour is painted on the texels a picture would have
// (PLAIN_TEXELS to its uv), so its grain reads as painted, as the pictures' does: wrought iron's hammer marks, pits and
// rust; gilding burnished and worn through to the bronze; bone's grain and yellowing; cloth its dye under a fine weave
// of uneven threads, the dye taken unevenly; still water stirring. A picture is lighter or darker in patches some
// metres wide, so its
// repeats do not line up across a wall.
fn colour_of(layer: u32, sampled: vec3f, uv: vec2f, place: vec3f, normal: vec3f) -> vec3f {
  let texel = floor(uv * PLAIN_TEXELS);
  let cell = vec2i(texel);
  let mark = texel_hash(cell) - 0.5;
  let threads = uv * 160.0;
  // the threads fade where they are finer than a pixel: their derivative is taken here, before any branch
  let fade = clamp(1.5 - 2.0 * max(length(fwidth(threads)), 0.0), 0.0, 1.0);
  plain_uv = uv;
  plain_dx = dpdx(uv);
  plain_dy = dpdy(uv);
  switch layer {
    case GOLD: {
      let worn = smoothstep(0.62, 0.8, sky_noise(texel / 5.0));
      let glint = select(0.0, 0.16, texel_hash(cell + vec2i(31, 17)) > 0.93);
      let gilt = vec3f(0.86, 0.66, 0.26) * (1.0 + 0.18 * mark + glint);
      return mix(gilt, vec3f(0.5, 0.33, 0.14) * (1.0 + 0.2 * mark), worn * 0.8) * ${wears('gold')};
    }
    case IRON: {
      let pit = select(1.0, 0.55, texel_hash(cell + vec2i(7919, 1049)) > 0.94);
      let bloom = smoothstep(0.55, 0.85, sky_noise(texel / 6.0) + 0.25 * max(normal.z, 0.0));
      let iron = vec3f(0.24, 0.25, 0.27) * (1.0 + 0.22 * mark) * pit;
      return mix(iron, vec3f(0.35, 0.19, 0.11) * (1.0 + 0.3 * mark), bloom * 0.7) * ${wears('iron')};
    }
    case BONE: {
      let grain = sin(texel.y * 0.9 + sky_noise(texel / 9.0) * 9.0) * 0.5 + 0.5;
      let aged = sky_noise(texel / 12.0);
      let bone = mix(vec3f(0.88, 0.86, 0.78), vec3f(0.8, 0.72, 0.55), aged * 0.6) * (0.94 + 0.08 * grain + 0.06 * mark);
      return bone * ${wears('bone')};
    }
    case PANE: {
      // a window's glass, dark and faintly green, each small pane of it a little lighter or darker than the next
      return vec3f(0.11, 0.14, 0.15) * (1.0 + 0.3 * mark);
    }
    case WATER: {
      // still water, deep green-blue, its face stirring slowly in light and shade
      let stir = sky_noise(place.xy * 1.6 + vec2f(view.eye.w * 0.25, view.eye.w * 0.17));
      return vec3f(0.12, 0.27, 0.31) * (0.85 + 0.3 * stir);
    }
${CLOTH_CASES}
    default: { return sampled * (0.93 + 0.14 * sky_noise(place.xy / 7.0)); }
  }
}
`;
