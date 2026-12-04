// What moves in a great space's spectacle, drawn over the finished picture as its fires are (../cinema/flames.ts): a
// shaft of light falling from its crack in the roof, soft at its edges, dust drifting slowly down through it and a pool
// of light where it meets the floor; and a waterfall's sheet pouring from its cleft, streaked and quickening as it
// falls, foam and mist where it strikes its pool and rings spreading over the pool. Each is a few quads a frame from
// the layout's sights, hidden where the scene stands nearer (its depth read back by hand), and drawn on a grid of
// texels fixed in metres, as the game's fires and figures are. Its light on the walls is the layout's glows'
// (`GLOW_KINDS`).
import type { DungeonLayout } from './dungeonLayout.ts';
import { CHAPEL_HOLE_M } from './dungeonChamberLaid.ts';
import { sideWay } from './dungeonShapes.ts';
import type { Shot } from './camera.ts';
import { BUFFER_USAGE, type Gpu, SHADER_STAGE } from '../gpu.ts';
import { NEAR_FADE_WGSL } from '../nearFade.ts';

/** Each kind of quad: a shaft of light, its pool on the floor, a waterfall's sheet, a puff of its mist and its pool's
 *  rings. */
export const SPECTACLE = { beam: 0, pool: 1, sheet: 2, mist: 3, rings: 4 } as const;
/** A vertex's floats: where it stands from the eye and its kind, then across and up its quad and two of its kind's. */
const VERTEX_FLOATS = 8;
/** The most quads drawn a frame. */
const MOST_QUADS = 256;
/** The two triangles of a quad, by its corners. */
const TRIANGLES = [0, 1, 2, 0, 2, 3] as const;
/** A waterfall's sheet: how far out from its wall it has fallen at its foot, how many lengths it is drawn in, and how
 *  its fall bows out (the share of the way down it is out by half). */
const SHEET = { out: 2.4, lengths: 12, bow: 0.25 };
/** A pool of light's radius past its shaft's, and the mist's puffs round a waterfall's foot: how many, how far up
 *  and how big (m). */
const POOL_PAST = 1.5;
const MIST = { puffs: 5, up: [0.4, 2.2], size: [1.2, 2.2] } as const;
const PREMULTIPLIED = { srcFactor: 'one', dstFactor: 'one-minus-src-alpha', operation: 'add' } as const;

/** A shaft of light: its middle, radius, top and foot; or a waterfall: its wall's way (x, y, a unit toward the wall),
 *  its sheet's ends on the wall, its top and foot, and its pool (x, y, radius). Each a great space's names its number,
 *  so a flood risen in it lifts its foot to the water. */
type Shown =
  | {
      readonly kind: 'beam';
      readonly at: readonly [number, number];
      readonly radius: number;
      readonly top: number;
      readonly foot: number;
      readonly space?: number;
    }
  | {
      readonly kind: 'falls';
      readonly space?: number;
      readonly way: readonly [number, number];
      readonly from: readonly [number, number];
      readonly to: readonly [number, number];
      readonly top: number;
      readonly foot: number;
      readonly pool: readonly [number, number, number];
    };

