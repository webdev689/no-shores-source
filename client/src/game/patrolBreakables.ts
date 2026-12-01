// What a hit breaks in a patrol area, drawn with the land (crates/layout/src/breakables.rs lists them, its room breaks
// them): its light props and the pots, urns and barrels it stands, left out of the layouts' city (`planOfLayouts`)
// and drawn here through the city's own pipelines, each standing as its model or turned on a lathe, or smashed into
// its planks or shards thrown out to lie at its foot, as a dungeon's are (dungeonBreakables.ts), in soft dust among
// the fight's marks (combat/breakDust.ts), each break heard where it happens. The room's word on what lies broken
// comes with each of its snapshots (patrolBreaksHeard.ts); with none, every one stands.
import { cityPipelines, type CityPipelines } from '../city/cityGpu.ts';
import { painting } from '../city/painter.ts';
import { MATERIALS } from '../city/pictures.ts';
import type { CityClimate } from '../city/plan.ts';
import type { CityTables } from '../city/cityBuild.ts';
import { BREAK_DUST } from '../combat/breakDust.ts';
import type { Gpu } from '../gpu.ts';
import type { LaidBreakable } from '../laidBreakable.ts';
import type { NodeLayout } from '../layout/layouts.ts';
import { breakablesOf } from '../layout/smashing.ts';
import { type ForgedModel, type MeshBuilder, meshBuilder } from '../models/model.ts';
import { propModel } from '../models/props.ts';
import type { HeightAt } from '../overworld/ground.ts';
import type { ShadowMap } from '../shadow.ts';
import { playCues } from '../ships/fightSounds.ts';
import { skyUniformFor } from '../sky/skyUniform.ts';
import { standIn } from '../standIns.ts';
import type { Shot } from './camera.ts';
import { BREAKABLE, type BreakableLaid, type BreakableShown, BreaksSeen, smashedProp } from './dungeonBreakables.ts';
import { type SmallBook, smallBook, type Wanted } from './dungeonBook.ts';
import { IRON } from './dungeonMesh.ts';
import { standingBarrel, standingPot } from './dungeonVessels.ts';
import { layModel } from './entrances.ts';
import {
  type BookDrawn,
  bookDrawn,
  drawMesh,
  type MeshDrawn,
  meshDrawn,
  releaseBook,
  termsOf,
} from './entranceView.ts';
import type { Drawer } from './scene.ts';
import { worldOutput } from './uiSounds.ts';
import { PATROL_BREAKS } from './patrolBreaksHeard.ts';

type Picture = readonly [number, number];

/** The props of a layout that break, by their number among its props: left out of the city it draws. */
export function breakingProps(layout: Pick<NodeLayout, 'breakables' | 'props'>): ReadonlySet<number> {
  return new Set(breakablesOf(layout).flatMap((each) => (each.prop === undefined ? [] : [each.prop])));
}

/** A layout's breakables as the dungeons' draw them: each its kind, its box and its prop. */
function laidOf(breakables: readonly LaidBreakable[]): BreakableLaid[] {
  return breakables.map((each) => (each.prop === undefined ? [each.kind, each.at] : [each.kind, each.at, each.prop]));
}

/** The fired clay a patrol's pots are drawn in: the climate's plaster, warmed to the colour of fired clay. */
const CLAY_TINT = [1.3, 0.82, 0.58] as const;

/** The pictures a patrol's breakables wear in `climate`: each prop's parts', the clay, the timber and the iron. */
function wantedOf(models: readonly (ForgedModel | null)[], climate: CityClimate): Wanted[] {
  const { plaster, timber } = MATERIALS[climate.climate];
  return [
    [plaster[0], plaster[1], 'prop', CLAY_TINT],
    [timber[0], timber[1], 'prop'],
    [IRON[0], IRON[1], 'prop'],
    ...models.flatMap((model) => model?.parts.map((part): Wanted => [part.archive, part.record, 'prop']) ?? []),
  ];
}

/** A box moved by `origin` (x, y). */
const from = (solid: BreakableShown['solid'], [x, y]: readonly [number, number]) =>
  [solid[0] - x, solid[1] - y, solid[2] - x, solid[3] - y, solid[4], solid[5]] as const;

/** Lays each breakable `shown` that stands (`standing`) or lies smashed into `mesh`, from `origin`: a prop as its model
 *  at its place, a vessel on its lathe; smashed, its pieces as they fly at `fallen`, to lie on `ground` (its box's
 *  bottom with none). */
