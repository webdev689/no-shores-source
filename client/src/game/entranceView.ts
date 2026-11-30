// A patrol's dungeon entrances drawn with the land: each its forged model, lifted and turned where it stands, in the
// island's climate's pictures, through the city's own pipelines (lit by the sun, in its shadows and casting them).
import {
  CITY_BUFFER_USAGE,
  CITY_VIEW_BYTES,
  type CityPipelines,
  cityPipelines,
  darkPoolMap,
  originInstance,
  poolBindings,
} from '../city/cityGpu.ts';
import { modelBuffers } from '../city/cityModels.ts';
import { CityPainter, painting } from '../city/painter.ts';
import { standIn } from '../standIns.ts';
import { PICTURE_LAYERS } from '../city/pictures.ts';
import type { CityClimate } from '../city/plan.ts';
import type { Shot } from './camera.ts';
import type { Drawer } from './scene.ts';
import { type Gpu, TEXTURE_USAGE } from '../gpu.ts';
import { type ForgedModel, meshBuilder } from '../models/model.ts';
import { propModel } from '../models/props.ts';
import type { PropTable } from '../models/tables.ts';
import type { ShadowMap } from '../shadow.ts';
import { skyUniformFor } from '../sky/skyUniform.ts';
import { smallBook, type Wanted } from './dungeonBook.ts';
import { ROLE } from './dungeonMesh.ts';
import { facadeFrame, type FacadeLook, layFacade } from './entranceFacades.ts';
import { clearForWorks, layWorks, onGround, worksLights, type WorksGround } from './titheWorks.ts';
import { CITY_LAMPS, type FirePlace, type LampPlace } from '../sky/lamps.ts';
import { doorOf, ENTRANCE_MODELS, type Entrance, type EntranceLook, layModel, standOf } from './entrances.ts';
import { MATERIALS } from '../city/pictures.ts';

const VIEW_BYTES = CITY_VIEW_BYTES;

/** The facade an entrance's dungeon builds round its door, in its style's stone and the climate's timber. */
export function facadeLook(look: EntranceLook, climate: CityClimate): FacadeLook {
  const [set] = look.pictures;
  const [timberArchive, timberRecord] = MATERIALS[climate.climate].timber;
  return {
    style: look.style,
    wall: [set, ROLE.wall],
    trim: [set, ROLE.trim],
    floor: [set, ROLE.floor],
    timber: [timberArchive, timberRecord],
    ...(look.works ? { works: true } : {}),
  };
}

/** The entrances' models laid as one, each turned and lifted into the world, from `origin` (x, y), and round each
 *  door whose dungeon's look is known (`lookOf`) the facade its style builds. */
export function entrancesModel(
  entrances: readonly Entrance[],
  props: PropTable,
  origin: readonly [number, number],
  lookOf: (number: number) => EntranceLook | undefined = () => undefined,
  climate?: CityClimate,
  ground?: WorksGround,
): ForgedModel {
  const joined = meshBuilder();
  entrances.forEach((entrance, number) => {
    const model = propModel(props, ENTRANCE_MODELS[entrance.model] ?? -1);
    const [x, y, z] = standOf(entrance);
    if (model) layModel(joined, model, [x - origin[0], y - origin[1], z], entrance.yaw);
    const look = lookOf(number);
    const door = doorOf(entrance, props);
    if (!look || !door || !climate) return;
    const seed =
      Math.imul(Math.round(entrance.x * 10), 73_856_093) ^ Math.imul(Math.round(entrance.y * 10), 19_349_663);
    const foot = [door.middle[0], door.middle[1], door.bottom] as const;
    const facade = facadeLook(look, climate);
    layFacade(joined, { middle: foot, out: door.out, seed }, facade, origin);
    if (facade.works) {
      const works = { middle: foot, out: door.out, seed };
      layWorks(onGround(facadeFrame(joined, works, origin), works, origin, ground), facade);
      clearForWorks({ middle: foot, out: door.out, seed });
    }
  });
  return joined.model();
}

