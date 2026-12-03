// Fishing's words, in the game's one word or one statement: the prompt's deeds, what a line's end says, and where and
// when each fish bites, as the Compendium's Fish tab and the Angler's page say it.
import fishTable from '../../../../content/fishing/fish.json' with { type: 'json' };
import type { Ending } from './fishAct.ts';

/** One fish of content/fishing/fish.json, in its order. */
export interface FishKind {
  readonly id: string;
  readonly name: string;
  readonly place: 'shore' | 'deck' | 'any';
  readonly band: 'cold' | 'mild' | 'warm' | 'any';
  readonly hours: 'any' | 'night';
  readonly weather: 'any' | 'storm';
  readonly school: boolean;
  readonly rarity: string;
  readonly size: readonly [number, number];
}

/** Every fish, in the order the wire counts them. */
export const FISH: readonly FishKind[] = fishTable.fish as unknown as FishKind[];

/** The prompt's deeds: Use held to cast, pressed at the bite, held to reel. */
export const CAST = 'Hold to cast';
export const STRIKE = 'Strike';
export const REEL = 'Reel';

/** What a line's end says, or nothing (a line put away says nothing). */
export function endWords(ending: Ending): string | null {
  if (ending === 'missed' || ending === 'slow') return 'It got away';
  if (ending === 'slipped') return 'The hook slipped';
  return null;
}

/** A fish landed, by its number: its name, "Trophy" before it for a trophy. */
export function caughtWords(kind: number, trophy: boolean): string {
  const name = FISH[kind]?.name ?? 'Fish';
  return trophy ? `Trophy ${name}` : name;
}

/** A weapon brought up, by its kind's word ("sword"). */
export const weaponWords = (kindWord: string): string => `A ${kindWord} from the water`;

/** A size in centimetres as the page says it: "41 cm", "1.2 m" from a metre up. */
export function sizeWords(centimetres: number): string {
  return centimetres >= 100 ? `${(centimetres / 100).toFixed(1)} m` : `${Math.round(centimetres)} cm`;
}

const BANDS: Readonly<Record<FishKind['band'], string>> = {
  cold: 'Cold shores',
  mild: 'Mild shores',
  warm: 'Warm shores',
  any: 'Any shore',
};

/** Where and when a fish bites, as one line: "Cold shores", "Off the deck, at night", "Off the deck, in a school". */
export function bitesWords(fish: FishKind): string {
  const where = fish.place === 'deck' ? 'Off the deck' : fish.place === 'any' ? 'Any water' : BANDS[fish.band];
  const when = [
    fish.hours === 'night' ? 'at night' : null,
    fish.weather === 'storm' ? 'in a storm' : null,
    fish.school ? 'in a school' : null,
  ].filter((part): part is string => part !== null);
  return [where, ...when].join(', ');
}