export function layBreakables(
  mesh: MeshBuilder,
  layout: Pick<NodeLayout, 'props'>,
  shown: readonly BreakableShown[],
  look: { readonly models: readonly (ForgedModel | null)[]; readonly clay: Picture; readonly wood: Picture },
  origin: readonly [number, number],
  standing: boolean,
  ground?: HeightAt,
): void {
  const floorAt = ground && ((x: number, y: number) => ground(x + origin[0], y + origin[1]));
  for (const { kind, solid, index, fallen, prop } of shown) {
    if ((fallen === null) !== standing) continue;
    const box = from(solid, origin);
    const placed = prop === undefined ? undefined : layout.props[prop];
    const model = prop === undefined ? null : (look.models[prop] ?? null);
    const picture: Picture | undefined =
      kind === BREAKABLE.clay
        ? look.clay
        : kind === BREAKABLE.barrel
          ? look.wood
          : model?.parts[0] && [model.parts[0].archive, model.parts[0].record];
    if (fallen !== null) {
      if (picture) smashedProp(mesh, picture, box, index, kind, fallen, floorAt);
    } else if (kind === BREAKABLE.clay) standingPot(mesh, box, index, look.clay);
    else if (kind === BREAKABLE.barrel) standingBarrel(mesh, box, index, look.wood);
    else if (model && placed)
      layModel(
        mesh,
        model,
        [placed.at[0] - origin[0], placed.at[1] - origin[1], placed.at[2]],
        (placed.yaw * Math.PI) / 180,
      );
  }
}

/** One patrol's breakables as drawn: its layout, what was heard of them, its models by prop, and the two meshes (what
 *  stands, rebuilt as one breaks or stands again; what lies smashed, rebuilt while it falls). */
type Kept = {
  readonly layout: NodeLayout;
  readonly laid: readonly BreakableLaid[];
  readonly seen: BreaksSeen;
  readonly models: readonly (ForgedModel | null)[];
  standingKey: string;
  smashedKey: string;
  standing: Owned | null;
  smashed: Owned | null;
};

/** A mesh drawn, and the buffers it alone holds, let go with it. */
type Owned = { readonly mesh: MeshDrawn; readonly buffers: GPUBuffer[] };

/** Lets a mesh's buffers go: the frames that drew it are already handed to the queue, which keeps what it took. */
const letGo = (owned: Owned | null) => owned?.buffers.forEach((buffer) => buffer.destroy());

/** What patrol `id`'s breakables show at `clock` as its room was last heard: until its room is heard, each stands, and
 *  the room's first word is heard whole, never as breaking. */
export function heardFrame(
  seen: BreaksSeen,
  laid: readonly BreakableLaid[],
  id: string,
  clock: number,
): ReturnType<BreaksSeen['frame']> {
  const heard = PATROL_BREAKS.node === id;
  const framed = seen.frame(laid, heard ? PATROL_BREAKS.bits : [], clock);
  if (!heard) seen.forget();
  return framed;
}

/** The breakables of the patrols near the eye, drawn as one of the land's drawers. */
export class PatrolBreakablesView implements Drawer {
  private readonly gpu: Gpu;
  private readonly pipelines: CityPipelines;
  private kept: Kept[] = [];
  private book: { drawn: BookDrawn; book: SmallBook; clay: Picture; wood: Picture } | null = null;
  private origin: readonly [number, number] = [0, 0];
  /** The scene's clock as last drawn, which the next frame's breaking is timed by. */
  private clock = 0;
  /** Whether the dust last laid is this view's, to take away when it stands nowhere. */
  private dusted = false;

  /** The land's height, which smashed pieces lie on. */
  private readonly ground: HeightAt | undefined;

  constructor(gpu: Gpu, ground?: HeightAt) {
    this.gpu = gpu;
    this.ground = ground;
    this.pipelines = cityPipelines(gpu);
  }

