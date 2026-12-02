import { FAR_STORMS_WGSL } from '../sky/farStormsLook.ts';

/**
 * The sky the water's passes draw: the dome's colours with the twilight's glow toward the sun, the stars wheeling
 * about the pole, the moon by its phase, the sun's disc and halo, two layers of cloud by the weather, lit by the key
 * light, the far storms' towers on the horizon (FAR_STORMS_WGSL), the lightning's flash and the weather's fog over it
 * all. It needs WATER_WGSL's frame (the pixel's size).
 * Every noise scale on a cloud plane is a whole number of quarters: the drift wraps at 1024 cells and the noise
 * repeats every 256, so the wrap never shows.
 */
export const SKY_DOME_WGSL = /* wgsl */ `
${FAR_STORMS_WGSL}
const DECK_OCTAVES = vec4f(1.0, 2.25, 4.75, 9.5);
const DECK_WEIGHTS = vec4f(0.5, 0.27, 0.15, 0.08);
const SUN_RADIUS = 0.0105;
const MOON_RADIUS = 0.016;
const STAR_CELLS = 110.0;

fn luma(colour: vec3f) -> f32 {
  return dot(colour, vec3f(0.2126, 0.7152, 0.0722));
}

fn hash3(cell: vec3f) -> vec3f {
  var bits = bitcast<vec3u>(vec3i(cell)) * 1664525u + 1013904223u;
  bits.x += bits.y * bits.z;
  bits.y += bits.z * bits.x;
  bits.z += bits.x * bits.y;
  bits = bits ^ (bits >> vec3u(16u));
  bits.x += bits.y * bits.z;
  bits.y += bits.z * bits.x;
  bits.z += bits.x * bits.y;
  return vec3f(bits) / 4294967295.0;
}

// The warm light of the low sun in the air near it: gold while it stands a little up, deepening to red as it sets,
// gone once it is 12 degrees under. 0 by day.
fn twilight_glow() -> vec3f {
  let height = sky_state.sun.z;
  let strength = smoothstep(-0.21, -0.02, height) * (1.0 - smoothstep(0.04, 0.3, height));
  let colour = mix(vec3f(0.95, 0.34, 0.12), vec3f(1.0, 0.64, 0.3), smoothstep(-0.1, 0.03, height));
  return colour * strength * (1.0 - 0.85 * sky_state.zenith.w);
}

// The fog's colour along 'direction', lit through by the sun: warm toward its bearing while it is low, as a bank glows
// at dawn and dusk (none under a closed deck, as the glow), and a little brighter toward it by day.
fn fog_light(direction: vec3f) -> vec3f {
  let level = normalize(direction.xy + vec2f(1e-5, 0.0));
  let sun_level = normalize(sky_state.sun.xy + vec2f(1e-5, 0.0));
  // Held in 0..1: two unit vectors' dot may round an ulp past 1, and pow of a negative base is undefined in WGSL.
  let toward = clamp(0.5 + 0.5 * dot(level, sun_level), 0.0, 1.0);
  let ahead = pow(max(dot(normalize(direction), sky_state.sun.xyz), 0.0), 8.0) * max(sky_state.sun.z, 0.0);
  return sky_state.fog.rgb + twilight_glow() * pow(toward, 4.0) * 0.45 + sky_state.key_light.rgb * ahead * 0.15;
}

// How much of the weather's fog lies along a view rising 'up': closing in overhead as well, wholly near the horizon.
fn sky_veil(up: f32) -> f32 {
  return 1.0 - exp(-sky_state.fog.w * 150.0 / max(up, 0.05));
}

// The dome's own colour along 'direction', without fog, cloud, stars or bodies: the gradient the weather has set, the
// glow low toward the sun's bearing, and the pink band and the earth's shadow opposite it.
fn sky_dome(direction: vec3f) -> vec3f {
  let up = direction.z;
  let lifted = clamp(up, 0.0, 1.0);
  var colour = mix(sky_state.horizon.rgb, sky_state.zenith.rgb, pow(lifted, 0.45));
  let glow = twilight_glow();
  // By day and deep in the night there is no glow, and nothing here for it to add.
  if (luma(glow) > 0.0) {
    let level = normalize(direction.xy + vec2f(1e-5, 0.0));
    let sun_level = normalize(sky_state.sun.xy + vec2f(1e-5, 0.0));
    let toward = clamp(0.5 + 0.5 * dot(level, sun_level), 0.0, 1.0);
    // The glow takes the blue's place rather than adding to it, and pales toward gold higher up, so the two never
    // mix into purple.
    let low_glow = pow(toward, 3.0) * exp(-lifted * 7.0);
    let high_glow = pow(toward, 6.0) * exp(-lifted * 3.5) * 0.4;
    let near_glow = min(low_glow + high_glow, 1.0);
    colour = colour * (1.0 - 0.6 * clamp(luma(glow) * 1.6, 0.0, 1.0) * near_glow);
    colour += (glow * low_glow + luma(glow) * vec3f(1.05, 0.9, 0.65) * high_glow) * 0.9;
    // Opposite the sun just after it sets: the earth's shadow, bluer, low; a pink band over it.
    let opposite = pow(1.0 - toward, 2.0) * luma(glow);
    colour += vec3f(0.5, 0.3, 0.42) * opposite * smoothstep(0.02, 0.1, lifted) * (1.0 - smoothstep(0.12, 0.3, lifted)) * 0.5;
    colour = mix(colour, colour * vec3f(0.7, 0.78, 0.95), opposite * (1.0 - smoothstep(0.0, 0.08, lifted)) * 0.6);
  }
  // Under the horizon (seen only in a reflection) the air darkens.
  return mix(colour, sky_state.horizon.rgb * vec3f(0.58, 0.68, 0.78), 1.0 - smoothstep(-0.3, 0.0, up));
}

// The dome's colour along 'direction' seen through the weather's fog.
fn sky_haze(direction: vec3f) -> vec3f {
  let veil = sky_veil(direction.z);
  if (veil <= 0.0) { return sky_dome(direction); }
  if (veil >= 1.0) { return fog_light(direction); }
  return mix(sky_dome(direction), fog_light(direction), veil);
}

// The stars along a direction: turned back about the pole (as high as the place's latitude, due north) by the
// night's turn, each a point a cell, its brightness from a steep spread so a few are bright and most faint.
fn star_light(direction: vec3f, blur: f32) -> vec3f {
  let shown = sky_state.weather.z * smoothstep(0.0, 0.2, direction.z) * (1.0 - smoothstep(0.0, 0.03, blur));
  if (shown <= 0.0) { return vec3f(0.0); }
  let latitude = sky_state.drift.z;
  let pole = vec3f(0.0, -cos(latitude), sin(latitude));
  let turn = -sky_state.weather.w;
  let turned = direction * cos(turn) + cross(pole, direction) * sin(turn) + pole * dot(pole, direction) * (1.0 - cos(turn));
  let cell = floor(turned * STAR_CELLS);
  let seed = hash3(cell);
  if (seed.x < 0.93) { return vec3f(0.0); }
  let centre = normalize(cell + 0.3 + 0.4 * hash3(cell + vec3f(17.0, 5.0, 11.0)));
  let apart = length(turned - centre);
  let pixel = 2.0 * frame.forward.w / frame.view.y;
  let size = max(pixel * 1.5, 0.0006);
  let bright = pow(fract(seed.y * 7.13), 6.0) * 2.2 + 0.12;
  let twinkle = 0.8 + 0.2 * sin(frame.eye.w * (2.0 + 5.0 * seed.z) + seed.z * TAU);
  let tint = mix(vec3f(0.72, 0.82, 1.0), vec3f(1.0, 0.88, 0.72), seed.z);
  return tint * bright * twinkle * shown * (1.0 - smoothstep(size * 0.3, size, apart));
}

// The moon's disc along a direction, lit on the sun's side by its phase (0 new, a half full), with a little light
// on its dark side; its alpha in w, so what lies behind it is hidden. A faint halo round it is in the rgb too.
fn moon_light(direction: vec3f) -> vec4f {
  let moon = sky_state.moon.xyz;
  if (moon.z < -0.05 || direction.z < 0.0) { return vec4f(0.0); }
  let night = 1.0 - 0.75 * sky_state.sun.w;
  let apart = acos(clamp(dot(direction, moon), -1.0, 1.0));
  // The air round the moon glows with it, wider and brighter through haze or a thin veil of cloud.
  let veiled = 1.0 + 1.5 * max(sky_state.zenith.w, sky_state.fog.w * 250.0);
  let halo = (exp(-apart / 0.05) * 0.12 + exp(-apart / 0.35) * 0.04) * sky_state.moon.w * night * min(veiled, 2.5);
  var out = vec4f(vec3f(0.62, 0.7, 0.9) * halo, 0.0);
  if (apart > MOON_RADIUS * 1.2) { return out; }
  let right = normalize(cross(moon, vec3f(0.0, 0.0, 1.0)) + vec3f(1e-5, 0.0, 0.0));
  let above = cross(right, moon);
  let on_disc = vec2f(dot(direction, right), dot(direction, above)) / MOON_RADIUS;
  let inside = dot(on_disc, on_disc);
  let normal = on_disc.x * right + on_disc.y * above - sqrt(max(1.0 - inside, 0.0)) * moon;
  let phase = sky_state.drift.w * TAU;
  let sun_side = normalize(sky_state.sun.xyz - moon * dot(sky_state.sun.xyz, moon) + vec3f(0.0, 0.0, 1e-5));
  let light = normalize(sun_side * abs(sin(phase)) + moon * cos(phase) + vec3f(0.0, 0.0, 1e-5));
  let lit = smoothstep(-0.04, 0.08, dot(normal, light));
  let seas = 0.62 + 0.3 * smoothstep(0.35, 0.65, value_noise(on_disc * 2.25 + vec2f(3.0, 7.0))) + 0.08 * value_noise(on_disc * 6.5);
  let face = vec3f(0.97, 0.95, 0.9) * (lit * seas * 0.95 + 0.04) * night;
  let edge = 1.0 - smoothstep(0.9, 1.0, sqrt(inside));
  // By day the face only adds to the sky's blue, as the real one does; by night the disc hides the stars behind it.
  return vec4f(mix(out.rgb, face, edge), edge * (1.0 - sky_state.sun.w));
}

// An octave of a cloud field, less its mean: read where the spell's pattern lies and, while the next fades in over
// the spell's end, where that one lies, the two mixed as sky_spell_mix mixes whole fields.
fn spell_octave(now: vec2f, next: vec2f) -> f32 {
  let octave = value_noise(now) - 0.5;
  if (sky_state.drift_next.z <= 0.0) { return octave; }
  return sky_spell_mix(octave, value_noise(next) - 0.5, 0.0);
}

// The cumulus deck's noise at a point of its plane, carried the steering flow's way: the octaves the blur leaves
// ('keep'), the rest at their mean. It stops once the octaves left could not lift it to 'below', where the deck
// shows nothing, and returns what it has, which is under 'below' (-1 reads every octave kept).
fn deck_drifted(plane: vec2f, keep: vec4f, below: f32) -> f32 {
  // How far a mixed octave can stray from its mean: a half, a little more while two patterns mix.
  let most = sky_spell_mix(0.5, 0.5, 0.0);
  var left = dot(DECK_WEIGHTS, keep) * most;
  var sum = 0.5;
  for (var index = 0; index < 4; index++) {
    if (sum + left <= below) { break; }
    if (keep[index] <= 0.0) { continue; }
    let offset = vec2f(f32(index) * 37.0, f32(index) * 11.0);
    let now = (plane - sky_state.drift.xy) * DECK_OCTAVES[index] + offset;
    let next = (plane - sky_state.drift_next.xy) * DECK_OCTAVES[index] + offset;
    sum += spell_octave(now, next) * DECK_WEIGHTS[index] * keep[index];
    left -= DECK_WEIGHTS[index] * keep[index] * most;
  }
  return sum;
}

// The cirrus's streaks at a point of their high plane, drifting twice as fast as the deck, about 0.325 on the mean.
// Under a half they show nothing, so the fine streaks are read only where the blur leaves them and they could lift
// the broad ones past it.
fn wisps_at(high: vec2f, keep: f32) -> f32 {
  let now = high - vec2f(sky_state.drift.x * 2.0, sky_state.drift.y);
  let next = high - vec2f(sky_state.drift_next.x * 2.0, sky_state.drift_next.y);
  let broad = 0.325 + spell_octave(now * vec2f(1.0, 4.0), next * vec2f(1.0, 4.0)) * 0.65;
  if (keep <= 0.0 || broad + 0.35 * keep * sky_spell_mix(0.5, 0.5, 0.0) <= 0.5) { return broad; }
  let fine = spell_octave(now * vec2f(2.25, 9.0) + vec2f(5.0, 3.0), next * vec2f(2.25, 9.0) + vec2f(5.0, 3.0));
  return broad + fine * 0.35 * keep;
}

// The bright edge a cloud takes toward a light, by how far the view looks toward it: none looking away.
fn silver_edge(toward: f32) -> f32 {
  if (toward <= 0.0) { return 0.0; }
  return pow(toward, 12.0) * 1.4 + pow(toward, 3.0) * 0.25;
}

// The clouds along an upward direction, their colour and alpha: high thin cirrus streaked along the drift and the
// cumulus deck by the weather's cover, lower and darker in a storm. Both are lit by the key light, brighter on their
// side toward it, a silver edge round the sun, darker underneath; a lightning flash lights them from within.
fn cloud_light(direction: vec3f, blur: f32) -> vec4f {
  let up = direction.z;
  if (up <= 0.0) { return vec4f(0.0); }
  let cover = sky_state.zenith.w;
  let storm = sky_state.horizon.w;

  // The deck: lower in a storm, so its cells loom larger.
  let reach_scale = 0.9 / (1.0 - 0.4 * storm);
  let plane = direction.xy / (up + 0.08) * reach_scale;
  let reach = blur * reach_scale / ((up + 0.08) * (up + 0.08));
  let keep = vec4f(1.0) - smoothstep(vec4f(0.25), vec4f(1.0), reach * DECK_OCTAVES);
  // The detail averaged away softens the edge, so however blurred the deck keeps its mean cover.
  let lost = length((vec4f(1.0) - keep) * DECK_WEIGHTS) * 0.5;
  let threshold = 0.74 - 0.66 * cover;
  let puff = deck_drifted(plane, keep, threshold - lost);
  // Fair-weather cumulus has crisp edges; a closing deck's soften into one sheet.
  let edge = mix(0.12, 0.24, cover);
  let density = smoothstep(threshold - lost, threshold + edge + lost, puff);
  let alpha = density * smoothstep(0.0, 0.12, up) * (0.85 + 0.15 * cover);

  // Cirrus, far up: streaks long along the drift (east), drifting twice as fast as the deck. A whole deck hides them.
  var wisp = 0.0;
  if (alpha < 1.0 && up > 0.02) {
    let high = direction.xy / (up + 0.02) * 0.3;
    let wisp_keep = 1.0 - smoothstep(0.25, 1.0, blur * 0.3 / ((up + 0.02) * (up + 0.02)) * 4.0);
    wisp = smoothstep(0.5, 0.85, wisps_at(high, wisp_keep)) * (0.18 + 0.3 * cover) * smoothstep(0.02, 0.2, up);
  }
  if (wisp <= 0.0 && alpha <= 0.0) { return vec4f(0.0); }

  let flash = sky_state.weather.y;
  let ambient = mix(sky_state.horizon.rgb, sky_state.zenith.rgb, 0.5);
  let grey = mix(ambient, vec3f(luma(ambient)), 0.55);
  let key = sky_state.key.xyz;
  let key_light = sky_state.key_light.rgb;
  let silver = silver_edge(dot(direction, key));
  // The low sun's glow lights the clouds from its side, whichever body is the key, until it is 12 degrees under.
  var glow = twilight_glow();
  var sun_silver = 0.0;
  if (luma(glow) > 0.0) {
    sun_silver = silver_edge(dot(direction, sky_state.sun.xyz));
    let sun_side = 0.5 + 0.5 * dot(normalize(direction.xy + vec2f(1e-5, 0.0)), normalize(sky_state.sun.xy + vec2f(1e-5, 0.0)));
    glow = glow * 0.9 * (0.3 + 0.7 * sun_side * sun_side);
  }
  let wisp_colour = grey * 0.9 + key_light * (0.45 + silver) + glow * (0.85 + sun_silver);
  var out = vec4f(wisp_colour, wisp);
  if (alpha > 0.0) {
    let toward_plane = normalize(key.xy + vec2f(1e-5, 0.0)) * 0.3;
    let lit = clamp(0.55 + (puff - deck_drifted(plane + toward_plane, keep * vec4f(1.0, 1.0, 1.0, 0.0), -1.0)) * 4.0, 0.0, 1.0);
    let thick = smoothstep(threshold, threshold + 0.45, puff);
    // A closed deck keeps its relief: thicker billows darker underneath, thinner ones paler, the more so in a storm.
    let relief = 1.0 + (0.5 - puff) * (0.5 + 0.9 * storm) * smoothstep(0.6, 1.0, cover);
    let shade = (1.2 - 0.75 * thick) * (1.0 - 0.6 * storm) * relief;
    var colour = grey * shade + key_light * (0.2 + 0.55 * lit + silver * (1.0 - thick)) * (1.0 - 0.5 * storm);
    colour += glow * (0.2 + 0.55 * lit + sun_silver * (1.0 - thick)) * (1.0 - 0.5 * storm);
    if (flash > 0.0) {
      colour += vec3f(0.75, 0.8, 1.0) * flash * (0.5 + 1.5 * thick) * (0.6 + 0.8 * value_noise((plane - sky_state.drift.xy) * 0.5));
    }
    out = vec4f(mix(out.rgb * out.a, colour, alpha) / max(mix(out.a, 1.0, alpha), 1e-4), mix(out.a, 1.0, alpha));
  }
  return out;
}

// The sky along 'direction'. 'blur' is how far apart, in radians, the rays a pixel gathers are: a reflection off
// waves too small to draw gathers a cone of them, so detail finer than that averages out.
fn sky(direction: vec3f, blur: f32) -> vec3f {
  let veil = sky_veil(direction.z);
  let clouds = cloud_light(direction, blur);
  let toward = max(dot(direction, sky_state.sun.xyz), 0.0);
  let sun_colour = sky_state.key_light.rgb * step(0.999, dot(sky_state.key.xyz, sky_state.sun.xyz));
  var colour = vec3f(0.0);
  // Back to front: the dome, the stars, the moon and the sun's disc, hidden by a whole deck or a whole fog; the clouds
  // over them; and the fog, which lies between the eye and the clouds, over all.
  if (clouds.a < 1.0 && veil < 1.0) {
    colour = sky_dome(direction) + star_light(direction, blur);
    let moon = moon_light(direction);
    colour = mix(colour + moon.rgb, moon.rgb, moon.a);
    let disc = smoothstep(cos(SUN_RADIUS * 1.15), cos(SUN_RADIUS), toward) * (1.0 - smoothstep(0.0, 0.02, blur));
    if (disc > 0.0 && luma(sun_colour) >= 1e-4) {
      // The disc keeps its own hue at full brightness, so a low orange sun still stands out of its glow.
      // Its limb darker than its middle, as a real sun's is: the disc reads as a sphere, not a flat coin.
      let off_middle = clamp((1.0 - toward) / (1.0 - cos(SUN_RADIUS)), 0.0, 1.0);
      let limb = 0.62 + 0.38 * sqrt(1.0 - off_middle);
      let disc_colour = sun_colour / max(max(sun_colour.r, sun_colour.g), max(sun_colour.b, 1e-3)) * 1.8 * limb;
      colour = mix(colour, disc_colour, disc);
    }
  }
  // The far storms stand in front of the dome and behind the deck overhead.
  let towers = far_storms(direction);
  colour = mix(colour, towers.rgb, towers.a);
  colour = mix(colour, clouds.rgb, clouds.a);
  if (veil > 0.0) { colour = mix(colour, fog_light(direction), veil); }
  if (toward > 0.0 && luma(sun_colour) > 0.0) {
    let low = 1.0 - smoothstep(0.0, 0.4, sky_state.sun.z);
    let halo = pow(toward, 400.0) * 0.4 + pow(toward, 24.0) * (0.1 + 0.1 * low) + pow(toward, 5.0) * 0.05 * low;
    colour += sun_colour * halo * (1.0 - 0.6 * clouds.a) * (1.0 - 0.7 * veil);
  }
  return colour;
}
`;
