// A reel's plates on the GPU: each plate drawn once by its drawer into its three layers (the far at half the size, as
// it is soft and moves least), at the view's shape and `OVERSCAN` past it, off the page's thread (plateWorker.ts) and
// only a little ahead of when it shows: the first two while the black's "loading" stands, each later one as the plate
// two before it goes up. Sent to the device as they are needed, two plates at a time (the one shown and the one
// bleeding into it), each picture let go once sent; and composited over the finished picture through the scene's
// `after` hook in one pass (plateShader.ts).
import { BUFFER_USAGE, type Gpu, SHADER_STAGE, TEXTURE_USAGE } from '../../gpu.ts';
import { PICTURES, type PlateLife } from './pictures/pictures.ts';
import { BOIL_STEPS_A_SECOND, PLATE_WGSL } from './plateShader.ts';
import type { PlateDone, PlateJob } from './plateWorker.ts';
import { type Framing, framingAt, OVERSCAN, type Reel, type ReelMoment, viewRect } from './reel.ts';

/** The longest side a plate is drawn at, pixels: past it a plate costs memory and drawing time and shows no more. */
export const LONGEST_PLATE_PX = 2048;
/** How far each layer moves as the view pans and zooms, against the middle's: the far less, the near more. */
export const DEPTH = { far: 0.55, middle: 1, near: 1.45 } as const;
const LAYERS = ['far', 'middle', 'near'] as const;
const UNIFORM_FLOATS = 8 + 2 * 40;
/** How many plates past the last one sent to the device are drawn ahead of it. */
const AHEAD = 2;
/** The longest a plate may take to draw before it is taken as lost. */
const PAINT_MOST_MS = 30_000;

/** A reel's plates as they are drawn. */
export interface PlateSource {
  /** Every plate's shape, width over height. */
  readonly shape: number;
  /** Resolves once the first plates are drawn, so the reel may rise; rejects if one of them cannot be. */
  readonly ready: Promise<void>;
  /** Whether a plate could not be drawn. */
  readonly failed: boolean;
  /** Whether plate `index` has been drawn (and perhaps taken already); asking lets go of the plates before the one
   *  before it and asks for the one after it. */
  has(index: number): boolean;
  /** Plate `index`'s three layers once drawn, handed over for the taker to let go; null until then. Taking a plate
   *  asks for the ones after it. */
  take(index: number): ImageBitmap[] | null;
  /** Stops drawing and lets go of every picture drawn and not taken. */
  close(): void;
}

/** What draws one plate at a time: a worker, or a test's own. */
export interface PlatePainter {
  paint(job: PlateJob): Promise<ImageBitmap[]>;
  close(): void;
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

/** The plates of `reel` for a view `width` by `height`, drawn in order by `painter` a little ahead of being taken. */
export function drawPlates(
  reel: Reel,
  width: number,
  height: number,
  painter: () => PlatePainter = workerPainter,
): PlateSource {
  return new DrawnPlates(reel, plateSize(width, height), painter);
}

/** Paints on a worker of its own, one plate at a time. */
function workerPainter(): PlatePainter {
  const worker = new Worker(new URL('./plateWorker.ts', import.meta.url), { type: 'module' });
  let waiting: { resolve: (layers: ImageBitmap[]) => void; reject: (error: Error) => void } | null = null;
  const answer = (done: PlateDone) => {
    const asked = waiting;
    waiting = null;
    if ('layers' in done) asked?.resolve(done.layers);
    else asked?.reject(new Error(done.error));
  };
  worker.addEventListener('message', (event: MessageEvent<PlateDone>) => answer(event.data));
  worker.addEventListener('messageerror', () => answer({ error: 'a plate could not be sent back' }));
  worker.addEventListener('error', (event) => {
    event.preventDefault();
    answer({ error: event.message || 'the plates worker failed' });
  });
  return {
    // A plate never answered (a worker lost without an error) fails after PAINT_MOST_MS, so no reel waits forever.
    paint: (job) =>
      new Promise((resolve, reject) => {
        const timer = setTimeout(() => answer({ error: 'a plate took too long to draw' }), PAINT_MOST_MS);
        waiting = {
          resolve: (layers) => (clearTimeout(timer), resolve(layers)),
          reject: (error) => (clearTimeout(timer), reject(error)),
        };
        worker.postMessage(job);
      }),
    close: () => worker.terminate(),
  };
}

class DrawnPlates implements PlateSource {
  readonly shape: number;
  readonly ready: Promise<void>;
  failed = false;
  private readonly reel: Reel;
  private readonly size: [number, number];
  private readonly made: () => PlatePainter;
  private painter: PlatePainter | null = null;
  /** Drawn and not yet taken, by index; the next to draw; the last that may be drawn now; whether one is drawing. */
  private readonly held = new Map<number, ImageBitmap[]>();
  private next = 0;
  private upTo = AHEAD - 1;
  private busy = false;
  private closed = false;
  private settle: { resolve: () => void; reject: (error: unknown) => void } | null = null;

  constructor(reel: Reel, size: [number, number], painter: () => PlatePainter) {
    [this.reel, this.size, this.made] = [reel, size, painter];
    this.shape = size[0] / size[1];
    this.ready = new Promise((resolve, reject) => (this.settle = { resolve, reject }));
    // A failure after the reel rose is read from `failed`; the rejection is for whoever waits on `ready`.
    this.ready.catch(() => undefined);
    this.draw();
  }

