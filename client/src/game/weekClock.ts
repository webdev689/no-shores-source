// The game's week, as the rules reckon it (crates/gear/src/clock.rs): it turns each Tuesday at 09:00 UTC.

const DAY_MINUTES = 1_440;
const WEEK_MINUTES = 7 * DAY_MINUTES;
/** Tuesday 6 January 1970 09:00 UTC, the first week's turn, in minutes since Unix time began. */
const FIRST_WEEK_MINUTE = 5 * DAY_MINUTES + 9 * 60;

/** The week it is at this time in milliseconds: how many Tuesday resets have passed since Unix time began. */
export function weekOf(milliseconds: number): number {
  const minutes = Math.floor(milliseconds / 60_000);
  return Math.floor((minutes + WEEK_MINUTES - FIRST_WEEK_MINUTE) / WEEK_MINUTES);
}

/** When a week begins, in milliseconds. */
export function weekStart(week: number): number {
  return (week * WEEK_MINUTES + FIRST_WEEK_MINUTE - WEEK_MINUTES) * 60_000;
}
