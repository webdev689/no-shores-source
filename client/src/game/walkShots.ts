// Pictures of Widow's Walk's banner, headless (`tools/uiShot.mjs`), over a plain night in place of the world: the
// Long Wait with a fire lit, the Reeve come, and the night lost. The game never imports it.
import { PublicBanner } from '../combat/publicBanner.ts';
import type { PublicMark } from '../network/publicMessages.ts';
import type { Node } from '../ui/node.ts';
import type { Interface } from '../ui/ui.ts';
import { FIRE, WALK_MARK, WALK_PHASE, walkBanner } from './widowsWalk.ts';

const NIGHT = '#1b2230';
const banners = new Map<string, PublicBanner>();

function marksOf(phase: number, coming: number, lit: number): PublicMark[] {
  const lamp: PublicMark = { kind: WALK_MARK.lamp, id: coming, at: [0, 0, 25], health: lit / 3, state: phase };
  const fires = [0, 1, 2, 3, 4, 5].map((id): PublicMark => {
    const state = id < lit ? FIRE.lit : FIRE.cold;
    return { kind: WALK_MARK.fire, id, at: [32, 0, 0], health: 1, state };
  });
  return [lamp, ...fires];
}

function shot(ui: Interface, name: string, marks: PublicMark[]): Node {
  let banner = banners.get(name);
  if (!banner) {
    banner = new PublicBanner();
    banners.set(name, banner);
  }
  banner.update(walkBanner(marks), 1 / 60);
  return { width: 'grow', height: 'grow', fill: NIGHT, padding: 40, children: [banner.node(ui.size.width - 80, 1)] };
}

/** The Long Wait, one fire lit, five signal-men to come. */
export function walkWaitingShot(ui: Interface): Node {
  return shot(ui, 'waiting', marksOf(WALK_PHASE.waiting, 5, 1));
}

/** The Reeve come, two fires lit. */
export function walkReeveShot(ui: Interface): Node {
  return shot(ui, 'reeve', marksOf(WALK_PHASE.reeve, 0, 2));
}

/** The night lost. */
export function walkLostShot(ui: Interface): Node {
  return shot(ui, 'lost', marksOf(WALK_PHASE.lost, 0, 3));
}
