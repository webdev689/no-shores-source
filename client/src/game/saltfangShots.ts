// Pictures of the Worm's Throat's banner, headless (`tools/uiShot.mjs`), over a plain dusk in place of the world: the
// clock as it begins, and in its last minute with the Old Saltworm standing. The game never imports it.
import { PublicBanner } from '../combat/publicBanner.ts';
import type { EncounterSeen } from '../network/encounterMessages.ts';
import type { Node } from '../ui/node.ts';
import type { Interface } from '../ui/ui.ts';
import { throatBanner } from './saltfang.ts';

const DUSK = '#4a5662';
const banners = new Map<string, PublicBanner>();

function shot(name: string, furyTicks: number, woken: boolean): Node {
  const banner = banners.get(name) ?? new PublicBanner();
  banners.set(name, banner);
  banner.update(throatBanner({ furyTicks, woken } as EncounterSeen), 1 / 60);
  return { width: 'grow', height: 'grow', fill: DUSK, padding: 56, children: [banner.node(720, 1)] };
}

/** The Throat's clock as it begins: six minutes, the den ahead. */
export const throatBeginsShot = (ui: Interface): Node => (void ui, shot('begins', 6 * 60 * 60, false));
/** Its last minute, the worm standing: the clock red. */
export const throatLastShot = (ui: Interface): Node => (void ui, shot('last', 42 * 60, true));
