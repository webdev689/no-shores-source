// The city's WGSL: the forged models instanced in the near cells and the solids, the masses and hulls stood up from
// one shape each, and the ground plates dressed in their tiles. All share one view, one cell table and one array of
// pictures, are lit as the land is, and dither between tiers by the same thresholds the CPU's tiers test.
import { LIGHT_MOTION_WGSL } from '../sky/flicker.ts';
import { SHADOW_CAST_WGSL, SHADOW_WGSL } from '../shadow.ts';
import { SHARED_WGSL } from '../water/waterCommon.ts';
import { CRYSTAL_WGSL } from './crystal.ts';
import { dyeRampWgsl } from '../dyeMotionWgsl.ts';
import { CLEAR_GLASS, COLOUR_LAYERS, PANE_LAYER, PICTURE_LAYERS } from './pictures.ts';
import { FAR_BAND_M, FAR_M, FOOTED, MIDDLE_BAND_M, MIDDLE_M, NEAR_BAND_M, NEAR_M } from './tiers.ts';
import { TEXELS_PER_METRE } from '../models/parts.ts';
import { TILE_M } from './cityGround.ts';
import { PAVED_TILE } from './cityGround.ts';
import { MASS_BUILDING, MASS_RUIN } from './cityMasses.ts';
import { SOLID_TEXELS_PER_METRE } from './solidMesh.ts';
import { LAYER_BITS, PIECE_SHIFT } from './cityModels.ts';
import { CITY_NIGHT_WGSL } from './cityNightShader.ts';
import { PLAIN_COLOUR_WGSL } from './plainColours.ts';
import { PLAIN_SURFACE_WGSL } from './surfaces.ts';

/** How much nearer in depth (not on screen) the city is drawn than it stands: a few centimetres, and a share of the
 *  distance, so its terraces win over the land's coarser rings and its pads' own ground. */
export const PULL_M = 0.05;
export const PULL_SHARE = 0.012;

/** The pull as WGSL: a point measured from the eye, at world height `z`, moved nearer along its line from the eye,
 *  nearer in depth only and only above the sea, so what stands under the water stays under it. The figures standing
 *  on the city are pulled as its ground is, so a foot keeps its place on the ground it stands on. */
export const PULL_WGSL = /* wgsl */ `
fn pulled(offset: vec3f, z: f32) -> vec3f {
  let distance = max(length(offset), 1e-3);
  let pull = (${PULL_M} + ${PULL_SHARE} * distance) * smoothstep(-1.0, 1.0, z);
  return offset * max(0.5, 1.0 - pull / distance);
}
`;
/** How far under its level a plate is drawn. */
const PLATE_DROP_M = 0.03;
/** How dark a ruin's walls are scorched at their break: a share of their light taken. */
const SCORCH = 0.78;
/** How far under its break a ruin's wall edge falls at most, metres, so the break is ragged. */
const JAG_M = 3;

const VIEW = /* wgsl */ `
${SHARED_WGSL}
struct View {
  from_eye: mat4x4f,
  // the eye from the city's middle, and the time
  eye: vec4f,
  // the ground's tiles: the grid's north-west corner from the city's middle, and the tiles a row; and 1 in a ruin
  grid: vec4f,
  // the world's hour (0 to 24), 1 where the city is lit at night, and how many times the tiers' distances its tiers
  // change at (0 read as 1, for a view that writes none)
  night: vec4f,
  // the light map's north-west corner from the city's middle, and the metres it covers east and south
  pools: vec4f,
};
@group(0) @binding(0) var<uniform> view: View;
@group(0) @binding(1) var<storage, read> cell_table: array<vec4f>;
@group(0) @binding(2) var<storage, read> sizes: array<vec4f>;
@group(0) @binding(3) var pictures: texture_2d_array<f32>;
@group(0) @binding(4) var picture_sampler: sampler;
@group(0) @binding(5) var tiles: texture_2d<u32>;
`;

