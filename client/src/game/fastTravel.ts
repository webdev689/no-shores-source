// A fast travel to one of a patrol zone's landing zones, picked on the land's map, as Destiny 2's are (the decision
// "The Saltgrass Downs Plays as Destiny 2's EDZ, Its Three Landing Zones Spread Across It"): a short fade, then the
// player stands there. The room judges and moves the body, refusing as it refuses a return to the ship; the page
// fades in on its answer.
import { ASKS } from '../network/gearMessages.ts';
import { drawnWhole } from '../standIns.ts';
import { READY_WAIT_S } from './flow.ts';
import { answerOf, FALLEN, FIGHTING, NOT_YET, type ShipAsker } from './toShip.ts';

/** The room's answers (`room::asks`): its yes and its refusals. Its 100 for a zone the node has not is no word of
 *  this ask's, since some thirty other asks answer 100 too, and the page asks only for a zone its node has. */
export const TRAVELLED = 110;
const ANSWERS: readonly number[] = [TRAVELLED, NOT_YET, FALLEN, FIGHTING];
/** How long the picture stays dark at least once the room has moved the player, and how long at most it waits for
 *  the ground round them to be drawn whole, as a trip's veil waits (`READY_WAIT_S`), ms; how often it looks. */
const DARK_MS = 600;
const DRAWN_WAIT_MS = READY_WAIT_S * 1000;
const DRAWN_POLL_MS = 100;

/** Why the room refused a fast travel, in words; null where it took it. */
export function travelRefused(answer: number | null): string | null {
  if (answer === TRAVELLED) return null;
  const words: Record<number, string> = {
    [NOT_YET]: 'Your character has not reached the room yet. Try again.',
    [FALLEN]: 'You cannot fast travel while fallen.',
    [FIGHTING]: 'You cannot fast travel while fighting.',
  };
  return (answer !== null && words[answer]) || 'Your room did not answer. Try again.';
}

/** How a fast travel waits: a span (`wait`), and whether the ground round the player is drawn whole (`drawn`, the
 *  frame's own word by default). */
export interface TravelWaits {
  readonly wait?: (span: number) => Promise<void>;
  readonly drawn?: () => boolean;
}

/** Fast travels the player on foot (`here`, who stands on foot now) to their node's landing zone `zone`: the picture
 *  veiled (`screen`'s veil, words or none) while the room is asked, lifted on its answer, once moved when the ground
 *  there is drawn; refused, `note` says why. The veil is lifted only while the player who set out still stands on foot,
 *  so a trip begun meanwhile (a gate walked through) keeps its own veil. A fallen player is refused at once; a zone the
 *  node has not, or no player on foot, goes nowhere. */
export async function fastTravel(
  here: () => {
    readonly gear: ShipAsker | null;
    readonly fallen: boolean;
    readonly node: { readonly landings?: readonly { readonly name: string }[] };
  } | null,
  zone: number,
  screen: { readonly veil: (words: string | null) => void },
  note: (words: string) => void,
  waits: TravelWaits = {},
): Promise<void> {
  const wait = waits.wait ?? ((span: number) => new Promise<void>((done) => setTimeout(done, span)));
  const drawn = waits.drawn ?? drawnWhole;
  const foot = here();
  const name = foot?.node.landings?.[zone]?.name;
  if (!foot || name === undefined) return;
  if (foot.fallen) return note(travelRefused(FALLEN) ?? '');
  screen.veil(`Travelling to ${name}`);
  const answer = await answerOf(() => foot.gear, { kind: ASKS.fastTravel, node: zone }, ANSWERS, wait);
  const why = travelRefused(answer);
  if (why === null) await wait(DARK_MS);
  for (let waited = 0; why === null && !drawn() && waited < DRAWN_WAIT_MS; waited += DRAWN_POLL_MS)
    await wait(DRAWN_POLL_MS);
  if (here() === foot) screen.veil(null);
  if (why !== null) note(why);
}
