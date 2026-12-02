import type { Gear } from '../../../generated/messages/ts/overlook/wire/gear.ts';
import type { GearItem as GearItemTable } from '../../../generated/messages/ts/overlook/wire/gear-item.ts';
import type { GearChart as GearChartTable } from '../../../generated/messages/ts/overlook/wire/gear-chart.ts';
import type { GearItem, GearVestige } from './gearMessages.ts';

/** A letter of the game's mail (protocol's `GearLetter`): its number, where what it holds came from (the gear crate's
 *  `mail::Source`, worded by `letterWords`), whether it tells of a letter a full mailbox let go, and what it holds, a
 *  Vestige or an item, or neither. */
export interface GearLetter {
  readonly id: number;
  readonly from: number;
  readonly crowded: boolean;
  readonly vestige: GearVestige | null;
  readonly item: GearItem | null;
  readonly chart?: GearChart | null;
}

/** A chart held, leading to a buried cache (protocol's `GearChart`, the gear crate's `charts`): its island's seed as a
 *  decimal (64 bits, past a number's), whether it tells true (`CHART_TRUE`, or marks an island not there or a spot
 *  where nothing is buried), and where at sea it marks once the sea has set it. */
export interface GearChart {
  readonly seed: string;
  readonly truth: number;
  readonly at: readonly [number, number] | null;
}

export const CHART_TRUE = 0;
export const CHART_NO_ISLAND = 1;
export const CHART_NOTHING_BURIED = 2;

function chartOf(chart: GearChartTable): GearChart {
  return { seed: chart.seed().toString(), truth: chart.truth(), at: chart.placed() ? [chart.x(), chart.y()] : null };
}

/** The charts a gear message holds. */
export function chartsOf(gear: Gear): GearChart[] {
  return Array.from({ length: gear.chartsLength() }, (unused, place) => {
    const chart = gear.charts(place);
    if (!chart) throw new Error(`chart ${place} is missing`);
    return chartOf(chart);
  });
}

/** The letters a gear message holds, oldest first, each item read by `itemOf` as the message's own items are. */
export function mailOf(gear: Gear, itemOf: (item: GearItemTable) => GearItem): GearLetter[] {
  return Array.from({ length: gear.mailLength() }, (unused, place) => {
    const letter = gear.mail(place);
    if (!letter) throw new Error(`letter ${place} is missing`);
    const vestige = letter.vestige();
    const item = letter.item();
    const chart = letter.chart();
    return {
      id: letter.id(),
      from: letter.from(),
      crowded: letter.crowded(),
      vestige: vestige
        ? {
            id: vestige.id(),
            rarity: vestige.rarity(),
            slot: vestige.slot(),
            level: vestige.level(),
            vaulted: false,
            source: vestige.source(),
          }
        : null,
      item: item ? itemOf(item) : null,
      chart: chart ? chartOf(chart) : null,
    };
  });
}