const COMMON = /* wgsl */ `
${dyeRampWgsl('LAMPLIGHT_CLOTH', 'lamplighter_gold')}
${VIEW}
${SHADOW_WGSL}
${PLAIN_SURFACE_WGSL}

const AMBIENT = 0.35;
const BOUNCE = 0.15;
const TEXELS = ${TEXELS_PER_METRE.toFixed(1)};
const SOLID_TEXELS = ${SOLID_TEXELS_PER_METRE.toFixed(1)};
const LAST_PICTURE = ${PICTURE_LAYERS - 1}u;
const GOLD = ${COLOUR_LAYERS.gold}u;
const IRON = ${COLOUR_LAYERS.iron}u;
const BONE = ${COLOUR_LAYERS.bone}u;
const GLOW = ${COLOUR_LAYERS.glow}u;
const PANE = ${PANE_LAYER}u;
const CLEAR_GLASS = ${CLEAR_GLASS}u;
const CRYSTAL = ${COLOUR_LAYERS.crystal}u;
// A module's crystal in the city carries no glow of its own a vertex: its core is drawn half alight; a ruin's
// overtaking crystal (all of it in a ruin) burns brighter, so a ruin is a scatter of red at night.
const CITY_CRYSTAL_GLOW = 0.45;
const RUIN_CRYSTAL_GLOW = 0.8;
const WATER = ${COLOUR_LAYERS.water}u;
// A plain colour's texels to its uv: the size of the picture it would be (cityBuild lays a plain one as 64 square).
const PLAIN_TEXELS = 64.0;
const PAVED = ${PAVED_TILE}u;
const TIER_ALWAYS = 0u;
const TIER_WHOLE = 1u;
const TIER_MASSES = 2u;
const TIER_HULLS = 4u;
// The Lattice's crystal formations in a ruin, placed by instance: never dithered between tiers.
const TIER_CRYSTAL = 8u;
// An instance's mark, beside its tier, that it is a building, whose model's y is its height over its floor.
const FOOTED = ${FOOTED}u;
const BAYER = array<f32, 16>(0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0);

${PULL_WGSL}
${CITY_NIGHT_WGSL}
fn clip_of(point: vec3f) -> vec4f {
  return view.from_eye * vec4f(pulled(point - view.eye.xyz, point.z), 1.0);
}

// How far a cell has turned from whole to masses, and from masses to hulls, by the eye's distance to its middle.
fn fades_of(cell: u32) -> vec2f {
  let distance = length(cell_table[cell].xyz - view.eye.xyz) / select(1.0, view.night.z, view.night.z > 0.0);
  return vec2f(
    clamp((distance - ${NEAR_M - NEAR_BAND_M}.0) / ${NEAR_BAND_M}.0, 0.0, 1.0),
    clamp((distance - ${FAR_M - FAR_BAND_M}.0) / ${FAR_BAND_M}.0, 0.0, 1.0),
  );
}

// Of two tiers in a band exactly one keeps each pixel, by its place in a 4 x 4 pattern.
fn kept(tier: u32, fades: vec2f, pixel: vec2f) -> bool {
  let at = vec2u(pixel) % 4u;
  let threshold = (BAYER[at.y * 4u + at.x] + 0.5) / 16.0;
  switch tier {
    case TIER_WHOLE: { return threshold >= fades.x; }
    case TIER_MASSES: { return threshold < fades.x && threshold >= fades.y; }
    case TIER_HULLS: { return threshold < fades.y; }
    case TIER_CRYSTAL: { return threshold >= fades.x; }
    default: { return true; }
  }
}

// A texel's own number, the same wherever the texel is drawn.
fn texel_hash(cell: vec2i) -> f32 {
  var hash = (u32(cell.x) * 0x8da6b343u) ^ (u32(cell.y) * 0xd8163841u);
  hash = (hash ^ (hash >> 15u)) * 0x2c1b3c6du;
  hash = (hash ^ (hash >> 12u)) * 0x297a2d39u;
  return f32(hash ^ (hash >> 15u)) / 4294967296.0;
}

${PLAIN_COLOUR_WGSL}
// The land's light, and the light the ground throws back onto a wall, so a wall in shade still reads. The sun reaches
// a point at 'from_eye' as the shadow map says, through the clouds' shadows; the lamps light it at night, and the
// weather wets it. A glowing solid is a flame: brighter when the night round it is dark, moving with its own light.
// The Lattice's crystal is drawn by its own light (crystal.ts), breathing.
${CRYSTAL_WGSL}
${LIGHT_MOTION_WGSL}

// How far alight the crystal's core is: a module's, or a ruin's formation's (set by the surface drawing it).
var<private> crystal_glow: f32 = CITY_CRYSTAL_GLOW;

// How a glow at 'from_eye' moves: with its own lamp where one is lit near it (a lantern's glass with its light, a
// brazier's coals with its fire, a crown with its light), a 'stone' (crystal) only with a stone's; else by where it
// stands, all of one 3 m cell together.
fn glow_motion(from_eye: vec3f, stone: bool) -> f32 {
  let place = floor((from_eye + view.eye.xyz) / 3.0);
  let own = select(1.0, 3.0, stone) + min(light_phase(place.x * 13.0 + place.y * 7.0 + place.z), 0.999);
  let near = sky_lamp_motion(from_eye);
  let keeps = near > 0.0 && (floor(near) == 3.0) == stone;
  return light_motion(select(own, near, keeps), view.eye.w);
}

fn lit(layer: u32, albedo: vec3f, normal: vec3f, from_eye: vec3f) -> vec3f {
  if layer == GLOW {
    return mix(vec3f(2.0, 1.25, 0.55), vec3f(1.4, 1.0, 0.5), sky_state.sun.w) * glow_motion(from_eye, false);
  }
  let facing = normalize(normal);
  // A clear noon's ambient was AMBIENT, more on a wall by the bounce, the sun lighting the rest.
  let ambient = AMBIENT + BOUNCE * (1.0 - abs(facing.z));
  let direct = max(dot(facing, sky_state.key.xyz), 0.0);
  // A face turned from the sun takes no shadow: its map is not read.
  var sun = sky_dapple(from_eye);
  if (direct > 0.0) {
    sun *= sunlit(from_eye, facing);
  }
  if layer == CRYSTAL {
    return crystal_colour(facing, from_eye, crystal_glow * glow_motion(from_eye, true), sun);
  }
  // Fresh snow lies on the flat stone as on the ground round it, the city standing on the eye's own ground. Flat stone
  // (the plaza, a flat roof) holds puddles where no snow lies; walls and sloping roofs are only darkened and sheened.
  // Nothing is wet or snowed on under shelter: read a little out from the face, so a wall's outside is not its room.
  let open = select(1.0, 0.0, sky_sheltered(from_eye + facing * 0.6));
  let rise = sqrt(max(1.0 - facing.z * facing.z, 0.0)) / max(facing.z, 1e-3);
  let snow = sky_fresh_snow(sky_state.puddle_place.z, rise) * open;
  // A branch, not a select, which would read the puddles' noise for every wall's pixel too.
  var puddle = 0.0;
  if (facing.z > 0.95) {
    puddle = sky_puddle(from_eye, 0.0) * (1.0 - snow) * open;
  }
  let wet = max(sky_state.ambient_sky.w * 0.7 * (1.0 - snow), puddle) * open;
  // The ground's bounce adds to a wall's ambient; the sun lights a wall as fully as the ground it stands on.
  let light = sky_ambient(facing) * (ambient / AMBIENT) + sky_direct(facing, sun);
  let surface = sky_soaked(sky_snowed(albedo, snow), wet);
  // The rings, under 2 cm wide, fade out before they are narrower than a pixel; by distance, as a derivative
  // here would not be in uniform control flow.
  let ripple = sky_ripple(from_eye) * puddle * (1.0 - smoothstep(4.0, 12.0, length(from_eye)));
  let mirror = normalize(facing + vec3f(ripple, 0.0));
  let shown = surface * (light + sky_lamps(from_eye, facing) + city_pool(from_eye, facing)) + sky_sheen(mirror, from_eye, wet);
  // A window's pane: its glass as lit as any face by day, the room's warm light through it as the lamps come on.
  if layer == PANE {
    return mix(shown, WINDOW_LIGHT, lamps_lit(sky_state.sun.w));
  }
  return shown;
}

struct Surface {
  @builtin(position) clip: vec4f,
  @location(0) normal: vec3f,
  @location(1) uv: vec2f,
  @location(2) @interpolate(flat) layer: u32,
  @location(3) @interpolate(flat) tier: u32,
  @location(4) @interpolate(flat) fades: vec2f,
  @location(5) from_eye: vec3f,
  // in a ruin, the height over the building's origin and the height it is broken off at; (0, 0) standing whole
  @location(6) ruin: vec2f,
  // its windows at night: a window's draw whether it is lit, its cell's district, what holds windows (0 nothing,
  // 1 a forged model's panes, 2 a far mass's wall) and its draw when it goes dark; a mass's first number is its own
  @location(7) @interpolate(flat) lights: vec4f,
  // on a mass's wall, metres along it and up from its foot; and the wall's length and height
  @location(8) wall: vec2f,
  @location(9) @interpolate(flat) span: vec2f,
  // a building's height over its floor, where its walls gather grime and its roofs moss; far above for anything else
  @location(10) foot: f32,
};

// A broken wall's edge: how far under the break it has fallen at a point, 0 to 1, the same over each 1.5 m square.
fn jagged(point: vec3f) -> f32 {
  let square = vec2i(floor(point.xy / 1.5));
  var mixed = (u32(square.x) * 0x9e3779b1u) ^ (u32(square.y) * 0x85ebca77u);
  mixed = (mixed ^ (mixed >> 15u)) * 0x2c1b3c6du;
  mixed = mixed ^ (mixed >> 12u);
  return f32(mixed & 1023u) / 1023.0;
}

// A building's weathering (its 'foot' metres over its floor, the world's 'place'): its walls dirtied and darker toward
// the ground, in a ragged band up to two metres, and its roof slopes gathering moss and lichen in patches, most on
// the slopes facing north (-y) away from the sun.
fn weathered(albedo: vec3f, normal: vec3f, foot: f32, place: vec3f) -> vec3f {
  if (foot > 1e3) { return albedo; }
  let wall = 1.0 - smoothstep(0.55, 0.8, abs(normal.z));
  let ragged = foot + (sky_noise(place.xy * 0.9 + vec2f(place.z * 0.37, 0.0)) - 0.5) * 0.8;
  let grime = wall * (1.0 - smoothstep(0.0, 1.9, ragged));
  var colour = mix(albedo, albedo * vec3f(0.6, 0.56, 0.5), grime * 0.85);
  let slope = smoothstep(0.3, 0.45, normal.z) * (1.0 - smoothstep(0.93, 0.99, normal.z));
  let north = 0.55 + 0.45 * clamp(-normal.y * 2.0, 0.0, 1.0);
  let patches = smoothstep(0.42, 0.78, sky_noise(place.xy / 3.0) * 0.7 + sky_noise(place.xy * 1.3) * 0.3);
  let moss = vec3f(0.23, 0.26, 0.13) * (0.75 + 0.5 * dot(albedo, vec3f(0.3, 0.6, 0.1)));
  return mix(colour, moss, slope * north * patches * 0.5);
}

@fragment
fn surface_fragment(surface: Surface, @builtin(front_facing) facing: bool) -> @location(0) vec4f {
  // all a ruin's crystal is the Lattice's overtaking: its crown, its crust and its formations
  crystal_glow = select(CITY_CRYSTAL_GLOW, RUIN_CRYSTAL_GLOW, view.grid.w > 0.5);
  // a far wall's metres a pixel, taken before any discard
  let wall_px = fwidth(surface.wall);
  let clear = (surface.layer & CLEAR_GLASS) != 0u;
  let layer = surface.layer & ~CLEAR_GLASS;
  let picture = textureSample(pictures, picture_sampler, surface.uv, min(layer, LAST_PICTURE));
  let sampled = picture.rgb;
  // a ruin's open shell is drawn from inside too, lit from the side seen
  let normal = select(-surface.normal, surface.normal, facing);
  // coloured before any discard: the colour's derivatives want the whole quad
  let place = surface.from_eye + view.eye.xyz;
  let albedo = weathered(colour_of(layer, sampled, surface.uv, place, normal), normal, surface.foot, place);
  if !kept(surface.tier, surface.fades, surface.clip.xy) {
    discard;
  }
  // an open building's window is seen through its panes
  if clear && picture.a < 0.5 {
    discard;
  }
  let broken = surface.ruin.y > 0.0;
  // above its break a ruin's building is gone, and so are its floors and ceilings in its upper part, which would
  // otherwise read as a roof from above
  let slab = abs(normalize(surface.normal).z) > 0.9 && surface.ruin.x > 0.25 * surface.ruin.y;
  // never more than half its standing height, so a low building keeps its ground floor
  let jag = min(${JAG_M}.0, 0.5 * surface.ruin.y) * jagged(surface.from_eye + view.eye.xyz);
  if broken && (surface.ruin.x > surface.ruin.y - jag || slab) {
    discard;
  }
  let scorch = select(0.0, ${SCORCH} * pow(clamp(surface.ruin.x / max(surface.ruin.y, 1e-3), 0.0, 1.0), 1.5), broken);
  let shown = lit(layer, albedo * (1.0 - scorch), normal, surface.from_eye);
  return vec4f(shown + window_light(surface, picture.a, clear, wall_px), 1.0);
}
`;

