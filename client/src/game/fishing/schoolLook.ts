// A school of fish at sea as the world shows it, seen from as far as the sea tells of it (3 km): its broken water on
// the sea's face, fish leaping out of it in turn, and birds circling over it and diving at it. Drawn at the size the
// sea's ships are drawn (`scale`), in world metres; the page decides nothing of where a school stands.
import type { EventProp } from '../../city/eventProps.ts';

/** How long a leap takes, seconds, how far and how high it carries, metres; and the fish leaping in turn. */
const LEAP = { seconds: 1.4, longM: 4, highM: 1.6, fish: 3, apartS: 0.9 } as const;
/** The birds: how many, the circle they ride and its height, their turn's time, and each one's dive (how long it
 *  takes, how often, and how low it comes over the water). */
const BIRDS = { count: 4, radiusM: 14, highM: 20, turnS: 9, diveS: 2.2, everyS: 7, lowM: 1.5 } as const;
/** The compass's eight ways, clockwise from north. */
const WAYS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'] as const;

const prop = (module: string, spot: readonly [number, number, number], turn: number, scale: number, roll = 0) =>
  ({ module, at: spot, turn, scale, rise: 1, lid: 0, glow: 1, roll }) as EventProp;

/** The pieces a school at `middle` is drawn with at `now` seconds, at `scale` times their size, the sea's face at
 *  `surface`. */
export function schoolProps(middle: readonly [number, number], now: number, scale: number, surface = 0): EventProp[] {
  const [x, y] = middle;
  // Each school's own phase, from where it stands, so two never leap together.
  const phase = (Math.abs(x * 0.37 + y * 0.61) % 100) / 10;
  const props = [prop('school-foam', [x, y, surface], phase, scale)];
  for (let fish = 0; fish < LEAP.fish; fish++) {
    const cycle = LEAP.seconds + LEAP.apartS * LEAP.fish;
    const into = (now + phase + fish * (cycle / LEAP.fish)) % cycle;
    if (into > LEAP.seconds) continue;
    const share = into / LEAP.seconds;
    const turn = phase * 2.3 + fish * 2.1;
    const along = (share - 0.5) * LEAP.longM;
    const high = LEAP.highM * 4 * share * (1 - share);
    const spot = [x + Math.sin(turn) * along * scale, y - Math.cos(turn) * along * scale, surface + high * scale];
    props.push(prop('school-fish', spot as [number, number, number], turn, scale, (share - 0.5) * 1.6));
  }
  for (let bird = 0; bird < BIRDS.count; bird++) {
    const angle = ((now + phase) / BIRDS.turnS) * 2 * Math.PI + (bird * 2 * Math.PI) / BIRDS.count;
    const into = (now + phase + bird * 1.9) % BIRDS.everyS;
    const dive = into < BIRDS.diveS ? Math.sin((Math.PI * into) / BIRDS.diveS) : 0;
    const high = BIRDS.highM - (BIRDS.highM - BIRDS.lowM) * dive;
    const radius = BIRDS.radiusM * (1 - 0.6 * dive);
    const spot = [x + Math.cos(angle) * radius * scale, y + Math.sin(angle) * radius * scale, surface + high * scale];
    props.push(prop('school-bird', spot as [number, number, number], angle + Math.PI, scale, dive * 0.9));
  }
  return props;
}

/** The sea's word on the nearest school within `reachM` of `from`: "A school rises to the north"; none with none. */
export function schoolWords(
  from: readonly [number, number],
  schools: readonly (readonly [number, number])[],
  reachM = 3000,
): string | null {
  let nearest: readonly [number, number] | null = null;
  for (const school of schools) {
    const apart = Math.hypot(school[0] - from[0], school[1] - from[1]);
    if (apart <= reachM && (!nearest || apart < Math.hypot(nearest[0] - from[0], nearest[1] - from[1])))
      nearest = school;
  }
  if (!nearest) return null;
  // A bearing clockwise from north, y running south.
  const bearing = Math.atan2(nearest[0] - from[0], -(nearest[1] - from[1]));
  const way = WAYS[Math.round(((bearing / (2 * Math.PI)) * 8 + 8) % 8) % 8] ?? 'north';
  return `A school rises to the ${way}`;
}

/** Whether a school's word is said: only to a player who could fish into it, their own ship at rest on the open sea, in
 *  no fight and boarding no other deck; never below decks or in a dungeon, where the sea says nothing. */
export const schoolsTold = (here: {
  readonly atRest: boolean;
  readonly fighting: boolean;
  readonly boarding: boolean;
}) => here.atRest && !here.fighting && !here.boarding;
