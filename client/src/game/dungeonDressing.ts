// What a dungeon wears past its code-built rooms: each style's kit pieces and its landmarks, laid from the style's
// pack into the dungeon's one mesh in the pictures of the cell each stands on. A landmark whose style has no pack
// stands as plain stone boxes of its solids, so nothing unseen stands in the way.
import type { MeshBuilder } from '../models/model.ts';
import type { Climate } from '../textures/climate.ts';
import { besideCell, type Rect } from './dungeonCells.ts';
import { fallingPillars } from './dungeonCollapses.ts';
import { joinedOn } from './dungeonJoins.ts';
import { type KitPlacement, kitsOf } from './dungeonKits.ts';
import { placedLandmarks } from './dungeonLandmarks.ts';
import { type DungeonLayout, ROCK, STAIR, styleAt, type StyleKey, VOID } from './dungeonLayout.ts';
import { pieceFlames } from './dungeonFlames.ts';
import type { FlameAt } from './dungeonLight.ts';
import { box, type Kitted, lookAt } from './dungeonMesh.ts';
import {
  layModule,
  loadStylePack,
  type ModuleMesh,
  type ModulePack,
  partPicture,
  type Place,
  placedPoint,
} from './dungeonModules.ts';
import { storeyKits } from './dungeonStoreyKits.ts';
import { raised, type StoreyPlane, storeyPlanes } from './dungeonStoreyPlanes.ts';

/** The packs of every style the layout's looks wear that has one, each fetched once. */
export async function stylePacks(
  layout: DungeonLayout,
  load: (style: StyleKey) => Promise<ModulePack | null> = loadStylePack,
): Promise<Map<StyleKey, ModulePack>> {
  const styles = [...new Set(layout.looks.map((look) => look.style))];
  const loaded = await Promise.all(styles.map((style) => load(style)));
  return new Map(styles.flatMap((style, index) => (loaded[index] ? [[style, loaded[index]] as const] : [])));
}

/** What a dungeon is dressed in: the mesh's own pieces its kits stand in place of, the landmarks' cells whose floor
 *  the piece lays, the laying of each storey's pieces into a mesh raised to its floor (the top storey's, unless
 *  named), the pieces that join the storeys with the top storey's, and the open flames its pieces burn, where they
 *  stand in the dungeon (`pieceFlames`). */
export type Dressing = Kitted & {
  readonly lay: (mesh: MeshBuilder, plane?: StoreyPlane) => void;
  readonly flames: readonly FlameAt[];
};

/** The flames `piece` burns where `place` lays it, raised `rise` metres to its storey's floor: each as tall as its
 *  tongues stand there. */
function flamesLaid(piece: ModuleMesh, place: Place, rise: number): FlameAt[] {
  return pieceFlames(piece).flames.map(({ at, sizeM }) => {
    const [x, y, z] = placedPoint(place, at);
    return { at: [x, y, z + rise], sizeM: placedPoint(place, [at[0], at[1], at[2] + sizeM])[2] - z };
  });
}

/** The props' plans a storey's kits keep clear of: one list for every storey, or each storey's own. */
export type PropPlans = readonly Rect[] | ((plane: StoreyPlane) => readonly Rect[]);

/** Each storey's kit pieces, as the dressing lays them: on its plane as the kits read it (`kitPlane`, its `read`),
 *  clear of its props' plans, none on a flight's cell, open air's or a cell opened to them; and the mesh's own pieces
 *  they stand in place of. */
export function planeKits(layout: DungeonLayout, packs: ReadonlyMap<StyleKey, ModulePack>, props: PropPlans) {
  const joined = joinedOn(layout);
  const fallen = fallingPillars(layout);
  return storeyPlanes(layout).map((plane) => {
    const { opened, landings } = joined(plane.storey);
    const busy = plane.layout.cells.flatMap((kind, cell) =>
      kind === STAIR || kind === VOID || opened.has(cell) ? [cell] : [],
    );
    const plans = typeof props === 'function' ? props(plane) : props;
    const read = kitPlane(plane.layout, landings);
    const falling = new Set(plane.pillars.flatMap((pillar, own) => (fallen.has(pillar) ? [own] : [])));
    return { plane, read, ...kitsOf(read, packs, plans, { exit: plane.exit, portal: plane.portal, busy, falling }) };
  });
}

/** A storey's plane as its kits read it: a flight's cells as rock, but the one each landing (`cell * 4 + side`,
 *  `Joined.landings`) opens onto, so a wall facing a flight from past its foot or before its head is dressed. */