/** The lamps and fires the entrances' works light round a story mission's mouth (`titheWorks.ts`), in the world. */
export function entranceLights(
  entrances: readonly Entrance[],
  props: PropTable,
  lookOf: (number: number) => EntranceLook | undefined,
  ground?: WorksGround,
): { readonly lamps: LampPlace[]; readonly fires: FirePlace[] } {
  const lit = entrances.flatMap((entrance, number) => {
    const door = lookOf(number)?.works ? doorOf(entrance, props) : null;
    const foot = door && ([door.middle[0], door.middle[1], door.bottom] as const);
    return door && foot ? [worksLights({ middle: foot, out: door.out, seed: 0 }, ground)] : [];
  });
  return { lamps: lit.flatMap((each) => each.lamps), fires: lit.flatMap((each) => each.fires) };
}

/** The pictures the entrances wear: their door's picture for their door, a facade's style's own by their role (its
 *  floor as a floor, the rest as walls), the climate's timber as itself, and the rest as a prop's. */
function wantedOf(
  model: ForgedModel,
  entrances: readonly Entrance[],
  props: PropTable,
  sets: ReadonlySet<number>,
  climate: CityClimate,
): Wanted[] {
  const doors = new Set(
    entrances
      .map((entrance) => props[ENTRANCE_MODELS[entrance.model] ?? -1]?.doorLook)
      .map((look) => look && `${look[0]}.${look[1]}`),
  );
  const timber = MATERIALS[climate.climate].timber;
  const facades: Wanted[] = sets.size > 0 ? [[timber[0], timber[1], timber[2], timber[3]]] : [];
  return [
    ...facades,
    ...model.parts.map((part): Wanted => {
      if (sets.has(part.archive)) return [part.archive, part.record, part.record === ROLE.floor ? 'floor' : 'wall'];
      return [part.archive, part.record, doors.has(`${part.archive}.${part.record}`) ? 'door' : 'prop'];
    }),
  ];
}

type Drawn = {
  readonly painter: CityPainter;
  readonly group: GPUBindGroup;
  readonly view: GPUBuffer;
  readonly buffers: readonly GPUBuffer[];
  readonly tiles: GPUTexture;
  readonly dark: GPUTexture;
  readonly vertices: GPUBuffer;
  readonly indices: GPUBuffer;
  readonly place: GPUBuffer;
  readonly count: number;
  readonly origin: readonly [number, number];
};

/** A patrol's entrances, set once its room has said where they stand. */
export class EntranceView implements Drawer {
  private readonly gpu: Gpu;
  private readonly pipelines: CityPipelines;
  private drawn: Drawn | null = null;

  constructor(gpu: Gpu) {
    this.gpu = gpu;
    this.pipelines = cityPipelines(gpu);
  }

