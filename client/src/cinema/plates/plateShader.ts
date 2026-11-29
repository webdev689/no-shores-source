// The one pass a reel is drawn with, over the whole view: the plate shown and the one bleeding into it, each panned and
// zoomed through its own part of the plate (`viewRect`); the next coming in as ink spreads through wet paper, its own
// dark first and a noisy front ringed darker where the ink runs; the paper's grain over both; the hand-drawn boil, the
// whole drawing jittering a fraction of a pixel about eight times a second as an animator's redrawn lines do (none
// under reduced motion); a vignette; and the black the reel rises from and falls to.

/** How many times a second the drawing boils. */
export const BOIL_STEPS_A_SECOND = 8;

export const PLATE_WGSL = /* wgsl */ `
struct Plates {
  // The part of each plate the view shows: left, top, width, height, as shares of the plate.
  current: vec4f,
  next: vec4f,
  // The view's width and height, pixels; the boil's step; how far the next has bled in.
  screen: vec4f,
  // How black the view is; 1 while the drawing may move; the reel's seed; unused.
  look: vec4f,
};
@group(0) @binding(0) var<uniform> plates: Plates;
@group(0) @binding(1) var current_plate: texture_2d<f32>;
@group(0) @binding(2) var next_plate: texture_2d<f32>;
@group(0) @binding(3) var soft: sampler;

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

@fragment fn plate_fragment(@builtin(position) position: vec4f) -> @location(0) vec4f {
  let size = plates.screen.xy;
  let uv = position.xy / size;
  let shape = vec2f(size.x / size.y, 1.0);
  let seed = plates.look.z;
  // The boil: each step the whole drawing shifts a fraction of a pixel, and its lines wander a little more, as a
  // drawing traced again frame by frame.
  let boil = plates.screen.z;
  let moving = plates.look.y;
  let shift = (vec2f(hash(vec2f(boil, seed)), hash(vec2f(seed, boil + 7.0))) - 0.5) * 0.9;
  let wander = (vec2f(noise(uv * shape * 9.0 + boil * 3.1), noise(uv * shape * 9.0 - boil * 2.3)) - 0.5) * 0.8;
  let jitter = (shift + wander) * moving / size;
  let here = plates.current.xy + (uv + jitter) * plates.current.zw;
  var colour = textureSample(current_plate, soft, here).rgb;
  let there = plates.next.xy + (uv + jitter) * plates.next.zw;
  let coming = textureSample(next_plate, soft, there).rgb;
  let bleed = plates.screen.w;
  // The bleed: the next plate's own dark takes the paper first, then its front spreads out through the rest along a
  // ragged edge, ringed darker where the ink runs.
  let field = (1.0 - shade(coming)) * 0.5 + layered(uv * shape * 3.0 + seed) * 0.5;
  let front = 1.15 - bleed * 1.3;
  let taken = smoothstep(front - 0.035, front + 0.035, field);
  let rim = (1.0 - smoothstep(0.0, 0.05, abs(field - front))) * step(0.001, bleed) * step(bleed, 0.999);
  colour = mix(colour, coming, taken) * (1.0 - rim * 0.6);
  // The paper's grain, still, and its tooth catching the light a little.
  let grain = hash(floor(position.xy) + seed) - 0.5;
  let tooth = layered(uv * shape * 60.0 + seed) - 0.5;
  colour *= 1.0 + grain * 0.05 + tooth * 0.08;
  // The vignette, sepia toward the corners.
  let away = length((uv - 0.5) * shape / shape.x * 1.6);
  let vignette = smoothstep(0.35, 1.05, away);
  colour = mix(colour, colour * vec3f(0.42, 0.34, 0.26), vignette * 0.75);
  colour *= 1.0 - plates.look.x;
  return vec4f(colour, 1.0);
}
`;
