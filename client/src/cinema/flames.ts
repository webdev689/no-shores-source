// Fires that burn, smoke and throw embers. A fire's parts are worked out on the CPU from its seed and the clock once a
// frame of its flicker (flameParts.ts), so a fire looks the same every time it is drawn, then laid over the finished
// picture after the water, its glows under its flames lighting what stands round it.
import { BUFFER_USAGE, type Gpu, SHADER_STAGE } from '../gpu.ts';
import { FLAMES_WGSL, GLOW_GAIN, NOISE_SEEDS, PART, PART_KINDS } from './flamesShader.ts';
import { inverted } from './inverted.ts';
import { beaconGlow, plumePuffs, type Signal, SIGN_READS_M } from './plumes.ts';
import { SKY_NOW } from '../sky/skyDriver.ts';
import { FIRELIGHT, type LampPlace } from '../sky/lamps.ts';
import {
  FIRE_FRAMES_PER_SECOND,
  FIRE_TEXELS_PER_METRE,
  type Fire,
  type FireParts,
  fireFrame,
  fireGlows,
  fireParts,
  type Point,
  roofedOver,
  smokeClearM,
  type Stops,
  type Wind,
} from './flameParts.ts';

/** Floats a part takes: where it stands from the eye and its kind, its shape and lean, its colour and strength. */
const PART_FLOATS = 12;
/** The light at a fire's middle, red and orange: added to what it lights it warms it, and where that already stands
 *  at full red it goes no further than yellow-orange. */
export const GLOW_COLOUR = [0.6, 0.3, 0.03] as const;

/** `colour` (0 to 1 a channel) as a fire's light leaves it, the fire of `strength` and the point `near` of its reach
 *  from its middle: its light added, falling off softly to none at its reach. As `glow_fragment` adds it. */
export function fireLit(colour: readonly number[], strength: number, near: number): number[] {
  const fall = (1 - Math.min(1, Math.max(0, near))) ** 2;
  return colour.map((value, channel) => Math.min(1, value + (GLOW_COLOUR[channel] ?? 0) * strength * GLOW_GAIN * fall));
}
/** The most parts drawn in a frame: forty large fires, some burning along edges, fit well inside it. */
export const MOST_PARTS = 16_384;
const PREMULTIPLIED = { srcFactor: 'one', dstFactor: 'one-minus-src-alpha', operation: 'add' } as const;

/** How far a fire's tongues read, metres a metre of its height, and never nearer than the least: past it, a fire is its
 *  glow alone, flickering with its light. */
export const TONGUES_READ_M = { perSize: 120, least: 12 } as const;
/** How far a fire's light reaches, metres a metre of its height, and never less than the least. */
const LAMP_REACH_M = { perSize: 8, least: 4 } as const;

/** The least height a fire is drawn at, metres: some ten of its texels, enough for its palette to step from the red
 *  rim to its yellow heart, so a candle's reads as a flame and not a red speck. */
export const FIRE_LEAST_M = 0.2;

/** How far a fire's glow reads, metres a metre of its height: past it the glow is under some two pixels across, and the
 *  fire is not drawn at all, the glowing thing it burns in (a lantern's glass, a brazier's coals) left to show it. */
export const GLOW_READS_M = 600;

/** Whether `fire` stands past where its tongues read from `eye`. */
export function farFire(fire: Fire, eye: Point): boolean {
  const reads = Math.max(TONGUES_READ_M.least, TONGUES_READ_M.perSize * fire.sizeM);
  return Math.hypot(fire.at[0] - eye[0], fire.at[1] - eye[1], fire.at[2] - eye[2]) > reads;
}

/** A fire's parts in one frame of its flicker, packed as instances in world metres: what it shows, then its glows. */
interface Packed {
  frame: number;
  readonly far: boolean;
  readonly shown: Float64Array;
  readonly glows: Float64Array;
}
const packedOf = new WeakMap<Fire, Packed>();
/** Each fire's smoke's room downwind, as last measured against its place's solids, in the wind it was measured in. */
const clearedOf = new WeakMap<Fire, { readonly wind: Wind; readonly stops: Stops; readonly clearM: number }>();
/** A change of the wind under this, m/s either way, leaves a fire's room downwind as it was measured. */
const WIND_STEADY = 0.5;

/** How far `fire`'s smoke may drift in `wind` before it meets one of `stops`: measured again only as the wind or the
 *  place's solids change. */
