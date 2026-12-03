// A life skill's standing as the page says it: its level from its XP, the word its rank is said by and the XP still
// to earn, by the rules' own sums (gear's `skills`), which skills.test.ts holds the page to.

/** A skill's highest level, and the XP that reaches it, past which none is kept. */
export const LEVEL_MOST = 100;
export const XP_MOST = 100_000;

/** The level each rank begins at, and the word it is said by, the highest first. */
const RANKS = [
  [100, 'Master'],
  [75, 'Expert'],
  [50, 'Journeyman'],
  [25, 'Apprentice'],
  [0, 'Novice'],
] as const;

/** The XP a skill's level takes in all: ten times its square. */
export const xpFor = (level: number): number => 10 * Math.min(level, LEVEL_MOST) ** 2;

/** A skill's level at its XP: the highest whose XP it holds. */
export const levelAt = (earned: number): number =>
  Math.min(LEVEL_MOST, Math.floor(Math.sqrt(Math.floor(Math.min(Math.max(earned, 0), XP_MOST) / 10))));

/** The word a level's rank is said by. */
export const rankAt = (level: number): string => RANKS.find(([from]) => level >= from)?.[1] ?? 'Novice';

/** The XP still to earn to the next level; none at the highest. */
export function xpToNext(earned: number): number {
  const level = levelAt(earned);
  return level >= LEVEL_MOST ? 0 : xpFor(level + 1) - earned;
}