export function kitPlane(layout: DungeonLayout, landings: ReadonlySet<number>): DungeonLayout {
  const ends = new Set([...landings].map((code) => besideCell(layout, Math.floor(code / 4), code % 4)));
  return { ...layout, cells: layout.cells.map((kind, cell) => (kind === STAIR && !ends.has(cell) ? ROCK : kind)) };
}

/** A dungeon's dressing from its styles' packs, on an island of `climate`, its kits clear of its props' plans, and
 *  the owner's CC0 picks from `cc0`, their pack, where it has come. */
export function dressingOf(
  layout: DungeonLayout,
  packs: ReadonlyMap<StyleKey, ModulePack>,
  climate: Climate,
  props: PropPlans,
  cc0: ModulePack | null = null,
): Dressing {
  const cells = layout.columns * layout.rows;
  const storeys = planeKits(layout, packs, props).map(({ plane, placed, fitted }) => {
    const landmarks = placedLandmarks(plane.layout).map((landmark) => ({
      ...landmark,
      piece: packs.get(landmark.style)?.modules.get(landmark.module) ?? null,
    }));
    return { plane, placed, fitted, landmarks };
  });
  const planes = storeys.map((storey) => storey.plane);
  const joins = storeyKits(layout, packs);
  const pictured = (within: DungeonLayout, cell: number) => {
    const look = lookAt(within, cell);
    return (part: number) => partPicture(part, look, climate);
  };
  const kitPiece = (within: DungeonLayout, { module, cell }: KitPlacement) =>
    packs.get(styleAt(within, cell) ?? within.style)?.modules.get(module);
  const layKits = (mesh: MeshBuilder, within: DungeonLayout, kits: readonly KitPlacement[]) => {
    for (const kit of kits) {
      const piece = kitPiece(within, kit);
      if (piece) layModule(mesh, piece, kit.place, pictured(within, kit.cell));
    }
  };
  // Laid as `lay` lays them: each storey's pieces raised to its floor, the joining pieces where they stand.
  const flames = [
    ...storeys.flatMap(({ plane, placed, landmarks }) => [
      ...placed.flatMap((kit) => {
        const piece = kitPiece(plane.layout, kit);
        return piece ? flamesLaid(piece, kit.place, plane.floor) : [];
      }),
      ...landmarks.flatMap(({ piece, place }) => (piece ? flamesLaid(piece, place, plane.floor) : [])),
    ]),
    ...joins.placed.flatMap((kit) => {
      const piece = kitPiece(layout, kit);
      return piece ? flamesLaid(piece, kit.place, 0) : [];
    }),
  ];
  const lay = (mesh: MeshBuilder, plane: StoreyPlane | undefined = planes[0]) => {
    const storey = storeys[plane?.storey ?? 0];
    if (!storey) return;
    const within = storey.plane.layout;
    layKits(mesh, within, storey.placed);
    for (const { piece, place, cells: covered, solids } of storey.landmarks) {
      const cell = covered[0] ?? 0;
      if (piece) layModule(mesh, piece, place, pictured(within, cell));
      else {
        const look = lookAt(within, cell);
        for (const [west, north, east, south, top] of solids)
          box(mesh, [look.set, look.wall], [west, north, 0], [east, south, top]);
      }
    }
    if (storey.plane.storey === 0) layKits(raised(mesh, -storey.plane.floor), layout, joins.placed);
  };
  const whole = (list: readonly number[], numbers: ReadonlySet<number>) =>
    [...numbers].map((number) => list[number] ?? number);
  return {
    pillars: new Set(storeys.flatMap(({ plane, fitted }) => whole(plane.pillars, fitted.pillars))),
    torches: new Set(storeys.flatMap(({ plane, fitted }) => whole(plane.torches, fitted.torches))),
    portal: storeys.some(({ fitted }) => fitted.portal),
    flats: new Map(
      storeys.flatMap(({ plane, fitted }) =>
        [...fitted.flats].map(([key, spans]) => [key + plane.storey * cells * 4, spans] as const),
      ),
    ),
    floorless: new Set(
      storeys.flatMap(({ plane, landmarks }) =>
        landmarks.flatMap((landmark) =>
          landmark.piece ? landmark.cells.map((cell) => cell + plane.storey * cells) : [],
        ),
      ),
    ),
    arches: joins.arches,
    courses: joins.courses,
    rails: joins.rails,
    cc0: cc0 ? { pack: cc0, climate } : null,
    lay,
    flames,
  };
}
