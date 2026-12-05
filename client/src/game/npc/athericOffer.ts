// A keeper's Atheric quest on their screen (content/gear/atheric_bounties.json): the Armorsmith's and the Mage's,
// offered from the quest's level to one who neither holds it nor has finished it. Its card shows what they say of it
// and every step to come; Take asks the room for it at their counter (ask 105), and a word alone never takes it.
import { ASKS, type GearAsk, type GearState } from '../../network/gearMessages.ts';
import type { Node } from '../../ui/node.ts';
import type { Interface } from '../../ui/ui.ts';
import { button } from '../../ui/controls.ts';
import { RARITIES } from '../../player/gear.ts';
import { kindOf } from '../compendium/gearTabs.ts';
import { kindSvg } from '../compendium/kindGlyphs.ts';
import { INK, over, svgNode } from '../gearNodes.ts';
import { SAID } from '../quests/questCard.ts';
import { athericCardNode, athericKind, athericOffered, offerWords } from '../athericBounty.ts';

/** The press that takes the quest offered. */
export const TAKE = 'npc-atheric-take';

/** The quest a keeper offers the player now, `width` wide, its Take at its foot; none while they offer none. */
export function athericOfferNode(
  ui: Interface,
  gear: GearState,
  keeper: string,
  column: number | undefined,
  ask: ((asked: GearAsk) => void) | null,
  view: { readonly width: number; readonly size: number; readonly narrow: boolean; readonly waiting: boolean },
): Node | null {
  const offered = athericOffered(gear.athericBounties, gear.level, keeper);
  if (!offered || column === undefined) return null;
  const take = button(ui, TAKE, 'Take', () => ask?.({ kind: ASKS.takeQuest, column }), {
    role: 'primary',
    // Asked once until the room answers, as a house's quest's Acquire is.
    disabled: ask === null || view.waiting,
  });
  // Laid as a house's quest offer is (`npcScreen` `offerNode`): the card leads, Take at its foot; beside it the
  // Atheric's name over a rule and what the keeper says of it, then its tile framed in gold.
  const text = view.size;
  const gap = text > 1 ? 28 : 18;
  // On a phone the card takes the whole width and the story stands under it, as a house's quest offer does.
  const cardWidth = view.narrow ? view.width : Math.min(text > 1 ? 600 : 440, Math.floor(view.width * 0.55));
  const card: Node = { width: cardWidth, children: [athericCardNode(offered, text, [take])] };
  const side = text > 1 ? 104 : 76;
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
  const storyWidth = view.narrow ? view.width : Math.max(160, view.width - cardWidth - gap);
  const story: Node = {
    width: storyWidth,
    direction: 'column',
    gap: text > 1 ? 14 : 10,
    children: [
      {
        direction: 'column',
        gap: 6,
        children: [
          { width: 'grow', text: { words: offered.name.toUpperCase(), size: text + 1, colour: INK.word, tracking: 2 } },
          { width: Math.min(storyWidth, 520), height: 1, fill: 'rgba(239,232,214,0.45)' },
        ],
      },
      {
        width: 'grow',
        text: { words: [{ words: offerWords(offered.id), style: 'italic' }], size: text, colour: SAID },
      },
    ],
  };
  return { width: 'grow', gap, wrap: true, children: [card, { direction: 'column', gap, children: [story, tile] }] };
}