/** A model's or a solid's vertex where it stands, from the city's middle: shared by the models' pass and their
 *  shadow's. */
const MODEL_PLACE = /* wgsl */ `
struct Vertex {
  @location(0) position: vec3f,
  @location(1) normal: vec3f,
  @location(2) uv: vec2f,
  @location(3) layer: u32,
  // where it stands from the city's middle, and its yaw
  @location(4) place: vec4f,
  // its cell, and its tier
  @location(5) about: vec2u,
  // in a ruin, the height over its origin it is broken off at; 0 standing whole
  @location(6) cut: f32,
  // how many times its size it is drawn (a crystal formation's; 1 for every other model)
  @location(7) scale: f32,
};

// A model's x right and z forward, turned by its yaw clockwise from north, into the world's east and south.
fn turned(point: vec3f, yaw: f32) -> vec3f {
  let cosine = cos(yaw);
  let sine = sin(yaw);
  return vec3f(point.x * cosine + point.z * sine, point.x * sine - point.z * cosine, point.y);
}

// How far a ruin's middle-distance crystal formation has faded out, by the distance of its foot (its "cell" 1 marks
// it so; a great one, 0, never fades), over the band short of where it stops being drawn (crystalInstances.ts).
fn crystal_fade(vertex: Vertex) -> vec2f {
  let distance = length(vertex.place.xyz - view.eye.xyz);
  let fade = clamp((distance - ${MIDDLE_M - MIDDLE_BAND_M}.0) / ${MIDDLE_BAND_M}.0, 0.0, 1.0);
  return vec2f(select(0.0, fade, vertex.about.x == 1u), 0.0);
}

fn placed(vertex: Vertex) -> vec3f {
  let solid = vertex.about.y == 0u;
  return select(turned(vertex.position * vertex.scale, vertex.place.w), vertex.position, solid) + vertex.place.xyz;
}

// Placed as drawn, but a broken model's corners above its break brought down to it, so its shadow is the ruin's.
fn placed_broken(vertex: Vertex) -> vec3f {
  var broken = vertex;
  broken.position.y = select(vertex.position.y, min(vertex.position.y, vertex.cut), vertex.cut > 0.0);
  return placed(broken);
}
`;

