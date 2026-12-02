// The Grey Tithe's flag flying over every island they hold: on each flagpole the islands place (an isle's by its camp,
// a storehouse's in its yard), the same cloth the Tithe's ships fly (ships/flag.ts `flagGrid`), their side's picture
// (ships/flagPictures.ts), streaming the way the sky's wind blows and waving on the clock, lit by the sky as the
// islands are. Drawn with the islands (islesDrawing.ts), as far as an island is drawn at all.
import { BUFFER_USAGE, type Gpu, SHADER_STAGE, TEXTURE_USAGE } from '../gpu.ts';
import { SKY_WGSL, skyUniformFor } from '../sky/skyUniform.ts';
import { SKY_NOW } from '../sky/skyDriver.ts';
import { levelsOf } from '../textures/levels.ts';
import { SHIP_PICTURE_TEXELS } from '../textures/shipPictures.ts';
import { SAMPLES } from '../water/waterView.ts';
import { flagFlat, flagGrid, FLAG_PICTURE_M } from '../ships/flag.ts';
import { flagPictures } from '../ships/flagPictures.ts';
import { SHIP_SIDES } from '../ships/dress.ts';
import { SAIL_COLUMNS, SAIL_ROWS } from '../ships/sails.ts';
import { MODULE_NAMES } from '../islands/isleModules.ts';
import type { IsleShown } from '../islands/islePlan.ts';
import { placedPoint } from '../islands/islePlaced.ts';

type Point = readonly [number, number, number];

/** The flagpole's module, and where on it the flag's hoist tops out, in its own frame: on its east side under its cap
 *  (tools/islands/kits/signs.py). */
const POLE = 'common.sign.flagpole';
const HOIST: Point = [0.14, 0, 11.8];
/** The waterline a ship flying a flag this size would have: its flag flies a tenth of it, 2.4 m off the pole. */
const FLAG_LENGTH_M = 24;
/** How far off the eye a flag is drawn, metres: as far as its island is. */
const FLAG_FARTHEST_M = 20_000;
/** Floats a vertex: where it stands from the eye, its normal and its place on the picture. */
const VERTEX_FLOATS = 8;
const VERTICES = SAIL_COLUMNS * SAIL_ROWS;
/** The cloth laid flat, for its place on the picture: the same for every flag. */
const FLAT = flagFlat();

/** A flag on its pole: where its hoist tops out in the world, metres. */
export interface IsleFlag {
  readonly at: Point;
}

/** Every flag the shown islands fly, one at the top of each flagpole placed on them. */
export function flagsOf(isles: readonly IsleShown[]): IsleFlag[] {
  const pole = MODULE_NAMES.indexOf(POLE);
  return isles.flatMap((isle) =>
    isle.plan.placements.flatMap((placement) => {
      if (placement[0] !== pole) return [];
      const [x, y, z] = placedPoint(HOIST, placement);
      return [{ at: [x + isle.at[0], y + isle.at[1], z] as Point }];
    }),
  );
}

/** The bearing the wind blows toward (east, south m/s) in the cloth's degrees off x, toward y. */
export const windDeg = (wind: readonly [number, number]): number => (Math.atan2(wind[1], wind[0]) * 180) / Math.PI;

export const FLAG_WGSL = /* wgsl */ `
${SKY_WGSL}
struct Frame { from_eye: mat4x4f };
@group(0) @binding(0) var<uniform> frame: Frame;
@group(0) @binding(1) var picture: texture_2d<f32>;
@group(0) @binding(2) var picture_sampler: sampler;
struct Out {
  @builtin(position) clip: vec4f,
  @location(0) from_eye: vec3f,
  @location(1) normal: vec3f,
  @location(2) uv: vec2f,
};
@vertex fn flag_vertex(@location(0) position: vec3f, @location(1) normal: vec3f, @location(2) uv: vec2f) -> Out {
  var out: Out;
  out.clip = frame.from_eye * vec4f(position, 1.0);
  out.from_eye = position;
  out.normal = normal;
  out.uv = uv;
  return out;
}
// Lit as the islands' modules are, either face: the light on the side the eye sees.
@fragment fn flag_fragment(in: Out, @builtin(front_facing) front: bool) -> @location(0) vec4f {
  let normal = select(-1.0, 1.0, front) * normalize(in.normal);
  let colour = textureSample(picture, picture_sampler, in.uv).rgb;
  let light = sky_ambient(normal) + sky_direct(normal, sky_dapple(in.from_eye)) + sky_lamps(in.from_eye, normal);
  return vec4f(colour * light, 1.0);
}
`;

/** The least height a far flag is drawn on screen, a share of the picture's height (about 9 pixels of 720), as a far
 *  spark never shrinks under its pixels: a real 2.4 m cloth is a pixel at 6 km, and the Tithe's flag must read
 *  there. */
export const FLAG_LEAST_SCREEN = 0.0125;
/** How deep the cloth hangs, metres (`flagGrid`: two thirds of its fly). */
const FLAG_DEPTH_M = (FLAG_LENGTH_M * 0.1 * 2) / 3;

