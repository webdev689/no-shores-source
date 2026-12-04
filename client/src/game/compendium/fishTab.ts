// The Compendium's Fish, after Destiny 2's Collections: every kind under the waters it bites in (the cold, mild and
// warm shores, off the deck, and every water), in the order of content/fishing/fish.json. A kind stands dark until
// caught; caught, its tile shows its own picture (`fishing/fishGlyph.ts`), how many are kept, and its card where and
// when it bites and the biggest caught.
import { FISH, type FishKind, bitesWords, sizeWords } from '../fishing/fishWords.ts';
import { fishSvg } from '../fishing/fishGlyph.ts';
import { svgNode } from '../gearNodes.ts';
import type { CompendiumContext, Entry, Section } from './collection.ts';

/** Each rarity's place among the game's rarities, which its tile's frame and pips show. */
const RARITY: Readonly<Record<string, number>> = { common: 0, uncommon: 1, rare: 2, legendary: 3 };
/** The waters a kind is listed under, in the tab's order. */
const WATERS: readonly { readonly heading: string; readonly holds: (fish: FishKind) => boolean }[] = [
  { heading: 'Cold shores', holds: (fish) => fish.place === 'shore' && fish.band === 'cold' },
  { heading: 'Mild shores', holds: (fish) => fish.place === 'shore' && fish.band === 'mild' },
  { heading: 'Warm shores', holds: (fish) => fish.place === 'shore' && fish.band === 'warm' },
  { heading: 'Off the deck', holds: (fish) => fish.place === 'deck' },
  { heading: 'Every water', holds: (fish) => fish.place === 'any' },
];

/** The most fish a section holds that still stands beside the others: a shore's four. */
const SIDE_BY_SIDE = 4;

/** The Fish tab's sections. */
export function fishSections(context: Pick<CompendiumContext, 'gear'>): Section[] {
  const counts = context.gear?.fish ?? [];
  const biggest = context.gear?.fishBiggest ?? [];
  const entry = (fish: FishKind, kind: number): Entry => {
    // Caught once landed, though every one of the kind was traded to the Angler since: its biggest stays.
    const caught = (counts[kind] ?? 0) > 0 || (biggest[kind] ?? 0) > 0;
    const best = biggest[kind] ?? 0;
    return {
      id: `compendium-fish-${fish.id}`,
      name: fish.name,
      rarity: RARITY[fish.rarity] ?? 0,
      kind: 'Fish',
      found: caught,
      source: bitesWords(fish),
      words: best > 0 ? `Biggest ${sizeWords(best)}.` : 'Not caught yet.',
      held: counts[kind] ?? 0,
      icon: (size) => svgNode(`fish ${kind}`, fishSvg(kind), size),
      bare: true,
      dark: true,
    };
  };
  const listed = FISH.map((fish, kind) => ({ fish, kind }));
  return WATERS.map(({ heading, holds }) => {
    const entries = listed.filter(({ fish }) => holds(fish)).map(({ fish, kind }) => entry(fish, kind));
    // The shores' few stand side by side; the deck's six and every water's one take the page's width, never wrapping
    // a lone tile under a page left empty.
    return { heading, beside: entries.length <= SIDE_BY_SIDE, entries };
  });
}