/** Forged models placed by instance (the near cells), and the solids and skirts as one placed at the origin. */
export const MODEL_SHADER = /* wgsl */ `
${COMMON}
${MODEL_PLACE}

@vertex
fn model_vertex(vertex: Vertex) -> Surface {
  var surface: Surface;
  let tier = vertex.about.y & ~FOOTED;
  let solid = tier == TIER_ALWAYS;
  let point = placed(vertex);
  surface.clip = clip_of(point);
  surface.from_eye = point - view.eye.xyz;
  surface.normal = select(turned(vertex.normal, vertex.place.w), vertex.normal, solid);
  surface.uv = vertex.uv;
  surface.layer = vertex.layer & ${LAYER_BITS}u;
  surface.tier = tier;
  surface.foot = select(1e4, vertex.position.y, (vertex.about.y & FOOTED) != 0u);
  // a forged model's windows, placed by instance in a cell, each piece of it drawn whether it is lit
  let piece = vertex.layer >> ${PIECE_SHIFT}u;
  let own = vec2i(vec2f(floor(vertex.place.x * 4.0), floor(vertex.place.y * 4.0))) + vec2i(i32(piece) * 7919, 0);
  let windowed = tier == TIER_WHOLE && piece > 0u;
  let district = cell_table[vertex.about.x].w - 1.0;
  surface.lights = select(vec4f(0.0), vec4f(texel_hash(own), district, f32(PANES), texel_hash(own + vec2i(31, 977))), windowed);
  let crystal = tier == TIER_CRYSTAL;
  surface.fades = select(fades_of(vertex.about.x), crystal_fade(vertex), solid || crystal);
  surface.ruin = select(vec2f(0.0), vec2f(vertex.position.y, vertex.cut), vertex.cut > 0.0);
  return surface;
}
`;

