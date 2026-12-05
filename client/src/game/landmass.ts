import type { CityPlan as DrawnPlan } from '../city/plan.ts';
import { type HeightAt, landHeightAt, type Point2 } from '../overworld/ground.ts';
import type { MapRegion } from '../overworld/regions.ts';
import { maskFromGrid, type SeaMask } from '../overworld/seaRoute.ts';
import type { LandView } from '../rules/landRules.ts';
import type { LandWorker } from '../terrain/landClient.ts';
import type { TerrainData } from '../terrain/terrainView.ts';
import { laidNodes, type NodeLayout } from '../layout/layouts.ts';
import { type CityPlan, clearedBy, socialNode } from './nodes.ts';
import type { NodeInfo, WorldData } from './worldData.ts';

/** The landmass open in the land's worker, and what the game reads off it: its city's plan, its nodes (its city's
 *  social space first), its coast, its ground at a glance and its sea mask for voyages. */
export interface Landmass {
  readonly id: string;
  readonly view: LandView;
  readonly plan: CityPlan | null;
  /** The same plan as the city layer reads it, to draw, and as the land's worker wrote it, for another worker. */
  readonly drawnPlan: DrawnPlan | null;
  readonly planText: string | null;
  readonly nodes: readonly NodeInfo[];
  /** Its drawn nodes' layouts, whose sections and spawns the nodes take. */
  readonly layouts: readonly NodeLayout[];
  readonly outline: readonly Point2[];
  /** Its three regions, each with the nodes it holds (none where the world's data has none). */
  readonly regions?: readonly MapRegion[];
  readonly heightAt: HeightAt;
  readonly mask: SeaMask;
  /** Whether a point stands on ground the city or a layout has set (their pads): nature leaves it bare. */
  readonly cleared: (x: number, y: number) => boolean;
}

/** Opens a continent in the land's worker, kept, so its city and its nodes' layouts are settled on it as the bake
 *  settles them (with what `buildersText` gives the layouts), and reads them. */
export async function openLandmass(
  land: LandWorker,
  world: WorldData,
  texts: { readonly buildersText: string | null },
  id: string,
): Promise<Landmass> {
  const continent = world.continents.find((each) => each.id === id);
  if (!continent) throw new Error(`the layout has no continent ${id}`);
  const view = await land.open(world.layoutText, id, continent.editsText, true, texts.buildersText);
  const planText = await land.cityPlan();
  const plan = planText === null ? null : (JSON.parse(planText) as CityPlan);
  const layouts = JSON.parse(await land.layouts()) as NodeLayout[];
  const drawn = laidNodes(
    world.nodes.filter((node) => node.continent === id),
    layouts,
  );
  return {
    id,
    view,
    plan,
    drawnPlan: planText === null ? null : (JSON.parse(planText) as DrawnPlan),
    planText,
    nodes: plan ? [socialNode(plan, id), ...drawn] : drawn,
    layouts,
    outline: continent.outline,
    regions: world.regions?.filter((region) => region.island === id),
    heightAt: landHeightAt([view]),
    mask: maskFromGrid(view),
    cleared: clearedBy([...(plan?.pads ?? []), ...layouts.flatMap((layout) => layout.pads)]),
  };
}

/** The terrain's data for a landmass: its cells as the land worker gave them, with no places marked on them. */
export function terrainOf(view: LandView, woods?: TerrainData['woods']): TerrainData {
  return { ...view, marks: new Uint8Array(view.width * view.height), woods };
}
