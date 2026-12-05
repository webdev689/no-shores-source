// Fishing's words: the prompt's deeds, what a line's end says, and where and when each fish bites, as the
// Compendium's Fish tab and the Angler's page say it. What a fish landed paid comes in the feed as any gather's does
// (`gains.ts`).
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
}

/** Every fish, in the order the wire counts them. */
export const FISH: readonly FishKind[] = fishTable.fish as readonly FishKind[];

/** The prompt's deeds: Use held to cast, pressed at the bite, held to reel. */
export const CAST = 'Hold to cast';
export const STRIKE = 'Strike';
export const REEL = 'Reel';

/** What a line lost says, or nothing (a fish landed, or a line put away). */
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

/** What a weapon brought up says: the room sends no more of it than that it is one. */
export const WEAPON_WORDS = 'A weapon from the water';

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
  const where = fish.place === 'deck' ? 'Off the deck' : fish.place === 'any' ? 'Every water' : BANDS[fish.band];
  const when = [
    fish.hours === 'night' ? 'at night' : null,
    fish.weather === 'storm' ? 'in a storm' : null,
    fish.school ? 'in a school' : null,
  ].filter((part): part is string => part !== null);
  return [where, ...when].join(', ');
}
