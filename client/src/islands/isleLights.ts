// The light the islands' modules give where their ember glows, as the land's fires and lamps (../sky/lamps.ts): a camp
// fire's coals burn a fire that casts its own light, and with a beacon's sends up the plume seen from the sea; a
// lantern's glass (a mine adit's, a passage's lamp and a dead lamp lit, in their hollows) glows, no flame seen, its
// light at the lantern. An ember stood cold (a lamp unlit) gives none.
import { coalsFire, type FirePlace, type LampPlace, lanternLamp, type Signal } from '../sky/lamps.ts';
import { type KitPack, MODULE_NAMES, PARTS, VERTEX_BYTES } from './isleModules.ts';
import type { IslePlacement, IsleShown } from './islePlan.ts';
import { placedPoint } from './islePlaced.ts';

/** The box round a module's ember in its own frame: its low corner, then its high. */
export type EmberBox = readonly [number, number, number, number, number, number];

/** How wide an ember stands at the least to be coals a fire burns on (a camp fire's); narrower, it is a lantern's
 *  glass. */
const COALS_LEAST_M = 0.5;
/** The modules whose ember is no flame: an open mouth's way on, daylight beyond it. */
const NOT_FLAMES: ReadonlySet<string> = new Set(['passage.mouth.open']);
const EMBER = PARTS.indexOf('ember');
/** The modules whose fire signals from afar: a guards' camp fire's plume, a storehouse's beacon's plume and light. */
const SIGNALS: Readonly<Record<string, Signal>> = { 'common.camp.fire': 'camp', 'common.storehouse.tower': 'beacon' };

const boxes = new WeakMap<KitPack, Map<string, readonly EmberBox[]>>();
/** How far apart two glowing vertices stand at most to be one ember, metres: a storehouse hangs two lanterns apart. */
const ONE_EMBER_M = 1;

/** The boxes round `module`'s embers in `pack`, one each cluster of the vertices wearing it (two lanterns hung apart
 *  are two), or none for a module with no ember. Kept a pack. */
export function emberBoxes(pack: KitPack, module: string): readonly EmberBox[] {
  const known = boxes.get(pack) ?? new Map<string, readonly EmberBox[]>();
  boxes.set(pack, known);
  const kept = known.get(module);
  if (kept) return kept;
  const entry = pack.modules.get(module);
  const floats = new Float32Array(pack.vertices.buffer, pack.vertices.byteOffset, pack.vertices.byteLength / 4);
  const found: number[][] = [];
  for (let vertex = entry?.vertexStart ?? 0; vertex < (entry ? entry.vertexStart + entry.vertexCount : 0); vertex++) {
    if (pack.vertices[vertex * VERTEX_BYTES + 24] !== EMBER) continue;
    const point = [0, 1, 2].map((axis) => floats[(vertex * VERTEX_BYTES) / 4 + axis] ?? 0);
    const near = (box: number[]) =>
      [0, 1, 2].every((axis) => {
        const [low = 0, high = 0, along = point[axis] ?? 0] = [box[axis], box[axis + 3], point[axis]];
        return along >= low - ONE_EMBER_M && along <= high + ONE_EMBER_M;
      });
    const box = found.find(near);
    if (box)
      for (let axis = 0; axis < 3; axis++)
        [box[axis], box[axis + 3]] = [
          Math.min(box[axis] ?? 0, point[axis] ?? 0),
          Math.max(box[axis + 3] ?? 0, point[axis] ?? 0),
        ];
    else found.push([...point, ...point]);
  }
  const made = found as unknown as EmberBox[];
  known.set(module, made);
  return made;
}

/** The box round `module`'s first ember in `pack`, or null for a module with none. */
export const emberBox = (pack: KitPack, module: string): EmberBox | null => emberBoxes(pack, module)[0] ?? null;

/** What the islands' embers light and burn. */
export interface IsleLights {
  readonly lamps: LampPlace[];
  readonly fires: FirePlace[];
}

/** The fires and lamps of `isles`' modules whose ember glows, each module's ember boxes found by `boxOf` (none for one
 *  with none, or whose pack has not come). */
export function isleLights(isles: readonly IsleShown[], boxOf: (module: string) => readonly EmberBox[]): IsleLights {
  const lights: IsleLights = { lamps: [], fires: [] };
  for (const isle of isles)
    for (const placement of isle.plan.placements) {
      const name = MODULE_NAMES[placement[0]] ?? '';
      const embers = placement[7] === 1 || NOT_FLAMES.has(name) ? [] : boxOf(name);
      for (const box of embers) emberLight(isle, placement, box, lights, SIGNALS[name]);
    }
  return lights;
}

/** One placed ember's fire, or lantern's lamp, into `into`, in world metres. */
function emberLight(isle: IsleShown, placement: IslePlacement, box: EmberBox, into: IsleLights, signal?: Signal): void {
  const [, , , , , scale, lift] = placement;
  const world = (local: readonly [number, number, number]): [number, number, number] => {
    const placed = placedPoint(local, placement);
    return [isle.at[0] + placed[0], isle.at[1] + placed[1], placed[2]];
  };
  const [across, deep, tall] = [(box[3] - box[0]) * scale, (box[4] - box[1]) * scale, (box[5] - box[2]) * scale * lift];
  const [middleX, middleY] = [(box[0] + box[3]) / 2, (box[1] + box[4]) / 2];
  const wide = Math.max(across, deep);
  if (wide >= COALS_LEAST_M) {
    const fire = coalsFire(world([middleX, middleY, box[5]]), wide, tall);
    into.fires.push(signal ? { ...fire, signal } : fire);
    return;
  }
  into.lamps.push(lanternLamp(world([middleX, middleY, (box[2] + box[5]) / 2]), wide));
}