/** How many times its own size a flag hoisted at `hoist` is drawn in the view `fromEye` (from the eye at `eye`, column
 *  by column), so it stands at least `FLAG_LEAST_SCREEN` of the picture tall: 1 once near enough to stand so of
 *  itself. */
export function flagGrowth(fromEye: Float32Array, hoist: Point, eye: Point): number {
  const screenY = ([x, y, z]: Point) => {
    const clipY = (fromEye[1] ?? 0) * x + (fromEye[5] ?? 0) * y + (fromEye[9] ?? 0) * z + (fromEye[13] ?? 0);
    const clipW = (fromEye[3] ?? 0) * x + (fromEye[7] ?? 0) * y + (fromEye[11] ?? 0) * z + (fromEye[15] ?? 0);
    return clipY / Math.max(clipW, 1e-6);
  };
  const top: Point = [hoist[0] - eye[0], hoist[1] - eye[1], hoist[2] - eye[2]];
  const tall = Math.abs(screenY(top) - screenY([top[0], top[1], top[2] - FLAG_DEPTH_M])) / 2;
  return tall > 0 ? Math.max(1, FLAG_LEAST_SCREEN / tall) : 1;
}

/** Grows a flag's grid `growth` times about the point `about`, its wave kept as it is drawn. */
export function grown(grid: Float32Array, about: Point, growth: number): void {
  if (growth === 1) return;
  for (let point = 0; point < grid.length; point += 3)
    for (let axis = 0; axis < 3; axis++)
      grid[point + axis] = (about[axis] ?? 0) + ((grid[point + axis] ?? 0) - (about[axis] ?? 0)) * growth;
}

/** The cloth's triangles, two a cell of its grid. */
function clothIndices(): Uint32Array {
  const indices: number[] = [];
  for (let row = 0; row < SAIL_ROWS - 1; row++)
    for (let column = 0; column < SAIL_COLUMNS - 1; column++) {
      const corner = row * SAIL_COLUMNS + column;
      indices.push(
        corner,
        corner + 1,
        corner + SAIL_COLUMNS,
        corner + 1,
        corner + SAIL_COLUMNS + 1,
        corner + SAIL_COLUMNS,
      );
    }
  return Uint32Array.from(indices);
}

/** One flag's vertices from its grid (`flagGrid`) into `into` at `first`: each point from the eye, its normal across
 *  its neighbours, and its place on the picture. */
export function clothVertices(grid: Float32Array, eye: Point, into: Float32Array, first: number): void {
  const flat = FLAT;
  const gridAt = (column: number, row: number, axis: number) =>
    grid[
      (Math.min(SAIL_ROWS - 1, Math.max(0, row)) * SAIL_COLUMNS + Math.min(SAIL_COLUMNS - 1, Math.max(0, column))) * 3 +
        axis
    ] ?? 0;
  for (let row = 0; row < SAIL_ROWS; row++)
    for (let column = 0; column < SAIL_COLUMNS; column++) {
      const along = [0, 1, 2].map((axis) => gridAt(column + 1, row, axis) - gridAt(column - 1, row, axis));
      const up = [0, 1, 2].map((axis) => gridAt(column, row + 1, axis) - gridAt(column, row - 1, axis));
      const normal = [
        (along[1] ?? 0) * (up[2] ?? 0) - (along[2] ?? 0) * (up[1] ?? 0),
        (along[2] ?? 0) * (up[0] ?? 0) - (along[0] ?? 0) * (up[2] ?? 0),
        (along[0] ?? 0) * (up[1] ?? 0) - (along[1] ?? 0) * (up[0] ?? 0),
      ];
      const length = Math.hypot(...normal) || 1;
      const point = row * SAIL_COLUMNS + column;
      const vertex = first + point * VERTEX_FLOATS;
      into[vertex] = gridAt(column, row, 0) - eye[0];
      into[vertex + 1] = gridAt(column, row, 1) - eye[1];
      into[vertex + 2] = gridAt(column, row, 2) - eye[2];
      into.set(
        normal.map((value) => value / length),
        vertex + 3,
      );
      into[vertex + 6] = (flat[point * 3] ?? 0) / FLAG_PICTURE_M;
      into[vertex + 7] = 1 - (flat[point * 3 + 2] ?? 0) / FLAG_PICTURE_M;
    }
}

/** The islands' flags on the GPU. */
export class IsleFlags {
  private readonly device: GPUDevice;
  private readonly pipeline: GPURenderPipeline;
  private readonly group: GPUBindGroup;
  private readonly frame: GPUBuffer;
  private readonly indices: GPUBuffer;
  private readonly indexCount: number;
  private vertices: GPUBuffer | null = null;
  private values = new Float32Array(0);
  private flags: readonly IsleFlag[] = [];