  /** Draws the breakables of these layouts from now on, in `climate`'s pictures and `tables`' models. */
  set(layouts: readonly NodeLayout[], tables: CityTables, climate: CityClimate): void {
    this.clear();
    const breaking = layouts.filter((layout) => breakablesOf(layout).length > 0);
    const first = breaking[0] && breakablesOf(breaking[0])[0];
    if (!first) return;
    this.origin = [first.at[0], first.at[1]];
    this.kept = breaking.map((layout) => {
      const props = breakingProps(layout);
      const models = layout.props.map((seated, number) =>
        props.has(number) ? propModel(tables.props, seated.model) : null,
      );
      const laid = laidOf(breakablesOf(layout));
      return {
        layout,
        laid,
        seen: new BreaksSeen(),
        models,
        standingKey: '',
        smashedKey: '',
        standing: null,
        smashed: null,
      };
    });
    const book = smallBook(
      climate,
      wantedOf(
        this.kept.flatMap((kept) => kept.models),
        climate,
      ),
    );
    const { plaster, timber } = MATERIALS[climate.climate];
    this.book = {
      drawn: bookDrawn(this.gpu, this.pipelines, book),
      book,
      clay: [plaster[0], plaster[1]],
      wood: [timber[0], timber[1]],
    };
  }

  /** Each frame before anything is drawn: what stands and what lies smashed as the room last said, each mesh built
   *  again only as it changes, every break heard, and what is breaking laid for its dust. */
  prepare(shot: Shot): void {
    const look = this.book;
    if (!look) return;
    const dust: BreakableShown[] = [];
    for (const kept of this.kept) {
      const { shown, broke } = heardFrame(kept.seen, kept.laid, kept.layout.id, this.clock);
      playCues(worldOutput(), broke, shot.eye, shot.yaw);
      const standingKey = shown.map(({ fallen }) => (fallen === null ? 's' : 'b')).join('');
      const smashedKey = shown.map(({ fallen }) => (fallen === null ? '' : fallen.toFixed(3))).join(',');
      const rebuilt = (stands: boolean, was: Owned | null): Owned => {
        letGo(was);
        const mesh = meshBuilder();
        const pictures = { models: kept.models, clay: look.clay, wood: look.wood };
        layBreakables(mesh, kept.layout, shown, pictures, this.origin, stands, this.ground);
        const buffers: GPUBuffer[] = [];
        return { mesh: meshDrawn(this.gpu, buffers, mesh.model(), look.book), buffers };
      };
      if (standingKey !== kept.standingKey)
        [kept.standingKey, kept.standing] = [standingKey, rebuilt(true, kept.standing)];
      if (smashedKey !== kept.smashedKey) [kept.smashedKey, kept.smashed] = [smashedKey, rebuilt(false, kept.smashed)];
      dust.push(...shown.filter(({ fallen }) => fallen !== null && fallen < 1));
    }
    if (dust.length > 0 || this.dusted) BREAK_DUST.shown = dust;
    this.dusted = dust.length > 0;
  }

  private meshes(): MeshDrawn[] {
    const drawn = this.kept.flatMap((kept) => [kept.standing, kept.smashed]);
    return drawn.flatMap((owned) => (owned && owned.mesh.count > 0 ? [owned.mesh] : []));
  }

  castInto(pass: GPURenderPassEncoder, fromEye: Float32Array, shot: Shot, time: number, shadow: ShadowMap): void {
    const look = this.book;
    if (!look) return;
    termsOf(this.gpu, look.drawn, this.origin, fromEye, shot, time);
    pass.setPipeline(this.pipelines.modelsCast);
    pass.setBindGroup(1, shadow.casterGroup(this.pipelines.modelsCast));
    for (const mesh of this.meshes()) drawMesh(pass, look.drawn, mesh);
  }

  drawInto(pass: GPURenderPassEncoder, fromEye: Float32Array, shot: Shot, time: number, shadow: ShadowMap): void {
    const look = this.book;
    this.clock = time;
    if (!look) return;
    termsOf(this.gpu, look.drawn, this.origin, fromEye, shot, time);
    if (painting(look.drawn.painter)) standIn('breakable pictures');
    pass.setPipeline(this.pipelines.models);
    pass.setBindGroup(1, shadow.receiverGroup(this.pipelines.models));
    skyUniformFor(this.gpu.device).bindShared(pass, [2]);
    for (const mesh of this.meshes()) drawMesh(pass, look.drawn, mesh);
  }

  /** Stops drawing any breakable and lets go what they drew with. */
  clear(): void {
    for (const kept of this.kept) [kept.standing, kept.smashed].forEach(letGo);
    if (this.book) releaseBook(this.book.drawn);
    this.book = null;
    this.kept = [];
    if (this.dusted) BREAK_DUST.shown = [];
    this.dusted = false;
  }
}
