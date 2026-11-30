// A keeper's Atheric quest on their screen (content/gear/atheric_bounties.json): the Armorsmith's and the Mage's,
// offered from the quest's level to one who neither holds it nor has finished it. Its card shows what they say of it
// and every step to come; Take is a word with them at their counter (ask 64), which the rules answer by giving it.
import { ASKS, type GearAsk, type GearState } from '../../network/gearMessages.ts';
import type { Node } from '../../ui/node.ts';
import type { Interface } from '../../ui/ui.ts';
import { button } from '../../ui/controls.ts';
import { RARITIES } from '../../player/gear.ts';
import { kindOf } from '../compendium/gearTabs.ts';
import { kindSvg } from '../compendium/kindGlyphs.ts';
import { INK, over, svgNode } from '../gearNodes.ts';
import { athericCardNode, athericKind, athericOffered, offerWords } from '../passages/athericBounty.ts';

/** The press that takes the quest offered. */
export const TAKE = 'npc-atheric-take';

/** The quest a keeper offers the player now, `width` wide, its Take at its foot; none while they offer none. */
export function athericOfferNode(
  ui: Interface,
  gear: GearState,
  keeper: string,
  column: number | undefined,
  ask: ((asked: GearAsk) => void) | null,
  view: { readonly width: number; readonly size: number },
): Node | null {
  const offered = athericOffered(gear.athericBounties, gear.level, keeper);
  if (!offered || column === undefined) return null;
  const said: Node = {
    width: 'grow',
    text: { words: `“${offerWords(offered.id)}”`, size: view.size, colour: INK.word },
  };
  const take = button(ui, TAKE, 'Take', () => ask?.({ kind: ASKS.speakWith, column }), {
    role: 'primary',
    disabled: ask === null,
  });
  const card = {
    width: Math.min(view.width, view.size > 1 ? 600 : 440),
    children: [athericCardNode(offered, view.size, [said, take])],
  };
  // The Atheric's tile beside its card, framed in gold as a road's offer is, its kind's picture in its rarity's light.
  const side = view.size > 1 ? 104 : 76;
  const svg = kindSvg(kindOf(athericKind(offered.id)));
  const tile: Node = {
    width: side,
    height: side,
    fill: over(RARITIES[4]?.rgb ?? '0,0,0', 0.28, '#1a160e'),
    outline: { width: 3, colour: INK.brassLit },
    alignX: 'center',
    alignY: 'center',
    children: [svg ? svgNode(`atheric tile ${offered.id}`, svg, side - 14) : null],
  };
  return { gap: view.size > 1 ? 28 : 18, wrap: true, children: [card, tile] };
}