  /** Draws these entrances from now on, in the island's climate, each with the facade its dungeon's look builds, a
   *  mission mouth's works on the land's `ground`. */
  set(
    entrances: readonly Entrance[],
    props: PropTable,
    climate: CityClimate,
    lookOf: (number: number) => EntranceLook | undefined = () => undefined,
    ground?: WorksGround,
  ): void {
    this.clear();
    const first = entrances[0];
    if (!first) return;
    const { device } = this.gpu;
    const origin = [first.x, first.y] as const;
    const model = entrancesModel(entrances, props, origin, lookOf, climate, ground);
    const lights = entranceLights(entrances, props, lookOf, ground);
    CITY_LAMPS.set(this, lights.lamps, lights.fires);
    const sets = new Set(entrances.flatMap((_entrance, number) => lookOf(number)?.pictures ?? []));
    const book = smallBook(climate, wantedOf(model, entrances, props, sets, climate));
    const packed = modelBuffers([model], (archive, record) => book.layerOf(archive, record));
    const buffers: GPUBuffer[] = [];
    const buffer = (bytes: ArrayBuffer | ArrayBufferView, usage: number) => {
      const size = Math.max(16, Math.ceil(bytes.byteLength / 4) * 4);
      const made = device.createBuffer({ size, usage: usage | CITY_BUFFER_USAGE.copyDestination });
      if (bytes.byteLength) device.queue.writeBuffer(made, 0, bytes);
      buffers.push(made);
      return made;
    };
    const tiles = device.createTexture({
      size: [1, 1],
      format: 'rg8uint',
      usage: TEXTURE_USAGE.textureBinding | TEXTURE_USAGE.copyDestination,
    });
    const painter = new CityPainter(this.gpu, book, () => undefined);
    // the entrances light no pools at night: a dark light map, let go with the tiles
    const dark = darkPoolMap(device);
    const view = buffer(new ArrayBuffer(VIEW_BYTES), CITY_BUFFER_USAGE.uniform);
    const sizes = new Float32Array(PICTURE_LAYERS * 4).fill(64);
    book.pictures.forEach((picture, layer) => sizes.set([picture.width, picture.height], layer * 4));
    const group = device.createBindGroup({
      layout: this.pipelines.layout,
      entries: [
        { binding: 0, resource: { buffer: view } },
        { binding: 1, resource: { buffer: buffer(new Float32Array(4), CITY_BUFFER_USAGE.storage) } },
        { binding: 2, resource: { buffer: buffer(sizes, CITY_BUFFER_USAGE.storage) } },
        { binding: 3, resource: painter.view },
        {
          binding: 4,
          resource: device.createSampler({
            addressModeU: 'repeat',
            addressModeV: 'repeat',
            magFilter: 'nearest',
            minFilter: 'linear',
            mipmapFilter: 'linear',
          }),
        },
        { binding: 5, resource: tiles.createView() },
        ...poolBindings(device, dark),
      ],
    });
    this.drawn = {
      painter,
      group,
      view,
      buffers,
      tiles,
      dark,
      // Laid as the city lays its solids: already in place, one instance at the origin, always drawn.
      vertices: buffer(packed.vertices, CITY_BUFFER_USAGE.vertex),
      indices: buffer(packed.indices, CITY_BUFFER_USAGE.index),
      place: buffer(originInstance(), CITY_BUFFER_USAGE.vertex),
      count: packed.indices.length,
      origin,
    };
  }

  /** Writes the view's terms: the eye from the entrances' origin, and the time. */
  private termsWritten(fromEye: Float32Array, shot: Shot, time: number): Drawn | null {
    const drawn = this.drawn;
    if (!drawn) return null;
    const uniforms = new Float32Array(VIEW_BYTES / 4);
    uniforms.set(fromEye, 0);
    uniforms.set([shot.eye[0] - drawn.origin[0], shot.eye[1] - drawn.origin[1], shot.eye[2], time], 16);
    this.gpu.device.queue.writeBuffer(drawn.view, 0, uniforms);
    return drawn;
  }

  private drawWith(pass: GPURenderPassEncoder, drawn: Drawn): void {
    pass.setBindGroup(0, drawn.group);
    pass.setVertexBuffer(0, drawn.vertices);
    pass.setVertexBuffer(1, drawn.place);
    pass.setIndexBuffer(drawn.indices, 'uint32');
    pass.drawIndexed(drawn.count);
  }

  castInto(pass: GPURenderPassEncoder, fromEye: Float32Array, shot: Shot, time: number, shadow: ShadowMap): void {
    const drawn = this.termsWritten(fromEye, shot, time);
    if (!drawn) return;
    pass.setPipeline(this.pipelines.modelsCast);
    pass.setBindGroup(1, shadow.casterGroup(this.pipelines.modelsCast));
    this.drawWith(pass, drawn);
  }

  drawInto(pass: GPURenderPassEncoder, fromEye: Float32Array, shot: Shot, time: number, shadow: ShadowMap): void {
    const drawn = this.termsWritten(fromEye, shot, time);
    if (!drawn) return;
    if (painting(drawn.painter)) standIn('entrance pictures');
    pass.setPipeline(this.pipelines.models);
    pass.setBindGroup(1, shadow.receiverGroup(this.pipelines.models));
    // The sky, as the city binds it: the terrain drawn just before leaves groups only its own pipeline can read.
    skyUniformFor(this.gpu.device).bindShared(pass, [2]);
    this.drawWith(pass, drawn);
  }

  /** Stops drawing any entrance and frees what they drew with. */
  clear(): void {
    CITY_LAMPS.set(this, []);
    const drawn = this.drawn;
    if (!drawn) return;
    drawn.painter.destroy();
    drawn.tiles.destroy();
    drawn.dark.destroy();
    for (const buffer of drawn.buffers) buffer.destroy();
    this.drawn = null;
  }
}
