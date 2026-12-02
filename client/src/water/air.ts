/**
 * The air between the eye and what it sees, and the finished picture's grade: WGSL the water's backdrop and surface
 * read after WATER_WGSL (its frame) and SKY_DOME_WGSL (the sky's haze and the fog's light).
 */
/** How high the clear air's haze thins by e, metres: thick over the sea and the low land, thinner up a hill. */
export const AIR_SCALE_M = 1500;
/** The finished picture's grade (`graded`): how much its colours are muted, how much more contrast round `pivot`, and
 *  what the shade and the light are tinted by, after Destiny 2's warm light and cool shade. */
export const GRADE = {
  saturation: -0.05,
  contrast: 1.08,
  pivot: 0.45,
  shade: [0.97, 0.99, 1.04],
  light: [1.04, 1.0, 0.95],
} as const;

export const AIR_WGSL = /* wgsl */ `
// How many metres of a line of sight from 'from_height' to 'to_height' the weather's fog lies along: all of it while
// the eye is under the deck's base 'top', only the part under it once the eye has risen to twice that
// (underWeatherM in sky/bolts.ts), so from the Overworld's view over an island the land shows through the rain.
fn under_weather(from_height: f32, to_height: f32, distance_to: f32, top: f32) -> f32 {
  let rise = abs(to_height - from_height);
  let crossed = distance_to * clamp((top - min(from_height, to_height)) / max(rise, 1.0), 0.0, 1.0);
  let under = select(crossed, select(0.0, distance_to, from_height < top), rise < 1.0);
  return mix(distance_to, under, smoothstep(top, 2.0 * top, from_height));
}

// The haze between the eye and what it sees: the air's, toward the dome's colour, and the weather's fog along the line
// under its top, which lies thickest low down (its density falls by e every 60 m up), toward the fog's colour.
const AIR_SCALE_M = ${AIR_SCALE_M.toFixed(1)};
const GRADE_SATURATION = ${GRADE.saturation};
const GRADE_CONTRAST = ${GRADE.contrast};
const GRADE_PIVOT = ${GRADE.pivot};
const GRADE_SHADE = vec3f(${GRADE.shade.join(', ')});
const GRADE_LIGHT = vec3f(${GRADE.light.join(', ')});

fn aerial(colour: vec3f, direction: vec3f, distance_to: f32) -> vec3f {
  let eye_height = frame.eye.z / frame.depth_terms.w;
  let from_height = max(eye_height, 0.0);
  let to_height = max(eye_height + direction.z * min(distance_to, 1e5) / frame.depth_terms.w, 0.0);
  let rise = to_height - from_height;
  let low_from = exp(-from_height / 60.0);
  let low_to = exp(-to_height / 60.0);
  let low = select(60.0 * (low_from - low_to) / rise, low_from, abs(rise) < 1.0);
  let ground_fog = sky_state.fog.w * 1.5 * clamp(low, 0.0, 1.0) * distance_to;
  // The clear air is thickest over the sea and the low land and thins with height (AIR_SCALE_M), so a far hill stands
  // back in it while a high view looks down through less.
  let air_from = exp(-from_height / AIR_SCALE_M);
  let air_to = exp(-to_height / AIR_SCALE_M);
  let thickness = select(AIR_SCALE_M * (air_from - air_to) / rise, air_from, abs(rise) < 1.0);
  let clear_depth = distance_to * clamp(thickness, 0.0, 1.0) / frame.view.z;
  let fog_depth = sky_state.fog.w * under_weather(from_height, to_height, distance_to, frame.coarse_area.w);
  let haze = 1.0 - exp(-clear_depth - fog_depth - ground_fog);
  let foggy = clamp(fog_depth / max(clear_depth + fog_depth, 1e-6) + ground_fog * 0.2, 0.0, 1.0);
  // Only what the fog leaves of the dome's colour is worked out, and the fog's only where there is fog.
  var air = vec3f(0.0);
  // Looking toward the sun the air glows warm with its light, as Destiny 2's haze does; away from it, the sky's own.
  let toward_sun = pow(max(dot(direction, key_toward()), 0.0), 6.0) * sky_state.key.w;
  if (foggy < 1.0) {
    air = sky_haze(vec3f(direction.xy, max(direction.z, 0.02))) * 0.95 + sky_state.key_light.rgb * toward_sun * 0.28;
  }
  if (foggy > 0.0) { air = mix(air, fog_light(direction), foggy); }
  return mix(colour, air, haze);
}

// The finished picture's grade, after Destiny 2's: the colours a little muted, a touch more contrast round the
// middle tones, the light warmed and the shade cooled; and a dither of half a level, so the sky's and the haze's
// long slopes never band.
fn graded(colour: vec3f, pixel: vec2f) -> vec3f {
  let luma = dot(colour, vec3f(0.2126, 0.7152, 0.0722));
  let muted = colour + (colour - vec3f(luma)) * GRADE_SATURATION;
  let shaped = (muted - vec3f(GRADE_PIVOT)) * GRADE_CONTRAST + vec3f(GRADE_PIVOT);
  let toned = shaped * mix(GRADE_SHADE, GRADE_LIGHT, smoothstep(0.12, 0.7, luma));
  let dither = (fract(sin(dot(pixel, vec2f(12.9898, 78.233))) * 43758.547) - 0.5) / 255.0;
  return max(toned + vec3f(dither), vec3f(0.0));
}
`;