function clearOf(fire: Fire, wind: Wind, stops: Stops): number {
  const known = clearedOf.get(fire);
  const steady =
    known && Math.abs(known.wind[0] - wind[0]) < WIND_STEADY && Math.abs(known.wind[1] - wind[1]) < WIND_STEADY;
  if (known?.stops === stops && steady) return known.clearM;
  const clearM = smokeClearM(fire, wind, stops);
  clearedOf.set(fire, { wind, stops, clearM });
  return clearM;
}

/** Whether each fire stands under a roof, as last measured against its place's solids. */
const roofedOf = new WeakMap<Fire, { readonly stops: Stops; readonly roofed: boolean }>();
const STILL: Wind = [0, 0];

/** Whether `fire` stands under one of `stops` (`roofedOver`): measured again only as the place's solids change. */
function underRoof(fire: Fire, stops: Stops): boolean {
  const known = roofedOf.get(fire);
  if (known?.stops === stops) return known.roofed;
  const roofed = roofedOver(fire, stops);
  roofedOf.set(fire, { stops, roofed });
  return roofed;
}

/** The fire's packed parts at `time`, worked out again only when its frame turns or it comes near or goes `far`; a
 *  change in the wind is taken up then. Far, it is its glows alone. Its tongues go after its smoke, the core one last,
 *  so the brightest flame stands over the rest. Each part carries its kind and a noise seed of its own from the
 *  fire's, so its licks and edges never hang on its slot. */
function packedFire(fire: Fire, time: number, wind: Wind, far: boolean, stops: Stops | null, smoky = true): Packed {
  const frame = fireFrame(fire, time);
  const known = packedOf.get(fire);
  if (known?.frame === frame && known.far === far) return known;
  if (far && !fire.signal) return farPacked(fire, time, frame, known);
  const parts = far
    ? signParts(fire, time)
    : fireParts(fire, time, wind, stops ? clearOf(fire, wind, stops) : Infinity);
  // A sign fire's smoke is its plume, read from the sea; a beacon's light thrown wide over its tower.
  const plume = fire.signal && smoky ? plumePuffs(fire, time, wind, SKY_NOW.current.look.daylight) : [];
  const smoke = smoky && !fire.signal ? parts.smoke : NO_SMOKE;
  const lights = fire.signal === 'beacon' ? [...parts.glows, beaconGlow(fire, time)] : parts.glows;
  const count = plume.length + smoke.length + parts.wisps.length + parts.tongues.length + parts.embers.length;
  // Written over what it packed last where the counts hold: a near fire is packed again at each turn of its frame.
  const sized = (kept: Float64Array | undefined, many: number) =>
    kept?.length === many * PART_FLOATS ? kept : new Float64Array(many * PART_FLOATS);
  const shown = sized(known?.shown, count);
  const glows = sized(known?.glows, lights.length);
  const seed = Math.trunc(fire.seed) * 131;
  let part = 0;
  let slot = 0;
  /** Writes the next part into `into` at its slot: where it stands, its kind and noise seed, and its shape (its size,
   *  height and lean, as its kind reads them); answers where the four numbers of its look go. */
  const add = (
    into: Float64Array,
    place: Point,
    kind: number,
    size: number,
    height: number,
    across: number,
    along: number,
  ) => {
    const first = slot * PART_FLOATS;
    into[first] = place[0];
    into[first + 1] = place[1];
    into[first + 2] = place[2];
    into[first + 3] = kind + PART_KINDS * (Math.abs(seed + part++) % NOISE_SEEDS);
    into[first + 4] = size;
    into[first + 5] = height;
    into[first + 6] = across;
    into[first + 7] = along;
    slot += 1;
    return first + 8;
  };
  /** The four numbers of the look of the part just added (its age, warmth or colour, and its strength). */
  const look = (into: Float64Array, from: number, first: number, second: number, third: number, strength: number) => {
    into[from] = first;
    into[from + 1] = second;
    into[from + 2] = third;
    into[from + 3] = strength;
  };
  for (const puff of plume)
    look(
      shown,
      add(shown, puff.position, PART.plume, puff.radius, 0, 0, 0),
      puff.light,
      puff.fire,
      puff.cover,
      puff.radius,
    );
  for (const puff of smoke)
    look(
      shown,
      add(shown, puff.position, PART.smoke, puff.radius, 0, 0, 0),
      puff.age,
      puff.warmth,
      puff.opacity,
      puff.radius,
    );
  for (const wisp of parts.wisps)
    look(shown, add(shown, wisp.position, PART.wisp, wisp.radius, 0, 0, 0), wisp.heat, parts.held, 0, wisp.radius);
  for (let index = parts.tongues.length - 1; index >= 0; index--) {
    const tongue = parts.tongues[index];
    if (!tongue) continue;
    const [across, along] = tongue.lean;
    look(
      shown,
      add(shown, tongue.position, PART.tongue, tongue.width, tongue.height, across, along),
      parts.held,
      0,
      0,
      1,
    );
  }
  for (const ember of parts.embers) {
    const radius = ember.texels / 2 / FIRE_TEXELS_PER_METRE;
    look(shown, add(shown, ember.position, PART.ember, radius, 0, 0, 0), 0, 0, 0, ember.brightness);
  }
  slot = 0;
  for (const glow of lights)
    look(
      glows,
      add(glows, glow.position, PART.glow, glow.reach, 0, 0, 0),
      GLOW_COLOUR[0],
      GLOW_COLOUR[1],
      GLOW_COLOUR[2],
      glow.strength,
    );
  const packed = { frame, far, shown, glows };
  packedOf.set(fire, packed);
  return packed;
}