/** A building's mass or hull as one shape, shared by the masses' pass and their shadow's: its corners, and where
 *  each of its 42 vertices stands from the city's middle. */
const MASS_SHAPE = /* wgsl */ `
struct Mass {
  // the middle of its base from the city's middle, and its ridge's turn
  @location(0) place: vec4f,
  // half its length along the ridge and across it, its walls' height and its roof's rise
  @location(1) size: vec4f,
  // its wall and roof layers, its cell, and its flags: hipped, and its tier
  @location(2) about: vec4u,
};

// Each face's corners: along the ridge and across it (-1 to 1), the height (base, eaves, ridge), and which way a
// hip's ridge end draws in. Walls, then the two slopes, then the two ends.
const CORNERS = array<vec4f, 32>(
  vec4f(-1.0, -1.0, 0.0, 0.0), vec4f(1.0, -1.0, 0.0, 0.0), vec4f(1.0, -1.0, 1.0, 0.0), vec4f(-1.0, -1.0, 1.0, 0.0),
  vec4f(1.0, 1.0, 0.0, 0.0), vec4f(-1.0, 1.0, 0.0, 0.0), vec4f(-1.0, 1.0, 1.0, 0.0), vec4f(1.0, 1.0, 1.0, 0.0),
  vec4f(-1.0, 1.0, 0.0, 0.0), vec4f(-1.0, -1.0, 0.0, 0.0), vec4f(-1.0, -1.0, 1.0, 0.0), vec4f(-1.0, 1.0, 1.0, 0.0),
  vec4f(1.0, -1.0, 0.0, 0.0), vec4f(1.0, 1.0, 0.0, 0.0), vec4f(1.0, 1.0, 1.0, 0.0), vec4f(1.0, -1.0, 1.0, 0.0),
  vec4f(-1.0, -1.0, 1.0, 0.0), vec4f(1.0, -1.0, 1.0, 0.0), vec4f(1.0, 0.0, 2.0, -1.0), vec4f(-1.0, 0.0, 2.0, 1.0),
  vec4f(1.0, 1.0, 1.0, 0.0), vec4f(-1.0, 1.0, 1.0, 0.0), vec4f(-1.0, 0.0, 2.0, 1.0), vec4f(1.0, 0.0, 2.0, -1.0),
  vec4f(-1.0, 1.0, 1.0, 0.0), vec4f(-1.0, -1.0, 1.0, 0.0), vec4f(-1.0, 0.0, 2.0, 1.0), vec4f(-1.0, 0.0, 2.0, 1.0),
  vec4f(1.0, -1.0, 1.0, 0.0), vec4f(1.0, 1.0, 1.0, 0.0), vec4f(1.0, 0.0, 2.0, -1.0), vec4f(1.0, 0.0, 2.0, -1.0),
);
const QUAD = array<u32, 6>(0u, 1u, 2u, 0u, 2u, 3u);

// A corner in metres along the ridge, across it and up from the base.
fn corner_at(spec: vec4f, size: vec4f, inset: f32) -> vec3f {
  let height = select(select(size.z + size.w, size.z, spec.z < 1.5), 0.0, spec.z < 0.5);
  return vec3f(spec.x * size.x + spec.w * inset, spec.y * size.y, height);
}

// A vertex's face (the walls, the slopes, then the ends) and its corner of that face.
fn face_of(index: u32) -> vec2u {
  return select(vec2u(6u + (index - 36u) / 3u, (index - 36u) % 3u), vec2u(index / 6u, QUAD[index % 6u]), index < 36u);
}

// How far a hipped roof's ridge draws in from each end: not at all on a gabled one.
fn inset_of(mass: Mass) -> f32 {
  return select(0.0, min(mass.size.y, mass.size.x), (mass.about.w & 1u) != 0u);
}

// A corner along the ridge, across it and up from the base, where it stands from the city's middle.
fn mass_placed(mass: Mass, here: vec3f) -> vec3f {
  let cosine = cos(mass.place.w);
  let sine = sin(mass.place.w);
  return vec3f(mass.place.xy + here.x * vec2f(cosine, sine) + here.y * vec2f(-sine, cosine), mass.place.z + here.z);
}
`;