export const SPECTACLE_WGSL = /* wgsl */ `
struct View { from_eye: mat4x4f, time: vec4f }
${NEAR_FADE_WGSL}
@group(0) @binding(0) var<uniform> view: View;
@group(0) @binding(1) var depths: texture_2d<f32>;

struct In {
  @location(0) place: vec4f, // from the eye, then its kind
  @location(1) shape: vec4f, // across and up its quad, then two of its kind's
}
struct Out {
  @builtin(position) position: vec4f,
  @location(0) shape: vec4f,
  @location(1) @interpolate(flat) kind: u32,
  @location(2) near: f32,
}

const TEXELS = 16.0;

fn mixed(value: u32) -> u32 {
  var state = value * 747796405u + 2891336453u;
  state = ((state >> ((state >> 28u) + 4u)) ^ state) * 277803737u;
  return (state >> 22u) ^ state;
}
fn cell_value(cell: vec2f, seed: f32) -> f32 {
  let whole = vec2i(floor(cell));
  return f32(mixed((bitcast<u32>(whole.x) * 1597334677u) ^ mixed(bitcast<u32>(whole.y) ^ u32(seed)))) / 4294967296.0;
}
fn noise2(point: vec2f, seed: f32) -> f32 {
  let base = floor(point);
  let part = point - base;
  let eased = part * part * (3.0 - 2.0 * part);
  return mix(mix(cell_value(base, seed), cell_value(base + vec2f(1.0, 0.0), seed), eased.x),
    mix(cell_value(base + vec2f(0.0, 1.0), seed), cell_value(base + vec2f(1.0, 1.0), seed), eased.x), eased.y);
}
// The middle of the texel a point in metres falls in.
fn texel(point: vec2f) -> vec2f {
  return (floor(point * TEXELS) + 0.5) / TEXELS;
}

@vertex fn spectacle_vertex(vertex: In) -> Out {
  var out: Out;
  out.position = view.from_eye * vec4f(vertex.place.xyz, 1.0);
  out.shape = vertex.shape;
  out.kind = u32(vertex.place.w);
  out.near = length(vertex.place.xyz);
  return out;
}

// A shaft of light: thickest through its middle, soft at its edges, fading near the roof's crack and the floor, its
// dust drifting slowly down through it, each mote a texel.
fn beam(shape: vec4f, time: f32) -> vec4f {
  let across = shape.x;
  let chord = sqrt(max(0.0, 1.0 - across * across));
  let up = shape.z;
  let ends = smoothstep(0.0, 0.08, up) * (1.0 - 0.35 * smoothstep(0.75, 1.0, up));
  let spot = texel(vec2f(across * shape.w, shape.y + time * 0.12));
  let mote = step(0.985, cell_value(spot * 6.0, 7.0)) * (0.6 + 0.4 * sin(time * 1.7 + spot.x * 13.0));
  let haze = 0.85 + 0.3 * noise2(vec2f(across * 2.0, shape.y * 0.15 - time * 0.05), 3.0);
  let light = chord * chord * 0.16 * haze * ends + mote * chord * 0.5;
  return vec4f(vec3f(1.0, 0.94, 0.8) * light, 0.0);
}

// Where a shaft of light meets the floor: a soft pool, dappled as the dust passes through it.
fn pool(shape: vec4f, time: f32) -> vec4f {
  let out = length(shape.xy);
  let soft = max(0.0, 1.0 - out * out);
  let dapple = 0.85 + 0.15 * noise2(texel(shape.xy * 3.0) * 2.0 + vec2f(time * 0.1, 0.0), 5.0);
  return vec4f(vec3f(1.0, 0.94, 0.8) * soft * soft * 0.3 * dapple, 0.0);
}

// A waterfall's sheet: streaks pouring down it, quicker the farther they have fallen, pale where they thin, white
// foam gathering toward its foot, its edges ragged.
fn sheet(shape: vec4f, time: f32) -> vec4f {
  let across = shape.x;
  let down = shape.z;
  let speed = 2.0 + 6.0 * down;
  let spot = texel(vec2f(across * shape.w, shape.y + time * speed));
  let streak = noise2(vec2f(spot.x * 5.0, spot.y * 0.35), 11.0);
  let fine = noise2(vec2f(spot.x * 13.0, spot.y * 1.2), 13.0);
  let edge = smoothstep(0.0, 0.12 + 0.08 * fine, across) * smoothstep(0.0, 0.12 + 0.08 * streak, 1.0 - across);
  let foam = smoothstep(0.7, 1.0, down) * (0.5 + 0.5 * fine);
  let body = 0.35 + 0.4 * streak + 0.25 * fine;
  let alpha = clamp(edge * (0.45 + 0.35 * streak + foam), 0.0, 0.9);
  let colour = mix(vec3f(0.42, 0.55, 0.6) * body, vec3f(0.85, 0.9, 0.92), clamp(foam + step(0.8, fine) * 0.4, 0.0, 1.0));
  return vec4f(colour * alpha, alpha);
}

// A puff of mist where the water strikes: soft, churning, pale.
fn mist(shape: vec4f, time: f32) -> vec4f {
  let out = length(shape.xy);
  let churn = noise2(texel(shape.xy * shape.z) * 1.5 + vec2f(time * 0.4, -time * 0.6), shape.w);
  let alpha = max(0.0, 1.0 - out) * (0.2 + 0.2 * churn);
  return vec4f(vec3f(0.78, 0.84, 0.86) * alpha, alpha);
}

// Rings spreading over a pool from where the water strikes it.
fn rings(shape: vec4f, time: f32) -> vec4f {
  let out = length(shape.xy);
  if (out >= 1.0) { return vec4f(0.0); }
  let spot = texel(shape.xy * shape.z) / shape.z;
  let ring = fract(length(spot) * shape.z * 1.2 - time * 0.7);
  let crest = smoothstep(0.8, 0.95, ring) * (1.0 - out);
  return vec4f(vec3f(0.6, 0.72, 0.76) * crest * 0.35, 0.0);
}

@fragment fn spectacle_fragment(in: Out) -> @location(0) vec4f {
  let scene = textureLoad(depths, vec2i(in.position.xy), 0).r;
  if (in.position.z < scene) { discard; }
  let time = view.time.x;
  var colour = vec4f(0.0);
  switch in.kind {
    case 0u: { colour = beam(in.shape, time); }
    case 1u: { colour = pool(in.shape, time); }
    case 2u: { colour = sheet(in.shape, time); }
    case 3u: { colour = mist(in.shape, time); }
    default: { colour = rings(in.shape, time); }
  }
  return colour * near_fade(in.near);
}
`;

