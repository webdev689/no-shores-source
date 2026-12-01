// The Worm's Throat between its rooms' hosts (crates/room/src/saltfang.rs): its run is named for the Saltworm Warrens'
// run whose wall gave way, by that run's instance, and lets a character in only once that run's room says its wall has
// given way and the character's account was of its company.
import { nodeRoom } from './roomNames.ts';

/** Why the Throat turns a character away whose Warrens run has not opened its wall to them. */
export const WALL_STANDS = 'The wall stands whole: there is no way through it.';

/** The Warrens runs a Throat lies behind, by its name: the week's Elite run of its place by the same instance, or that
 *  run started at sea. None for a room that is no Throat. */
export function wallRuns(throat: string): string[] {
  const named = throat.startsWith('node-') ? nodeRoom(throat.slice('node-'.length)) : null;
  if (!named?.throat || named.run === null) return [];
  return [`node-${named.id}--elite--run-${named.run}`, `node-${named.id}--elite--sea--run-${named.run}`];
}

/** The Throat's gate for its keeper (`Keeper.behindGate`): '' for an account a run behind it lets in (`ask`, the
 *  run's room's `hollowLets`, asked only of a room that is open), or let in before, else WALL_STANDS; null for a room
 *  that is no Throat. */
export function throatGate(
  name: string,
  ask: (run: string, account: string) => Promise<boolean>,
): ((account: string) => Promise<string>) | null {
  const runs = wallRuns(name);
  if (runs.length === 0) return null;
  // Each account once let in: its Warrens run's room may close once its company is all inside, and a page reloaded
  // joins the Throat afresh.
  const admitted = new Set<string>();
  return async (account) => {
    if (admitted.has(account)) return '';
    for (const run of runs)
      if (await ask(run, account).catch(() => false)) {
        admitted.add(account);
        return '';
      }
    return WALL_STANDS;
  };
}