/** A building's masses or hull, each an instance of one shape: four walls and a roof of two slopes and two ends. */
export const MASS_SHADER = /* wgsl */ `
${COMMON}
${MASS_SHAPE}

@vertex
fn mass_vertex(@builtin(vertex_index) index: u32, mass: Mass) -> Surface {
  var surface: Surface;
  let at = face_of(index);
  let face = at.x;
  let corner = at.y;
  let hip = (mass.about.w & 1u) != 0u;
  let inset = inset_of(mass);
  let first = corner_at(CORNERS[face * 4u], mass.size, inset);
  let here = corner_at(CORNERS[face * 4u + corner], mass.size, inset);
  let across = cross(corner_at(CORNERS[face * 4u + 1u], mass.size, inset) - first, corner_at(CORNERS[face * 4u + 2u], mass.size, inset) - first);
  let normal = select(vec3f(0.0, 0.0, 1.0), normalize(across), dot(across, across) > 1e-8);
  let roofed = face == 4u || face == 5u || (face >= 6u && hip);
  surface.layer = select(mass.about.x, mass.about.y, roofed);
  let size = sizes[min(surface.layer, LAST_PICTURE)].xy;
  let sideways = face == 2u || face == 3u || face >= 6u;
  let along = select(here.x, here.y, sideways);
  // walls and gable ends climb from the base; a roof's faces are laid up their slope
  let slope = select(length(vec2f(mass.size.y, mass.size.w)), length(vec2f(inset, mass.size.w)), face >= 6u);
  let up = select(here.z, select(0.0, slope, CORNERS[face * 4u + corner].z > 1.5), roofed);
  surface.uv = vec2f(along, -up) * TEXELS / size;
  let cosine = cos(mass.place.w);
  let sine = sin(mass.place.w);
  let point = mass_placed(mass, here);
  surface.clip = clip_of(point);
  surface.from_eye = point - view.eye.xyz;
  surface.normal = vec3f(normal.x * cosine - normal.y * sine, normal.x * sine + normal.y * cosine, normal.z);
  surface.tier = mass.about.w & 6u;
  surface.foot = select(1e4, here.z, (mass.about.w & ${MASS_BUILDING}u) != 0u);
  surface.fades = fades_of(mass.about.z);
  // a wall's windows: along it from its end and up from its foot
  let half = select(mass.size.x, mass.size.y, sideways);
  surface.wall = vec2f(along + half, here.z);
  surface.span = vec2f(half * 2.0, mass.size.z);
  let own = vec2i(i32(floor(mass.place.x * 4.0)), i32(floor(mass.place.y * 4.0)));
  let walled = face < 4u && (mass.about.w & ${MASS_BUILDING}u) != 0u;
  let district = cell_table[mass.about.z].w - 1.0;
  surface.lights = select(vec4f(0.0), vec4f(texel_hash(own), district, f32(WALL_WINDOWS), f32(face)), walled);
  // a ruin's mass is cut already: its walls scorched up to their top, which is its break, and its top left open
  let ruined = (mass.about.w & ${MASS_RUIN}u) != 0u;
  let open_top = select(vec2f(here.z, mass.size.z + 0.01), vec2f(1.0, 0.5), roofed || face >= 6u);
  surface.ruin = select(vec2f(0.0), open_top, ruined);
  return surface;
}
`;