/** The spectacles a layout shows: its spaces' shafts of light and waterfalls, and the daylight down through a chapel's
 *  hole in its vault onto its dais, as wide as the hole at its narrowest. */
export function shownOf(layout: DungeonLayout): Shown[] {
  const hole = layout.chamber?.pieces.find((piece) => piece.kind === 'shaft');
  const [west, north, east, south, foot, top] = hole?.box ?? [0, 0, 0, 0, 0, 0];
  const daylight: Shown[] = hole
    ? [{ kind: 'beam', at: [(west + east) / 2, (north + south) / 2], radius: CHAPEL_HOLE_M.least, top, foot }]
    : [];
  return daylight.concat(spacesShown(layout));
}

/** A layout's spaces' shafts of light and waterfalls. */
function spacesShown(layout: DungeonLayout): Shown[] {
  return (layout.spaces ?? []).flatMap((space, nth): Shown[] => {
    const spectacle = space.sights?.spectacle;
    if (spectacle?.kind === 'beam') return [{ ...spectacle, kind: 'beam', space: nth }];
    if (spectacle?.kind === 'falls')
      return [
        {
          kind: 'falls',
          space: nth,
          way: sideWay(spectacle.wall),
          from: spectacle.from,
          to: spectacle.to,
          top: spectacle.top,
          foot: spectacle.foot,
          pool: spectacle.pool,
        },
      ];
    return [];
  });
}

/** How far out from its wall a waterfall has fallen a share `down` of the way. */
export function fallenOut(down: number): number {
  return (SHEET.out * down) / (down + SHEET.bow * (1 - down));
}

/** Each quad of the spectacles seen from `eye`: its four corners (world metres) and each corner's kind and shape. A
 *  flood's water in a space (`waters`, by its number) risen over a foot ends the shaft of light on it, its pool of
 *  light on the water, and lays a waterfall's rings and mist where its sheet meets the water. */
