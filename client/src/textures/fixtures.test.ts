// The uses the textures' tests paint under: the fixture's forged buildings, which name Daggerfall's pictures as DFO
// measured them, and the town's own (its block library and its plan library), which name the game's own sets, with
// the forged props and room kit. Only tests import this; it holds no test of its own.
import { readFileSync } from 'node:fs';
import { pictureUses, type ForgedTables } from './picture.ts';

const json = <Table>(path: string): Table =>
  JSON.parse(readFileSync(new URL(`../../../${path}`, import.meta.url), 'utf8')) as Table;

/** The forged buildings as DFO measured them, which the game no longer stands: which of Daggerfall's pictures are
 *  walls, roofs and windows, as the recipes paint them (content/fixtures/forgedBuildings.json). */
export const forgedBuildings = <Table = ForgedTables['buildings']>(): Table =>
  json<Table>('content/fixtures/forgedBuildings.json');

/** The town's buildings: the block library's and the plan library's, by id. */
export const townBuildings = (): ForgedTables['buildings'] => ({
  ...json<ForgedTables['buildings']>('content/world/town/buildings.json'),
  ...json<ForgedTables['buildings']>('content/world/town/plans/plans.json'),
});

/** The uses of every picture the fixture, the town, the props and the room kit wear. */
export const testUses = pictureUses({
  buildings: { ...forgedBuildings(), ...townBuildings() },
  props: json<ForgedTables['props']>('content/forged/props.json'),
  roomkit: json<ForgedTables['roomkit']>('content/forged/roomkit.json'),
});