/** The ground plates: each pixel finds its tile, the tile's picture and its quarter turns. */
export const PLATE_SHADER = /* wgsl */ `
${COMMON}
struct Plate {
  @builtin(position) clip: vec4f,
  @location(0) ground: vec2f,
  @location(1) from_eye: vec3f,
};

@vertex
fn plate_vertex(@location(0) position: vec3f) -> Plate {
  var plate: Plate;
  // a few centimetres under its level, so a paved solid laid at the same level (the plaza's floor) shows over it
  plate.clip = clip_of(position - vec3f(0.0, 0.0, ${PLATE_DROP_M}));
  plate.from_eye = position - view.eye.xyz;
  plate.ground = (position.xy - view.grid.xy) / ${TILE_M};
  return plate;
}

@fragment
fn plate_fragment(plate: Plate) -> @location(0) vec4f {
  let along = dpdx(plate.ground);
  let down = dpdy(plate.ground);
  let tile = vec2i(floor(plate.ground));
  let data = textureLoad(tiles, clamp(tile, vec2i(0), vec2i(i32(view.grid.z) - 1)), 0).rg;
  let inside = fract(plate.ground);
  // a quarter turn at a time, as Daggerfall Unity turns its tiles; a flip is a half turn
  var uv = inside;
  switch data.g {
    case 1u: { uv = vec2f(1.0 - inside.y, inside.x); }
    case 2u: { uv = vec2f(1.0 - inside.x, 1.0 - inside.y); }
    case 3u: { uv = vec2f(inside.y, 1.0 - inside.x); }
    default: {}
  }
  // paving is laid as the solids' paving is, over the whole plate, not once a tile
  let paved = data.g == PAVED;
  let scale = select(vec2f(1.0), ${TILE_M} * SOLID_TEXELS / sizes[min(data.r, LAST_PICTURE)].xy, paved);
  uv = select(uv, plate.ground * scale, paved);
  let albedo = textureSampleGrad(pictures, picture_sampler, uv, data.r, along * scale, down * scale).rgb;
  return vec4f(lit(data.r, albedo, vec3f(0.0, 0.0, 1.0), plate.from_eye), 1.0);
}
`;