  private draw(): void {
    const plate = this.reel.plates[this.next];
    if (this.busy || this.closed || this.failed || !plate || this.next > this.upTo) return;
    const index = this.next;
    this.busy = true;
    try {
      this.painter ??= this.made();
      this.painter.paint({ picture: plate.picture, seed: plate.seed, wide: this.size[0], tall: this.size[1] }).then(
        (layers) => this.drawn(index, layers),
        (error: unknown) => this.fail(error),
      );
    } catch (error) {
      this.fail(error);
    }
  }

  private drawn(index: number, layers: ImageBitmap[]): void {
    this.busy = false;
    // Ended while it was drawn: let go unshown.
    if (this.closed) return layers.forEach((layer) => layer.close());
    this.held.set(index, layers);
    this.next = index + 1;
    if (this.next >= Math.min(AHEAD, this.reel.plates.length)) this.settle?.resolve();
    this.draw();
  }

  private fail(error: unknown): void {
    this.busy = false;
    this.failed = true;
    this.settle?.reject(error);
    this.close();
  }

  has(index: number): boolean {
    // Asked by the reel as it comes to a plate: those before the one it bleeds out of are past and let go if never
    // taken, and the next is drawn, so the drawing keeps up with the reel whether or not each plate went to the device.
    for (const [passed, layers] of this.held)
      if (passed < index - 1) {
        layers.forEach((layer) => layer.close());
        this.held.delete(passed);
      }
    this.upTo = Math.max(this.upTo, index + AHEAD - 1);
    this.draw();
    return index < this.next;
  }

  take(index: number): ImageBitmap[] | null {
    const layers = this.held.get(index) ?? null;
    if (!layers) return null;
    this.held.delete(index);
    this.upTo = Math.max(this.upTo, index + AHEAD);
    this.draw();
    return layers;
  }

  close(): void {
    this.closed = true;
    this.painter?.close();
    this.painter = null;
    for (const layers of this.held.values()) layers.forEach((layer) => layer.close());
    this.held.clear();
  }
}

/** A plate's life as the pass reads it: water, fog, specks, their colour, light, its colour, reds. */
function lifeFloats(life: PlateLife | undefined, shape: number): number[] {
  const { water, fog, specks, light, reds } = life ?? {};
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
  /** The bind group for each pair of slots (shown, bleeding in), kept until either slot is sent a new plate. */
  private readonly groups = new Map<string, GPUBindGroup>();
  private readonly reel: Reel;
  private readonly plates: PlateSource;
  private readonly seed: number;

  constructor(gpu: Gpu, reel: Reel, plates: PlateSource) {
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

  /** The slot holding plate `index`'s layers, sent to the device into the slot not holding `keep` (if any) if they are
   *  not there yet and are drawn; its pictures are let go once sent. */
  private slotOf(index: number, keep: number | null): number | null {
    const held = this.slots.findIndex((slot) => slot.plate === index);
    if (held >= 0) return held;
    // The slot holding the plate furthest behind, as plates are only ever shown forward.
    let free: { slot: { plate: number; textures: GPUTexture[] }; place: number } | undefined;
    for (const [place, slot] of this.slots.entries())
      if ((keep === null || slot.plate !== keep) && (!free || slot.plate < free.slot.plate)) free = { slot, place };
    const layers = free ? this.plates.take(index) : null;
    if (!free || !layers) return null;
    const { device } = this.gpu;
    free.slot.textures.forEach((texture) => texture.destroy());
    free.slot.textures = layers.map((picture) => {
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
    free.slot.plate = index;
    this.groups.clear();
    return free.place;
  }

  /** The bind group over the uniforms, the slots `current` and `next`'s layers, and the sampler. */
  private groupOf(current: number, next: number): GPUBindGroup {
    const key = `${current}:${next}`;
    const kept = this.groups.get(key);
    if (kept) return kept;
    const textures = [...(this.slots[current]?.textures ?? []), ...(this.slots[next]?.textures ?? [])];
    const group = this.gpu.device.createBindGroup({
      layout: this.layout,
      entries: [
        { binding: 0, resource: { buffer: this.uniforms } },
        ...textures.map((texture, place) => ({ binding: place + 1, resource: texture.createView() })),
        { binding: 7, resource: this.sampler },
      ],
    });
    this.groups.set(key, group);
    return group;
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
    const current = this.slotOf(moment.plate, moment.next);
    // Between bleeds the plate after is sent ahead, so no bleed waits on the device.
    const next = moment.next === null ? current : this.slotOf(moment.next, moment.plate);
    if (moment.next === null && moment.plate + 1 < this.reel.plates.length) this.slotOf(moment.plate + 1, moment.plate);
    if (current === null || next === null) return;
    const viewShape = size.width / Math.max(1, size.height);
    const { shape } = this.plates;
    const side = (index: number, pan: number) => {
      const plate = this.reel.plates[index];
      if (!plate) return new Array<number>(40).fill(0);
      const framing = framingAt(plate, pan);
      const rects = LAYERS.flatMap((layer) =>
        viewRect(framingAtDepth(framing, DEPTH[layer]), OVERSCAN, shape, viewShape),
      );
      return [...rects, ...lifeFloats(PICTURES[plate.picture]?.life, shape)];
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
    this.gpu.device.queue.writeBuffer(this.uniforms, 0, values);
    const pass = encoder.beginRenderPass({ colorAttachments: [{ view, loadOp: 'load', storeOp: 'store' }] });
    pass.setPipeline(this.pipeline);
    pass.setBindGroup(0, this.groupOf(current, next));
    pass.draw(3);
    pass.end();
  }

  /** Lets go of everything it holds, on the device and off it. */
  destroy(): void {
    for (const slot of this.slots) slot.textures.forEach((texture) => texture.destroy());
    this.plates.close();
    this.uniforms.destroy();
  }
}
