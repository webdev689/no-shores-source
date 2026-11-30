// The dyes' motions in WGSL (`forge/dyeMotion.ts` says what each is and when it moves), kept apart from the marks so
// the composer's worker, which only marks, never builds the shader's tables. It stands outside the layers, as
// elementGlow.ts does, for every drawing layer to take, the interface's too.

import { cosmeticRamp } from './forge/cosmetics.ts';
import {
  DYE_WRAP_S,
  EMBER_DRIFT,
  EMBER_LIFE,
  EMBER_PAD,
  EMBER_RISE,
  EMBER_S,
  EMBER_SHARE,
  MARK_BASE,
  MOTIONS,
  MOVING_DYES,
  SHADOW_DRIFT,
  STRIKE_LIT,
  STRIKE_S,
  STRIKE_SHARE,
  SUN_ACCENT,
  SUN_S,
} from './forge/dyeMotion.ts';
import { PaletteSnap, type Rgb } from './forge/dyes.ts';
import { PALETTE_RGB } from './textures/palette.ts';

const PALETTE: readonly Rgb[] = Array.from(
  { length: 256 },
  (_unused, index) => [...PALETTE_RGB.slice(index * 3, index * 3 + 3)] as unknown as Rgb,
);
/** The sparks' colours, young to dying, as the Hard emblem's embers burn (`emblemSign.ts`), on the palette. */
const SPARKS: readonly Rgb[] = [
  [255, 236, 170],
  [255, 138, 60],
  [200, 40, 30],
].map((colour) => {
  const pixel = Uint8Array.from([...colour, 255]);
  new PaletteSnap(PALETTE).snap(pixel);
  return [...pixel.subarray(0, 3)] as unknown as Rgb;
});

const vec3 = (colour: Rgb) => `vec3f(${colour.map((channel) => (channel / 255).toFixed(4)).join(', ')})`;
const f32 = (value: number) => value.toFixed(4);