export function spectacleQuads(
  shown: readonly Shown[],
  eye: readonly [number, number, number],
  waters: readonly (number | undefined)[] = [],
): number[][] {
  const quads: number[][] = [];
  const corner = ([x, y, z]: readonly number[], kind: number, shape: readonly number[]) => [x!, y!, z!, kind, ...shape];
  for (const unflooded of shown) {
    const water = unflooded.space === undefined ? undefined : waters[unflooded.space];
    const risen = water !== undefined && water > unflooded.foot ? water : null;
    // A shaft of light on the water is a shorter shaft; a waterfall's sheet still falls whole, hidden under it.
    const each = risen !== null && unflooded.kind === 'beam' ? { ...unflooded, foot: risen } : unflooded;
    if (each.kind === 'beam') {
      const [x, y] = each.at;
      const [awayX, awayY] = [x - eye[0], y - eye[1]];
      const length = Math.hypot(awayX, awayY) || 1;
      const [acrossX, acrossY] = [(-awayY / length) * each.radius, (awayX / length) * each.radius];
      const tall = each.top - each.foot;
      const up = (z: number) => (z - each.foot) / tall;
      quads.push([
        ...corner([x - acrossX, y - acrossY, each.foot], SPECTACLE.beam, [-1, each.foot, up(each.foot), each.radius]),
        ...corner([x + acrossX, y + acrossY, each.foot], SPECTACLE.beam, [1, each.foot, up(each.foot), each.radius]),
        ...corner([x + acrossX, y + acrossY, each.top], SPECTACLE.beam, [1, each.top, up(each.top), each.radius]),
        ...corner([x - acrossX, y - acrossY, each.top], SPECTACLE.beam, [-1, each.top, up(each.top), each.radius]),
      ]);
      const reach = each.radius * POOL_PAST;
      const floor = each.foot + 0.03;
      quads.push([
        ...corner([x - reach, y - reach, floor], SPECTACLE.pool, [-1, -1, 0, 0]),
        ...corner([x + reach, y - reach, floor], SPECTACLE.pool, [1, -1, 0, 0]),
        ...corner([x + reach, y + reach, floor], SPECTACLE.pool, [1, 1, 0, 0]),
        ...corner([x - reach, y + reach, floor], SPECTACLE.pool, [-1, 1, 0, 0]),
      ]);
      continue;
    }
    const wide = Math.hypot(each.to[0] - each.from[0], each.to[1] - each.from[1]);
    const tall = each.top - each.foot;
    const fallen = (end: readonly [number, number], down: number): number[] => {
      const out = fallenOut(down);
      return [end[0] - each.way[0] * out, end[1] - each.way[1] * out, each.top - tall * down];
    };
    for (let length = 0; length < SHEET.lengths; length++) {
      const [high, low] = [length / SHEET.lengths, (length + 1) / SHEET.lengths];
      quads.push([
        ...corner(fallen(each.from, high), SPECTACLE.sheet, [0, each.top - tall * high, high, wide]),
        ...corner(fallen(each.to, high), SPECTACLE.sheet, [1, each.top - tall * high, high, wide]),
        ...corner(fallen(each.to, low), SPECTACLE.sheet, [1, each.top - tall * low, low, wide]),
        ...corner(fallen(each.from, low), SPECTACLE.sheet, [0, each.top - tall * low, low, wide]),
      ]);
    }
    // Where the sheet meets a risen flood, its rings and mist rise with the water.
    const down = risen === null ? 1 : (each.top - risen) / tall;
    const [fromMet, toMet] = [fallen(each.from, down), fallen(each.to, down)];
    const met = risen === null ? null : [(fromMet[0]! + toMet[0]!) / 2, (fromMet[1]! + toMet[1]!) / 2];
    const [poolX, poolY, radius] = met ? [met[0]!, met[1]!, each.pool[2]] : each.pool;
    const base = risen ?? each.foot;
    const surface = base + (risen === null ? 0.14 : 0.02);
    quads.push([
      ...corner([poolX - radius, poolY - radius, surface], SPECTACLE.rings, [-1, -1, radius, 0]),
      ...corner([poolX + radius, poolY - radius, surface], SPECTACLE.rings, [1, -1, radius, 0]),
      ...corner([poolX + radius, poolY + radius, surface], SPECTACLE.rings, [1, 1, radius, 0]),
      ...corner([poolX - radius, poolY + radius, surface], SPECTACLE.rings, [-1, 1, radius, 0]),
    ]);
    const [footX, footY] = met
      ? [met[0]!, met[1]!]
      : [
          (each.from[0] + each.to[0]) / 2 - each.way[0] * SHEET.out,
          (each.from[1] + each.to[1]) / 2 - each.way[1] * SHEET.out,
        ];
    for (let puff = 0; puff < MIST.puffs; puff++) {
      const share = puff / (MIST.puffs - 1);
      const size = MIST.size[0] + (MIST.size[1] - MIST.size[0]) * ((puff * 0.37) % 1);
      const along = (share - 0.5) * wide;
      const [x, y, z] = [
        footX - each.way[1] * along,
        footY + each.way[0] * along,
        base + MIST.up[0] + (MIST.up[1] - MIST.up[0]) * ((puff * 0.61) % 1),
      ];
      const [awayX, awayY] = [x - eye[0], y - eye[1]];
      const length = Math.hypot(awayX, awayY) || 1;
      const [acrossX, acrossY] = [(-awayY / length) * size, (awayX / length) * size];
      quads.push([
        ...corner([x - acrossX, y - acrossY, z - size], SPECTACLE.mist, [-1, -1, 1.5, puff + 1]),
        ...corner([x + acrossX, y + acrossY, z - size], SPECTACLE.mist, [1, -1, 1.5, puff + 1]),
        ...corner([x + acrossX, y + acrossY, z + size], SPECTACLE.mist, [1, 1, 1.5, puff + 1]),
        ...corner([x - acrossX, y - acrossY, z + size], SPECTACLE.mist, [-1, 1, 1.5, puff + 1]),
      ]);
    }
  }
  return quads.slice(0, MOST_QUADS);
}

/** A great space's moving spectacle, one of the dungeon scene's drawers. */
export class Spectacles {
  private readonly device: GPUDevice;
  private readonly layout: GPUBindGroupLayout;
  private readonly pipeline: GPURenderPipeline;
  private readonly view: GPUBuffer;
  private readonly vertices: GPUBuffer;
  private readonly values = new Float32Array(MOST_QUADS * 6 * VERTEX_FLOATS);
  private readonly looking = new Float32Array(20);
  private bound: { depth: GPUTexture; group: GPUBindGroup } | null = null;
  private shown: Shown[] = [];
  private waters: readonly (number | undefined)[] = [];
  private drawn = 0;

