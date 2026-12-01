// The Compendium's Atherics, after Destiny 2's Collections keeping their exotics apart: every Atheric of the
// catalogue in four sections, Melee, Ranged, Armour and Ship, found or not as every collection is (`named:<id>` in
// `collected`, or held now). Each card says where it comes from, from the catalogue: its home, Shape where he may
// sell it, its own quest, or the Steward. One ever held is taken back out with a click where the room can be asked,
// a fresh copy for Aurem and a little Essence (Heartwood for a ship's module), as the rules price it
// (`gear::compendium`).
import items from '../../../../content/gear/items.json' with { type: 'json' };
import { ASKS } from '../../network/gearMessages.ts';
import { MODULES, isWeapon, slotOf } from '../../player/gear.ts';
import { rarityNumber } from '../appearance/appearanceModel.ts';
import { glyphNode } from '../gearNodes.ts';
import type { CompendiumContext, Entry, Section } from './collection.ts';
import { type Named, kindOf, namedEntry, namedSource } from './gearTabs.ts';
import { questStart } from '../passages/athericBounty.ts';

/** The Atheric rarity's number. */
const ATHERIC = rarityNumber('atheric');
/** Every Atheric of the catalogue. */
const ATHERICS: readonly Named[] = (items.items as readonly Named[]).filter((named) => named.rarity === 'atheric');

/** What taking one out costs, as the rules ask (`gear::compendium`, held to them by a test against what the protocol's
 *  tests write): a weapon's Aurem, an armour piece's or a ship module's, and the Essence or Heartwood besides. */
export const TAKE_OUT_PRICES = { weaponAurem: 10_000, pieceAurem: 6_000, essence: 3, heartwood: 3 } as const;
const { weaponAurem, pieceAurem, essence, heartwood } = TAKE_OUT_PRICES;
/** What a card says taking one out costs: a weapon, an armour piece, a ship's module. */
export const TAKE_OUT_COST = {
  weapon: `Taking one out costs ${weaponAurem.toLocaleString('en')} Aurem and ${essence} Weapon Essence.`,
  armour: `Taking one out costs ${pieceAurem.toLocaleString('en')} Aurem and ${essence} Armour Essence.`,
  module: `Taking one out costs ${pieceAurem.toLocaleString('en')} Aurem and ${heartwood} Heartwood.`,
} as const;
/** What a card's press says, where an Atheric ever held can be taken back out. */
export const TAKE_OUT = 'Take one out';

/** Where an Atheric with a home drops, by its catalogue source (a ship's module from the world is the sea's
 *  salvage's, as no other drop gives one). */
const HOMES: Readonly<Record<string, string>> = {
  elite: 'Drops in the Elite Dungeons.',
  abyss: 'Drops in the Abyss Dungeons.',
  world: 'Drops outside the dungeons: patrols, the sea, missions and public events.',
};
const SALVAGE = 'Drops in sea salvage.';
const SHAPE = 'Shape may sell it.';
const STEWARD = 'The Steward, in the Hard Drowned Vale, now and then.';
const QUEST = 'Its own Atheric quest.';

/** Where an Atheric comes from, in short plain words, from the catalogue. */
export function athericFrom(named: Named): string {
  if (named.given === 'steward') return STEWARD;
  // Where each quest's Atheric begins comes from the quests' own file; a hidden mission's says only that it has one.
  if (named.given === 'quest') return questStart(named.id) ?? (namedSource(named) || QUEST);
  const module = MODULES.some((each) => each.key === named.kind);
  if (module) return SALVAGE;
  const home = HOMES[named.source ?? 'world'] ?? '';
  // Shape sells only Atherics no quest and no Steward gives, of the gear on foot (`shape::wares`).
  return `${home} ${SHAPE}`.trim();
}

/** Which of the tab's four sections an Atheric stands in. */
type Shelf = 'Melee' | 'Ranged' | 'Armour' | 'Ship';
function shelfOf(named: Named): Shelf {
  if (MODULES.some((each) => each.key === named.kind)) return 'Ship';
  const slot = slotOf(kindOf(named.kind));
  return slot === 0 ? 'Melee' : slot === 1 ? 'Ranged' : 'Armour';
}

/** An Atheric as a thing found or not, taken back out with a click once ever held. */
function athericEntry(context: CompendiumContext, named: Named): Entry {
  const module = MODULES.find((each) => each.key === named.kind);
  const base: Entry = module
    ? {
        id: `compendium-named-${named.id}`,
        name: named.name,
        rarity: ATHERIC,
        kind: `${module.name} module`,
        found:
          (context.gear?.collected?.includes(`named:${named.id}`) ?? false) ||
          (context.gear?.items.some((each) => each.named === named.id) ?? false),
        source: '',
        record: `named:${named.id}`,
        icon: (size) => glyphNode(module.key, size, ATHERIC),
      }
    : namedEntry(context, named);
  const cost = module
    ? TAKE_OUT_COST.module
    : isWeapon(kindOf(named.kind))
      ? TAKE_OUT_COST.weapon
      : TAKE_OUT_COST.armour;
  return {
    ...base,
    source: athericFrom(named),
    price: cost,
    ask: base.found ? { kind: ASKS.takeOut, named: named.id } : null,
    asking: TAKE_OUT,
  };
}

/** The Atherics tab's sections: Melee, Ranged, Armour and Ship, each every Atheric of its kind. */
export function athericSections(context: CompendiumContext): Section[] {
  return (['Melee', 'Ranged', 'Armour', 'Ship'] as const).map((heading) => ({
    heading,
    entries: ATHERICS.filter((named) => shelfOf(named) === heading).map((named) => athericEntry(context, named)),
  }));
}