/** A sign fire's parts far off, past where its tongues read: its glow alone. Its plume and a beacon's light are added
 *  where it is packed; a beacon's flame far off is its glowing point (islands/isleBeacons.ts). */
function signParts(fire: Fire, time: number): FireParts {
  const held = fireFrame(fire, time) / FIRE_FRAMES_PER_SECOND;
  return { held, tongues: [], wisps: [], smoke: [], embers: [], glows: fireGlows(fire, time) };
}

/** A far fire's glows alone at `time`, in its frame `frame`, written over what it packed last where that was its glows
 *  too: hundreds of far flames burn in a city, and nothing is made for each at each turn of its frame. */
function farPacked(fire: Fire, time: number, frame: number, known: Packed | undefined): Packed {
  const parts = fireGlows(fire, time);
  const reused = known?.far === true && known.glows.length === parts.length * PART_FLOATS;
  const glows = reused ? known.glows : new Float64Array(parts.length * PART_FLOATS);
  parts.forEach((glow, index) => {
    const first = index * PART_FLOATS;
    glows.set(glow.position, first);
    glows[first + 3] = PART.glow + PART_KINDS * (Math.abs(Math.trunc(fire.seed) * 131 + index) % NOISE_SEEDS);
    glows.fill(0, first + 4, first + 8);
    glows[first + 4] = glow.reach;
    glows.set(GLOW_COLOUR, first + 8);
    glows[first + 11] = glow.strength;
  });
  if (reused) {
    known.frame = frame;
    return known;
  }
  const packed = { frame, far: true, shown: NOTHING, glows };
  packedOf.set(fire, packed);
  return packed;
}
const NOTHING = new Float64Array(0);
const NO_SMOKE: readonly never[] = [];

/** The fires' parts at `time`, each as `PART_FLOATS` floats measured from `eye`, into `into` from its start: every
 *  fire's smoke, wisps, flames and embers, then every glow, a fire past where its tongues read its glow alone; its
 *  smoke held short of `stops`, the place's solids, where there are any, and rising straight under one. Gives how
 *  many of each were written; past the buffer's room, parts are left out before any glow is. */
export function packFires(
  fires: Iterable<Fire>,
  time: number,
  wind: Wind,
  eye: Point,
  into: Float32Array,
  stops: Stops | null = null,
  indoors = false,
): { shown: number; glows: number } {
  const most = Math.floor(into.length / PART_FLOATS);
  const all: Packed[] = [];
  for (const fire of fires) {
    const away = Math.hypot(fire.at[0] - eye[0], fire.at[1] - eye[1], fire.at[2] - eye[2]);
    if (away > (fire.signal ? SIGN_READS_M : GLOW_READS_M * fire.sizeM)) continue;
    // Under a roof (a ceiling, a cave's, every room of a dungeon's) the sky's wind never reaches a fire, which draws
    // no smoke there: its flames and embers rise straight.
    const roofed = indoors || (stops !== null && underRoof(fire, stops));
    all.push(packedFire(fire, time, roofed ? STILL : wind, farFire(fire, eye), stops, !roofed));
  }
  const glows = Math.min(
    most,
    all.reduce((sum, packed) => sum + packed.glows.length / PART_FLOATS, 0),
  );
  let slot = 0;
  const copy = (from: Float64Array, room: number) => {
    for (let start = 0; start < from.length && slot < room; start += PART_FLOATS, slot++) {
      const offset = slot * PART_FLOATS;
      into[offset] = (from[start] ?? 0) - eye[0];
      into[offset + 1] = (from[start + 1] ?? 0) - eye[1];
      into[offset + 2] = (from[start + 2] ?? 0) - eye[2];
      for (let float = 3; float < PART_FLOATS; float++) into[offset + float] = from[start + float] ?? 0;
    }
  };
  for (const packed of all) copy(packed.shown, most - glows);
  const shown = slot;
  for (const packed of all) copy(packed.glows, most);
  return { shown, glows: slot - shown };
}

