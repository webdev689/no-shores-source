// An item's and an officer's columns of nodes, and an item, as the gear message holds them (gearMessages.ts).
import type { GearItem as GearItemTable } from '../../../generated/messages/ts/overlook/wire/gear-item.ts';
import type { GearOfficer as GearOfficerTable } from '../../../generated/messages/ts/overlook/wire/gear-officer.ts';
import { type GearColumn, type GearItem, NONE } from './gearMessages.ts';

/** The columns of an item's or an officer's nodes, as a message holds them. */
export function columnsOf(held: GearItemTable | GearOfficerTable): GearColumn[] {
  return Array.from({ length: held.columnsLength() }, (unusedColumn, place) => {
    const column = held.columns(place);
    if (!column) throw new Error(`${held.id()}'s column ${place} is missing`);
    const traits = Array.from({ length: column.traitsLength() }, (unusedTrait, nth) => column.traits(nth));
    return {
      kind: column.kind(),
      traits,
      xp: column.xp(),
      aurem: column.aurem(),
      fragments: column.fragments(),
      essence: column.essence(),
      resource: column.resource(),
    };
  });
}

/** An item as a message holds it. */
export function itemOf(item: GearItemTable): GearItem {
  const columns = columnsOf(item);
  const resource = item.resource();
  return {
    id: item.id(),
    kind: item.kind(),
    rarity: item.rarity(),
    level: item.level(),
    named: item.named(),
    name: item.name(),
    resource: resource === NONE ? null : resource,
    breach: item.breach(),
    hard: item.hard(),
    xp: item.xp(),
    xpMost: item.xpMost(),
    bought: item.bought(),
    chosen: Array.from(item.chosenArray() ?? []),
    bucket: item.bucket(),
    at: item.at(),
    attack: item.attack(),
    defense: item.defense(),
    prestige: item.prestige(),
    columns,
    price: item.price(),
    element: item.element(),
    source: item.source(),
    story: item.story(),
    plain: item.plain(),
  };
}
