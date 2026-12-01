// Saltfang's hidden mission on the page (crates/room/src/saltfang.rs): the Worm's Throat behind the Saltworm Warrens'
// hollow wall, its clock in the banner as m:ss, as a race's is. The wall and the worm in a fight are
// `combat/saltworm.ts`'s.
import type { Banner } from '../combat/publicBanner.ts';
import type { EncounterSeen } from '../network/encounterMessages.ts';
import { TICKS_A_SECOND } from './hudLaw.ts';
import { clockWords } from './tasks.ts';

/** The Worm's Throat's name, as its run is entered and its banner reads. */
export const THROAT_NAME = "The Worm's Throat";
/** The clock's last minute, when it reads red. */
const URGENT_S = 60;

/** The Throat's banner: its name, the time left on its clock as m:ss (red in its last minute), and what to do, the
 *  den ahead and then its worm. */
export function throatBanner(seen: EncounterSeen): Banner {
  const left = Math.ceil(seen.furyTicks / TICKS_A_SECOND);
  const urgent = left <= URGENT_S;
  return {
    tone: urgent ? 'heroic' : 'running',
    kicker: 'Before the clock runs out',
    title: THROAT_NAME,
    place: '',
    clock: clockWords(left),
    urgent,
    objective: seen.woken ? 'Defeat the Old Saltworm' : 'Reach the den',
    bar: null,
    heroic: null,
    bonus: null,
  };
}