  constructor(gpu: Gpu) {
    const { device } = gpu;
    this.device = device;
    const module = device.createShaderModule({ code: SPECTACLE_WGSL });
    this.layout = device.createBindGroupLayout({
      entries: [
        { binding: 0, visibility: SHADER_STAGE.vertex | SHADER_STAGE.fragment, buffer: {} },
        { binding: 1, visibility: SHADER_STAGE.fragment, texture: { sampleType: 'unfilterable-float' } },
      ],
    });
    this.pipeline = device.createRenderPipeline({
      layout: device.createPipelineLayout({ bindGroupLayouts: [this.layout] }),
      vertex: {
        module,
        entryPoint: 'spectacle_vertex',
        buffers: [
          {
            arrayStride: VERTEX_FLOATS * 4,
            attributes: [0, 1].map((location) => ({
              shaderLocation: location,
              offset: location * 16,
              format: 'float32x4' as const,
            })),
          },
        ],
      },
      fragment: {
        module,
        entryPoint: 'spectacle_fragment',
        targets: [{ format: gpu.format, blend: { color: PREMULTIPLIED, alpha: PREMULTIPLIED } }],
      },
      primitive: { topology: 'triangle-list', cullMode: 'none' },
    });
    this.view = device.createBuffer({ size: 80, usage: BUFFER_USAGE.uniform | BUFFER_USAGE.copyDestination });
    this.vertices = device.createBuffer({
      size: this.values.byteLength,
      usage: BUFFER_USAGE.vertex | BUFFER_USAGE.copyDestination,
    });
  }

  /** Shows a layout's spectacles; none once cleared. */
  set(layout: DungeonLayout): void {
    this.shown = shownOf(layout);
  }

  /** Each great space's flood water as drawn now, by its number (`floodWaters`). */
  flood(waters: readonly (number | undefined)[]): void {
    this.waters = waters;
  }

  clear(): void {
    this.shown = [];
    this.waters = [];
    this.drawn = 0;
  }

  /** How many spectacles it shows. */
  get count(): number {
    return this.shown.length;
  }

  /** Lays the quads seen from the eye of `shot` at `time`; they are drawn over the finished picture. */
  drawInto(_pass: GPURenderPassEncoder, fromEye: Float32Array, shot: Pick<Shot, 'eye'>, time: number): void {
    const quads = spectacleQuads(this.shown, shot.eye, this.waters);
    let filled = 0;
    for (const quad of quads)
      for (const index of TRIANGLES) {
        const start = index * VERTEX_FLOATS;
        for (let float = 0; float < VERTEX_FLOATS; float += 1)
          this.values[filled + float] = quad[start + float]! - (float < 3 ? shot.eye[float]! : 0);
        filled += VERTEX_FLOATS;
      }
    this.drawn = filled / VERTEX_FLOATS;
    if (this.drawn === 0) return;
    this.device.queue.writeBuffer(this.vertices, 0, this.values.subarray(0, filled));
    this.looking.set(fromEye.subarray(0, 16));
    this.looking[16] = time;
    this.device.queue.writeBuffer(this.view, 0, this.looking);
  }

  /** The spectacles over the finished picture `target`, hidden where the scene's `depth` (one float a pixel,
   *  reversed) stands nearer. */
  overWater(encoder: GPUCommandEncoder, target: GPUTextureView, _fromEye: Float32Array, depth: GPUTexture): void {
    if (this.drawn === 0) return;
    if (this.bound?.depth !== depth)
      this.bound = {
        depth,
        group: this.device.createBindGroup({
          layout: this.layout,
          entries: [
            { binding: 0, resource: { buffer: this.view } },
            { binding: 1, resource: depth.createView() },
          ],
        }),
      };
    const pass = encoder.beginRenderPass({ colorAttachments: [{ view: target, loadOp: 'load', storeOp: 'store' }] });
    pass.setPipeline(this.pipeline);
    pass.setBindGroup(0, this.bound.group);
    pass.setVertexBuffer(0, this.vertices);
    pass.draw(this.drawn);
    pass.end();
  }

  /** Lets go of its buffers on the GPU. */
  destroy(): void {
    this.view.destroy();
    this.vertices.destroy();
    this.bound = null;
    this.shown = [];
    this.drawn = 0;
  }
}
