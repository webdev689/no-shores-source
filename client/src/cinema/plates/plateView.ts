// A reel's plates on the GPU: each plate drawn once by its drawer into its three layers (the far at half the size, as
// it is soft and moves least), at the view's shape and `OVERSCAN` past it while the black's "loading" stands, kept as
// pictures; sent to the device as they are needed, two plates at a time (the one shown and the one bleeding into it),
// each let go once sent; and composited over the finished picture through the scene's `after` hook in one pass
// (plateShader.ts).
import { BUFFER_USAGE, type Gpu, SHADER_STAGE, TEXTURE_USAGE } from '../../gpu.ts';
import { PICTURES, type PlateLife } from './pictures/pictures.ts';
import { BOIL_STEPS_A_SECOND, PLATE_WGSL } from './plateShader.ts';
import { type Framing, framingAt, OVERSCAN, type Reel, type ReelMoment, viewRect } from './reel.ts';

/** The longest side a plate is drawn at, pixels: past it a plate costs memory and drawing time and shows no more. */
export const LONGEST_PLATE_PX = 2048;
/** How far each layer moves as the view pans and zooms, against the middle's: the far less, the near more. */
export const DEPTH = { far: 0.55, middle: 1, near: 1.45 } as const;
const LAYERS = ['far', 'middle', 'near'] as const;
/** How much smaller the far layer is drawn than the plate. */
const FAR_SCALE = 0.5;
const UNIFORM_FLOATS = 8 + 2 * 40;

/** A plate drawn: its three layers' pictures (let go once sent to the device), and its shape, width over height. */
export interface Drawn {
  layers: readonly ImageBitmap[] | null;
  readonly shape: number;
}

/** The size a plate is drawn at for a view `width` by `height`. */
export function plateSize(width: number, height: number): [number, number] {
  const scale = Math.min(OVERSCAN, LONGEST_PLATE_PX / Math.max(1, width, height));
  return [Math.max(2, Math.round(width * scale)), Math.max(2, Math.round(height * scale))];
}

/** `framing` as a layer `depth` deep sees it: its pan and its zoom from the plate's middle and whole, times `depth`. */
export const framingAtDepth = (framing: Framing, depth: number): Framing => [
  0.5 + (framing[0] - 0.5) * depth,
  0.5 + (framing[1] - 0.5) * depth,
  1 + (framing[2] - 1) * depth,
];

/** Draws every plate of `reel` for a view `width` by `height`, one at a time, letting the page breathe between. */
export async function drawPlates(reel: Reel, width: number, height: number): Promise<Drawn[]> {
  const [wide, tall] = plateSize(width, height);
  const drawn: Drawn[] = [];
  try {
    for (const plate of reel.plates) {
      const canvases = LAYERS.map((layer) =>
        layer === 'far'
          ? new OffscreenCanvas(Math.round(wide * FAR_SCALE), Math.round(tall * FAR_SCALE))
          : new OffscreenCanvas(wide, tall),
      );
      const [far, middle, near] = canvases.map((canvas) => canvas.getContext('2d'));
      const picture = PICTURES[plate.picture];
      if (!far || !middle || !near || !picture) throw new Error(`no drawing for "${plate.picture}"`);
      // The far drawn at the plate's own measures, onto its smaller canvas.
      far.scale(FAR_SCALE, FAR_SCALE);
      picture.draw({ far, middle, near }, wide, tall, plate.seed);
      drawn.push({ layers: canvases.map((canvas) => canvas.transferToImageBitmap()), shape: wide / tall });
      await new Promise((wake) => setTimeout(wake, 0));
    }
  } catch (error) {
    // What was drawn before the failure is let go with it.
    drawn.forEach((plate) => plate.layers?.forEach((layer) => layer.close()));
    throw error;
  }
  return drawn;
}

/** A plate's life as the pass reads it: water, fog, specks, their colour, light, its colour, reds. */
function lifeFloats(life: PlateLife | undefined, shape: number): number[] {
  const { water, fog, specks, light, reds } = life ?? { sound: {} };
  return [
    ...(water ?? [2, 2, 2, 2]),
    ...(fog ?? [0, 1, 0]),
    0,
    ...(specks?.within ?? [0, 0, 0, 0]),
    ...(specks ? specks.colour.map((channel) => channel / 255) : [0, 0, 0]),
    specks?.rise ?? 0,
    ...(light ? [...light.at, light.reach, light.strength] : [0, 0, 1, 0]),
    ...(light ? light.colour.map((channel) => channel / 255) : [0, 0, 0]),
    0,
    reds === 'flicker' ? 1 : 0,
    reds === 'pulse' ? 1 : 0,
    shape,
    0,
  ];
}

export class PlateView {
  private readonly gpu: Gpu;
  private readonly pipeline: GPURenderPipeline;
  private readonly layout: GPUBindGroupLayout;
  private readonly uniforms: GPUBuffer;
  private readonly sampler: GPUSampler;
  /** The two plates on the device: which plate each slot holds, and its layers' textures. */
  private readonly slots: { plate: number; textures: GPUTexture[] }[] = [
    { plate: -1, textures: [] },
    { plate: -1, textures: [] },
  ];
  private readonly reel: Reel;
  private readonly plates: readonly Drawn[];
  private readonly seed: number;

