// The one pass a reel is drawn with, over the whole view. Each plate is three layers (pictures/layers.ts), each panned
// and zoomed through its own part of the plate, the far less than the middle and the near more, so the picture has
// depth; and each plate lives as it shows (pictures.ts, `PlateLife`): its water's ripples crawl, fog drifts across,
// embers rise or snow falls, a light breathes, fire's reds flicker or the crystal's pulse. The next plate comes in as
// ink spreads through wet paper, its own dark first and a ragged front ringed darker; then the paper's grain, the pen's
// boil (the drawing shifting a fraction of a pixel eight times a second; none under reduced motion, when nothing in a
// plate moves), a sepia vignette and the black the reel rises from and falls to.

/** How many times a second the drawing boils. */
export const BOIL_STEPS_A_SECOND = 8;
/** How many specks a plate carries at most. */
export const SPECKS = 56;

/** Where each of a plate's specks stands `time` seconds into its life, in its part `within` (left, top, right, bottom,
 *  as shares of the plate), rising or falling (`rise`): x and y in the plate, its reach in pixels and its brightness,
 *  four numbers a speck written into `into` from `from`, worked out once a frame for the pass rather than at every
 *  pixel. */
export function speckPlaces(
  within: readonly number[],
  rise: number,
  time: number,
  into: Float32Array,
  from: number,
): void {
  const hash = (own: number, salt: number) => {
    const wave = Math.sin(own * 127.1 + salt * 311.7) * 43758.5453;
    return wave - Math.floor(wave);
  };
  const [left = 0, top = 0, right = 0, bottom = 0] = within;
  for (let index = 0; index < SPECKS; index++) {
    const own = index + 1;
    const speed = 0.025 + hash(own, 2) * 0.05;
    const along = (hash(own, 3) + time * speed) % 1;
    const height = rise > 0 ? 1 - along : along;
    const across = hash(own, 1) + Math.sin(time * 0.9 + own) * 0.01;
    const place = from + 4 * index;
    into[place] = left + (right - left) * across;
    into[place + 1] = top + (bottom - top) * height;
    into[place + 2] = 1 + hash(own, 4) * 1.6;
    into[place + 3] = Math.sin(along * Math.PI);
  }
}

