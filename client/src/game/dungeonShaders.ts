// The dungeon's WGSL: its floor's mesh, its fixtures and its cache in the dungeon's pictures, lit by its lights and
// the faint light of each cell's mood (`LIGHT_WGSL`), never by a sun; each ember, lantern, crystal and fungus cap
// glowing in its own colour, moving with the light nearest it, a crystal's and a lantern's glass by their facets, and
// still water over its bed, mirroring the lit room and catching the lights. A lit surface sums only the lights its
// cluster lists (`reaching`).
import { COLOUR_LAYERS } from '../city/pictures.ts';
import { type SurfaceName, surfaceLayer, surfaceWgsl } from '../city/surfaces.ts';
import { DUNGEON_LAYERS, FOUL_FLAG, PORTAL_FLAG, WATER_FLAG } from './dungeonBook.ts';
import { CAVE_BULGE_M } from './dungeonCeilings.ts';
import { CLUSTER_WGSL } from './dungeonClusters.ts';
import { CELL_ROCK, CELL_SPACE, JOINS_SHIFT, type Light, LIGHT_WGSL, SPACE_MOOD } from './dungeonLight.ts';
import { EVERY_SPACE, STOREY_BITS } from './dungeonSpaces.ts';

/** The most lights lighting one frame: the nearest to the eye. */
export const MOST_LIGHTS = 32;
/** The most looks one dungeon wears, each with its mood. */
export const MOST_LOOKS = 8;
/** Where each part of `View` starts in its uniform buffer, and how long it is in all, in floats. */
export const VIEW_FLOATS = { fromEye: 0, eye: 16, lights: 20, grid: 24, moods: 28, all: 28 + MOST_LOOKS * 4 } as const;
/** A light's three vec4s: where it burns and its number, its colour and reach, and its flicker. */
export const LIGHT_FLOATS = 12;

/** A light as the shader's `Light` holds it, written into `into` from `start`: where it burns and its number, its
 *  colour and reach, and how deep it flickers, how deep it breathes, how much of a gleam still water shows of it and
 *  the spaces it reaches (0: everywhere), the last through `bits`, a view of the same buffer a frame makes once. */
export function lightFloats(
  { at, number, burning, space }: Light,
  into: Float32Array,
  start = 0,
  bits = new Uint32Array(into.buffer, into.byteOffset, into.length),
): Float32Array {
  const { colour } = burning;
  into[start] = at[0];
  into[start + 1] = at[1];
  into[start + 2] = at[2];
  into[start + 3] = number;
  into[start + 4] = colour[0];
  into[start + 5] = colour[1];
  into[start + 6] = colour[2];
  into[start + 7] = burning.reach;
  into[start + 8] = burning.flicker;
  into[start + 9] = burning.breath ?? 0;
  into[start + 10] = burning.gleams === false ? 0 : 1;
  // The spaces' bits as they are: past 2^24 a float would round them.
  bits[start + 11] = space ?? 0;
  return into;
}

/** The surface each of the dungeons' plain colours wears, cast on it in its colour (dungeonLight.ts): candle wax, a
 *  vault chest's gold and the hidden vault's chest's silver gilt, the blood's dried earth, bone, the shroud's weave, a
 *  pot's fired clay and each seal's cloth its weave. */
export const PLAIN_SURFACES = {
  wax: 'wax',
  gold: 'gilt',
  silver: 'gilt',
  blood: 'earth',
  bone: 'bone',
  shroud: 'weave',
  clay: 'clay',
  litany: 'weave',
  weighing: 'weave',
  ascent: 'weave',
  holdfast: 'weave',
} as const satisfies Partial<Record<keyof typeof DUNGEON_LAYERS, SurfaceName>>;

/** Each plain colour's case of the fragment shader: its colour over its surface, lit; the silver with its sheen. */
const PLAIN_CASES = Object.entries(PLAIN_SURFACES)
  .map(([plain, surface]) => {
    const worn = `${plain.toUpperCase()} * surface_cast(${surfaceLayer(surface)}u, surface.point, point_dx, point_dy, face)`;
    const sheen = plain === 'silver' ? ' + SILVER_SHEEN' : '';
    return `  if layer == ${DUNGEON_LAYERS[plain as keyof typeof PLAIN_SURFACES]}u {\n    return vec4f(${worn} * light${sheen}, 1.0);\n  }`;
  })
  .join('\n');

