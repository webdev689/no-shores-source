// The schools of fish the sea tells a player of, those within 3 km of their ship in open water (crates/room/src/
// sea_angling.rs `schools_near`), as the sea's snapshot carries them: each's middle, x then y in metres.
import type { Snapshot } from '../../../generated/messages/ts/overlook/wire.ts';

/** What a snapshot at sea says of the schools: each's middle (x east, y south, metres). */
export interface SchoolsPart {
  readonly schools?: readonly (readonly [number, number])[];
}

/** The schools a snapshot sends; none where it sends none. */
export function schoolsOf(snapshot: Snapshot): SchoolsPart {
  const numbers = snapshot.schoolsArray() ?? new Float64Array(0);
  const schools: (readonly [number, number])[] = [];
  for (let start = 0; start + 1 < numbers.length; start += 2)
    schools.push([numbers[start] ?? 0, numbers[start + 1] ?? 0]);
  return { schools };
}
