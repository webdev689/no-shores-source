// A reel's plates on the GPU: each plate drawn once by its drawer into a canvas of its own at the view's shape and
// `OVERSCAN` past it (the black's "loading" stands while they are drawn), then sent to the device as it is needed, two
// at a time (the plate shown and the one bleeding into it), and composited over the finished picture through the
// scene's `after` hook in one pass (plateShader.ts).
import { BUFFER_USAGE, type Gpu, SHADER_STAGE, TEXTURE_USAGE } from '../../gpu.ts';
import { BOIL_STEPS_A_SECOND, PLATE_WGSL } from './plateShader.ts';
import { PICTURES } from './pictures/pictures.ts';
import { framingAt, OVERSCAN, type Reel, type ReelMoment, viewRect } from './reel.ts';

/** The longest side a plate is drawn at, pixels: past it a plate costs memory and drawing time and shows no more. */
export const LONGEST_PLATE_PX = 2304;
const UNIFORM_BYTES = 64;

/** A plate drawn: its canvas, and its shape, width over height. */
interface Drawn {
  readonly canvas: OffscreenCanvas;
  readonly shape: number;
}

/** The size a plate is drawn at for a view `width` by `height`. */
export function plateSize(width: number, height: number): [number, number] {
  const scale = Math.min(OVERSCAN, LONGEST_PLATE_PX / Math.max(1, width, height));
  return [Math.max(2, Math.round(width * scale)), Math.max(2, Math.round(height * scale))];
}

/** Draws every plate of `reel` for a view `width` by `height`, one at a time, letting the page breathe between. */
export async function drawPlates(reel: Reel, width: number, height: number): Promise<Drawn[]> {
  const [wide, tall] = plateSize(width, height);
  const drawn: Drawn[] = [];
  for (const plate of reel.plates) {
    const canvas = new OffscreenCanvas(wide, tall);
    const context = canvas.getContext('2d');
    const drawer = PICTURES[plate.picture];
    if (!context || !drawer) throw new Error(`no drawing for "${plate.picture}"`);
    drawer(context, wide, tall, plate.seed);
    drawn.push({ canvas, shape: wide / tall });
    await new Promise((wake) => setTimeout(wake, 0));
  }
  return drawn;
}

export class PlateView {
  private readonly gpu: Gpu;
  private readonly pipeline: GPURenderPipeline;
  private readonly layout: GPUBindGroupLayout;
  private readonly uniforms: GPUBuffer;
  private readonly sampler: GPUSampler;
  /** The two plates on the device: which plate each slot holds, and its texture. */
  private readonly slots: { plate: number; texture: GPUTexture | null }[] = [
    { plate: -1, texture: null },
    { plate: -1, texture: null },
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
        { binding: 1, visibility: SHADER_STAGE.fragment, texture: {} },
        { binding: 2, visibility: SHADER_STAGE.fragment, texture: {} },
        { binding: 3, visibility: SHADER_STAGE.fragment, sampler: {} },
      ],
    });
    this.pipeline = device.createRenderPipeline({
      layout: device.createPipelineLayout({ bindGroupLayouts: [this.layout] }),
      vertex: { module, entryPoint: 'plate_vertex' },
      fragment: { module, entryPoint: 'plate_fragment', targets: [{ format: gpu.format }] },
    });
    this.uniforms = device.createBuffer({
      size: UNIFORM_BYTES,
      usage: BUFFER_USAGE.uniform | BUFFER_USAGE.copyDestination,
    });
    this.sampler = device.createSampler({ magFilter: 'linear', minFilter: 'linear' });
  }

  /** The texture holding plate `index`, sent to the device into the slot not holding `keep` if it is not there yet. */
  private textureOf(index: number, keep: number): GPUTexture | null {
    const held = this.slots.find((slot) => slot.plate === index);
    if (held?.texture) return held.texture;
    const drawn = this.plates[index];
    const slot = this.slots.find((each) => each.plate !== keep);
    if (!drawn || !slot) return null;
    const { device } = this.gpu;
    const { width, height } = drawn.canvas;
    if (!slot.texture || slot.texture.width !== width || slot.texture.height !== height) {
      slot.texture?.destroy();
      slot.texture = device.createTexture({
        size: [width, height],
        format: 'rgba8unorm',
        usage: TEXTURE_USAGE.textureBinding | TEXTURE_USAGE.copyDestination | TEXTURE_USAGE.renderAttachment,
      });
    }
    device.queue.copyExternalImageToTexture({ source: drawn.canvas }, { texture: slot.texture }, [width, height]);
    slot.plate = index;
    return slot.texture;
  }

  /** Draws the reel's `moment` over `view`, a picture `width` by `height`, `seconds` into the reel; the drawing boils
   *  unless `still`. */
  draw(
    encoder: GPUCommandEncoder,
    view: GPUTextureView,
    size: { width: number; height: number },
    moment: ReelMoment,
    seconds: number,
    still: boolean,
  ) {
    const current = this.textureOf(moment.plate, moment.next ?? -1);
    // Between bleeds the plate after is sent ahead, so no bleed waits on the device.
    const next = moment.next === null ? current : this.textureOf(moment.next, moment.plate);
    if (moment.next === null && moment.plate + 1 < this.plates.length) this.textureOf(moment.plate + 1, moment.plate);
    if (!current || !next) return;
    const viewShape = size.width / Math.max(1, size.height);
    const rectOf = (index: number, pan: number) => {
      const plate = this.reel.plates[index];
      const drawn = this.plates[index];
      return plate && drawn ? viewRect(framingAt(plate, pan), OVERSCAN, drawn.shape, viewShape) : [0, 0, 1, 1];
    };
    const values = new Float32Array([
      ...rectOf(moment.plate, moment.pan),
      ...rectOf(moment.next ?? moment.plate, moment.nextPan),
      size.width,
      size.height,
      Math.floor(seconds * BOIL_STEPS_A_SECOND),
      moment.bleed,
      moment.black,
      still ? 0 : 1,
      this.seed,
      0,
    ]);
    const { device } = this.gpu;
    device.queue.writeBuffer(this.uniforms, 0, values);
    const group = device.createBindGroup({
      layout: this.layout,
      entries: [
        { binding: 0, resource: { buffer: this.uniforms } },
        { binding: 1, resource: current.createView() },
        { binding: 2, resource: next.createView() },
        { binding: 3, resource: this.sampler },
      ],
    });
    const pass = encoder.beginRenderPass({ colorAttachments: [{ view, loadOp: 'load', storeOp: 'store' }] });
    pass.setPipeline(this.pipeline);
    pass.setBindGroup(0, group);
    pass.draw(3);
    pass.end();
  }

  /** Lets go of everything it holds on the device. */
  destroy(): void {
    for (const slot of this.slots) slot.texture?.destroy();
    this.uniforms.destroy();
  }
}
