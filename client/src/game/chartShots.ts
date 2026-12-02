// Pictures of the charts held, headless (`tools/uiShot.mjs`): the menu as the game opens it over sample gear holding
// two charts, at the inventory's Charts shelf, a chart's card opened under the pointer, its island built by the room
// module as the sea's islands are. The game never imports it.
import type { GearState } from '../network/gearMessages.ts';
import { islePlanWorker } from '../network/islePlans.ts';
import { fetchRoomWasm } from '../rules/combatRules.ts';
import type { Node } from '../ui/node.ts';
import { Stack } from '../ui/stack.ts';
import type { Interface } from '../ui/ui.ts';
import { chartPlanner, chartSvg } from './chartPicture.ts';
import { OPEN_AT } from './gearScreen.ts';
import { sampleGear } from './gearShots.ts';
import { startGearWindow } from './gearWindow.ts';

/** The charts held: a cove's, set at sea, and a ruin's not yet set. */
const CHARTS = [
  { seed: '1', at: [2_810_400, 1_195_100] as const },
  { seed: '9', at: null },
];

chartPlanner(islePlanWorker(WebAssembly.compileStreaming(fetchRoomWasm(import.meta.env.BASE_URL))));

/** Waits until every chart's picture is drawn, so the card opens on it. */
export async function charted(): Promise<void> {
  for (let tries = 0; tries < 600 && CHARTS.some((chart) => chartSvg(chart.seed) === null); tries++)
    await new Promise((wake) => setTimeout(wake, 100));
}

/** The menu at the Charts shelf over sample gear holding the charts. */
export function chartsShot(): (ui: Interface) => Node {
  const gear: GearState = { ...sampleGear(), charts: CHARTS };
  const here = () => ({ gear, ask: () => undefined, forge: null, dress: null });
  const stack = new Stack();
  stack.add(
    startGearWindow(
      () => false,
      null,
      here,
      () => null,
    ),
  );
  let opened = false;
  return (ui) => {
    if (!opened) {
      window.dispatchEvent(new CustomEvent(OPEN_AT, { detail: { view: 'inventory', shelf: 'charts' } }));
      opened = true;
    }
    return stack.node(ui);
  };
}

export const chartsOpened = chartsShot();