/** Fires, lit and put out by id, drawn as one of the scene's drawers over the water. */
export class Flames {
  /** The wind the smoke leans with, m/s east and south. */
  wind: Wind = [0, 0];
  /** The solids of the place the fires burn in, which their smoke rises up the face of; none at sea. */
  stops: Stops | null = null;
  /** Whether every fire it draws stands indoors (a dungeon's, a Breach run's, a home's, the cabin's): no smoke, no
   *  wind. */
  indoors = false;
  private readonly device: GPUDevice;
  private readonly module: GPUShaderModule;
  private readonly overLayout: GPUBindGroupLayout;
  private readonly overPipeline: GPURenderPipeline;
  private readonly glowPipeline: GPURenderPipeline;
  private readonly view: GPUBuffer;
  private bound: { depth: GPUTexture; group: GPUBindGroup } | null = null;
  private readonly fires = new Map<number, Fire>();
  /** The fires whose light is a lamp of their place's, not their own. */
  private readonly dark = new Set<Fire>();
  private nextId = 1;
  private instances: GPUBuffer | null = null;
  private readonly values = new Float32Array(MOST_PARTS * PART_FLOATS);
  private counts = { shown: 0, glows: 0 };
  private lit: LampPlace[] | null = null;

  constructor(gpu: Gpu) {
    const { device } = gpu;
    this.device = device;
    this.module = device.createShaderModule({ code: FLAMES_WGSL });
    const uniform = { binding: 0, visibility: SHADER_STAGE.vertex | SHADER_STAGE.fragment, buffer: {} };
    this.overLayout = device.createBindGroupLayout({
      entries: [
        uniform,
        { binding: 1, visibility: SHADER_STAGE.fragment, texture: { sampleType: 'unfilterable-float' } },
      ],
    });
    const vertex: GPUVertexState = {
      module: this.module,
      entryPoint: 'part_vertex',
      buffers: [
        {
          arrayStride: PART_FLOATS * 4,
          stepMode: 'instance',
          attributes: [0, 1, 2].map((location) => ({
            shaderLocation: location,
            offset: location * 16,
            format: 'float32x4' as const,
          })),
        },
      ],
    };
    this.overPipeline = device.createRenderPipeline({
      layout: device.createPipelineLayout({ bindGroupLayouts: [this.overLayout] }),
      vertex,
      fragment: {
        module: this.module,
        entryPoint: 'over_fragment',
        targets: [{ format: gpu.format, blend: { color: PREMULTIPLIED, alpha: PREMULTIPLIED } }],
      },
      primitive: { topology: 'triangle-list', cullMode: 'none' },
    });
    // Its glows under its flames, at the picture's own size, so their light falls off softly rather than in the light
    // layer's steps.
    this.glowPipeline = device.createRenderPipeline({
      layout: device.createPipelineLayout({ bindGroupLayouts: [this.overLayout] }),
      vertex,
      fragment: {
        module: this.module,
        entryPoint: 'glow_fragment',
        targets: [{ format: gpu.format, blend: { color: PREMULTIPLIED, alpha: PREMULTIPLIED } }],
      },
      primitive: { topology: 'triangle-list', cullMode: 'none' },
    });
    this.view = device.createBuffer({ size: 144, usage: BUFFER_USAGE.uniform | BUFFER_USAGE.copyDestination });
  }