/** The motions' shared WGSL: the moving dyes' ramps on the palette, the sparks' colours, and each motion. */
export const DYE_WGSL = /* wgsl */ `
const DYE_RAMPS = array<vec3f, ${MOTIONS.length * 16}>(
  ${MOVING_DYES.flatMap((id) => (cosmeticRamp(id, PALETTE) ?? []).map(vec3)).join(',\n  ')}
);
const DYE_SPARKS = array<vec3f, 3>(${SPARKS.map(vec3).join(', ')});
const DYE_ORDER = array<f32, 16>(0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0);
const DYE_STRIKE_LIT = array<bool, 4>(${STRIKE_LIT.join(', ')});

fn dye_hash(value: u32) -> f32 {
  var x = value * 747796405u + 2891336453u;
  x = ((x >> ((x >> 28u) + 4u)) ^ x) * 277803737u;
  return f32((x >> 22u) ^ x) / 4294967296.0;
}

// A moving dye's colour at a step of its ramp, motion 1 to 4.
fn dye_ramp(motion: u32, step: i32) -> vec3f {
  return DYE_RAMPS[(motion - 1u) * 16u + u32(clamp(step, 0, 15))];
}

// The motion (1 to 4, 0 for none) and the step a texel's alpha marks.
fn dye_mark(alpha: f32) -> vec2u {
  let value = u32(round(alpha * 255.0));
  if (value < ${MARK_BASE}u || value >= ${MARK_BASE + MOTIONS.length * 16}u) { return vec2u(0u); }
  return vec2u(1u + (value - ${MARK_BASE}u) / 16u, (value - ${MARK_BASE}u) % 16u);
}

// Lightning: now and then a bolt in six jagged legs flickers down across the figure's middle, a texel of white on
// the dye with a dim edge a texel wide, the rest of the dye a step lighter while it is lit.
fn dye_lightning(at: vec2i, size: vec2i, time: f32, step: i32, colour: vec4f) -> vec4f {
  let window = u32(floor(time / ${f32(STRIKE_S)}));
  if (dye_hash(window * 16u) >= ${f32(STRIKE_SHARE)}) { return colour; }
  let start = dye_hash(window * 16u + 1u) * ${f32(STRIKE_S - 0.4)};
  let frame = i32(floor((time - f32(window) * ${f32(STRIKE_S)} - start) * 12.0));
  if (frame < 0 || frame > 3 || !DYE_STRIKE_LIT[frame]) { return colour; }
  let wide = vec2f(size);
  let top = vec2f(mix(0.3, 0.7, dye_hash(window * 16u + 2u)), 0.4 * dye_hash(window * 16u + 3u)) * wide;
  let foot = vec2f(mix(0.3, 0.7, dye_hash(window * 16u + 4u)), 0.6 + 0.4 * dye_hash(window * 16u + 5u)) * wide;
  let texel = vec2f(at) + 0.5;
  var begin = top;
  var near = 1e3;
  for (var leg = 1u; leg <= 6u; leg++) {
    var end = mix(top, foot, f32(leg) / 6.0);
    if (leg < 6u) {
      end += (vec2f(dye_hash(window * 32u + 16u + leg), dye_hash(window * 32u + 24u + leg)) - 0.5) * vec2f(16.0, 6.0);
    }
    let along = end - begin;
    let share = clamp(dot(texel - begin, along) / max(dot(along, along), 1e-4), 0.0, 1.0);
    near = min(near, length(texel - begin - along * share));
    begin = end;
  }
  if (near < 0.71) { return vec4f(dye_ramp(1u, 15), 2.0); }
  if (near < 1.25) { return vec4f(dye_ramp(1u, step + 4), colour.w); }
  return vec4f(dye_ramp(1u, step + 1), colour.w);
}

// Sun: the gold of the brightest steps rises a step past its own and sets four below it, slowly, whole steps at a time.
fn dye_sun(time: f32, step: i32, colour: vec4f) -> vec4f {
  if (step < ${SUN_ACCENT}) { return colour; }
  let shift = i32(round(2.5 * cos(time / ${f32(SUN_S)} * 6.2831853) - 1.5));
  return vec4f(dye_ramp(2u, step + shift), colour.w);
}

// A smoke's value at 'place' on a lattice of 'cell' texels repeating every 'period' cells, 0 to 1.
fn dye_noise(place: vec2f, cell: f32, period: vec2u) -> f32 {
  let scaled = place / cell;
  let corner = floor(scaled);
  let within = scaled - corner;
  let ease = within * within * (3.0 - 2.0 * within);
  let low = vec2u(corner) % period;
  let high = (low + 1u) % period;
  let a = dye_hash(low.x + low.y * 977u);
  let b = dye_hash(high.x + low.y * 977u);
  let c = dye_hash(low.x + high.y * 977u);
  let d = dye_hash(high.x + high.y * 977u);
  return mix(mix(a, b, ease.x), mix(c, d, ease.x), ease.y);
}

// Shadow: large patches of smoke drift across the dye, a whole texel at a time, near black within and dithered at
// their edge.
fn dye_shadow(at: vec2i, time: f32, step: i32, colour: vec4f) -> vec4f {
  let drift = floor(time * vec2f(${SHADOW_DRIFT[0]}.0, ${SHADOW_DRIFT[1]}.0));
  // Whole over the clock's wrap: the patches repeat every 960 by 480 texels, as far as the smoke drifts in one.
  let place = vec2f(at) - drift + vec2f(${DYE_WRAP_S * SHADOW_DRIFT[0]}.0, ${DYE_WRAP_S * SHADOW_DRIFT[1]}.0);
  let smoke = 0.7 * dye_noise(place, 16.0, vec2u(60u, 30u)) + 0.3 * dye_noise(place, 8.0, vec2u(120u, 60u));
  if (smoke > 0.62) { return vec4f(dye_ramp(3u, step / 6), colour.w); }
  let cell = vec2u(at) % 4u;
  let order = (DYE_ORDER[cell.y * 4u + cell.x] + 0.5) / 16.0;
  if (smoke > 0.53 && order < (smoke - 0.53) / 0.09) { return vec4f(dye_ramp(3u, step - 6), colour.w); }
  return colour;
}

// The spark that stands at 'at' this moment, if any: the texel it rose from (in the picture, 'size' texels) and its
// stage, young, burning or dying; x below 0 for none. Each column has two sparks on loops of their own, born in the
// figure's upper three fifths below the pad, rising and drifting out from its middle, a dying texel trailing under a young one.
fn dye_spark(at: vec2i, size: vec2i, time: f32) -> vec3i {
  for (var back = -${EMBER_DRIFT}; back <= ${EMBER_DRIFT}; back++) {
    let column = at.x - back;
    if (column < 0 || column >= size.x) { continue; }
    let out = select(-1, 1, column * 2 >= size.x);
    // Only a column on the side it drifts toward can reach 'at'.
    if (back != 0 && sign(back) != out) { continue; }
    for (var lane = 0u; lane < 2u; lane++) {
      let seed = u32(column) * 8u + lane * 2u;
      if (dye_hash(seed + 2u) >= ${f32(EMBER_SHARE)}) { continue; }
      let lap = time / ${f32(EMBER_S)} + dye_hash(seed + 1u);
      let age = fract(lap);
      if (age >= ${f32(EMBER_LIFE)}) { continue; }
      let share = age / ${f32(EMBER_LIFE)};
      if (out * i32(floor(share * ${EMBER_DRIFT + 1}.0)) != back) { continue; }
      let rise = i32(floor(share * ${EMBER_RISE}.0));
      let born = 0.15 + 0.6 * dye_hash(seed * 7919u + u32(floor(lap)) * 31u + 5u);
      let origin = ${EMBER_PAD.top} + i32(floor(born * f32(size.y - ${EMBER_PAD.top})));
      let stage = select(select(2, 1, share < 0.65), 0, share < 0.3);
      if (origin - rise == at.y) { return vec3i(column, origin, stage); }
      if (origin - rise + 1 == at.y && rise > 0 && stage == 0) { return vec3i(column, origin, 2); }
    }
  }
  return vec3i(-1);
}
`;

