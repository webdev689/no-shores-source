// The Compendium's Ship: its hulls (found once kept in the fleet), its modules' kinds at each rarity (found while one
// is held), the named modules (found once held), and its dress (found once kept), each where the Shipwright, the
// Harbourmaster and the sea give it.
import items from '../../../../content/gear/items.json' with { type: 'json' };
import { MODULES, RARITIES } from '../../player/gear.ts';
import { DRESS_PARTS, SHIP_DRESSES } from '../../ships/fleetDress.ts';
import { rarityNumber } from '../appearance/appearanceModel.ts';
import { glyphNode } from '../gearNodes.ts';
import { PART_NAMES, swatchOf } from '../harbour/dressPart.ts';
import { SHIPYARD } from '../harbour/harbourModel.ts';
import type { CompendiumContext, Entry, Section } from './collection.ts';

/** Where a module's kind at a rarity comes from (`vestige::make`, the Shipwright's wares). */
/** A module kind's key at a rarity in the rules' record of what the character has found. */
export const moduleKey = (key: string, rarity: number): string =>
  `module:${key}:${RARITIES[rarity]?.name.toLowerCase() ?? ''}`;
const MODULE_FROM = "Opened from the ship's Vestiges won at sea; the Shipwright sells some each day.";

/** The Ship tab's sections. */
export function fleetSections(context: CompendiumContext): Section[] {
  const { gear } = context;
  const fleet = gear?.ship?.fleet ?? [];
  const hulls = SHIPYARD.hulls.map((hull, number): Entry => ({
    id: `compendium-hull-${number}`,
    name: hull.name,
    rarity: 0,
    kind: 'Hull',
    found: fleet.some((kept) => kept.hull === number),
    words: hull.words,
    source: hull.given
      ? "Handed over by the Harbourmaster as the house's welcome."
      : `Sold at the Harbourmaster's counter from ship level ${hull.level}, for ${hull.aurem.toLocaleString()} Aurem.`,
    // Each hull drawn a step larger than the one before, so the four do not read the same.
    icon: (size) => ({
      width: size,
      height: size,
      alignX: 'center',
      alignY: 'center',
      children: [glyphNode('hull', Math.round(size * (0.55 + number * 0.15)))],
    }),
  }));
  const held = gear?.items ?? [];
  const modules = MODULES.flatMap(({ kind, key, name }) =>
    RARITIES.map((rarity, number): Entry => ({
      id: `compendium-module-${key}-${number}`,
      name: `${rarity.name} ${name}`,
      rarity: number,
      kind: `${name} module`,
      // Found once ever held: the rules' record keeps `module:<kind>:<rarity>`, and one held now counts too.
      found:
        (gear?.collected?.includes(moduleKey(key, number)) ?? false) ||
        held.some((item) => item.kind === kind && item.rarity === number && item.named === null),
      source: MODULE_FROM,
      record: moduleKey(key, number),
      icon: (size) => glyphNode(key, size, number),
    })),
  );
  const keys: readonly string[] = MODULES.map((each) => each.key);
  const named = items.items
    .filter((item) => keys.includes(item.kind))
    .map((item): Entry => {
      const rarity = rarityNumber(item.rarity);
      const glyph = MODULES.find((each) => each.key === item.kind)?.key ?? 'hull';
      return {
        id: `compendium-named-${item.id}`,
        name: item.name,
        rarity,
        kind: `${MODULES.find((each) => each.key === item.kind)?.name ?? ''} module`,
        found: (gear?.collected?.includes(`named:${item.id}`) ?? false) || held.some((each) => each.named === item.id),
        source: `Opened from ${item.rarity === 'atheric' ? 'an Atheric' : 'a Legendary'} ship's Vestige won at sea.`,
        record: `named:${item.id}`,
        icon: (size) => glyphNode(glyph, size, rarity),
      };
    });
  const dresses = gear?.ship?.dresses ?? [];
  const dress = DRESS_PARTS.map((part) => ({
    heading: `Dress: ${PART_NAMES[part]}`,
    entries: SHIP_DRESSES.flatMap((entry, number): Entry[] =>
      entry.part !== part
        ? []
        : [
            {
              id: `compendium-dress-${entry.id}`,
              name: entry.name,
              rarity: rarityNumber(entry.rarity),
              kind: PART_NAMES[part],
              found: entry.source.kind === 'start' || dresses.includes(number),
              source:
                entry.source.kind === 'start'
                  ? 'Yours from the start.'
                  : entry.source.kind === 'faction'
                    ? `Given by a house at its rank ${entry.source.rank ?? 1}.`
                    : `Sold at the Harbourmaster's paint yard from ship level ${entry.source.level ?? 1}.`,
              icon: () => swatchOf({ entry, number }, gear?.emblem ?? 0),
            },
          ],
    ),
  }));
  return [
    { heading: 'Hulls', entries: hulls },
    { heading: 'Modules', entries: modules },
    { heading: 'Named modules', entries: named },
    ...dress,
  ];
}