  constructor(gpu: Gpu) {
    const { device } = gpu;
    this.device = device;
    const module = device.createShaderModule({ code: FLAG_WGSL });
    const layout = device.createBindGroupLayout({
      entries: [
        { binding: 0, visibility: SHADER_STAGE.vertex, buffer: {} },
        { binding: 1, visibility: SHADER_STAGE.fragment, texture: {} },
        { binding: 2, visibility: SHADER_STAGE.fragment, sampler: {} },
      ],
    });
    const sky = skyUniformFor(device);
    this.pipeline = device.createRenderPipeline({
      layout: device.createPipelineLayout({ bindGroupLayouts: [layout, sky.empty, sky.empty, sky.layout] }),
      vertex: {
        module,
        entryPoint: 'flag_vertex',
        buffers: [
          {
            arrayStride: VERTEX_FLOATS * 4,
            attributes: [
              { shaderLocation: 0, offset: 0, format: 'float32x3' },
              { shaderLocation: 1, offset: 12, format: 'float32x3' },
              { shaderLocation: 2, offset: 24, format: 'float32x2' },
            ],
          },
        ],
      },
      fragment: { module, entryPoint: 'flag_fragment', targets: [{ format: gpu.format }] },
      primitive: { topology: 'triangle-list', cullMode: 'none' },
      depthStencil: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'greater' },
      multisample: { count: SAMPLES },
    });
    this.frame = device.createBuffer({ size: 64, usage: BUFFER_USAGE.uniform | BUFFER_USAGE.copyDestination });
    const indices = clothIndices();
    this.indexCount = indices.length;
    this.indices = device.createBuffer({
      size: indices.byteLength,
      usage: BUFFER_USAGE.index | BUFFER_USAGE.copyDestination,
    });
    device.queue.writeBuffer(this.indices, 0, indices);
    this.group = device.createBindGroup({
      layout,
      entries: [
        { binding: 0, resource: { buffer: this.frame } },
        { binding: 1, resource: this.picture().createView() },
        { binding: 2, resource: device.createSampler({ minFilter: 'linear', mipmapFilter: 'linear' }) },
      ],
    });
  }

  /** The Grey Tithe's side's flag, with every level. */
  private picture(): GPUTexture {
    const side = SHIP_PICTURE_TEXELS;
    const flag = flagPictures()[SHIP_SIDES.indexOf('tithe')];
    const texture = this.device.createTexture({
      size: [side, side],
      format: 'rgba8unorm',
      mipLevelCount: Math.log2(side) + 1,
      usage: TEXTURE_USAGE.textureBinding | TEXTURE_USAGE.copyDestination,
    });
    if (flag)
      levelsOf(flag.rgba, side).forEach((level, mipLevel) => {
        const width = side >> mipLevel;
        this.device.queue.writeTexture({ texture, mipLevel }, level, { bytesPerRow: width * 4 }, [width, width, 1]);
      });
    return texture;
  }

  /** Flies these flags, and no others. */
  show(flags: readonly IsleFlag[]): void {
    this.flags = flags;
  }

  /** Lays each flag within reach of `eye` as the sky's wind blows it at `time`, and draws them into `pass`. */
  drawInto(pass: GPURenderPassEncoder, fromEye: Float32Array, eye: Point, time: number): void {
    const wind = SKY_NOW.current.look.wind;
    const near = this.flags.filter((flag) => Math.hypot(flag.at[0] - eye[0], flag.at[1] - eye[1]) < FLAG_FARTHEST_M);
    if (near.length === 0) return;
    const floats = near.length * VERTICES * VERTEX_FLOATS;
    if (this.values.length < floats) {
      this.values = new Float32Array(floats);
      this.vertices?.destroy();
      this.vertices = this.device.createBuffer({
        size: floats * 4,
        usage: BUFFER_USAGE.vertex | BUFFER_USAGE.copyDestination,
      });
    }
    const offDeg = windDeg(wind);
    near.forEach((flag, index) => {
      const grid = flagGrid(flag.at, FLAG_LENGTH_M, offDeg, time);
      // Grown up from the cloth's foot at the pole, so a far flag stands over its island and never sinks into the hill.
      const foot: Point = [flag.at[0], flag.at[1], flag.at[2] - FLAG_DEPTH_M];
      grown(grid, foot, flagGrowth(fromEye, flag.at, eye));
      clothVertices(grid, eye, this.values, index * VERTICES * VERTEX_FLOATS);
    });
    if (!this.vertices) return;
    this.device.queue.writeBuffer(this.frame, 0, fromEye.subarray(0, 16));
    this.device.queue.writeBuffer(this.vertices, 0, this.values, 0, floats);
    pass.setPipeline(this.pipeline);
    skyUniformFor(this.device).bindShared(pass, [1, 2]);
    pass.setBindGroup(0, this.group);
    pass.setVertexBuffer(0, this.vertices);
    pass.setIndexBuffer(this.indices, 'uint32');
    for (let flag = 0; flag < near.length; flag++) pass.drawIndexed(this.indexCount, 1, 0, flag * VERTICES);
  }

  destroy(): void {
    this.vertices?.destroy();
    this.indices.destroy();
    this.frame.destroy();
  }
}