/** The models' and solids' depth along the sun, for the shadow map: placed as they are drawn, nothing more. */
export const MODEL_CAST_SHADER = /* wgsl */ `
${VIEW}
${SHADOW_CAST_WGSL}
${MODEL_PLACE}

@vertex
fn model_cast(vertex: Vertex) -> @builtin(position) vec4f {
  return shadow.from_eye * vec4f(placed_broken(vertex) - view.eye.xyz, 1.0);
}
`;

/** An open building's depth along the sun, as `MODEL_CAST_SHADER` gives it, but through its windows' clear panes,
 *  which let the sun into its rooms as they let the eye. Only models with clear windows are cast with it: reading the
 *  pictures costs the shadow pass its early depth test. */
export const MODEL_CLEAR_CAST_SHADER = /* wgsl */ `
${VIEW}
${SHADOW_CAST_WGSL}
${MODEL_PLACE}
const CLEAR_GLASS = ${CLEAR_GLASS}u;
const LAST_PICTURE = ${PICTURE_LAYERS - 1}u;

struct Cast {
  @builtin(position) position: vec4f,
  @location(0) uv: vec2f,
  @location(1) @interpolate(flat) layer: u32,
};

@vertex
fn model_clear_cast(vertex: Vertex) -> Cast {
  return Cast(shadow.from_eye * vec4f(placed_broken(vertex) - view.eye.xyz, 1.0), vertex.uv, vertex.layer & ${LAYER_BITS}u);
}

@fragment
fn model_clear_cast_fragment(caster: Cast) {
  let layer = caster.layer & ~CLEAR_GLASS;
  let picture = textureSample(pictures, picture_sampler, caster.uv, min(layer, LAST_PICTURE));
  if (caster.layer & CLEAR_GLASS) != 0u && picture.a < 0.5 {
    discard;
  }
}
`;

/** The masses' and hulls' depth along the sun, for the far shadow map: stood up as they are drawn. */
export const MASS_CAST_SHADER = /* wgsl */ `
${VIEW}
${SHADOW_CAST_WGSL}
${MASS_SHAPE}

@vertex
fn mass_cast(@builtin(vertex_index) index: u32, mass: Mass) -> @builtin(position) vec4f {
  let at = face_of(index);
  let here = corner_at(CORNERS[at.x * 4u + at.y], mass.size, inset_of(mass));
  return shadow.from_eye * vec4f(mass_placed(mass, here) - view.eye.xyz, 1.0);
}
`;