  constructor(gpu: Gpu, reel: Reel, plates: readonly Drawn[]) {
    this.gpu = gpu;
    this.reel = reel;
    this.plates = plates;
    this.seed = (reel.plates[0]?.seed ?? 0) % 97;
    const { device } = gpu;
    const module = device.createShaderModule({ code: PLATE_WGSL });
    this.layout = device.createBindGroupLayout({
      entries: [
        { binding: 0, visibility: SHADER_STAGE.fragment, buffer: {} },
        ...[1, 2, 3, 4, 5, 6].map((binding) => ({ binding, visibility: SHADER_STAGE.fragment, texture: {} })),
        { binding: 7, visibility: SHADER_STAGE.fragment, sampler: {} },
      ],
    });
    this.pipeline = device.createRenderPipeline({
      layout: device.createPipelineLayout({ bindGroupLayouts: [this.layout] }),
      vertex: { module, entryPoint: 'plate_vertex' },
      fragment: { module, entryPoint: 'plate_fragment', targets: [{ format: gpu.format }] },
    });
    this.uniforms = device.createBuffer({
      size: UNIFORM_FLOATS * 4,
      usage: BUFFER_USAGE.uniform | BUFFER_USAGE.copyDestination,
    });
    this.sampler = device.createSampler({ magFilter: 'linear', minFilter: 'linear' });
  }

  /** The textures holding plate `index`'s layers, sent to the device into the slot not holding `keep` (if any) if they
   *  are not there yet; its pictures are let go once sent. */
  private texturesOf(index: number, keep: number | null): GPUTexture[] | null {
    const held = this.slots.find((slot) => slot.plate === index);
    if (held) return held.textures;
    const drawn = this.plates[index];
    // The slot holding the plate furthest behind, as plates are only ever shown forward.
    const slot = this.slots
      .filter((each) => keep === null || each.plate !== keep)
      .reduce<(typeof this.slots)[number] | undefined>(
        (oldest, each) => (!oldest || each.plate < oldest.plate ? each : oldest),
        undefined,
      );
    if (!drawn?.layers || !slot) return null;
    const { device } = this.gpu;
    slot.textures.forEach((texture) => texture.destroy());
    slot.textures = drawn.layers.map((picture) => {
      const texture = device.createTexture({
        size: [picture.width, picture.height],
        format: 'rgba8unorm',
        usage: TEXTURE_USAGE.textureBinding | TEXTURE_USAGE.copyDestination | TEXTURE_USAGE.renderAttachment,
      });
      device.queue.copyExternalImageToTexture({ source: picture }, { texture, premultipliedAlpha: true }, [
        picture.width,
        picture.height,
      ]);
      picture.close();
      return texture;
    });
    drawn.layers = null;
    slot.plate = index;
    return slot.textures;
  }

  /** Draws the reel's `moment` over `view`, a picture `width` by `height`, `seconds` into the reel; the drawing boils
   *  and its plates live unless `still`. */
  draw(
    encoder: GPUCommandEncoder,
    view: GPUTextureView,
    size: { width: number; height: number },
    moment: ReelMoment,
    seconds: number,
    still: boolean,
  ) {
    const current = this.texturesOf(moment.plate, moment.next);
    // Between bleeds the plate after is sent ahead, so no bleed waits on the device.
    const next = moment.next === null ? current : this.texturesOf(moment.next, moment.plate);
    if (moment.next === null && moment.plate + 1 < this.plates.length) this.texturesOf(moment.plate + 1, moment.plate);
    if (!current || !next) return;
    const viewShape = size.width / Math.max(1, size.height);
    const side = (index: number, pan: number) => {
      const plate = this.reel.plates[index];
      const drawn = this.plates[index];
      if (!plate || !drawn) return new Array<number>(40).fill(0);
      const framing = framingAt(plate, pan);
      const rects = LAYERS.flatMap((layer) =>
        viewRect(framingAtDepth(framing, DEPTH[layer]), OVERSCAN, drawn.shape, viewShape),
      );
      return [...rects, ...lifeFloats(PICTURES[plate.picture]?.life, drawn.shape)];
    };
    const values = new Float32Array([
      size.width,
      size.height,
      Math.floor(seconds * BOIL_STEPS_A_SECOND),
      moment.bleed,
      moment.black,
      still ? 0 : 1,
      this.seed,
      still ? 0 : seconds,
      ...side(moment.plate, moment.pan),
      ...side(moment.next ?? moment.plate, moment.next === null ? moment.pan : moment.nextPan),
    ]);
    const { device } = this.gpu;
    device.queue.writeBuffer(this.uniforms, 0, values);
    const group = device.createBindGroup({
      layout: this.layout,
      entries: [
        { binding: 0, resource: { buffer: this.uniforms } },
        ...[...current, ...next].map((texture, place) => ({ binding: place + 1, resource: texture.createView() })),
        { binding: 7, resource: this.sampler },
      ],
    });
    const pass = encoder.beginRenderPass({ colorAttachments: [{ view, loadOp: 'load', storeOp: 'store' }] });
    pass.setPipeline(this.pipeline);
    pass.setBindGroup(0, group);
    pass.draw(3);
    pass.end();
  }

  /** Lets go of everything it holds, on the device and off it. */
  destroy(): void {
    for (const slot of this.slots) slot.textures.forEach((texture) => texture.destroy());
    for (const drawn of this.plates) drawn.layers?.forEach((picture) => picture.close());
    this.uniforms.destroy();
  }
}