export const PLATE_WGSL = /* wgsl */ `
// One plate: the part of each layer the view shows (left, top, width, height, as shares of it), then its life.
struct Side {
  far: vec4f,
  middle: vec4f,
  near: vec4f,
  // Its water: left, top, right, bottom; its fog: middle, depth, thickness.
  water: vec4f,
  fog: vec4f,
  // Its specks' part and their colour, and whether they rise (1) or fall (-1).
  specks: vec4f,
  speck_colour: vec4f,
  // Its light: where, its reach as a share of the plate's height, its strength; then its colour.
  light: vec4f,
  light_colour: vec4f,
  // How its reds move: flicker, pulse; then the plate's shape, width over height.
  reds: vec4f,
};
struct Plates {
  // The view's width and height, pixels; the boil's step; how far the next has bled in.
  screen: vec4f,
  // How black the view is; 1 while the drawing may move; the reel's seed; the seconds its life has run.
  look: vec4f,
  // Where the picture stands in the view (left, top, width, height, as shares of it): the whole view, or a band
  // across a view narrower than the plate, black round it, so the plate is seen whole as it was composed.
  picture: vec4f,
  current: Side,
  next: Side,
  // Each speck this frame, the current plate's then the next's: where it stands in the plate, its reach in pixels,
  // how bright it is (\`speckPlaces\`). Kept out of \`Side\`, which each pixel copies.
  specks: array<vec4f, ${2 * SPECKS}>,
};
@group(0) @binding(0) var<uniform> plates: Plates;
@group(0) @binding(1) var current_far: texture_2d<f32>;
@group(0) @binding(2) var current_middle: texture_2d<f32>;
@group(0) @binding(3) var current_near: texture_2d<f32>;
@group(0) @binding(4) var next_far: texture_2d<f32>;
@group(0) @binding(5) var next_middle: texture_2d<f32>;
@group(0) @binding(6) var next_near: texture_2d<f32>;
@group(0) @binding(7) var soft: sampler;

const FOG = vec3f(0.66, 0.65, 0.61);

@vertex fn plate_vertex(@builtin(vertex_index) index: u32) -> @builtin(position) vec4f {
  let corner = vec2f(f32((index << 1u) & 2u), f32(index & 2u));
  return vec4f(corner * 2.0 - 1.0, 0.0, 1.0);
}

fn hash(at: vec2f) -> f32 {
  return fract(sin(dot(at, vec2f(127.1, 311.7))) * 43758.5453);
}

fn noise(at: vec2f) -> f32 {
  let whole = floor(at);
  let part = fract(at);
  let eased = part * part * (3.0 - 2.0 * part);
  let a = hash(whole);
  let b = hash(whole + vec2f(1.0, 0.0));
  let c = hash(whole + vec2f(0.0, 1.0));
  let d = hash(whole + vec2f(1.0, 1.0));
  return mix(mix(a, b, eased.x), mix(c, d, eased.x), eased.y);
}

// Four octaves of noise, 0 to 1.
fn layered(at: vec2f) -> f32 {
  var sum = 0.0;
  var weight = 0.5;
  var place = at;
  for (var octave = 0; octave < 4; octave++) {
    sum += noise(place) * weight;
    place = place * 2.03 + vec2f(17.0, 9.0);
    weight *= 0.5;
  }
  return sum / 0.9375;
}

fn shade(colour: vec3f) -> f32 {
  return dot(colour, vec3f(0.299, 0.587, 0.114));
}

fn inside(part: vec4f, at: vec2f) -> f32 {
  return step(part.x, at.x) * step(at.x, part.z) * step(part.y, at.y) * step(at.y, part.w);
}

// One plate at the view's point \`uv\`, shifted by the boil's \`jitter\`, its life \`time\` seconds on.
fn plate_at(side: Side, far: texture_2d<f32>, middle: texture_2d<f32>, near: texture_2d<f32>, uv: vec2f, jitter: vec2f, time: f32, first: u32) -> vec3f {
  let size = plates.screen.xy * plates.picture.zw;
  let spot = side.middle.xy + uv * side.middle.zw;
  // Water's ripples crawl: what lies on it wavers sideways, in two waves moving against each other.
  let wet = inside(side.water, spot);
  let ripple = vec2f(sin(spot.y * 820.0 + time * 1.7) * 0.0008 + sin(spot.y * 310.0 - time * 1.1) * 0.0006, 0.0) * wet;
  let back = textureSample(far, soft, side.far.xy + (uv + jitter) * side.far.zw + ripple * 0.6);
  let main = textureSample(middle, soft, side.middle.xy + (uv + jitter) * side.middle.zw + ripple);
  let front = textureSample(near, soft, side.near.xy + (uv + jitter) * side.near.zw);
  // The layers come premultiplied, so a stroke's soft edge never darkens toward the clear around it.
  var colour = back.rgb * (1.0 - main.a) + main.rgb;
  // Fog drifting through its band, over the far and the middle and under the near.
  if (side.fog.z > 0.0) {
    let band = 1.0 - smoothstep(0.0, side.fog.y * 0.5, abs(spot.y - side.fog.x));
    let drift = layered(spot * vec2f(3.0, 9.0) + vec2f(time * 0.03, time * 0.004));
    colour = mix(colour, FOG, clamp(side.fog.z * band * (0.35 + drift * 0.9), 0.0, 0.9));
  }
  colour = colour * (1.0 - front.a) + front.rgb;
  // The reds: where the colour runs to red, fire's flickers fast and unevenly; the crystal's breathes slowly.
  let warm = clamp((colour.r - max(colour.g, colour.b) * 1.3) * 4.0, 0.0, 1.0);
  let flicker = (noise(vec2f(time * 7.0, spot.x * 18.0 + spot.y * 7.0)) - 0.5) * 0.55 * side.reds.x;
  let pulse = (0.5 + 0.5 * sin(time * 1.3 + spot.x * 3.0)) * 0.35 * side.reds.y;
  colour *= 1.0 + warm * (flicker + pulse);
  // The light breathing at its point, laid as light over the ink.
  let shape = vec2f(side.reds.z, 1.0);
  let away = length((spot - side.light.xy) * shape) / max(side.light.z, 0.001);
  let breath = 0.82 + 0.18 * noise(vec2f(time * 4.5, 3.0));
  let glow = side.light.w * breath * exp(-away * away * 3.0);
  colour = 1.0 - (1.0 - colour) * (1.0 - glow * side.light_colour.rgb);
  // The specks, each a pixel or two carried up or down through their part, swaying as it goes: where each stands
  // this frame is worked out once for the whole view (\`speckPlaces\`), so a pixel only measures how near it is.
  let speck_part = side.specks;
  // Only a pixel within reach of the part (its specks sway a hundredth of it to either side) measures them.
  let sway = vec2f((speck_part.z - speck_part.x) * 0.01, 0.0);
  let part_from = (speck_part.xy - sway - side.middle.xy) / side.middle.zw * size - 3.0;
  let part_to = (speck_part.zw + sway - side.middle.xy) / side.middle.zw * size + 3.0;
  let here = uv * size;
  if (speck_part.z > speck_part.x && all(here >= part_from) && all(here <= part_to)) {
    for (var index = 0u; index < ${SPECKS}u; index++) {
      let speck = plates.specks[first + index];
      let seen = (speck.xy - side.middle.xy) / side.middle.zw * size;
      let lit = (1.0 - smoothstep(speck.z * 0.5, speck.z, length(here - seen))) * speck.w;
      colour = mix(colour, side.speck_colour.rgb, lit * 0.9);
    }
  }
  return colour;
}

@fragment fn plate_fragment(@builtin(position) position: vec4f) -> @location(0) vec4f {
  let size = plates.screen.xy * plates.picture.zw;
  let uv = (position.xy / plates.screen.xy - plates.picture.xy) / plates.picture.zw;
  let shape = vec2f(size.x / size.y, 1.0);
  let seed = plates.look.z;
  let time = plates.look.w;
  // The boil: each step the whole drawing shifts a fraction of a pixel, and its lines wander a little more, as a
  // drawing traced again frame by frame.
  let boil = plates.screen.z;
  let moving = plates.look.y;
  let shift = (vec2f(hash(vec2f(boil, seed)), hash(vec2f(seed, boil + 7.0))) - 0.5) * 0.9;
  let wander = (vec2f(noise(uv * shape * 9.0 + boil * 3.1), noise(uv * shape * 9.0 - boil * 2.3)) - 0.5) * 0.8;
  let jitter = (shift + wander) * moving / size;
  var colour = plate_at(plates.current, current_far, current_middle, current_near, uv, jitter, time, 0u);
  let bleed = plates.screen.w;
  // The bleed: the next plate's own dark takes the paper first, then its front spreads out through the rest along a
  // ragged edge, ringed darker where the ink runs. Between bleeds the next is not drawn at all.
  if (bleed > 0.0) {
    let coming = plate_at(plates.next, next_far, next_middle, next_near, uv, jitter, time, ${SPECKS}u);
    let field = (1.0 - shade(coming)) * 0.5 + layered(uv * shape * 3.0 + seed) * 0.5;
    let front = 1.15 - bleed * 1.3;
    let taken = smoothstep(front - 0.035, front + 0.035, field);
    let rim = (1.0 - smoothstep(0.0, 0.05, abs(field - front))) * step(bleed, 0.999);
    colour = mix(colour, coming, taken) * (1.0 - rim * 0.6);
  }
  // The paper's grain, still, and its tooth catching the light a little.
  let grain = hash(floor(position.xy) + seed) - 0.5;
  let tooth = layered(uv * shape * 60.0 + seed) - 0.5;
  colour *= 1.0 + grain * 0.05 + tooth * 0.08;
  // The vignette, sepia toward the corners.
  let away = length((uv - 0.5) * shape / shape.x * 1.6);
  let vignette = smoothstep(0.35, 1.05, away);
  colour = mix(colour, colour * vec3f(0.42, 0.34, 0.26), vignette * 0.75);
  colour *= 1.0 - plates.look.x;
  let shown = all(uv >= vec2f(0.0)) && all(uv <= vec2f(1.0));
  return vec4f(select(vec3f(0.0), colour, shown), 1.0);
}
`;
