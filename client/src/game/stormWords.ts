// What the sea says of its storms and of the Grey Tithe's tenth (crates/room/src/sea_storms.rs, sea_tithe.rs), by the
// told line's code: a storm sighted and which way it lies, the ship in or out of one, a strike on it and a chart in a
// find; the tenth paid, a chase begun and given up.
import { TOLD } from '../network/seaHarbour.ts';
import { paidWords } from './titheHail.ts';

/** The compass's eight ways, clockwise from north, as the sea numbers a storm's bearing. */
const WAYS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'] as const;

/** The line a storm's or the tenth's told numbers say; none for another code, or a hail, which its card shows. */
export function stormTitheLine(numbers: readonly number[]): string | null {
  const [code, , first = 0] = numbers;
  switch (code) {
    case TOLD.SIGHTED:
      return `A storm to the ${WAYS[first] ?? 'north'}.`;
    case TOLD.WEATHER:
      return first === 1 ? 'You sail into the storm.' : 'You come out of the storm.';
    case TOLD.STORM_DID:
      return first === 0 ? 'Lightning strikes the ship.' : 'A chart, wrapped in the wrack.';
    case TOLD.PAID:
      return paidWords(numbers);
    case TOLD.CHASED:
      return 'You run. The Tithe ship gives chase.';
    case TOLD.GAVE_UP:
      return 'The Tithe ship gives up the chase.';
    default:
      return null;
  }
}