export const DUNGEON_SHADER = /* wgsl */ `
struct View {
  from_eye: mat4x4f,
  // the eye, and the time
  eye: vec4f,
  // how many lights the frame holds, 1 while the portal stands open, and 1 while each cluster lists its own
  lights: vec4f,
  // a cell's side, the grid's columns and rows, and how far each storey stands under the one over it
  grid: vec4f,
  // each look's faint light
  moods: array<vec4f, ${MOST_LOOKS}>,
};
@group(0) @binding(0) var<uniform> view: View;
@group(0) @binding(1) var<storage, read> lights: array<Light, ${MOST_LIGHTS}>;
@group(0) @binding(2) var pictures: texture_2d_array<f32>;
@group(0) @binding(3) var picture_sampler: sampler;
// Each cell's look, by its number among the looks, CELL_ROCK on rock and from JOINS_SHIFT its joins' bits, storey by
// storey.
@group(0) @binding(4) var<storage, read> cell_looks: array<u32>;
// Each cluster's word, then the lists of the lights that reach each.
@group(0) @binding(5) var<storage, read> clusters: array<u32>;
${surfaceWgsl(0, 6)}
const CELL_ROCK = ${CELL_ROCK}u;
const CELL_SPACE = ${CELL_SPACE}u;
const SPACE_MOOD = ${SPACE_MOOD.toFixed(2)};
const JOINS_SHIFT = ${JOINS_SHIFT}u;
// Where a space's join bits start (dungeonSpaces.ts), and every space: a point off the grid.
const STOREY_BITS = ${STOREY_BITS}u;
const EVERY_SPACE = ${EVERY_SPACE}u;
// The first cell of the storey still water lies on, for its walk to a flame.
var<private> walk_storey: u32 = 0u;
// The most cells a line from still water to a flame is walked across before the flame is taken as hidden.
const MOST_CELLS = 64u;

${CLUSTER_WGSL}
${LIGHT_WGSL}

const GLOW = ${COLOUR_LAYERS.glow}u;
const CRACK_LAYER = ${DUNGEON_LAYERS.crack}u;
const EYES_LAYER = ${DUNGEON_LAYERS.eyes}u;
const FROST_LAYER = ${DUNGEON_LAYERS.frost}u;
const CANVAS_LAYER = ${DUNGEON_LAYERS.canvas}u;
const ROPE_LAYER = ${DUNGEON_LAYERS.rope}u;
const SOOT_LAYER = ${DUNGEON_LAYERS.soot}u;
const HUM_LAYER = ${DUNGEON_LAYERS.hum}u;
const EMBER = ${DUNGEON_LAYERS.ember}u;
const LANTERN_GLASS = ${DUNGEON_LAYERS.lanternGlass}u;
const CRYSTAL = ${DUNGEON_LAYERS.crystal}u;
const FUNGUS = ${DUNGEON_LAYERS.fungus}u;
const DAYLIGHT = ${DUNGEON_LAYERS.daylight}u;
// A layer with this bit set is the portal's face, in the picture the rest of its number names.
const PORTAL = ${PORTAL_FLAG}u;
// A layer with this bit set is still water, over a bed in the picture the rest of its number names.
const WATER = ${WATER_FLAG}u;
// A layer with this bit set too is foul water that harms: a sickly green, its glow breathing slowly, seething with
// bubbles that swell and burst in a brighter bile, one to each square FOUL_BUBBLE_M a side.
const FOUL = ${FOUL_FLAG}u;
const FOUL_TINT = vec3f(0.3, 0.4, 0.16);
const FOUL_GLOW = vec3f(0.03, 0.07, 0.01);
const FOUL_BUBBLE = vec3f(0.3, 0.45, 0.05);
const FOUL_BUBBLE_M = 0.5;
// Still water's bed seen through it: a wet floor is darker, and water takes the red first.
const WATER_TINT = vec3f(0.45, 0.55, 0.6);
// How much of the light on it the room round still water gives back, to be mirrored in it: stone's.
const ROOM_ALBEDO = 0.3;
// How much still water mirrors square on, Schlick's F0 for water; edge on, it mirrors all.
const WATER_F0 = 0.02;
// A flame's radius (m), and how much brighter it burns than the light it sheds on a surface: what still water
// mirrors of it.
const FLAME_M = 0.12;
const FLAME_IN_WATER = 20.0;
// Water's own pale sheen along its ripples' crests, moving as they move, so it reads as water where no lamp is near
// enough to gleam in it.
const WATER_SHEEN = vec3f(0.09, 0.11, 0.13);

// Invariant, so the depth laid first and the lit draw after it reach the same depth from the same vertex.
struct Surface {
  @builtin(position) @invariant clip: vec4f,
  @location(0) normal: vec3f,
  @location(1) uv: vec2f,
  @location(2) @interpolate(flat) layer: u32,
  @location(3) point: vec3f,
};

@vertex
fn dungeon_vertex(
  @location(0) position: vec3f,
  @location(1) normal: vec3f,
  @location(2) uv: vec2f,
  @location(3) layer: u32,
) -> Surface {
  var surface: Surface;
  surface.clip = view.from_eye * vec4f(position - view.eye.xyz, 1.0);
  surface.normal = normal;
  surface.uv = uv;
  surface.layer = layer;
  surface.point = position;
  return surface;
}

// The depth laid first: no colour, and nothing that could keep the depth test from running before it.
@fragment
fn dungeon_depth() {}

// The storey a height lies on: the one whose floor is at or under it, as the page's storeyUnder.
fn storey_at(z: f32) -> u32 {
  let storeys = max(1u, arrayLength(&cell_looks) / (u32(view.grid.y) * u32(view.grid.z)));
  return u32(clamp(ceil(-z / view.grid.w - 1e-4), 0.0, f32(storeys - 1u)));
}

// The cell a surface lies in, on its storey, -1 past the grid: a wall faces into its cell, so a little past the
// farthest a cave's wall bulges into the rock, along its normal, is inside; a floor or a ceiling a little off it.
fn cell_at(point: vec3f, normal: vec3f) -> i32 {
  let inside = point.xy + normal.xy * ${(CAVE_BULGE_M + 0.05).toFixed(2)};
  let column = floor(inside.x / view.grid.x);
  let row = floor(inside.y / view.grid.x);
  if column < 0.0 || row < 0.0 || column >= view.grid.y || row >= view.grid.z { return -1; }
  let plane = u32(view.grid.y) * u32(view.grid.z);
  return i32(storey_at(point.z + normal.z * 0.05) * plane + u32(row) * u32(view.grid.y) + u32(column));
}

// The faint light of the cell a surface lies in, brighter in a great space (dungeonLight.ts SPACE_MOOD).
fn mood_at(point: vec3f, normal: vec3f) -> vec3f {
  let cell = cell_at(point, normal);
  if cell < 0 { return view.moods[0].rgb; }
  let word = cell_looks[cell];
  let look = word & (CELL_SPACE - 1u);
  let fill = select(1.0, SPACE_MOOD, (word & CELL_SPACE) != 0u);
  return view.moods[min(look, ${MOST_LOOKS - 1}u)].rgb * fill;
}

// The space a surface lies in (dungeonSpaces.ts spaceAt): its storey, and the joins its cell lies in.
fn space_at(point: vec3f, normal: vec3f) -> u32 {
  let cell = cell_at(point, normal);
  if cell < 0 { return EVERY_SPACE; }
  let storey = storey_at(point.z + normal.z * 0.05);
  return (1u << storey) | ((cell_looks[cell] >> JOINS_SHIFT) << STOREY_BITS);
}

// Whether a light lights a space: a light that names none lights every one.
fn reaches(lamp: Light, space: u32) -> bool {
  let reach = lamp.space;
  return reach == 0u || (reach & space) != 0u;
}

// Whether the cell at (column, row) of still water's storey is rock, or past the grid.
fn rock_at(column: f32, row: f32) -> bool {
  if column < 0.0 || row < 0.0 || column >= view.grid.y || row >= view.grid.z { return true; }
  let plane = u32(view.grid.y) * u32(view.grid.z);
  return (cell_looks[walk_storey * plane + u32(row) * u32(view.grid.y) + u32(column)] & CELL_ROCK) != 0u;
}

// Whether rock stands on the line from (from_x, from_y) to (to_x, to_y), walked cell by cell across the grid: from
// one cell to the next across whichever of its sides the line crosses first. A longer line is taken as blocked.
fn rock_between(from_x: f32, from_y: f32, to_x: f32, to_y: f32) -> bool {
  let size = view.grid.x;
  var column = floor(from_x / size);
  var row = floor(from_y / size);
  let last_column = floor(to_x / size);
  let last_row = floor(to_y / size);
  let step_x = sign(to_x - from_x);
  let step_y = sign(to_y - from_y);
  // How far along the line, 0 to 1, a cell's span is, and where it next crosses a side each way.
  let span_x = select(1e9, size / abs(to_x - from_x), step_x != 0.0);
  let span_y = select(1e9, size / abs(to_y - from_y), step_y != 0.0);
  var next_x = select(1e9, abs((column + max(step_x, 0.0)) * size - from_x) / abs(to_x - from_x), step_x != 0.0);
  var next_y = select(1e9, abs((row + max(step_y, 0.0)) * size - from_y) / abs(to_y - from_y), step_y != 0.0);
  for (var count = 0u; count < MOST_CELLS; count++) {
    if column == last_column && row == last_row { return false; }
    if next_x < next_y {
      column += step_x;
      next_x += span_x;
    } else {
      row += step_y;
      next_y += span_y;
    }
    if rock_at(column, row) { return true; }
  }
  return true;
}

// Still water over its bed, a slow ripple through its normal: through it the bed, lit as a floor is; in it the room,
// its walls brighter toward its lights, and each light's flame but the water's own glow, which lies on it, all
// mirrored more the lower the eye looks across it. A flame mirrored shows however far it burns, so every light's is
// sought, not only those that reach the water.
fn water_at(point: vec3f, normal: vec3f, time: f32, mood: vec3f, bed: vec3f, span: vec3u) -> vec3f {
  let ripple = 0.04 * vec2f(
    sin(point.x * 2.3 + time * 0.7) + 0.6 * sin(point.y * 3.1 - time * 0.5),
    sin(point.y * 2.7 - time * 0.6) + 0.6 * sin(point.x * 3.7 + time * 0.4),
  );
  let rippled = normalize(normal + vec3f(ripple, 0.0));
  let to_eye = normalize(view.eye.xyz - point);
  let mirror = reflect(-to_eye, rippled);
  var gleam = vec3f(0.0);
  walk_storey = storey_at(point.z + 0.05);
  let space = space_at(point, normal);
  for (var index = 0u; index < u32(view.lights.x); index++) {
    let lamp = lights[index];
    if !reaches(lamp, space) { continue; }
    let towards = lamp.place.xyz - point;
    let distance = length(towards);
    let image = flame_image(dot(mirror, towards / max(distance, 1e-3)), distance);
    // The line to a flame is walked only where its image would show.
    if image > 0.001 && !rock_between(point.x, point.y, lamp.place.x, lamp.place.y) {
      gleam += lamp.colour.rgb * FLAME_IN_WATER * image * burns(lamp, time) * lamp.shape.z;
    }
  }
  let mirrors = fresnel(max(dot(rippled, to_eye), 0.0));
  let through = bed * WATER_TINT * lights_at(point, rippled, time, mood, span);
  let mirrored = ROOM_ALBEDO * lights_at(point, mirror, time, mood, span);
  let crest = 0.5 + 0.5 * sin(point.x * 7.1 + point.y * 4.3 + time * 1.3) * sin(point.y * 6.2 - point.x * 2.9 - time * 0.9);
  let sheen = WATER_SHEEN * pow(crest, 6.0) * (0.35 + mirrors);
  return mix(through, mirrored, mirrors) + gleam * mirrors + sheen;
}

// How much of a foul water's bubble shows at a point: about half the squares of the grid rise a bubble at a time, each
// from its own spot and to its own size, a ring swelling and bursting on its own beat, then still a while, so the
// water seethes unevenly and never reads as a pattern laid on the floor.
fn foul_bubbles(point: vec2f, time: f32) -> f32 {
  let grid = point / FOUL_BUBBLE_M;
  let square = floor(grid);
  let seed = fract(sin(dot(square, vec2f(12.9898, 78.233))) * 43758.547);
  let other = fract(seed * 7.13);
  let beat = time * (0.3 + 0.3 * other) + seed * 5.0;
  let age = fract(beat) * 2.0;
  let rises = fract(sin(floor(beat) * 91.7 + seed * 13.0) * 4375.85) < 0.5;
  let spot = square + 0.5 + 0.7 * (vec2f(seed, other) - 0.5);
  let edge = abs(length(grid - spot) - (0.04 + (0.12 + 0.2 * other) * age));
  return select(0.0, (1.0 - smoothstep(0.0, 0.06, edge)) * (1.0 - age), rises && age < 1.0);
}

// How much of a flame shows along a line whose cosine to it is \`cosine\`, \`distance\` from it: all on its line,
// falling to 1/e at its own angular radius, so a far flame is a small image, as bright as a near one.
fn flame_image(cosine: f32, distance: f32) -> f32 {
  return exp(-2.0 * (1.0 - cosine) * pow(max(distance, FLAME_M) / FLAME_M, 2.0));
}

// How much of the room still water mirrors, by the cosine between its normal and the eye (Schlick's).
fn fresnel(cosine: f32) -> f32 {
  return WATER_F0 + (1.0 - WATER_F0) * pow(1.0 - cosine, 5.0);
}

// The number of the light its cluster lists nearest a point, which a glow drawn there moves with: a lantern's glass
// with its flame, a crystal with its own light. With none listed, a number from where it stands.
fn nearest_seed(point: vec3f, span: vec3u) -> f32 {
  var seed = point.x * 0.7 + point.y * 1.3;
  var nearest = 1e9;
  for (var order = 0u; order < span.y; order++) {
    let lamp = lights[reaching_light(span, order)];
    let distance = length(lamp.place.xyz - point);
    if distance < nearest {
      nearest = distance;
      seed = lamp.place.w;
    }
  }
  return seed;
}

// How much of a glowing facet's glow shows: all of it square to the eye, a little over half edge on.
fn facing_share(face: vec3f, to_eye: vec3f) -> f32 {
  return 0.55 + 0.45 * abs(dot(face, to_eye));
}

// A crystal's or a lantern pane's glow by its facet, lifted a little toward its whole by the lights round it, so one
// crystal's faces differ and it reads as a solid, not a flat cut-out; never past its glow, which would clip it.
// \`face\` is the triangle's own normal, flat across it.
fn facet(glow: vec3f, point: vec3f, face: vec3f, to_eye: vec3f, time: f32, span: vec3u) -> vec3f {
  let lit = lights_at(point, face, time, vec3f(0.0), span);
  return glow * facing_share(face, to_eye) * (0.85 + 0.15 * min(max(lit.r, max(lit.g, lit.b)), 1.0));
}

@fragment
fn dungeon_fragment(surface: Surface) -> @location(0) vec4f {
  let last = textureNumLayers(pictures) - 1u;
  let portal = (surface.layer & PORTAL) != 0u;
  let water = (surface.layer & WATER) != 0u;
  let foul = (surface.layer & FOUL) != 0u;
  let layer = surface.layer & ~(PORTAL | WATER | FOUL);
  let sampled = textureSample(pictures, picture_sampler, surface.uv, min(layer, last)).rgb;
  // The triangle's own normal, turned to the eye: a piece's smooth normals would round a crystal's facets away.
  // Derivatives are taken here, before any branch, as they must be.
  let to_eye = normalize(view.eye.xyz - surface.point);
  let across = cross(dpdx(surface.point), dpdy(surface.point));
  let flat_normal = across / max(length(across), 1e-8);
  let face = flat_normal * select(-1.0, 1.0, dot(flat_normal, to_eye) >= 0.0);
  let point_dx = dpdx(surface.point);
  let point_dy = dpdy(surface.point);
  let time = view.eye.w;
  let span = reaching(surface.point);
  // Each glow moves with the light nearest it: a flame's embers and a lantern's glass flicker with their light, a
  // crystal, a fungus cap and the open portal breathe as their light does.
  let fiery = layer == GLOW || layer == EMBER || layer == LANTERN_GLASS;
  let glows = fiery || layer == CRYSTAL || layer == FUNGUS || layer == HUM_LAYER || portal;
  var seed = 0.0;
  if glows {
    seed = nearest_seed(surface.point, span);
  }
  if layer == GLOW {
    return vec4f(FLAME * light_flicker(seed, time, 1.0), 1.0);
  }
  if layer == EMBER {
    return vec4f(EMBER_GLOW * light_flicker(seed, time, 1.4), 1.0);
  }
  if layer == LANTERN_GLASS {
    return vec4f(facet(LANTERN_GLOW * light_flicker(seed, time, 0.35), surface.point, face, to_eye, time, span), 1.0);
  }
  if layer == CRYSTAL {
    return vec4f(facet(CRYSTAL_GLOW * light_breath(seed, time, 0.75), surface.point, face, to_eye, time, span), 1.0);
  }
  if layer == FUNGUS {
    return vec4f(FUNGUS_GLOW * light_breath(seed, time, 0.75), 1.0);
  }
  if layer == HUM_LAYER {
    // The dig's cold light under its canvas, breathing slowly with the light it sheds.
    return vec4f(HUM_GLOW * light_breath(seed, time, 1.0), 1.0);
  }
  if layer == EYES_LAYER {
    // Eyes in the dark: they catch the light far off, blink now and then, and are gone within a few metres.
    let away = distance(surface.point, view.eye.xyz);
    let open = step(0.06, fract(time * 0.11 + surface.point.x * 0.37 + surface.point.y * 0.53));
    return vec4f(EYES_GLOW * smoothstep(3.5, 8.0, away) * open, 1.0);
  }
  if layer == DAYLIGHT {
    // An open mouth's way on, daylight far off down it.
    return vec4f(DAYLIGHT_GLOW, 1.0);
  }
  if portal && view.lights.y > 0.5 {
    // Open, a doorway of light breathing with its light, a faint shimmer across its face.
    let shimmer = 0.94 + 0.06 * sin(time * 2.3 + surface.uv.y * 9.0 + sin(surface.uv.x * 7.0 + time));
    return vec4f(PORTAL_LIGHT * light_breath(seed, time, 0.75) * shimmer, 1.0);
  }
  let normal = normalize(surface.normal);
  let mood = mood_at(surface.point, normal);
  if water && foul {
    let breath = 0.6 + 0.4 * sin(time * 1.7 + surface.point.x * 0.7 + surface.point.y * 1.3);
    let seething = FOUL_BUBBLE * foul_bubbles(surface.point.xy, time);
    return vec4f(water_at(surface.point, normal, time, mood, sampled, span) * FOUL_TINT + FOUL_GLOW * breath + seething, 1.0);
  }
  if water {
    return vec4f(water_at(surface.point, normal, time, mood, sampled, span), 1.0);
  }
  let light = lights_at(surface.point, normal, time, mood, span);
${PLAIN_CASES}
  if layer == CRACK_LAYER {
    return vec4f(CRACK * light, 1.0);
  }
  if layer == FROST_LAYER {
    // Rime stays cold under a torch: the light's strength on its blue-white, never the flame's colour, a little of
    // its own so it reads in the dark, and a glint where one of its crystals turns to the eye as the eye moves.
    let strength = dot(light, vec3f(0.3, 0.5, 0.2));
    let crystal = fract(sin(dot(floor(surface.point * 70.0) + floor(to_eye * 7.0), vec3f(12.9898, 78.233, 37.719))) * 43758.547);
    let glint = step(0.955, crystal) * (0.35 + 2.2 * strength);
    return vec4f(FROST * (0.06 + 1.15 * strength) + vec3f(0.85, 0.93, 1.0) * glint, 1.0);
  }
  if layer == CANVAS_LAYER {
    // Heavy oiled canvas: blotched darker in stains and damp, and a dull oily sheen where it turns edge on to the eye.
    let blot = sin(surface.point.x * 1.7 + sin(surface.point.y * 2.3)) * sin(surface.point.y * 1.9 - surface.point.x * 0.6);
    let grime = sin(surface.point.x * 9.0 + surface.point.y * 5.0) * sin(surface.point.y * 8.0 - surface.point.x * 3.0);
    let stain = 0.62 + 0.24 * blot + 0.08 * grime;
    let oiled = 0.22 * pow(1.0 - abs(dot(normal, to_eye)), 3.0);
    return vec4f(CANVAS * light * stain + light * oiled * 0.25, 1.0);
  }
  if layer == ROPE_LAYER {
    return vec4f(ROPE * light, 1.0);
  }
  if layer == SOOT_LAYER {
    // Blackened iron: dark, its worn edges catching a little of the light square on to the eye.
    let worn = pow(max(dot(normal, to_eye), 0.0), 6.0) * 0.25;
    return vec4f(SOOT * light * (1.0 + worn * 4.0), 1.0);
  }
  // Shut, the portal's face is sealed stone, sunk in shadow so its arch stands out round it.
  let albedo = sampled * select(1.0, 0.12, portal);
  return vec4f(albedo * light, 1.0);
}
`;