  /** Lights a fire `sizeM` tall (drawn `FIRE_LEAST_M` tall at the least) with its base at `base` (world metres); gives
   *  its id. With `along`, the run in metres of an edge burning from `base` (a rail, a spar), it burns all along that
   *  edge. Without `casts`, its light is not among `lamps`: its place lights a lamp of its own, seeded alike. */
  light(base: Point, sizeM: number, seed: number, along?: Point, casts = true, signal?: Signal): number {
    const id = this.nextId++;
    const fire = {
      at: base,
      sizeM: Math.max(sizeM, FIRE_LEAST_M),
      seed,
      ...(along ? { along } : {}),
      ...(signal ? { signal } : {}),
    };
    this.fires.set(id, fire);
    if (!casts) this.dark.add(fire);
    this.lit = null;
    return id;
  }

  /** Puts the fire `id` out. */
  out(id: number): void {
    const fire = this.fires.get(id);
    if (!fire) return;
    this.fires.delete(id);
    this.dark.delete(fire);
    this.lit = null;
  }

  /** Puts every fire out. */
  clear(): void {
    this.fires.clear();
    this.dark.clear();
    this.lit = null;
  }

  /** How many fires burn. */
  get count(): number {
    return this.fires.size;
  }

  /** The light each fire casts, as the sky's lamps take it: at its glow, reaching with its size, in fire's colour,
   *  seeded as its flames are so it flickers with them. */
  get lamps(): readonly LampPlace[] {
    this.lit ??= [...this.fires.values()]
      .filter((fire) => !this.dark.has(fire))
      .map((fire) => ({
        at: fireGlows(fire, 0)[0]?.position ?? fire.at,
        reachM: Math.max(LAMP_REACH_M.least, LAMP_REACH_M.perSize * fire.sizeM),
        light: FIRELIGHT,
        seed: fire.seed,
      }));
    return this.lit;
  }

  /** Lets go of the fires' buffers on the GPU; with no fire left, nothing is drawn again. */
  destroy(): void {
    this.fires.clear();
    this.dark.clear();
    this.lit = null;
    this.view.destroy();
    this.instances?.destroy();
    this.instances = null;
    this.bound = null;
  }

  /** Works out the fires' parts at `time`, measured from the eye of `shot`; they are drawn over the water. */
  drawInto(_pass: GPURenderPassEncoder, fromEye: Float32Array, shot: { readonly eye: Point }, time: number): void {
    this.counts = packFires(this.fires.values(), time, this.wind, shot.eye, this.values, this.stops, this.indoors);
    if (this.counts.shown + this.counts.glows === 0) return;
    const used = this.values.subarray(0, (this.counts.shown + this.counts.glows) * PART_FLOATS);
    this.instances ??= this.device.createBuffer({
      size: this.values.byteLength,
      usage: BUFFER_USAGE.vertex | BUFFER_USAGE.copyDestination,
    });
    this.device.queue.writeBuffer(this.instances, 0, used);
    const toEye = inverted(fromEye) ?? new Float32Array(16);
    this.device.queue.writeBuffer(
      this.view,
      0,
      Float32Array.from([...fromEye.subarray(0, 16), ...toEye, time, 0, 0, 0]),
    );
  }

  /** The smoke, flames and embers over the finished picture `target`, hidden where the scene's `depth` (one float a
   *  pixel, reversed) stands nearer. */
  overWater(encoder: GPUCommandEncoder, target: GPUTextureView, _fromEye: Float32Array, depth: GPUTexture): void {
    if (!this.instances || this.counts.shown + this.counts.glows === 0) return;
    const pass = encoder.beginRenderPass({ colorAttachments: [{ view: target, loadOp: 'load', storeOp: 'store' }] });
    pass.setBindGroup(0, this.groupFor(depth));
    pass.setVertexBuffer(0, this.instances);
    if (this.counts.glows > 0) {
      pass.setPipeline(this.glowPipeline);
      pass.draw(6, this.counts.glows, 0, this.counts.shown);
    }
    if (this.counts.shown > 0) {
      pass.setPipeline(this.overPipeline);
      pass.draw(6, this.counts.shown);
    }
    pass.end();
  }

  /** The view and the scene's `depth` (one float a pixel, reversed), bound once for each depth texture. */
  private groupFor(depth: GPUTexture): GPUBindGroup {
    if (this.bound?.depth !== depth) {
      const group = this.device.createBindGroup({
        layout: this.overLayout,
        entries: [
          { binding: 0, resource: { buffer: this.view } },
          { binding: 1, resource: depth.createView() },
        ],
      });
      this.bound = { depth, group };
    }
    return this.bound.group;
  }
}