/**
 * A picture's texel as its dye moves it, in WGSL: `fn <name>(at: vec2i, size: vec2i, clock: f32, moves: u32<params>)
 * -> vec4f`, the texel at `at` of a picture `size` texels marked with the motions `moves` (`marksOf`), its colour and
 * in w 0 where nothing is drawn, 1 where it is lit as the picture is, 2 where it glows of itself (a bolt, a spark), 3
 * for a spark past the outline. `load` reads a texel of the picture, given the WGSL of its place. A picture with no
 * marks reads its one texel and nothing more.
 */
export function dyeLookWgsl(name: string, params: string, load: (place: string) => string): string {
  return /* wgsl */ `
fn ${name}(at: vec2i, size: vec2i, clock: f32, moves: u32${params}) -> vec4f {
  let texel = ${load('at')};
  var out = vec4f(texel.rgb, select(0.0, 1.0, texel.a >= 0.5));
  if (moves == 0u) { return out; }
  let time = fract(clock / ${DYE_WRAP_S}.0) * ${DYE_WRAP_S}.0;
  let mark = dye_mark(texel.a);
  let step = i32(mark.y);
  if (mark.x == 1u) { out = dye_lightning(at, size, time, step, out); }
  if (mark.x == 2u) { out = dye_sun(time, step, out); }
  if (mark.x == 3u) { out = dye_shadow(at, time, step, out); }
  if ((moves & 8u) == 0u) { return out; }
  let spark = dye_spark(at, size, time);
  if (spark.x >= 0 && spark.y >= 0 && spark.y < size.y && spark.x < size.x) {
    if (dye_mark(${load('spark.xy')}.a).x == 4u) { out = vec4f(DYE_SPARKS[spark.z], select(2.0, 3.0, out.w < 0.5)); }
  }
  return out;
}
`;
}

/** The clock the motions run on wraps here (`forge/dyeMotion.ts`), for a drawing layer that may not import forge. */
export { DYE_WRAP_S };
