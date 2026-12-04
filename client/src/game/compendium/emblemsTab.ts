// The Compendium's Emblems, after Destiny's emblem collections: every emblem by where it comes from, each its sign;
// its card its banner, name, rarity and words, and where it comes from. A kept one is worn with a click, as on the
// Appearance screen. Kept is the rules' word (the gear's `emblems`); the start's is always kept.
import factions from '../../../../content/gear/factions.json' with { type: 'json' };
import { ASKS } from '../../network/gearMessages.ts';
import { owned } from '../../player/factionNames.ts';
import { EMBLEMS, type Emblem } from '../../plus/emblemArt.ts';
import type { Node } from '../../ui/node.ts';
import { emblemCard } from '../appearanceButton.ts';
import { rarityNumber } from '../appearance/appearanceModel.ts';
import { INK, emblemNode } from '../gearNodes.ts';
import { type CompendiumContext, type Entry, NOT_FOUND, type Section } from './collection.ts';

/** The sections, in Destiny's order of a collection, by the sources each holds. */
const SECTIONS: readonly { readonly heading: string; readonly kinds: readonly string[] }[] = [
  { heading: 'The start and the Founder', kinds: ['start', 'founder'] },
  { heading: 'Levels', kinds: ['level'] },
  { heading: "The ship's levels", kinds: ['ship_level'] },
  { heading: 'The islands', kinds: ['island'] },
  { heading: 'The Breach', kinds: ['breach'] },
  { heading: 'The playlists', kinds: ['playlist'] },
  { heading: 'The houses', kinds: ['faction'] },
  { heading: 'The Tailor', kinds: ['sold'] },
  { heading: 'The Angler', kinds: ['angler'] },
];

/** An emblem's source as the catalogue writes it. */
type Source = Emblem['source'] & {
  readonly tier?: string;
  readonly faction?: number;
  readonly open?: boolean;
};

/** Where an emblem comes from, in a sentence (`content/gear/emblems.json`, as the rules give each). */
export function emblemSource(emblem: Emblem): string {
  const source = emblem.source as Source;
  const level = source.level ?? 1;
  switch (source.kind) {
    case 'start':
      return 'Yours from the start.';
    case 'founder':
      return source.open === false
        ? 'Given to those who sailed in the first days; no longer given.'
        : 'Given to those who sail in the first days.';
    case 'level':
      return `Reach level ${level}.`;
    case 'ship_level':
      return `Raise your ship to level ${level}.`;
    case 'island':
      return `A rare find from the foes felled on ${emblem.name === 'Saltmere' ? 'Saltmere' : `${emblem.name}'s island`}, likelier from a Miniboss or a Boss.`;
    case 'breach':
      return `Lay the Steward to rest in the Drowned Vale at ${source.tier === 'hard' ? 'Hard' : 'Normal'}, the first time.`;
    case 'playlist':
      return `A chance with each ${source.tier === 'abyss' ? 'Abyss' : 'Elite'} playlist run finished.`;
    case 'faction': {
      const house = factions.factions.find((each) => each.id === source.faction);
      return `A rare find in ${owned(house?.name ?? 'a house')} packages.`;
    }
    case 'sold':
      return `Sold by the Tailor from level ${level}, for ${(source.aurem ?? 0).toLocaleString()} Aurem.`;
    case 'angler':
      return 'Traded for fish by the Angler in Overlook.';
    default:
      return emblem.words;
  }
}

/** Every emblem as a thing found or not, by its sections. */
/** The kinds whose source tells more than the emblem's own words (where, how often, at which tier); every other
 *  kind's words already say where it comes from. */
const SAYS_MORE: ReadonlySet<string> = new Set(['island', 'breach', 'playlist']);

export function emblemSections(context: Pick<CompendiumContext, 'gear' | 'sizes' | 'ask'>): Section[] {
  const kept = new Set(context.gear?.emblems ?? []);
  const worn = context.gear?.emblem ?? 0;
  const entries = EMBLEMS.map((emblem, number): Entry & { readonly from: string } => {
    const found = kept.has(number) || emblem.source.kind === 'start';
    const isWorn = number === worn;
    const source = emblemSource(emblem);
    return {
      from: emblem.source.kind,
      id: `compendium-emblem-${emblem.id}`,
      name: emblem.name,
      rarity: rarityNumber(emblem.rarity),
      kind: 'Emblem',
      found,
      source,
      worn: isWorn,
      ask: found ? { kind: ASKS.wearEmblem, item: number } : null,
      // The sign as large as it stands whole in its tile: its fine drawing fills a wide tile's 48 px.
      icon: (size) => emblemNode(emblem, 'sign', 24, size + 8, size + 8),
      bare: true,
      card: (): Node => {
        // Click to wear only where a click can wear it: with no ask (at sea, no foot room) the card offers nothing.
        const card = emblemCard(emblem, found && context.ask !== null, isWorn, context.sizes);
        // Where it comes from, only where that says more than the card's own words do.
        const more = SAYS_MORE.has(emblem.source.kind) ? ` ${source}` : '';
        const said = found ? more.trim() : `${NOT_FOUND}${more}`;
        if (said === '') return card;
        const line: Node = {
          width: 'grow',
          padding: [0, 12, 8, 12],
          text: { words: said, size: context.sizes.label, colour: INK.word },
        };
        const children = [...(card.children ?? [])];
        children.splice(found ? children.length - 1 : children.length, 0, line);
        return { ...card, children };
      },
    };
  });
  return SECTIONS.map(({ heading, kinds }) => ({
    heading,
    entries: entries.filter((entry) => kinds.includes(entry.from)),
  })).filter((section) => section.entries.length > 0);
}
