// In a development build only (`npm run dev`, or one built with NODE_ENV=development): `&run=<room>` in the address
// goes into that dungeon's run, or a Breach's, once the player stands on foot: an Elite Dungeon's (`node-<id>--run-…`),
// a patrol's dungeon's (`node-<id>--elite--dungeon-<n>--run-…`) or a story mission's (`node-<id>--<mission>--run-…`,
// under ground or on land), so each can be pictured headless (`tools/claude-toolkit/webgpu-shot.cjs`).
import { nodeOfRoom } from './rooms.ts';
import type { NodeInfo } from './worldData.ts';

/** How often the page asks again, ms: a trip asked while the arrival's veil still stands is refused. */
const ASK_EVERY_MS = 3_000;

/** What the page holds of the player on foot: the dungeon, the Breach's run and the mission's run on land they stand
 *  in, each none outside one. */
export interface StoodIn {
  readonly dungeon: object | null;
  readonly run: object | null;
  readonly landRun?: object | null;
}

/** Goes into the run `search` names (`&run=node-<id>--…--run-<instance>`), asking again until `foot` has the player
 *  stand in a run; nothing for an address that names none or a node the world does not hold. */
export function enterAskedRun(
  search: string,
  nodes: readonly NodeInfo[],
  foot: () => StoodIn | null,
  intoRun: (node: NodeInfo, run: string) => void,
): void {
  const run = new URLSearchParams(search).get('run');
  const where = run === null ? null : nodeOfRoom(run);
  const node = where && nodes.find((each) => each.id === where.id);
  if (run === null || !node) return;
  const asking = setInterval(() => {
    const here = foot();
    // Not on foot yet: asked again; in a run: the run gone into.
    if (!here) return;
    if (here.dungeon || here.run || here.landRun) clearInterval(asking);
    else intoRun(node, run);
  }, ASK_EVERY_MS);
}
