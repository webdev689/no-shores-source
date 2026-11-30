// The strikes a member gathers for broken rules, counted over 30 days, and the ban each step brings: the Discord
// bot's warnings ladder, with Reddit's shortest ban, a day, in place of a timeout and a week's ban in place of a kick.

export const STRIKE_DAYS = 30;
const DAY_MS = 86_400_000;

export interface Strike {
  /** The post or comment the strike was for: one item counts once. */
  readonly item: string;
  readonly at: number;
}

/** What a strike brings: only a warning, or a ban of some days. */
export type Step = { readonly kind: 'warn' } | { readonly kind: 'ban'; readonly days: number };

/** The ladder: the third strike in the window bans for a day, the fifth for a week. */
export function stepFor(count: number): Step {
  if (count === 3) return { kind: 'ban', days: 1 };
  if (count === 5) return { kind: 'ban', days: 7 };
  return { kind: 'warn' };
}

export interface Struck {
  readonly strikes: readonly Strike[];
  /** False when the item had already been struck, so nothing new is counted or brought. */
  readonly counted: boolean;
  readonly step: Step;
}

/** The strikes still counted at `now`, with one for `item` added unless it already has one. */
export function strike(kept: readonly Strike[], item: string, now: number): Struck {
  const live = kept.filter((each) => each.at > now - STRIKE_DAYS * DAY_MS);
  if (live.some((each) => each.item === item)) return { strikes: live, counted: false, step: { kind: 'warn' } };
  const strikes = [...live, { item, at: now }];
  return { strikes, counted: true, step: stepFor(strikes.length) };
}

/** Strikes as the store keeps them, read back; anything malformed is dropped rather than trusted. */
export function readStrikes(saved: string | undefined): Strike[] {
  if (!saved) return [];
  try {
    const parsed: unknown = JSON.parse(saved);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (each): each is Strike =>
        typeof each === 'object' &&
        each !== null &&
        typeof (each as Strike).item === 'string' &&
        Number.isFinite((each as Strike).at),
    );
  } catch {
    return [];
  }
}
